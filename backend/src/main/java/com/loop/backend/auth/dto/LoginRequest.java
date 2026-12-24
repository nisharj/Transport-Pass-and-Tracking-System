package com.loop.backend.auth.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @Schema(description = "Registered email or phone number", example = "aarav@example.com")
        @NotBlank(message = "Email or phone is required.")
        String identifier,

        @Schema(example = "LoopPass@2026")
        @NotBlank(message = "Password is required.")
        String password
) {
}
