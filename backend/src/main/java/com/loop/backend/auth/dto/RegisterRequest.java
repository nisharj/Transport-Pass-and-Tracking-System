package com.loop.backend.auth.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @Schema(example = "Aarav Kumar")
        @NotBlank(message = "Full name is required.")
        @Size(min = 2, max = 120, message = "Full name must be between 2 and 120 characters.")
        String fullName,

        @Schema(example = "aarav@example.com")
        @Email(message = "Enter a valid email address.")
        @Size(max = 180)
        String email,

        @Schema(example = "9876543210")
        @Size(max = 24)
        String phone,

        @Schema(example = "LoopPass@2026")
        @NotBlank(message = "Password is required.")
        @Size(min = 8, max = 72, message = "Password must be between 8 and 72 characters.")
        String password,

        @Schema(example = "en", allowableValues = {"en", "ta"})
        @Pattern(regexp = "^(en|ta)$", message = "Preferred language must be 'en' or 'ta'.")
        String preferredLanguage
) {
}
