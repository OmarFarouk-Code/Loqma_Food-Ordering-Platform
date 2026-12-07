package com.loqma.owner.service;

import com.loqma.common.enums.DayOfWeek;
import com.loqma.owner.dto.OperatingHoursDtos.*;
import com.loqma.owner.entity.OperatingHours;
import com.loqma.owner.entity.Restaurant;
import com.loqma.owner.exception.BadRequestException;
import com.loqma.owner.repository.OwnerRestaurantRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;

@Service
@RequiredArgsConstructor
public class OwnerOperatingHoursService {

    private static final ZoneId CAIRO_ZONE = ZoneId.of("Africa/Cairo");

    private final CurrentOwnerProvider currentOwner;
    private final OwnerRestaurantRepository restaurantRepository;
    private final OperatingHoursValidator validator;

    @Transactional
    public ScheduleResponse getSchedule() {
        Restaurant r = currentOwner.getRestaurant();
        boolean withinHours = isWithinOperatingHours(r, LocalDateTime.now(CAIRO_ZONE));

        if (!withinHours && Boolean.TRUE.equals(r.getIsOpen())) {
            r.setIsOpen(false);
            restaurantRepository.save(r);
        }

        return toResponse(r, withinHours);
    }

    @Transactional
    public ScheduleResponse updateSchedule(ScheduleUpdateRequest request) {
        validator.validate(request.hours());
        Restaurant r = currentOwner.getRestaurant();

        // orphanRemoval = true on Restaurant.operatingHours deletes previous entries cleanly
        r.getOperatingHours().clear();

        for (HoursItemRequest item : request.hours()) {
            DayOfWeek resolvedDay = item.dayOfWeek();
            if (resolvedDay == null && item.specialDate() != null) {
                resolvedDay = DayOfWeek.valueOf(item.specialDate().getDayOfWeek().name());
            }

            OperatingHours entity = OperatingHours.builder()
                    .restaurant(r)
                    .dayOfWeek(resolvedDay)
                    .openingTime(item.openingTime())
                    .closingTime(item.closingTime())
                    .isDayOff(Boolean.TRUE.equals(item.isDayOff()))
                    .is24Hours(Boolean.TRUE.equals(item.is24Hours()))
                    .isSpecialDay(Boolean.TRUE.equals(item.isSpecialDay()))
                    .specialDate(item.specialDate())
                    .build();

            r.getOperatingHours().add(entity);
        }

    boolean withinHours = isWithinOperatingHours(r, LocalDateTime.now(CAIRO_ZONE));
        r.setIsOpen(withinHours);

        Restaurant saved = restaurantRepository.save(r);
        return toResponse(saved, withinHours);
    }

    @Transactional
    public boolean updateStoreStatus(StoreStatusRequest request) {
        Restaurant r = currentOwner.getRestaurant();
        boolean withinHours = isWithinOperatingHours(r, LocalDateTime.now(CAIRO_ZONE));

        if (request.open() && !withinHours) {
            if (Boolean.TRUE.equals(r.getIsOpen())) {
                r.setIsOpen(false);
                restaurantRepository.save(r);
            }
            throw new BadRequestException(
                    "Cannot open restaurant outside scheduled operating hours. Update your operating hours first."
            );
        }

        r.setIsOpen(request.open());
        restaurantRepository.save(r);
        return Boolean.TRUE.equals(r.getIsOpen());
    }

    public boolean isWithinOperatingHours(Restaurant r, LocalDateTime now) {
        List<OperatingHours> allHours = r.getOperatingHours();
        if (allHours == null || allHours.isEmpty()) {
            return true;
        }

        LocalDate today = now.toLocalDate();
        LocalDate yesterday = today.minusDays(1);
        LocalTime currentTime = now.toLocalTime();

        // 1. Check if an overnight shift from yesterday is still running (e.g., 14:00 -> 02:00)
        List<OperatingHours> yesterdayEntries = getEntriesForDate(allHours, yesterday);
        for (OperatingHours h : yesterdayEntries) {
            if (Boolean.TRUE.equals(h.getIsDayOff())) continue;
            if (Boolean.TRUE.equals(h.getIs24Hours())) return true;
            LocalTime open = h.getOpeningTime();
            LocalTime close = h.getClosingTime();
            if (open != null && close != null && !close.isAfter(open) && currentTime.isBefore(close)) {
                return true;
            }
        }

        // 2. Check today's entries (special date overrides regular day of week)
        List<OperatingHours> todayEntries = getEntriesForDate(allHours, today);
        if (todayEntries.isEmpty()) {
            return false;
        }

        for (OperatingHours h : todayEntries) {
            if (Boolean.TRUE.equals(h.getIsDayOff())) return false;
            if (Boolean.TRUE.equals(h.getIs24Hours())) return true;

            LocalTime open = h.getOpeningTime();
            LocalTime close = h.getClosingTime();
            if (open == null || close == null) continue;

            if (close.isAfter(open)) {
                if (!currentTime.isBefore(open) && currentTime.isBefore(close)) {
                    return true;
                }
            } else {
                // Overnight shift starting today
                if (!currentTime.isBefore(open)) {
                    return true;
                }
            }
        }

        return false;
    }

    private List<OperatingHours> getEntriesForDate(List<OperatingHours> allHours, LocalDate date) {
        List<OperatingHours> special = allHours.stream()
                .filter(h -> Boolean.TRUE.equals(h.getIsSpecialDay()) && date.equals(h.getSpecialDate()))
                .toList();
        if (!special.isEmpty()) {
            return special;
        }

        DayOfWeek targetDay = DayOfWeek.valueOf(date.getDayOfWeek().name());
        return allHours.stream()
                .filter(h -> !Boolean.TRUE.equals(h.getIsSpecialDay()) && targetDay == h.getDayOfWeek())
                .toList();
    }

    private ScheduleResponse toResponse(Restaurant r, boolean withinHours) {
        List<HoursItemResponse> items = r.getOperatingHours().stream()
                .map(h -> new HoursItemResponse(
                        h.getId(),
                        h.getDayOfWeek(),
                        h.getOpeningTime(),
                        h.getClosingTime(),
                        Boolean.TRUE.equals(h.getIsDayOff()),
                        Boolean.TRUE.equals(h.getIs24Hours()),
                        Boolean.TRUE.equals(h.getIsSpecialDay()),
                        h.getSpecialDate()
                ))
                .toList();

        boolean effectiveOpen = withinHours && Boolean.TRUE.equals(r.getIsOpen());
        return new ScheduleResponse(effectiveOpen, items);
    }
}