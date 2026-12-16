package com.loqma.auth.service;

import com.loqma.auth.dto.ReviewStatusResponse;
import com.loqma.auth.entity.User;
import com.loqma.auth.repository.UserRepository;
import com.loqma.common.enums.AccountStatus;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Application status and "try again" for pending / rejected drivers and restaurant owners. */
@Service
public class ReviewService {

    /** After this many rejections the account is blocked and can't re-apply. */
    public static final int MAX_ATTEMPTS = 3;

    private final JwtService jwtService;
    private final UserRepository userRepository;

    public ReviewService(JwtService jwtService, UserRepository userRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public ReviewStatusResponse status(String authorizationHeader) {
        return toResponse(userFromReviewToken(authorizationHeader));
    }

    /** Sends a rejected application back to the admin queue, if attempts are left. */
    @Transactional
    public ReviewStatusResponse retry(String authorizationHeader) {
        User user = userFromReviewToken(authorizationHeader);
        if (user.getStatus() != AccountStatus.REJECTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only a rejected application can be sent again");
        }
        if (rejections(user) >= MAX_ATTEMPTS) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No attempts left, this account is blocked");
        }
        user.setStatus(AccountStatus.PENDING_APPROVAL);
        return toResponse(userRepository.save(user));
    }

    private User userFromReviewToken(String authorizationHeader) {
        if (authorizationHeader == null || !authorizationHeader.startsWith("Bearer ")) {
            throw unauthorized();
        }
        Claims claims;
        try {
            claims = jwtService.parseToken(authorizationHeader.substring(7));
        } catch (JwtException | IllegalArgumentException e) {
            throw unauthorized();
        }
        if (!JwtService.isReviewToken(claims)) {
            throw unauthorized();
        }
        return userRepository.findById(claims.getSubject()).orElseThrow(this::unauthorized);
    }

    static ReviewStatusResponse toResponse(User user) {
        int rejections = rejections(user);
        AccountStatus status = user.getStatus();
        boolean blocked = status == AccountStatus.REJECTED && rejections >= MAX_ATTEMPTS;
        // Rejections count finished attempts; a pending application is one more in progress
        int attemptsUsed = status == AccountStatus.PENDING_APPROVAL ? rejections + 1 : rejections;
        return new ReviewStatusResponse(
                blocked ? "BLOCKED" : status.name(),
                Math.min(attemptsUsed, MAX_ATTEMPTS),
                MAX_ATTEMPTS,
                status == AccountStatus.REJECTED ? user.getRejectionReason() : null,
                status == AccountStatus.REJECTED && !blocked);
    }

    private static int rejections(User user) {
        return user.getReapplicationAttempts() == null ? 0 : user.getReapplicationAttempts();
    }

    private ResponseStatusException unauthorized() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Your review session expired. Log in again");
    }
}
