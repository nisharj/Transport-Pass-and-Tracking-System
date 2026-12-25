package com.loop.backend.trip;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface TripSeatRepository extends JpaRepository<TripSeat, UUID> {

    @EntityGraph(attributePaths = "vehicleSeat")
    List<TripSeat> findByTripIdOrderBySeatCodeAsc(UUID tripId);

    long countByTripId(UUID tripId);

    long countByTripIdAndStatus(UUID tripId, TripSeatStatus status);
}
