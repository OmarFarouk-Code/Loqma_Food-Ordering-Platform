package com.loqma.driver.dto;

public record DeliveryStepResponse(
        String id,
        String orderNumber,
        String status,
        Double driverCashBalance) {
}