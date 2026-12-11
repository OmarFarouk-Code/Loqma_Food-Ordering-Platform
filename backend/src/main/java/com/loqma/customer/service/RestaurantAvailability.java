package com.loqma.customer.service;

import com.loqma.common.enums.AccountStatus;
import com.loqma.owner.entity.Restaurant;
import com.loqma.owner.service.OwnerOperatingHoursService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.ZoneId;

/** What a customer is allowed to see and order from. */
@Component
@RequiredArgsConstructor
public class RestaurantAvailability {

    private static final ZoneId CAIRO_ZONE = ZoneId.of("Africa/Cairo");

    private final OwnerOperatingHoursService operatingHoursService;

    /** Customers only see restaurants whose owner an admin has approved (and not deactivated). */
    public boolean isApproved(Restaurant r) {
        return r.getOwner() != null && r.getOwner().getStatus() == AccountStatus.ACTIVE;
    }

    /** Open means the owner's switch is on AND the current time is inside the opening hours. */
    public boolean isOpenNow(Restaurant r) {
        return Boolean.TRUE.equals(r.getIsOpen())
                && operatingHoursService.isWithinOperatingHours(r, LocalDateTime.now(CAIRO_ZONE));
    }
}
