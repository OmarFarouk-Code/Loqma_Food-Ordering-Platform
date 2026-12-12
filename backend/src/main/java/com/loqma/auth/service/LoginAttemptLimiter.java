package com.loqma.auth.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory brute-force guard for login: after {@link #MAX_FAILURES} failed attempts for one email
 * inside {@link #WINDOW}, further logins for that email are refused until the window has passed.
 * State is per application instance and is lost on restart.
 */
@Component
public class LoginAttemptLimiter {

    public static final int MAX_FAILURES = 5;
    public static final Duration WINDOW = Duration.ofMinutes(15);

    private final Clock clock;
    private final ConcurrentHashMap<String, Attempts> attempts = new ConcurrentHashMap<>();

    @Autowired
    public LoginAttemptLimiter() {
        this(Clock.systemUTC());
    }

    public LoginAttemptLimiter(Clock clock) {
        this.clock = clock;
    }

    /** True while this email has used up its failed attempts in the current window. */
    public boolean isBlocked(String email) {
        String key = key(email);
        Attempts a = attempts.get(key);
        if (a == null) return false;
        if (expired(a)) {
            attempts.remove(key, a);
            return false;
        }
        return a.failures >= MAX_FAILURES;
    }

    public void recordFailure(String email) {
        Instant now = clock.instant();
        attempts.compute(key(email), (k, a) ->
                a == null || expired(a) ? new Attempts(now, 1) : new Attempts(a.windowStart, a.failures + 1));
    }

    public void recordSuccess(String email) {
        attempts.remove(key(email));
    }

    private boolean expired(Attempts a) {
        return !clock.instant().isBefore(a.windowStart.plus(WINDOW));
    }

    private static String key(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private record Attempts(Instant windowStart, int failures) {}
}
