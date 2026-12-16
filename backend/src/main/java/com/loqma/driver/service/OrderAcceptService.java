package com.loqma.driver.service;

import com.loqma.common.enums.OrderStatus;
import com.loqma.driver.dto.AcceptedOrderResponse;
import com.loqma.driver.entity.Driver;
import com.loqma.driver.entity.DriverOffer;
import com.loqma.driver.entity.OfferStatus;
import com.loqma.driver.repository.DriverOfferRepository;
import com.loqma.driver.repository.DriverOrderRepository;
import com.loqma.order.entity.Order;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class OrderAcceptService {

    private final CurrentDriverProvider currentDriverProvider;
    private final DriverOrderRepository orderRepository;
    private final DriverOfferRepository offerRepository;
    private final DeliveryPolicy deliveryPolicy;

    @Transactional
    public AcceptedOrderResponse accept(String orderId) {
        Driver driver = currentDriverProvider.getDriver();

        if (!deliveryPolicy.canReceiveNewOffers(driver)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Your account is not active, so you cannot accept new orders");
        }
        if (!driver.getIsOnline()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Go online to accept orders");
        }
        if (orderRepository.existsByDriver_IdAndStatusIn(
                driver.getId(), List.of(OrderStatus.READY, OrderStatus.PICKED_UP))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You already have an active delivery");
        }
        if (!orderRepository.existsById(orderId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found");
        }

        DriverOffer offer = offerRepository
                .findFirstByOrder_IdAndDriver_IdAndStatus(orderId, driver.getId(), OfferStatus.PENDING)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "This order is not offered to you"));
        if (deliveryPolicy.isOfferExpired(offer.getOfferedAt(), LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.GONE, "This offer has expired");
        }

        // Set before claimOrder: claimOrder clears the persistence context, and a failed claim rolls this back.
        offer.setStatus(OfferStatus.ACCEPTED);
        int updated = orderRepository.claimOrder(orderId, driver, OrderStatus.READY);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Another driver already accepted this order");
        }

        Order order = orderRepository.findById(orderId).orElseThrow();
        return new AcceptedOrderResponse(
                order.getId(),
                order.getOrderNumber(),
                order.getStatus().name(),
                order.getRestaurant().getName(),
                order.getDeliveryFee());
    }
}