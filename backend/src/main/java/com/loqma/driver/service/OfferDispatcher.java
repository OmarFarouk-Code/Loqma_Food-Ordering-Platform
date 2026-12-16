package com.loqma.driver.service;

import com.loqma.common.enums.OrderStatus;
import com.loqma.driver.entity.Driver;
import com.loqma.driver.entity.DriverOffer;
import com.loqma.driver.entity.OfferStatus;
import com.loqma.driver.repository.DriverOfferRepository;
import com.loqma.driver.repository.DriverOrderRepository;
import com.loqma.driver.repository.DriverRepository;
import com.loqma.notification.entity.Notification;
import com.loqma.notification.repository.NotificationRepository;
import com.loqma.order.entity.Order;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Scheduled offer pass. Each offer / order is handled in its own short transaction, so one bad
 * row is logged and skipped instead of rolling back the whole pass.
 */
@Component
public class OfferDispatcher {

    private static final Logger log = LoggerFactory.getLogger(OfferDispatcher.class);

    private final DriverOfferRepository offerRepository;
    private final DriverOrderRepository orderRepository;
    private final DriverRepository driverRepository;
    private final NotificationRepository notificationRepository;
    private final DeliveryPolicy deliveryPolicy;
    private final TransactionTemplate transactionTemplate;

    @Value("${loqma.delivery.reoffer-cooldown-seconds:300}")
    private long reofferCooldownSeconds;

    public OfferDispatcher(DriverOfferRepository offerRepository, DriverOrderRepository orderRepository,
                           DriverRepository driverRepository, NotificationRepository notificationRepository,
                           DeliveryPolicy deliveryPolicy, PlatformTransactionManager transactionManager) {
        this.driverRepository = driverRepository;
        this.offerRepository = offerRepository;
        this.orderRepository = orderRepository;
        this.notificationRepository = notificationRepository;
        this.deliveryPolicy = deliveryPolicy;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    @Scheduled(fixedDelayString = "${loqma.delivery.dispatch-interval-ms:5000}")
    public void dispatch() {
        LocalDateTime now = LocalDateTime.now();
        expireOffers(now);
        offerReadyOrders(now);
    }

    private void expireOffers(LocalDateTime now) {
        List<String> pendingIds = offerRepository.findByStatus(OfferStatus.PENDING).stream()
                .map(DriverOffer::getId)
                .toList();
        for (String offerId : pendingIds) {
            try {
                transactionTemplate.executeWithoutResult(tx -> expireIfStale(offerId, now));
            } catch (RuntimeException e) {
                log.error("Offer dispatcher: could not check offer {}", offerId, e);
            }
        }
    }

    private void expireIfStale(String offerId, LocalDateTime now) {
        DriverOffer offer = offerRepository.findById(offerId).orElse(null);
        if (offer == null || offer.getStatus() != OfferStatus.PENDING) return;
        Order order = offer.getOrder();
        boolean orderGone = order.getStatus() != OrderStatus.READY || order.getDriver() != null;
        if (orderGone || deliveryPolicy.isOfferExpired(offer.getOfferedAt(), now)) {
            offer.setStatus(OfferStatus.EXPIRED);
        }
    }

    private void offerReadyOrders(LocalDateTime now) {
        List<String> waitingIds = orderRepository.findByStatusAndDriverIsNullOrderByOrderDateAsc(OrderStatus.READY)
                .stream()
                .map(Order::getId)
                .toList();
        LocalDateTime cutoff = now.minusSeconds(reofferCooldownSeconds);
        for (String orderId : waitingIds) {
            try {
                transactionTemplate.executeWithoutResult(tx -> offerOrder(orderId, now, cutoff));
            } catch (RuntimeException e) {
                log.error("Offer dispatcher: could not offer order {}", orderId, e);
            }
        }
    }

    private void offerOrder(String orderId, LocalDateTime now, LocalDateTime cutoff) {
        Order order = orderRepository.findById(orderId).orElse(null);
        // Re-checked inside the transaction: the order may have been claimed or cancelled meanwhile
        if (order == null || order.getStatus() != OrderStatus.READY || order.getDriver() != null) return;
        if (offerRepository.existsByOrder_IdAndStatus(orderId, OfferStatus.PENDING)) return;

        // Loaded per order so a driver who went offline or was deactivated earlier in this pass is skipped.
        // The query only returns online ACTIVE drivers, which is what DeliveryPolicy.canReceiveNewOffers requires.
        Driver next = pickNextDriver(orderId, driverRepository.findOnlineActiveDrivers(), cutoff);
        if (next == null) return;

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

    /** Eligible driver who has gone longest without an offer (never-offered drivers first). */
    private Driver pickNextDriver(String orderId, List<Driver> drivers, LocalDateTime cutoff) {
        Driver best = null;
        LocalDateTime bestLast = null;
        for (Driver d : drivers) {
            if (orderRepository.existsByDriver_IdAndStatusIn(d.getId(),
                    List.of(OrderStatus.READY, OrderStatus.PICKED_UP))) continue;
            if (offerRepository.existsByDriver_IdAndStatus(d.getId(), OfferStatus.PENDING)) continue;
            if (offerRepository.existsByOrder_IdAndDriver_IdAndOfferedAtAfter(orderId, d.getId(), cutoff)) continue;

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
