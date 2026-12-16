package com.loqma.customer.service;

import com.loqma.customer.dto.CouponDto;
import com.loqma.customer.repository.CouponRepository;
import com.loqma.order.entity.Coupon;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CustomerCouponService {

    private final CouponRepository couponRepository;

    // Only active coupons that have not expired. Same rule as CartService.applyCoupon:
    // a coupon is still valid on its expiry day.
    @Transactional(readOnly = true)
    public List<CouponDto> getAvailableCoupons() {
        return couponRepository.findAvailable(LocalDate.now()).stream()
                .map(this::toDto)
                .toList();
    }

    private CouponDto toDto(Coupon c) {
        return CouponDto.builder()
                .id(c.getId())
                .name(c.getName())
                .code(c.getCode())
                .discountAmount(c.getDiscountAmount())
                .minimumOrderAmount(c.getMinimumOrderAmount() == null ? 0.0 : c.getMinimumOrderAmount())
                .expiryDate(c.getExpiryDate())
                .build();
    }
}