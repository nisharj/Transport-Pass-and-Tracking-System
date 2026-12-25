package com.loop.backend.trip.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Public passenger search DTO for approved trips.
 * Intentionally excludes internal fleet documents and private driver credentials.
 */
public record PublicTripResponse(
        UUID id,
        String operatorName,
        String operatorShort,
        String operatorColor,
        String busType,
        boolean isAC,
        boolean isSleeper,
        boolean isSeater,
        String layout,
        boolean hasUpperDeck,
        String fromCity,
        String toCity,
        String departureTime,
        String arrivalTime,
        String departureDisplay,
        String arrivalDisplay,
        int departureMinutes,
        int durationMins,
        String durationDisplay,
        boolean arrivesNextDay,
        BigDecimal baseFare,
        BigDecimal upperFareDelta,
        double rating,
        int reviewCount,
        int totalSeats,
        int seatsAvailable,
        boolean liveTracking,
        List<String> amenities,
        String busRegNo,
        double distanceKm,
        String travelDateIso,
        String departureIso,
        String tripStatus,
        List<StopPointDto> boardingPoints,
        List<StopPointDto> droppingPoints,
        List<SeatDto> seats
) {
    public record StopPointDto(
            String id,
            String name,
            String landmark,
            String address,
            String time,
            String dateLabel,
            int offsetMins,
            String stopRole
    ) {
    }

    public record SeatDto(
            String id,
            String label,
            String deck,
            int row,
            int col,
            String kind,
            BigDecimal price,
            String status,
            boolean isWindow
    ) {
    }
}
