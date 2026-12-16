package com.loqma.admin.repository;

import com.loqma.common.enums.OrderStatus;
import com.loqma.order.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AdminOrderRepository extends JpaRepository<Order, String> {

    List<Order> findAllByOrderByOrderDateDesc();

    List<Order> findByStatusOrderByOrderDateDesc(OrderStatus status);
}
