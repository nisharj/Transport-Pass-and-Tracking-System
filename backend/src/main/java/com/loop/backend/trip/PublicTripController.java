package com.loop.backend.trip;

import com.loop.backend.common.ApiResponse;
import com.loop.backend.trip.dto.PublicTripResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/trips")
@Tag(name = "Public Trips", description = "Approved passenger bus search and trip details")
public class PublicTripController {

    private final PublicTripService service;

    public PublicTripController(PublicTripService service) {
        this.service = service;
    }

    @GetMapping("/search")
    @Operation(summary = "Search approved non-suspended trips by origin, destination, and date")
    public ResponseEntity<ApiResponse<List<PublicTripResponse>>> search(
            @RequestParam String from,
            @RequestParam String to,
            @RequestParam(required = false) String date
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.searchTrips(from, to, date)));
    }

    @GetMapping("/{tripId}")
    @Operation(summary = "Fetch a single approved trip for seat selection and route info")
    public ResponseEntity<ApiResponse<PublicTripResponse>> getTrip(@PathVariable UUID tripId) {
        return ResponseEntity.ok(ApiResponse.ok(service.getApprovedTrip(tripId)));
    }
}
