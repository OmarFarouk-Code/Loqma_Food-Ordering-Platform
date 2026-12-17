package com.loqma.auth.controller;

import com.loqma.auth.dto.LoginRequest;
import com.loqma.auth.dto.LoginResponse;
import com.loqma.auth.dto.RegisterRequest;
import com.loqma.auth.dto.UpdatePasswordRequest;
import com.loqma.auth.dto.UpdateProfileRequest;
import com.loqma.auth.dto.ReviewStatusResponse;
import com.loqma.auth.service.AccountUnderReviewException;
import com.loqma.auth.service.AuthService;
import com.loqma.auth.service.ReviewService;
import com.loqma.common.enums.AccountStatus;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final ReviewService reviewService;

    public AuthController(AuthService authService, ReviewService reviewService) {
        this.authService = authService;
        this.reviewService = reviewService;
    }

    @PostMapping(value = "/register", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Map<String, String>> register(@RequestBody RegisterRequest request) {
        return buildRegisterResponse(authService.register(request));
    }

    @PostMapping(value = "/register", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, String>> registerMultipart(
            @RequestPart("data") RegisterRequest request,
            @RequestPart(value = "logo", required = false) MultipartFile logo,
            @RequestPart(value = "coverImage", required = false) MultipartFile coverImage) {
        return buildRegisterResponse(authService.register(request, logo, coverImage));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, String>> me(Authentication auth) {
        return ResponseEntity.ok(authService.me(String.valueOf(auth.getPrincipal())));
    }
    @PutMapping("/me")
    public ResponseEntity<java.util.Map<String, String>> updateMe(Authentication auth,
                                                                  @RequestBody UpdateProfileRequest request) {
        String userId = String.valueOf(auth.getPrincipal());
        authService.updateProfile(userId, request);
        return ResponseEntity.ok(authService.me(userId));
    }
    @PutMapping("/password")
    public ResponseEntity<Void> changePassword(Authentication auth, @RequestBody UpdatePasswordRequest request) {
        authService.changePassword(String.valueOf(auth.getPrincipal()), request);
        return ResponseEntity.noContent().build();
    }

    // Used by pages/auth/pending.html with the review token from a refused login
    @GetMapping("/review/status")
    public ReviewStatusResponse reviewStatus(@RequestHeader(value = "Authorization", required = false) String authorization) {
        return reviewService.status(authorization);
    }

    @PostMapping("/review/retry")
    public ReviewStatusResponse reviewRetry(@RequestHeader(value = "Authorization", required = false) String authorization) {
        return reviewService.retry(authorization);
    }

    /** 403 for a pending / rejected login, with what login.js needs to open the review page. */
    @ExceptionHandler(AccountUnderReviewException.class)
    public ResponseEntity<Map<String, String>> underReview(AccountUnderReviewException e) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                "message", e.getMessage(),
                "status", e.getStatus().name(),
                "reviewToken", e.getReviewToken()));
    }

    private ResponseEntity<Map<String, String>> buildRegisterResponse(AccountStatus status) {
        String message = status == AccountStatus.ACTIVE
                ? "Registered successfully"
                : "Registered successfully. Your account is pending admin approval";
        HttpStatus httpStatus = status == AccountStatus.ACTIVE
                ? HttpStatus.CREATED
                : HttpStatus.ACCEPTED;
        return ResponseEntity.status(httpStatus)
                .body(Map.of("message", message, "status", status.name()));
    }
}
