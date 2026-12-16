package com.loqma.driver.service;

import com.loqma.common.enums.OrderStatus;
import com.loqma.driver.dto.DriverStatusResponse;
import com.loqma.driver.entity.Driver;
import com.loqma.driver.repository.DriverOrderRepository;
import com.loqma.driver.repository.DriverRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class DriverAvailabilityService {

    private final CurrentDriverProvider currentDriverProvider;
    private final DriverRepository driverRepository;
    private final DriverOrderRepository orderRepository;
    private final DriverOfferReleaser offerReleaser;

    @Transactional(readOnly = true)
    public DriverStatusResponse getStatus() {
        return new DriverStatusResponse(currentDriverProvider.getDriver().getIsOnline());
    }

    public DriverStatusResponse setOnline(boolean online) {
        Driver driver = currentDriverProvider.getDriver();

        if (!online && orderRepository.existsByDriver_IdAndStatusIn(
                driver.getId(), List.of(OrderStatus.READY, OrderStatus.PICKED_UP))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "You cannot go offline during a delivery");
        }

        driver.setIsOnline(online);
        driverRepository.save(driver);
        if (!online) {
            // Hand the pending offer back now instead of letting it sit until it times out
            offerReleaser.releasePendingOffers(driver.getId());
        }
        return new DriverStatusResponse(online);
    }
}