package com.loqma.admin.service;

import com.loqma.admin.dto.OrderDetailResponse;
import com.loqma.admin.dto.OrderSummaryResponse;
import com.loqma.admin.entity.Admin;
import com.loqma.admin.repository.AdminOrderRepository;
import com.loqma.admin.repository.AdminUserRepository;
import com.loqma.common.enums.OrderStatus;
import com.loqma.common.enums.PaymentMethod;
import com.loqma.common.enums.PaymentStatus;
import com.loqma.common.enums.TransactionType;
import com.loqma.customer.entity.RewardAccount;
import com.loqma.customer.entity.RewardTransaction;
import com.loqma.customer.repository.CustomerRewardAccountRepository;
import com.loqma.customer.repository.CustomerRewardTransactionRepository;
import com.loqma.customer.service.CustomerOrderCancelService;
import com.loqma.order.entity.Order;
import com.loqma.order.entity.Payment;
import com.loqma.order.service.OrderStatusService;
import org.hibernate.Hibernate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class OrderMonitorService {

    /** Same conversion as CustomerRewardsService.EGP_PER_POINT (package-private there). */
    private static final double EGP_PER_POINT = 0.10;

    private final AdminOrderRepository adminOrderRepository;
    private final AdminUserRepository adminUserRepository;
    private final OrderStatusService orderStatusService;
    private final CustomerRewardAccountRepository rewardAccountRepository;
    private final CustomerRewardTransactionRepository rewardTransactionRepository;
    private final CustomerOrderCancelService customerOrderCancelService;

    public OrderMonitorService(AdminOrderRepository adminOrderRepository,
                               AdminUserRepository adminUserRepository,
                               OrderStatusService orderStatusService,
                               CustomerRewardAccountRepository rewardAccountRepository,
                               CustomerRewardTransactionRepository rewardTransactionRepository,
                               CustomerOrderCancelService customerOrderCancelService) {
        this.customerOrderCancelService = customerOrderCancelService;
        this.adminOrderRepository = adminOrderRepository;
        this.adminUserRepository = adminUserRepository;
        this.orderStatusService = orderStatusService;
        this.rewardAccountRepository = rewardAccountRepository;
        this.rewardTransactionRepository = rewardTransactionRepository;
    }

    @Transactional(readOnly = true)
    public List<OrderSummaryResponse> getOrders(OrderStatus status) {
        List<Order> orders = (status != null)
                ? adminOrderRepository.findByStatusOrderByOrderDateDesc(status)
                : adminOrderRepository.findAllByOrderByOrderDateDesc();

        return orders.stream()
                .map(OrderSummaryResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderDetailResponse getOrderById(String id) {
        Order order = adminOrderRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        return OrderDetailResponse.fromEntity(order);
    }

    /**
     * Admin cancellation. OrderStatusService enforces the rules (only PLACED/ACCEPTED -> 409 otherwise)
     * and sends the CANCELLED notification. Card payments that were charged are refunded and
     * redeemed points go back to the customer, like a customer cancellation.
     */
    @Transactional
    public OrderDetailResponse cancelOrder(String orderId, String reason, String adminUserId) {
        if (reason == null || reason.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A cancellation reason is required");
        }
        String trimmedReason = reason.trim();
        if (trimmedReason.length() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Cancellation reason must be at most 500 characters");
        }

        Admin admin = findAdmin(adminUserId);

        Order order = orderStatusService.moveToStatus(orderId, OrderStatus.CANCELLED);
        order.setCancelledByAdmin(admin);
        order.setDeclineOrCancellationReason(trimmedReason);

        Payment payment = order.getPayment();
        if (payment != null
                && payment.getPaymentMethod() == PaymentMethod.Bank_CARD
                && payment.getStatus() == PaymentStatus.PAID) {
            payment.setStatus(PaymentStatus.REFUNDED);   // fake refund, same as the customer flow
        }

        Order saved = adminOrderRepository.save(order);
        returnRedeemedPoints(saved);
        customerOrderCancelService.releaseCoupon(saved.getId());
        return OrderDetailResponse.fromEntity(saved);
    }

    private void returnRedeemedPoints(Order order) {
        Integer redeemed = order.getPointsRedeemed();
        if (redeemed == null || redeemed <= 0 || order.getCustomer() == null) {
            return;
        }
        RewardAccount account = rewardAccountRepository
                .findByCustomerIdForUpdate(order.getCustomer().getId()).orElse(null);
        if (account == null) {
            return;
        }
        int newBalance = (account.getBalance() == null ? 0 : account.getBalance()) + redeemed;
        account.setBalance(newBalance);
        account.setEgpValue(Math.round(newBalance * EGP_PER_POINT * 100.0) / 100.0);
        account.getCustomer().setPointsBalance(newBalance);
        rewardAccountRepository.save(account);

        rewardTransactionRepository.save(RewardTransaction.builder()
                .account(account)
                .order(order)
                .orderNumber(order.getOrderNumber())
                .restaurantName(order.getRestaurant() != null ? order.getRestaurant().getName() : null)
                .date(LocalDateTime.now())
                .pointsChange(redeemed)
                .type(TransactionType.ADJUSTMENT)
                .build());
    }

    private Admin findAdmin(String adminUserId) {
        if (adminUserId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please log in as an admin");
        }
        Object user = adminUserRepository.findById(adminUserId).map(Hibernate::unproxy).orElse(null);
        if (user instanceof Admin admin) {
            return admin;
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only admins can cancel orders");
    }
}
