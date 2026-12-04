package com.loqma.admin.dto;

import com.loqma.admin.entity.Coupon;
import java.math.BigDecimal;

public record CouponCheckResponse(
        boolean valid,
        CouponCheckStatus status,
        String message,
        String code,
        String name,
        BigDecimal discountAmount,      // what the customer saves (null if not valid)
        BigDecimal minimumOrderAmount,  // only set for MINIMUM_NOT_MET
        BigDecimal amountNeeded) {      // only set for MINIMUM_NOT_MET

    public static CouponCheckResponse valid(Coupon c, BigDecimal discount) {
        return new CouponCheckResponse(true, CouponCheckStatus.VALID,
                "Coupon applied.", c.getCode(), c.getName(), discount, null, null);
    }

    public static CouponCheckResponse rejected(CouponCheckStatus status, String message, String code) {
        return new CouponCheckResponse(false, status, message, code, null, null, null, null);
    }

    public static CouponCheckResponse minimumNotMet(Coupon c, BigDecimal needed, String message) {
        return new CouponCheckResponse(false, CouponCheckStatus.MINIMUM_NOT_MET, message,
                c.getCode(), c.getName(), null, c.getMinimumOrderAmount(), needed);
    }
}
