package com.loqma.customer.repository;

import com.loqma.customer.entity.Cart;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface CheckoutCartRepository extends JpaRepository<Cart, String> {

    @Query("select c from Cart c where c.customer.id = :customerId")
    Optional<Cart> findByCustomer(@Param("customerId") String customerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Cart c where c.customer.id = :customerId")
    Optional<Cart> findByCustomerForUpdate(@Param("customerId") String customerId);
}