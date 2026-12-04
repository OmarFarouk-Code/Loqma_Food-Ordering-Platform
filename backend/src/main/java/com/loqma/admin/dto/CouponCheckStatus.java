package com.loqma.admin.dto;

public enum CouponCheckStatus {
    VALID,
    INVALID_CODE,      // unknown code OR deactivated (we don't reveal which)
    EXPIRED,
    MINIMUM_NOT_MET
}
