package com.loqma.driver.service;

import com.loqma.common.enums.AccountStatus;
import com.loqma.driver.entity.Driver;
import com.loqma.driver.entity.OfferStatus;
import com.loqma.driver.repository.DriverOfferRepository;
import com.loqma.driver.repository.DriverOrderRepository;
import com.loqma.driver.repository.DriverRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DriverAvailabilityServiceTest {

    @Mock private CurrentDriverProvider currentDriverProvider;
    @Mock private DriverRepository driverRepository;
    @Mock private DriverOrderRepository orderRepository;
    @Mock private DriverOfferReleaser offerReleaser;

    @InjectMocks private DriverAvailabilityService service;

    private Driver driver;

    @BeforeEach
    void setUp() {
        driver = new Driver();
        driver.setId("driver-1");
        driver.setStatus(AccountStatus.ACTIVE);
        driver.setIsOnline(true);
        lenient().when(currentDriverProvider.getDriver()).thenReturn(driver);
    }

    @Test
    void goingOfflineReleasesPendingOffersRightAway() {
        service.setOnline(false);

        assertFalse(driver.getIsOnline());
        verify(driverRepository).save(driver);
        verify(offerReleaser).releasePendingOffers("driver-1");
    }

    @Test
    void goingOnlineDoesNotReleaseAnything() {
        driver.setIsOnline(false);
        service.setOnline(true);

        assertTrue(driver.getIsOnline());
        verify(offerReleaser, never()).releasePendingOffers(anyString());
    }

    @Test
    void cannotGoOfflineDuringADelivery() {
        when(orderRepository.existsByDriver_IdAndStatusIn(eq("driver-1"), any())).thenReturn(true);

        ResponseStatusException e = assertThrows(ResponseStatusException.class, () -> service.setOnline(false));
        assertEquals(HttpStatus.CONFLICT, e.getStatusCode());
        assertTrue(driver.getIsOnline());
        verify(offerReleaser, never()).releasePendingOffers(anyString());
    }

    @Test
    void releaserExpiresOnlyThatDriversPendingOffers() {
        DriverOfferRepository offerRepository = mock(DriverOfferRepository.class);
        when(offerRepository.updateStatusForDriver("driver-1", OfferStatus.PENDING, OfferStatus.EXPIRED))
                .thenReturn(2);

        DriverOfferReleaser releaser = new DriverOfferReleaser(offerRepository);
        assertEquals(2, releaser.releasePendingOffers("driver-1"));
        assertEquals(0, releaser.releasePendingOffers(null));
    }
}
