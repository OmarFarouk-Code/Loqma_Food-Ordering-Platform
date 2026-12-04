package com.loqma.admin.dto;

import com.loqma.common.enums.OrderStatus;
import com.loqma.order.entity.Order;

import java.time.LocalDateTime;

public class OrderSummaryResponse {

    private String id;
    private String orderNumber;
    private String restaurantName;
    private String customerName;
    private OrderStatus status;
    private Double totalAmount;
    private LocalDateTime orderDate;

    public static OrderSummaryResponse fromEntity(Order order) {
        OrderSummaryResponse dto = new OrderSummaryResponse();
        dto.id = order.getId();
        dto.orderNumber = order.getOrderNumber();
        dto.status = order.getStatus();
        dto.totalAmount = order.getTotalAmount();
        dto.orderDate = order.getOrderDate();

        // Accessed inside a @Transactional(readOnly = true) service method so lazy proxies initialize cleanly.
        dto.restaurantName = order.getRestaurant() != null ? order.getRestaurant().getName() : "-";
        dto.customerName = order.getCustomer() != null ? order.getCustomer().getName() : "-";

        return dto;
    }

    public String getId() { return id; }
    public String getOrderNumber() { return orderNumber; }
    public String getRestaurantName() { return restaurantName; }
    public String getCustomerName() { return customerName; }
    public OrderStatus getStatus() { return status; }
    public Double getTotalAmount() { return totalAmount; }
    public LocalDateTime getOrderDate() { return orderDate; }
}