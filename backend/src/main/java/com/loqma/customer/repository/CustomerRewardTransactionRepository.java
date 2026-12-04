package com.loqma.customer.repository;

import com.loqma.customer.entity.RewardTransaction;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CustomerRewardTransactionRepository extends JpaRepository<RewardTransaction, String> {
    @Query("SELECT r FROM RewardTransaction r WHERE r.account.customer.id = :customerId")
    Page<RewardTransaction> findByCustomerId(@Param("customerId") String customerId, Pageable pageable);
}
