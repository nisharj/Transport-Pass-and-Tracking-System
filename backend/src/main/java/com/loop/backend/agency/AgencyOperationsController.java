package com.loop.backend.agency;

import com.loop.backend.agency.dto.AgencyBookingResponse;
import com.loop.backend.agency.dto.AgencyProfileUpdateRequest;
import com.loop.backend.agency.dto.AgencyStatsResponse;
import com.loop.backend.agency.dto.AgencySummaryResponse;
import com.loop.backend.agency.dto.AgencyTripResponse;
import com.loop.backend.agency.dto.ApprovalRequestResponse;
import com.loop.backend.agency.dto.DriverResponse;
import com.loop.backend.agency.dto.DriverSaveRequest;
import com.loop.backend.agency.dto.RouteResponse;
import com.loop.backend.agency.dto.RouteSaveRequest;
import com.loop.backend.agency.dto.TripCreateRequest;
import com.loop.backend.agency.dto.TripUpdateRequest;
import com.loop.backend.agency.dto.VehicleResponse;
import com.loop.backend.agency.dto.VehicleSaveRequest;
import com.loop.backend.common.ApiResponse;
import com.loop.backend.security.LoopUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/agency")
@PreAuthorize("hasRole('AGENCY')")
@Tag(name = "Agency Operations", description = "Agency-scoped fleet, drivers, routes, trips, bookings, and approvals")
public class AgencyOperationsController {

    private final AgencyOperationsService service;

    public AgencyOperationsController(AgencyOperationsService service) {
        this.service = service;
    }

