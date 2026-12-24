package com.loop.backend.security;

import com.loop.backend.config.LoopProperties;
import com.loop.backend.user.RoleName;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.UUID;

@Service
public class JwtService {

    private final LoopProperties properties;
    private final Clock clock;
    private final SecretKey signingKey;

    public JwtService(LoopProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
        String rawSecret = properties.getJwt().getSecret();
        if (rawSecret == null || rawSecret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException(
                    "JWT_SECRET must be configured with at least 32 UTF-8 bytes before starting the backend."
            );
        }
        this.signingKey = Keys.hmacShaKeyFor(rawSecret.getBytes(StandardCharsets.UTF_8));
    }

    public String generateAccessToken(LoopUserDetails user) {
        Instant now = clock.instant();
        Instant expiresAt = now.plusSeconds(properties.getJwt().getAccessExpirationSeconds());
        List<String> roleNames = user.getRoleNames().stream().map(RoleName::name).toList();

        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(user.getId().toString())
                .issuer(properties.getJwt().getIssuer())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .claim("typ", "access")
                .claim("roles", roleNames)
                .signWith(signingKey)
                .compact();
    }

    public Claims parseAccessToken(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(signingKey)
                .requireIssuer(properties.getJwt().getIssuer())
                .clock(() -> Date.from(clock.instant()))
                .build()
                .parseSignedClaims(token)
                .getPayload();

        if (!"access".equals(claims.get("typ", String.class))) {
            throw new IllegalArgumentException("Invalid token type.");
        }
        return claims;
    }

    public long getAccessExpirationSeconds() {
        return properties.getJwt().getAccessExpirationSeconds();
    }
}
