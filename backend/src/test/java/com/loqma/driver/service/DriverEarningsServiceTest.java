package com.loqma.driver.service;

import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.OrderStatus;
import com.loqma.driver.dto.DriverDtos.EarningsResponse;
import com.loqma.driver.dto.DriverDtos.HistoryResponse;
import com.loqma.driver.entity.Driver;
import com.loqma.driver.repository.DriverOrderRepository;
import com.loqma.driver.repository.DriverRepository;
import com.loqma.driver.repository.DriverReviewRepository;
import com.loqma.order.entity.Order;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DriverEarningsServiceTest {

    @Mock private DriverRepository driverRepository;
    @Mock private DriverOrderRepository orderRepository;
    @Mock private DriverReviewRepository reviewRepository;

    @InjectMocks private DriverEarningsService service;

    private Driver driver;

    @BeforeEach
    void setUp() {
        driver = new Driver();
        driver.setId("driver-1");
        lenient().when(driverRepository.findById("driver-1")).thenReturn(Optional.of(driver));
    }

    private Order delivered(double fee, LocalDateTime orderDate, LocalDateTime deliveredAt) {
        return Order.builder()
                .id("o-" + fee)
                .status(OrderStatus.DELIVERED)
                .deliveryFee(fee)
                .orderDate(orderDate)
                .deliveredAt(deliveredAt)
                .build();
    }

    @Test
    void deactivatedDriverCanStillSeeEarnings() {
        driver.setStatus(AccountStatus.DEACTIVATED);
        LocalDateTime now = LocalDateTime.now();
        // ordered yesterday late, delivered today: counts as today's earning
        when(orderRepository.findByDriver_IdAndStatus("driver-1", OrderStatus.DELIVERED))
                .thenReturn(List.of(delivered(20.0, now.minusDays(1), now)));

        EarningsResponse r = service.getEarnings("driver-1");

        assertEquals(12.0, r.todayEarnings(), 0.001);
        assertEquals(12.0, r.totalEarnings(), 0.001);
        assertEquals(1, r.completedOrders());
        assertEquals(LocalDate.now(), r.dailyEarnings().get(0).date());
    }

    @Test
    void deactivatedDriverCanStillSeeHistoryFilteredByDeliveryDate() {
        driver.setStatus(AccountStatus.DEACTIVATED);
        when(orderRepository.findDriverHistoryByActivityDate(eq("driver-1"), any(), any(), any(), any()))
                .thenReturn(new PageImpl<>(List.of()));

        HistoryResponse r = service.getHistory("driver-1", LocalDate.now(), LocalDate.now(), null, 0, 20);

        assertEquals(0, r.items().size());
        verify(orderRepository).findDriverHistoryByActivityDate(eq("driver-1"), any(),
                eq(LocalDate.now().atStartOfDay()), eq(LocalDate.now().plusDays(1).atStartOfDay()), any());
    }

    @Test
    void pendingDriverIsStillRefused() {
        driver.setStatus(AccountStatus.PENDING_APPROVAL);

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> service.getEarnings("driver-1"));
        assertEquals(HttpStatus.FORBIDDEN, e.getStatusCode());
    }

    @Test
    void driverShareIsSixtyPercentOfTheDeliveryFee() {
        assertEquals(15.0, DriverEarningsService.driverEarning(25.0), 0.001);
        assertEquals(0.0, DriverEarningsService.driverEarning(null), 0.001);
    }
}
