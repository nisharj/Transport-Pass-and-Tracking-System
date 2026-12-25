package com.loop.backend.agency.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

public record RouteSaveRequest(
        @NotBlank(message = "Route code is required.")
        @Size(max = 40)
        String routeCode,

        @NotBlank(message = "Origin city is required.")
        @Size(max = 120)
        String originCity,

        @NotBlank(message = "Destination city is required.")
        @Size(max = 120)
        String destinationCity,

        String routeType,

        @DecimalMin(value = "0.0", message = "Distance must be zero or positive.")
        BigDecimal distanceKm,

        @NotNull(message = "Estimated duration is required.")
        @Min(value = 10, message = "Estimated duration must be at least 10 minutes.")
        Integer estimatedDurationMins,

        @NotNull(message = "Base fare is required.")
        @DecimalMin(value = "1.0", message = "Base fare must be positive.")
        BigDecimal baseFare,

        String polylineGeojson,
        Boolean resubmit,

        @NotEmpty(message = "At least two ordered stops are required.")
        @Valid
        List<StopInput> stops
) {
    public record StopInput(
            @Min(1) int stopOrder,
            @NotBlank @Size(max = 160) String stopName,
            @Size(max = 200) String landmark,
            @Size(max = 255) String address,
            Double lat,
            Double lng,
            @Min(0) int offsetMins,
            @NotBlank String stopRole
    ) {
    }
}
