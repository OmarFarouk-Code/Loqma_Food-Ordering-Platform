package com.loqma.admin.controller;

import com.loqma.admin.dto.DashboardReportResponse;
import com.loqma.admin.service.AdminDashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping({"/api/admin/dashboard", "/api/admin/reports"})
@RequiredArgsConstructor
public class AdminDashboardController {

    private final AdminDashboardService dashboardService;

    // GET /api/admin/dashboard or /api/admin/dashboard?rangeStart=2026-02-02&rangeEnd=2026-02-08
    @GetMapping
    public ResponseEntity<DashboardReportResponse> getDashboardReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate rangeStart,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate rangeEnd) {

        LocalDate resolvedStart = (startDate != null) ? startDate : rangeStart;
        LocalDate resolvedEnd = (endDate != null) ? endDate : rangeEnd;
        return ResponseEntity.ok(dashboardService.getDashboardReport(resolvedStart, resolvedEnd));
    }
}
