package com.loqma.admin.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record CouponCheckRequest(
        @NotBlank @Size(max = 32)
        String code,

        @NotNull @DecimalMin("0.00") @Digits(integer = 8, fraction = 2)
        BigDecimal subtotal
) {}
