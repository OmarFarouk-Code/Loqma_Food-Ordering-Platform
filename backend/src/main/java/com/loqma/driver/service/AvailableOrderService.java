package com.loqma.driver.service;

import com.loqma.common.enums.OrderStatus;
import com.loqma.customer.entity.Address;
import com.loqma.customer.service.DeliveryTimeCalculator;
import com.loqma.driver.dto.AvailableOrderResponse;
import com.loqma.driver.entity.Driver;
import com.loqma.driver.entity.DriverOffer;
import com.loqma.driver.entity.OfferStatus;
import com.loqma.driver.repository.DriverOfferRepository;
import com.loqma.order.entity.Order;
import com.loqma.owner.entity.Restaurant;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AvailableOrderService {

    private static final double EARTH_RADIUS_KM = 6371.0;
    private static final double ROAD_FACTOR = 1.3;

    private final CurrentDriverProvider currentDriverProvider;
    private final DeliveryTimeCalculator deliveryTimeCalculator;
    private final DeliveryPolicy deliveryPolicy;
    private final DriverOfferRepository offerRepository;

    @Transactional(readOnly = true)
    public List<AvailableOrderResponse> getAvailableOrders(Double lat, Double lng) {
        Driver driver = currentDriverProvider.getDriver();
        if (!deliveryPolicy.canReceiveNewOffers(driver) || !driver.getIsOnline()) {
            return List.of();
        }
        LocalDateTime now = LocalDateTime.now();
        return offerRepository.findByDriver_IdAndStatusOrderByOfferedAtAsc(driver.getId(), OfferStatus.PENDING)
                .stream()
                .filter(o -> o.getExpiresAt() != null && o.getExpiresAt().isAfter(now))
                .map(DriverOffer::getOrder)
                // The dispatcher only cleans up every few seconds; hide orders cancelled or claimed since then
                .filter(this::stillWaitingForDriver)
                .map(order -> toResponse(order, lat, lng))
                .toList();
    }

    private boolean stillWaitingForDriver(Order order) {
        return order != null && order.getStatus() == OrderStatus.READY && order.getDriver() == null;
    }

    private AvailableOrderResponse toResponse(Order order, Double lat, Double lng) {
        Restaurant restaurant = order.getRestaurant();
        Address address = order.getDeliveryAddress();
        Double km = distanceKm(restaurant.getGpsLocation(), lat, lng);
        Integer minutes = deliveryTimeCalculator.estimateMinutes(
                restaurant.getGpsLocation(), 0.0, lat, lng);

        return new AvailableOrderResponse(
                order.getId(),
                order.getOrderNumber(),
                restaurant.getName(),
                restaurant.getBranch(),
                address == null ? null : address.getArea(),
                order.getDeliveryFee(),
                km,
                minutes);
    }

    private Double distanceKm(String restaurantGps, Double lat, Double lng) {
        if (lat == null || lng == null || restaurantGps == null) {
            return null;
        }
        String[] parts = restaurantGps.split(",");
        if (parts.length != 2) {
            return null;
        }
        try {
            double rLat = Double.parseDouble(parts[0].trim());
            double rLng = Double.parseDouble(parts[1].trim());
            double dLat = Math.toRadians(lat - rLat);
            double dLng = Math.toRadians(lng - rLng);
            double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                    + Math.cos(Math.toRadians(rLat)) * Math.cos(Math.toRadians(lat))
                    * Math.sin(dLng / 2) * Math.sin(dLng / 2);
            double km = EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * ROAD_FACTOR;
            return Math.round(km * 10.0) / 10.0;
        } catch (NumberFormatException e) {
            return null;
        }
    }
}