package com.loqma.driver.repository;

import com.loqma.driver.entity.Driver;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface DriverRepository extends JpaRepository<Driver, String> {
    Optional<Driver> findByEmail(String email);

    /** Drivers who can receive a new offer right now (DeliveryPolicy.canReceiveNewOffers). */
    @Query("select d from Driver d where d.isOnline = true and d.status = com.loqma.common.enums.AccountStatus.ACTIVE")
    List<Driver> findOnlineActiveDrivers();
}
