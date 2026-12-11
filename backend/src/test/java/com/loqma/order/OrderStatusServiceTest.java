package com.loqma.order;

import com.loqma.common.enums.OrderStatus;
import com.loqma.common.enums.TransactionType;
import com.loqma.customer.entity.Customer;
import com.loqma.customer.entity.RewardAccount;
import com.loqma.customer.entity.RewardTransaction;
import com.loqma.customer.repository.CustomerRewardAccountRepository;
import com.loqma.customer.repository.CustomerRewardTransactionRepository;
import com.loqma.notification.service.NotificationService;
import com.loqma.order.entity.Order;
import com.loqma.order.repository.OrderRepository;
import com.loqma.order.service.OrderStatusService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrderStatusServiceTest {

    @Mock
    private OrderRepository orderRepository;
    @Mock
    private NotificationService notificationService;
    @Mock
    private CustomerRewardAccountRepository rewardAccountRepository;
    @Mock
    private CustomerRewardTransactionRepository rewardTransactionRepository;
    @InjectMocks
    private OrderStatusService service;

    @Test
    void deliveryCreditsPointsToRewardAccountAndRecordsTransaction() {
        Customer customer = new Customer();
        customer.setId("customer-1");
        RewardAccount account = RewardAccount.builder()
                .customer(customer)
                .balance(40)
                .egpValue(4.0)
                .build();
        Order order = Order.builder()
                .id("order-1")
                .orderNumber("LQ-1")
                .status(OrderStatus.PICKED_UP)
                .customer(customer)
                .restaurant(com.loqma.owner.entity.Restaurant.builder().name("Restaurant").build())
                .subtotal(125.0)
                .totalAmount(160.0)
                .build();

        when(orderRepository.findById("order-1")).thenReturn(Optional.of(order));
        when(orderRepository.save(order)).thenReturn(order);
        when(rewardAccountRepository.findByCustomerIdForUpdate("customer-1"))
                .thenReturn(Optional.of(account));
        when(rewardAccountRepository.save(account)).thenReturn(account);

        Order delivered = service.moveToStatus("order-1", OrderStatus.DELIVERED);

        assertEquals(12, delivered.getPointsEarned());
        assertEquals(52, account.getBalance());
        assertEquals(5.2, account.getEgpValue());
        assertEquals(52, customer.getPointsBalance());
        ArgumentCaptor<RewardTransaction> transaction = ArgumentCaptor.forClass(RewardTransaction.class);
        verify(rewardTransactionRepository).save(transaction.capture());
        assertEquals(12, transaction.getValue().getPointsChange());
        assertEquals(TransactionType.EARNED, transaction.getValue().getType());
        assertNotNull(transaction.getValue().getDate());
    }

    @Test
    void deliveryBelowTenPoundsDoesNotCreateRewardAccountOrTransaction() {
        Customer customer = new Customer();
        customer.setId("customer-1");
        Order order = Order.builder()
                .id("order-1")
                .status(OrderStatus.PICKED_UP)
                .customer(customer)
                .subtotal(9.99)
                .totalAmount(30.0)
                .build();
        when(orderRepository.findById("order-1")).thenReturn(Optional.of(order));
        when(orderRepository.save(order)).thenReturn(order);

        service.moveToStatus("order-1", OrderStatus.DELIVERED);

        assertEquals(0, order.getPointsEarned());
        verifyNoInteractions(rewardAccountRepository, rewardTransactionRepository);
    }
}
