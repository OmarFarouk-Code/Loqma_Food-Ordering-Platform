package com.loqma.customer.service;

import com.loqma.common.enums.OrderStatus;
import com.loqma.common.enums.PaymentStatus;
import com.loqma.customer.dto.CancelOrderResponse;
import com.loqma.order.entity.Order;
import com.loqma.order.entity.Payment;
import com.loqma.order.repository.OrderRepository;
import com.loqma.order.service.OrderStatusService;
import com.loqma.notification.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class CustomerOrderCancelService {

    private final OrderRepository orderRepository;
    private final OrderStatusService orderStatusService;
    private final NotificationService notificationService;
    private final CurrentCustomerProvider currentCustomer;

    @Transactional
    public CancelOrderResponse cancel(String orderId, String reason) {
        String customerId = currentCustomer.getCurrentCustomerId();

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

        // Hide other customers' orders behind the same 404
        if (!order.getCustomer().getId().equals(customerId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found");
        }

        // Clear message per current status; moveToStatus would also reject, but the UX is nicer this way
        OrderStatus current = order.getStatus();
        if (current != OrderStatus.PLACED && current != OrderStatus.ACCEPTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, whyCantCancel(current));
        }

        Order updated;
        try {
            updated = orderStatusService.moveToStatus(orderId, OrderStatus.CANCELLED);
        } catch (RuntimeException e) {
            // OrderStatusService rejected it (race with the restaurant accepting etc.)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This order can't be cancelled now");
        }

        updated.setCancelledAt(LocalDateTime.now());
        if (reason != null && !reason.isBlank()) {
            updated.setDeclineOrCancellationReason(reason.trim());
        }

        boolean refunded = false;
        Payment payment = updated.getPayment();
        if (payment != null && payment.getStatus() == PaymentStatus.PAID) {
            payment.setStatus(PaymentStatus.REFUNDED);   // fake refund
            refunded = true;
        }

        Order saved = orderRepository.save(updated);
        notificationService.notifyStatusChange(saved, OrderStatus.CANCELLED);

        return CancelOrderResponse.builder()
                .orderId(saved.getId())
                .orderNumber(saved.getOrderNumber())
                .status(saved.getStatus().name())
                .cancelledAt(saved.getCancelledAt())
                .reason(saved.getDeclineOrCancellationReason())
                .refunded(refunded)
                .build();
    }

    private String whyCantCancel(OrderStatus status) {
        return switch (status) {
            case CANCELLED -> "This order is already cancelled";
            case REJECTED -> "This order was rejected by the restaurant";
            case PREPARING -> "The restaurant is already preparing your order";
            case READY -> "Your order is ready for pickup";
            case PICKED_UP -> "Your order is already out for delivery";
            case DELIVERED -> "This order has been delivered";
            default -> "This order can't be cancelled";
        };
    }
}