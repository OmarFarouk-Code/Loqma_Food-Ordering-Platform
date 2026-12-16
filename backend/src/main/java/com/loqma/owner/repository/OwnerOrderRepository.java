package com.loqma.owner.repository;

import com.loqma.common.enums.OrderStatus;
import com.loqma.order.entity.Order;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface OwnerOrderRepository extends JpaRepository<Order, String> {

    Optional<Order> findByIdAndRestaurantId(String id, String restaurantId);

    List<Order> findByRestaurantIdAndStatusInOrderByOrderDateAsc(String restaurantId,
                                                                 Collection<OrderStatus> statuses);

    List<Order> findByRestaurantIdAndStatusAndAcceptedAtIsNullAndCancelledAtAfter(
            String restaurantId, OrderStatus status, LocalDateTime since);

    Page<Order> findByRestaurantIdAndStatusIn(String restaurantId,
                                              Collection<OrderStatus> statuses, Pageable pageable);

    List<Order> findByStatusAndAcceptedAtBefore(OrderStatus status, LocalDateTime cutoff);

    // The updates below only change the row if it is still in the expected status, so a
    // concurrent change (scheduler, driver claim, customer cancel) is never overwritten.

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            update Order o set o.status = com.loqma.common.enums.OrderStatus.PREPARING,
                               o.preparingAt = :now
            where o.id = :id and o.status = com.loqma.common.enums.OrderStatus.ACCEPTED
            """)
    int startPreparing(@Param("id") String id, @Param("now") LocalDateTime now);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            update Order o set o.status = com.loqma.common.enums.OrderStatus.READY,
                               o.preparingAt = coalesce(o.preparingAt, :now),
                               o.readyAt = :now
            where o.id = :id and o.status = com.loqma.common.enums.OrderStatus.PREPARING
            """)
    int markReady(@Param("id") String id, @Param("now") LocalDateTime now);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            update Order o set o.status = com.loqma.common.enums.OrderStatus.PREPARING,
                               o.preparingAt = coalesce(o.preparingAt, :now),
                               o.readyAt = null
            where o.id = :id and o.status = com.loqma.common.enums.OrderStatus.READY
              and o.driver is null
            """)
    int undoReady(@Param("id") String id, @Param("now") LocalDateTime now);
}
