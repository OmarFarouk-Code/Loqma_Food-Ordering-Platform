package com.loqma.driver.service;

import com.loqma.common.enums.OrderStatus;
import com.loqma.common.enums.PaymentMethod;
import com.loqma.common.enums.PaymentStatus;
import com.loqma.customer.entity.Address;
import com.loqma.customer.entity.Customer;
import com.loqma.driver.dto.ActiveDeliveryResponse;
import com.loqma.driver.entity.Driver;
import com.loqma.driver.repository.DriverOrderRepository;
import com.loqma.order.entity.Order;
import com.loqma.order.entity.Payment;
import com.loqma.owner.entity.Restaurant;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ActiveDeliveryService {

    private final CurrentDriverProvider currentDriverProvider;
    private final DriverOrderRepository orderRepository;

    @Transactional(readOnly = true)
    public ActiveDeliveryResponse getActiveDelivery() {
        Driver driver = currentDriverProvider.getDriver();

        Order order = orderRepository
                .findFirstByDriver_IdAndStatusInOrderByOrderDateAsc(
                        driver.getId(), List.of(OrderStatus.READY, OrderStatus.PICKED_UP))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "No active delivery"));

        Restaurant restaurant = order.getRestaurant();
        Address address = order.getDeliveryAddress();

        List<ActiveDeliveryResponse.ItemLine> items = order.getItems().stream()
                .map(i -> new ActiveDeliveryResponse.ItemLine(
                        i.getItemName(),
                        i.getSelectedSize(),
                        i.getSelectedExtras() == null ? List.of() : i.getSelectedExtras(),
                        i.getCustomerNote(),
                        i.getQuantity()))
                .toList();

        Payment payment = order.getPayment();
        boolean cash = payment != null && payment.getPaymentMethod() == PaymentMethod.Cash_On_Delivery;
        double cashToCollect = cash && payment.getStatus() != PaymentStatus.PAID
                ? order.getTotalAmount() : 0.0;

        Customer customer = order.getCustomer();
        PaymentMethod method = payment == null ? null : payment.getPaymentMethod();
        return new ActiveDeliveryResponse(
                order.getId(),
                order.getOrderNumber(),
                order.getStatus().name(),
                restaurant == null ? null : restaurant.getName(),
                restaurant == null ? null : restaurant.getBranch(),
                restaurant == null ? null : restaurant.getAddress(),
                restaurant == null ? null : restaurant.getPhone(),
                restaurant == null ? null : restaurant.getGpsLocation(),
                customer == null ? null : customer.getName(),
                customerPhone(order),
                formatAddress(address),
                address == null ? null : address.getGpsLocation(),
                deliveryInstructions(order),
                items,
                method == null ? null : method.name(),
                order.getTotalAmount(),
                cashToCollect);
    }

    private String customerPhone(Order order) {
        if (notBlank(order.getContactPhone())) {
            return order.getContactPhone();
        }
        Address address = order.getDeliveryAddress();
        if (address != null && notBlank(address.getPhone())) {
            return address.getPhone();
        }
        Customer customer = order.getCustomer();
        return customer == null ? null : customer.getPhone();
    }

    private String deliveryInstructions(Order order) {
        if (notBlank(order.getDeliveryInstructions())) {
            return order.getDeliveryInstructions();
        }
        Address address = order.getDeliveryAddress();
        return address == null ? null : address.getDeliveryInstructions();
    }

    private String formatAddress(Address a) {
        if (a == null) {
            return null;
        }
        List<String> parts = new ArrayList<>();
        addIfPresent(parts, a.getStreet());
        if (notBlank(a.getBuilding())) parts.add("Building " + a.getBuilding());
        if (notBlank(a.getFloor())) parts.add("Floor " + a.getFloor());
        if (notBlank(a.getApartment())) parts.add("Apt " + a.getApartment());
        addIfPresent(parts, a.getArea());
        if (notBlank(a.getLandmark())) parts.add("Near " + a.getLandmark());
        return String.join(", ", parts);
    }

    private void addIfPresent(List<String> parts, String value) {
        if (notBlank(value)) {
            parts.add(value);
        }
    }

    private boolean notBlank(String value) {
        return value != null && !value.isBlank();
    }
}