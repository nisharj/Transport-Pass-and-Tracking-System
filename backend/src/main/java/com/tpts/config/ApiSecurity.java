package com.tpts.config;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
public class ApiSecurity {
    @Bean
    SecurityFilterChain apiFilterChain(HttpSecurity http, JwtDecoder decoder,
            @Value("${app.allowed-origins:http://localhost:5173}") String origins,
            @Value("${APP_API_DOCS_ENABLED:false}") boolean docsEnabled) throws Exception {
        CorsConfiguration cors = new CorsConfiguration();
        cors.setAllowedOrigins(Arrays.stream(origins.split(",")).map(String::trim).toList());
        cors.setAllowedMethods(List.of("GET", "POST", "PATCH", "OPTIONS"));
        cors.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cors);

        return http.cors(configuration -> configuration.configurationSource(source))
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(requests -> {
                    requests.dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ERROR).permitAll()
                            .requestMatchers(HttpMethod.GET, "/api/health", "/ws").permitAll()
                            .requestMatchers("/api/v1/**").authenticated();
                    if (docsEnabled) {
                        requests.requestMatchers(HttpMethod.GET, "/swagger-ui.html", "/swagger-ui/**",
                                "/v3/api-docs", "/v3/api-docs/**").permitAll();
                    }
                    requests.anyRequest().denyAll();
                })
                .oauth2ResourceServer(server -> server.jwt(jwt -> jwt.decoder(decoder)))
                .build();
    }

    @Bean
    JwtDecoder decoder(@Value("${app.issuer:}") String issuer, @Value("${app.jwks-uri:}") String jwksUri) {
        if (issuer.isBlank()) {
            return token -> {
                throw new BadJwtException("Authentication is unconfigured");
            };
        }
        String uri = jwksUri.isBlank() ? issuer + "/.well-known/jwks.json" : jwksUri;
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(uri)
                .jwsAlgorithms(
                        algorithms -> algorithms.addAll(List.of(SignatureAlgorithm.ES256, SignatureAlgorithm.RS256)))
                .build();
        decoder.setJwtValidator(
                new DelegatingOAuth2TokenValidator<>(JwtValidators.createDefaultWithIssuer(issuer), jwt -> {
                    try {
                        UUID.fromString(jwt.getSubject());
                        if (jwt.getExpiresAt() != null && jwt.getAudience() != null
                                && jwt.getAudience().contains("authenticated")
                                && !Boolean.TRUE.equals(jwt.getClaimAsBoolean("is_anonymous"))) {
                            return OAuth2TokenValidatorResult.success();
                        }
                    } catch (IllegalArgumentException | NullPointerException ignored) {
                        // Reject malformed subjects and claims.
                    }

                    return OAuth2TokenValidatorResult
                            .failure(new OAuth2Error("invalid_token", "Invalid user claims", null));
                }));
        return decoder;
    }
}
