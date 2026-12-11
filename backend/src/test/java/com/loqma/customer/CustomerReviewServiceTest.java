package com.loqma.customer;

import com.loqma.common.enums.OrderStatus;
import com.loqma.customer.dto.CustomerOrderReviewRequest;
import com.loqma.customer.entity.Customer;
import com.loqma.customer.entity.Review;
import com.loqma.customer.repository.CustomerOrderRepository;
import com.loqma.customer.repository.CustomerRestaurantRepository;
import com.loqma.customer.repository.CustomerReviewRepository;
import com.loqma.customer.service.CurrentCustomerProvider;
import com.loqma.customer.service.CustomerReviewService;
import com.loqma.order.entity.Order;
import com.loqma.owner.entity.Restaurant;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CustomerReviewServiceTest {

    @Mock
    private CustomerReviewRepository reviewRepository;
    @Mock
    private CustomerRestaurantRepository restaurantRepository;
    @Mock
    private CustomerOrderRepository orderRepository;
    @Mock
    private CurrentCustomerProvider currentCustomer;
    @InjectMocks
    private CustomerReviewService service;

    @Test
    void deliveredOrderCanBeReviewedForRestaurantAndDriver() {
        Customer customer = new Customer();
        customer.setId("customer-1");
        customer.setName("Test Customer");
        Restaurant restaurant = Restaurant.builder().id("restaurant-1").name("Restaurant").build();
        Order order = Order.builder()
                .id("order-1")
                .status(OrderStatus.DELIVERED)
                .customer(customer)
                .restaurant(restaurant)
                .driver(new com.loqma.driver.entity.Driver())
                .build();
        CustomerOrderReviewRequest request = new CustomerOrderReviewRequest();
        request.setRestaurantRating(5);
        request.setDriverRating(4);
        request.setRestaurantComment("Great food");
        request.setDriverComment("On time");

        when(currentCustomer.getCurrentCustomerId()).thenReturn("customer-1");
        when(orderRepository.findByIdAndCustomerIdWithDetails("order-1", "customer-1"))
                .thenReturn(Optional.of(order));
        when(reviewRepository.existsByOrder_Id("order-1")).thenReturn(false);
        when(reviewRepository.save(any(Review.class))).thenAnswer(invocation -> invocation.getArgument(0));

        when(reviewRepository.findAverageRating("restaurant-1")).thenReturn(4.25);

        service.submitOrderReview("order-1", request);

        assertEquals(4.3, restaurant.getAverageRating());

        ArgumentCaptor<Review> review = ArgumentCaptor.forClass(Review.class);
        verify(reviewRepository).save(review.capture());
        assertEquals(5, review.getValue().getRestaurantRating());
        assertEquals(4, review.getValue().getDriverRating());
        assertEquals("Great food", review.getValue().getRestaurantComment());
        assertEquals("On time", review.getValue().getDriverComment());
    }

    @Test
    void orderCannotBeReviewedBeforeDelivery() {
        Order order = Order.builder().status(OrderStatus.PREPARING).build();
        when(currentCustomer.getCurrentCustomerId()).thenReturn("customer-1");
        when(orderRepository.findByIdAndCustomerIdWithDetails("order-1", "customer-1"))
                .thenReturn(Optional.of(order));

        assertThrows(ResponseStatusException.class,
                () -> service.submitOrderReview("order-1", new CustomerOrderReviewRequest()));
        verifyNoInteractions(reviewRepository);
    }
}
