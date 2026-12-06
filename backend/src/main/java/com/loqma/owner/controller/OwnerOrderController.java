package com.loqma.owner.controller;

import com.loqma.owner.dto.OrderDtos.*;
import com.loqma.owner.service.OwnerOrderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/owner/orders")
@RequiredArgsConstructor
public class OwnerOrderController {

    private final OwnerOrderService orderService;

    @GetMapping
    public List<OrderCard> list(@RequestParam(defaultValue = "new") String tab) {
        return orderService.list(tab);
    }

    @GetMapping("/history")
    public HistoryPage history(@RequestParam(defaultValue = "0") int page,
                               @RequestParam(defaultValue = "20") int size) {
        return orderService.history(page, size);
    }

    @GetMapping("/{id}")
    public OrderDetails details(@PathVariable String id) {
        return orderService.details(id);
    }

    @PostMapping("/{id}/accept")
    public OrderCard accept(@PathVariable String id) {
        return orderService.accept(id);
    }

    @PostMapping("/{id}/decline")
    public OrderCard decline(@PathVariable String id, @Valid @RequestBody DeclineRequest request) {
        return orderService.decline(id, request);
    }

    @PostMapping("/{id}/ready")
    public OrderCard ready(@PathVariable String id) {
        return orderService.markReady(id);
    }

    @PostMapping("/{id}/undo-ready")
    public OrderCard undoReady(@PathVariable String id) {
        return orderService.undoReady(id);
    }
}