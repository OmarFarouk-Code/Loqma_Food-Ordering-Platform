package com.loqma.customer.service;

import com.loqma.customer.dto.RestaurantDetailsDto;
import com.loqma.customer.repository.CustomerFavoriteRepository;
import com.loqma.customer.repository.CustomerMenuItemRepository;
import com.loqma.customer.repository.CustomerRestaurantRepository;
import com.loqma.owner.entity.Restaurant;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CustomerRestaurantDetailsService {

    private final CustomerRestaurantRepository restaurantRepository;
    private final CustomerMenuItemRepository menuItemRepository;
    private final CustomerFavoriteRepository favoriteRepository;
    private final CurrentCustomerProvider currentCustomer;
    private final DeliveryTimeCalculator deliveryTimeCalculator;
    private final RestaurantAvailability availability;

    @Transactional(readOnly = true)
    public RestaurantDetailsDto getRestaurant(String restaurantId, Double lat, Double lng) {
        Restaurant r = restaurantRepository.findById(restaurantId)
                .filter(availability::isApproved)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not found"));

        boolean hasDeals = !menuItemRepository
                .findRestaurantIdsWithDeals(List.of(restaurantId)).isEmpty();
        boolean isFavorite = currentCustomer.findCurrentCustomerId()
                .map(customerId -> !favoriteRepository
                        .findFavoriteRestaurantIds(customerId, List.of(restaurantId))
                        .isEmpty())
                .orElse(false);

        return RestaurantDetailsDto.builder()
                .id(r.getId())
                .name(r.getName())
                .branch(r.getBranch())
                .cuisine(r.getCuisine())
                .logo(r.getLogo())
                .coverImage(r.getCoverImage())
                .address(r.getAddress())
                .phone(r.getPhone())
                .deliveryFee(r.getDeliveryFee())
                .minimumOrderAmount(r.getMinimumOrderAmount())
                .prepTime(r.getPrepTime())
                .maxDeliveryDistance(r.getMaxDeliveryDistance())
                .averageRating(CustomerReviewService.displayRating(r.getAverageRating()))
                .isOpen(availability.isOpenNow(r))
                .gpsLocation(r.getGpsLocation())
                .deliveryTimeMinutes(deliveryTimeCalculator.estimateMinutes(
                        r.getGpsLocation(), r.getPrepTime(), lat, lng))
                .isFavorite(isFavorite)
                .hasDeals(hasDeals)
                .isInDeliveryRange(computeInRange(r, lat, lng))
                .build();
    }

    private Boolean computeInRange(Restaurant r, Double lat, Double lng) {
        if (lat == null || lng == null || r.getMaxDeliveryDistance() == null) {
            return null;
        }
        Double km = deliveryTimeCalculator.roadDistanceKm(r.getGpsLocation(), lat + "," + lng);
        if (km == null) {
            return null;
        }
        return km <= r.getMaxDeliveryDistance();
    }
}