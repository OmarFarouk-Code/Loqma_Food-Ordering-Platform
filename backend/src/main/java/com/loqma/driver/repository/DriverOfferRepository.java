package com.loqma.driver.repository;

import com.loqma.driver.entity.Driver;
import com.loqma.driver.entity.DriverOffer;
import com.loqma.driver.entity.OfferStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface DriverOfferRepository extends JpaRepository<DriverOffer, String> {

    Optional<DriverOffer> findFirstByOrder_IdAndDriver_IdAndStatus(String orderId, String driverId, OfferStatus status);

    List<DriverOffer> findByDriver_IdAndStatusOrderByOfferedAtAsc(String driverId, OfferStatus status);

    List<DriverOffer> findByStatus(OfferStatus status);

    boolean existsByOrder_IdAndStatus(String orderId, OfferStatus status);

    boolean existsByDriver_IdAndStatus(String driverId, OfferStatus status);

    boolean existsByOrder_IdAndDriver_IdAndOfferedAtAfter(String orderId, String driverId, LocalDateTime cutoff);

    @Query("select max(o.offeredAt) from DriverOffer o where o.driver.id = :driverId")
    LocalDateTime findLastOfferedAt(@Param("driverId") String driverId);

    /** Bulk status change for one driver's offers; pending entity changes are flushed first. */
    @Modifying(flushAutomatically = true)
    @Query("update DriverOffer o set o.status = :newStatus where o.driver.id = :driverId and o.status = :currentStatus")
    int updateStatusForDriver(@Param("driverId") String driverId,
                              @Param("currentStatus") OfferStatus currentStatus,
                              @Param("newStatus") OfferStatus newStatus);
}