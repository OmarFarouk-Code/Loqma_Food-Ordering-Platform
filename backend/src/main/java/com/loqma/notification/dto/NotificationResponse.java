package com.loqma.notification.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.LocalDateTime;

public record NotificationResponse(String id, String title, String text, String icon,
                                   String restaurantName, String orderId, LocalDateTime timestamp,
                                   @JsonProperty("isRead") boolean isRead) {}