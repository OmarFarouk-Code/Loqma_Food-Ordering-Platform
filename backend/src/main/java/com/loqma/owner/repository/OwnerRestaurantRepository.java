package com.loqma.owner.repository;

import com.loqma.owner.entity.Restaurant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface OwnerRestaurantRepository extends JpaRepository<Restaurant, String> {
    Optional<Restaurant> findByOwnerId(String ownerId);

    @Query("select distinct r from Restaurant r left join fetch r.operatingHours")
    List<Restaurant> findAllWithOperatingHours();

    /** Opens the store unless the owner closed it by hand in the meantime. Returns rows changed. */
    @Modifying
    @Query("""
            update Restaurant r set r.isOpen = true
            where r.id = :id and r.isOpen = false
              and (r.manuallyClosed is null or r.manuallyClosed = false)
            """)
    int openIfNotManuallyClosed(@Param("id") String id);

    @Modifying
    @Query("update Restaurant r set r.isOpen = false where r.id = :id and r.isOpen = true")
    int closeIfOpen(@Param("id") String id);
}