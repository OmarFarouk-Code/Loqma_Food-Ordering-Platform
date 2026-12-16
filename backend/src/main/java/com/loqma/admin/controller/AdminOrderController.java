package com.loqma.admin.controller;

import com.loqma.admin.dto.AdminCancelOrderRequest;
import com.loqma.admin.dto.OrderDetailResponse;
import com.loqma.admin.dto.OrderSummaryResponse;
import com.loqma.admin.service.OrderMonitorService;
import com.loqma.common.enums.OrderStatus;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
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
    public ResponseEntity<OrderDetailResponse> getOrderById(@PathVariable String id) {
        return ResponseEntity.ok(orderMonitorService.getOrderById(id));
    }

    // POST /api/admin/orders/{orderId}/cancel  body: {"reason": "..."}
    @PostMapping("/{orderId}/cancel")
    public ResponseEntity<OrderDetailResponse> cancelOrder(@PathVariable String orderId,
                                                           @Valid @RequestBody AdminCancelOrderRequest request,
                                                           Principal principal) {
        String adminId = principal != null ? principal.getName() : null;
        return ResponseEntity.ok(orderMonitorService.cancelOrder(orderId, request.reason(), adminId));
    }
}
