package com.loqma.customer.controller;

import com.loqma.customer.dto.DealDto;
import com.loqma.customer.dto.PagedResponse;
import com.loqma.customer.service.CustomerDealsService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/customer/deals")
@RequiredArgsConstructor
public class CustomerDealsController {

    private final CustomerDealsService service;

    @GetMapping
    public PagedResponse<DealDto> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return service.getDeals(page, size);
    }
}