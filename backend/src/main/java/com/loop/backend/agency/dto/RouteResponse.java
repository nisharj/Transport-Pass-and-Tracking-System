package com.loop.backend.agency.dto;

import com.loop.backend.route.Route;
import com.loop.backend.route.RouteStop;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record RouteResponse(
        UUID id,
        UUID agencyId,
        String agencyName,
        String routeCode,
        String originCity,
        String destinationCity,
        String routeType,
        BigDecimal distanceKm,
        int estimatedDurationMins,
        BigDecimal baseFare,
        String polylineGeojson,
        String approvalStatus,
        String reviewNotes,
        Instant createdAt,
        Instant updatedAt,
        List<StopDto> stops
) {
    public record StopDto(
            UUID id,
            int stopOrder,
            String stopName,
            String landmark,
            String address,
            Double lat,
            Double lng,
            int offsetMins,
            String stopRole
    ) {
        public static StopDto from(RouteStop stop) {
            return new StopDto(
                    stop.getId(),
                    stop.getStopOrder(),
                    stop.getStopName(),
                    stop.getLandmark(),
                    stop.getAddress(),
                    stop.getLat(),
                    stop.getLng(),
                    stop.getOffsetMins(),
                    stop.getStopRole().name()
            );
        }
    }

    public static RouteResponse from(Route route, List<RouteStop> stops) {
        return new RouteResponse(
                route.getId(),
                route.getAgency().getId(),
                route.getAgency().getName(),
                route.getRouteCode(),
                route.getOriginCity(),
                route.getDestinationCity(),
                route.getRouteType().name(),
                route.getDistanceKm(),
                route.getEstimatedDurationMins(),
                route.getBaseFare(),
                route.getPolylineGeojson(),
                route.getApprovalStatus().name(),
                route.getReviewNotes(),
                route.getCreatedAt(),
                route.getUpdatedAt(),
                stops.stream().map(StopDto::from).toList()
        );
    }
}
