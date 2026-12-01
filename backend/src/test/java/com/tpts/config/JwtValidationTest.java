package com.tpts.config;

import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.JwtException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtValidationTest {
    @Test
    void verifiesSignatureAndSupabaseUserClaims() throws Exception {
        RSAKey allowed = new RSAKeyGenerator(2048).keyID("test").generate();
        RSAKey other = new RSAKeyGenerator(2048).keyID("test").generate();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        byte[] response = new JWKSet(allowed.toPublicJWK()).toString().getBytes(StandardCharsets.UTF_8);
        server.createContext("/jwks", exchange -> {
            try (exchange) {
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, response.length);
                exchange.getResponseBody().write(response);
            }
        });
        server.start();
        try {
            String issuer = "https://transport-test.invalid/auth/v1";
            String subject = UUID.randomUUID().toString();
            Instant expiry = Instant.now().plusSeconds(600);
            var decoder = new ApiSecurity().decoder(issuer, "http://127.0.0.1:" + server.getAddress().getPort() + "/jwks");
            assertThat(decoder.decode(token(allowed, issuer, "authenticated", subject, expiry)).getSubject()).isEqualTo(subject);
            String forged = token(other, issuer, "authenticated", subject, expiry);
            String expired = token(allowed, issuer, "authenticated", subject, Instant.now().minusSeconds(300));
            String wrongAudience = token(allowed, issuer, "anon", subject, expiry);
            String wrongIssuer = token(allowed, issuer + "/unexpected", "authenticated", subject, expiry);
            String wrongSubject = token(allowed, issuer, "authenticated", "anonymous", expiry);
            for (String invalid : new String[] { forged, expired, wrongAudience, wrongIssuer, wrongSubject }) {
                assertThatThrownBy(() -> decoder.decode(invalid)).isInstanceOf(JwtException.class);
            }
        } finally {
            server.stop(0);
        }
    }

    private static String token(RSAKey key, String issuer, String audience, String subject, Instant expiry)
            throws Exception {
        var claims = new JWTClaimsSet.Builder().issuer(issuer).audience(audience).subject(subject)
                .expirationTime(Date.from(expiry)).build();
        var token = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID(key.getKeyID())
                .type(JOSEObjectType.JWT).build(), claims);
        token.sign(new RSASSASigner(key));
        return token.serialize();
    }
}
