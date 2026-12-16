package com.loqma.auth;

import com.loqma.auth.dto.LoginRequest;
import com.loqma.auth.dto.RegisterRequest;
import com.loqma.auth.dto.UpdatePasswordRequest;
import com.loqma.auth.dto.UpdateProfileRequest;
import com.loqma.auth.entity.User;
import com.loqma.auth.repository.DriverLookupRepository;
import com.loqma.auth.repository.UserRepository;
import com.loqma.auth.service.AuthService;
import com.loqma.auth.service.JwtService;
import com.loqma.auth.service.LoginAttemptLimiter;
import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.UserRole;
import com.loqma.customer.entity.Customer;
import com.loqma.owner.entity.RestaurantOwner;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceValidationTest {

    private static final String SECRET = "test-secret-that-is-long-enough-for-hs256-signing";
    private static final String PASSWORD = "Str0ng!Password";

    @Mock private UserRepository userRepository;
    @Mock private DriverLookupRepository driverLookup;
    @Mock private PasswordEncoder passwordEncoder;

    private AuthService service;

    @BeforeEach
    void setUp() {
        service = new AuthService(userRepository, driverLookup, passwordEncoder,
                new JwtService(SECRET, 60_000), null, new LoginAttemptLimiter());
    }

    // ------------------------------------------------------------------ restaurant image URLs

    private RegisterRequest ownerRequest(String logo, String cover) {
        RegisterRequest.RestaurantRequest restaurant = new RegisterRequest.RestaurantRequest(
                "Koshary Place", null, "Downtown", "Egyptian", "1 Tahrir St", null,
                null, 30.0444, 31.2357, 15.0, 50.0, 20.0, 10.0, logo, cover);
        return new RegisterRequest("Owner", "owner@example.com", "01012345678", PASSWORD,
                UserRole.RESTAURANT_OWNER, null, null, restaurant);
    }

    private void assertBadRequest(Runnable call) {
        ResponseStatusException e = assertThrows(ResponseStatusException.class, call::run);
        assertEquals(HttpStatus.BAD_REQUEST, e.getStatusCode());
    }

    @Test
    void httpsImageUrlsAreStored() {
        service.register(ownerRequest("https://res.cloudinary.com/demo/logo.png",
                "https://res.cloudinary.com/demo/cover.jpg"));

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(userRepository).saveAndFlush(saved.capture());
        RestaurantOwner owner = (RestaurantOwner) saved.getValue();
        assertEquals("https://res.cloudinary.com/demo/logo.png", owner.getRestaurant().getLogo());
        assertEquals("https://res.cloudinary.com/demo/cover.jpg", owner.getRestaurant().getCoverImage());
    }

    @Test
    void blankImageUrlsBecomeNull() {
        service.register(ownerRequest("  ", null));

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(userRepository).saveAndFlush(saved.capture());
        RestaurantOwner owner = (RestaurantOwner) saved.getValue();
        assertNull(owner.getRestaurant().getLogo());
        assertNull(owner.getRestaurant().getCoverImage());
    }

    @Test
    void nonHttpsImageUrlsAreRejected() {
        assertBadRequest(() -> service.register(ownerRequest("http://example.com/logo.png", null)));
        assertBadRequest(() -> service.register(ownerRequest("javascript:alert(1)", null)));
        assertBadRequest(() -> service.register(ownerRequest(null, "data:image/png;base64,AAAA")));
        assertBadRequest(() -> service.register(ownerRequest("https://", null)));
        assertBadRequest(() -> service.register(ownerRequest("not a url", null)));
        assertBadRequest(() -> service.register(ownerRequest("https://x.com/" + "a".repeat(500), null)));
        verify(userRepository, never()).saveAndFlush(any());
    }

    // ------------------------------------------------------------------ phone rule

    private RegisterRequest customerRequest(String phone) {
        return new RegisterRequest("Customer", "c@example.com", phone, PASSWORD, UserRole.CUSTOMER,
                List.of(new RegisterRequest.AddressRequest("Home", "Street 1", "Building 2")), null, null);
    }

    private Customer existingCustomer() {
        Customer c = new Customer();
        c.setId("customer-1");
        c.setName("Customer");
        c.setPhone("01012345678");
        c.setRole(UserRole.CUSTOMER);
        c.setStatus(AccountStatus.ACTIVE);
        when(userRepository.findById("customer-1")).thenReturn(Optional.of(c));
        return c;
    }

    @Test
    void sevenDigitPhoneWorksForRegistrationAndProfileUpdate() {
        assertEquals(AccountStatus.ACTIVE, service.register(customerRequest("1234567")));

        Customer c = existingCustomer();
        service.updateProfile("customer-1", new UpdateProfileRequest("Customer", "765-4321"));
        assertEquals("7654321", c.getPhone());
        verify(userRepository).saveAndFlush(c);
    }

    @Test
    void sameInvalidPhonesAreRejectedEverywhere() {
        assertBadRequest(() -> service.register(customerRequest("123456")));
        assertBadRequest(() -> service.register(customerRequest("1234567890123456")));

        existingCustomer();
        assertBadRequest(() -> service.updateProfile("customer-1", new UpdateProfileRequest("Customer", "123456")));
        assertBadRequest(() -> service.updateProfile("customer-1", new UpdateProfileRequest("Customer", "12345abc")));
    }

    @Test
    void duplicatePhoneRaceOnProfileUpdateIs409() {
        Customer c = existingCustomer();
        when(userRepository.saveAndFlush(c)).thenThrow(new DataIntegrityViolationException("duplicate phone"));

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> service.updateProfile("customer-1", new UpdateProfileRequest("Customer", "01099999999")));
        assertEquals(HttpStatus.CONFLICT, e.getStatusCode());
    }

    // ------------------------------------------------------------------ login limiter + password change

    @Test
    void loginIsRefusedWith429AfterFiveFailures() {
        when(userRepository.findByEmail("c@example.com")).thenReturn(Optional.empty());
        for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES; i++) {
            ResponseStatusException e = assertThrows(ResponseStatusException.class,
                    () -> service.login(new LoginRequest("C@example.com", "wrong")));
            assertEquals(HttpStatus.UNAUTHORIZED, e.getStatusCode());
        }

        ResponseStatusException blocked = assertThrows(ResponseStatusException.class,
                () -> service.login(new LoginRequest("c@example.com", PASSWORD)));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, blocked.getStatusCode());
    }

    @Test
    void successfulLoginResetsTheFailureCount() {
        Customer c = new Customer();
        c.setId("customer-1");
        c.setPassword("hash");
        c.setRole(UserRole.CUSTOMER);
        c.setStatus(AccountStatus.ACTIVE);
        when(userRepository.findByEmail("c@example.com")).thenReturn(Optional.of(c));
        when(passwordEncoder.matches("wrong", "hash")).thenReturn(false);
        when(passwordEncoder.matches(PASSWORD, "hash")).thenReturn(true);

        for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES - 1; i++) {
            assertThrows(ResponseStatusException.class, () -> service.login(new LoginRequest("c@example.com", "wrong")));
        }
        assertNotNull(service.login(new LoginRequest("c@example.com", PASSWORD)).token());
        for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES - 1; i++) {
            assertThrows(ResponseStatusException.class, () -> service.login(new LoginRequest("c@example.com", "wrong")));
        }
        assertNotNull(service.login(new LoginRequest("c@example.com", PASSWORD)).token());
    }

    @Test
    void changingThePasswordRecordsWhen() {
        Customer c = existingCustomer();
        c.setPassword("old-hash");
        when(passwordEncoder.matches("Old!Password1", "old-hash")).thenReturn(true);
        when(passwordEncoder.encode(anyString())).thenReturn("new-hash");

        Instant before = Instant.now();
        service.changePassword("customer-1", new UpdatePasswordRequest("Old!Password1", "N3w!LongPassword"));

        assertEquals("new-hash", c.getPassword());
        assertNotNull(c.getPasswordChangedAt());
        assertFalse(c.getPasswordChangedAt().isBefore(before));
    }
}
