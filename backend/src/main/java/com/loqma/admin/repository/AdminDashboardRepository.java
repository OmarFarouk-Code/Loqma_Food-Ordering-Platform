package com.loqma.admin.repository;

import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.OrderStatus;
import com.loqma.common.enums.UserRole;
import com.loqma.order.entity.Order;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface AdminDashboardRepository extends JpaRepository<Order, String> {

    long countByOrderDateBetween(LocalDateTime start, LocalDateTime end);

    long countByStatusIn(List<OrderStatus> statuses);

    long countByStatusInAndOrderDateBetween(List<OrderStatus> statuses, LocalDateTime start, LocalDateTime end);

    @Query("""
            SELECT COALESCE(SUM(o.totalAmount), 0.0)
            FROM Order o
            WHERE o.status NOT IN :excludedStatuses
              AND o.orderDate BETWEEN :start AND :end
            """)
    Double sumRevenueBetween(@Param("excludedStatuses") List<OrderStatus> excludedStatuses,
                             @Param("start") LocalDateTime start,
                             @Param("end") LocalDateTime end);

    @Query("""
            SELECT COALESCE(SUM(o.serviceFee), 0.0)
            FROM Order o
            WHERE o.status NOT IN :excludedStatuses
              AND o.orderDate BETWEEN :start AND :end
            """)
    Double sumServiceFeeBetween(@Param("excludedStatuses") List<OrderStatus> excludedStatuses,
                                @Param("start") LocalDateTime start,
                                @Param("end") LocalDateTime end);

    @Query("""
            SELECT FUNCTION('DATE', o.orderDate), COALESCE(SUM(o.totalAmount), 0.0)
            FROM Order o
            WHERE o.status NOT IN :excludedStatuses
              AND o.orderDate BETWEEN :start AND :end
            GROUP BY FUNCTION('DATE', o.orderDate)
            ORDER BY FUNCTION('DATE', o.orderDate) ASC
            """)
    List<Object[]> findDailyRevenueBetween(@Param("excludedStatuses") List<OrderStatus> excludedStatuses,
                                           @Param("start") LocalDateTime start,
                                           @Param("end") LocalDateTime end);

    @Query("""
            SELECT o.restaurant.name, COUNT(o.id), COALESCE(SUM(o.totalAmount), 0.0)
            FROM Order o
            WHERE o.status NOT IN :excludedStatuses
              AND o.orderDate BETWEEN :start AND :end
            GROUP BY o.restaurant.id, o.restaurant.name
            ORDER BY COALESCE(SUM(o.totalAmount), 0.0) DESC
            """)
    List<Object[]> findTopRestaurantsBetween(@Param("excludedStatuses") List<OrderStatus> excludedStatuses,
                                             @Param("start") LocalDateTime start,
                                             @Param("end") LocalDateTime end,
                                             Pageable pageable);

    @Query("""
            SELECT o.restaurant.cuisine, COUNT(o.id)
            FROM Order o
            WHERE o.status NOT IN :excludedStatuses
              AND o.orderDate BETWEEN :start AND :end
            GROUP BY o.restaurant.cuisine
            ORDER BY COUNT(o.id) DESC
            """)
    List<Object[]> findTopCuisinesBetween(@Param("excludedStatuses") List<OrderStatus> excludedStatuses,
                                          @Param("start") LocalDateTime start,
                                          @Param("end") LocalDateTime end,
                                          Pageable pageable);

    @Query("SELECT COUNT(u) FROM User u WHERE u.role = :role")
    long countUsersByRole(@Param("role") UserRole role);

    @Query("SELECT COUNT(u) FROM User u WHERE u.role = :role AND u.status = :status")
    long countUsersByRoleAndStatus(@Param("role") UserRole role, @Param("status") AccountStatus status);

    @Query("SELECT COUNT(d) FROM Driver d WHERE d.isOnline = true")
    long countOnlineDrivers();

    /** Users registered in [start, end). Rows with a null createdAt (created before the column existed) never match. */
    @Query("SELECT COUNT(u) FROM User u WHERE u.createdAt >= :start AND u.createdAt < :end")
    long countUsersCreatedBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);
}
