package com.loqma.admin.controller;

import com.loqma.admin.dto.DriverCashSettlementResponse;
import com.loqma.admin.service.DriverCashService;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/drivers")
public class AdminDriverController {

    private final DriverCashService driverCashService;

    public AdminDriverController(DriverCashService driverCashService) {
        this.driverCashService = driverCashService;
    }

    // POST /api/admin/drivers/{driverId}/settle-cash
    @PostMapping("/{driverId}/settle-cash")
    public DriverCashSettlementResponse settleCash(@PathVariable String driverId) {
        return driverCashService.settleCash(driverId);
    }
}
