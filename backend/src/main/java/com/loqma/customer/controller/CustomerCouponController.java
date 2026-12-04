package com.loqma.customer.controller;

import com.loqma.customer.dto.CouponDto;
import com.loqma.customer.service.CustomerCouponService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/customer/coupons")
@RequiredArgsConstructor
public class CustomerCouponController {

    private final CustomerCouponService service;

    @GetMapping
    public List<CouponDto> list() {
        return service.getAvailableCoupons();
    }
}