package com.loqma.driver.service;

import com.loqma.common.enums.OrderStatus;
import com.loqma.driver.entity.Driver;
import com.loqma.driver.entity.DriverOffer;
import com.loqma.driver.entity.OfferStatus;
import com.loqma.driver.repository.DriverOfferRepository;
import com.loqma.driver.repository.DriverOrderRepository;
import com.loqma.notification.entity.Notification;
import com.loqma.notification.repository.NotificationRepository;
import com.loqma.order.entity.Order;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Component
@RequiredArgsConstructor
public class OfferDispatcher {

    private final DriverOfferRepository offerRepository;
    private final DriverOrderRepository orderRepository;
    private final NotificationRepository notificationRepository;
    private final DeliveryPolicy deliveryPolicy;

    @Value("${loqma.delivery.reoffer-cooldown-seconds:300}")
    private long reofferCooldownSeconds;

    @Scheduled(fixedDelayString = "${loqma.delivery.dispatch-interval-ms:5000}")
    @Transactional
    public void dispatch() {
        LocalDateTime now = LocalDateTime.now();
        expireOffers(now);
        offerReadyOrders(now);
    }

    private void expireOffers(LocalDateTime now) {
        for (DriverOffer offer : offerRepository.findByStatus(OfferStatus.PENDING)) {
            Order order = offer.getOrder();
            boolean orderGone = order.getStatus() != OrderStatus.READY || order.getDriver() != null;
            if (orderGone || deliveryPolicy.isOfferExpired(offer.getOfferedAt(), now)) {
                offer.setStatus(OfferStatus.EXPIRED);
            }
        }
    }

    private void offerReadyOrders(LocalDateTime now) {
        List<Order> waiting = orderRepository.findByStatusAndDriverIsNullOrderByOrderDateAsc(OrderStatus.READY);
        if (waiting.isEmpty()) return;

        List<Driver> drivers = offerRepository.findOnlineActiveDrivers();
        LocalDateTime cutoff = now.minusSeconds(reofferCooldownSeconds);

        for (Order order : waiting) {
            if (offerRepository.existsByOrder_IdAndStatus(order.getId(), OfferStatus.PENDING)) continue;

            Driver next = pickNextDriver(order, drivers, cutoff);
            if (next == null) continue;

            offerRepository.saveAndFlush(DriverOffer.builder()
                    .order(order)
                    .driver(next)
                    .offeredAt(now)
                    .expiresAt(deliveryPolicy.offerExpiresAt(now))
                    .status(OfferStatus.PENDING)
                    .build());

            notificationRepository.save(Notification.builder()
                    .user(next)
                    .order(order)
                    .title("New order offer")
                    .text("Order #" + order.getOrderNumber() + " is waiting for you. Accept within "
                            + deliveryPolicy.getOfferTimeoutSeconds() + " seconds.")
                    .icon("offer")
                    .restaurantName(order.getRestaurant() == null ? null : order.getRestaurant().getName())
                    .timestamp(now)
                    .build());
        }
    }

    /** Eligible driver who has gone longest without an offer (never-offered drivers first). */
    private Driver pickNextDriver(Order order, List<Driver> drivers, LocalDateTime cutoff) {
        Driver best = null;
        LocalDateTime bestLast = null;
        for (Driver d : drivers) {
            if (!deliveryPolicy.canReceiveNewOffers(d)) continue;
            if (orderRepository.existsByDriver_IdAndStatusIn(d.getId(),
                    List.of(OrderStatus.READY, OrderStatus.PICKED_UP))) continue;
            if (offerRepository.existsByDriver_IdAndStatus(d.getId(), OfferStatus.PENDING)) continue;
            if (offerRepository.existsByOrder_IdAndDriver_IdAndOfferedAtAfter(order.getId(), d.getId(), cutoff)) continue;

            LocalDateTime last = offerRepository.findLastOfferedAt(d.getId());
            boolean better = best == null
                    || (last == null && bestLast != null)
                    || (last != null && bestLast != null && last.isBefore(bestLast));
            if (better) {
                best = d;
                bestLast = last;
            }
        }
        return best;
    }
}