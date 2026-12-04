package com.loqma.driver.dto;

import com.loqma.common.enums.OrderStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class DriverDtos {

    private DriverDtos() {}

    public record DailyEarning(LocalDate date, double earnings, int orders) {}

    public record EarningsResponse(double todayEarnings, double totalEarnings, double cashOwed,
                                   double averageOrdersPerWeek, int completedOrders,
                                   double averageRating, long ratingsCount,
                                   List<DailyEarning> dailyEarnings) {}

    public record HistoryItem(String orderId, String orderNumber, OrderStatus status,
                              LocalDateTime orderDate, LocalDateTime deliveredAt,
                              double deliveryFee, double driverEarning, Integer rating) {}

    public record HistoryResponse(List<HistoryItem> items, int page, int size,
                                  long totalItems, int totalPages) {}

    public record RatingItem(String customerName, int rating, List<String> tags,
                             String comment, LocalDateTime createdAt) {}

    public record RatingsResponse(double averageRating, long ratingsCount, List<RatingItem> reviews) {}
}