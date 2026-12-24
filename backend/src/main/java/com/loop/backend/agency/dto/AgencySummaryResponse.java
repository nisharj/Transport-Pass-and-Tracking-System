package com.loop.backend.agency.dto;

import com.loop.backend.agency.Agency;
import com.loop.backend.agency.AgencyMember;

import java.time.Instant;
import java.util.UUID;

public record AgencySummaryResponse(
        UUID agencyId,
        String name,
        String registrationNumber,
        String contactPhone,
        String contactEmail,
        String city,
        String approvalStatus,
        boolean femaleAdjacentPolicyEnabled,
        String memberRole,
        String reviewNotes,
        Instant createdAt
) {
    public static AgencySummaryResponse from(AgencyMember member) {
        Agency agency = member.getAgency();
        return new AgencySummaryResponse(
                agency.getId(),
                agency.getName(),
                agency.getRegistrationNumber(),
                agency.getContactPhone(),
                agency.getContactEmail(),
                agency.getCity(),
                agency.getApprovalStatus().name(),
                agency.isFemaleAdjacentPolicyEnabled(),
                member.getMemberRole().name(),
                agency.getReviewNotes(),
                agency.getCreatedAt()
        );
    }
}
