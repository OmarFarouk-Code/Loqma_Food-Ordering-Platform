package com.loqma.admin.dto;

import com.loqma.common.enums.OrderOption;
import com.loqma.common.enums.OrderStatus;
import com.loqma.order.entity.Order;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;

public class OrderDetailResponse {

    private String id;
    private String orderNumber;
    private String restaurantId;
    private String restaurantName;
    private String customerId;
    private String customerName;
    private String driverId;
    private String driverName;
    private String contactPhone;
    private String deliveryInstructions;
    private OrderStatus status;
    private LocalDateTime orderDate;
    private LocalDateTime acceptedAt;
    private LocalDateTime readyAt;
    private LocalDateTime pickedUpAt;
    private LocalDateTime deliveredAt;
    private LocalDateTime cancelledAt;
    private Double subtotal;
    private Double deliveryFee;
    private Double serviceFee;
    private Double tax;
    private Double discount;
    private Double totalAmount;
    private String declineOrCancellationReason;
    private List<OrderOption> optionFlags;
    private List<OrderItemResponse> items;

    public static OrderDetailResponse fromEntity(Order order) {
        OrderDetailResponse dto = new OrderDetailResponse();
        dto.id = order.getId();
        dto.orderNumber = order.getOrderNumber();
        dto.status = order.getStatus();
        dto.orderDate = order.getOrderDate();
        dto.acceptedAt = order.getAcceptedAt();
        dto.readyAt = order.getReadyAt();
        dto.pickedUpAt = order.getPickedUpAt();
        dto.deliveredAt = order.getDeliveredAt();
        dto.cancelledAt = order.getCancelledAt();
        dto.subtotal = order.getSubtotal();
        dto.deliveryFee = order.getDeliveryFee();
        dto.serviceFee = order.getServiceFee();
        dto.tax = order.getTax();
        dto.discount = order.getDiscount();
        dto.totalAmount = order.getTotalAmount();
        dto.contactPhone = order.getContactPhone();
        dto.deliveryInstructions = order.getDeliveryInstructions();
        dto.declineOrCancellationReason = order.getDeclineOrCancellationReason();
        dto.optionFlags = order.getOptionFlags() != null
                ? List.copyOf(order.getOptionFlags())
                : Collections.emptyList();

        if (order.getRestaurant() != null) {
            dto.restaurantId = order.getRestaurant().getId();
            dto.restaurantName = order.getRestaurant().getName();
        }
        if (order.getCustomer() != null) {
            dto.customerId = order.getCustomer().getId();
            dto.customerName = order.getCustomer().getName();
        }
        if (order.getDriver() != null) {
            dto.driverId = order.getDriver().getId();
            dto.driverName = order.getDriver().getName();
        }
        dto.items = order.getItems() != null
                ? order.getItems().stream().map(OrderItemResponse::fromEntity).toList()
                : Collections.emptyList();

        return dto;
    }

    public String getId() { return id; }
    public String getOrderNumber() { return orderNumber; }
    public String getRestaurantId() { return restaurantId; }
    public String getRestaurantName() { return restaurantName; }
    public String getCustomerId() { return customerId; }
    public String getCustomerName() { return customerName; }
    public String getDriverId() { return driverId; }
    public String getDriverName() { return driverName; }
    public String getContactPhone() { return contactPhone; }
    public String getDeliveryInstructions() { return deliveryInstructions; }
    public OrderStatus getStatus() { return status; }
    public LocalDateTime getOrderDate() { return orderDate; }
    public LocalDateTime getAcceptedAt() { return acceptedAt; }
    public LocalDateTime getReadyAt() { return readyAt; }
    public LocalDateTime getPickedUpAt() { return pickedUpAt; }
    public LocalDateTime getDeliveredAt() { return deliveredAt; }
    public LocalDateTime getCancelledAt() { return cancelledAt; }
    public Double getSubtotal() { return subtotal; }
    public Double getDeliveryFee() { return deliveryFee; }
    public Double getServiceFee() { return serviceFee; }
    public Double getTax() { return tax; }
    public Double getDiscount() { return discount; }
    public Double getTotalAmount() { return totalAmount; }
    public String getDeclineOrCancellationReason() { return declineOrCancellationReason; }
    public List<OrderOption> getOptionFlags() { return optionFlags; }
    public List<OrderItemResponse> getItems() { return items; }
}
