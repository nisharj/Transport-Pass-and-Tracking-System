package com.loop.backend.agency.dto;

import com.loop.backend.trip.Trip;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record AgencyTripResponse(
        UUID id,
        UUID agencyId,
        String agencyName,
        UUID routeId,
        String routeCode,
        String originCity,
        String destinationCity,
        UUID vehicleId,
        String vehicleRegNo,
        String busType,
        UUID driverId,
        String driverName,
        Instant scheduledDepartureAt,
        Instant revisedDepartureAt,
        String delayReason,
        String status,
        BigDecimal baseFare,
        long totalSeats,
        long availableSeats,
        long bookedSeats,
        Instant createdAt
) {
    public static AgencyTripResponse from(Trip trip, long totalSeats, long availableSeats, long bookedSeats) {
        return new AgencyTripResponse(
                trip.getId(),
                trip.getAgency().getId(),
                trip.getAgency().getName(),
                trip.getRoute().getId(),
                trip.getRoute().getRouteCode(),
                trip.getRoute().getOriginCity(),
                trip.getRoute().getDestinationCity(),
                trip.getVehicle().getId(),
                trip.getVehicle().getRegistrationNo(),
                trip.getVehicle().getBusType(),
                trip.getDriver() != null ? trip.getDriver().getId() : null,
                trip.getDriver() != null ? trip.getDriver().getFullName() : null,
                trip.getScheduledDepartureAt(),
                trip.getRevisedDepartureAt(),
                trip.getDelayReason(),
                trip.getStatus().name(),
                trip.getBaseFare(),
                totalSeats,
                availableSeats,
                bookedSeats,
                trip.getCreatedAt()
        );
    }
}
