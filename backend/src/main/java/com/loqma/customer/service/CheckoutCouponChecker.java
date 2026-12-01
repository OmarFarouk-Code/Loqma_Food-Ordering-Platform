package com.loqma.customer.service;

import com.loqma.customer.repository.CheckoutCouponRepository;
import com.loqma.order.entity.Coupon;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * TEMPORARY: replace with Team 2's coupon check (ADM-09) when it is ready.
 * Same rules as Coupon.isValid(): active, not expired, subtotal reaches the minimum order.
 */
@Component
@RequiredArgsConstructor
public class CheckoutCouponChecker {

    private final CheckoutCouponRepository couponRepository;

    public Coupon check(String code, double subtotal) {
        Coupon coupon = couponRepository.findByCodeIgnoreCase(code.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Coupon code not found"));

        if (!Boolean.TRUE.equals(coupon.getIsActive())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This coupon is no longer active");
        }
        if (coupon.isExpired()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This coupon has expired");
        }
        double min = coupon.getMinimumOrderAmount() == null ? 0.0 : coupon.getMinimumOrderAmount();
        if (subtotal < min) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This coupon needs a minimum order of EGP " + String.format("%.2f", min));
        }
        return coupon;
    }
}