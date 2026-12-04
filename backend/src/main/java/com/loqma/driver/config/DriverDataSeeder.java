package com.loqma.driver.config;

import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.UserRole;
import com.loqma.driver.entity.Driver;
import com.loqma.driver.repository.DriverRepository;
import com.loqma.driver.service.CurrentDriverProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class DriverDataSeeder implements CommandLineRunner {

    private final DriverRepository driverRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) {
        if (driverRepository.findByEmail(CurrentDriverProvider.FAKE_DRIVER_EMAIL).isPresent()) {
            return;
        }
        Driver driver = new Driver();
        driver.setName("Test Driver");
        driver.setEmail(CurrentDriverProvider.FAKE_DRIVER_EMAIL);
        driver.setPhone("01000000003");
        driver.setPassword(passwordEncoder.encode("Test1234!"));
        driver.setRole(UserRole.DRIVER);
        driver.setStatus(AccountStatus.ACTIVE);
        driver.setNationalId("29900000000001");
        driver.setPlateNumber("TEST-001");
        driver.setDrivingLicense("LIC-TEST-001");
        driverRepository.save(driver);
    }
}