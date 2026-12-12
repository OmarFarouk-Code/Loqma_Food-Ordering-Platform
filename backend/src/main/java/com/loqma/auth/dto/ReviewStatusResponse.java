package com.loqma.auth.dto;

/**
 * What the review page (pending.html) shows. status is the account status, or "BLOCKED"
 * once the application was rejected maxAttempts times.
 */
public record ReviewStatusResponse(String status,
                                   int attemptsUsed,
                                   int maxAttempts,
                                   String rejectionReason,
                                   boolean canRetry) {
}
