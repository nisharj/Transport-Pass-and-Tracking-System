package com.loop.backend.admin;

import com.loop.backend.admin.dto.AdminAgencySummaryResponse;
import com.loop.backend.admin.dto.AdminAuditLogResponse;
import com.loop.backend.admin.dto.AdminDecisionRequest;
import com.loop.backend.admin.dto.AdminUserSummaryResponse;
import com.loop.backend.agency.dto.AgencyBookingResponse;
import com.loop.backend.agency.dto.AgencyTripResponse;
import com.loop.backend.agency.dto.ApprovalRequestResponse;
import com.loop.backend.agency.dto.RouteResponse;
import com.loop.backend.agency.dto.VehicleResponse;
import com.loop.backend.common.ApiResponse;
import com.loop.backend.security.LoopUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Operations", description = "Platform moderation, approvals, suspensions, and audit logs")
public class AdminOperationsController {

    private final AdminOperationsService service;

    public AdminOperationsController(AdminOperationsService service) {
        this.service = service;
    }

    @GetMapping("/approvals")
    @Operation(summary = "List approval requests optionally filtered by status and entityType")
    public ResponseEntity<ApiResponse<List<ApprovalRequestResponse>>> listApprovals(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String entityType
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.listApprovals(status, entityType)));
    }

    @PostMapping("/approvals/{approvalId}/approve")
    @Operation(summary = "Approve a pending agency, vehicle, or route request")
    public ResponseEntity<ApiResponse<ApprovalRequestResponse>> approve(
            @PathVariable UUID approvalId,
            @AuthenticationPrincipal LoopUserDetails principal,
            @Valid @RequestBody(required = false) AdminDecisionRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.approve(approvalId, principal.getId(), request)));
    }

    @PostMapping("/approvals/{approvalId}/reject")
    @Operation(summary = "Reject a pending agency, vehicle, or route request with reason")
    public ResponseEntity<ApiResponse<ApprovalRequestResponse>> reject(
            @PathVariable UUID approvalId,
            @AuthenticationPrincipal LoopUserDetails principal,
            @Valid @RequestBody AdminDecisionRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.reject(approvalId, principal.getId(), request)));
    }

    @PostMapping("/approvals/{approvalId}/request-corrections")
    @Operation(summary = "Request corrections from an agency with reviewer feedback")
    public ResponseEntity<ApiResponse<ApprovalRequestResponse>> requestCorrections(
            @PathVariable UUID approvalId,
            @AuthenticationPrincipal LoopUserDetails principal,
            @Valid @RequestBody AdminDecisionRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.requestCorrections(approvalId, principal.getId(), request)));
    }

    @PostMapping("/entities/{entityType}/{entityId}/suspend")
    @Operation(summary = "Suspend an agency, vehicle, or route and remove it from public search")
    public ResponseEntity<ApiResponse<AdminAuditLogResponse>> suspendEntity(
            @PathVariable String entityType,
            @PathVariable UUID entityId,
            @AuthenticationPrincipal LoopUserDetails principal,
            @Valid @RequestBody AdminDecisionRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.suspendEntity(entityType, entityId, principal.getId(), request)));
    }

    @PostMapping("/entities/{entityType}/{entityId}/reactivate")
    @Operation(summary = "Reactivate a previously suspended agency, vehicle, or route")
    public ResponseEntity<ApiResponse<AdminAuditLogResponse>> reactivateEntity(
            @PathVariable String entityType,
            @PathVariable UUID entityId,
            @AuthenticationPrincipal LoopUserDetails principal,
            @Valid @RequestBody(required = false) AdminDecisionRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(service.reactivateEntity(entityType, entityId, principal.getId(), request)));
    }

    @GetMapping("/agencies")
    @Operation(summary = "List all registered agencies")
    public ResponseEntity<ApiResponse<List<AdminAgencySummaryResponse>>> listAgencies() {
        return ResponseEntity.ok(ApiResponse.ok(service.listAgencies()));
    }

    @GetMapping("/vehicles")
    @Operation(summary = "List all registered vehicles across agencies")
    public ResponseEntity<ApiResponse<List<VehicleResponse>>> listVehicles() {
        return ResponseEntity.ok(ApiResponse.ok(service.listVehicles()));
    }

    @GetMapping("/routes")
    @Operation(summary = "List all registered routes across agencies")
    public ResponseEntity<ApiResponse<List<RouteResponse>>> listRoutes() {
        return ResponseEntity.ok(ApiResponse.ok(service.listRoutes()));
    }

    @GetMapping("/trips")
    @Operation(summary = "List scheduled and operational trips across agencies")
    public ResponseEntity<ApiResponse<List<AgencyTripResponse>>> listTrips() {
        return ResponseEntity.ok(ApiResponse.ok(service.listTrips()));
    }

    @GetMapping("/bookings")
    @Operation(summary = "List recent bookings across the platform")
    public ResponseEntity<ApiResponse<List<AgencyBookingResponse>>> listBookings() {
        return ResponseEntity.ok(ApiResponse.ok(service.listBookings()));
    }

    @GetMapping("/users")
    @Operation(summary = "List registered platform users")
    public ResponseEntity<ApiResponse<List<AdminUserSummaryResponse>>> listUsers() {
        return ResponseEntity.ok(ApiResponse.ok(service.listUsers()));
    }

    @GetMapping("/audit-logs")
    @Operation(summary = "List immutable admin moderation audit logs")
    public ResponseEntity<ApiResponse<List<AdminAuditLogResponse>>> listAuditLogs() {
        return ResponseEntity.ok(ApiResponse.ok(service.listAuditLogs()));
    }
}
