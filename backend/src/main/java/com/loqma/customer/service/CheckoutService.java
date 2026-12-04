package com.loqma.customer.service;

import com.loqma.common.enums.OrderOption;
import com.loqma.common.enums.OrderStatus;
import com.loqma.common.enums.PaymentMethod;
import com.loqma.common.enums.PaymentStatus;
import com.loqma.customer.dto.CheckoutRequest;
import com.loqma.customer.dto.CheckoutResponse;
import com.loqma.customer.entity.Address;
import com.loqma.customer.entity.Cart;
import com.loqma.customer.entity.CartItem;
import com.loqma.customer.repository.CheckoutCartRepository;
import com.loqma.notification.service.NotificationService;
import com.loqma.order.repository.OrderRepository;
import com.loqma.customer.repository.CustomerAddressRepository;
import com.loqma.order.entity.Coupon;
import com.loqma.order.entity.Order;
import com.loqma.order.entity.OrderItem;
import com.loqma.order.entity.Payment;
import com.loqma.owner.entity.ItemExtra;
import com.loqma.owner.entity.MenuItem;
import com.loqma.owner.entity.Restaurant;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CheckoutService {

    private static final double TAX_RATE = 0.14;   // applied to (subtotal - discount)

    private final CheckoutCartRepository cartRepository;
    private final OrderRepository orderRepository;
    private final NotificationService notificationService;
    private final CustomerAddressRepository addressRepository;
    private final CheckoutCouponChecker couponChecker;
    private final CurrentCustomerProvider currentCustomer;
    private final DeliveryTimeCalculator calculator;

    /** Same totals as placing the order, but nothing is saved. */
    @Transactional(readOnly = true)
    public CheckoutResponse preview(CheckoutRequest req) {
        String customerId = currentCustomer.getCurrentCustomerId();
        Cart cart = cartRepository.findByCustomer(customerId).orElseThrow(this::emptyCart);
        Address address = isBlank(req.getAddressId()) ? null : findAddress(req.getAddressId(), customerId);
        Quote q = quote(cart, address, req.getCouponCode());
                return toResponse(q, null, null, null, null, null);
    }

    @Transactional
    public CheckoutResponse placeOrder(CheckoutRequest req) {
        String customerId = currentCustomer.getCurrentCustomerId();

        // Locks the cart row: a second tap waits here, then finds an empty cart
        Cart cart = cartRepository.findByCustomerForUpdate(customerId).orElseThrow(this::emptyCart);

        if (isBlank(req.getAddressId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "addressId is required");
        }
        Address address = findAddress(req.getAddressId(), customerId);
        PaymentMethod method = parsePaymentMethod(req.getPaymentMethod());
        String masked = method == PaymentMethod.Bank_CARD ? fakeCardCharge(req) : null;
        List<OrderOption> options = parseOptions(req.getOptions());

        Quote q = quote(cart, address, req.getCouponCode());

        Order order = Order.builder()
                .orderNumber(newOrderNumber())
                .customer(cart.getCustomer())
                .restaurant(q.restaurant())
                .deliveryAddress(address)
                .status(OrderStatus.PLACED)
                .orderDate(LocalDateTime.now())
                .subtotal(q.subtotal())
                .discount(q.discount())
                .tax(q.tax())
                .deliveryFee(q.deliveryFee())
                .serviceFee(CartService.SERVICE_FEE)
                .totalAmount(q.total())
                .contactPhone(isBlank(req.getContactPhone()) ? address.getPhone() : req.getContactPhone().trim())
                .deliveryInstructions(isBlank(req.getDeliveryInstructions())
                        ? address.getDeliveryInstructions() : req.getDeliveryInstructions().trim())
                .optionFlags(new ArrayList<>(options))
                .build();

        for (Line line : q.lines()) {
            order.getItems().add(OrderItem.builder()
                    .order(order)
                    .itemName(line.name())
                    .selectedSize(line.size())
                    .selectedExtras(new ArrayList<>(line.extras()))
                    .customerNote(line.note())
                    .quantity(line.quantity())
                    .priceAtPlacement(line.unitPrice())
                    .build());
        }

        order.setPayment(Payment.builder()
                .order(order)
                .paymentMethod(method)
                .amount(q.total())
                .status(method == PaymentMethod.Bank_CARD ? PaymentStatus.PAID : PaymentStatus.PENDING)
                .cardNumberMasked(masked)
                .build());

        Order saved = orderRepository.save(order);   // items and payment are saved with it

        if (q.coupon() != null) {
            q.coupon().incrementUsage();               // counted only when an order really goes through
        }
        clearCart(cart);

               return toResponse(q, saved.getId(), saved.getOrderNumber(), method.name(),
                saved.getPayment().getStatus().name(), masked);
    }

    // ---------- price calculation shared by preview and placeOrder ----------

    private record Line(String name, String size, List<String> extras, String note,
                        int quantity, double unitPrice, double lineTotal) {}

    private record Quote(Restaurant restaurant, List<Line> lines, double subtotal, Coupon coupon,
                         double discount, double tax, double deliveryFee, double total,
                         Double distanceKm, Integer etaMinutes, String paymentMethod) {}

    private Quote quote(Cart cart, Address address, String requestedCoupon) {
        Restaurant r = cart.getRestaurant();
        if (r == null || cart.getItems().isEmpty()) {
            throw emptyCart();
        }
        if (!Boolean.TRUE.equals(r.getIsOpen())) {
            throw conflict(r.getName() + " is closed right now");
        }

        Double km = null;
        Integer eta = null;
        if (address != null) {
            km = calculator.roadDistanceKm(r.getGpsLocation(), address.getGpsLocation());
            if (km == null) {
                throw conflict("Restaurant or address location is missing, distance can't be checked");
            }
            if (km > r.getMaxDeliveryDistance()) {
                throw conflict("This address is outside " + r.getName() + "'s delivery range");
            }
            eta = calculator.estimateMinutes(r.getGpsLocation(), r.getPrepTime(), address.getGpsLocation());
            km = Math.round(km * 10) / 10.0;
        }

        List<Line> lines = new ArrayList<>();
        double subtotal = 0;
        for (CartItem ci : cart.getItems()) {
            MenuItem mi = ci.getMenuItem();
            if (!Boolean.TRUE.equals(mi.getIsAvailable())) {
                throw conflict(mi.getName() + " is no longer available. Remove it from your cart.");
            }
            int qty = ci.getQuantity() == null ? 0 : ci.getQuantity();
            if (qty < 1) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid quantity for " + mi.getName());
            }

            // Locked price: size price (or base price), minus the item discount, plus extras
            double unit = ci.getSelectedSize() != null ? ci.getSelectedSize().getPrice() : mi.getBasePrice();
            double pct = mi.getDiscountPercent() == null ? 0 : Math.max(0, Math.min(100, mi.getDiscountPercent()));
            unit = unit * (1 - pct / 100);
            double extrasPrice = ci.getSelectedExtras().stream().mapToDouble(ItemExtra::getPrice).sum();
            double unitPrice = round2(unit + extrasPrice);
            double lineTotal = round2(unitPrice * qty);

            lines.add(new Line(
                    mi.getName(),
                    ci.getSelectedSize() == null ? null : ci.getSelectedSize().getSizeName(),
                    ci.getSelectedExtras().stream().map(ItemExtra::getName).toList(),
                    ci.getCustomerNote(),
                    qty, unitPrice, lineTotal));
            subtotal += lineTotal;
        }
        subtotal = round2(subtotal);

        double minOrder = r.getMinimumOrderAmount() == null ? 0 : r.getMinimumOrderAmount();
        if (subtotal < minOrder) {
            throw conflict("Minimum order for " + r.getName() + " is EGP " + String.format("%.2f", minOrder));
        }

        String code = !isBlank(requestedCoupon) ? requestedCoupon
                : (cart.getAppliedCoupon() == null ? null : cart.getAppliedCoupon().getCode());
        Coupon coupon = code == null ? null : couponChecker.check(code, subtotal);
        double discount = coupon == null ? 0 : round2(Math.min(coupon.getDiscountAmount(), subtotal));

        double tax = round2((subtotal - discount) * TAX_RATE);
        double deliveryFee = r.getDeliveryFee() == null ? 0 : r.getDeliveryFee();
        double total = round2(subtotal - discount + tax + deliveryFee + CartService.SERVICE_FEE);

        return new Quote(r, lines, subtotal, coupon, discount, tax, deliveryFee, total, km, eta, null);
    }

    // ---------- helpers ----------

      private CheckoutResponse toResponse(Quote q, String orderId, String orderNumber, String paymentMethod,
                                        String paymentStatus, String masked) {
        return CheckoutResponse.builder()
                .orderId(orderId)
                .paymentMethod(paymentMethod)
                .orderNumber(orderNumber)
                .status(orderId == null ? null : OrderStatus.PLACED.name())
                .paymentStatus(paymentStatus)
                .cardNumberMasked(masked)
                .restaurantId(q.restaurant().getId())
                .restaurantName(q.restaurant().getName())
                .items(q.lines().stream().map(l -> CheckoutResponse.Line.builder()
                        .name(l.name()).size(l.size()).extras(l.extras()).note(l.note())
                        .quantity(l.quantity()).unitPrice(l.unitPrice()).lineTotal(l.lineTotal())
                        .build()).toList())
                .subtotal(q.subtotal())
                .couponCode(q.coupon() == null ? null : q.coupon().getCode())
                .discount(q.discount())
                .tax(q.tax())
                .deliveryFee(q.deliveryFee())
                .serviceFee(CartService.SERVICE_FEE)
                .total(q.total())
                .distanceKm(q.distanceKm())
                .estimatedDeliveryMinutes(q.etaMinutes())
                .build();
    }

    private void clearCart(Cart cart) {
        cart.getItems().clear();               // orphanRemoval deletes the cart items
        cart.setRestaurant(null);
        cart.setAppliedCoupon(null);
        cart.setSubtotal(0.0);
        cart.setDeliveryFee(0.0);
        cart.setServiceFee(0.0);
        cart.setTax(0.0);
        cart.setDiscount(0.0);
        cart.setTotalPrice(0.0);
        cart.setMinimumOrderAmount(0.0);
        cart.setItemCount(0);
    }

    private Address findAddress(String addressId, String customerId) {
        return addressRepository.findOwned(addressId, customerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Address not found"));
    }

    private PaymentMethod parsePaymentMethod(String value) {
        if (value != null) {
            String v = value.trim();
            if (v.equalsIgnoreCase("CASH") || v.equalsIgnoreCase(PaymentMethod.Cash_On_Delivery.name())) {
                return PaymentMethod.Cash_On_Delivery;
            }
            if (v.equalsIgnoreCase("CARD") || v.equalsIgnoreCase(PaymentMethod.Bank_CARD.name())) {
                return PaymentMethod.Bank_CARD;
            }
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "paymentMethod must be CASH or CARD");
    }

    // Fake payment: checks the format only, and stores just the last 4 digits
    private String fakeCardCharge(CheckoutRequest req) {
        String digits = req.getCardNumber() == null ? "" : req.getCardNumber().replaceAll("[\\s-]", "");
        if (!digits.matches("\\d{16}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Card number must be 16 digits");
        }
        if (req.getCardCvv() == null || !req.getCardCvv().trim().matches("\\d{3}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CVV must be 3 digits");
        }
        String exp = req.getCardExpiry() == null ? "" : req.getCardExpiry().trim();
        if (!exp.matches("(0[1-9]|1[0-2])/\\d{2}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Card expiry must be MM/YY");
        }
        YearMonth expiry = YearMonth.of(2000 + Integer.parseInt(exp.substring(3)), Integer.parseInt(exp.substring(0, 2)));
        if (expiry.isBefore(YearMonth.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This card has expired");
        }
        return "**** **** **** " + digits.substring(12);
    }

    private List<OrderOption> parseOptions(List<String> values) {
        List<OrderOption> result = new ArrayList<>();
        if (values == null) {
            return result;
        }
        for (String v : values) {
            try {
                result.add(OrderOption.valueOf(v.trim().toUpperCase()));
            } catch (IllegalArgumentException | NullPointerException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "options must be from " + Arrays.toString(OrderOption.values()));
            }
        }
        return result;
    }

    private String newOrderNumber() {
        String date = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        String random = UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase();
        return "LQ-" + date + "-" + random;    // e.g. LQ-20261201-A1B2C3
    }

    private ResponseStatusException emptyCart() {
        return conflict("Your cart is empty");
    }

    private ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    private static double round2(double value) {
        return Math.round(value * 100) / 100.0;
    }
}