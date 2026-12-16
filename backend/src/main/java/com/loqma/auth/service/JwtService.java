package com.loqma.auth.service;

import com.loqma.auth.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Service
public class JwtService {

    static final String SCOPE_CLAIM = "scope";
    static final String REVIEW_SCOPE = "review";
    private static final long REVIEW_TOKEN_MS = 30L * 60 * 1000; // 30 minutes

    private final SecretKey key;
    private final long expirationMs;

    public JwtService(@Value("${app.jwt.secret}") String secret,
                      @Value("${app.jwt.expiration-ms}") long expirationMs) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMs = expirationMs;
    }

    public String generateToken(User user) {
        Date now = new Date();
        return Jwts.builder()
                .subject(String.valueOf(user.getId()))
                .claim("role", user.getRole().name())
                .issuedAt(now)
                .expiration(new Date(now.getTime() + expirationMs))
                .signWith(key)
                .compact();
    }

    /**
     * Short-lived token for a pending / rejected driver or owner. It only opens the
     * /api/auth/review endpoints: JwtAuthFilter ignores any token that has a scope.
     */
    public String generateReviewToken(User user) {
        Date now = new Date();
        return Jwts.builder()
                .subject(String.valueOf(user.getId()))
                .claim(SCOPE_CLAIM, REVIEW_SCOPE)
                .issuedAt(now)
                .expiration(new Date(now.getTime() + REVIEW_TOKEN_MS))
                .signWith(key)
                .compact();
    }

    public Claims parseToken(String token) {
        return Jwts.parser().verifyWith(key).build()
                .parseSignedClaims(token).getPayload();
    }

    /** True for normal login tokens, false for scoped ones such as review tokens. */
    public static boolean isLoginToken(Claims claims) {
        return claims.get(SCOPE_CLAIM) == null;
    }

    public static boolean isReviewToken(Claims claims) {
        return REVIEW_SCOPE.equals(claims.get(SCOPE_CLAIM));
    }
}
