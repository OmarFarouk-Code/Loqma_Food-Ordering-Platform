package com.loqma.customer.repository;

import com.loqma.customer.entity.Address;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CustomerAddressRepository extends JpaRepository<Address, String> {

    @Query("select a from Address a where a.customer.id = :customerId order by a.isDefault desc, a.id asc")
    List<Address> findByCustomer(@Param("customerId") String customerId);

    @Query("select a from Address a where a.id = :id and a.customer.id = :customerId")
    Optional<Address> findOwned(@Param("id") String id, @Param("customerId") String customerId);

    @Query("select count(a) from Address a where a.customer.id = :customerId")
    long countByCustomer(@Param("customerId") String customerId);

    @Modifying
    @Query("update Address a set a.isDefault = false where a.customer.id = :customerId")
    int clearDefault(@Param("customerId") String customerId);

    @Query("select count(o) > 0 from com.loqma.order.entity.Order o where o.deliveryAddress.id = :addressId")
    boolean usedByOrders(@Param("addressId") String addressId);
}