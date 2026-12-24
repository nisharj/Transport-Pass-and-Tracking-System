package com.loop.backend.auth;

import com.loop.backend.auth.dto.AuthResponse;
import com.loop.backend.auth.dto.LoginRequest;
import com.loop.backend.auth.dto.LogoutRequestDto;
import com.loop.backend.auth.dto.OtpRequestDto;
import com.loop.backend.auth.dto.OtpRequestResponse;
import com.loop.backend.auth.dto.OtpVerifyRequestDto;
import com.loop.backend.auth.dto.RefreshRequestDto;
import com.loop.backend.auth.dto.RegisterRequest;
import com.loop.backend.common.ApiException;
import com.loop.backend.common.PhoneNormalizer;
import com.loop.backend.common.SensitiveDataRedactor;
import com.loop.backend.config.LoopProperties;
import com.loop.backend.security.JwtService;
import com.loop.backend.security.LoopUserDetails;
import com.loop.backend.user.Role;
import com.loop.backend.user.RoleName;
import com.loop.backend.user.RoleRepository;
import com.loop.backend.user.User;
import com.loop.backend.user.UserRepository;
import com.loop.backend.user.UserStatus;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
public class AuthService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final OtpChallengeRepository otpChallengeRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final OtpProvider otpProvider;
    private final AuthRateLimiter rateLimiter;
    private final LoopProperties properties;
    private final Clock clock;

    public AuthService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            RefreshTokenRepository refreshTokenRepository,
            OtpChallengeRepository otpChallengeRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            OtpProvider otpProvider,
            AuthRateLimiter rateLimiter,
            LoopProperties properties,
            Clock clock
    ) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.otpChallengeRepository = otpChallengeRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.otpProvider = otpProvider;
        this.rateLimiter = rateLimiter;
        this.properties = properties;
        this.clock = clock;
    }

    @Transactional
    public AuthResponse registerPassenger(
            RegisterRequest req,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        rateLimiter.checkAuthAttempt(resolveClientIp(httpRequest));

        String email = normalizeOptionalEmail(req.email());
        String phone = req.phone() != null && !req.phone().isBlank()
                ? PhoneNormalizer.normalize(req.phone())
                : null;

        if (email == null && phone == null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "CONTACT_REQUIRED",
                    "Provide at least an email address or a mobile number to register."
            );
        }
        if (email != null && userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "An account with this email already exists.");
        }
        if (phone != null && userRepository.existsByPhone(phone)) {
            throw new ApiException(HttpStatus.CONFLICT, "PHONE_ALREADY_EXISTS", "An account with this mobile number already exists.");
        }

        Role passengerRole = roleRepository.findByName(RoleName.PASSENGER)
                .orElseThrow(() -> new IllegalStateException("PASSENGER role missing from database."));

        User user = new User();
        user.setFullName(req.fullName().trim());
        user.setEmail(email);
        user.setPhone(phone);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setPreferredLanguage(normalizeLanguage(req.preferredLanguage()));
        user.setStatus(UserStatus.ACTIVE);
        user.getRoles().add(passengerRole);

        User saved = userRepository.save(user);
        return issueSession(saved, httpRequest, httpResponse);
    }

    @Transactional
    public AuthResponse login(
            LoginRequest req,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        String ip = resolveClientIp(httpRequest);
        String trimmedIdentifier = req.identifier().trim();
        rateLimiter.checkAuthAttempt(ip + ":" + trimmedIdentifier.toLowerCase(Locale.ROOT));

        User user = findUserByIdentifier(trimmedIdentifier)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.UNAUTHORIZED,
                        "INVALID_CREDENTIALS",
                        "Invalid credentials."
                ));

        if (user.getPasswordHash() == null || !passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid credentials.");
        }
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED", "This account is suspended.");
        }

        return issueSession(user, httpRequest, httpResponse);
    }

    @Transactional
    public OtpRequestResponse requestOtp(OtpRequestDto req, HttpServletRequest httpRequest) {
        String normalizedPhone = PhoneNormalizer.normalize(req.phone());
        rateLimiter.checkAuthAttempt(resolveClientIp(httpRequest));
        rateLimiter.checkOtpAttempt(normalizedPhone);

        Instant now = clock.instant();
        long cooldownSeconds = properties.getOtp().getResendCooldownSeconds();

        Optional<OtpChallenge> latestOpt = otpChallengeRepository.findTopByPhoneOrderByCreatedAtDesc(normalizedPhone);
        if (latestOpt.isPresent()) {
            OtpChallenge latest = latestOpt.get();
            Instant cooldownUntil = latest.getCreatedAt().plusSeconds(cooldownSeconds);
            if (latest.getConsumedAt() == null && cooldownUntil.isAfter(now)) {
                long remaining = Math.max(1L, Duration.between(now, cooldownUntil).toSeconds());
                throw new ApiException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "OTP_COOLDOWN_ACTIVE",
                        "Please wait " + remaining + " seconds before requesting another OTP."
                );
            }
            if (latest.getConsumedAt() == null) {
                latest.setConsumedAt(now);
                otpChallengeRepository.save(latest);
            }
        }

        String rawCode = generateSixDigitOtp();
        Instant expiresAt = now.plusSeconds(properties.getOtp().getExpirationSeconds());

        // Deliver before persisting challenge so unconfigured prod fails cleanly without false state
        OtpProvider.OtpDeliveryResult delivery = otpProvider.sendOtp(normalizedPhone, rawCode, expiresAt);

        OtpChallenge challenge = new OtpChallenge();
        challenge.setPhone(normalizedPhone);
        challenge.setCodeHash(passwordEncoder.encode(rawCode));
        challenge.setAttempts(0);
        challenge.setMaxAttempts(properties.getOtp().getMaxAttempts());
        challenge.setExpiresAt(expiresAt);
        challenge.setCreatedAt(now);
        otpChallengeRepository.save(challenge);

        return new OtpRequestResponse(
                SensitiveDataRedactor.maskPhone(normalizedPhone),
                expiresAt,
                cooldownSeconds,
                delivery.deliveryMode(),
                delivery.devHint()
        );
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthResponse verifyOtp(
            OtpVerifyRequestDto req,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        String normalizedPhone = PhoneNormalizer.normalize(req.phone());
        rateLimiter.checkAuthAttempt(resolveClientIp(httpRequest) + ":" + normalizedPhone);

        Instant now = clock.instant();
        OtpChallenge challenge = otpChallengeRepository.findTopByPhoneOrderByCreatedAtDesc(normalizedPhone)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "OTP_INVALID",
                        "No verification code found for this phone number. Please request a new OTP."
                ));

        if (challenge.getConsumedAt() != null) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "OTP_ALREADY_USED",
                    "This verification code has already been used. Request a new OTP."
            );
        }
        if (!challenge.getExpiresAt().isAfter(now)) {
            challenge.setConsumedAt(now);
            otpChallengeRepository.save(challenge);
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "OTP_EXPIRED",
                    "Your verification code has expired. Please request a new OTP."
            );
        }
        if (challenge.getAttempts() >= challenge.getMaxAttempts()) {
            challenge.setConsumedAt(now);
            otpChallengeRepository.save(challenge);
            throw new ApiException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "OTP_MAX_ATTEMPTS",
                    "Maximum OTP attempts reached. Request a new verification code."
            );
        }

        if (!passwordEncoder.matches(req.otp().trim(), challenge.getCodeHash())) {
            int updatedAttempts = challenge.getAttempts() + 1;
            challenge.setAttempts(updatedAttempts);
            if (updatedAttempts >= challenge.getMaxAttempts()) {
                challenge.setConsumedAt(now);
                otpChallengeRepository.save(challenge);
                throw new ApiException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "OTP_MAX_ATTEMPTS",
                        "Maximum OTP attempts reached. Request a new verification code."
                );
            }
            otpChallengeRepository.save(challenge);
            int remaining = challenge.getMaxAttempts() - updatedAttempts;
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "OTP_INVALID",
                    "Invalid verification code. " + remaining + " attempts remaining."
            );
        }

        challenge.setConsumedAt(now);
        otpChallengeRepository.save(challenge);

        User user = userRepository.findWithRolesByPhone(normalizedPhone).orElse(null);
        if (user == null) {
            Role passengerRole = roleRepository.findByName(RoleName.PASSENGER)
                    .orElseThrow(() -> new IllegalStateException("PASSENGER role missing from database."));
            user = new User();
            String defaultName = req.fullName() != null && !req.fullName().isBlank()
                    ? req.fullName().trim()
                    : "Loop Passenger";
            user.setFullName(defaultName);
            user.setPhone(normalizedPhone);
            user.setPhoneVerified(true);
            user.setPreferredLanguage(normalizeLanguage(req.preferredLanguage()));
            user.setStatus(UserStatus.ACTIVE);
            user.getRoles().add(passengerRole);
            user = userRepository.save(user);
        } else {
            if (user.getStatus() != UserStatus.ACTIVE) {
                throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED", "This account is suspended.");
            }
            boolean changed = false;
            if (!user.isPhoneVerified()) {
                user.setPhoneVerified(true);
                changed = true;
            }
            if (req.preferredLanguage() != null && !req.preferredLanguage().isBlank()) {
                user.setPreferredLanguage(normalizeLanguage(req.preferredLanguage()));
                changed = true;
            }
            if (changed) {
                user = userRepository.save(user);
            }
        }

        return issueSession(user, httpRequest, httpResponse);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthResponse refresh(
            RefreshRequestDto body,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        TokenExtraction extraction = extractRefreshToken(body != null ? body.refreshToken() : null, httpRequest);
        if (extraction.rawToken() == null || extraction.rawToken().isBlank()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "REFRESH_TOKEN_MISSING", "Refresh token is missing.");
        }
        if (extraction.fromCookie()) {
            enforceCsrfHeader(httpRequest);
        }

        String tokenHash = sha256Hex(extraction.rawToken());
        RefreshToken existing = refreshTokenRepository.findWithUserAndRolesByTokenHash(tokenHash)
                .orElseThrow(() -> {
                    clearWebAuthCookies(httpResponse);
                    return new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Invalid refresh token.");
                });

        Instant now = clock.instant();
        if (existing.getRevokedAt() != null) {
            refreshTokenRepository.revokeActiveFamily(existing.getFamilyId(), now);
            clearWebAuthCookies(httpResponse);
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "REFRESH_TOKEN_REUSED",
                    "Session invalidated because a rotated refresh token was reused."
            );
        }
        if (!existing.getExpiresAt().isAfter(now)) {
            existing.setRevokedAt(now);
            refreshTokenRepository.save(existing);
            clearWebAuthCookies(httpResponse);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "REFRESH_TOKEN_EXPIRED", "Refresh token has expired.");
        }

        User user = existing.getUser();
        if (user.getStatus() != UserStatus.ACTIVE) {
            refreshTokenRepository.revokeActiveFamily(existing.getFamilyId(), now);
            clearWebAuthCookies(httpResponse);
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED", "This account is suspended.");
        }

        String platform = resolveClientPlatform(httpRequest);
        String nextRawRefresh = generateOpaqueToken();
        RefreshToken nextToken = new RefreshToken();
        nextToken.setUser(user);
        nextToken.setFamilyId(existing.getFamilyId());
        nextToken.setTokenHash(sha256Hex(nextRawRefresh));
        nextToken.setClientPlatform(platform);
        nextToken.setExpiresAt(now.plusSeconds(properties.getJwt().getRefreshExpirationSeconds()));
        RefreshToken savedNext = refreshTokenRepository.save(nextToken);

        existing.setRevokedAt(now);
        existing.setReplacedById(savedNext.getId());
        refreshTokenRepository.save(existing);

        return buildAuthResponse(user, nextRawRefresh, platform, httpResponse);
    }

    @Transactional
    public void logout(
            LogoutRequestDto body,
            LoopUserDetails authenticatedUser,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        TokenExtraction extraction = extractRefreshToken(body != null ? body.refreshToken() : null, httpRequest);
        if (extraction.fromCookie()) {
            enforceCsrfHeader(httpRequest);
        }

        Instant now = clock.instant();
        if (extraction.rawToken() != null && !extraction.rawToken().isBlank()) {
            refreshTokenRepository.findWithUserAndRolesByTokenHash(sha256Hex(extraction.rawToken()))
                    .ifPresent(token -> refreshTokenRepository.revokeActiveFamily(token.getFamilyId(), now));
        } else if (authenticatedUser != null) {
            refreshTokenRepository.revokeAllActiveForUser(authenticatedUser.getId(), now);
        }

        clearWebAuthCookies(httpResponse);
    }

    @Transactional
    public AuthResponse issueSession(User user, HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        String platform = resolveClientPlatform(httpRequest);
        Instant now = clock.instant();
        String rawRefresh = generateOpaqueToken();

        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setUser(user);
        refreshToken.setFamilyId(UUID.randomUUID());
        refreshToken.setTokenHash(sha256Hex(rawRefresh));
        refreshToken.setClientPlatform(platform);
        refreshToken.setExpiresAt(now.plusSeconds(properties.getJwt().getRefreshExpirationSeconds()));
        refreshTokenRepository.save(refreshToken);

        return buildAuthResponse(user, rawRefresh, platform, httpResponse);
    }

    private AuthResponse buildAuthResponse(
            User user,
            String rawRefreshToken,
            String platform,
            HttpServletResponse httpResponse
    ) {
        LoopUserDetails userDetails = LoopUserDetails.fromUser(user);
        String accessToken = jwtService.generateAccessToken(userDetails);

        boolean isWeb = "web".equals(platform);
        String bodyRefreshToken = rawRefreshToken;
        if (isWeb) {
            setWebAuthCookies(httpResponse, rawRefreshToken);
            bodyRefreshToken = null;
        }

        List<String> roles = userDetails.getRoleNames().stream()
                .map(Enum::name)
                .sorted()
                .toList();

        return new AuthResponse(
                accessToken,
                "Bearer",
                jwtService.getAccessExpirationSeconds(),
                bodyRefreshToken,
                new AuthResponse.AuthUserSummary(
                        user.getId(),
                        user.getFullName(),
                        user.getEmail(),
                        user.getPhone(),
                        user.getPreferredLanguage(),
                        user.getGender().name(),
                        user.isPhoneVerified(),
                        user.isEmailVerified(),
                        roles,
                        user.getCreatedAt()
                )
        );
    }

    private void setWebAuthCookies(HttpServletResponse response, String rawRefreshToken) {
        long maxAge = properties.getJwt().getRefreshExpirationSeconds();
        LoopProperties.Cookie cfg = properties.getCookie();

        ResponseCookie refreshCookie = ResponseCookie.from(cfg.getName(), rawRefreshToken)
                .httpOnly(true)
                .secure(cfg.isSecure())
                .path("/api/v1/auth")
                .sameSite(cfg.getSameSite())
                .maxAge(maxAge)
                .build();

        ResponseCookie csrfCookie = ResponseCookie.from(cfg.getCsrfCookieName(), generateOpaqueToken())
                .httpOnly(false)
                .secure(cfg.isSecure())
                .path("/")
                .sameSite(cfg.getSameSite())
                .maxAge(maxAge)
                .build();

        response.addHeader(HttpHeaders.SET_COOKIE, refreshCookie.toString());
        response.addHeader(HttpHeaders.SET_COOKIE, csrfCookie.toString());
    }

    private void clearWebAuthCookies(HttpServletResponse response) {
        LoopProperties.Cookie cfg = properties.getCookie();

        ResponseCookie clearRefresh = ResponseCookie.from(cfg.getName(), "")
                .httpOnly(true)
                .secure(cfg.isSecure())
                .path("/api/v1/auth")
                .sameSite(cfg.getSameSite())
                .maxAge(0)
                .build();

        ResponseCookie clearCsrf = ResponseCookie.from(cfg.getCsrfCookieName(), "")
                .httpOnly(false)
                .secure(cfg.isSecure())
                .path("/")
                .sameSite(cfg.getSameSite())
                .maxAge(0)
                .build();

        response.addHeader(HttpHeaders.SET_COOKIE, clearRefresh.toString());
        response.addHeader(HttpHeaders.SET_COOKIE, clearCsrf.toString());
    }

    private void enforceCsrfHeader(HttpServletRequest request) {
        LoopProperties.Cookie cfg = properties.getCookie();
        String cookieToken = findCookieValue(request, cfg.getCsrfCookieName());
        String headerToken = request.getHeader(cfg.getCsrfHeaderName());

        if (cookieToken == null || cookieToken.isBlank() || headerToken == null || headerToken.isBlank()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CSRF_TOKEN_MISSING", "Missing CSRF protection token.");
        }
        boolean matched = MessageDigest.isEqual(
                cookieToken.getBytes(StandardCharsets.UTF_8),
                headerToken.getBytes(StandardCharsets.UTF_8)
        );
        if (!matched) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CSRF_TOKEN_INVALID", "Invalid CSRF protection token.");
        }
    }

    private TokenExtraction extractRefreshToken(String bodyToken, HttpServletRequest request) {
        if (bodyToken != null && !bodyToken.isBlank()) {
            return new TokenExtraction(bodyToken.trim(), false);
        }
        String cookieToken = findCookieValue(request, properties.getCookie().getName());
        if (cookieToken != null && !cookieToken.isBlank()) {
            return new TokenExtraction(cookieToken.trim(), true);
        }
        return new TokenExtraction(null, false);
    }

    private String findCookieValue(HttpServletRequest request, String cookieName) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        for (Cookie cookie : cookies) {
            if (cookieName.equals(cookie.getName())) {
                return cookie.getValue();
            }
        }
        return null;
    }

    private Optional<User> findUserByIdentifier(String identifier) {
        if (identifier.contains("@")) {
            return userRepository.findWithRolesByEmailIgnoreCase(identifier.toLowerCase(Locale.ROOT));
        }
        try {
            String normalizedPhone = PhoneNormalizer.normalize(identifier);
            return userRepository.findWithRolesByPhone(normalizedPhone);
        } catch (ApiException ignored) {
            return Optional.empty();
        }
    }

    private String resolveClientPlatform(HttpServletRequest request) {
        String header = request.getHeader("X-Client-Platform");
        if (header == null || header.isBlank()) {
            return "api";
        }
        String normalized = header.trim().toLowerCase(Locale.ROOT);
        if ("web".equals(normalized) || "native".equals(normalized)) {
            return normalized;
        }
        return "api";
    }

    private String resolveClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }

    private String normalizeOptionalEmail(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        return raw.trim().toLowerCase(Locale.ROOT);
    }

    private String normalizeLanguage(String lang) {
        if (lang != null && "ta".equalsIgnoreCase(lang.trim())) {
            return "ta";
        }
        return "en";
    }

    private String generateSixDigitOtp() {
        int value = 100000 + SECURE_RANDOM.nextInt(900000);
        return Integer.toString(value);
    }

    private String generateOpaqueToken() {
        byte[] bytes = new byte[48];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable.", ex);
        }
    }

    private record TokenExtraction(String rawToken, boolean fromCookie) {
    }
}
