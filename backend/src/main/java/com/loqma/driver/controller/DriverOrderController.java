package com.loqma.driver.controller;

import com.loqma.driver.dto.AcceptedOrderResponse;
import com.loqma.driver.dto.ActiveDeliveryResponse;
import com.loqma.driver.dto.AvailableOrderResponse;
import com.loqma.driver.dto.DeliveryStepResponse;
import com.loqma.driver.service.ActiveDeliveryService;
import com.loqma.driver.service.AvailableOrderService;
import com.loqma.driver.service.DeliveryStepService;
import com.loqma.driver.service.OrderAcceptService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/driver/orders")
@RequiredArgsConstructor
public class DriverOrderController {

    private final AvailableOrderService availableOrderService;
    private final OrderAcceptService orderAcceptService;
    private final DeliveryStepService deliveryStepService;
    private final ActiveDeliveryService activeDeliveryService;

    @GetMapping("/available")
    public List<AvailableOrderResponse> getAvailable(
            @RequestParam(name = "lat", required = false) Double lat,
            @RequestParam(name = "lng", required = false) Double lng) {
        return availableOrderService.getAvailableOrders(lat, lng);
    }

    @GetMapping("/active")
    public ActiveDeliveryResponse getActive() {
        return activeDeliveryService.getActiveDelivery();
    }

    @PostMapping("/{orderId}/accept")
    public AcceptedOrderResponse accept(@PathVariable String orderId) {
        return orderAcceptService.accept(orderId);
    }

    @PostMapping("/{orderId}/picked-up")
    public DeliveryStepResponse pickedUp(@PathVariable String orderId) {
        return deliveryStepService.markPickedUp(orderId);
    }

    @PostMapping("/{orderId}/delivered")
    public DeliveryStepResponse delivered(@PathVariable String orderId) {
        return deliveryStepService.markDelivered(orderId);
    }
}