package com.loqma.owner;

import com.loqma.customer.service.DeliveryTimeCalculator;
import com.loqma.owner.config.OwnerDataSeeder;
import com.loqma.owner.entity.Restaurant;
import com.loqma.owner.entity.RestaurantOwner;
import com.loqma.owner.repository.OwnerMenuItemRepository;
import com.loqma.owner.repository.OwnerRepository;
import com.loqma.owner.repository.OwnerRestaurantRepository;
import com.loqma.owner.service.CurrentOwnerProvider;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OwnerDataSeederTest {

    @Mock
    private OwnerRepository ownerRepository;
    @Mock
    private OwnerRestaurantRepository restaurantRepository;
    @Mock
    private OwnerMenuItemRepository menuItemRepository;
    @Mock
    private PasswordEncoder passwordEncoder;

    @Test
    void backfillsLocationForExistingDemoRestaurant() {
        RestaurantOwner owner = new RestaurantOwner();
        owner.setId("owner-1");
        Restaurant restaurant = new Restaurant();
        restaurant.setGpsLocation(null);

        when(ownerRepository.findByEmail(CurrentOwnerProvider.FAKE_OWNER_EMAIL))
                .thenReturn(Optional.of(owner));
        when(restaurantRepository.findByOwnerId("owner-1")).thenReturn(Optional.of(restaurant));
        when(restaurantRepository.save(restaurant)).thenReturn(restaurant);

        new OwnerDataSeeder(ownerRepository, restaurantRepository, menuItemRepository, passwordEncoder).run();

        assertEquals("30.0561,31.3301", restaurant.getGpsLocation());
        Double distanceKm = new DeliveryTimeCalculator()
                .roadDistanceKm(restaurant.getGpsLocation(), "30.0626,31.3219");
        assertNotNull(distanceKm);
        assertTrue(distanceKm <= 15.0);
        verify(restaurantRepository).save(restaurant);
    }
}
