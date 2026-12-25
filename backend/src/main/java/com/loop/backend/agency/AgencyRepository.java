package com.loop.backend.agency;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AgencyRepository extends JpaRepository<Agency, UUID> {
    boolean existsByRegistrationNumberIgnoreCase(String registrationNumber);

    long countByApprovalStatus(ApprovalStatus approvalStatus);

    List<Agency> findAllByOrderByCreatedAtDesc();
}
