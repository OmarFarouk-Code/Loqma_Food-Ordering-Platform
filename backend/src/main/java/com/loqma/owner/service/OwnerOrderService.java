package com.loqma.owner.service;

import com.loqma.common.enums.OrderStatus;
import com.loqma.customer.entity.Address;
import com.loqma.order.entity.Order;
import com.loqma.order.entity.OrderItem;
import com.loqma.order.entity.Payment;
import com.loqma.common.enums.PaymentStatus;
import com.loqma.owner.dto.OrderDtos.*;
import com.loqma.owner.exception.BadRequestException;
import com.loqma.owner.exception.ConflictException;
import com.loqma.owner.exception.ResourceNotFoundException;
import com.loqma.owner.repository.OwnerMenuItemRepository;
import com.loqma.owner.repository.OwnerOrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class OwnerOrderService {

    private static final String FULFILLMENT = "DELIVERY"; // Order has no pickup field yet
    private static final long CANCELLED_CARD_MINUTES = 2;

    private static final List<OrderStatus> NEW = List.of(OrderStatus.PLACED);
 private static final List<OrderStatus> IN_KITCHEN =
List.of(OrderStatus.ACCEPTED, OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.PICKED_UP);
    private static final List<OrderStatus> FINISHED =
            List.of(OrderStatus.DELIVERED, OrderStatus.REJECTED, OrderStatus.CANCELLED);

    private final OwnerOrderRepository orderRepository;
    private final OwnerMenuItemRepository menuItemRepository;
    private final CurrentOwnerProvider currentOwner;
    private final OrderNotifier notifier;

    // ---------- lists ----------

    /** tab = "new" (Orders screen) or "accepted" (Accepted orders + Mark Ready). */
    @Transactional(readOnly = true)
    public List<OrderCard> list(String tab) {
        String restaurantId = currentOwner.getRestaurant().getId();

        List<Order> orders = switch (tab.toLowerCase()) {
            case "new" -> {
                List<Order> l = new ArrayList<>(
                        orderRepository.findByRestaurantIdAndStatusInOrderByOrderDateAsc(restaurantId, NEW));
                // keep "Cancelled by customer" cards visible for a short time
                l.addAll(orderRepository.findByRestaurantIdAndStatusAndAcceptedAtIsNullAndCancelledAtAfter(
                        restaurantId, OrderStatus.CANCELLED,
                        LocalDateTime.now().minusMinutes(CANCELLED_CARD_MINUTES)));
                l.sort(Comparator.comparing(Order::getOrderDate));
                yield l;
            }
            case "accepted" -> orderRepository
                    .findByRestaurantIdAndStatusInOrderByOrderDateAsc(restaurantId, IN_KITCHEN);
            default -> throw new BadRequestException("tab must be 'new' or 'accepted'");
        };

        Set<String> outOfStock = outOfStockNames(restaurantId);
        return orders.stream().map(o -> toCard(o, outOfStock)).toList();
    }

    @Transactional(readOnly = true)
    public HistoryPage history(int page, int size) {
        String restaurantId = currentOwner.getRestaurant().getId();
        PageRequest request = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50),
                Sort.by(Sort.Direction.DESC, "orderDate"));
        Page<Order> result = orderRepository.findByRestaurantIdAndStatusIn(restaurantId, FINISHED, request);
        return new HistoryPage(
                result.getContent().stream().map(this::toHistory).toList(),
                result.getNumber(), result.getSize(), result.getTotalPages(), result.getTotalElements());
    }

