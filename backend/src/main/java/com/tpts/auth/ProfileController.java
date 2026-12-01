package com.tpts.auth;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/me")
public class ProfileController {
    private final Profiles profiles;
    private final JdbcClient db;

    public ProfileController(Profiles profiles, JdbcClient db) {
        this.profiles = profiles;
        this.db = db;
    }

    public record ProfileUpdate(String displayName, String institutionId) {}

    @GetMapping
    Profiles.Profile current(@AuthenticationPrincipal Jwt jwt) {
        return profiles.current(jwt);
    }

    @PatchMapping
    Profiles.Profile update(@AuthenticationPrincipal Jwt jwt, @RequestBody ProfileUpdate update) {
        Profiles.Profile profile = profiles.current(jwt);
        if (update.displayName() == null || update.displayName().isBlank() || update.displayName().length() > 100
                || update.institutionId() == null || update.institutionId().length() > 60) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a name and a valid institution ID");
        }
        db.sql("""
                update public.profiles set display_name = :name, institution_id = :institutionId
                where id = :id and enabled
                """).param("name", update.displayName().trim()).param("institutionId", update.institutionId().trim())
                .param("id", profile.id()).update();
        return profiles.current(jwt);
    }
}
