package com.loqma.customer.dto;

import java.util.List;

import lombok.Builder;
import lombok.Getter;

@Builder
@Getter
public class CartReceiptResponse {
    private String id;
    private List<CartItemResponse> items;
    private Double subtotal;
    private Double deliveryFee;
    private Double serviceFee;
    private Double tax;
    private Double discount;
    private Double totalPrice;
    private Double minimumOrderAmount;
    private Integer itemCount;
    private Integer pointsToEarn;   // 1 point per EGP 10 of subtotal
    private Double taxRate;          // e.g. 0.14, so the UI can explain the tax line
}
