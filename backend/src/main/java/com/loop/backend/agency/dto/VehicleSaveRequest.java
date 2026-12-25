package com.loop.backend.agency.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

public record VehicleSaveRequest(
        @NotBlank(message = "Vehicle registration number is required.")
        @Size(max = 40)
        String registrationNo,

        @NotBlank(message = "Bus type is required.")
        @Size(max = 64)
        String busType,

        @NotBlank(message = "Layout type is required.")
        @Size(max = 16)
        String layoutType,

        Boolean hasUpperDeck,

        @NotNull(message = "Total capacity is required.")
        @Min(value = 1, message = "Total capacity must be at least 1.")
        Integer totalCapacity,

        List<@NotBlank String> amenities,

        @Size(max = 2000)
        String documentsRef,

        Boolean active,
        Boolean resubmit,

        @Valid
        List<SeatInput> seats
) {
    public record SeatInput(
            @NotBlank @Size(max = 16) String seatCode,
            @NotBlank String deck,
            @Min(0) int rowIndex,
            @Min(0) int colIndex,
            @NotBlank String seatKind,
            boolean window,
            BigDecimal basePriceDelta,
            @Size(max = 16) String adjacentSeatCode
    ) {
    }
}
