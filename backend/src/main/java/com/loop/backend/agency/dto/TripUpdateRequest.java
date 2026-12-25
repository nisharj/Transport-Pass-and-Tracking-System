package com.loop.backend.agency.dto;

import java.time.Instant;
import java.util.UUID;

public record TripUpdateRequest(
        UUID driverId,
        Instant revisedDepartureAt,
        String delayReason,
        String status
) {
}
