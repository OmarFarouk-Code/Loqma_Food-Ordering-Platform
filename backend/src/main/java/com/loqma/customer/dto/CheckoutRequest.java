package com.loqma.customer.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
@NoArgsConstructor
public class CheckoutRequest {
    private String addressId;             // required to place an order
    private String paymentMethod;         // "CASH" or "CARD"
    private String cardNumber;            // fake card only, never stored in full
    private String cardExpiry;            // "MM/YY"
    private String cardCvv;               // never stored
    private String contactPhone;          // defaults to the address phone
    private String deliveryInstructions;  // defaults to the address instructions
    private List<String> options;         // NO_PLASTIC_CUTLERY, CONTACTLESS
    private String couponCode;            // optional, defaults to the cart's coupon
    private String rewardOption;          // optional: "DISCOUNT_10" (100 pts) or "FREE_DELIVERY" (150 pts)
}