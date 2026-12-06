package com.loqma.owner.repository;

import com.loqma.customer.entity.Customer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface OwnerTestCustomerRepository extends JpaRepository<Customer, String> {
    Optional<Customer> findByEmail(String email);
}