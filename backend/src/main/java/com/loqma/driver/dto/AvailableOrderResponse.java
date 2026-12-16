package com.loqma.driver.dto;

public record AvailableOrderResponse(
        String id,
        String orderNumber,
        String restaurantName,
        String restaurantArea,
        String customerArea,
        Double deliveryFee,
        Double distanceKm,
        Integer estimatedMinutes) {
}