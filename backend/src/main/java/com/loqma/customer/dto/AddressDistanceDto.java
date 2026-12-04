package com.loqma.customer.dto;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class AddressDistanceDto {
    private String addressId;
    private String restaurantId;
    private Double distanceKm;            // estimated road distance, 1 decimal
    private Double maxDeliveryDistance;   // the restaurant's limit in km
    private Boolean withinRange;
    private Integer deliveryTimeMinutes;
}