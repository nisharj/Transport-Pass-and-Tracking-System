package com.loop.backend.agency.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record TripCreateRequest(
        @NotNull(message = "Route is required.")
        UUID routeId,

        @NotNull(message = "Vehicle is required.")
        UUID vehicleId,

        @NotNull(message = "Driver is required.")
        UUID driverId,

        @NotNull(message = "Scheduled departure time is required.")
        Instant scheduledDepartureAt,

        @DecimalMin(value = "1.0", message = "Base fare must be positive.")
        BigDecimal baseFare
) {
}
