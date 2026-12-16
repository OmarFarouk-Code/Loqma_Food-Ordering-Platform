package com.loqma.customer.repository;

import com.loqma.customer.entity.CouponRedemption;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CouponRedemptionRepository extends JpaRepository<CouponRedemption, String> {

    boolean existsByCoupon_IdAndCustomer_Id(String couponId, String customerId);

    Optional<CouponRedemption> findByOrder_Id(String orderId);
}
