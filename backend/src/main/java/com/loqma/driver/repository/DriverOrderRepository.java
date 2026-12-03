package com.loqma.driver.repository;

import com.loqma.common.enums.OrderStatus;
import com.loqma.driver.entity.Driver;
import com.loqma.order.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface DriverOrderRepository extends JpaRepository<Order, String> {

    boolean existsByDriver_IdAndStatusIn(String driverId, Collection<OrderStatus> statuses);

    List<Order> findByStatusAndDriverIsNullOrderByOrderDateAsc(OrderStatus status);

    Optional<Order> findByIdAndDriver_Id(String id, String driverId);

    Optional<Order> findFirstByDriver_IdAndStatusInOrderByOrderDateAsc(
            String driverId, Collection<OrderStatus> statuses);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update com.loqma.order.entity.Order o set o.driver = :driver "
            + "where o.id = :orderId and o.status = :status and o.driver is null")
    int claimOrder(@Param("orderId") String orderId,
                   @Param("driver") Driver driver,
                   @Param("status") OrderStatus status);
}