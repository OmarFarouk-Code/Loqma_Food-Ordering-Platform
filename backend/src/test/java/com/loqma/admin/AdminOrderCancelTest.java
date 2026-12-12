package com.loqma.admin;

import com.loqma.admin.dto.OrderDetailResponse;
import com.loqma.admin.entity.Admin;
import com.loqma.admin.repository.AdminOrderRepository;
import com.loqma.admin.repository.AdminUserRepository;
import com.loqma.admin.service.OrderMonitorService;
import com.loqma.common.enums.OrderStatus;
import com.loqma.common.enums.PaymentMethod;
import com.loqma.common.enums.PaymentStatus;
import com.loqma.common.enums.TransactionType;
import com.loqma.common.enums.UserRole;
import com.loqma.customer.entity.Customer;
import com.loqma.customer.entity.RewardAccount;
import com.loqma.customer.entity.RewardTransaction;
import com.loqma.customer.repository.CustomerRewardAccountRepository;
import com.loqma.customer.repository.CustomerRewardTransactionRepository;
import com.loqma.notification.service.NotificationService;
import com.loqma.order.entity.Order;
import com.loqma.order.entity.Payment;
import com.loqma.order.repository.OrderRepository;
import com.loqma.order.service.OrderStatusService;
import com.loqma.owner.entity.Restaurant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminOrderCancelTest {

    // Used by the real OrderStatusService, so its transition rules are exercised
    @Mock private OrderRepository orderRepository;
    @Mock private NotificationService notificationService;

    @Mock private AdminOrderRepository adminOrderRepository;
    @Mock private AdminUserRepository adminUserRepository;
    @Mock private CustomerRewardAccountRepository rewardAccountRepository;
    @Mock private CustomerRewardTransactionRepository rewardTransactionRepository;
    @Mock private com.loqma.customer.service.CustomerOrderCancelService customerOrderCancelService;

    private OrderMonitorService service;
    private Admin admin;
    private Customer customer;

    @BeforeEach
    void setUp() {
        OrderStatusService statusService = new OrderStatusService(orderRepository, notificationService,
                rewardAccountRepository, rewardTransactionRepository);
        service = new OrderMonitorService(adminOrderRepository, adminUserRepository, statusService,
                rewardAccountRepository, rewardTransactionRepository, customerOrderCancelService);

        admin = new Admin();
        admin.setId("admin-1");
        admin.setRole(UserRole.ADMIN);
        customer = new Customer();
        customer.setId("cust-1");
        customer.setPointsBalance(10);
    }

    private Order order(OrderStatus status, PaymentMethod method, PaymentStatus paymentStatus, int pointsRedeemed) {
        Order o = Order.builder()
                .id("o1").orderNumber("LQ-1").status(status)
                .customer(customer)
                .restaurant(Restaurant.builder().id("r1").name("Pizza Forno").build())
                .totalAmount(200.0).subtotal(180.0).deliveryFee(20.0).tax(0.0)
                .pointsRedeemed(pointsRedeemed)
                .build();
        o.setPayment(Payment.builder().order(o).paymentMethod(method).status(paymentStatus).amount(200.0).build());
        lenient().when(orderRepository.findById("o1")).thenReturn(Optional.of(o));
        lenient().when(orderRepository.save(o)).thenReturn(o);
        lenient().when(adminOrderRepository.save(o)).thenReturn(o);
        return o;
    }

    private void callerIsAdmin() {
        when(adminUserRepository.findById("admin-1")).thenReturn(Optional.of(admin));
    }

    @Test
    void cancelFromPlacedRefundsCardPaymentAndReturnsPoints() {
        callerIsAdmin();
        Order o = order(OrderStatus.PLACED, PaymentMethod.Bank_CARD, PaymentStatus.PAID, 50);
        RewardAccount account = RewardAccount.builder().customer(customer).balance(10).egpValue(1.0).build();
        when(rewardAccountRepository.findByCustomerIdForUpdate("cust-1")).thenReturn(Optional.of(account));

        OrderDetailResponse res = service.cancelOrder("o1", "  restaurant closed  ", "admin-1");

        assertEquals(OrderStatus.CANCELLED, o.getStatus());
        assertEquals(OrderStatus.CANCELLED, res.getStatus());
        assertNotNull(o.getCancelledAt());
        assertSame(admin, o.getCancelledByAdmin());
        assertEquals("restaurant closed", o.getDeclineOrCancellationReason());
        assertEquals(PaymentStatus.REFUNDED, o.getPayment().getStatus());

        assertEquals(60, account.getBalance());
        assertEquals(6.0, account.getEgpValue());
        assertEquals(60, customer.getPointsBalance());
        ArgumentCaptor<RewardTransaction> tx = ArgumentCaptor.forClass(RewardTransaction.class);
        verify(rewardTransactionRepository).save(tx.capture());
        assertEquals(50, tx.getValue().getPointsChange());
        assertEquals(TransactionType.ADJUSTMENT, tx.getValue().getType());
        verify(notificationService).notifyStatusChange(o, OrderStatus.CANCELLED);
    }

    @Test
    void cancelFromAcceptedLeavesUnpaidCashOrderAlone() {
        callerIsAdmin();
        Order o = order(OrderStatus.ACCEPTED, PaymentMethod.Cash_On_Delivery, PaymentStatus.PENDING, 0);

        service.cancelOrder("o1", "fraud", "admin-1");

        assertEquals(OrderStatus.CANCELLED, o.getStatus());
        assertEquals(PaymentStatus.PENDING, o.getPayment().getStatus());
        verifyNoInteractions(rewardAccountRepository, rewardTransactionRepository);
    }

    @Test
    void cancelOnceThePreparingStartedIs409() {
        callerIsAdmin();
        Order o = order(OrderStatus.PREPARING, PaymentMethod.Bank_CARD, PaymentStatus.PAID, 50);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.cancelOrder("o1", "late", "admin-1"));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertEquals(OrderStatus.PREPARING, o.getStatus());
        assertEquals(PaymentStatus.PAID, o.getPayment().getStatus());
        verify(adminOrderRepository, never()).save(any());
        verifyNoInteractions(rewardAccountRepository, rewardTransactionRepository);
    }

    @Test
    void cancelWithoutReasonIs400() {
        for (String reason : new String[]{null, "", "   "}) {
            ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                    () -> service.cancelOrder("o1", reason, "admin-1"));
            assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        }
        verifyNoInteractions(orderRepository, adminOrderRepository);
    }

    @Test
    void nonAdminCallerIs403() {
        Customer notAdmin = new Customer();
        notAdmin.setId("cust-1");
        when(adminUserRepository.findById("cust-1")).thenReturn(Optional.of(notAdmin));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.cancelOrder("o1", "test", "cust-1"));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode());
        verifyNoInteractions(orderRepository);
    }
}
