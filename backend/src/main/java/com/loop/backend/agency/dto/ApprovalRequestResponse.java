package com.loop.backend.agency.dto;

import com.loop.backend.agency.ApprovalRequest;

import java.time.Instant;
import java.util.UUID;

public record ApprovalRequestResponse(
        UUID id,
        UUID agencyId,
        String agencyName,
        String entityType,
        UUID entityId,
        String entityLabel,
        String entityStatus,
        String status,
        String submittedByName,
        String reviewedByName,
        String reviewNotes,
        Instant submittedAt,
        Instant reviewedAt
) {
    public static ApprovalRequestResponse from(
            ApprovalRequest req,
            String entityLabel,
            String entityStatus
    ) {
        return new ApprovalRequestResponse(
                req.getId(),
                req.getAgency().getId(),
                req.getAgency().getName(),
                req.getEntityType().name(),
                req.getEntityId(),
                entityLabel,
                entityStatus,
                req.getStatus().name(),
                req.getSubmittedBy() != null ? req.getSubmittedBy().getFullName() : "Unknown",
                req.getReviewedBy() != null ? req.getReviewedBy().getFullName() : null,
                req.getReviewNotes(),
                req.getSubmittedAt(),
                req.getReviewedAt()
        );
    }
}
