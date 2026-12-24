package com.loop.backend.agency;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface ApprovalRequestRepository extends JpaRepository<ApprovalRequest, UUID> {
    long countByStatus(ApprovalStatus status);
}
