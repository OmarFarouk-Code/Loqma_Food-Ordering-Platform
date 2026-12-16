package com.loqma.driver.repository;

import com.loqma.customer.entity.Review;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface DriverReviewRepository extends JpaRepository<Review, String> {

    @Query("select avg(r.driverRating) from Review r where r.driver.id = :driverId and r.driverRating is not null")
    Double averageDriverRating(@Param("driverId") String driverId);

    @Query("select count(r) from Review r where r.driver.id = :driverId and r.driverRating is not null")
    long countDriverRatings(@Param("driverId") String driverId);

    @Query("select r.order.id, r.driverRating from Review r where r.order.id in :orderIds and r.driverRating is not null")
    List<Object[]> findDriverRatings(@Param("orderIds") Collection<String> orderIds);

    @Query("select r from Review r where r.driver.id = :driverId and r.driverRating is not null order by r.createdAt desc")
    List<Review> findDriverReviews(@Param("driverId") String driverId, Pageable pageable);
}