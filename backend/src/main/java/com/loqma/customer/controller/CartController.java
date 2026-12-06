package com.loqma.customer.controller;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.loqma.customer.dto.AddCartItemRequest;
import com.loqma.customer.dto.CartItemResponse;
import com.loqma.customer.dto.CartReceiptResponse;
import com.loqma.customer.dto.CartResponse;
import com.loqma.customer.dto.RestaurantDetailsDto;
import com.loqma.customer.service.CartService;

import lombok.AllArgsConstructor;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;




@RestController
@AllArgsConstructor 
@RequestMapping("/api/carts")
public class CartController {
    private final CartService cartService;

    @GetMapping("/{cartId}")
    public CartResponse getCartItems(@PathVariable String cartId) {
        return cartService.getCartItems(cartId);
    }

    @GetMapping("/user/{userId}/receipt")
    public CartReceiptResponse getCartId(@PathVariable String userId) {
        return cartService.getCartFromUserId(userId);
    }

    @GetMapping("/{cartId}/receipt")
    public CartReceiptResponse getReceipt(@PathVariable String cartId) {
        return cartService.getCart(cartId);
    }

    @GetMapping("/items/compare/restaurant")
    public boolean itemsBelongToSameRestaurant(@RequestParam String item1Id, @RequestParam String item2Id) {
        return cartService.itemsBelongToSameRestaurant(item1Id, item2Id);
    }
    
    @GetMapping("/items/restaurant")
    public RestaurantDetailsDto restaurantIdFromItemId(@RequestParam String itemId) {
        return cartService.getRestaurantFromCartItemId(itemId);
    }
    

    @PostMapping("/{cartId}")
    public CartItemResponse addItem(@PathVariable String cartId, @RequestBody AddCartItemRequest cartItem) {
        return cartService.addItem(
            cartId,
            cartItem.getMenuItemId(),
            cartItem.getSelectedSizeId(),
            cartItem.getSelectedExtraIds(),
            cartItem.getQuantity(),
            cartItem.getCustomerNote()
        );
    }

    @PatchMapping("/{cartItemId}")
    public void updateQuantity(@PathVariable String cartItemId, @RequestBody Integer quantity) {
        cartService.updateQuantity(cartItemId, quantity);
    }

    @DeleteMapping("/{cartId}/items")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void clearCart(@PathVariable String cartId) {
        cartService.clearCart(cartId);
    }

    @DeleteMapping("/{cartItemId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeCartItem(@PathVariable String cartItemId) {
        cartService.removeItem(cartItemId);
    }
}
