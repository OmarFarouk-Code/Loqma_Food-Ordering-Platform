package com.loqma.customer.service;

import com.loqma.customer.dto.CustomerOrderDto;
import com.loqma.customer.dto.CustomerOrderItemDto;
import com.loqma.customer.entity.Address;
import com.loqma.customer.repository.CustomerOrderRepository;
import com.loqma.order.entity.Order;
import com.loqma.order.entity.OrderItem;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CustomerOrderService {

    private final CustomerOrderRepository orderRepository;
    private final CurrentCustomerProvider currentCustomer;

    @Transactional(readOnly = true)
    public List<CustomerOrderDto> listMyOrders() {
        String customerId = currentCustomer.getCurrentCustomerId();
        return orderRepository.findByCustomerIdWithDetails(customerId)
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public CustomerOrderDto getMyOrder(String orderId) {
        String customerId = currentCustomer.getCurrentCustomerId();
        Order order = orderRepository.findByIdAndCustomerIdWithDetails(orderId, customerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        return toDto(order);
    }

    private CustomerOrderDto toDto(Order order) {
        Address addr = order.getDeliveryAddress();
        String addressSummary = addr != null
                ? String.format("%s, %s", addr.getStreet() != null ? addr.getStreet() : "", addr.getArea() != null ? addr.getArea() : "").replaceAll("^,\\s*|,\\s*$", "")
                : "";

        return CustomerOrderDto.builder()
                .id(order.getId())
                .orderNumber(order.getOrderNumber())
                .restaurantId(order.getRestaurant().getId())
                .restaurantName(order.getRestaurant().getName())
                .restaurantLogoUrl(order.getRestaurant().getLogo())
                .driverName(order.getDriver() == null ? null : order.getDriver().getName())
                .status(order.getStatus())
                .orderDate(order.getOrderDate())
                .acceptedAt(order.getAcceptedAt())
                .preparingAt(order.getPreparingAt())
                .readyAt(order.getReadyAt())
                .pickedUpAt(order.getPickedUpAt())
                .deliveredAt(order.getDeliveredAt())
                .cancelledAt(order.getCancelledAt())
                .hasReview(order.getReview() != null)
                .restaurantRating(order.getReview() == null ? null : order.getReview().getRestaurantRating())
                .driverRating(order.getReview() == null ? null : order.getReview().getDriverRating())
                .subtotal(order.getSubtotal())
                .deliveryFee(order.getDeliveryFee())
                .serviceFee(order.getServiceFee())
                .tax(order.getTax())
                .discount(order.getDiscount())
                .totalAmount(order.getTotalAmount())
                .deliveryAddressSummary(addressSummary)
                .deliveryInstructions(order.getDeliveryInstructions())
                .contactPhone(order.getContactPhone())
                .items(order.getItems().stream().map(this::toItemDto).toList())
                .build();
    }

    private CustomerOrderItemDto toItemDto(OrderItem item) {
        return CustomerOrderItemDto.builder()
                .id(item.getId())
                .itemName(item.getItemName())
                .selectedSize(item.getSelectedSize())
                .selectedExtras(item.getSelectedExtras())
                .customerNote(item.getCustomerNote())
                .quantity(item.getQuantity())
                .priceAtPlacement(item.getPriceAtPlacement())
                .build();
    }
}
