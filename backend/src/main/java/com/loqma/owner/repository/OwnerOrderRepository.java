package com.loqma.owner.repository;

import com.loqma.common.enums.OrderStatus;
import com.loqma.order.entity.Order;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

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
}
