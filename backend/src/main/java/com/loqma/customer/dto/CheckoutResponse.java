package com.loqma.customer.dto;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class CheckoutResponse {
    private String orderId;               // null for a preview
    private String orderNumber;           // null for a preview
    private String status;                // "PLACED", or null for a preview
    private String paymentMethod;
    private String paymentStatus;
    private String cardNumberMasked;
    private String restaurantId;
    private String restaurantName;
    private List<Line> items;
    private Double subtotal;
    private String couponCode;
    private Double discount;
    private Integer pointsRedeemed;
    private Double pointsDiscount;
    private Boolean freeDelivery;
    private Double tax;
    private Double deliveryFee;
    private Double serviceFee;
    private Double total;
    private Double distanceKm;
    private Integer estimatedDeliveryMinutes;

    @Getter
    @Builder
    public static class Line {
        private String name;
        private String size;
        private List<String> extras;
        private String note;
        private Integer quantity;
        private Double unitPrice;         // locked price for one, extras included
        private Double lineTotal;
    }
}