package com.loqma.admin.service;

import com.loqma.admin.dto.OrderSummaryResponse;
import com.loqma.admin.repository.AdminOrderRepository;
import com.loqma.common.enums.OrderStatus;
import com.loqma.order.entity.Order;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class OrderMonitorService {

    private final AdminOrderRepository adminOrderRepository;

    public OrderMonitorService(AdminOrderRepository adminOrderRepository) {
        this.adminOrderRepository = adminOrderRepository;
    }

    @Transactional(readOnly = true)
    public List<OrderSummaryResponse> getOrders(OrderStatus status) {
        List<Order> orders = (status != null)
                ? adminOrderRepository.findByStatusOrderByOrderDateDesc(status)
                : adminOrderRepository.findAllByOrderByOrderDateDesc();

        return orders.stream()
                .map(OrderSummaryResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderSummaryResponse getOrderById(String id) {
        Order order = adminOrderRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        return OrderSummaryResponse.fromEntity(order);
    }
}
