package com.loqma.customer.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class AddressRequest {
    private String label;                 // must match an AddressLabel value, e.g. HOME
    private String area;
    private String street;
    private String building;
    private String floor;
    private String apartment;
    private String landmark;
    private String phone;
    private String deliveryInstructions;
    private String gpsLocation;           // "lat,lng"
    private Boolean isDefault;
}