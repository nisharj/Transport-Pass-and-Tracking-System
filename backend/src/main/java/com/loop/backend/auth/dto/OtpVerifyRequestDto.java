package com.loop.backend.auth.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record OtpVerifyRequestDto(
        @Schema(example = "9876543210")
        @NotBlank(message = "Phone number is required.")
        String phone,

        @Schema(example = "482910")
        @NotBlank(message = "OTP code is required.")
        @Pattern(regexp = "^[0-9]{6}$", message = "OTP must be a 6-digit numeric code.")
        String otp,

        @Schema(description = "Optional display name for new passenger registrations", example = "Priya")
        @Size(max = 120)
        String fullName,

        @Schema(example = "en", allowableValues = {"en", "ta"})
        @Pattern(regexp = "^(en|ta)$", message = "Preferred language must be 'en' or 'ta'.")
        String preferredLanguage
) {
}
