package com.loop.backend.agency.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record AgencyRegisterRequest(
        @Schema(example = "Karthik Raja")
        @NotBlank(message = "Owner full name is required.")
        @Size(min = 2, max = 120)
        String ownerFullName,

        @Schema(example = "ops@nilgiriexpress.in")
        @NotBlank(message = "Owner email is required.")
        @Email(message = "Enter a valid owner email.")
        @Size(max = 180)
        String ownerEmail,

        @Schema(example = "9876543211")
        @NotBlank(message = "Owner phone number is required.")
        @Size(min = 8, max = 24)
        String ownerPhone,

        @Schema(example = "AgencyPass@2026")
        @NotBlank(message = "Password is required.")
        @Size(min = 8, max = 72)
        String password,

        @Schema(example = "Nilgiri Travels")
        @NotBlank(message = "Agency name is required.")
        @Size(min = 2, max = 160)
        String agencyName,

        @Schema(example = "TN-38-AG-2026-001")
        @NotBlank(message = "Agency registration number is required.")
        @Size(min = 3, max = 80)
        String registrationNumber,

        @Schema(example = "9876543211")
        @Size(max = 24)
        String contactPhone,

        @Schema(example = "dispatch@nilgiriexpress.in")
        @Email(message = "Enter a valid contact email.")
        @Size(max = 180)
        String contactEmail,

        @Schema(example = "Coimbatore")
        @Size(max = 100)
        String city,

        @Schema(example = "en", allowableValues = {"en", "ta"})
        @Pattern(regexp = "^(en|ta)$", message = "Preferred language must be 'en' or 'ta'.")
        String preferredLanguage,

        Boolean femaleAdjacentPolicyEnabled
) {
}
