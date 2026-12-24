package com.loop.backend;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.IOException;
import java.io.UncheckedIOException;

@SpringBootTest
@ActiveProfiles("dev")
public abstract class AbstractPostgresIntegrationTest {

    private static final EmbeddedPostgres EMBEDDED_POSTGRES = startPostgresIfNeeded();

    private static EmbeddedPostgres startPostgresIfNeeded() {
        String externalUrl = System.getenv("LOOP_TEST_DB_URL");
        if (externalUrl != null && !externalUrl.isBlank()) {
            return null;
        }
        try {
            return EmbeddedPostgres.builder().start();
        } catch (IOException ex) {
            throw new UncheckedIOException("Failed to start embedded PostgreSQL for tests.", ex);
        }
    }

    @DynamicPropertySource
    static void registerDatasourceProperties(DynamicPropertyRegistry registry) {
        if (EMBEDDED_POSTGRES != null) {
            String jdbcUrl = EMBEDDED_POSTGRES.getJdbcUrl("postgres", "postgres");
            registry.add("spring.datasource.url", () -> jdbcUrl);
            registry.add("spring.datasource.username", () -> "postgres");
            registry.add("spring.datasource.password", () -> "postgres");
        } else {
            registry.add("spring.datasource.url", () -> System.getenv("LOOP_TEST_DB_URL"));
            registry.add("spring.datasource.username", () -> System.getenv().getOrDefault("LOOP_TEST_DB_USER", "postgres"));
            registry.add("spring.datasource.password", () -> System.getenv().getOrDefault("LOOP_TEST_DB_PASSWORD", ""));
        }

        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
        registry.add("spring.flyway.enabled", () -> "true");
        registry.add("loop.jwt.secret", () -> "test-only-loop-jwt-signing-secret-must-exceed-32-bytes");
        registry.add("loop.otp.dev-expose-hint", () -> "true");
        registry.add("loop.otp.resend-cooldown-seconds", () -> "2");
        registry.add("loop.dev-admin.enabled", () -> "true");
        registry.add("loop.dev-admin.email", () -> "admin@loop.test");
        registry.add("loop.dev-admin.password", () -> "AdminLoop@2026!");
    }
}
