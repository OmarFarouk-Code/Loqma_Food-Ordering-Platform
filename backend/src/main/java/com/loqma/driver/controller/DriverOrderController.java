package com.loqma.driver.controller;

import com.loqma.driver.dto.AvailableOrderResponse;
import com.loqma.driver.service.AvailableOrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/driver/orders")
@RequiredArgsConstructor
public class DriverOrderController {

    private final AvailableOrderService availableOrderService;

    @GetMapping("/available")
    public List<AvailableOrderResponse> getAvailable(
            @RequestParam(name = "lat", required = false) Double lat,
            @RequestParam(name = "lng", required = false) Double lng) {
        return availableOrderService.getAvailableOrders(lat, lng);
    }
}