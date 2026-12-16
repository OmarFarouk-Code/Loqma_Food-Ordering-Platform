package com.loqma.customer.dto;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class DealDto {
    private String menuItemId;
    private String restaurantId;
    private String restaurantName;
    private String name;
    private String photo;
    private Double originalPrice;
    private Double discountedPrice;
    private Double discountPercent;
}