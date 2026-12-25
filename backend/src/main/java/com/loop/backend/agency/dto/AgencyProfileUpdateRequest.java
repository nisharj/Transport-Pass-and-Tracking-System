package com.loop.backend.agency.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AgencyProfileUpdateRequest(
        @NotBlank(message = "Agency name is required.")
        @Size(max = 160)
        String name,

        @NotBlank(message = "Contact phone is required.")
        @Size(max = 24)
        String contactPhone,

        @NotBlank(message = "Contact email is required.")
        @Email(message = "Enter a valid contact email.")
        @Size(max = 180)
        String contactEmail,

        @NotBlank(message = "City is required.")
        @Size(max = 100)
        String city,

        Boolean femaleAdjacentPolicyEnabled,
        Boolean resubmit
) {
}
