package com.loqma.auth.dto;

public record UpdatePasswordRequest(String currentPassword, String newPassword) {}