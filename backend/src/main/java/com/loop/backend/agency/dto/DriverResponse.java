package com.loop.backend.agency.dto;

import com.loop.backend.driver.Driver;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record DriverResponse(
        UUID id,
        UUID agencyId,
        String fullName,
        String phone,
        String licenseNumber,
        LocalDate licenseExpiry,
        boolean active,
        Instant createdAt,
        Instant updatedAt
) {
    public static DriverResponse from(Driver driver) {
        return new DriverResponse(
                driver.getId(),
                driver.getAgency().getId(),
                driver.getFullName(),
                driver.getPhone(),
                driver.getLicenseNumber(),
                driver.getLicenseExpiry(),
                driver.isActive(),
                driver.getCreatedAt(),
                driver.getUpdatedAt()
        );
    }
}
