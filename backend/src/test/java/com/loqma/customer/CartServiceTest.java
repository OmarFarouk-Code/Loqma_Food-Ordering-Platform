package com.loqma.customer;

import com.loqma.auth.repository.UserRepository;
import com.loqma.customer.dto.CartItemResponse;
import com.loqma.customer.entity.Cart;
import com.loqma.customer.entity.CartItem;
import com.loqma.customer.entity.Customer;
import com.loqma.customer.repository.CartItemRepository;
import com.loqma.customer.repository.CartRepository;
import com.loqma.customer.repository.CouponRepository;
import com.loqma.customer.repository.MenuItemRepository;
import com.loqma.customer.service.CartService;
import com.loqma.owner.entity.ItemExtra;
import com.loqma.owner.entity.ItemSize;
import com.loqma.owner.entity.MenuItem;
import com.loqma.owner.entity.Restaurant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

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

    private CartService cartService;

    @BeforeEach
    void setUp() {
        cartService = new CartService(cartItemRepository, cartRepository, couponRepository, menuItemRepository, userRepository);
    }

    @Test
    void getCartFromUserIdCreatesCartForNewCustomer() {
        Customer customer = new Customer();
        customer.setId("customer-1");
        AtomicReference<Cart> savedCart = new AtomicReference<>();

        when(cartRepository.findByCustomerId("customer-1")).thenReturn(null);
        when(userRepository.findById("customer-1")).thenReturn(Optional.of(customer));
        when(cartRepository.saveAndFlush(any(Cart.class))).thenAnswer(invocation -> {
            Cart cart = invocation.getArgument(0);
            savedCart.set(cart);
            return cart;
        });
        when(cartRepository.findById(anyString())).thenAnswer(invocation -> Optional.of(savedCart.get()));
        when(cartItemRepository.findByCartId(anyString())).thenReturn(List.of());

        var receipt = cartService.getCartFromUserId("customer-1");

        assertEquals(savedCart.get().getId(), receipt.getId());
        assertTrue(receipt.getItems().isEmpty());
        assertEquals(0, receipt.getItemCount());
        assertEquals(customer, savedCart.get().getCustomer());
        verify(cartRepository).saveAndFlush(savedCart.get());
    }

    @Test
    void addItemLeavesIdNullBeforePersistAndComputesTotals() {
        Cart cart = Cart.builder()
                .id("cart-1")
                .discount(10.0)
                .build();

        Restaurant restaurant = Restaurant.builder()
                .id("restaurant-1")
                .deliveryFee(20.0)
                .build();
        ItemSize large = ItemSize.builder().id("sz-1").sizeName("Large").price(130.0).build();
        ItemExtra cheese = ItemExtra.builder().id("ex-1").name("Cheese").price(15.0).build();
        MenuItem burger = MenuItem.builder()
                .id("item-1")
                .name("Smash Burger")
                .basePrice(100.0)
                .discountPercent(10.0)
                .restaurant(restaurant)
                .sizes(List.of(large))
                .extras(List.of(cheese))
                .build();

        when(cartRepository.findById("cart-1")).thenReturn(Optional.of(cart));
        when(menuItemRepository.findById("item-1")).thenReturn(Optional.of(burger));
        when(cartItemRepository.saveAndFlush(any(CartItem.class))).thenAnswer(inv -> {
            CartItem item = inv.getArgument(0);
            assertNull(item.getId(), "New CartItem must have null id for JPA persist");
            item.setId("generated-ci-1");
            return item;
        });
        when(cartItemRepository.findByCartId("cart-1")).thenAnswer(inv -> {
            CartItem saved = CartItem.builder()
                    .id("generated-ci-1")
                    .cart(cart)
                    .menuItem(burger)
                    .selectedSize(large)
                    .selectedExtras(List.of(cheese))
                    .quantity(2)
                    .linePrice(264.0)
                    .build();
            return List.of(saved);
        });

        CartItemResponse response = cartService.addItem("cart-1", "item-1", "sz-1", List.of("ex-1"), 2, "No onions");
        assertEquals("generated-ci-1", response.getId());
        assertEquals(264.0, response.getLinePrice());

        ArgumentCaptor<Cart> cartCaptor = ArgumentCaptor.forClass(Cart.class);
        verify(cartRepository).saveAndFlush(cartCaptor.capture());
        assertEquals(restaurant, cartCaptor.getValue().getRestaurant());
        assertEquals(1, cartCaptor.getValue().getItemCount());
        assertEquals(20.0, cartCaptor.getValue().getDeliveryFee());
        assertEquals(5.0, cartCaptor.getValue().getServiceFee());
        assertEquals(264.0, cartCaptor.getValue().getSubtotal());
        assertEquals(264.0 * 0.14, cartCaptor.getValue().getTax(), 0.001);
        assertEquals(264.0 + 20.0 + 5.0 + (264.0 * 0.14) - 10.0, cartCaptor.getValue().getTotalPrice(), 0.001);
    }

    @Test
    void updateQuantityRecalculatesDiscountedSizeAndExtraPrice() {
        Restaurant restaurant = Restaurant.builder()
                .id("restaurant-2")
                .deliveryFee(20.0)
                .build();
        Cart cart = Cart.builder()
                .id("cart-3")
                .restaurant(restaurant)
                .itemCount(1)
                .build();
        ItemSize large = ItemSize.builder().id("sz-2").sizeName("Large").price(130.0).build();
        ItemExtra cheese = ItemExtra.builder().id("ex-2").name("Cheese").price(15.0).build();
        MenuItem burger = MenuItem.builder()
                .id("item-2")
                .name("Smash Burger")
                .basePrice(100.0)
                .discountPercent(10.0)
                .restaurant(restaurant)
                .build();
        CartItem cartItem = CartItem.builder()
                .id("cart-item-2")
                .cart(cart)
                .menuItem(burger)
                .selectedSize(large)
                .selectedExtras(List.of(cheese))
                .quantity(1)
                .linePrice(132.0)
                .build();

        when(cartItemRepository.findById("cart-item-2")).thenReturn(Optional.of(cartItem));
        when(cartItemRepository.findByCartId("cart-3")).thenReturn(List.of(cartItem));
        when(cartRepository.findById("cart-3")).thenReturn(Optional.of(cart));

        cartService.updateQuantity("cart-item-2", 3);

        assertEquals(396.0, cartItem.getLinePrice());
        assertEquals(396.0, cart.getSubtotal());
        assertEquals(55.44, cart.getTax(), 0.001);
        assertEquals(3, cart.getItemCount());
        verify(cartItemRepository).saveAndFlush(cartItem);
    }

    @Test
    void getCartReportsPointsToEarnAndTaxRate() {
        Cart cart = Cart.builder()
                .id("cart-2")
                .subtotal(295.0)
                .build();

        when(cartRepository.findById("cart-2")).thenReturn(Optional.of(cart));
        when(cartItemRepository.findByCartId("cart-2")).thenReturn(List.of());

        var receipt = cartService.getCart("cart-2");

        assertEquals(29, receipt.getPointsToEarn());       // 1 point per EGP 10, rounded down
        assertEquals(0.14, receipt.getTaxRate(), 0.0001);
    }
}
