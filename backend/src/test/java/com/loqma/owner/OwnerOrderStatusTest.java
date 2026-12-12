package com.loqma.owner;

import com.loqma.common.enums.OrderStatus;
import com.loqma.driver.entity.Driver;
import com.loqma.order.entity.Order;
import com.loqma.order.service.OrderStatusRules;
import com.loqma.owner.entity.Restaurant;
import com.loqma.owner.exception.ConflictException;
import com.loqma.owner.repository.OwnerMenuItemRepository;
import com.loqma.owner.repository.OwnerOrderRepository;
import com.loqma.owner.service.CurrentOwnerProvider;
import com.loqma.owner.service.OrderNotifier;
import com.loqma.owner.service.OwnerOrderService;
import com.loqma.owner.service.PreparingScheduler;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OwnerOrderStatusTest {

    @Mock private OwnerOrderRepository orderRepository;
    @Mock private OwnerMenuItemRepository menuItemRepository;
    @Mock private CurrentOwnerProvider currentOwner;
    @Mock private OrderNotifier notifier;

    @InjectMocks private OwnerOrderService service;

    private final Restaurant restaurant = Restaurant.builder().id("r1").build();

    @BeforeEach
    void setUp() {
        lenient().when(currentOwner.getRestaurant()).thenReturn(restaurant);
    }

    private Order order(OrderStatus status) {
        Order o = Order.builder().id("o1").status(status).restaurant(restaurant).build();
        when(orderRepository.findByIdAndRestaurantId("o1", "r1")).thenReturn(Optional.of(o));
        return o;
    }

    @Test
    void rulesAllowTheOwnersUndoButNotSkippingPreparing() {
        assertTrue(OrderStatusRules.canMove(OrderStatus.READY, OrderStatus.PREPARING));
        assertFalse(OrderStatusRules.canMove(OrderStatus.ACCEPTED, OrderStatus.READY));
    }

    @Test
    void markReadyFromAcceptedGoesThroughPreparing() {
        order(OrderStatus.ACCEPTED);
        when(orderRepository.markReady(eq("o1"), any())).thenReturn(0);

        assertThrows(ConflictException.class, () -> service.markReady("o1"));

        verify(orderRepository).startPreparing(eq("o1"), any());
        verify(orderRepository).markReady(eq("o1"), any());
    }

    @Test
    void markReadyFailsIfTheOrderChangedMeanwhile() {
        order(OrderStatus.PREPARING);
        when(orderRepository.markReady(eq("o1"), any())).thenReturn(0); // e.g. customer cancelled

        assertThrows(ConflictException.class, () -> service.markReady("o1"));
        verify(orderRepository, never()).startPreparing(any(), any());
        verify(notifier, never()).statusChanged(any());
    }

    @Test
    void undoReadyLosesToADriverWhoClaimedAtTheSameMoment() {
        order(OrderStatus.READY);
        when(orderRepository.undoReady(eq("o1"), any())).thenReturn(0);

        assertThrows(ConflictException.class, () -> service.undoReady("o1"));
        verify(orderRepository, never()).save(any());
        verify(notifier, never()).statusChanged(any());
    }

    @Test
    void undoReadyRefusedOnceADriverHasTheOrder() {
        Order o = order(OrderStatus.READY);
        o.setDriver(new Driver());

        assertThrows(ConflictException.class, () -> service.undoReady("o1"));
        verify(orderRepository, never()).undoReady(any(), any());
    }

    @Test
    void schedulerOnlyNotifiesWhenItActuallyMovedTheOrder() {
        PreparingScheduler scheduler = new PreparingScheduler(orderRepository, notifier);
        Order stillAccepted = Order.builder().id("a").build();
        Order alreadyReady = Order.builder().id("b").build();
        when(orderRepository.findByStatusAndAcceptedAtBefore(eq(OrderStatus.ACCEPTED), any()))
                .thenReturn(List.of(stillAccepted, alreadyReady));
        when(orderRepository.startPreparing(eq("a"), any())).thenReturn(1);
        when(orderRepository.startPreparing(eq("b"), any())).thenReturn(0); // owner marked it ready
        when(orderRepository.findById("a")).thenReturn(Optional.of(stillAccepted));

        scheduler.moveAcceptedToPreparing();

        verify(notifier).statusChanged(stillAccepted);
        verify(notifier, never()).statusChanged(alreadyReady);
        verify(orderRepository, never()).save(any());
    }
}
