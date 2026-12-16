package com.loqma.auth;

import com.loqma.auth.dto.ReviewStatusResponse;
import com.loqma.auth.repository.UserRepository;
import com.loqma.auth.service.JwtService;
import com.loqma.auth.service.ReviewService;
import com.loqma.common.enums.AccountStatus;
import com.loqma.common.enums.UserRole;
import com.loqma.driver.entity.Driver;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReviewFlowTest {

    private static final String SECRET = "test-secret-that-is-long-enough-for-hs256-signing";

    @Mock private UserRepository userRepository;

    private JwtService jwtService;
    private ReviewService reviewService;
    private Driver driver;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService(SECRET, 60_000);
        reviewService = new ReviewService(jwtService, userRepository);
        driver = new Driver();
        driver.setId("driver-1");
        driver.setRole(UserRole.DRIVER);
        driver.setStatus(AccountStatus.PENDING_APPROVAL);
        driver.setReapplicationAttempts(0);
        lenient().when(userRepository.findById("driver-1")).thenReturn(Optional.of(driver));
        lenient().when(userRepository.save(driver)).thenReturn(driver);
    }

    private String reviewHeader() {
        return "Bearer " + jwtService.generateReviewToken(driver);
    }

    @Test
    void reviewTokenIsNeverALoginToken() {
        assertFalse(JwtService.isLoginToken(jwtService.parseToken(jwtService.generateReviewToken(driver))));
        assertTrue(JwtService.isLoginToken(jwtService.parseToken(jwtService.generateToken(driver))));
    }

    @Test
    void loginTokenCannotOpenTheReviewPage() {
        String loginHeader = "Bearer " + jwtService.generateToken(driver);
        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> reviewService.status(loginHeader));
        assertEquals(HttpStatus.UNAUTHORIZED, e.getStatusCode());
    }

    @Test
    void pendingApplicationIsTheFirstAttempt() {
        ReviewStatusResponse s = reviewService.status(reviewHeader());
        assertEquals("PENDING_APPROVAL", s.status());
        assertEquals(1, s.attemptsUsed());
        assertFalse(s.canRetry());
    }

    @Test
    void rejectedApplicationCanBeSentAgain() {
        driver.setStatus(AccountStatus.REJECTED);
        driver.setReapplicationAttempts(1);
        driver.setRejectionReason("Blurry licence photo");

        ReviewStatusResponse before = reviewService.status(reviewHeader());
        assertTrue(before.canRetry());
        assertEquals("Blurry licence photo", before.rejectionReason());

        ReviewStatusResponse after = reviewService.retry(reviewHeader());
        assertEquals("PENDING_APPROVAL", after.status());
        assertEquals(AccountStatus.PENDING_APPROVAL, driver.getStatus());
    }

    @Test
    void accountIsBlockedAfterMaxRejections() {
        driver.setStatus(AccountStatus.REJECTED);
        driver.setReapplicationAttempts(ReviewService.MAX_ATTEMPTS);

        ReviewStatusResponse s = reviewService.status(reviewHeader());
        assertEquals("BLOCKED", s.status());
        assertFalse(s.canRetry());
        assertThrows(ResponseStatusException.class, () -> reviewService.retry(reviewHeader()));
        assertEquals(AccountStatus.REJECTED, driver.getStatus());
    }

    @Test
    void missingTokenIs401() {
        ResponseStatusException e = assertThrows(ResponseStatusException.class, () -> reviewService.status(null));
        assertEquals(HttpStatus.UNAUTHORIZED, e.getStatusCode());
    }
}
