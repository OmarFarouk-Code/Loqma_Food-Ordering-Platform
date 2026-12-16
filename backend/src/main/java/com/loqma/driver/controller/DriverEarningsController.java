package com.loqma.driver.controller;

import com.loqma.driver.dto.DriverDtos.*;
import com.loqma.driver.service.DriverEarningsService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/driver")
public class DriverEarningsController {

    private final DriverEarningsService service;

    public DriverEarningsController(DriverEarningsService service) {
        this.service = service;
    }

    @GetMapping("/earnings")
    public EarningsResponse earnings(Authentication authentication) {
        return service.getEarnings(authentication.getName());
    }

    @GetMapping("/orders/history")
    public HistoryResponse history(
            Authentication authentication,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return service.getHistory(authentication.getName(), from, to, status, page, size);
    }

    @GetMapping("/ratings")
    public RatingsResponse ratings(Authentication authentication) {
        return service.getRatings(authentication.getName());
    }
}