package com.loqma.driver.controller;

import com.loqma.driver.service.DriverOfferService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/driver/offers")
@RequiredArgsConstructor
public class DriverOfferController {

    private final DriverOfferService service;

    @PatchMapping("/{orderId}/decline")
    public Map<String, String> decline(@PathVariable String orderId) {
        service.decline(orderId);
        return Map.of("message", "Offer declined");
    }
}