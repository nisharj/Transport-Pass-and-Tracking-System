package com.loop.backend.agency;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface AgencyMemberRepository extends JpaRepository<AgencyMember, UUID> {

    @EntityGraph(attributePaths = "agency")
    Optional<AgencyMember> findFirstByUserIdAndActiveTrueOrderByCreatedAtAsc(UUID userId);

    @EntityGraph(attributePaths = "agency")
    Optional<AgencyMember> findByAgencyIdAndUserIdAndActiveTrue(UUID agencyId, UUID userId);

    boolean existsByAgencyIdAndUserIdAndActiveTrue(UUID agencyId, UUID userId);
}
