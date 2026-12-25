package com.loop.backend.vehicle;

import com.loop.backend.agency.ApprovalStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface VehicleRepository extends JpaRepository<Vehicle, UUID> {

    @EntityGraph(attributePaths = "agency")
    List<Vehicle> findByAgencyIdOrderByCreatedAtDesc(UUID agencyId);

    @EntityGraph(attributePaths = "agency")
    List<Vehicle> findAllByOrderByCreatedAtDesc();

    Optional<Vehicle> findByIdAndAgencyId(UUID id, UUID agencyId);

    boolean existsByRegistrationNoIgnoreCase(String registrationNo);

    boolean existsByRegistrationNoIgnoreCaseAndIdNot(String registrationNo, UUID id);

    long countByAgencyId(UUID agencyId);

    long countByAgencyIdAndApprovalStatus(UUID agencyId, ApprovalStatus approvalStatus);

    long countByApprovalStatus(ApprovalStatus approvalStatus);
}
