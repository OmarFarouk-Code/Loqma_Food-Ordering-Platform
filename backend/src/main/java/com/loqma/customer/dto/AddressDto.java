package com.loqma.customer.dto;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class AddressDto {
    private String id;
    private String label;
    private String area;
    private String street;
    private String building;
    private String floor;
    private String apartment;
    private String landmark;
    private String phone;
    private String deliveryInstructions;
    private String gpsLocation;
    private Boolean isDefault;
}