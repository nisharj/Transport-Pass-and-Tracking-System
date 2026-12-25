package com.loop.backend.agency;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ApprovalRequestRepository extends JpaRepository<ApprovalRequest, UUID> {

    long countByStatus(ApprovalStatus status);

    @EntityGraph(attributePaths = {"agency", "submittedBy", "reviewedBy"})
    Optional<ApprovalRequest> findWithDetailsById(UUID id);

    @EntityGraph(attributePaths = {"agency", "submittedBy", "reviewedBy"})
    List<ApprovalRequest> findAllByOrderBySubmittedAtDesc();

    @EntityGraph(attributePaths = {"agency", "submittedBy", "reviewedBy"})
    List<ApprovalRequest> findByStatusOrderBySubmittedAtDesc(ApprovalStatus status);

    @EntityGraph(attributePaths = {"agency", "submittedBy", "reviewedBy"})
    List<ApprovalRequest> findByAgencyIdOrderBySubmittedAtDesc(UUID agencyId);

    Optional<ApprovalRequest> findTopByEntityTypeAndEntityIdOrderBySubmittedAtDesc(
            ApprovalEntityType entityType,
            UUID entityId
    );
}
