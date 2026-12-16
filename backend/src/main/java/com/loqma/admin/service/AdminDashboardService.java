package com.loqma.admin.service;

import com.loqma.admin.dto.DashboardReportResponse;
import com.loqma.admin.dto.DashboardReportResponse.DailyRevenueItem;
import com.loqma.admin.dto.DashboardReportResponse.SystemStatusDto;
import com.loqma.admin.dto.DashboardReportResponse.TopCuisineItem;
import com.loqma.admin.dto.DashboardReportResponse.TopRestaurantItem;
import com.loqma.admin.repository.AdminDashboardRepository;
import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.OrderStatus;
import com.loqma.common.enums.UserRole;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.Date;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminDashboardService {

    private static final double DEFAULT_COMMISSION_RATE = 0.15;

    private static final List<OrderStatus> NON_REVENUE_STATUSES = List.of(
            OrderStatus.CANCELLED,
            OrderStatus.REJECTED
    );

    private static final List<OrderStatus> ACTIVE_STATUSES = List.of(
            OrderStatus.PLACED,
            OrderStatus.ACCEPTED,
            OrderStatus.PREPARING,
            OrderStatus.READY,
            OrderStatus.PICKED_UP
    );

    private static final int DB_CHECK_TIMEOUT_SECONDS = 2;

    private final AdminDashboardRepository dashboardRepository;
    private final DataSource dataSource;

    public DashboardReportResponse getDashboardReport(LocalDate startDate, LocalDate endDate) {
        LocalDate today = LocalDate.now();
        LocalDate resolvedEnd = (endDate != null) ? endDate : today;
        LocalDate resolvedStart = (startDate != null) ? startDate : resolvedEnd.minusDays(6);

        if (resolvedStart.isAfter(resolvedEnd)) {
            LocalDate tmp = resolvedStart;
            resolvedStart = resolvedEnd;
            resolvedEnd = tmp;
        }

        LocalDateTime rangeStartDt = resolvedStart.atStartOfDay();
        LocalDateTime rangeEndDt = resolvedEnd.atTime(LocalTime.MAX);

        // 1. Orders today vs yesterday
        LocalDate yesterday = today.minusDays(1);
        long ordersToday = dashboardRepository.countByOrderDateBetween(
                today.atStartOfDay(), today.atTime(LocalTime.MAX));
        long ordersYesterday = dashboardRepository.countByOrderDateBetween(
                yesterday.atStartOfDay(), yesterday.atTime(LocalTime.MAX));
        double ordersChangePct = calculateGrowthPct(ordersToday, ordersYesterday);

        // 2. Live pipeline counts
        long preparingOrders = dashboardRepository.countByStatusIn(List.of(OrderStatus.PREPARING));
        long outForDelivery = dashboardRepository.countByStatusIn(List.of(OrderStatus.PICKED_UP));
        long activeOrders = dashboardRepository.countByStatusIn(ACTIVE_STATUSES);

        // 3. Revenue & net commission in range
        Double rawRevenue = dashboardRepository.sumRevenueBetween(NON_REVENUE_STATUSES, rangeStartDt, rangeEndDt);
        double totalRevenue = round2(rawRevenue != null ? rawRevenue : 0.0);

        Double rawServiceFee = dashboardRepository.sumServiceFeeBetween(NON_REVENUE_STATUSES, rangeStartDt, rangeEndDt);
        double serviceFees = rawServiceFee != null ? rawServiceFee : 0.0;
        double netCommission = round2(serviceFees > 0.0 ? serviceFees : totalRevenue * DEFAULT_COMMISSION_RATE);

        // 4. Pending approvals
        long pendingRestaurants = dashboardRepository.countUsersByRoleAndStatus(
                UserRole.RESTAURANT_OWNER, AccountStatus.PENDING_APPROVAL);
        long pendingDrivers = dashboardRepository.countUsersByRoleAndStatus(
                UserRole.DRIVER, AccountStatus.PENDING_APPROVAL);
        long pendingApprovals = pendingRestaurants + pendingDrivers;

        // 5. Customers & drivers
        long totalCustomers = dashboardRepository.countUsersByRole(UserRole.CUSTOMER);
        long driversOnline = dashboardRepository.countOnlineDrivers();
        double driverUtilizationPct = (driversOnline > 0)
                ? round1(Math.min(100.0, (outForDelivery * 100.0) / driversOnline))
                : 0.0;

        // 6. Cancellations in range (CANCELLED + REJECTED)
        long totalOrdersInRange = dashboardRepository.countByOrderDateBetween(rangeStartDt, rangeEndDt);
        long cancelledOrders = dashboardRepository.countByStatusInAndOrderDateBetween(
                NON_REVENUE_STATUSES, rangeStartDt, rangeEndDt);
        double cancellationRatePct = (totalOrdersInRange > 0)
                ? round1((cancelledOrders * 100.0) / totalOrdersInRange)
                : 0.0;

        // 7. New users in the last 7 days vs the 7 days before
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime weekAgo = now.minusDays(7);
        long newUsersThisWeek = dashboardRepository.countUsersCreatedBetween(weekAgo, now);
        long newUsersPreviousWeek = dashboardRepository.countUsersCreatedBetween(weekAgo.minusDays(7), weekAgo);
        double newUsersGrowthPct = calculateGrowthPct(newUsersThisWeek, newUsersPreviousWeek);

        // 8. Revenue per day (oldest first, last one is resolvedEnd / today)
        List<DailyRevenueItem> revenuePerDay = buildDailyRevenueSeries(
                resolvedStart, resolvedEnd, rangeStartDt, rangeEndDt);

        // 9. Top restaurants
        List<TopRestaurantItem> topRestaurants = dashboardRepository
                .findTopRestaurantsBetween(NON_REVENUE_STATUSES, rangeStartDt, rangeEndDt, PageRequest.of(0, 5))
                .stream()
                .map(row -> TopRestaurantItem.builder()
                        .name(row[0] != null ? row[0].toString() : "Unknown")
                        .orders(((Number) row[1]).longValue())
                        .revenue(round2(((Number) row[2]).doubleValue()))
                        .build())
                .toList();

        // 10. Top cuisines
        List<Object[]> cuisineRows = dashboardRepository
                .findTopCuisinesBetween(NON_REVENUE_STATUSES, rangeStartDt, rangeEndDt, PageRequest.of(0, 5));
        long totalCuisineOrders = cuisineRows.stream()
                .mapToLong(r -> ((Number) r[1]).longValue())
                .sum();
        List<TopCuisineItem> topCuisines = cuisineRows.stream()
                .map(row -> TopCuisineItem.builder()
                        .name(row[0] != null ? row[0].toString() : "Other")
                        .sharePct(totalCuisineOrders > 0
                                ? round1((((Number) row[1]).doubleValue() * 100.0) / totalCuisineOrders)
                                : 0.0)
                        .build())
                .toList();

        // 11. System status
        SystemStatusDto systemStatus = buildSystemStatus();

        return DashboardReportResponse.builder()
                .rangeStart(resolvedStart.toString())
                .rangeEnd(resolvedEnd.toString())
                .ordersToday(ordersToday)
                .ordersChangePct(ordersChangePct)
                .activeOrders(activeOrders)
                .preparingOrders(preparingOrders)
                .outForDelivery(outForDelivery)
                .totalRevenue(totalRevenue)
                .netCommission(netCommission)
                .pendingApprovals(pendingApprovals)
                .pendingRestaurants(pendingRestaurants)
                .pendingDrivers(pendingDrivers)
                .totalCustomers(totalCustomers)
                .driversOnline(driversOnline)
                .driverUtilizationPct(driverUtilizationPct)
                .cancelledOrders(cancelledOrders)
                .cancellationRatePct(cancellationRatePct)
                .newUsersThisWeek(newUsersThisWeek)
                .newUsersGrowthPct(newUsersGrowthPct)
                .revenuePerDay(revenuePerDay)
                .topRestaurants(topRestaurants)
                .topCuisines(topCuisines)
                .systemStatus(systemStatus)
                .build();
    }

    private List<DailyRevenueItem> buildDailyRevenueSeries(LocalDate start, LocalDate end,
                                                           LocalDateTime startDt, LocalDateTime endDt) {
        List<Object[]> rows = dashboardRepository.findDailyRevenueBetween(
                NON_REVENUE_STATUSES, startDt, endDt);

        Map<LocalDate, Double> revenueByDate = new HashMap<>();
        for (Object[] row : rows) {
            LocalDate date;
            if (row[0] instanceof Date sqlDate) {
                date = sqlDate.toLocalDate();
            } else if (row[0] instanceof LocalDate localDate) {
                date = localDate;
            } else {
                date = LocalDate.parse(row[0].toString());
            }
            double rev = row[1] != null ? ((Number) row[1]).doubleValue() : 0.0;
            revenueByDate.put(date, round2(rev));
        }

        List<DailyRevenueItem> series = new ArrayList<>();
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            series.add(DailyRevenueItem.builder()
                    .date(d.toString())
                    .revenue(revenueByDate.getOrDefault(d, 0.0))
                    .build());
        }
        return series;
    }

    /**
     * Payments and dispatch both run on the database, so their status comes from a cheap connection check.
     * A separate pooled connection is used so a failure can't mark the report's transaction rollback-only.
     * There is no SMS provider integrated, so its latency is reported as N/A.
     */
    private SystemStatusDto buildSystemStatus() {
        boolean dbUp;
        try (Connection connection = dataSource.getConnection()) {
            dbUp = connection.isValid(DB_CHECK_TIMEOUT_SECONDS);
        } catch (SQLException | RuntimeException e) {
            dbUp = false;
        }
        String state = dbUp ? "OPERATIONAL" : "DEGRADED";
        return SystemStatusDto.builder()
                .paymentGateway(state)
                .courierDispatch(state)
                .smsOtpLatency("N/A")
                .syncedAt(OffsetDateTime.now().toString())
                .build();
    }

    private double calculateGrowthPct(long current, long previous) {
        if (previous == 0) {
            return current > 0 ? 100.0 : 0.0;
        }
        return round1(((current - previous) * 100.0) / previous);
    }

    private double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }

    private double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
