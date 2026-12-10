package com.loqma.customer.controller;

import com.loqma.customer.dto.CheckoutRequest;
import com.loqma.customer.dto.CheckoutResponse;
import com.loqma.customer.service.CheckoutService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/customer/checkout")
@RequiredArgsConstructor
public class CheckoutController {

    private final CheckoutService service;

    @PostMapping("/preview")
    public CheckoutResponse preview(@RequestBody CheckoutRequest request) {
        return service.preview(request);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CheckoutResponse placeOrder(@RequestBody CheckoutRequest request) {
        return service.placeOrder(request);
    }
}