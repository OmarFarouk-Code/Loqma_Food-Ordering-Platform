package com.loqma.driver.service;

import com.loqma.driver.entity.Driver;
import com.loqma.driver.repository.DriverRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

@Component
@RequiredArgsConstructor
public class CurrentDriverProvider {

    public static final String FAKE_DRIVER_EMAIL = "driver@loqma.test";

    private final DriverRepository driverRepository;

    public Driver getDriver() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated()
                && auth.getPrincipal() instanceof String userId
                && !"anonymousUser".equals(userId)) {
            Optional<Driver> driver = driverRepository.findById(userId);
            if (driver.isPresent()) {
                return driver.get();
            }
        }
        return driverRepository.findByEmail(FAKE_DRIVER_EMAIL)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Test driver not found. Restart the backend so the seeder runs."));
    }
}