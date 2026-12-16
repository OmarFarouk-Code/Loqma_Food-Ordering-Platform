package com.loqma.driver.service;

import com.loqma.driver.entity.OfferStatus;
import com.loqma.driver.repository.DriverOfferRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Gives a driver's pending offers back to the dispatcher right away, e.g. when the driver goes
 * offline or an admin deactivates them. The next OfferDispatcher pass re-offers those orders.
 */
@Service
@RequiredArgsConstructor
public class DriverOfferReleaser {

    private final DriverOfferRepository offerRepository;

    /** Marks every PENDING offer of this driver as EXPIRED and returns how many were changed. */
    @Transactional
    public int releasePendingOffers(String driverId) {
        if (driverId == null) return 0;
        return offerRepository.updateStatusForDriver(driverId, OfferStatus.PENDING, OfferStatus.EXPIRED);
    }
}
