package com.loqma.customer.service;

import com.loqma.auth.repository.UserRepository;
import com.loqma.customer.repository.CouponRepository;
import com.loqma.order.entity.Coupon;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.loqma.customer.dto.CartExtraResponse;
import com.loqma.customer.dto.CartItemResponse;
import com.loqma.customer.dto.CartReceiptResponse;
import com.loqma.customer.dto.CartResponse;
import com.loqma.customer.dto.RestaurantDetailsDto;
import com.loqma.customer.entity.CartItem;
import com.loqma.customer.entity.Customer;
import com.loqma.customer.repository.CartItemRepository;
import com.loqma.customer.repository.CartRepository;
import com.loqma.customer.repository.MenuItemRepository;
import com.loqma.owner.entity.ItemExtra;
import com.loqma.owner.entity.MenuItem;
import com.loqma.owner.entity.Restaurant;
import com.loqma.customer.entity.Cart;
import com.loqma.owner.entity.ItemSize;

@Service 
public class CartService {
    private final UserRepository userRepository;

    static final double SERVICE_FEE = 5.0;      // flat EGP per order
    static final double TAX_RATE = 0.14;        // 14% of the subtotal only (not of fees)
    static final int EGP_PER_POINT = 10;        // 1 point for every EGP 10 of subtotal

    private final CouponRepository couponRepository;
    private final CartItemRepository cartItemRepository;
    private final CartRepository cartRepository;
    private final MenuItemRepository menuItemRepository;
    private final CurrentCustomerProvider currentCustomer;

    private final RestaurantAvailability availability;

