package com.loqma.driver.repository;

import com.loqma.common.enums.OrderStatus;
import com.loqma.order.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;

public interface DriverOrderRepository extends JpaRepository<Order, String> {
    boolean existsByDriver_IdAndStatusIn(String driverId, Collection<OrderStatus> statuses);
}