package com.loop.backend.agency;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AdminAuditLogRepository extends JpaRepository<AdminAuditLog, UUID> {

    @EntityGraph(attributePaths = {"actorUser", "agency"})
    List<AdminAuditLog> findTop100ByOrderByCreatedAtDesc();

    @EntityGraph(attributePaths = {"actorUser", "agency"})
    List<AdminAuditLog> findByEntityTypeAndEntityIdOrderByCreatedAtDesc(ApprovalEntityType entityType, UUID entityId);
}
