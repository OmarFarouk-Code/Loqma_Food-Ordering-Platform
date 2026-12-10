package com.loqma.driver.service;

import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.OrderStatus;
import com.loqma.driver.entity.Driver;
import com.loqma.order.entity.Order;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Objects;

@Component
public class DeliveryPolicy {

    private final long offerTimeoutSeconds;

    public DeliveryPolicy(@Value("${loqma.delivery.offer-timeout-seconds:90}") long offerTimeoutSeconds) {
        this.offerTimeoutSeconds = offerTimeoutSeconds;
    }

    public long getOfferTimeoutSeconds() {
        return offerTimeoutSeconds;
    }

    public LocalDateTime offerExpiresAt(LocalDateTime offeredAt) {
        return offeredAt.plusSeconds(offerTimeoutSeconds);
    }

    public boolean isOfferExpired(LocalDateTime offeredAt, LocalDateTime now) {
        return !now.isBefore(offerExpiresAt(offeredAt));
    }

    /** New offers go only to ACTIVE drivers. */
    public boolean canReceiveNewOffers(Driver driver) {
        return driver.getStatus() == AccountStatus.ACTIVE;
    }

    /** A deactivated driver may still finish a delivery that is already theirs. */
    public boolean canContinueDelivery(Driver driver, Order order) {
        if (order.getDriver() == null || driver.getId() == null) return false;
        if (!Objects.equals(order.getDriver().getId(), driver.getId())) return false;
        OrderStatus s = order.getStatus();
        boolean inProgress = s != OrderStatus.DELIVERED && s != OrderStatus.REJECTED && s != OrderStatus.CANCELLED;
        boolean accountOk = driver.getStatus() == AccountStatus.ACTIVE || driver.getStatus() == AccountStatus.DEACTIVATED;
        return inProgress && accountOk;
    }
}