package com.loqma.customer.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;

@Getter
@Builder
public class CouponDto {
    private String id;
    private String name;
    private String code;
    private Double discountAmount;
    private Double minimumOrderAmount;
    private LocalDate expiryDate;
}