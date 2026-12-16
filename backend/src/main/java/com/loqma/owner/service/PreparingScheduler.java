package com.loqma.owner.service;

import com.loqma.common.enums.OrderStatus;
import com.loqma.order.entity.Order;
import com.loqma.owner.repository.OwnerOrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

/** "Preparing" is automatic: an accepted order moves to PREPARING after a short delay. */
@Component
@RequiredArgsConstructor
public class PreparingScheduler {

    private final OwnerOrderRepository orderRepository;
    private final OrderNotifier notifier;

    @Value("${loqma.owner.preparing-delay-seconds:60}")
    private long delaySeconds;

    @Scheduled(fixedDelay = 15000)
    @Transactional
    public void moveAcceptedToPreparing() {
        LocalDateTime cutoff = LocalDateTime.now().minusSeconds(delaySeconds);
<<<<<<< HEAD
        for (Order o : orderRepository.findByStatusAndAcceptedAtBefore(OrderStatus.ACCEPTED, cutoff)) {
            o.setStatus(OrderStatus.PREPARING);
            o.setPreparingAt(LocalDateTime.now());
            orderRepository.save(o);
            notifier.statusChanged(o);
=======
        List<String> ids = orderRepository.findByStatusAndAcceptedAtBefore(OrderStatus.ACCEPTED, cutoff)
                .stream().map(Order::getId).toList();
        for (String id : ids) {
            // Conditional update: skips orders the owner marked ready (or that were cancelled) meanwhile
            if (orderRepository.startPreparing(id, LocalDateTime.now()) == 1) {
                orderRepository.findById(id).ifPresent(notifier::statusChanged);
            }
>>>>>>> 41be145085c21b3dffec73807ff698ee0ffce141
        }
    }
}
