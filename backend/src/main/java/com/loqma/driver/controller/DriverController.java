package com.loqma.driver.controller;

import com.loqma.driver.dto.AvailabilityRequest;
import com.loqma.driver.dto.DriverStatusResponse;
import com.loqma.driver.service.DriverAvailabilityService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/driver")
@RequiredArgsConstructor
public class DriverController {

    private final DriverAvailabilityService availabilityService;

    @GetMapping("/availability")
    public DriverStatusResponse getAvailability() {
        return availabilityService.getStatus();
    }

    @PutMapping("/availability")
    public DriverStatusResponse setAvailability(@RequestBody AvailabilityRequest request) {
        if (request.online() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "online is required");
        }
        return availabilityService.setOnline(request.online());
    }
}