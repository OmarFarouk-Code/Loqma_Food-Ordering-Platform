package com.loqma.auth;

import com.loqma.auth.repository.UserRepository;
import com.loqma.auth.service.JwtService;
import com.loqma.common.config.JwtAuthFilter;
import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.UserRole;
import com.loqma.customer.entity.Customer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.when;

/** JwtAuthFilter must ignore login tokens issued before the user's last password change. */
@ExtendWith(MockitoExtension.class)
class PasswordChangeTokenTest {

    private static final String SECRET = "test-secret-that-is-long-enough-for-hs256-signing";

    @Mock private UserRepository userRepository;

    private JwtService jwtService;
    private JwtAuthFilter filter;
    private Customer customer;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
        jwtService = new JwtService(SECRET, 60_000);
        filter = new JwtAuthFilter(jwtService, userRepository);
        customer = new Customer();
        customer.setId("customer-1");
        customer.setRole(UserRole.CUSTOMER);
        customer.setStatus(AccountStatus.ACTIVE);
        when(userRepository.findById("customer-1")).thenReturn(Optional.of(customer));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private Authentication authenticate(String token) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer " + token);
        filter.doFilter(request, new MockHttpServletResponse(), new MockFilterChain());
        return SecurityContextHolder.getContext().getAuthentication();
    }

    private Instant issuedAt(String token) {
        return jwtService.parseToken(token).getIssuedAt().toInstant();
    }

    @Test
    void tokenIssuedBeforePasswordChangeIsRejected() throws Exception {
        String token = jwtService.generateToken(customer);
        customer.setPasswordChangedAt(issuedAt(token).plusSeconds(1));

        assertNull(authenticate(token));
    }

    @Test
    void tokenIssuedAfterPasswordChangeIsAccepted() throws Exception {
        customer.setPasswordChangedAt(Instant.now().minusSeconds(60));
        Authentication auth = authenticate(jwtService.generateToken(customer));

        assertNotNull(auth);
        assertEquals("customer-1", auth.getPrincipal());
    }

    @Test
    void sameSecondCountsAsNotBefore() throws Exception {
        // iat is whole seconds, so a change later in that same second must not reject the token
        String token = jwtService.generateToken(customer);
        customer.setPasswordChangedAt(issuedAt(token).plusMillis(900));

        assertNotNull(authenticate(token));
    }

    @Test
    void usersWhoNeverChangedTheirPasswordAreUnaffected() throws Exception {
        assertNotNull(authenticate(jwtService.generateToken(customer)));
    }
}
