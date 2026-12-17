package com.loqma.customer.service;

import com.loqma.customer.dto.CustomerOrderReviewRequest;
import com.loqma.customer.dto.PagedResponse;
import com.loqma.customer.dto.RestaurantReviewsResponse;
import com.loqma.customer.dto.ReviewDto;
import com.loqma.customer.entity.Review;
import com.loqma.common.enums.OrderStatus;
import com.loqma.customer.repository.CustomerOrderRepository;
import com.loqma.customer.repository.CustomerRestaurantRepository;
import com.loqma.customer.repository.CustomerReviewRepository;
import com.loqma.owner.entity.Restaurant;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class CustomerReviewService {

    private static final int MAX_PAGE_SIZE = 50;

    private final CustomerReviewRepository reviewRepository;
    private final CustomerRestaurantRepository restaurantRepository;
    private final CustomerOrderRepository orderRepository;
    private final CurrentCustomerProvider currentCustomer;
    private final RestaurantAvailability availability;

    @Transactional
    public void submitOrderReview(String orderId, CustomerOrderReviewRequest request) {
        String customerId = currentCustomer.getCurrentCustomerId();
        var order = orderRepository.findByIdAndCustomerIdWithDetails(orderId, customerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        if (order.getStatus() != OrderStatus.DELIVERED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You can review an order after it is delivered");
        }
        if (reviewRepository.existsByOrder_Id(orderId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This order has already been reviewed");
        }
        if (order.getDriver() != null && request.getDriverRating() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A driver rating is required for this order");
        }
        if (order.getDriver() == null && request.getDriverRating() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This order has no assigned driver");
        }

        Review review = Review.builder()
                .order(order)
                .customer(order.getCustomer())
                .restaurant(order.getRestaurant())
                .driver(order.getDriver())
                .customerName(order.getCustomer().getName())
                .restaurantRating(request.getRestaurantRating())
                .driverRating(request.getDriverRating())
                .restaurantComment(trimToNull(request.getRestaurantComment()))
                .driverComment(trimToNull(request.getDriverComment()))
                .restaurantTags(cleanTags(request.getRestaurantTags()))
                .driverTags(order.getDriver() == null ? new ArrayList<>() : cleanTags(request.getDriverTags()))
                .createdAt(LocalDateTime.now())
                .build();
        reviewRepository.save(review); // the average queries below flush it first (JPA auto-flush)
        refreshRating(order.getRestaurant());
        // Driver ratings screens read this stored column, so keep it in step with the reviews
        if (order.getDriver() != null) {
            Double driverAverage = reviewRepository.findDriverAverageRating(order.getDriver().getId());
            if (driverAverage != null) {
                order.getDriver().setAverageRating(roundRating(driverAverage));
            }
        }
    }

    private static List<String> cleanTags(List<String> tags) {
        if (tags == null) {
            return new ArrayList<>();
        }
        return new ArrayList<>(tags.stream()
                .filter(t -> t != null && !t.isBlank())
                .map(String::trim)
                .distinct()
                .toList());
    }

    /** Brings every stored rating in line with the reviews that actually exist. */
    @Transactional
    public void recalculateAllRatings() {
        restaurantRepository.findAll().forEach(this::refreshRating);
    }

    // The restaurant list reads this stored column, so it must follow the reviews. 0 means "no reviews yet".
    private void refreshRating(Restaurant restaurant) {
        Double average = reviewRepository.findAverageRating(restaurant.getId());
        restaurant.setAverageRating(average == null ? 0.0 : roundRating(average));
    }

    /** null tells the frontend there are no reviews yet. */
    static Double displayRating(Double stored) {
        return stored == null || stored <= 0 ? null : stored;
    }

    private static double roundRating(double value) {
        return Math.round(value * 10) / 10.0;
    }

    @Transactional(readOnly = true)
    public RestaurantReviewsResponse getReviews(String restaurantId, int page, int size) {
        if (restaurantRepository.findById(restaurantId).filter(availability::isApproved).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not found");
        }

        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        Pageable pageable = PageRequest.of(safePage, safeSize,
                Sort.by(Sort.Direction.DESC, "createdAt")
                    .and(Sort.by(Sort.Direction.ASC, "id")));

        Page<Review> result = reviewRepository.findByRestaurant(restaurantId, pageable);

        List<ReviewDto> items = result.getContent().stream().map(this::toDto).toList();

        PagedResponse<ReviewDto> reviews = PagedResponse.<ReviewDto>builder()
                .items(items)
                .page(result.getNumber())
                .size(result.getSize())
                .totalItems(result.getTotalElements())
                .totalPages(result.getTotalPages())
                .hasNext(result.hasNext())
                .build();

        Double average = reviewRepository.findAverageRating(restaurantId);

        return RestaurantReviewsResponse.builder()
                .restaurantId(restaurantId)
                .averageRating(average == null ? null : roundRating(average))
                .totalReviews(result.getTotalElements())
                .ratingCounts(buildRatingCounts(restaurantId))
                .reviews(reviews)
                .build();
    }

   
    private Map<Integer, Long> buildRatingCounts(String restaurantId) {
        Map<Integer, Long> counts = new LinkedHashMap<>();
        for (int star = 1; star <= 5; star++) {
            counts.put(star, 0L);
        }
        for (Object[] row : reviewRepository.countByRating(restaurantId)) {
            counts.put(((Number) row[0]).intValue(), ((Number) row[1]).longValue());
        }
        return counts;
    }

    private ReviewDto toDto(Review r) {
        return ReviewDto.builder()
                .id(r.getId())
                .customerName(shortName(r.getCustomerName()))
                .rating(r.getRestaurantRating())
                .comment(r.getRestaurantComment())
                .createdAt(r.getCreatedAt())
                .build();
    }

   
    private String shortName(String fullName) {
        if (fullName == null || fullName.isBlank()) {
            return "Customer";
        }
        String[] parts = fullName.trim().split("\\s+");
        if (parts.length == 1) {
            return parts[0];
        }
        return parts[0] + " " + Character.toUpperCase(parts[parts.length - 1].charAt(0)) + ".";
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}