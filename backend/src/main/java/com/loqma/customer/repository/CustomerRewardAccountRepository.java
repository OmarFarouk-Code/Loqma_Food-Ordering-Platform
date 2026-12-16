package com.loqma.customer.repository;

import com.loqma.customer.entity.RewardAccount;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface CustomerRewardAccountRepository extends JpaRepository<RewardAccount, String> {
    Optional<RewardAccount> findByCustomerId(String customerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM RewardAccount r WHERE r.customer.id = :customerId")
    Optional<RewardAccount> findByCustomerIdForUpdate(@Param("customerId") String customerId);
}
