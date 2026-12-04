package com.loqma.customer.dto;

import com.loqma.common.enums.TransactionType;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class RewardTransactionDto {
    private String id;
    private TransactionType type;      // EARNED | REDEEMED | EXPIRED | ADJUSTMENT
    private Integer pointsChange;      // positive = earned, negative = spent/removed
    private String orderNumber;
    private String restaurantName;
    private LocalDateTime date;
}