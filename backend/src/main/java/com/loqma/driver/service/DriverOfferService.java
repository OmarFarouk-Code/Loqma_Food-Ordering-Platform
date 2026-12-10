package com.loqma.driver.service;

import com.loqma.driver.entity.Driver;
import com.loqma.driver.entity.DriverOffer;
import com.loqma.driver.entity.OfferStatus;
import com.loqma.driver.repository.DriverOfferRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class DriverOfferService {

    private final CurrentDriverProvider currentDriverProvider;
    private final DriverOfferRepository offerRepository;

    @Transactional
    public void decline(String orderId) {
        Driver driver = currentDriverProvider.getDriver();
        DriverOffer offer = offerRepository
                .findFirstByOrder_IdAndDriver_IdAndStatus(orderId, driver.getId(), OfferStatus.PENDING)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No pending offer for this order"));
        offer.setStatus(OfferStatus.DECLINED);
    }
}