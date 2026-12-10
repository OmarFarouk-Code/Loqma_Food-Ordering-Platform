package com.loqma.customer.controller;

import com.loqma.customer.dto.CustomerOrderReviewRequest;
import com.loqma.customer.service.CustomerReviewService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/customer/orders")
@RequiredArgsConstructor
public class CustomerOrderReviewController {

    private final CustomerReviewService service;

    @PostMapping("/{orderId}/review")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void submitReview(@PathVariable String orderId,
                             @Valid @RequestBody CustomerOrderReviewRequest request) {
        service.submitOrderReview(orderId, request);
    }
}
