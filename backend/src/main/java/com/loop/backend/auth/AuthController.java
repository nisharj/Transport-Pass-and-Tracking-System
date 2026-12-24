package com.loop.backend.auth;

import com.loop.backend.auth.dto.AuthResponse;
import com.loop.backend.auth.dto.LoginRequest;
import com.loop.backend.auth.dto.LogoutRequestDto;
import com.loop.backend.auth.dto.OtpRequestDto;
import com.loop.backend.auth.dto.OtpRequestResponse;
import com.loop.backend.auth.dto.OtpVerifyRequestDto;
import com.loop.backend.auth.dto.RefreshRequestDto;
import com.loop.backend.auth.dto.RegisterRequest;
import com.loop.backend.common.ApiResponse;
import com.loop.backend.security.LoopUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication", description = "Passenger/Agency/Admin sign-in, phone OTP, refresh rotation, and logout")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @Operation(summary = "Register a new passenger account (always assigned PASSENGER role)")
    public ResponseEntity<ApiResponse<AuthResponse>> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        AuthResponse result = authService.registerPassenger(request, httpRequest, httpResponse);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(result));
    }

    @PostMapping("/login")
    @Operation(summary = "Sign in with registered email/phone and password")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        return ResponseEntity.ok(ApiResponse.ok(authService.login(request, httpRequest, httpResponse)));
    }

    @PostMapping("/otp/request")
    @Operation(summary = "Request a 6-digit phone OTP challenge")
    public ResponseEntity<ApiResponse<OtpRequestResponse>> requestOtp(
            @Valid @RequestBody OtpRequestDto request,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(ApiResponse.ok(authService.requestOtp(request, httpRequest)));
    }

    @PostMapping("/otp/verify")
    @Operation(summary = "Verify a 6-digit phone OTP and issue session tokens")
    public ResponseEntity<ApiResponse<AuthResponse>> verifyOtp(
            @Valid @RequestBody OtpVerifyRequestDto request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        return ResponseEntity.ok(ApiResponse.ok(authService.verifyOtp(request, httpRequest, httpResponse)));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Rotate refresh token and issue a fresh JWT access token")
    public ResponseEntity<ApiResponse<AuthResponse>> refresh(
            @RequestBody(required = false) RefreshRequestDto request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        return ResponseEntity.ok(ApiResponse.ok(authService.refresh(request, httpRequest, httpResponse)));
    }

    @PostMapping("/logout")
    @Operation(summary = "Revoke refresh token session and clear auth cookies")
    public ResponseEntity<ApiResponse<Map<String, Boolean>>> logout(
            @RequestBody(required = false) LogoutRequestDto request,
            @AuthenticationPrincipal LoopUserDetails principal,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        authService.logout(request, principal, httpRequest, httpResponse);
        return ResponseEntity.ok(ApiResponse.ok(Map.of("loggedOut", true)));
    }
}
