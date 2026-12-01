package com.tpts.auth;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class Profiles {
    private final JdbcClient db;

    public Profiles(JdbcClient db) {
        this.db = db;
    }

    public record Profile(UUID id, String role, String displayName, String institutionId) {
        public void require(String expected) {
            if (!role.equals(expected)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Role is not permitted");
            }
        }
    }

    public Profile current(Jwt jwt) {
        return db.sql("""
                select id, role, display_name, institution_id from public.profiles
                where id = :id and enabled
                """).param("id", UUID.fromString(jwt.getSubject())).query(Profile.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "An active profile is required"));
    }
}
