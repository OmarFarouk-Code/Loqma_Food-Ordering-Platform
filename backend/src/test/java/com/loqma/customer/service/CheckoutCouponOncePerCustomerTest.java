package com.loqma.customer.service;

import com.loqma.customer.dto.CheckoutRequest;
import com.loqma.customer.entity.Cart;
import com.loqma.customer.entity.CartItem;
import com.loqma.customer.entity.Customer;
import com.loqma.customer.repository.CheckoutCartRepository;
import com.loqma.customer.repository.CouponRedemptionRepository;
import com.loqma.order.entity.Coupon;
import com.loqma.owner.entity.MenuItem;
import com.loqma.owner.entity.Restaurant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.mockito.Mockito.lenient;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CheckoutCouponOncePerCustomerTest {

    @Mock private CheckoutCartRepository cartRepository;
    @Mock private CheckoutCouponChecker couponChecker;
    @Mock private CouponRedemptionRepository redemptionRepository;
    @Mock private CurrentCustomerProvider currentCustomer;
    // Remaining CheckoutService dependencies; not used on the preview path tested here
    @Mock private com.loqma.order.repository.OrderRepository orderRepository;
    @Mock private com.loqma.notification.service.NotificationService notificationService;
    @Mock private com.loqma.customer.repository.CustomerAddressRepository addressRepository;
    @Mock private com.loqma.customer.repository.CustomerRewardAccountRepository rewardAccountRepository;
    @Mock private com.loqma.customer.repository.CustomerRewardTransactionRepository rewardTransactionRepository;
    @Mock private DeliveryTimeCalculator calculator;
    @Mock private RestaurantAvailability availability;

    @InjectMocks private CheckoutService service;

    private Cart cart;
    private MenuItem pizza;

    @BeforeEach
    void setUp() {
        Customer customer = new Customer();
        customer.setId("customer-1");
        Restaurant restaurant = Restaurant.builder().id("r1").name("Pizza Place").isOpen(true).build();
        pizza = MenuItem.builder().id("pizza").name("Pizza").restaurant(restaurant)
                .basePrice(100.0).isAvailable(true).build();
        cart = Cart.builder().id("cart-1").customer(customer).restaurant(restaurant).build();
        cart.setItems(new ArrayList<>(List.of(
                CartItem.builder().id("ci1").cart(cart).menuItem(pizza).quantity(1).build())));
        when(currentCustomer.getCurrentCustomerId()).thenReturn("customer-1");
        when(cartRepository.findByCustomer("customer-1")).thenReturn(Optional.of(cart));
        lenient().when(availability.isApproved(restaurant)).thenReturn(true);
        lenient().when(availability.isOpenNow(restaurant)).thenReturn(true);
    }

    private CheckoutRequest withCoupon() {
        CheckoutRequest req = new CheckoutRequest();
        req.setCouponCode("SAVE10");
        return req;
    }

    @Test
    void customerCannotUseTheSameCouponTwice() {
        Coupon coupon = Coupon.builder().id("c1").code("SAVE10").discountAmount(10.0).build();
        when(couponChecker.check(eq("SAVE10"), anyDouble())).thenReturn(coupon);
        when(redemptionRepository.existsByCoupon_IdAndCustomer_Id("c1", "customer-1")).thenReturn(true);

        ResponseStatusException e = assertThrows(ResponseStatusException.class, () -> service.preview(withCoupon()));
        assertEquals(HttpStatus.CONFLICT, e.getStatusCode());
        assertTrue(e.getReason().contains("already used"));
    }

    @Test
    void firstUseOfACouponIsAllowed() {
        Coupon coupon = Coupon.builder().id("c1").code("SAVE10").discountAmount(10.0).build();
        when(couponChecker.check(eq("SAVE10"), anyDouble())).thenReturn(coupon);
        when(redemptionRepository.existsByCoupon_IdAndCustomer_Id("c1", "customer-1")).thenReturn(false);

        assertNotNull(service.preview(withCoupon()));
    }

    @Test
    void itemWithoutPriceGivesAClearErrorInsteadOfACrash() {
        pizza.setBasePrice(null);
        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> service.preview(new CheckoutRequest()));
        assertEquals(HttpStatus.CONFLICT, e.getStatusCode());
    }
}
