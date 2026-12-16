package com.loqma.customer.service;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

@Component
public class CurrentCustomerProvider {

    private static final String CUSTOMER_AUTHORITY = "ROLE_CUSTOMER";

    /** The logged-in customer's id. Throws 401 when the caller is not a logged-in customer. */
    public String getCurrentCustomerId() {
        return findCurrentCustomerId()
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Please log in as a customer"));
    }

    /** The logged-in customer's id, or empty for guests and other roles (for public pages). */
    public Optional<String> findCurrentCustomerId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()
                || !(auth.getPrincipal() instanceof String userId)
                || "anonymousUser".equals(userId)) {
            return Optional.empty();
        }
        boolean isCustomer = auth.getAuthorities().stream()
                .anyMatch(a -> CUSTOMER_AUTHORITY.equals(a.getAuthority()));
        return isCustomer ? Optional.of(userId) : Optional.empty();
    }
}
