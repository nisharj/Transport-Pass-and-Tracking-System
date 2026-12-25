package com.loop.backend;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.loop.backend.auth.AuthRateLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.UUID;

import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class Phase3OperationsAndApprovalIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private AuthRateLimiter rateLimiter;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void resetLimiter() {
        rateLimiter.clearAllForTests();
    }

    @Test
    void fullAgencyWorkflowAdminApprovalsIsolationTripPublishAndSuspension() throws Exception {
        String s1 = UUID.randomUUID().toString().substring(0, 6);
        String s2 = UUID.randomUUID().toString().substring(0, 6);

        // Register Agency A & Agency B
        MvcResult ag1Res = mockMvc.perform(post("/api/v1/agencies/register")
                        .header("X-Client-Platform", "native")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "ownerFullName": "Kovai Owner",
                                  "ownerEmail": "kovai-%s@loop.test",
                                  "ownerPhone": "96000%05d",
                                  "password": "AgencyPass@2026",
                                  "agencyName": "Kovai Express %s",
                                  "registrationNumber": "TN38-%s",
                                  "city": "Coimbatore"
                                }
                                """.formatted(s1, Math.abs(s1.hashCode()) % 100000, s1, s1)))
                .andExpect(status().isCreated())
                .andReturn();
        String tokenA = objectMapper.readTree(ag1Res.getResponse().getContentAsString()).path("data").path("accessToken").asText();

        MvcResult ag2Res = mockMvc.perform(post("/api/v1/agencies/register")
                        .header("X-Client-Platform", "native")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "ownerFullName": "Nilgiri Owner",
                                  "ownerEmail": "nilgiri-%s@loop.test",
                                  "ownerPhone": "96111%05d",
                                  "password": "AgencyPass@2026",
                                  "agencyName": "Nilgiri Travels %s",
                                  "registrationNumber": "TN43-%s",
                                  "city": "Ooty"
                                }
                                """.formatted(s2, Math.abs(s2.hashCode()) % 100000, s2, s2)))
                .andExpect(status().isCreated())
                .andReturn();
        String tokenB = objectMapper.readTree(ag2Res.getResponse().getContentAsString()).path("data").path("accessToken").asText();

        // Login dev ADMIN
        MvcResult adminLogin = mockMvc.perform(post("/api/v1/auth/login")
                        .header("X-Client-Platform", "native")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"identifier":"admin@loop.test","password":"AdminLoop@2026!"}
                                """))
                .andExpect(status().isOk())
                .andReturn();
        String adminToken = objectMapper.readTree(adminLogin.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();

        // Agency A registers a Vehicle (PENDING), Driver (no login user created), and Route (PENDING)
        MvcResult vehRes = mockMvc.perform(post("/api/v1/agency/vehicles")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "registrationNo": "TN 38 P3 %s",
                                  "busType": "AC Sleeper (2+1)",
                                  "layoutType": "1+2",
                                  "hasUpperDeck": true,
                                  "totalCapacity": 12,
                                  "amenities": ["Live GPS", "Charging Point"],
                                  "documentsRef": "RC-SECRET-DOC-%s"
                                }
                                """.formatted(s1.toUpperCase(), s1)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.approvalStatus").value("PENDING"))
                .andExpect(jsonPath("$.data.seats", hasSize(12)))
                .andReturn();
        String vehicleId = objectMapper.readTree(vehRes.getResponse().getContentAsString()).path("data").path("id").asText();

        MvcResult drvRes = mockMvc.perform(post("/api/v1/agency/drivers")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Murugan Driver",
                                  "phone": "9500012345",
                                  "licenseNumber": "DL-TN38-%s",
                                  "licenseExpiry": "2031-05-01"
                                }
                                """.formatted(s1.toUpperCase())))
                .andExpect(status().isCreated())
                .andReturn();
        String driverId = objectMapper.readTree(drvRes.getResponse().getContentAsString()).path("data").path("id").asText();

        // Confirm creating a driver did NOT create any login account for driver phone
        Integer driverUserCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM users WHERE phone = '+919500012345'",
                Integer.class
        );
        assertEquals(0, driverUserCount);

        MvcResult routeRes = mockMvc.perform(post("/api/v1/agency/routes")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "routeCode": "CBE-OOT-%s",
                                  "originCity": "Coimbatore",
                                  "destinationCity": "Ooty",
                                  "routeType": "INTERCITY",
                                  "distanceKm": 85.5,
                                  "estimatedDurationMins": 180,
                                  "baseFare": 180,
                                  "stops": [
                                    {"stopOrder": 1, "stopName": "Gandhipuram Stand", "landmark": "Bay 2", "offsetMins": 0, "stopRole": "BOARDING"},
                                    {"stopOrder": 2, "stopName": "Mettupalayam", "landmark": "Main Rd", "offsetMins": 60, "stopRole": "BOTH"},
                                    {"stopOrder": 3, "stopName": "Ooty Central", "landmark": "Hill Bay", "offsetMins": 180, "stopRole": "DROPPING"}
                                  ]
                                }
                                """.formatted(s1.toUpperCase())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.approvalStatus").value("PENDING"))
                .andExpect(jsonPath("$.data.stops", hasSize(3)))
                .andReturn();
        String routeId = objectMapper.readTree(routeRes.getResponse().getContentAsString()).path("data").path("id").asText();

        // Cross-agency isolation: Agency B cannot read or modify Agency A's fleet/driver/route by ID
        mockMvc.perform(get("/api/v1/agency/vehicles/" + vehicleId).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/agency/drivers/" + driverId).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/agency/routes/" + routeId).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden());

        // Agency A cannot approve its own submission
        MvcResult pendingApprovals = mockMvc.perform(get("/api/v1/agency/approvals")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode agencyAAppList = objectMapper.readTree(pendingApprovals.getResponse().getContentAsString()).path("data");
        String agencyApprovalId = findApprovalId(agencyAAppList, "AGENCY");
        String vehicleApprovalId = findApprovalId(agencyAAppList, "VEHICLE");
        String routeApprovalId = findApprovalId(agencyAAppList, "ROUTE");

        mockMvc.perform(post("/api/v1/admin/approvals/" + agencyApprovalId + "/approve")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());

        // Unapproved trip publication must be blocked
        String tripDate = "2026-12-28";
        String depIso = "2026-12-28T04:30:00Z";
        mockMvc.perform(post("/api/v1/agency/trips")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "routeId": "%s",
                                  "vehicleId": "%s",
                                  "driverId": "%s",
                                  "scheduledDepartureAt": "%s"
                                }
                                """.formatted(routeId, vehicleId, driverId, depIso)))
                .andExpect(status().isForbidden());

        // Admin requests corrections on route -> Agency fixes & resubmits -> Admin approves all
        mockMvc.perform(post("/api/v1/admin/approvals/" + routeApprovalId + "/request-corrections")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"Add landmark details for Mettupalayam"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CORRECTION_REQUIRED"));

        mockMvc.perform(get("/api/v1/agency/routes/" + routeId).header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.approvalStatus").value("CORRECTION_REQUIRED"))
                .andExpect(jsonPath("$.data.reviewNotes").value("Add landmark details for Mettupalayam"));

        mockMvc.perform(put("/api/v1/agency/routes/" + routeId)
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "routeCode": "CBE-OOT-%s",
                                  "originCity": "Coimbatore",
                                  "destinationCity": "Ooty",
                                  "routeType": "INTERCITY",
                                  "distanceKm": 86.0,
                                  "estimatedDurationMins": 180,
                                  "baseFare": 185,
                                  "resubmit": true,
                                  "stops": [
                                    {"stopOrder": 1, "stopName": "Gandhipuram Stand", "landmark": "Bay 2", "offsetMins": 0, "stopRole": "BOARDING"},
                                    {"stopOrder": 2, "stopName": "Mettupalayam", "landmark": "Near Bus Arch", "offsetMins": 60, "stopRole": "BOTH"},
                                    {"stopOrder": 3, "stopName": "Ooty Central", "landmark": "Hill Bay", "offsetMins": 180, "stopRole": "DROPPING"}
                                  ]
                                }
                                """.formatted(s1.toUpperCase())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.approvalStatus").value("PENDING"));

        // Fetch fresh route approval ID after resubmission
        MvcResult freshApprovalsRes = mockMvc.perform(get("/api/v1/admin/approvals?status=PENDING")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode adminPending = objectMapper.readTree(freshApprovalsRes.getResponse().getContentAsString()).path("data");
        String resubmittedRouteApprovalId = findApprovalIdForEntity(adminPending, routeId);

        // Approve Agency, Vehicle, and Route
        mockMvc.perform(post("/api/v1/admin/approvals/" + agencyApprovalId + "/approve")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"notes":"Agency docs verified"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        mockMvc.perform(post("/api/v1/admin/approvals/" + vehicleApprovalId + "/approve")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"notes":"Vehicle RC verified"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        mockMvc.perform(post("/api/v1/admin/approvals/" + resubmittedRouteApprovalId + "/approve")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"notes":"Route stops verified"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        // Publish scheduled trip now that Agency, Vehicle, and Route are all approved
        MvcResult tripRes = mockMvc.perform(post("/api/v1/agency/trips")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "routeId": "%s",
                                  "vehicleId": "%s",
                                  "driverId": "%s",
                                  "scheduledDepartureAt": "%s"
                                }
                                """.formatted(routeId, vehicleId, driverId, depIso)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("SCHEDULED"))
                .andExpect(jsonPath("$.data.totalSeats").value(12))
                .andReturn();
        String tripId = objectMapper.readTree(tripRes.getResponse().getContentAsString()).path("data").path("id").asText();

        // Public search returns the approved trip and omits private driver/document details
        MvcResult searchRes = mockMvc.perform(get("/api/v1/trips/search")
                        .param("from", "Coimbatore")
                        .param("to", "Ooty")
                        .param("date", tripDate))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value(tripId))
                .andExpect(jsonPath("$.data[0].seats", hasSize(12)))
                .andReturn();
        String publicJson = searchRes.getResponse().getContentAsString();
        assertFalse(publicJson.contains("9500012345"), "Public search must not leak private driver phone");
        assertFalse(publicJson.contains("DL-TN38-"), "Public search must not leak driver license");
        assertFalse(publicJson.contains("RC-SECRET-DOC-"), "Public search must not leak fleet documents");

        // Valid empty search returns empty array []
        mockMvc.perform(get("/api/v1/trips/search")
                        .param("from", "Coimbatore")
                        .param("to", "Madurai")
                        .param("date", tripDate))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));

        // Suspending vehicle removes trip from public search immediately
        mockMvc.perform(post("/api/v1/admin/entities/VEHICLE/" + vehicleId + "/suspend")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"reason":"Safety inspection pending"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.newStatus").value("SUSPENDED"));

        mockMvc.perform(get("/api/v1/trips/search")
                        .param("from", "Coimbatore")
                        .param("to", "Ooty")
                        .param("date", tripDate))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));

        // Reactivating vehicle restores trip to public search
        mockMvc.perform(post("/api/v1/admin/entities/VEHICLE/" + vehicleId + "/reactivate")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"notes":"Inspection passed"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.newStatus").value("APPROVED"));

        mockMvc.perform(get("/api/v1/trips/search")
                        .param("from", "Coimbatore")
                        .param("to", "Ooty")
                        .param("date", tripDate))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)));

        // Admin audit logs record the review history
        MvcResult auditRes = mockMvc.perform(get("/api/v1/admin/audit-logs")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        String auditBody = auditRes.getResponse().getContentAsString();
        assertTrue(auditBody.contains("REQUEST_CORRECTIONS"));
        assertTrue(auditBody.contains("APPROVE"));
        assertTrue(auditBody.contains("SUSPEND"));
        assertTrue(auditBody.contains("REACTIVATE"));
    }

    private String findApprovalId(JsonNode list, String entityType) {
        for (JsonNode node : list) {
            if (entityType.equals(node.path("entityType").asText())) {
                return node.path("id").asText();
            }
        }
        throw new IllegalStateException("Missing approval request for " + entityType);
    }

    private String findApprovalIdForEntity(JsonNode list, String entityId) {
        for (JsonNode node : list) {
            if (entityId.equals(node.path("entityId").asText())) {
                return node.path("id").asText();
            }
        }
        throw new IllegalStateException("Missing approval request for entity " + entityId);
    }
}
