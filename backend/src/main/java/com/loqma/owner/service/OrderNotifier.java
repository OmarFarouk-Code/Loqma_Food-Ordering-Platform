package com.loqma.owner.service;

import com.loqma.notification.entity.Notification;
import com.loqma.order.entity.Order;
import com.loqma.owner.repository.OwnerNotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
public class OrderNotifier {

    private final OwnerNotificationRepository notificationRepository;

    public void statusChanged(Order o) {
        String restaurant = o.getRestaurant().getName();
        String number = o.getOrderNumber();
        String title;
        String text;
        String icon;

        switch (o.getStatus()) {
            case ACCEPTED -> {
                title = "Order accepted";
                text = restaurant + " accepted your order " + number + ".";
                icon = "order-accepted";
            }
            case PREPARING -> {
                title = "Preparing your order";
                text = restaurant + " is preparing your order " + number + ".";
                icon = "order-preparing";
            }
            case READY -> {
                title = "Order is ready";
                text = "Your order " + number + " is ready and waiting for a driver.";
                icon = "order-ready";
            }
            case REJECTED -> {
                title = "Order declined";
                text = restaurant + " couldn't take your order " + number + ". Reason: "
                        + o.getDeclineOrCancellationReason();
                icon = "order-declined";
            }
            default -> {
                return;
            }
        }

        notificationRepository.save(Notification.builder()
                .user(o.getCustomer())
                .order(o)
                .title(title)
                .text(text)
                .icon(icon)
                .restaurantName(restaurant)
                .timestamp(LocalDateTime.now())
                .build());
    }
}