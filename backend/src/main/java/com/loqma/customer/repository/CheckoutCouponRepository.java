package com.loqma.customer.repository;

import com.loqma.order.entity.Coupon;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface CheckoutCouponRepository extends JpaRepository<Coupon, String> {

    @Query("select c from Coupon c where lower(c.code) = lower(:code)")
    Optional<Coupon> findByCodeIgnoreCase(@Param("code") String code);
}