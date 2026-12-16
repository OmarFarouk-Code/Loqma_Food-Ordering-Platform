package com.loqma.notification.service;

import com.loqma.auth.entity.User;
import com.loqma.auth.repository.UserRepository;
import com.loqma.common.enums.OrderStatus;
import com.loqma.customer.entity.Customer;
import com.loqma.driver.entity.Driver;
import com.loqma.notification.dto.NotificationResponse;
import com.loqma.notification.entity.Notification;
import com.loqma.notification.repository.NotificationRepository;
import com.loqma.order.entity.Order;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    public NotificationService(NotificationRepository notificationRepository, UserRepository userRepository) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> list(String userId) {
        User user = findUser(userId);
        return notificationRepository.findByUserIdOrderByTimestampDesc(user.getId())
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public long unreadCount(String userId) {
        return notificationRepository.countUnread(findUser(userId).getId());
    }

    @Transactional
    public int markAllRead(String userId) {
        return notificationRepository.markAllRead(findUser(userId).getId());
    }

    @Transactional
    public void markRead(String userId, String notificationId) {
        if (notificationRepository.markRead(notificationId, findUser(userId).getId()) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found");
        }
    }

    @Transactional
    public int clearAll(String userId) {
        return notificationRepository.deleteAllForUser(findUser(userId).getId());
    }

    /** Called by OrderStatusService on every status change (and by the customer team when an order is placed). */
    @Transactional
    public void notifyStatusChange(Order order, OrderStatus status) {
        LocalDateTime now = LocalDateTime.now();

        Customer customer = order.getCustomer();
        if (customer != null) {
            notificationRepository.save(build(customer, order, status, customerText(order, status), now));
        }
        Driver driver = order.getDriver();
        if (driver != null) {
            String text = "Order #" + order.getOrderNumber() + " is now: "
                    + status.name().toLowerCase().replace('_', ' ') + ".";
            notificationRepository.save(build(driver, order, status, text, now));
        }
    }

    private Notification build(User user, Order order, OrderStatus status, String text, LocalDateTime now) {
        String restaurantName = order.getRestaurant() == null ? null : order.getRestaurant().getName();
        return Notification.builder()
                .user(user)
                .order(order)
                .title(title(status))
                .text(text)
                .icon(status.name().toLowerCase())
                .restaurantName(restaurantName)
                .timestamp(now)
                .build();

    }

    private String title(OrderStatus status) {
        return switch (status) {
            case PLACED -> "Order placed";
            case ACCEPTED -> "Order accepted";
            case PREPARING -> "Preparing your order";
            case READY -> "Order ready";
            case PICKED_UP -> "Order picked up";
            case DELIVERED -> "Order delivered";
            case REJECTED -> "Order rejected";
            case CANCELLED -> "Order cancelled";
        };
    }

    private String customerText(Order order, OrderStatus status) {
        String n = "#" + order.getOrderNumber();
        String reason = order.getDeclineOrCancellationReason();
        String suffix = reason == null || reason.isBlank() ? "" : " Reason: " + reason;
        return switch (status) {
            case PLACED -> "Your order " + n + " has been placed.";
            case ACCEPTED -> "The restaurant accepted your order " + n + ".";
            case PREPARING -> "Your order " + n + " is being prepared.";
            case READY -> "Your order " + n + " is ready for pickup.";
            case PICKED_UP -> "Your order " + n + " is on its way.";
            case DELIVERED -> "Your order " + n + " was delivered. Enjoy your meal!";
            case REJECTED -> "Sorry, the restaurant could not accept your order " + n + "." + suffix;
            case CANCELLED -> "Your order " + n + " was cancelled." + suffix;
        };
    }

    private User findUser(String userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    }

    private NotificationResponse toResponse(Notification n) {
        return new NotificationResponse(n.getId(), n.getTitle(), n.getText(), n.getIcon(),
                n.getRestaurantName(), n.getOrder() == null ? null : n.getOrder().getId(),
                n.getTimestamp(), Boolean.TRUE.equals(n.getIsRead()));
    }
}