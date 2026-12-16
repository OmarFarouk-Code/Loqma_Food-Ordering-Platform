package com.loqma.driver.service;

import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.OrderStatus;
import com.loqma.driver.entity.Driver;
import com.loqma.order.entity.Order;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;

class DeliveryPolicyTest {

    private final DeliveryPolicy policy = new DeliveryPolicy(90);

    private Driver driver(String id, AccountStatus status) {
        Driver d = new Driver();
        d.setId(id);
        d.setStatus(status);
        return d;
    }

    private Order order(Driver driver, OrderStatus status) {
        return Order.builder().driver(driver).status(status).build();
    }

    @Test
    void offerExpiresAfter90Seconds() {
        LocalDateTime t = LocalDateTime.of(2026, 12, 10, 12, 0, 0);
        assertFalse(policy.isOfferExpired(t, t.plusSeconds(89)));
        assertTrue(policy.isOfferExpired(t, t.plusSeconds(90)));
    }

    @Test
    void onlyActiveDriversGetNewOffers() {
        assertTrue(policy.canReceiveNewOffers(driver("d1", AccountStatus.ACTIVE)));
        assertFalse(policy.canReceiveNewOffers(driver("d1", AccountStatus.DEACTIVATED)));
        assertFalse(policy.canReceiveNewOffers(driver("d1", AccountStatus.PENDING_APPROVAL)));
    }

    @Test
    void deactivatedDriverCanOnlyFinishTheirOwnDelivery() {
        Driver d = driver("d1", AccountStatus.DEACTIVATED);
        Driver other = driver("d2", AccountStatus.ACTIVE);
        assertTrue(policy.canContinueDelivery(d, order(d, OrderStatus.PICKED_UP)));
        assertFalse(policy.canContinueDelivery(d, order(d, OrderStatus.DELIVERED)));
        assertFalse(policy.canContinueDelivery(d, order(other, OrderStatus.PICKED_UP)));
        assertFalse(policy.canContinueDelivery(d, order(null, OrderStatus.READY)));
    }
}