package com.loqma.customer.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class CancelOrderResponse {
    private String orderId;
    private String orderNumber;
    private String status;         // "CANCELLED"
    private LocalDateTime cancelledAt;
    private String reason;
    private Boolean refunded;      // true if a card payment was switched to REFUNDED
}