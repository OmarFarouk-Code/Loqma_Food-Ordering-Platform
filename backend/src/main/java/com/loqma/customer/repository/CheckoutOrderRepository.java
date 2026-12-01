package com.loqma.customer.repository;

import com.loqma.order.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CheckoutOrderRepository extends JpaRepository<Order, String> {
}