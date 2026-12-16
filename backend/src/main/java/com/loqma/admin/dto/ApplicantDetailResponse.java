package com.loqma.admin.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.loqma.auth.entity.User;
import com.loqma.owner.entity.Restaurant;
import com.loqma.owner.entity.RestaurantOwner;

public record ApplicantDetailResponse(
        @JsonUnwrapped UserResponse applicant,
        RestaurantDetails restaurant
) {
    public static ApplicantDetailResponse fromEntity(User user) {
        RestaurantDetails details = null;
        if (user instanceof RestaurantOwner owner) {
            Restaurant restaurant = owner.getRestaurant();
            details = new RestaurantDetails(
                    owner.getRestaurantName(),
                    owner.getBranch(),
                    restaurant == null ? null : restaurant.getCuisine(),
                    restaurant == null ? null : restaurant.getAddress(),
                    restaurant == null ? null : restaurant.getPhone(),
                    restaurant == null ? null : restaurant.getGpsLocation()
            );
        }
        return new ApplicantDetailResponse(UserResponse.fromEntity(user), details);
    }

    public record RestaurantDetails(
            String name, String branch, String cuisine, String address,
            String phone, String gpsLocation
    ) {}
}