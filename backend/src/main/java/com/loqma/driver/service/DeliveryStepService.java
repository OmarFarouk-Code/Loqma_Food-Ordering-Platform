package com.loqma.driver.service;

import com.loqma.common.enums.OrderStatus;
import com.loqma.common.enums.PaymentMethod;
import com.loqma.common.enums.PaymentStatus;
import com.loqma.driver.dto.DeliveryStepResponse;
import com.loqma.driver.entity.Driver;
import com.loqma.driver.repository.DriverOrderRepository;
import com.loqma.driver.repository.DriverRepository;
import com.loqma.order.entity.Order;
import com.loqma.order.entity.Payment;
import com.loqma.order.service.OrderStatusService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class DeliveryStepService {

    private final CurrentDriverProvider currentDriverProvider;
    private final DriverOrderRepository orderRepository;
    private final DriverRepository driverRepository;
    private final OrderStatusService orderStatusService;
    private final DeliveryPolicy deliveryPolicy;

    @Transactional
    public DeliveryStepResponse markPickedUp(String orderId) {
        Driver driver = currentDriverProvider.getDriver();
        Order order = findMyOrder(orderId, driver);

        if (order.getStatus() != OrderStatus.READY) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This order cannot be marked as picked up");
        }
        requireCanContinue(driver, order);

        Order saved = orderStatusService.moveToStatus(orderId, OrderStatus.PICKED_UP);
        return toResponse(saved, driver);
    }

    @Transactional
    public DeliveryStepResponse markDelivered(String orderId) {
        Driver driver = currentDriverProvider.getDriver();
        Order order = findMyOrder(orderId, driver);

        if (order.getStatus() != OrderStatus.PICKED_UP) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This order cannot be marked as delivered");
        }
        requireCanContinue(driver, order);

        Order saved = orderStatusService.moveToStatus(orderId, OrderStatus.DELIVERED);

        Payment payment = saved.getPayment();
        if (payment != null && payment.getPaymentMethod() == PaymentMethod.Cash_On_Delivery) {
            driver.setCodCashBalance(nz(driver.getCodCashBalance()) + nz(saved.getTotalAmount()));
            payment.setStatus(PaymentStatus.PAID);
            orderRepository.save(saved);
        }
        // Same 60% rule DriverEarningsService reports, kept on the driver row as a running total
        driver.setTotalEarnings(nz(driver.getTotalEarnings())
                + DriverEarningsService.driverEarning(saved.getDeliveryFee()));
        driverRepository.save(driver);

        return toResponse(saved, driver);
    }

    /** Status checks above give 409; this only fails when the account may not continue (403). */
    private void requireCanContinue(Driver driver, Order order) {
        if (!deliveryPolicy.canContinueDelivery(driver, order)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Your account cannot continue this delivery");
        }
    }

    private static double nz(Double v) {
        return v == null ? 0.0 : v;
    }

    private Order findMyOrder(String orderId, Driver driver) {
        return orderRepository.findByIdAndDriver_Id(orderId, driver.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Order not found"));
    }

    private DeliveryStepResponse toResponse(Order order, Driver driver) {
        return new DeliveryStepResponse(
                order.getId(),
                order.getOrderNumber(),
                order.getStatus().name(),
                driver.getCodCashBalance());
    }
}