    @GetMapping("/profile")
    @Operation(summary = "Get authenticated agency profile")
    public ResponseEntity<ApiResponse<AgencySummaryResponse>> getProfile(@AuthenticationPrincipal LoopUserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(service.getProfile(principal.getId())));
    }

    @PutMapping("/profile")
    @Operation(summary = "Update agency profile and optionally resubmit for approval")
    public ResponseEntity<ApiResponse<AgencySummaryResponse>> updateProfile(
            @AuthenticationPrincipal LoopUserDetails principal,
            @Valid @RequestBody AgencyProfileUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.updateProfile(principal.getId(), request)));
    }

    @GetMapping("/approvals")
    @Operation(summary = "List approval history and admin feedback for this agency")
    public ResponseEntity<ApiResponse<List<ApprovalRequestResponse>>> listApprovals(
            @AuthenticationPrincipal LoopUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.listApprovals(principal.getId())));
    }

    @GetMapping("/vehicles")
    @Operation(summary = "List vehicles belonging to the authenticated agency")
    public ResponseEntity<ApiResponse<List<VehicleResponse>>> listVehicles(
            @AuthenticationPrincipal LoopUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.listVehicles(principal.getId())));
    }

    @GetMapping("/vehicles/{vehicleId}")
    @Operation(summary = "Get a specific owned vehicle and its seat layout")
    public ResponseEntity<ApiResponse<VehicleResponse>> getVehicle(
            @AuthenticationPrincipal LoopUserDetails principal,
            @PathVariable UUID vehicleId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.getVehicle(principal.getId(), vehicleId)));
    }

    @PostMapping("/vehicles")
    @Operation(summary = "Register a new vehicle and seat layout (starts as PENDING)")
    public ResponseEntity<ApiResponse<VehicleResponse>> createVehicle(
            @AuthenticationPrincipal LoopUserDetails principal,
            @Valid @RequestBody VehicleSaveRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(service.createVehicle(principal.getId(), request)));
    }

    @PutMapping("/vehicles/{vehicleId}")
    @Operation(summary = "Update an owned vehicle and resubmit for approval if corrected/modified")
    public ResponseEntity<ApiResponse<VehicleResponse>> updateVehicle(
            @AuthenticationPrincipal LoopUserDetails principal,
            @PathVariable UUID vehicleId,
            @Valid @RequestBody VehicleSaveRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.updateVehicle(principal.getId(), vehicleId, request)));
    }

    @GetMapping("/drivers")
    @Operation(summary = "List agency-managed drivers")
    public ResponseEntity<ApiResponse<List<DriverResponse>>> listDrivers(
            @AuthenticationPrincipal LoopUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.listDrivers(principal.getId())));
    }

    @GetMapping("/drivers/{driverId}")
    @Operation(summary = "Get a specific owned driver record")
    public ResponseEntity<ApiResponse<DriverResponse>> getDriver(
            @AuthenticationPrincipal LoopUserDetails principal,
            @PathVariable UUID driverId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.getDriver(principal.getId(), driverId)));
    }

    @PostMapping("/drivers")
    @Operation(summary = "Create an agency-managed driver record (no login account)")
    public ResponseEntity<ApiResponse<DriverResponse>> createDriver(
            @AuthenticationPrincipal LoopUserDetails principal,
            @Valid @RequestBody DriverSaveRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(service.createDriver(principal.getId(), request)));
    }

    @PutMapping("/drivers/{driverId}")
    @Operation(summary = "Update an owned driver record")
    public ResponseEntity<ApiResponse<DriverResponse>> updateDriver(
            @AuthenticationPrincipal LoopUserDetails principal,
            @PathVariable UUID driverId,
            @Valid @RequestBody DriverSaveRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.updateDriver(principal.getId(), driverId, request)));
    }

    @GetMapping("/routes")
    @Operation(summary = "List routes and ordered stops owned by the agency")
    public ResponseEntity<ApiResponse<List<RouteResponse>>> listRoutes(
            @AuthenticationPrincipal LoopUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.listRoutes(principal.getId())));
    }

    @GetMapping("/routes/{routeId}")
    @Operation(summary = "Get a specific owned route")
    public ResponseEntity<ApiResponse<RouteResponse>> getRoute(
            @AuthenticationPrincipal LoopUserDetails principal,
            @PathVariable UUID routeId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.getRoute(principal.getId(), routeId)));
    }

    @PostMapping("/routes")
    @Operation(summary = "Create a new route with ordered boarding/dropping stops (starts as PENDING)")
    public ResponseEntity<ApiResponse<RouteResponse>> createRoute(
            @AuthenticationPrincipal LoopUserDetails principal,
            @Valid @RequestBody RouteSaveRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(service.createRoute(principal.getId(), request)));
    }

    @PutMapping("/routes/{routeId}")
    @Operation(summary = "Update an owned route and resubmit for approval if corrected/modified")
    public ResponseEntity<ApiResponse<RouteResponse>> updateRoute(
            @AuthenticationPrincipal LoopUserDetails principal,
            @PathVariable UUID routeId,
            @Valid @RequestBody RouteSaveRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.updateRoute(principal.getId(), routeId, request)));
    }

    @GetMapping("/trips")
    @Operation(summary = "List scheduled trips owned by the agency")
    public ResponseEntity<ApiResponse<List<AgencyTripResponse>>> listTrips(
            @AuthenticationPrincipal LoopUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.listTrips(principal.getId())));
    }

    @GetMapping("/trips/{tripId}")
    @Operation(summary = "Get a specific owned trip")
    public ResponseEntity<ApiResponse<AgencyTripResponse>> getTrip(
            @AuthenticationPrincipal LoopUserDetails principal,
            @PathVariable UUID tripId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.getTrip(principal.getId(), tripId)));
    }

    @PostMapping("/trips")
    @Operation(summary = "Publish a scheduled trip using approved agency, route, vehicle, and active driver")
    public ResponseEntity<ApiResponse<AgencyTripResponse>> createTrip(
            @AuthenticationPrincipal LoopUserDetails principal,
            @Valid @RequestBody TripCreateRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(service.createTrip(principal.getId(), request)));
    }

    @PatchMapping("/trips/{tripId}")
    @Operation(summary = "Update trip driver, revised departure, delay reason, or status")
    public ResponseEntity<ApiResponse<AgencyTripResponse>> updateTrip(
            @AuthenticationPrincipal LoopUserDetails principal,
            @PathVariable UUID tripId,
            @Valid @RequestBody TripUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.updateTrip(principal.getId(), tripId, request)));
    }

    @GetMapping("/bookings")
    @Operation(summary = "List passenger bookings on trips operated by this agency")
    public ResponseEntity<ApiResponse<List<AgencyBookingResponse>>> listBookings(
            @AuthenticationPrincipal LoopUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.listBookings(principal.getId())));
    }

    @GetMapping("/stats")
    @Operation(summary = "Fetch agency fleet, route, trip, and booking metrics")
    public ResponseEntity<ApiResponse<AgencyStatsResponse>> getStats(
            @AuthenticationPrincipal LoopUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.getStats(principal.getId())));
    }
}
