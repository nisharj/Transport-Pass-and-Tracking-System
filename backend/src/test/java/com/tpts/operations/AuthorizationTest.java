package com.tpts.operations;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verifyNoInteractions;

import java.util.UUID;

import com.tpts.auth.Profiles;
import com.tpts.config.ApiSecurity;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

@WebMvcTest({FleetController.class, TripController.class})
@Import(ApiSecurity.class)
class AuthorizationTest {
    @Autowired MockMvc mvc;
    @MockitoBean Profiles profiles;
    @MockitoBean JdbcClient db;
    @MockitoBean TripTracking tracking;

    @Test
    void businessEndpointsRequireBearerAuthentication() throws Exception {
        mvc.perform(get("/api/v1/admin/accounts")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/trips").header("Authorization", "Bearer invalid")).andExpect(status().isUnauthorized());
        verifyNoInteractions(db, profiles);
    }

    @Test
    void passengerTokenClaimsCannotGrantAdminOrDriverPrivileges() throws Exception {
        when(profiles.current(any())).thenReturn(new Profiles.Profile(UUID.randomUUID(), "PASSENGER", "", ""));
        mvc.perform(get("/api/v1/admin/accounts").with(jwt().jwt(token -> token.claim("role", "ADMIN"))))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/trips/" + UUID.randomUUID() + "/start")
                .with(jwt().jwt(token -> token.claim("role", "DRIVER")))).andExpect(status().isForbidden());
        verifyNoInteractions(db);
    }

    @Test
    void inactiveProfilesCannotReadTripData() throws Exception {
        when(profiles.current(any())).thenThrow(new ResponseStatusException(HttpStatus.FORBIDDEN));
        mvc.perform(get("/api/v1/trips").with(jwt())).andExpect(status().isForbidden());
        verifyNoInteractions(db);
    }
}
