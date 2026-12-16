package com.loqma.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AdminCancelOrderRequest(
        @NotBlank(message = "A cancellation reason is required")
        @Size(max = 500, message = "Cancellation reason must be at most 500 characters")
        String reason
) {}
