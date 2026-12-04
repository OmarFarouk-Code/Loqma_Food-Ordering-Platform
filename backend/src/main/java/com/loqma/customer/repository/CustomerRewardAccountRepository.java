package com.loqma.customer.repository;

import com.loqma.customer.entity.RewardAccount;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CustomerRewardAccountRepository extends JpaRepository<RewardAccount, String> {
    Optional<RewardAccount> findByCustomerId(String customerId);
}
