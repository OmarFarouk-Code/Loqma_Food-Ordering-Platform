package com.loqma.customer.dto;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class RedemptionOptionDto {
    private Integer points;
    private String icon;        // Material Symbols icon name used by the frontend
    private String description;
}