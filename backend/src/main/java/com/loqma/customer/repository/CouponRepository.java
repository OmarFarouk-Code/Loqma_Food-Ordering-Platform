package com.loqma.customer.repository;

import com.loqma.order.entity.Coupon;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface CouponRepository extends JpaRepository<Coupon, String> {
    Coupon findByCode(String code);

    @Query("select c from Coupon c where c.isActive = true and c.expiryDate >= :today order by c.expiryDate asc")
    List<Coupon> findAvailable(@Param("today") LocalDate today);
}
