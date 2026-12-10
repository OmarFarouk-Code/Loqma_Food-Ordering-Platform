package com.loqma.customer.service;

import com.loqma.admin.dto.CouponCheckResponse;
import com.loqma.admin.dto.CouponCheckStatus;
import com.loqma.admin.service.CouponService;
import com.loqma.customer.repository.CheckoutCouponRepository;
import com.loqma.order.entity.Coupon;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Delegates coupon validation to Team 2's shared CouponService (ADM-09).
 * Loads the Coupon entity after a valid check, so checkout can call
 * incrementUsage() when the order is placed.
 */
@Component
@RequiredArgsConstructor
public class CheckoutCouponChecker {

    private final CouponService couponService;
    private final CheckoutCouponRepository couponRepository;

    public Coupon check(String code, double subtotal) {
        BigDecimal subtotalBd = BigDecimal.valueOf(subtotal).setScale(2, RoundingMode.HALF_UP);

        CouponCheckResponse response = couponService.check(code.trim(), subtotalBd);

        if (!response.valid()) {
            throw translate(response);
        }

        return couponRepository.findByCodeIgnoreCase(code.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                        "Coupon was validated but not found in DB"));
    }

    private ResponseStatusException translate(CouponCheckResponse r) {
        HttpStatus status = r.status() == CouponCheckStatus.INVALID_CODE
                ? HttpStatus.BAD_REQUEST
                : HttpStatus.CONFLICT;
        return new ResponseStatusException(status, r.message());
    }
}