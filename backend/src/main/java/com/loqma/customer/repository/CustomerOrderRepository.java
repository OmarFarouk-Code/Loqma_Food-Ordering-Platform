package com.loqma.customer.repository;

import com.loqma.order.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CustomerOrderRepository extends JpaRepository<Order, String> {

    @Query("""
            SELECT DISTINCT o FROM Order o
            JOIN FETCH o.restaurant
            JOIN FETCH o.deliveryAddress
            LEFT JOIN FETCH o.driver
            LEFT JOIN FETCH o.review
            LEFT JOIN FETCH o.items
            WHERE o.customer.id = :customerId
            ORDER BY o.orderDate DESC
            """)
    List<Order> findByCustomerIdWithDetails(@Param("customerId") String customerId);

    @Query("""
            SELECT o FROM Order o
            JOIN FETCH o.restaurant
            JOIN FETCH o.deliveryAddress
            LEFT JOIN FETCH o.driver
            LEFT JOIN FETCH o.review
            LEFT JOIN FETCH o.items
            WHERE o.id = :orderId AND o.customer.id = :customerId
            """)
            
    Optional<Order> findByIdAndCustomerIdWithDetails(@Param("orderId") String orderId, @Param("customerId") String customerId);
    @Query("SELECT o FROM Order o JOIN FETCH o.payment p " +
           "WHERE o.customer.id = :customerId AND p.cardNumberMasked IS NOT NULL " +
           "ORDER BY o.orderDate DESC")
    List<Order> findCardOrders(@Param("customerId") String customerId);
}
