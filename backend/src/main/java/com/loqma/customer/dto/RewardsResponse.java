package com.loqma.customer.dto;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class RewardsResponse {
    private Integer balance;
    private Double egpValue;
    private String earnRule;
    private List<RedemptionOptionDto> redemptionOptions;
}