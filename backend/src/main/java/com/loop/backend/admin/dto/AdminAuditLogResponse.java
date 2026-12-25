package com.loop.backend.admin.dto;

import com.loop.backend.agency.AdminAuditLog;

import java.time.Instant;
import java.util.UUID;

public record AdminAuditLogResponse(
        UUID id,
        UUID actorUserId,
        String actorName,
        UUID agencyId,
        String agencyName,
        String entityType,
        UUID entityId,
        String action,
        String previousStatus,
        String newStatus,
        String notes,
        Instant createdAt
) {
    public static AdminAuditLogResponse from(AdminAuditLog log) {
        return new AdminAuditLogResponse(
                log.getId(),
                log.getActorUser().getId(),
                log.getActorUser().getFullName(),
                log.getAgency() != null ? log.getAgency().getId() : null,
                log.getAgency() != null ? log.getAgency().getName() : null,
                log.getEntityType().name(),
                log.getEntityId(),
                log.getAction(),
                log.getPreviousStatus(),
                log.getNewStatus(),
                log.getNotes(),
                log.getCreatedAt()
        );
    }
}
