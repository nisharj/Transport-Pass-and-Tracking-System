package com.loop.backend.trip;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TripRepository extends JpaRepository<Trip, UUID> {

    @EntityGraph(attributePaths = {"agency", "route", "vehicle", "driver"})
    List<Trip> findByAgencyIdOrderByScheduledDepartureAtDesc(UUID agencyId);

    @EntityGraph(attributePaths = {"agency", "route", "vehicle", "driver"})
    List<Trip> findAllByOrderByScheduledDepartureAtDesc();

    @EntityGraph(attributePaths = {"agency", "route", "vehicle", "driver"})
    Optional<Trip> findWithDetailsById(UUID id);

    @Query("""
            SELECT t FROM Trip t
            JOIN FETCH t.agency a
            JOIN FETCH t.route r
            JOIN FETCH t.vehicle v
            LEFT JOIN FETCH t.driver d
            WHERE a.approvalStatus = com.loop.backend.agency.ApprovalStatus.APPROVED
              AND v.approvalStatus = com.loop.backend.agency.ApprovalStatus.APPROVED
              AND v.active = TRUE
              AND r.approvalStatus = com.loop.backend.agency.ApprovalStatus.APPROVED
              AND t.status IN :activeStatuses
              AND LOWER(r.originCity) = LOWER(:originCity)
              AND LOWER(r.destinationCity) = LOWER(:destinationCity)
              AND t.scheduledDepartureAt >= :startInclusive
              AND t.scheduledDepartureAt < :endExclusive
            ORDER BY t.scheduledDepartureAt ASC
            """)
    List<Trip> searchApprovedTrips(
            @Param("originCity") String originCity,
            @Param("destinationCity") String destinationCity,
            @Param("startInclusive") Instant startInclusive,
            @Param("endExclusive") Instant endExclusive,
            @Param("activeStatuses") Collection<TripStatus> activeStatuses
    );

    @Query("""
            SELECT t FROM Trip t
            JOIN FETCH t.agency a
            JOIN FETCH t.route r
            JOIN FETCH t.vehicle v
            WHERE t.id = :tripId
              AND a.approvalStatus = com.loop.backend.agency.ApprovalStatus.APPROVED
              AND v.approvalStatus = com.loop.backend.agency.ApprovalStatus.APPROVED
              AND v.active = TRUE
              AND r.approvalStatus = com.loop.backend.agency.ApprovalStatus.APPROVED
              AND t.status IN :activeStatuses
            """)
    Optional<Trip> findPublicApprovedTrip(
            @Param("tripId") UUID tripId,
            @Param("activeStatuses") Collection<TripStatus> activeStatuses
    );

    long countByAgencyId(UUID agencyId);

    long countByAgencyIdAndStatusIn(UUID agencyId, Collection<TripStatus> statuses);

    boolean existsByVehicleId(UUID vehicleId);

    boolean existsByRouteId(UUID routeId);
}