@Transactional(readOnly = true)
    public OrderDetails details(String id) {
        Order o = findOwned(id);
        Set<String> outOfStock = outOfStockNames(o.getRestaurant().getId());
        Payment p = o.getPayment();
        DriverView driverView = buildDriverView(o);
        return new OrderDetails(
                toCard(o, outOfStock),
                o.getCustomer().getName(),
                o.getContactPhone(),
                formatAddress(o.getDeliveryAddress()),
                p == null ? null : p.getPaymentMethod().name(),
                p == null ? null : p.getStatus().name(),
                new Timeline(o.getOrderDate(), o.getAcceptedAt(), o.getReadyAt(),
                        o.getPickedUpAt(), o.getDeliveredAt()),
                driverView,
                o.getDeclineOrCancellationReason());
    }

    // ---------- actions ----------

    @Transactional
    public OrderCard accept(String id) {
        Order o = findOwned(id);
        requireStatus(o, "accepted", OrderStatus.PLACED);

        Set<String> outOfStock = outOfStockNames(o.getRestaurant().getId());
        List<String> blocked = blockedItems(o, outOfStock);
        if (!blocked.isEmpty()) {
            throw new ConflictException("Can't accept: out of stock - " + String.join(", ", blocked)
                    + ". Mark them available or decline the order.");
        }

        o.setStatus(OrderStatus.ACCEPTED);
        o.setAcceptedAt(LocalDateTime.now());
        orderRepository.save(o);
        notifier.statusChanged(o);
        return toCard(o, outOfStock);
    }

    @Transactional
    public OrderCard decline(String id, DeclineRequest request) {
        Order o = findOwned(id);
        requireStatus(o, "declined", OrderStatus.PLACED);

        String reason = switch (request.reason()) {
            case OUT_OF_STOCK -> "Out of stock";
            case TOO_BUSY -> "Too busy right now";
            case OTHER -> {
                if (request.note() == null || request.note().isBlank()) {
                    throw new BadRequestException("Please type a reason");
                }
                yield "Other: " + request.note().trim();
            }
        };

        o.setStatus(OrderStatus.REJECTED);
        o.setDeclineOrCancellationReason(reason);

        Payment p = o.getPayment();
        if (p != null) {
            if (p.getStatus() == PaymentStatus.PAID) {
                p.setStatus(PaymentStatus.REFUNDED);        // mock refund
            } else if (p.getStatus() == PaymentStatus.PENDING) {
                p.setStatus(PaymentStatus.NOTCHARGED);
            }
        }

        orderRepository.save(o);
        notifier.statusChanged(o);
        return toCard(o, outOfStockNames(o.getRestaurant().getId()));
    }

    @Transactional
    public OrderCard markReady(String id) {
        Order o = findOwned(id);
        requireStatus(o, "marked ready", OrderStatus.ACCEPTED, OrderStatus.PREPARING);

<<<<<<< HEAD
        o.setStatus(OrderStatus.READY);
        LocalDateTime now = LocalDateTime.now();
        if (o.getPreparingAt() == null) {
            o.setPreparingAt(now);
        }
        o.setReadyAt(now);
        orderRepository.save(o);
        notifier.statusChanged(o);
        return toCard(o, outOfStockNames(o.getRestaurant().getId()));
=======
        LocalDateTime now = LocalDateTime.now();
        // An accepted order goes through PREPARING on its way to READY, as OrderStatusRules requires.
        // The scheduler may have done that step already, so 0 rows here is fine.
        if (o.getStatus() == OrderStatus.ACCEPTED) {
            orderRepository.startPreparing(id, now);
        }
        if (orderRepository.markReady(id, now) == 0) {
            throw new ConflictException("This order changed in the meantime. Refresh and try again");
        }
        Order updated = reload(id);
        notifier.statusChanged(updated);
        return toCard(updated, outOfStockNames(updated.getRestaurant().getId()));
>>>>>>> 41be145085c21b3dffec73807ff698ee0ffce141
    }

    /** The Undo after Mark Ready. Only possible while no driver has taken the order. */
    @Transactional
    public OrderCard undoReady(String id) {
        Order o = findOwned(id);
        requireStatus(o, "set back to preparing", OrderStatus.READY);
        if (o.getDriver() != null) {
            throw new ConflictException("A driver has already accepted this order");
        }

<<<<<<< HEAD
        o.setStatus(OrderStatus.PREPARING);
        if (o.getPreparingAt() == null) {
            o.setPreparingAt(LocalDateTime.now());
        }
        o.setReadyAt(null);
        orderRepository.save(o);
        notifier.statusChanged(o);
        return toCard(o, outOfStockNames(o.getRestaurant().getId()));
=======
        // Conditional update: if a driver claims the order at the same moment, the claim wins.
        if (orderRepository.undoReady(id, LocalDateTime.now()) == 0) {
            throw new ConflictException("A driver has already accepted this order");
        }
        Order updated = reload(id);
        notifier.statusChanged(updated);
        return toCard(updated, outOfStockNames(updated.getRestaurant().getId()));
    }

    private Order reload(String id) {
        return orderRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found"));
>>>>>>> 41be145085c21b3dffec73807ff698ee0ffce141
    }

    // ---------- helpers ----------

    private Order findOwned(String id) {
        String restaurantId = currentOwner.getRestaurant().getId();
        return orderRepository.findByIdAndRestaurantId(id, restaurantId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found"));
    }

    private void requireStatus(Order o, String action, OrderStatus... allowed) {
        for (OrderStatus s : allowed) {
            if (o.getStatus() == s) return;
        }
        if (o.getStatus() == OrderStatus.CANCELLED) {
            throw new ConflictException("This order was cancelled");
        }
        throw new ConflictException("This order can't be " + action
                + " (current status: " + o.getStatus() + ")");
    }

    private Set<String> outOfStockNames(String restaurantId) {
        return menuItemRepository.findByRestaurantIdOrderByCategoryAscNameAsc(restaurantId).stream()
                .filter(i -> !Boolean.TRUE.equals(i.getIsAvailable()))
                .map(i -> normalize(i.getName()))
                .collect(Collectors.toSet());
    }

    private List<String> blockedItems(Order o, Set<String> outOfStock) {
        return o.getItems().stream()
                .map(OrderItem::getItemName)
                .filter(n -> outOfStock.contains(normalize(n)))
                .distinct()
                .toList();
    }

    private String normalize(String s) {
        return s == null ? "" : s.trim().toLowerCase();
    }

   private OrderCard toCard(Order o, Set<String> outOfStock) {
        OrderStatus s = o.getStatus();
        boolean placed = s == OrderStatus.PLACED;
        List<String> blocked = placed ? blockedItems(o, outOfStock) : List.of();

        return new OrderCard(
                o.getId(),
                o.getOrderNumber(),
                s.name(),
                FULFILLMENT,
                o.getOrderDate(),
                Duration.between(o.getOrderDate(), LocalDateTime.now()).toMinutes(),
                o.getItems().stream().map(this::toItemView).toList(),
                o.getDeliveryInstructions(),
                o.getTotalAmount(),
                placed && blocked.isEmpty(),
                blocked,
                s == OrderStatus.ACCEPTED || s == OrderStatus.PREPARING,
                s == OrderStatus.READY && o.getDriver() == null,
                s == OrderStatus.CANCELLED && o.getCancelledByAdmin() == null,
                buildDriverView(o));
    }

    private DriverView buildDriverView(Order o) {
        var d = o.getDriver();
        if (d == null) {
            return new DriverView(null, null, null, null, driverStatus(o));
        }
        return new DriverView(
                d.getName(),
                d.getPhone(),
                d.getPlateNumber(),
                d.getAverageRating(),
                driverStatus(o));
    }
    private OrderItemView toItemView(OrderItem i) {
        return new OrderItemView(
                i.getItemName(),
                i.getSelectedSize(),
                i.getSelectedExtras() == null ? List.of() : new ArrayList<>(i.getSelectedExtras()),
                i.getQuantity(),
                i.getCustomerNote(),
                i.getPriceAtPlacement());
    }

    private HistoryItem toHistory(Order o) {
        String finalStatus = switch (o.getStatus()) {
            case DELIVERED -> "COMPLETED";
            case REJECTED -> "DECLINED";
            default -> "CANCELLED";
        };
        String reason = o.getStatus() == OrderStatus.DELIVERED ? null : o.getDeclineOrCancellationReason();
        return new HistoryItem(
                o.getId(),
                o.getOrderNumber(),
                o.getOrderDate(),
                o.getItems().stream().map(this::toItemView).toList(),
                finalStatus,
                reason,
                o.getTotalAmount(),
                o.getCustomer().getName(),
                formatAddress(o.getDeliveryAddress()));
    }

    private String driverStatus(Order o) {
        if (o.getDriver() == null) {
            return o.getStatus() == OrderStatus.READY ? "LOOKING_FOR_DRIVER" : "NOT_ASSIGNED";
        }
        return switch (o.getStatus()) {
            case PICKED_UP -> "ON_THE_WAY";
            case DELIVERED -> "DELIVERED";
            default -> "ASSIGNED";
        };
    }

    private String formatAddress(Address a) {
        if (a == null) return null;
        List<String> parts = new ArrayList<>();
        add(parts, null, a.getStreet());
        add(parts, "Building ", a.getBuilding());
        add(parts, "Floor ", a.getFloor());
        add(parts, "Apt ", a.getApartment());
        add(parts, null, a.getArea());
        add(parts, "Near ", a.getLandmark());
        return String.join(", ", parts);
    }

    private void add(List<String> parts, String prefix, String value) {
        if (value != null && !value.isBlank()) {
            parts.add((prefix == null ? "" : prefix) + value.trim());
        }
    }
}
