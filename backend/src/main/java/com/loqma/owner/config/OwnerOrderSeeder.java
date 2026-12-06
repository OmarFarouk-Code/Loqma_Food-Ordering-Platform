package com.loqma.owner.config;

import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.AddressLabel;
import com.loqma.common.enums.OrderStatus;
import com.loqma.common.enums.PaymentMethod;
import com.loqma.common.enums.PaymentStatus;
import com.loqma.common.enums.UserRole;
import com.loqma.customer.entity.Address;
import com.loqma.customer.entity.Customer;
import com.loqma.order.entity.Order;
import com.loqma.order.entity.OrderItem;
import com.loqma.order.entity.Payment;
import com.loqma.owner.entity.Restaurant;
import com.loqma.owner.repository.OwnerOrderRepository;
import com.loqma.owner.repository.OwnerRepository;
import com.loqma.owner.repository.OwnerRestaurantRepository;
import com.loqma.owner.repository.OwnerTestCustomerRepository;
import com.loqma.owner.service.CurrentOwnerProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** Test orders in every status so the owner screens can be built before real ordering exists. */
@Component
@RequiredArgsConstructor
@org.springframework.core.annotation.Order(2)
public class OwnerOrderSeeder implements CommandLineRunner {

    private final OwnerRepository ownerRepository;
    private final OwnerRestaurantRepository restaurantRepository;
    private final OwnerTestCustomerRepository customerRepository;
    private final OwnerOrderRepository orderRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) {
        Optional<Restaurant> found = ownerRepository.findByEmail(CurrentOwnerProvider.FAKE_OWNER_EMAIL)
                .flatMap(o -> restaurantRepository.findByOwnerId(o.getId()));
        if (found.isEmpty() || orderRepository.count() > 0) {
            return;
        }
        Restaurant r = found.get();

        Customer c = customerRepository.findByEmail("customer@loqma.test").orElseGet(this::createCustomer);
        Address a = c.getAddresses().get(0);
        LocalDateTime now = LocalDateTime.now();

        // 1) new, normal
        Order o1 = order(r, c, a, "LQ-1001", OrderStatus.PLACED, now.minusMinutes(3),
                "No onions please", PaymentMethod.Cash_On_Delivery, PaymentStatus.PENDING);
        item(o1, "Koshary", null, 2, 45.0, null);
        item(o1, "Mint Lemonade", null, 1, 28.0, "Less sugar");
        finish(o1, 118.0);

        // 2) new, contains an out-of-stock item (Baba Ghanoush) -> Accept must be blocked
        Order o2 = order(r, c, a, "LQ-1002", OrderStatus.PLACED, now.minusMinutes(1),
                null, PaymentMethod.Bank_CARD, PaymentStatus.PAID);
        item(o2, "Baba Ghanoush", null, 1, 40.0, null);
        item(o2, "Hummus", null, 1, 35.0, null);
        finish(o2, 75.0);

        // 3) preparing
        Order o3 = order(r, c, a, "LQ-1003", OrderStatus.PREPARING, now.minusMinutes(12),
                null, PaymentMethod.Cash_On_Delivery, PaymentStatus.PENDING);
        o3.setAcceptedAt(now.minusMinutes(11));
        item(o3, "Margherita Pizza", "Large", 1, 145.0, null, "Extra cheese");
        finish(o3, 145.0);

        // 4) ready, no driver yet
        Order o4 = order(r, c, a, "LQ-1004", OrderStatus.READY, now.minusMinutes(30),
                null, PaymentMethod.Bank_CARD, PaymentStatus.PAID);
        o4.setAcceptedAt(now.minusMinutes(28));
        o4.setReadyAt(now.minusMinutes(5));
        item(o4, "Om Ali", null, 2, 50.0, null);
        finish(o4, 100.0);

        // 5) history: delivered yesterday
        LocalDateTime y = now.minusDays(1);
        Order o5 = order(r, c, a, "LQ-0999", OrderStatus.DELIVERED, y,
                null, PaymentMethod.Cash_On_Delivery, PaymentStatus.PAID);
        o5.setAcceptedAt(y.plusMinutes(2));
        o5.setReadyAt(y.plusMinutes(20));
        o5.setPickedUpAt(y.plusMinutes(25));
        o5.setDeliveredAt(y.plusMinutes(45));
        item(o5, "Grilled Chicken", null, 1, 120.0, null);
        finish(o5, 120.0);

        // 6) history: declined
        Order o6 = order(r, c, a, "LQ-0998", OrderStatus.REJECTED, y.minusHours(3),
                null, PaymentMethod.Bank_CARD, PaymentStatus.REFUNDED);
        o6.setDeclineOrCancellationReason("Out of stock");
        item(o6, "Grilled Chicken", null, 2, 120.0, null);
        finish(o6, 240.0);

        orderRepository.saveAll(List.of(o1, o2, o3, o4, o5, o6));
    }

    private Customer createCustomer() {
        Customer c = new Customer();
        c.setName("Test Customer");
        c.setEmail("customer@loqma.test");
        c.setPhone("01000000009");
        c.setPassword(passwordEncoder.encode("Test1234!"));
        c.setRole(UserRole.CUSTOMER);
        c.setStatus(AccountStatus.ACTIVE);

        Address a = Address.builder()
                .customer(c)
                .label(AddressLabel.HOME)
                .area("Nasr City")
                .street("Abbas El Akkad St")
                .building("12")
                .floor("3")
                .apartment("5")
                .landmark("Next to the pharmacy")
                .phone("01000000009")
                .isDefault(true)
                .build();
        c.getAddresses().add(a);
        return customerRepository.save(c);
    }

    private Order order(Restaurant r, Customer c, Address a, String number, OrderStatus status,
                        LocalDateTime placedAt, String instructions,
                        PaymentMethod method, PaymentStatus paymentStatus) {
        Order o = Order.builder()
                .orderNumber(number)
                .customer(c)
                .restaurant(r)
                .deliveryAddress(a)
                .status(status)
                .orderDate(placedAt)
                .deliveryFee(20.0)
                .tax(0.0)
                .subtotal(0.0)
                .totalAmount(0.0)
                .contactPhone("01000000009")
                .deliveryInstructions(instructions)
                .build();
        o.setPayment(Payment.builder()
                .order(o)
                .paymentMethod(method)
                .status(paymentStatus)
                .amount(0.0)
                .build());
        return o;
    }

    private void item(Order o, String name, String size, int qty, double price,
                      String note, String... extras) {
        o.getItems().add(OrderItem.builder()
                .order(o)
                .itemName(name)
                .selectedSize(size)
                .selectedExtras(new ArrayList<>(List.of(extras)))
                .quantity(qty)
                .customerNote(note)
                .priceAtPlacement(price)
                .build());
    }

    /** Fills the money fields once the items are known. */
    private void finish(Order o, double subtotal) {
        o.setSubtotal(subtotal);
        o.setTotalAmount(subtotal + o.getDeliveryFee());
        o.getPayment().setAmount(o.getTotalAmount());
    }
}