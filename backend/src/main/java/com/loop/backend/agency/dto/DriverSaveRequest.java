package com.loop.backend.agency.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record DriverSaveRequest(
        @NotBlank(message = "Driver full name is required.")
        @Size(max = 120)
        String fullName,

        @NotBlank(message = "Driver phone is required.")
        @Size(max = 24)
        String phone,

        @NotBlank(message = "License number is required.")
        @Size(max = 64)
        String licenseNumber,

        LocalDate licenseExpiry,
        Boolean active
) {
}
