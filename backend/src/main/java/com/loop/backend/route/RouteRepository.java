package com.loop.backend.route;

import com.loop.backend.agency.ApprovalStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RouteRepository extends JpaRepository<Route, UUID> {

    @EntityGraph(attributePaths = "agency")
    List<Route> findByAgencyIdOrderByCreatedAtDesc(UUID agencyId);

    @EntityGraph(attributePaths = "agency")
    List<Route> findAllByOrderByCreatedAtDesc();

    Optional<Route> findByIdAndAgencyId(UUID id, UUID agencyId);

    boolean existsByAgencyIdAndRouteCodeIgnoreCase(UUID agencyId, String routeCode);

    boolean existsByAgencyIdAndRouteCodeIgnoreCaseAndIdNot(UUID agencyId, String routeCode, UUID id);

    long countByAgencyId(UUID agencyId);

    long countByAgencyIdAndApprovalStatus(UUID agencyId, ApprovalStatus approvalStatus);

    long countByApprovalStatus(ApprovalStatus approvalStatus);
}
