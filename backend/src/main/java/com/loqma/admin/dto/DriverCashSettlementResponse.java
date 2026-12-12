package com.loqma.admin.dto;

/** Result of settling a driver's cash-on-delivery balance. */
public record DriverCashSettlementResponse(String driverId, double settledAmount) {}
