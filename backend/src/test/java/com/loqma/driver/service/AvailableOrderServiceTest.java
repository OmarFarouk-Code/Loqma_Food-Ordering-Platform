package com.loqma.driver.service;

import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.OrderStatus;
import com.loqma.customer.service.DeliveryTimeCalculator;
import com.loqma.driver.dto.AvailableOrderResponse;
import com.loqma.driver.entity.Driver;
import com.loqma.driver.entity.DriverOffer;
import com.loqma.driver.entity.OfferStatus;
import com.loqma.driver.repository.DriverOfferRepository;
import com.loqma.order.entity.Order;
import com.loqma.owner.entity.Restaurant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AvailableOrderServiceTest {

    @Mock private CurrentDriverProvider currentDriverProvider;
    @Mock private DeliveryTimeCalculator deliveryTimeCalculator;
    @Mock private DriverOfferRepository offerRepository;

    private AvailableOrderService service;
    private Driver driver;

    @BeforeEach
    void setUp() {
        service = new AvailableOrderService(currentDriverProvider, deliveryTimeCalculator,
                new DeliveryPolicy(90), offerRepository);
        driver = new Driver();
        driver.setId("driver-1");
        driver.setStatus(AccountStatus.ACTIVE);
        driver.setIsOnline(true);
        when(currentDriverProvider.getDriver()).thenReturn(driver);
    }

    private Order order(String id, OrderStatus status, Driver assigned) {
        return Order.builder()
                .id(id)
                .orderNumber("LQ-" + id)
                .status(status)
                .driver(assigned)
                .restaurant(Restaurant.builder().name("Koshary Place").branch("Downtown")
                        .gpsLocation("30.044400,31.235700").build())
                .deliveryAddress(null)
                .deliveryFee(20.0)
                .build();
    }

    private DriverOffer offer(Order order, LocalDateTime expiresAt) {
        return DriverOffer.builder()
                .order(order)
                .driver(driver)
                .offeredAt(expiresAt.minusSeconds(90))
                .expiresAt(expiresAt)
                .status(OfferStatus.PENDING)
                .build();
    }

    @Test
    void onlyListsOrdersThatAreStillReadyAndUnclaimed() {
        Driver other = new Driver();
        other.setId("driver-2");
        LocalDateTime later = LocalDateTime.now().plusSeconds(60);

        when(offerRepository.findByDriver_IdAndStatusOrderByOfferedAtAsc("driver-1", OfferStatus.PENDING))
                .thenReturn(List.of(
                        offer(order("ready", OrderStatus.READY, null), later),
                        offer(order("cancelled", OrderStatus.CANCELLED, null), later),
                        offer(order("claimed", OrderStatus.READY, other), later),
                        offer(order("picked", OrderStatus.PICKED_UP, other), later),
                        offer(order("expired", OrderStatus.READY, null), LocalDateTime.now().minusSeconds(1))));

        List<AvailableOrderResponse> result = service.getAvailableOrders(null, null);

        assertEquals(1, result.size());
        assertEquals("ready", result.get(0).id());
    }

    @Test
    void missingDeliveryAddressDoesNotCrash() {
        when(offerRepository.findByDriver_IdAndStatusOrderByOfferedAtAsc("driver-1", OfferStatus.PENDING))
                .thenReturn(List.of(offer(order("ready", OrderStatus.READY, null), LocalDateTime.now().plusSeconds(60))));

        AvailableOrderResponse response = service.getAvailableOrders(30.05, 31.24).get(0);

        assertNull(response.customerArea());
        assertEquals("Koshary Place", response.restaurantName());
    }
}
