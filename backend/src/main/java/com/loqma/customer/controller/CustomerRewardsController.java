package com.loqma.customer.controller;

import com.loqma.customer.dto.PagedResponse;
import com.loqma.customer.dto.RewardTransactionDto;
import com.loqma.customer.dto.RewardsResponse;
import com.loqma.customer.service.CustomerRewardsService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/customer/rewards")
@RequiredArgsConstructor
public class CustomerRewardsController {

    private final CustomerRewardsService service;

    @GetMapping
    public RewardsResponse getRewards() {
        return service.getRewards();
    }

    @GetMapping("/transactions")
    public PagedResponse<RewardTransactionDto> getTransactions(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return service.getTransactions(page, size);
    }
}