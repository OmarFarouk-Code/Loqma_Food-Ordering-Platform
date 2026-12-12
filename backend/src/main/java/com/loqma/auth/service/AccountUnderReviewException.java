package com.loqma.auth.service;

import com.loqma.common.enums.AccountStatus;

/**
 * Login refused because a driver / owner account is still pending or was rejected.
 * Carries a review token so the frontend can open the review page (pending.html).
 */
public class AccountUnderReviewException extends RuntimeException {

    private final AccountStatus status;
    private final String reviewToken;

    public AccountUnderReviewException(String message, AccountStatus status, String reviewToken) {
        super(message);
        this.status = status;
        this.reviewToken = reviewToken;
    }

    public AccountStatus getStatus() {
        return status;
    }

    public String getReviewToken() {
        return reviewToken;
    }
}
