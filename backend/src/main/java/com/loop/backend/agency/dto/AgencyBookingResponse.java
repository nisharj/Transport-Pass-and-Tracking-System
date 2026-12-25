package com.loop.backend.agency.dto;

import com.loop.backend.booking.Booking;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record AgencyBookingResponse(
        UUID id,
        String pnr,
        UUID tripId,
        String agencyName,
        String routeCode,
        String originCity,
        String destinationCity,
        String passengerName,
        String contactPhone,
        String status,
        BigDecimal totalAmount,
        String currency,
        Instant createdAt
) {
    public static AgencyBookingResponse from(Booking booking) {
        return new AgencyBookingResponse(
                booking.getId(),
                booking.getPnr(),
                booking.getTrip().getId(),
                booking.getTrip().getAgency().getName(),
                booking.getTrip().getRoute().getRouteCode(),
                booking.getTrip().getRoute().getOriginCity(),
                booking.getTrip().getRoute().getDestinationCity(),
                booking.getUser().getFullName(),
                booking.getContactPhone(),
                booking.getStatus().name(),
                booking.getTotalAmount(),
                booking.getCurrency(),
                booking.getCreatedAt()
        );
    }
}
