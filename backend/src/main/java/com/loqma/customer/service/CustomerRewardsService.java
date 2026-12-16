package com.loqma.customer.service;

import com.loqma.customer.dto.PagedResponse;
import com.loqma.customer.dto.RedemptionOptionDto;
import com.loqma.customer.dto.RewardTransactionDto;
import com.loqma.customer.dto.RewardsResponse;
import com.loqma.customer.entity.RewardAccount;
import com.loqma.customer.entity.RewardTransaction;
import com.loqma.customer.repository.CustomerRewardAccountRepository;
import com.loqma.customer.repository.CustomerRewardTransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CustomerRewardsService {

    private static final int MAX_PAGE_SIZE = 50;

    // Display rules shown on the Promotions page. 100 points = EGP 10.
    static final double EGP_PER_POINT = 0.10;
    static final String EARN_RULE = "Earn 1 point for every EGP 10 you spend. Redeem at checkout.";
    static final List<RedemptionOptionDto> REDEMPTION_OPTIONS = List.of(
            RedemptionOptionDto.builder().points(100).icon("payments")
                    .description("EGP 10 discount at checkout").build(),
            RedemptionOptionDto.builder().points(150).icon("two_wheeler")
                    .description("Free delivery on any order").build());

    private final CustomerRewardAccountRepository accountRepository;
    private final CustomerRewardTransactionRepository transactionRepository;
    private final CurrentCustomerProvider currentCustomer;

    @Transactional(readOnly = true)
    public RewardsResponse getRewards() {
        String customerId = currentCustomer.getCurrentCustomerId();

        // A customer who has never earned points has no account row yet: show zero, not an error.
        int balance = 0;
        double egpValue = 0.0;
        RewardAccount account = accountRepository.findByCustomerId(customerId).orElse(null);
        if (account != null) {
            balance = account.getBalance() == null ? 0 : account.getBalance();
            egpValue = account.getEgpValue() == null ? balance * EGP_PER_POINT : account.getEgpValue();
        }

        return RewardsResponse.builder()
                .balance(balance)
                .egpValue(egpValue)
                .earnRule(EARN_RULE)
                .redemptionOptions(REDEMPTION_OPTIONS)
                .build();
    }

    @Transactional(readOnly = true)
    public PagedResponse<RewardTransactionDto> getTransactions(int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);

        Page<RewardTransaction> result = transactionRepository.findByCustomerId(
                currentCustomer.getCurrentCustomerId(),
                PageRequest.of(safePage, safeSize,
                        Sort.by(Sort.Direction.DESC, "date").and(Sort.by(Sort.Direction.ASC, "id"))));

        return PagedResponse.<RewardTransactionDto>builder()
                .items(result.getContent().stream().map(this::toDto).toList())
                .page(result.getNumber())
                .size(result.getSize())
                .totalItems(result.getTotalElements())
                .totalPages(result.getTotalPages())
                .hasNext(result.hasNext())
                .build();
    }

    private RewardTransactionDto toDto(RewardTransaction t) {
        return RewardTransactionDto.builder()
                .id(t.getId())
                .type(t.getType())
                .pointsChange(t.getPointsChange())
                .orderNumber(t.getOrderNumber())
                .restaurantName(t.getRestaurantName())
                .date(t.getDate())
                .build();
    }
}