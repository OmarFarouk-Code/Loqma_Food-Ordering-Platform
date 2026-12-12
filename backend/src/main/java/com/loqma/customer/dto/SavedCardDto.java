package com.loqma.customer.dto;

public record SavedCardDto(String maskedNumber, String last4, String lastUsed, long timesUsed) {}