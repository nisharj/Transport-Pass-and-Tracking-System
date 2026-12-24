package com.loop.backend.user.dto;

import com.loop.backend.user.Gender;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @Size(min = 2, max = 120, message = "Full name must be between 2 and 120 characters.")
        String fullName,

        Gender gender,

        @Pattern(regexp = "^(en|ta)$", message = "Preferred language must be 'en' or 'ta'.")
        String preferredLanguage
) {
}
