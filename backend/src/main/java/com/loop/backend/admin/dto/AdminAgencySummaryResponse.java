package com.loop.backend.admin.dto;

import com.loop.backend.agency.Agency;

import java.time.Instant;
import java.util.UUID;

public record AdminAgencySummaryResponse(
        UUID id,
        String name,
        String registrationNumber,
        String contactPhone,
        String contactEmail,
        String city,
        String approvalStatus,
        boolean femaleAdjacentPolicyEnabled,
        String reviewNotes,
        Instant createdAt,
        Instant updatedAt
) {
    public static AdminAgencySummaryResponse from(Agency agency) {
        return new AdminAgencySummaryResponse(
                agency.getId(),
                agency.getName(),
                agency.getRegistrationNumber(),
                agency.getContactPhone(),
                agency.getContactEmail(),
                agency.getCity(),
                agency.getApprovalStatus().name(),
                agency.isFemaleAdjacentPolicyEnabled(),
                agency.getReviewNotes(),
                agency.getCreatedAt(),
                agency.getUpdatedAt()
        );
    }
}
