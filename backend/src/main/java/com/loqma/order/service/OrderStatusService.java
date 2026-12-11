package com.loqma.order.service;

import com.loqma.common.enums.OrderStatus;
import com.loqma.common.enums.TransactionType;
import com.loqma.customer.entity.RewardAccount;
import com.loqma.customer.entity.RewardTransaction;
import com.loqma.customer.repository.CustomerRewardAccountRepository;
import com.loqma.customer.repository.CustomerRewardTransactionRepository;
import com.loqma.notification.service.NotificationService;
import com.loqma.order.entity.Order;
import com.loqma.order.repository.OrderRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;

@Service
public class OrderStatusService {

    private final OrderRepository orderRepository;
    private final NotificationService notificationService;
    private final CustomerRewardAccountRepository rewardAccountRepository;
    private final CustomerRewardTransactionRepository rewardTransactionRepository;

    public OrderStatusService(OrderRepository orderRepository, NotificationService notificationService,
                              CustomerRewardAccountRepository rewardAccountRepository,
                              CustomerRewardTransactionRepository rewardTransactionRepository) {
        this.orderRepository = orderRepository;
        this.notificationService = notificationService;
        this.rewardAccountRepository = rewardAccountRepository;
        this.rewardTransactionRepository = rewardTransactionRepository;
    }

    @Transactional
    public Order moveToStatus(String orderId, OrderStatus newStatus) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

        if (!OrderStatusRules.canMove(order.getStatus(), newStatus)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot move order from " + order.getStatus() + " to " + newStatus);
        }

        LocalDateTime now = LocalDateTime.now();
        order.setStatus(newStatus);
        switch (newStatus) {
            case ACCEPTED -> order.setAcceptedAt(now);
            case PREPARING -> order.setPreparingAt(now);
            case READY -> order.setReadyAt(now);
            case PICKED_UP -> order.setPickedUpAt(now);
            case DELIVERED -> order.setDeliveredAt(now);
            case CANCELLED -> order.setCancelledAt(now);
            default -> { }
        }

        Order saved = orderRepository.save(order);
        if (newStatus == OrderStatus.DELIVERED) {
            awardPoints(saved);
        }
        notificationService.notifyStatusChange(saved, newStatus);
        return saved;
    }

    private void awardPoints(Order order) {
        // Same basis as the cart's "You'll earn N points": the food subtotal, not fees or tax
        double subtotal = order.getSubtotal() == null ? 0.0 : order.getSubtotal();
        int points = (int) Math.floor(Math.max(0.0, subtotal) / 10.0);
        order.setPointsEarned(points);
        if (points == 0) {
            return;
        }

        var customer = order.getCustomer();
        String customerId = customer.getId();
        RewardAccount account = rewardAccountRepository.findByCustomerIdForUpdate(customerId)
                .orElseGet(() -> RewardAccount.builder()
                        .customer(customer)
                        .balance(customer.getPointsBalance() == null ? 0 : customer.getPointsBalance())
                        .egpValue((customer.getPointsBalance() == null ? 0 : customer.getPointsBalance()) * 0.10)
                        .build());
        int newBalance = (account.getBalance() == null ? 0 : account.getBalance()) + points;
        account.setBalance(newBalance);
        account.setEgpValue(newBalance * 0.10);
        customer.setPointsBalance(newBalance);
        rewardAccountRepository.save(account);

        rewardTransactionRepository.save(RewardTransaction.builder()
                .account(account)
                .order(order)
                .orderNumber(order.getOrderNumber())
                .restaurantName(order.getRestaurant().getName())
                .date(LocalDateTime.now())
                .pointsChange(points)
                .type(TransactionType.EARNED)
                .build());
    }
}