package com.loop.backend.auth.dto;

public record LogoutRequestDto(
        String refreshToken
) {
}
