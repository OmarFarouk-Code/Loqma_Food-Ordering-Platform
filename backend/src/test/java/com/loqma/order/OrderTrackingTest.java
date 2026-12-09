package com.loqma.order;

import com.loqma.common.enums.OrderStatus;
import com.loqma.customer.entity.Address;
import com.loqma.customer.repository.CustomerOrderRepository;
import com.loqma.customer.service.CurrentCustomerProvider;
import com.loqma.customer.service.CustomerOrderService;
import com.loqma.notification.service.NotificationService;
import com.loqma.order.entity.Order;
import com.loqma.order.repository.OrderRepository;
import com.loqma.order.service.OrderStatusService;
import com.loqma.owner.entity.Restaurant;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrderTrackingTest {

    @Mock
    private OrderRepository orderRepository;
    @Mock
    private CustomerOrderRepository customerOrderRepository;
    @Mock
    private CurrentCustomerProvider currentCustomer;
    @Mock
    private NotificationService notificationService;

    @Test
    void preparingTransitionRecordsTrackingTimestamp() {
        Order order = Order.builder()
                .id("order-1")
                .status(OrderStatus.ACCEPTED)
                .build();
        when(orderRepository.findById("order-1")).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Order updated = new OrderStatusService(orderRepository, notificationService)
                .moveToStatus("order-1", OrderStatus.PREPARING);

        assertEquals(OrderStatus.PREPARING, updated.getStatus());
        assertNotNull(updated.getPreparingAt());
        verify(notificationService).notifyStatusChange(updated, OrderStatus.PREPARING);
    }

    @Test
    void customerOrderResponseIncludesMilestoneTimestamps() {
        LocalDateTime placedAt = LocalDateTime.of(2026, 12, 9, 10, 0);
        LocalDateTime acceptedAt = placedAt.plusMinutes(2);
        LocalDateTime preparingAt = acceptedAt.plusMinutes(1);
        Order order = Order.builder()
                .id("order-1")
                .orderNumber("LQM-1")
                .status(OrderStatus.PREPARING)
                .orderDate(placedAt)
                .acceptedAt(acceptedAt)
                .preparingAt(preparingAt)
                .restaurant(Restaurant.builder()
                        .id("restaurant-1")
                        .name("Test Restaurant")
                        .build())
                .deliveryAddress(Address.builder().street("Main St").area("Downtown").build())
                .items(List.of())
                .build();
        when(currentCustomer.getCurrentCustomerId()).thenReturn("customer-1");
        when(customerOrderRepository.findByIdAndCustomerIdWithDetails("order-1", "customer-1"))
                .thenReturn(Optional.of(order));

        var response = new CustomerOrderService(customerOrderRepository, currentCustomer)
                .getMyOrder("order-1");

        assertEquals(placedAt, response.getOrderDate());
        assertEquals(acceptedAt, response.getAcceptedAt());
        assertEquals(preparingAt, response.getPreparingAt());
    }
}
