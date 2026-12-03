package com.loqma.driver.dto;

import java.util.List;

public record ActiveDeliveryResponse(
        String orderId,
        String orderNumber,
        String status,
        String restaurantName,
        String restaurantBranch,
        String restaurantAddress,
        String restaurantPhone,
        String restaurantGps,
        String customerName,
        String customerPhone,
        String deliveryAddress,
        String deliveryGps,
        String deliveryInstructions,
        List<ItemLine> items,
        String paymentMethod,
        Double totalAmount,
        Double cashToCollect) {

    public record ItemLine(
            String name,
            String size,
            List<String> extras,
            String note,
            Integer quantity) {
    }
}