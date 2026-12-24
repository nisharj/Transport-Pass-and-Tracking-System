package com.loop.backend.agency;

import com.loop.backend.agency.dto.AgencyRegisterRequest;
import com.loop.backend.agency.dto.AgencySummaryResponse;
import com.loop.backend.auth.dto.AuthResponse;
import com.loop.backend.common.ApiResponse;
import com.loop.backend.security.LoopUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/agencies")
@Tag(name = "Agencies", description = "Travel agency registration and authenticated agency workspace profile")
public class AgencyController {

    private final AgencyService agencyService;

    public AgencyController(AgencyService agencyService) {
        this.agencyService = agencyService;
    }

    @PostMapping("/register")
    @Operation(summary = "Register a new travel agency account and initial PENDING agency profile")
    public ResponseEntity<ApiResponse<AuthResponse>> register(
            @Valid @RequestBody AgencyRegisterRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        AuthResponse response = agencyService.registerAgency(request, httpRequest, httpResponse);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(response));
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('AGENCY')")
    @Operation(summary = "Get the travel agency linked to the authenticated agency operator")
    public ResponseEntity<ApiResponse<AgencySummaryResponse>> me(@AuthenticationPrincipal LoopUserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(agencyService.getMyAgency(principal.getId())));
    }

    @GetMapping("/{agencyId}")
    @PreAuthorize("hasRole('AGENCY') and @ownershipGuard.isAgencyMember(#agencyId, principal.id)")
    @Operation(summary = "Get a specific agency record strictly owned by the authenticated agency operator")
    public ResponseEntity<ApiResponse<AgencySummaryResponse>> getOwnedAgency(
            @PathVariable UUID agencyId,
            @AuthenticationPrincipal LoopUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(agencyService.getAgencyForMember(agencyId, principal.getId())));
    }
}
