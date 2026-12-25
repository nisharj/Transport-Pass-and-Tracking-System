package com.loop.backend.agency.dto;

import java.math.BigDecimal;

public record AgencyStatsResponse(
        String agencyStatus,
        long totalVehicles,
        long approvedVehicles,
        long totalDrivers,
        long activeDrivers,
        long totalRoutes,
        long approvedRoutes,
        long totalTrips,
        long activeTrips,
        long totalBookings,
        BigDecimal confirmedRevenue
) {
}