    public CartService(CartItemRepository cartItemRepository, CartRepository cartRepository, CouponRepository couponRepository, MenuItemRepository menuItemRepository, UserRepository userRepository, RestaurantAvailability availability, CurrentCustomerProvider currentCustomer) {
        this.currentCustomer = currentCustomer;
        this.availability = availability;
        this.cartItemRepository = cartItemRepository;
        this.cartRepository = cartRepository;
        this.couponRepository = couponRepository;
        this.menuItemRepository = menuItemRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public CartResponse getCartItems(String cartId) {
        if (cartId == null || cartId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CartID can't be null");
        }

        // A cart cannot be created here because it must be associated with a customer.
        if(!cartRepository.existsById(cartId)) {
            return CartResponse.builder().cartItems(List.of()).build();
        }
        ownedCart(cartId);

        List<CartItemResponse> items = cartItemRepository.findByCartId(cartId).stream()
            .map(this::toResponse)
            .toList();
        return CartResponse.builder().cartItems(items).build();
    }

    @Transactional
    public CartItemResponse addItem(String cartId, String menuItemId, String sizeId, List<String> extraIds, Integer quantity, String note) {
        if (menuItemId == null || menuItemId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Menu item is required");
        }
        if (quantity == null || quantity <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Quantity must be greater than zero");
        }

        Cart cart = ownedCart(cartId);
        MenuItem persistedMenuItem = menuItemRepository.findById(menuItemId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Menu item not found"));

        Restaurant itemRestaurant = persistedMenuItem.getRestaurant();
        if (!availability.isApproved(itemRestaurant)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurant not found");
        }
        if (!availability.isOpenNow(itemRestaurant)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, itemRestaurant.getName() + " is closed right now");
        }

        // An empty cart belongs to no restaurant, even if an old one is still recorded on it
        if (cart.getRestaurant() == null || cartItemRepository.findByCartId(cartId).isEmpty()) {
            resetEmptyCart(cart);
            cart.setRestaurant(itemRestaurant);
        } else if (!cart.getRestaurant().getId().equals(persistedMenuItem.getRestaurant().getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cart items must come from the same restaurant");
        }

        ItemSize persistedSize = null;
        if (sizeId != null && !sizeId.isBlank()) {
            persistedSize = persistedMenuItem.getSizes().stream()
                .filter(itemSize -> itemSize.getId().equals(sizeId))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected size does not belong to menu item"));
        }

        List<ItemExtra> persistedExtras = new ArrayList<>();
        if (extraIds != null && !extraIds.isEmpty()) {
            persistedExtras = new ArrayList<>(extraIds.stream()
                .map(extraId -> persistedMenuItem.getExtras().stream()
                    .filter(itemExtra -> itemExtra.getId().equals(extraId))
                    .findFirst()
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected extra does not belong to menu item")))
                .toList());
        }

        double linePrice = round2(unitPrice(persistedMenuItem, persistedSize, persistedExtras) * quantity);


        CartItem cartItem = CartItem.builder()
            .cart(cart)
            .menuItem(persistedMenuItem)
            .selectedSize(persistedSize)
            .selectedExtras(persistedExtras)
            .quantity(quantity)
            .customerNote(note)
            .linePrice(linePrice)
            .build();
        CartItem savedCartItem = cartItemRepository.saveAndFlush(cartItem);
        calculateTotals(cart);

        cart.setItemCountDelta(quantity);

        return toResponse(savedCartItem);
    }

    @Transactional
    public void updateQuantity(String cartItemId, Integer newQuantity) {
        if (newQuantity == null || newQuantity <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Quantity must be greater than zero");
        }

        CartItem cartItem = ownedCartItem(cartItemId);

        int delta = newQuantity - cartItem.getQuantity();

        cartItem.setQuantity(newQuantity);
        double linePrice = round2(unitPrice(
                cartItem.getMenuItem(),
                cartItem.getSelectedSize(),
                cartItem.getSelectedExtras()) * newQuantity);
        cartItem.setLinePrice(linePrice);
        cartItemRepository.saveAndFlush(cartItem);
        calculateTotals(cartItem.getCart());

        Cart cart = cartRepository.findById(cartItem.getCart().getId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart item not found"));
        cart.setItemCountDelta(delta);
    }

    @Transactional
    public void removeItem(String cartItemId) {
        CartItem cartItem = ownedCartItem(cartItemId);
        Cart cart = cartItem.getCart();
        cartItemRepository.delete(cartItem);

        if (cartItemRepository.findByCartId(cart.getId()).isEmpty()) {
            resetEmptyCart(cart);
        } else {
            cart.setItemCountDelta(cartItem.getQuantity() * -1);
        }
        calculateTotals(cart);
    }

    @Transactional
    public void clearCart(String cartId) {
        Cart cart = ownedCart(cartId);
        List<CartItem> items = cartItemRepository.findByCartId(cartId);
        cartItemRepository.deleteAll(items);
        resetEmptyCart(cart);
        calculateTotals(cart);
    }

    private void resetEmptyCart(Cart cart) {
        cart.setRestaurant(null);
        cart.setAppliedCoupon(null);
        cart.setDiscount(0.0);
        cart.setItemCount(0);
    }

    public Double applyCoupon(String code) {
        Coupon coupon = couponRepository.findByCode(code);

        if (coupon == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Coupon not found");
        } else if (!Boolean.TRUE.equals(coupon.getIsActive())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Coupon is not active");
        } else if (coupon.getExpiryDate() != null && coupon.getExpiryDate().isBefore(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.NOT_ACCEPTABLE, "Coupon Expired");
        } else {
            return coupon.getDiscountAmount();
        }
    }

    // Also saves and flushes to database
    private void calculateTotals(Cart cart) {
        List<CartItem> items = cartItemRepository.findByCartId(cart.getId());
        double subtotal = 0.0;

        for (CartItem item : items) {
            subtotal += item.getLinePrice();
        }

        double tax = round2(TAX_RATE * subtotal);
        double deliveryFee = items.isEmpty() || cart.getRestaurant() == null
            || cart.getRestaurant().getDeliveryFee() == null
            ? 0.0
            : cart.getRestaurant().getDeliveryFee();
        double serviceFee = items.isEmpty() ? 0.0 : SERVICE_FEE;
        double discount = cart.getDiscount() == null ? 0.0 : cart.getDiscount();

        cart.setSubtotal(subtotal);
        cart.setDeliveryFee(deliveryFee);
        cart.setServiceFee(serviceFee);
        cart.setTax(tax);
        cart.setTotalPrice(Math.max(0.0, subtotal + deliveryFee + serviceFee + tax - discount));

        cartRepository.saveAndFlush(cart);
    }

    @Transactional(readOnly = true)
    public CartReceiptResponse getCart(String cartId) {
        Cart cart = ownedCart(cartId);
        List<CartItemResponse> items = cartItemRepository.findByCartId(cartId).stream()
            .map(this::toResponse)
            .toList();
        return CartReceiptResponse.builder()
            .id(cart.getId())
            .items(items)
            .subtotal(cart.getSubtotal())
            .deliveryFee(cart.getDeliveryFee())
            .serviceFee(cart.getServiceFee())
            .tax(cart.getTax())
            .discount(cart.getDiscount())
            .totalPrice(cart.getTotalPrice())
            .minimumOrderAmount(
                cart.getRestaurant() == null ? 0.0 : cart.getRestaurant().getMinimumOrderAmount()
            )
            .itemCount(cart.getItemCount())
            .pointsToEarn(pointsFor(cart.getTotalPrice()))
            .taxRate(TAX_RATE)
            .build();
    }

    /** 1 point per EGP 10 of the order total, rounded down. Same rule OrderStatusService uses on delivery. */
    static int pointsFor(Double total) {
        if (total == null || total <= 0) {
            return 0;
        }
        return (int) Math.floor(total / EGP_PER_POINT);
    }

    /** Loads a cart and checks it belongs to the logged-in customer. Someone else's cart looks missing. */
    private Cart ownedCart(String cartId) {
        Cart cart = cartRepository.findById(cartId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart not found"));
        if (!isOwnedByCurrentCustomer(cart)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart not found");
        }
        return cart;
    }

    private CartItem ownedCartItem(String cartItemId) {
        CartItem cartItem = cartItemRepository.findById(cartItemId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart item not found"));
        if (!isOwnedByCurrentCustomer(cartItem.getCart())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart item not found");
        }
        return cartItem;
    }

    private boolean isOwnedByCurrentCustomer(Cart cart) {
        String customerId = currentCustomer.getCurrentCustomerId();
        return cart.getCustomer() != null && customerId.equals(cart.getCustomer().getId());
    }

    private static double round2(double value) {
        return Math.round(value * 100) / 100.0;
    }

    private double unitPrice(MenuItem menuItem, ItemSize size, List<ItemExtra> extras) {
        Double listedPrice = size == null ? menuItem.getBasePrice() : size.getPrice();
        double price = listedPrice == null ? 0.0 : listedPrice;
        double discountPercent = menuItem.getDiscountPercent() == null
                ? 0
                : Math.max(0, Math.min(100, menuItem.getDiscountPercent()));
        price *= 1 - discountPercent / 100;
        if (extras != null) {
            price += extras.stream().mapToDouble(e -> e.getPrice() == null ? 0.0 : e.getPrice()).sum();
        }
        return round2(price);
    }

    private CartItemResponse toResponse(CartItem item) {
        List<CartExtraResponse> extras = item.getSelectedExtras().stream()
            .map(extra -> CartExtraResponse.builder()
                .id(extra.getId())
                .name(extra.getName())
                .price(extra.getPrice())
                .build())
            .toList();

        return CartItemResponse.builder()
            .id(item.getId())
            .menuItemId(item.getMenuItem().getId())
            .menuItemName(item.getMenuItem().getName())
            .menuItemPhoto(item.getMenuItem().getPhoto())
            .selectedSizeId(item.getSelectedSize() == null ? null : item.getSelectedSize().getId())
            .selectedSizeName(item.getSelectedSize() == null ? null : item.getSelectedSize().getSizeName())
            .selectedExtras(extras)
            .quantity(item.getQuantity())
            .customerNote(item.getCustomerNote())
            .linePrice(item.getLinePrice())
            .build();
    }

    @Transactional
    public CartReceiptResponse getCartFromUserId(String userId) {
        if (!currentCustomer.getCurrentCustomerId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only open your own cart");
        }
        Cart cart = cartRepository.findByCustomerId(userId);
        if (cart == null) {
            cart = new Cart();
            cart.setCustomer(userRepository.findById(userId)
                .filter(Customer.class::isInstance)
                .map(Customer.class::cast)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found")));

            cart = cartRepository.saveAndFlush(cart);
        }

        return getCart(cart.getId());
    }

    @Transactional(readOnly = true)
    public boolean itemsBelongToSameRestaurant(String item1Id, String item2Id) {
        MenuItem item1 = menuItemRepository.findById(item1Id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart item not found"));
        MenuItem item2 = menuItemRepository.findById(item2Id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cart item not found"));

        return item1.getRestaurant().getId().equals(item2.getRestaurant().getId());
    }

    @Transactional(readOnly = true)
    public RestaurantDetailsDto getRestaurantFromCartItemId(String itemId) {
        CartItem cartItem = ownedCartItem(itemId);
        MenuItem menuItem = menuItemRepository.findById(cartItem.getMenuItem().getId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Menu item not found"));

        Restaurant restaurant = menuItem.getRestaurant();
        
        return RestaurantDetailsDto.builder()
        .id(restaurant.getId())
        .address(restaurant.getAddress())
        .averageRating(restaurant.getAverageRating())
        .branch(restaurant.getBranch())
        .coverImage(restaurant.getCoverImage())
        .cuisine(restaurant.getCuisine())
        .deliveryFee(restaurant.getDeliveryFee())
        .gpsLocation(restaurant.getGpsLocation())
        .isOpen(restaurant.getIsOpen())
        .logo(restaurant.getLogo())
        .maxDeliveryDistance(restaurant.getMaxDeliveryDistance())
        .minimumOrderAmount(restaurant.getMinimumOrderAmount())
        .name(restaurant.getName())
        .phone(restaurant.getPhone())
        .prepTime(restaurant.getPrepTime())
        .build();
    }
}
