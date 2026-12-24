package com.loop.backend.auth.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record AuthResponse(
        String accessToken,
        String tokenType,
        long expiresInSeconds,
        String refreshToken,
        AuthUserSummary user
) {
    public record AuthUserSummary(
            UUID id,
            String fullName,
            String email,
            String phone,
            String preferredLanguage,
            String gender,
            boolean phoneVerified,
            boolean emailVerified,
            List<String> roles,
            Instant createdAt
    ) {
    }
}
