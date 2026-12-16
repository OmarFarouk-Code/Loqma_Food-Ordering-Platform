package com.loqma.admin.service;

import com.loqma.admin.dto.DriverCashSettlementResponse;
import com.loqma.admin.repository.AdminDriverRepository;
import com.loqma.driver.entity.Driver;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class DriverCashService {

    private final AdminDriverRepository driverRepository;

    public DriverCashService(AdminDriverRepository driverRepository) {
        this.driverRepository = driverRepository;
    }

    /** The driver handed the collected COD cash to the platform: reset the balance to 0. */
    @Transactional
    public DriverCashSettlementResponse settleCash(String driverId) {
        Driver driver = driverRepository.findByIdForUpdate(driverId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Driver not found"));
        double settled = driver.getCodCashBalance() == null ? 0.0 : driver.getCodCashBalance();
        driver.setCodCashBalance(0.0);
        driverRepository.save(driver);
        return new DriverCashSettlementResponse(driver.getId(), settled);
    }
}
