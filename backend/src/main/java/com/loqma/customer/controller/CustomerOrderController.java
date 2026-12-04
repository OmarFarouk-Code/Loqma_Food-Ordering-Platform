package com.loqma.customer.controller;

import com.loqma.customer.dto.CustomerOrderDto;
import com.loqma.customer.service.CustomerOrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/customer/orders")
@RequiredArgsConstructor
public class CustomerOrderController {

    private final CustomerOrderService service;

    @GetMapping
    public List<CustomerOrderDto> listMyOrders() {
        return service.listMyOrders();
    }

    @GetMapping("/{orderId}")
    public CustomerOrderDto getMyOrder(@PathVariable String orderId) {
        return service.getMyOrder(orderId);
    }
}
