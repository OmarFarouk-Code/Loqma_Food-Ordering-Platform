package com.loqma.customer;

import com.loqma.auth.repository.UserRepository;
import com.loqma.customer.entity.Cart;
import com.loqma.customer.entity.CartItem;
import com.loqma.customer.entity.Customer;
import com.loqma.customer.repository.CartItemRepository;
import com.loqma.customer.repository.CartRepository;
import com.loqma.customer.repository.CouponRepository;
import com.loqma.customer.repository.MenuItemRepository;
import com.loqma.customer.service.CartService;
import com.loqma.customer.service.CurrentCustomerProvider;
import com.loqma.customer.service.RestaurantAvailability;
import com.loqma.owner.entity.MenuItem;
import com.loqma.owner.entity.Restaurant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CartServiceTest {

    @Mock
    private CartItemRepository cartItemRepository;
    @Mock
    private CartRepository cartRepository;
    @Mock
    private CouponRepository couponRepository;
    @Mock
    private MenuItemRepository menuItemRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private RestaurantAvailability availability;
    @Mock
    private CurrentCustomerProvider currentCustomer;
    @InjectMocks
    private CartService service;

    private final Customer owner = customer("customer-1");

    private static Customer customer(String id) {
        Customer c = new Customer();
        c.setId(id);
        return c;
    }

    @BeforeEach
    void logInAsTheCartOwner() {
        lenient().when(currentCustomer.getCurrentCustomerId()).thenReturn("customer-1");
    }

    @Test
    void removingTheLastItemFreesTheCartForAnotherRestaurant() {
        Cart cart = Cart.builder().id("cart-1").customer(owner)
                .restaurant(Restaurant.builder().id("old").deliveryFee(20.0).build())
                .itemCount(2).build();
        CartItem item = CartItem.builder().id("item-1").cart(cart).quantity(2).linePrice(100.0).build();
        when(cartItemRepository.findById("item-1")).thenReturn(Optional.of(item));
        when(cartItemRepository.findByCartId("cart-1")).thenReturn(List.of());

        service.removeItem("item-1");

        assertNull(cart.getRestaurant());
        assertEquals(0, cart.getItemCount());
        assertEquals(0.0, cart.getTotalPrice());
    }

    @Test
    void anEmptyCartStuckOnAnOldRestaurantAcceptsANewOne() {
        Restaurant next = Restaurant.builder().id("new").build();
        Cart cart = Cart.builder().id("cart-1").customer(owner)
                .restaurant(Restaurant.builder().id("old").build()).build();
        MenuItem menuItem = MenuItem.builder().id("menu-1").restaurant(next).basePrice(50.0).build();
        when(cartRepository.findById("cart-1")).thenReturn(Optional.of(cart));
        when(menuItemRepository.findById("menu-1")).thenReturn(Optional.of(menuItem));
        when(availability.isApproved(next)).thenReturn(true);
        when(availability.isOpenNow(next)).thenReturn(true);
        when(cartItemRepository.findByCartId("cart-1")).thenReturn(List.of());
        when(cartItemRepository.saveAndFlush(any(CartItem.class))).thenAnswer(i -> i.getArgument(0));

        service.addItem("cart-1", "menu-1", null, null, 1, null);

        assertEquals("new", cart.getRestaurant().getId());
        assertEquals(1, cart.getItemCount());
    }

    @Test
    void itemsFromAnUnapprovedRestaurantCannotBeAdded() {
        Restaurant pending = Restaurant.builder().id("pending").build();
        when(cartRepository.findById("cart-1")).thenReturn(Optional.of(Cart.builder().id("cart-1").customer(owner).build()));
        when(menuItemRepository.findById("menu-1"))
                .thenReturn(Optional.of(MenuItem.builder().id("menu-1").restaurant(pending).build()));
        when(availability.isApproved(pending)).thenReturn(false);

        assertThrows(ResponseStatusException.class,
                () -> service.addItem("cart-1", "menu-1", null, null, 1, null));
        verify(cartItemRepository, never()).saveAndFlush(any());
    }
}
