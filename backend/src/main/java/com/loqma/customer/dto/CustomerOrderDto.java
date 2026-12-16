package com.loqma.customer.dto;

import com.loqma.common.enums.OrderStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CustomerOrderDto {
    private String id;
    private String orderNumber;
    private String restaurantId;
    private String restaurantName;
    private String restaurantLogoUrl;
    private String driverName;
    private OrderStatus status;
    private LocalDateTime orderDate;
    private LocalDateTime acceptedAt;
    private LocalDateTime preparingAt;
    private LocalDateTime readyAt;
    private LocalDateTime pickedUpAt;
    private LocalDateTime deliveredAt;
    private LocalDateTime cancelledAt;
    private boolean hasReview;
    private Integer restaurantRating;
    private Integer driverRating;
    private Double subtotal;
    private Double deliveryFee;
    private Double serviceFee;
    private Double tax;
    private Double discount;
    private Double totalAmount;
    private String deliveryAddressSummary;
    private String deliveryInstructions;
    private String contactPhone;
    private List<CustomerOrderItemDto> items;
}
