package com.loqma.customer.controller;

import com.loqma.customer.dto.CancelOrderRequest;
import com.loqma.customer.dto.CancelOrderResponse;
import com.loqma.customer.service.CustomerOrderCancelService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/customer/orders")
@RequiredArgsConstructor
public class CustomerOrderCancelController {

    private final CustomerOrderCancelService service;

    @PostMapping("/{orderId}/cancel")
    public CancelOrderResponse cancel(@PathVariable String orderId,
                                      @RequestBody(required = false) CancelOrderRequest body) {
        return service.cancel(orderId, body == null ? null : body.getReason());
    }
}