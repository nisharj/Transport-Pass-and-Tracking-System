package com.loop.backend.auth.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record OtpRequestDto(
        @Schema(example = "9876543210")
        @NotBlank(message = "Phone number is required.")
        @Size(min = 8, max = 24)
        String phone
) {
}
