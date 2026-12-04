package com.loqma.order.repository;

import com.loqma.common.enums.OrderStatus;
import com.loqma.order.entity.Order;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface OrderRepository extends JpaRepository<Order, String> {

    @Query("select o from Order o where o.driver.id = :driverId and o.status = :status")
    List<Order> findDriverOrders(@Param("driverId") String driverId, @Param("status") OrderStatus status);

    @Query("""
            select o from Order o
            where o.driver.id = :driverId
              and o.status in :statuses
              and o.orderDate >= :start
              and o.orderDate < :endExclusive
            order by o.orderDate desc
            """)
    Page<Order> findDriverHistory(@Param("driverId") String driverId,
                                  @Param("statuses") Collection<OrderStatus> statuses,
                                  @Param("start") LocalDateTime start,
                                  @Param("endExclusive") LocalDateTime endExclusive,
                                  Pageable pageable);
}