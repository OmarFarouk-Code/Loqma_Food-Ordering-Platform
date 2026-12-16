package com.loqma.driver.service;

import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.OrderStatus;
import com.loqma.driver.dto.DeliveryStepResponse;
import com.loqma.driver.entity.Driver;
import com.loqma.driver.repository.DriverOrderRepository;
import com.loqma.driver.repository.DriverRepository;
import com.loqma.order.entity.Order;
import com.loqma.order.service.OrderStatusService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DeliveryStepServiceTest {

    @Mock private CurrentDriverProvider currentDriverProvider;
    @Mock private DriverOrderRepository orderRepository;
    @Mock private DriverRepository driverRepository;
    @Mock private OrderStatusService orderStatusService;

    private DeliveryStepService service;
    private Driver driver;
    private Order order;

    @BeforeEach
    void setUp() {
        service = new DeliveryStepService(currentDriverProvider, orderRepository, driverRepository,
                orderStatusService, new DeliveryPolicy(90));
        driver = new Driver();
        driver.setId("driver-1");
        driver.setStatus(AccountStatus.ACTIVE);
        driver.setTotalEarnings(10.0);
        order = Order.builder()
                .id("order-1")
                .orderNumber("LQ-1")
                .status(OrderStatus.PICKED_UP)
                .driver(driver)
                .deliveryFee(25.0)
                .totalAmount(120.0)
                .build();
        when(currentDriverProvider.getDriver()).thenReturn(driver);
        when(orderRepository.findByIdAndDriver_Id("order-1", "driver-1")).thenReturn(Optional.of(order));
    }

    private void moveSucceeds(OrderStatus to) {
        when(orderStatusService.moveToStatus("order-1", to)).thenAnswer(inv -> {
            order.setStatus(to);
            return order;
        });
    }

    @Test
    void deliveryAddsTheDriversShareToTotalEarnings() {
        moveSucceeds(OrderStatus.DELIVERED);

        DeliveryStepResponse response = service.markDelivered("order-1");

        assertEquals("DELIVERED", response.status());
        // 60% of the 25.0 delivery fee, same rule as the earnings page
        assertEquals(10.0 + DriverEarningsService.driverEarning(25.0), driver.getTotalEarnings(), 0.001);
        assertEquals(25.0, driver.getTotalEarnings(), 0.001);
        verify(driverRepository).save(driver);
    }

    @Test
    void deactivatedDriverCanStillFinishTheirDelivery() {
        driver.setStatus(AccountStatus.DEACTIVATED);
        moveSucceeds(OrderStatus.DELIVERED);

        service.markDelivered("order-1");

        assertEquals(25.0, driver.getTotalEarnings(), 0.001);
    }

    @Test
    void driverWhoseAccountCannotContinueIsRefused() {
        driver.setStatus(AccountStatus.PENDING_APPROVAL);

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> service.markDelivered("order-1"));
        assertEquals(HttpStatus.FORBIDDEN, e.getStatusCode());
        verify(orderStatusService, never()).moveToStatus(anyString(), any());
        assertEquals(10.0, driver.getTotalEarnings(), 0.001);
    }

    @Test
    void pickupAlsoChecksTheDeliveryPolicy() {
        order.setStatus(OrderStatus.READY);
        driver.setStatus(AccountStatus.REJECTED);

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> service.markPickedUp("order-1"));
        assertEquals(HttpStatus.FORBIDDEN, e.getStatusCode());
        verify(orderStatusService, never()).moveToStatus(anyString(), any());
    }
}
