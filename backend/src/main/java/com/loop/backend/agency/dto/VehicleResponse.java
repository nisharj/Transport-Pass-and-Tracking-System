package com.loop.backend.agency.dto;

import com.loop.backend.vehicle.Vehicle;
import com.loop.backend.vehicle.VehicleSeat;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record VehicleResponse(
        UUID id,
        UUID agencyId,
        String agencyName,
        String registrationNo,
        String busType,
        String layoutType,
        boolean hasUpperDeck,
        int totalCapacity,
        List<String> amenities,
        String documentsRef,
        String approvalStatus,
        String reviewNotes,
        boolean active,
        Instant createdAt,
        Instant updatedAt,
        List<SeatDto> seats
) {
    public record SeatDto(
            UUID id,
            String seatCode,
            String deck,
            int rowIndex,
            int colIndex,
            String seatKind,
            boolean window,
            BigDecimal basePriceDelta,
            String adjacentSeatCode
    ) {
        public static SeatDto from(VehicleSeat seat) {
            return new SeatDto(
                    seat.getId(),
                    seat.getSeatCode(),
                    seat.getDeck().name(),
                    seat.getRowIndex(),
                    seat.getColIndex(),
                    seat.getSeatKind().name(),
                    seat.isWindow(),
                    seat.getBasePriceDelta(),
                    seat.getAdjacentSeat() != null ? seat.getAdjacentSeat().getSeatCode() : null
            );
        }
    }

    public static VehicleResponse from(Vehicle vehicle, List<String> amenities, List<VehicleSeat> seats) {
        return new VehicleResponse(
                vehicle.getId(),
                vehicle.getAgency().getId(),
                vehicle.getAgency().getName(),
                vehicle.getRegistrationNo(),
                vehicle.getBusType(),
                vehicle.getLayoutType(),
                vehicle.isHasUpperDeck(),
                vehicle.getTotalCapacity(),
                amenities,
                vehicle.getDocumentsRef(),
                vehicle.getApprovalStatus().name(),
                vehicle.getReviewNotes(),
                vehicle.isActive(),
                vehicle.getCreatedAt(),
                vehicle.getUpdatedAt(),
                seats.stream().map(SeatDto::from).toList()
        );
    }
}
