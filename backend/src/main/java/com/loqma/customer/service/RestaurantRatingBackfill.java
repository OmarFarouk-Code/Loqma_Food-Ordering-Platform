package com.loqma.customer.service;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/** Repairs ratings saved before reviews updated them (every restaurant used to show 5.0). */
@Component
@RequiredArgsConstructor
public class RestaurantRatingBackfill implements ApplicationRunner {

    private final CustomerReviewService reviewService;

    @Override
    public void run(ApplicationArguments args) {
        reviewService.recalculateAllRatings();
    }
}
