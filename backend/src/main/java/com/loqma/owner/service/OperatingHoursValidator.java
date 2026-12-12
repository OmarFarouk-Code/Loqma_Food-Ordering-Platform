package com.loqma.owner.service;

import com.loqma.owner.dto.OperatingHoursDtos.HoursItemRequest;
import com.loqma.owner.exception.BadRequestException;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Checks the whole schedule before it is saved. Rules come from spec section 4.3. */
@Component
public class OperatingHoursValidator {

    public void validate(List<HoursItemRequest> items) {
        List<String> errors = new ArrayList<>();
        Map<String, List<HoursItemRequest>> byDay = new LinkedHashMap<>();

        for (HoursItemRequest h : items) {
            boolean special = Boolean.TRUE.equals(h.isSpecialDay());
            if (special && h.specialDate() == null) {
                errors.add("A special day needs a date");
                continue;
            }
            if (!special && h.dayOfWeek() == null) {
                errors.add("Every weekly entry needs a day of the week");
                continue;
            }
            String label = special ? "Special day " + h.specialDate() : pretty(h.dayOfWeek().name());
            byDay.computeIfAbsent(label, k -> new ArrayList<>()).add(h);
        }

        byDay.forEach((label, list) -> checkDay(label, list, errors));

        if (!errors.isEmpty()) {
            throw new BadRequestException(String.join("; ", errors));
        }
    }

    private void checkDay(String label, List<HoursItemRequest> list, List<String> errors) {
        boolean anyOff = false;
        boolean any24 = false;
        for (HoursItemRequest h : list) {
            boolean off = Boolean.TRUE.equals(h.isDayOff());
            boolean full = Boolean.TRUE.equals(h.is24Hours());
            if (off && full) {
                errors.add(label + ": can't be both a day off and open 24 hours");
                return;
            }
            anyOff |= off;
            any24 |= full;
        }
        if ((anyOff || any24) && list.size() > 1) {
            errors.add(label + ": a day off or a 24-hour day can't have other time periods");
            return;
        }
        if (anyOff || any24) {
            return;
        }

        List<HoursItemRequest> valid = new ArrayList<>();
        for (HoursItemRequest h : list) {
            if (h.openingTime() == null || h.closingTime() == null) {
                errors.add(label + ": opening and closing times are required");
                continue;
            }
            // closing < opening is an overnight shift that ends after midnight (e.g. 18:00-02:00)
            if (h.closingTime().equals(h.openingTime())) {
                errors.add(label + ": opening and closing time can't be the same ("
                        + h.openingTime() + "); use \"open 24 hours\" instead");
                continue;
            }
            valid.add(h);
        }

        valid.sort(Comparator.comparing(HoursItemRequest::openingTime));
        for (int i = 1; i < valid.size(); i++) {
            HoursItemRequest prev = valid.get(i - 1);
            HoursItemRequest cur = valid.get(i);
            // An overnight period runs until midnight on this day, so anything that opens after it overlaps
            if (isOvernight(prev) || cur.openingTime().isBefore(prev.closingTime())) {
                errors.add(label + ": " + prev.openingTime() + "-" + prev.closingTime()
                        + " overlaps " + cur.openingTime() + "-" + cur.closingTime());
            }
        }
    }

    private boolean isOvernight(HoursItemRequest h) {
        return h.closingTime().isBefore(h.openingTime());
    }

    private String pretty(String day) {
        return day.charAt(0) + day.substring(1).toLowerCase();
    }
}
