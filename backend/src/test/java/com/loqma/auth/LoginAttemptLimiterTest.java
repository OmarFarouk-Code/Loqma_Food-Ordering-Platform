package com.loqma.auth;

import com.loqma.auth.service.LoginAttemptLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LoginAttemptLimiterTest {

    /** Clock the test can move forward. */
    static final class MutableClock extends Clock {
        private Instant now;

        MutableClock(Instant start) { this.now = start; }

        void advance(Duration d) { now = now.plus(d); }

        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    }

    private static final String EMAIL = "driver@example.com";

    private MutableClock clock;
    private LoginAttemptLimiter limiter;

    @BeforeEach
    void setUp() {
        clock = new MutableClock(Instant.parse("2026-01-01T10:00:00Z"));
        limiter = new LoginAttemptLimiter(clock);
    }

    private void failTimes(int times) {
        for (int i = 0; i < times; i++) limiter.recordFailure(EMAIL);
    }

    @Test
    void blocksAfterFiveFailures() {
        failTimes(4);
        assertFalse(limiter.isBlocked(EMAIL));
        failTimes(1);
        assertTrue(limiter.isBlocked(EMAIL));
    }

    @Test
    void unblocksOnceTheWindowHasPassed() {
        failTimes(5);
        clock.advance(LoginAttemptLimiter.WINDOW.minusSeconds(1));
        assertTrue(limiter.isBlocked(EMAIL));
        clock.advance(Duration.ofSeconds(1));
        assertFalse(limiter.isBlocked(EMAIL));
        // a fresh window starts counting from zero
        failTimes(4);
        assertFalse(limiter.isBlocked(EMAIL));
    }

    @Test
    void successResetsTheCounter() {
        failTimes(4);
        limiter.recordSuccess(EMAIL);
        failTimes(4);
        assertFalse(limiter.isBlocked(EMAIL));
    }

    @Test
    void emailIsNormalised() {
        for (int i = 0; i < 5; i++) limiter.recordFailure("  Driver@Example.COM ");
        assertTrue(limiter.isBlocked(EMAIL));
        assertFalse(limiter.isBlocked("other@example.com"));
    }
}
