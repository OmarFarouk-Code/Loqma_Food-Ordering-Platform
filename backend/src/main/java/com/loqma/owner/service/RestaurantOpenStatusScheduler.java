package com.loqma.owner.service;

import com.loqma.owner.entity.Restaurant;
import com.loqma.owner.repository.OwnerRestaurantRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Keeps Restaurant.isOpen in sync with the operating hours, so stores open and close on time
 * without the owner touching the hours page. A store the owner closed by hand stays closed.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class RestaurantOpenStatusScheduler {

    private final OwnerRestaurantRepository restaurantRepository;
    private final OwnerOperatingHoursService operatingHoursService;

    @Scheduled(fixedDelay = 60000)
    @Transactional
    public void syncOpenStatus() {
        LocalDateTime now = operatingHoursService.nowInRestaurantZone();
        List<Restaurant> restaurants = restaurantRepository.findAllWithOperatingHours();
        for (Restaurant r : restaurants) {
            try {
                boolean shouldBeOpen = operatingHoursService.shouldBeOpen(r, now);
                if (shouldBeOpen == Boolean.TRUE.equals(r.getIsOpen())) {
                    continue;
                }
                // Conditional updates: never overwrite a manual close the owner made meanwhile
                if (shouldBeOpen) {
                    restaurantRepository.openIfNotManuallyClosed(r.getId());
                } else {
                    restaurantRepository.closeIfOpen(r.getId());
                }
            } catch (RuntimeException e) {
                log.warn("Could not sync open status for restaurant {}", r.getId(), e);
            }
        }
    }
}
