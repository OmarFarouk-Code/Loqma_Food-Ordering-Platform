package com.loqma.customer;

import com.loqma.customer.service.CurrentCustomerProvider;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class CurrentCustomerProviderTest {

    private final CurrentCustomerProvider provider = new CurrentCustomerProvider();

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    static void loginAs(String userId, String role) {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                userId, null, List.of(new SimpleGrantedAuthority("ROLE_" + role))));
    }

    @Test
    void guestGets401InsteadOfTheOldSampleCustomer() {
        ResponseStatusException e = assertThrows(ResponseStatusException.class, provider::getCurrentCustomerId);
        assertEquals(HttpStatus.UNAUTHORIZED, e.getStatusCode());
        assertEquals(Optional.empty(), provider.findCurrentCustomerId());
    }

    @Test
    void otherRolesAreNotTreatedAsCustomers() {
        loginAs("driver-1", "DRIVER");
        assertThrows(ResponseStatusException.class, provider::getCurrentCustomerId);
        assertEquals(Optional.empty(), provider.findCurrentCustomerId());
    }

    @Test
    void loggedInCustomerIsReturned() {
        loginAs("customer-1", "CUSTOMER");
        assertEquals("customer-1", provider.getCurrentCustomerId());
        assertEquals(Optional.of("customer-1"), provider.findCurrentCustomerId());
    }
}
