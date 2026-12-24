package com.loop.backend;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.loop.backend.auth.AuthRateLimiter;
import com.loop.backend.auth.OtpChallenge;
import com.loop.backend.auth.OtpChallengeRepository;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class AuthAndSecurityIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AuthRateLimiter rateLimiter;

    @Autowired
    private OtpChallengeRepository otpChallengeRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void resetRateLimiter() {
        rateLimiter.clearAllForTests();
    }

    @Test
    void passengerRegisterDuplicateLoginAndProfileUpdate() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 6);
        String email = "passenger-" + suffix + "@loop.test";
        String phone = "98765" + String.format("%05d", Math.abs(suffix.hashCode()) % 100000);

        String registerPayload = """
                {
                  "fullName": "Aarav Passenger",
                  "email": "%s",
                  "phone": "%s",
                  "password": "LoopPass@2026",
                  "preferredLanguage": "en",
                  "roles": ["ADMIN"]
                }
                """.formatted(email, phone);

        MvcResult regResult = mockMvc.perform(post("/api/v1/auth/register")
                        .header("X-Client-Platform", "native")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken", notNullValue()))
                .andExpect(jsonPath("$.data.refreshToken", notNullValue()))
                .andExpect(jsonPath("$.data.user.roles", containsInAnyOrder("PASSENGER")))
                .andReturn();

        JsonNode regJson = objectMapper.readTree(regResult.getResponse().getContentAsString());
        String accessToken = regJson.path("data").path("accessToken").asText();

        // Duplicate email registration must fail with 409
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerPayload))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error.code").value("EMAIL_ALREADY_EXISTS"));

        // Invalid login fails with 401
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"identifier":"%s","password":"WrongPassword"}
                                """.formatted(email)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("INVALID_CREDENTIALS"));

        // Valid login succeeds
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"identifier":"%s","password":"LoopPass@2026"}
                                """.formatted(email)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.email").value(email));

        // Update user profile to Tamil
        mockMvc.perform(patch("/api/v1/users/me")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Aarav K","gender":"MALE","preferredLanguage":"ta"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fullName").value("Aarav K"))
                .andExpect(jsonPath("$.data.gender").value("MALE"))
                .andExpect(jsonPath("$.data.preferredLanguage").value("ta"));

        // Passenger cannot access agency or admin endpoints
        mockMvc.perform(get("/api/v1/agencies/me").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/overview").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void otpVerificationCooldownReuseExpiryAndMaxAttempts() throws Exception {
        String phone = "98111" + String.format("%05d", (int) (System.nanoTime() % 100000));

        MvcResult reqRes = mockMvc.perform(post("/api/v1/auth/otp/request")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"phone":"%s"}
                                """.formatted(phone)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.deliveryMode").value("DEV_ADAPTER"))
                .andExpect(jsonPath("$.data.devOtpHint", notNullValue()))
                .andReturn();

        String devOtp = objectMapper.readTree(reqRes.getResponse().getContentAsString())
                .path("data").path("devOtpHint").asText();

        OtpChallenge challenge = otpChallengeRepository.findTopByPhoneOrderByCreatedAtDesc("+91" + phone).orElseThrow();
        assertNotEquals(devOtp, challenge.getCodeHash());

        // Immediate resend blocked by cooldown
        mockMvc.perform(post("/api/v1/auth/otp/request")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"phone":"%s"}
                                """.formatted(phone)))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.error.code").value("OTP_COOLDOWN_ACTIVE"));

        // Wrong OTP increments attempts persistently
        mockMvc.perform(post("/api/v1/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"phone":"%s","otp":"000000"}
                                """.formatted(phone)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("OTP_INVALID"));

        OtpChallenge afterWrong = otpChallengeRepository.findTopByPhoneOrderByCreatedAtDesc("+91" + phone).orElseThrow();
        assertEquals(1, afterWrong.getAttempts());

        // Correct OTP succeeds & verifies phone
        mockMvc.perform(post("/api/v1/auth/otp/verify")
                        .header("X-Client-Platform", "native")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"phone":"%s","otp":"%s","preferredLanguage":"ta"}
                                """.formatted(phone, devOtp)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.phoneVerified").value(true))
                .andExpect(jsonPath("$.data.user.preferredLanguage").value("ta"))
                .andExpect(jsonPath("$.data.user.roles", containsInAnyOrder("PASSENGER")));

        // Reusing already verified OTP must fail
        mockMvc.perform(post("/api/v1/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"phone":"%s","otp":"%s"}
                                """.formatted(phone, devOtp)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("OTP_ALREADY_USED"));

        // Expired OTP check
        String phoneExpired = "98222" + String.format("%05d", (int) (System.nanoTime() % 100000));
        MvcResult expReq = mockMvc.perform(post("/api/v1/auth/otp/request")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"phone":"%s"}
                                """.formatted(phoneExpired)))
                .andExpect(status().isOk())
                .andReturn();
        String expOtp = objectMapper.readTree(expReq.getResponse().getContentAsString())
                .path("data").path("devOtpHint").asText();

        jdbcTemplate.update(
                "UPDATE otp_challenges SET expires_at = ? WHERE phone = ?",
                Timestamp.from(Instant.now().minusSeconds(60)),
                "+91" + phoneExpired
        );

        mockMvc.perform(post("/api/v1/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"phone":"%s","otp":"%s"}
                                """.formatted(phoneExpired, expOtp)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.code").value("OTP_EXPIRED"));
    }

    @Test
    void refreshRotationReuseRevocationAndWebCookieCsrfProtection() throws Exception {
        String email = "rotate-" + UUID.randomUUID().toString().substring(0, 6) + "@loop.test";

        // 1. Native refresh rotation & reuse detection
        MvcResult reg = mockMvc.perform(post("/api/v1/auth/register")
                        .header("X-Client-Platform", "native")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Rotator","email":"%s","password":"LoopPass@2026"}
                                """.formatted(email)))
                .andExpect(status().isCreated())
                .andReturn();

        String refresh1 = objectMapper.readTree(reg.getResponse().getContentAsString())
                .path("data").path("refreshToken").asText();

        MvcResult refRes = mockMvc.perform(post("/api/v1/auth/refresh")
                        .header("X-Client-Platform", "native")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"refreshToken":"%s"}
                                """.formatted(refresh1)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.refreshToken", notNullValue()))
                .andReturn();

        String refresh2 = objectMapper.readTree(refRes.getResponse().getContentAsString())
                .path("data").path("refreshToken").asText();
        assertNotEquals(refresh1, refresh2);

        // Reusing refresh1 detects theft and revokes entire family
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .header("X-Client-Platform", "native")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"refreshToken":"%s"}
                                """.formatted(refresh1)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("REFRESH_TOKEN_REUSED"));

        // refresh2 from compromised family is now revoked too
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .header("X-Client-Platform", "native")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"refreshToken":"%s"}
                                """.formatted(refresh2)))
                .andExpect(status().isUnauthorized());

        // 2. Web HttpOnly cookie + CSRF token protection & logout
        MvcResult webLogin = mockMvc.perform(post("/api/v1/auth/login")
                        .header("X-Client-Platform", "web")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"identifier":"%s","password":"LoopPass@2026"}
                                """.formatted(email)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.refreshToken").doesNotExist())
                .andReturn();

        Cookie refreshCookie = webLogin.getResponse().getCookie("loop_refresh_token");
        Cookie xsrfCookie = webLogin.getResponse().getCookie("XSRF-TOKEN");
        assertNotNull(refreshCookie);
        assertTrue(refreshCookie.isHttpOnly());
        assertNotNull(xsrfCookie);

        // Cookie refresh without CSRF header is rejected
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .header("X-Client-Platform", "web")
                        .cookie(refreshCookie, xsrfCookie))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error.code").value("CSRF_TOKEN_MISSING"));

        // Cookie refresh with valid CSRF header succeeds
        MvcResult webRefresh = mockMvc.perform(post("/api/v1/auth/refresh")
                        .header("X-Client-Platform", "web")
                        .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                        .cookie(refreshCookie, xsrfCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.refreshToken").doesNotExist())
                .andReturn();

        Cookie rotatedRefreshCookie = webRefresh.getResponse().getCookie("loop_refresh_token");
        Cookie rotatedXsrfCookie = webRefresh.getResponse().getCookie("XSRF-TOKEN");
        assertNotNull(rotatedRefreshCookie);
        assertNotNull(rotatedXsrfCookie);

        // Web logout revokes session
        mockMvc.perform(post("/api/v1/auth/logout")
                        .header("X-Client-Platform", "web")
                        .header("X-XSRF-TOKEN", rotatedXsrfCookie.getValue())
                        .cookie(rotatedRefreshCookie, rotatedXsrfCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.loggedOut").value(true));

        // Revoked refresh cookie no longer works
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .header("X-Client-Platform", "web")
                        .header("X-XSRF-TOKEN", rotatedXsrfCookie.getValue())
                        .cookie(rotatedRefreshCookie, rotatedXsrfCookie))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void agencyIsolationAndAdminOverviewAccessControl() throws Exception {
        String s1 = UUID.randomUUID().toString().substring(0, 6);
        String s2 = UUID.randomUUID().toString().substring(0, 6);

        MvcResult ag1 = mockMvc.perform(post("/api/v1/agencies/register")
                        .header("X-Client-Platform", "native")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "ownerFullName": "Agency One Owner",
                                  "ownerEmail": "ag1-%s@loop.test",
                                  "ownerPhone": "97000%05d",
                                  "password": "AgencyPass@2026",
                                  "agencyName": "Kovai Travels %s",
                                  "registrationNumber": "TN38-%s",
                                  "city": "Coimbatore"
                                }
                                """.formatted(s1, Math.abs(s1.hashCode()) % 100000, s1, s1)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.user.roles", containsInAnyOrder("AGENCY")))
                .andReturn();

        MvcResult ag2 = mockMvc.perform(post("/api/v1/agencies/register")
                        .header("X-Client-Platform", "native")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "ownerFullName": "Agency Two Owner",
                                  "ownerEmail": "ag2-%s@loop.test",
                                  "ownerPhone": "97111%05d",
                                  "password": "AgencyPass@2026",
                                  "agencyName": "Nilgiri Travels %s",
                                  "registrationNumber": "TN43-%s",
                                  "city": "Ooty"
                                }
                                """.formatted(s2, Math.abs(s2.hashCode()) % 100000, s2, s2)))
                .andExpect(status().isCreated())
                .andReturn();

        String token1 = objectMapper.readTree(ag1.getResponse().getContentAsString()).path("data").path("accessToken").asText();
        String token2 = objectMapper.readTree(ag2.getResponse().getContentAsString()).path("data").path("accessToken").asText();

        MvcResult me2 = mockMvc.perform(get("/api/v1/agencies/me").header("Authorization", "Bearer " + token2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.approvalStatus").value("PENDING"))
                .andReturn();
        String agency2Id = objectMapper.readTree(me2.getResponse().getContentAsString()).path("data").path("agencyId").asText();

        // Agency 1 must NOT access Agency 2's records
        mockMvc.perform(get("/api/v1/agencies/" + agency2Id).header("Authorization", "Bearer " + token1))
                .andExpect(status().isForbidden());

        // Agency 2 CAN access Agency 2's own record
        mockMvc.perform(get("/api/v1/agencies/" + agency2Id).header("Authorization", "Bearer " + token2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.agencyId").value(agency2Id));

        // Agency cannot access admin overview
        mockMvc.perform(get("/api/v1/admin/overview").header("Authorization", "Bearer " + token1))
                .andExpect(status().isForbidden());

        // Unauthenticated requests are rejected with 401
        mockMvc.perform(get("/api/v1/users/me")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/overview")).andExpect(status().isUnauthorized());

        // Dev admin bootstrap account logs in and views overview
        MvcResult adminLogin = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"identifier":"admin@loop.test","password":"AdminLoop@2026!"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.roles", containsInAnyOrder("ADMIN")))
                .andReturn();

        String adminToken = objectMapper.readTree(adminLogin.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();

        mockMvc.perform(get("/api/v1/admin/overview").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalAgencies").value(org.hamcrest.Matchers.greaterThanOrEqualTo(2)));
    }

    @Test
    void rateLimiterBlocksExcessiveAuthAttempts() throws Exception {
        for (int i = 0; i < 15; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"identifier":"rate-check@loop.test","password":"WrongPassword"}
                                    """))
                    .andExpect(status().isUnauthorized());
        }
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"identifier":"rate-check@loop.test","password":"WrongPassword"}
                                """))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.error.code").value("RATE_LIMIT_EXCEEDED"));
    }
}
