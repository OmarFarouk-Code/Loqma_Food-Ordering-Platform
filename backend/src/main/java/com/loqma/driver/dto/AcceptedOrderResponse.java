package com.loqma.driver.dto;

public record AcceptedOrderResponse(
        String id,
        String orderNumber,
        String status,
        String restaurantName,
        Double deliveryFee) {
}