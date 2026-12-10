package com.loqma.driver.repository;

import com.loqma.driver.entity.Driver;
import com.loqma.driver.entity.DriverOffer;
import com.loqma.driver.entity.OfferStatus;
import org.springframework.data.jpa.repository.JpaRepository;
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

    @Query("select d from Driver d where d.isOnline = true and d.status = com.loqma.common.enums.AccountStatus.ACTIVE")
    List<Driver> findOnlineActiveDrivers();
}