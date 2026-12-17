package com.loqma.customer.service;

import com.loqma.common.enums.OrderStatus;
import com.loqma.customer.dto.CustomerOrderReviewRequest;
import com.loqma.customer.entity.CouponRedemption;
import com.loqma.customer.entity.Customer;
import com.loqma.customer.entity.Review;
import com.loqma.customer.repository.CouponRedemptionRepository;
import com.loqma.customer.repository.CustomerOrderRepository;
import com.loqma.customer.repository.CustomerRestaurantRepository;
import com.loqma.customer.repository.CustomerReviewRepository;
import com.loqma.customer.repository.CustomerRewardAccountRepository;
import com.loqma.customer.repository.CustomerRewardTransactionRepository;
import com.loqma.driver.entity.Driver;
import com.loqma.order.entity.Coupon;
import com.loqma.order.entity.Order;
import com.loqma.order.repository.OrderRepository;
import com.loqma.order.service.OrderStatusService;
import com.loqma.owner.entity.Restaurant;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CustomerCouponAndReviewTest {

    @Mock private OrderRepository orderRepository;
    @Mock private OrderStatusService orderStatusService;
    @Mock private CurrentCustomerProvider currentCustomer;
    @Mock private CustomerRewardAccountRepository rewardAccountRepository;
    @Mock private CustomerRewardTransactionRepository rewardTransactionRepository;
    @Mock private CouponRedemptionRepository redemptionRepository;

    @Mock private CustomerReviewRepository reviewRepository;
    @Mock private CustomerRestaurantRepository restaurantRepository;
    @Mock private CustomerOrderRepository customerOrderRepository;
    @Mock private RestaurantAvailability availability;

    private CustomerOrderCancelService cancelService() {
        return new CustomerOrderCancelService(orderRepository, orderStatusService, currentCustomer,
                rewardAccountRepository, rewardTransactionRepository, redemptionRepository);
    }

    @Test
    void cancellingGivesTheCouponBack() {
        Coupon coupon = Coupon.builder().id("c1").code("SAVE10").usageCount(3).build();
        CouponRedemption redemption = CouponRedemption.builder().id("r1").coupon(coupon).build();
        when(redemptionRepository.findByOrder_Id("o1")).thenReturn(Optional.of(redemption));

        cancelService().releaseCoupon("o1");

        assertEquals(2, coupon.getUsageCount());
        verify(redemptionRepository).delete(redemption);
    }

    @Test
    void orderWithoutCouponReleasesNothing() {
        when(redemptionRepository.findByOrder_Id("o2")).thenReturn(Optional.empty());
        cancelService().releaseCoupon("o2");
        verify(redemptionRepository, never()).delete(any());
    }

    @Test
    void reviewUpdatesRestaurantAndDriverAveragesAndKeepsTags() {
        CustomerReviewService service = new CustomerReviewService(
                reviewRepository, restaurantRepository, customerOrderRepository, currentCustomer, availability);
        Customer customer = new Customer();
        customer.setId("customer-1");
        customer.setName("Mona Adel");
        Restaurant restaurant = Restaurant.builder().id("r1").name("Koshary").averageRating(5.0).build();
        Driver driver = new Driver();
        driver.setId("d1");
        Order order = Order.builder().id("o1").status(OrderStatus.DELIVERED)
                .customer(customer).restaurant(restaurant).driver(driver).build();

        when(currentCustomer.getCurrentCustomerId()).thenReturn("customer-1");
        when(customerOrderRepository.findByIdAndCustomerIdWithDetails("o1", "customer-1"))
                .thenReturn(Optional.of(order));
        when(reviewRepository.existsByOrder_Id("o1")).thenReturn(false);
        when(reviewRepository.findAverageRating("r1")).thenReturn(4.25);
        when(reviewRepository.findDriverAverageRating("d1")).thenReturn(3.0);

        CustomerOrderReviewRequest request = new CustomerOrderReviewRequest();
        request.setRestaurantRating(4);
        request.setDriverRating(3);
        request.setRestaurantTags(List.of(" Hot food ", "Hot food", ""));
        request.setDriverTags(List.of("On time"));

        service.submitOrderReview("o1", request);

        ArgumentCaptor<Review> saved = ArgumentCaptor.forClass(Review.class);
        verify(reviewRepository).save(saved.capture());
        assertEquals(List.of("Hot food"), saved.getValue().getRestaurantTags());
        assertEquals(List.of("On time"), saved.getValue().getDriverTags());
        assertEquals(4.3, restaurant.getAverageRating());
        assertEquals(3.0, driver.getAverageRating());
    }
}
