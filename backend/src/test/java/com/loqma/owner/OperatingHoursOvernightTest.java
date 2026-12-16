package com.loqma.owner;

import com.loqma.common.enums.DayOfWeek;
import com.loqma.owner.dto.OperatingHoursDtos.HoursItemRequest;
import com.loqma.owner.entity.OperatingHours;
import com.loqma.owner.entity.Restaurant;
import com.loqma.owner.exception.BadRequestException;
import com.loqma.owner.repository.OwnerRestaurantRepository;
import com.loqma.owner.service.CurrentOwnerProvider;
import com.loqma.owner.service.OperatingHoursValidator;
import com.loqma.owner.service.OwnerOperatingHoursService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OperatingHoursOvernightTest {

    // 2024-01-01 is a Monday
    private static final LocalDateTime MONDAY = LocalDateTime.of(2024, 1, 1, 0, 0);
    private static final LocalDateTime TUESDAY = MONDAY.plusDays(1);

    @Mock private CurrentOwnerProvider currentOwner;
    @Mock private OwnerRestaurantRepository restaurantRepository;

    private final OperatingHoursValidator validator = new OperatingHoursValidator();
    private OwnerOperatingHoursService service;

    @BeforeEach
    void setUp() {
        service = new OwnerOperatingHoursService(currentOwner, restaurantRepository, validator);
    }

    private static HoursItemRequest weekly(DayOfWeek day, String open, String close) {
        return new HoursItemRequest(day, LocalTime.parse(open), LocalTime.parse(close),
                false, false, false, null);
    }

    private static OperatingHours hours(DayOfWeek day, String open, String close) {
        return OperatingHours.builder().dayOfWeek(day)
                .openingTime(LocalTime.parse(open)).closingTime(LocalTime.parse(close)).build();
    }

    private static Restaurant restaurant(OperatingHours... entries) {
        Restaurant r = Restaurant.builder().id("r1").isOpen(true).build();
        r.setOperatingHours(new ArrayList<>(List.of(entries)));
        return r;
    }

    // ---- validation ----

    @Test
    void overnightShiftIsAccepted() {
        assertDoesNotThrow(() -> validator.validate(List.of(weekly(DayOfWeek.FRIDAY, "18:00", "02:00"))));
        assertDoesNotThrow(() -> validator.validate(List.of(
                weekly(DayOfWeek.FRIDAY, "09:00", "12:00"),
                weekly(DayOfWeek.FRIDAY, "18:00", "00:00"))));
    }

    @Test
    void sameOpeningAndClosingTimeIsRejected() {
        assertThrows(BadRequestException.class,
                () -> validator.validate(List.of(weekly(DayOfWeek.FRIDAY, "10:00", "10:00"))));
    }

    @Test
    void periodAfterAnOvernightShiftOnTheSameDayOverlaps() {
        assertThrows(BadRequestException.class, () -> validator.validate(List.of(
                weekly(DayOfWeek.FRIDAY, "18:00", "02:00"),
                weekly(DayOfWeek.FRIDAY, "20:00", "22:00"))));
    }

    @Test
    void regularOverlapAndMissingTimesAreStillRejected() {
        assertThrows(BadRequestException.class, () -> validator.validate(List.of(
                weekly(DayOfWeek.MONDAY, "09:00", "13:00"),
                weekly(DayOfWeek.MONDAY, "12:00", "15:00"))));
        assertThrows(BadRequestException.class, () -> validator.validate(List.of(
                new HoursItemRequest(DayOfWeek.MONDAY, null, LocalTime.NOON, false, false, false, null))));
    }

    // ---- open / closed computation ----

    @Test
    void overnightShiftIsOpenOnBothSidesOfMidnight() {
        Restaurant r = restaurant(hours(DayOfWeek.MONDAY, "18:00", "02:00"));

        assertFalse(service.isWithinOperatingHours(r, MONDAY.withHour(17).withMinute(59)));
        assertTrue(service.isWithinOperatingHours(r, MONDAY.withHour(18)));
        assertTrue(service.isWithinOperatingHours(r, MONDAY.withHour(23).withMinute(30)));
        // Tuesday has no hours of its own, but Monday's shift is still running
        assertTrue(service.isWithinOperatingHours(r, TUESDAY.withHour(1).withMinute(59)));
        assertFalse(service.isWithinOperatingHours(r, TUESDAY.withHour(2)));
        assertFalse(service.isWithinOperatingHours(r, TUESDAY.withHour(12)));
    }

    @Test
    void yesterdaysOvernightShiftWinsOverTodaysDayOff() {
        OperatingHours tuesdayOff = OperatingHours.builder().dayOfWeek(DayOfWeek.TUESDAY).isDayOff(true).build();
        Restaurant r = restaurant(hours(DayOfWeek.MONDAY, "20:00", "03:00"), tuesdayOff);

        assertTrue(service.isWithinOperatingHours(r, TUESDAY.withHour(2)));
        assertFalse(service.isWithinOperatingHours(r, TUESDAY.withHour(4)));
    }

    @Test
    void yesterdayBeing24HoursDoesNotKeepTodayOpen() {
        OperatingHours monday24 = OperatingHours.builder().dayOfWeek(DayOfWeek.MONDAY).is24Hours(true).build();
        OperatingHours tuesdayOff = OperatingHours.builder().dayOfWeek(DayOfWeek.TUESDAY).isDayOff(true).build();
        Restaurant r = restaurant(monday24, tuesdayOff);

        assertTrue(service.isWithinOperatingHours(r, MONDAY.withHour(23)));
        assertFalse(service.isWithinOperatingHours(r, TUESDAY.withHour(1)));
    }

    @Test
    void manualCloseOverridesTheHours() {
        Restaurant r = restaurant(hours(DayOfWeek.MONDAY, "09:00", "17:00"));
        assertTrue(service.shouldBeOpen(r, MONDAY.withHour(10)));

        r.setManuallyClosed(true);
        assertFalse(service.shouldBeOpen(r, MONDAY.withHour(10)));
    }

    @Test
    void getScheduleDoesNotWriteToTheDatabase() {
        // Closed hours right now (a day off every day), but is_open is still true in the row
        List<OperatingHours> allOff = new ArrayList<>();
        for (DayOfWeek d : DayOfWeek.values()) {
            allOff.add(OperatingHours.builder().dayOfWeek(d).isDayOff(true).build());
        }
        Restaurant r = Restaurant.builder().id("r1").isOpen(true).operatingHours(allOff).build();
        when(currentOwner.getRestaurant()).thenReturn(r);

        boolean open = service.getSchedule().open();

        assertFalse(open);
        assertTrue(r.getIsOpen());
        verify(restaurantRepository, never()).save(any());
    }
}
