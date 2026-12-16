package com.loqma.customer.service;

import com.loqma.auth.repository.UserRepository;
import com.loqma.customer.dto.CartReceiptResponse;
import com.loqma.customer.entity.Cart;
import com.loqma.customer.entity.CartItem;
import com.loqma.customer.entity.Customer;
import com.loqma.customer.repository.CartItemRepository;
import com.loqma.customer.repository.CartRepository;
import com.loqma.customer.repository.CouponRepository;
import com.loqma.customer.repository.MenuItemRepository;
import com.loqma.owner.entity.MenuItem;
import com.loqma.owner.entity.Restaurant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CartServiceOwnershipTest {

    @Mock private CartItemRepository cartItemRepository;
    @Mock private CartRepository cartRepository;
    @Mock private CouponRepository couponRepository;
    @Mock private MenuItemRepository menuItemRepository;
    @Mock private UserRepository userRepository;
    @Mock private CurrentCustomerProvider currentCustomer;
    @Mock private RestaurantAvailability availability;

    private CartService service;
    private Cart aliceCart;

    @BeforeEach
    void setUp() {
        service = new CartService(cartItemRepository, cartRepository, couponRepository,
                menuItemRepository, userRepository, availability, currentCustomer);
        Customer alice = new Customer();
        alice.setId("alice");
        aliceCart = Cart.builder().id("cart-alice").customer(alice).build();
        lenient().when(cartRepository.findById("cart-alice")).thenReturn(Optional.of(aliceCart));
        lenient().when(availability.isApproved(any())).thenReturn(true);
        lenient().when(availability.isOpenNow(any())).thenReturn(true);
    }

    @Test
    void anotherCustomerCannotReadTheCart() {
        when(currentCustomer.getCurrentCustomerId()).thenReturn("mallory");
        ResponseStatusException e = assertThrows(ResponseStatusException.class, () -> service.getCart("cart-alice"));
        assertEquals(HttpStatus.NOT_FOUND, e.getStatusCode());
    }

    @Test
    void anotherCustomerCannotClearTheCart() {
        when(currentCustomer.getCurrentCustomerId()).thenReturn("mallory");
        assertThrows(ResponseStatusException.class, () -> service.clearCart("cart-alice"));
        verify(cartItemRepository, never()).deleteAll(any());
    }

    @Test
    void anotherCustomerCannotRemoveAnItem() {
        when(currentCustomer.getCurrentCustomerId()).thenReturn("mallory");
        CartItem item = CartItem.builder().id("item-1").cart(aliceCart).quantity(1).linePrice(10.0).build();
        when(cartItemRepository.findById("item-1")).thenReturn(Optional.of(item));
        assertThrows(ResponseStatusException.class, () -> service.removeItem("item-1"));
        verify(cartItemRepository, never()).delete(any());
    }

    @Test
    void cannotOpenSomeoneElsesCartByUserId() {
        when(currentCustomer.getCurrentCustomerId()).thenReturn("mallory");
        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> service.getCartFromUserId("alice"));
        assertEquals(HttpStatus.FORBIDDEN, e.getStatusCode());
        verify(cartRepository, never()).findByCustomerId(any());
    }

    @Test
    void ownerCanReadTheirCartAndPointsFollowTheTotal() {
        when(currentCustomer.getCurrentCustomerId()).thenReturn("alice");
        aliceCart.setSubtotal(95.0);
        aliceCart.setTotalPrice(120.0);
        when(cartItemRepository.findByCartId("cart-alice")).thenReturn(List.of());

        CartReceiptResponse receipt = service.getCart("cart-alice");

        assertEquals("cart-alice", receipt.getId());
        // 1 point per EGP 10 of the total, the same rule delivery uses (it was 9 from the subtotal)
        assertEquals(12, receipt.getPointsToEarn());
    }

    @Test
    void addingAnItemCountsItsQuantity() {
        when(currentCustomer.getCurrentCustomerId()).thenReturn("alice");
        Restaurant restaurant = Restaurant.builder().id("r1").deliveryFee(10.0).build();
        MenuItem pizza = MenuItem.builder().id("pizza").restaurant(restaurant).basePrice(50.0).build();
        when(menuItemRepository.findById("pizza")).thenReturn(Optional.of(pizza));
        when(cartItemRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));
        when(cartItemRepository.findByCartId("cart-alice")).thenReturn(List.of());

        service.addItem("cart-alice", "pizza", null, null, 3, null);

        assertEquals(3, aliceCart.getItemCount());
    }

    @Test
    void menuItemWithoutPriceDoesNotCrash() {
        when(currentCustomer.getCurrentCustomerId()).thenReturn("alice");
        Restaurant restaurant = Restaurant.builder().id("r1").build();
        MenuItem noPrice = MenuItem.builder().id("free").restaurant(restaurant).build();
        when(menuItemRepository.findById("free")).thenReturn(Optional.of(noPrice));
        when(cartItemRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));
        when(cartItemRepository.findByCartId("cart-alice")).thenReturn(List.of());

        assertEquals(0.0, service.addItem("cart-alice", "free", null, null, 1, null).getLinePrice());
    }
}
