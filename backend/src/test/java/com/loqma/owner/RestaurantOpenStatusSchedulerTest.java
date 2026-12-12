package com.loqma.owner;

import com.loqma.common.enums.DayOfWeek;
import com.loqma.owner.entity.OperatingHours;
import com.loqma.owner.entity.Restaurant;
import com.loqma.owner.repository.OwnerRestaurantRepository;
import com.loqma.owner.service.CurrentOwnerProvider;
import com.loqma.owner.service.OperatingHoursValidator;
import com.loqma.owner.service.OwnerOperatingHoursService;
import com.loqma.owner.service.RestaurantOpenStatusScheduler;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RestaurantOpenStatusSchedulerTest {

    // Monday 2024-01-01 10:00, inside 09:00-17:00 and outside 18:00-02:00
    private static final LocalDateTime NOW = LocalDateTime.of(2024, 1, 1, 10, 0);

    @Mock private OwnerRestaurantRepository restaurantRepository;
    @Mock private CurrentOwnerProvider currentOwner;

    private RestaurantOpenStatusScheduler scheduler;

    @BeforeEach
    void setUp() {
        OwnerOperatingHoursService hoursService = spy(
                new OwnerOperatingHoursService(currentOwner, restaurantRepository, new OperatingHoursValidator()));
        doReturn(NOW).when(hoursService).nowInRestaurantZone();
        scheduler = new RestaurantOpenStatusScheduler(restaurantRepository, hoursService);
    }

    private static Restaurant restaurant(String id, boolean isOpen, Boolean manuallyClosed, String open, String close) {
        OperatingHours h = OperatingHours.builder().dayOfWeek(DayOfWeek.MONDAY)
                .openingTime(LocalTime.parse(open)).closingTime(LocalTime.parse(close)).build();
        Restaurant r = Restaurant.builder().id(id).isOpen(isOpen).manuallyClosed(manuallyClosed).build();
        r.setOperatingHours(new ArrayList<>(List.of(h)));
        return r;
    }

    @Test
    void opensAndClosesStoresToMatchTheirHours() {
        Restaurant shouldOpen = restaurant("a", false, false, "09:00", "17:00");
        Restaurant shouldClose = restaurant("b", true, false, "18:00", "02:00");
        when(restaurantRepository.findAllWithOperatingHours()).thenReturn(List.of(shouldOpen, shouldClose));

        scheduler.syncOpenStatus();

        verify(restaurantRepository).openIfNotManuallyClosed("a");
        verify(restaurantRepository).closeIfOpen("b");
        verify(restaurantRepository, never()).save(any());
    }

    @Test
    void manualCloseIsRespectedAndInSyncStoresAreLeftAlone() {
        Restaurant manuallyClosed = restaurant("c", false, true, "09:00", "17:00");
        Restaurant alreadyOpen = restaurant("d", true, null, "09:00", "17:00");
        Restaurant alreadyClosed = restaurant("e", false, false, "18:00", "02:00");
        when(restaurantRepository.findAllWithOperatingHours())
                .thenReturn(List.of(manuallyClosed, alreadyOpen, alreadyClosed));

        scheduler.syncOpenStatus();

        verify(restaurantRepository, never()).openIfNotManuallyClosed(anyString());
        verify(restaurantRepository, never()).closeIfOpen(anyString());
        verify(restaurantRepository, never()).save(any());
    }

    @Test
    void storeThatWasOpenButIsManuallyClosedNowIsClosed() {
        // e.g. old rows: is_open still true although the owner closed it
        Restaurant r = restaurant("f", true, true, "09:00", "17:00");
        when(restaurantRepository.findAllWithOperatingHours()).thenReturn(List.of(r));

        scheduler.syncOpenStatus();

        verify(restaurantRepository).closeIfOpen("f");
    }
}
