package com.loqma.customer.service;

import com.loqma.common.enums.OrderStatus;
import com.loqma.common.enums.PaymentStatus;
import com.loqma.common.enums.TransactionType;
import com.loqma.customer.dto.CancelOrderResponse;
import com.loqma.customer.entity.RewardAccount;
import com.loqma.customer.entity.RewardTransaction;
import com.loqma.customer.repository.CustomerRewardAccountRepository;
import com.loqma.customer.repository.CouponRedemptionRepository;
import com.loqma.customer.repository.CustomerRewardTransactionRepository;
import com.loqma.order.entity.Coupon;
import com.loqma.order.entity.Order;
import com.loqma.order.entity.Payment;
import com.loqma.order.repository.OrderRepository;
import com.loqma.order.service.OrderStatusService;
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
    private final CurrentCustomerProvider currentCustomer;
    private final CustomerRewardAccountRepository rewardAccountRepository;
    private final CustomerRewardTransactionRepository rewardTransactionRepository;
    private final CouponRedemptionRepository redemptionRepository;

    /** A cancelled order gives the coupon back: the customer may use it again, and it stops counting. */
    @Transactional
    public void releaseCoupon(String orderId) {
        redemptionRepository.findByOrder_Id(orderId).ifPresent(redemption -> {
            Coupon coupon = redemption.getCoupon();
            int used = coupon.getUsageCount() == null ? 0 : coupon.getUsageCount();
            coupon.setUsageCount(Math.max(0, used - 1));
            redemptionRepository.delete(redemption);
        });
    }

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

        // Set before the status change so the notification it sends includes the reason
        if (reason != null && !reason.isBlank()) {
            order.setDeclineOrCancellationReason(reason.trim());
        }

        Order updated;
        try {
            updated = orderStatusService.moveToStatus(orderId, OrderStatus.CANCELLED);
        } catch (RuntimeException e) {
            // OrderStatusService rejected it (race with the restaurant accepting etc.)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This order can't be cancelled now");
        }

        boolean refunded = false;
        Payment payment = updated.getPayment();
        if (payment != null && payment.getStatus() == PaymentStatus.PAID) {
            payment.setStatus(PaymentStatus.REFUNDED);   // fake refund
            refunded = true;
        }

        Order saved = orderRepository.save(updated);

        Integer redeemed = saved.getPointsRedeemed();
        if (redeemed != null && redeemed > 0) {
            RewardAccount account = rewardAccountRepository.findByCustomerIdForUpdate(customerId).orElse(null);
            if (account != null) {
                int newBalance = (account.getBalance() == null ? 0 : account.getBalance()) + redeemed;
                account.setBalance(newBalance);
                account.setEgpValue(Math.round(newBalance * CustomerRewardsService.EGP_PER_POINT * 100.0) / 100.0);
                account.getCustomer().setPointsBalance(newBalance);
                rewardAccountRepository.save(account);

                rewardTransactionRepository.save(RewardTransaction.builder()
                        .account(account)
                        .order(saved)
                        .orderNumber(saved.getOrderNumber())
                        .restaurantName(saved.getRestaurant() != null ? saved.getRestaurant().getName() : null)
                        .date(LocalDateTime.now())
                        .pointsChange(redeemed)
                        .type(TransactionType.ADJUSTMENT)
                        .build());
            }
        }

        releaseCoupon(orderId);
        // No notification here: orderStatusService.moveToStatus already sent the CANCELLED one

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