package com.loqma.order.service;

import com.loqma.common.enums.OrderStatus;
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

    public OrderStatusService(OrderRepository orderRepository, NotificationService notificationService) {
        this.orderRepository = orderRepository;
        this.notificationService = notificationService;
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
        notificationService.notifyStatusChange(saved, newStatus);
        return saved;
    }
}