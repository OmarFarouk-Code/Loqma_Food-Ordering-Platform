package com.loqma.driver.service;

import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.OrderStatus;
import com.loqma.driver.dto.DriverDtos.*;
import com.loqma.driver.entity.Driver;
import com.loqma.driver.repository.DriverOrderRepository;
import com.loqma.driver.repository.DriverRepository;
import com.loqma.driver.repository.DriverReviewRepository;
import com.loqma.order.entity.Order;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class DriverEarningsService {

    /** Driver's share of an order's delivery fee. Also used by DeliveryStepService for Driver.totalEarnings. */
    public static final double DRIVER_SHARE = 0.60;
    private static final int MAX_PAGE_SIZE = 100;

    private final DriverRepository driverRepository;
    private final DriverOrderRepository orderRepository;
    private final DriverReviewRepository reviewRepository;

    public DriverEarningsService(DriverRepository driverRepository, DriverOrderRepository orderRepository,
                                 DriverReviewRepository reviewRepository) {
        this.driverRepository = driverRepository;
        this.orderRepository = orderRepository;
        this.reviewRepository = reviewRepository;
    }

    /** What the driver earns for delivering an order with this delivery fee, rounded to 2 decimals. */
    public static double driverEarning(Double deliveryFee) {
        return round2(nz(deliveryFee) * DRIVER_SHARE);
    }

    @Transactional(readOnly = true)
    public EarningsResponse getEarnings(String userId) {
        Driver driver = requireDriver(userId);
        List<Order> delivered = orderRepository.findByDriver_IdAndStatus(driver.getId(), OrderStatus.DELIVERED);

        LocalDate today = LocalDate.now();
        LocalDate firstDay = null;
        double total = 0;
        double todayTotal = 0;
        Map<LocalDate, Double> earningsByDay = new TreeMap<LocalDate, Double>(Comparator.reverseOrder());
        Map<LocalDate, Integer> ordersByDay = new HashMap<>();

        for (Order o : delivered) {
            double earned = earning(o);
            LocalDate day = deliveryDay(o);
            total += earned;
            if (day.equals(today)) todayTotal += earned;
            earningsByDay.merge(day, earned, Double::sum);
            ordersByDay.merge(day, 1, Integer::sum);
            if (firstDay == null || day.isBefore(firstDay)) firstDay = day;
        }

        LocalDate cutoff = today.minusDays(29);
        List<DailyEarning> daily = new ArrayList<>();
        for (Map.Entry<LocalDate, Double> e : earningsByDay.entrySet()) {
            if (e.getKey().isBefore(cutoff)) continue;
            daily.add(new DailyEarning(e.getKey(), round2(e.getValue()), ordersByDay.get(e.getKey())));
        }

        double perWeek = 0;
        if (firstDay != null) {
            double weeks = Math.max(1.0, (ChronoUnit.DAYS.between(firstDay, today) + 1) / 7.0);
            perWeek = delivered.size() / weeks;
        }

        return new EarningsResponse(round2(todayTotal), round2(total), round2(nz(driver.getCodCashBalance())),
                round2(perWeek), delivered.size(), round2(averageRating(driver)),
                reviewRepository.countDriverRatings(driver.getId()), daily);
    }

    @Transactional(readOnly = true)
    public HistoryResponse getHistory(String userId, LocalDate from, LocalDate to, String status,
                                      int page, int size) {
        Driver driver = requireDriver(userId);
        if (page < 0 || size < 1 || size > MAX_PAGE_SIZE) throw bad("Invalid page or size (size must be 1-100)");
        if (from != null && to != null && from.isAfter(to)) throw bad("'from' must not be after 'to'");

        LocalDateTime start = (from == null ? LocalDate.of(2000, 1, 1) : from).atStartOfDay();
        LocalDateTime endExclusive = (to == null ? LocalDate.of(2999, 12, 31) : to).plusDays(1).atStartOfDay();

        // Delivered orders are filtered by deliveredAt, matching how getEarnings groups them by day
        Page<Order> result = orderRepository.findDriverHistoryByActivityDate(driver.getId(), parseStatuses(status),
                start, endExclusive, PageRequest.of(page, size));

        Map<String, Integer> ratings = new HashMap<>();
        List<String> ids = result.getContent().stream().map(Order::getId).toList();
        if (!ids.isEmpty()) {
            for (Object[] row : reviewRepository.findDriverRatings(ids)) {
                ratings.put((String) row[0], (Integer) row[1]);
            }
        }

        List<HistoryItem> items = result.getContent().stream().map(o -> new HistoryItem(
                o.getId(), o.getOrderNumber(), o.getStatus(), o.getOrderDate(), o.getDeliveredAt(),
                round2(nz(o.getDeliveryFee())),
                o.getStatus() == OrderStatus.DELIVERED ? earning(o) : 0.0,
                ratings.get(o.getId()))).toList();

        return new HistoryResponse(items, result.getNumber(), result.getSize(),
                result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public RatingsResponse getRatings(String userId) {
        Driver driver = requireDriver(userId);
        List<RatingItem> reviews = reviewRepository.findDriverReviews(driver.getId(), PageRequest.of(0, 50))
                .stream()
                .map(r -> new RatingItem(r.getCustomerName(), r.getDriverRating(),
                        r.getDriverTags() == null ? List.of() : List.copyOf(r.getDriverTags()),
                        r.getDriverComment(), r.getCreatedAt()))
                .toList();
        return new RatingsResponse(round2(averageRating(driver)),
                reviewRepository.countDriverRatings(driver.getId()), reviews);
    }

    /** Deactivated drivers can still log in and finish deliveries, so they can see their earnings too. */
    private Driver requireDriver(String userId) {
        Driver driver = driverRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Driver account not found"));
        if (driver.getStatus() != AccountStatus.ACTIVE && driver.getStatus() != AccountStatus.DEACTIVATED) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Your account is not active");
        }
        return driver;
    }

    private Collection<OrderStatus> parseStatuses(String status) {
        if (status == null || status.isBlank() || status.equalsIgnoreCase("ALL")) {
            return EnumSet.allOf(OrderStatus.class);
        }
        try {
            return EnumSet.of(OrderStatus.valueOf(status.trim().toUpperCase()));
        } catch (IllegalArgumentException e) {
            throw bad("Invalid status: " + status);
        }
    }

    private double averageRating(Driver driver) {
        Double avg = reviewRepository.averageDriverRating(driver.getId());
        return avg != null ? avg : nz(driver.getAverageRating());
    }

    private double earning(Order o) {
        return driverEarning(o.getDeliveryFee());
    }

    /** Day the earning counts for: deliveredAt, falling back to orderDate for legacy rows without it. */
    private LocalDate deliveryDay(Order o) {
        LocalDateTime t = o.getDeliveredAt() != null ? o.getDeliveredAt() : o.getOrderDate();
        return t.toLocalDate();
    }

    private static double nz(Double v) { return v == null ? 0.0 : v; }

    private static double round2(double v) { return Math.round(v * 100.0) / 100.0; }

    private ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}