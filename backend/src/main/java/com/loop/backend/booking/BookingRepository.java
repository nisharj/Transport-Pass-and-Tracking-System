package com.loop.backend.booking;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface BookingRepository extends JpaRepository<Booking, UUID> {

    @EntityGraph(attributePaths = {"user", "trip", "trip.route", "trip.agency"})
    List<Booking> findByTripAgencyIdOrderByCreatedAtDesc(UUID agencyId);

    @EntityGraph(attributePaths = {"user", "trip", "trip.route", "trip.agency"})
    List<Booking> findTop100ByOrderByCreatedAtDesc();

    long countByTripAgencyId(UUID agencyId);

    long countByTripAgencyIdAndStatus(UUID agencyId, BookingStatus status);
}
