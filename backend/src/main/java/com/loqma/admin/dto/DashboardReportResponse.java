package com.loqma.admin.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DashboardReportResponse {

    private String rangeStart;
    private String rangeEnd;

    private long ordersToday;
    private double ordersChangePct;

    private long activeOrders;
    private long preparingOrders;
    private long outForDelivery;

    private double totalRevenue;
    private double netCommission;

    private long pendingApprovals;
    private long pendingRestaurants;
    private long pendingDrivers;

    private long totalCustomers;
    private long driversOnline;
    private double driverUtilizationPct;

    private long cancelledOrders;
    private double cancellationRatePct;

    private long newUsersThisWeek;
    private double newUsersGrowthPct;

    private List<DailyRevenueItem> revenuePerDay;
    private List<TopRestaurantItem> topRestaurants;
    private List<TopCuisineItem> topCuisines;
    private SystemStatusDto systemStatus;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DailyRevenueItem {
        private String date;
        private double revenue;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TopRestaurantItem {
        private String name;
        private long orders;
        private double revenue;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TopCuisineItem {
        private String name;
        private double sharePct;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SystemStatusDto {
        private String paymentGateway;
        private String courierDispatch;
        private String smsOtpLatency;
        private String syncedAt;
    }
}