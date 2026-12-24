package com.loop.backend.auth.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record OtpRequestResponse(
        String maskedPhone,
        Instant expiresAt,
        long resendCooldownSeconds,
        String deliveryMode,
        String devOtpHint
) {
}
