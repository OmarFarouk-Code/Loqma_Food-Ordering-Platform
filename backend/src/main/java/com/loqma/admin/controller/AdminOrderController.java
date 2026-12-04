package com.loqma.admin.controller;

import com.loqma.admin.dto.OrderSummaryResponse;
import com.loqma.admin.service.OrderMonitorService;
import com.loqma.common.enums.OrderStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/orders")
public class AdminOrderController {

    private final OrderMonitorService orderMonitorService;

    public AdminOrderController(OrderMonitorService orderMonitorService) {
        this.orderMonitorService = orderMonitorService;
    }

    // GET /api/admin/orders or /api/admin/orders?status=PREPARING
    @GetMapping
    public ResponseEntity<List<OrderSummaryResponse>> getOrders(
            @RequestParam(required = false) OrderStatus status) {
        return ResponseEntity.ok(orderMonitorService.getOrders(status));
    }

    // GET /api/admin/orders/{id}
    @GetMapping("/{id}")
    public ResponseEntity<OrderSummaryResponse> getOrderById(@PathVariable String id) {
        return ResponseEntity.ok(orderMonitorService.getOrderById(id));
    }
}
