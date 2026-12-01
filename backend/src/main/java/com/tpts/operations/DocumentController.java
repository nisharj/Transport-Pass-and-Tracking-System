package com.tpts.operations;

import java.io.IOException;
import java.net.URI;
import java.time.Duration;
import java.util.Arrays;
import java.util.Map;
import java.util.UUID;

import com.fasterxml.jackson.databind.JsonNode;
import com.tpts.auth.Profiles;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
public class DocumentController {
    private static final String BUCKET = "transport-documents";
    private final JdbcClient db;
    private final Profiles profiles;
    private final RestClient storage;
    private final String storageUrl;

    public DocumentController(JdbcClient db, Profiles profiles, @Value("${app.storage.url:}") String url,
            @Value("${app.storage.key:}") String key) {
        this.db = db;
        this.profiles = profiles;
        this.storageUrl = url.replaceAll("/+$", "");

        if (key.startsWith("sb_publishable_")) {
            throw new IllegalStateException("Private document storage requires a server-side secret key");
        }

        if (url.isBlank() || key.isBlank()) {
            this.storage = null;
        } else {
            var factory = new SimpleClientHttpRequestFactory();
            factory.setConnectTimeout(Duration.ofSeconds(5));
            factory.setReadTimeout(Duration.ofSeconds(15));
            var builder = RestClient.builder().baseUrl(storageUrl)
                    .requestFactory(factory).defaultHeader("apikey", key);
            if (!key.startsWith("sb_secret_")) {
                builder.defaultHeader("Authorization", "Bearer " + key);
            }
            this.storage = builder.build();
        }
    }

    @PostMapping(value = "/driver-request/document", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    Object driverDocument(@AuthenticationPrincipal Jwt jwt, @RequestParam MultipartFile file) throws IOException {
        var account = profiles.current(jwt);
        account.require("PASSENGER");
        return upload(account.id(), null, file);
    }

    @PostMapping(value = "/payments/{id}/document", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    Object paymentDocument(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
            @RequestParam MultipartFile file) throws IOException {
        var account = profiles.current(jwt);
        account.require("PASSENGER");
        return upload(account.id(), id, file);
    }

    @GetMapping("/documents/{id}")
    Object download(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        var account = profiles.current(jwt);
        boolean authorized = db.sql("""
                select exists(select 1 from transport.documents
                    where id = :id and (owner_id = :owner or :role = 'ADMIN'))
                """).param("id", id).param("owner", account.id()).param("role", account.role())
                .query(Boolean.class).single();
        if (!authorized) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Document unavailable");
        }
        try {
            JsonNode response = storage().post().uri("/object/sign/" + BUCKET + "/" + id)
                    .contentType(MediaType.APPLICATION_JSON).body(Map.of("expiresIn", 60)).retrieve()
                    .body(JsonNode.class);
            String path = response == null ? "" : response.path("signedURL").asText();

            if (!path.startsWith("/object/sign/" + BUCKET + "/" + id + "?")) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "Document service returned an invalid download");
            }
            return Map.of("url", URI.create(storageUrl + path + "&download=true"));
        } catch (RestClientException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unable to sign a document download");
        }
    }

    private Object upload(UUID owner, UUID payment, MultipartFile file) throws IOException {
        RestClient client = storage();

        if (file.isEmpty() || file.getSize() > 5 * 1024 * 1024) {
            throw PassController.bad("Select a file no larger than 5 MB");
        }
        byte[] contents = file.getBytes();
        String type = fileType(contents);
        JdbcClient.StatementSpec insert;

        if (payment == null) {
            insert = db.sql("""
                    insert into transport.documents(owner_id, driver_id, media_type, size_bytes)
                    select :owner, profile_id, :type, :size from transport.driver_requests
                    where profile_id = :owner and approved_at is null for update
                    returning id
                    """);
        } else {
            insert = db.sql("""
                    insert into transport.documents(owner_id, payment_id, media_type, size_bytes)
                    select :owner, p.id, :type, :size from transport.payments p
                    join transport.applications a on a.id = p.application_id and a.passenger_id = :owner
                    where p.id = :payment and p.status = 'SUBMITTED' for update of p
                    returning id
                    """).param("payment", payment);
        }
        UUID document = insert.param("owner", owner).param("type", type).param("size", contents.length)
                .query(UUID.class).optional()
                .orElseThrow(() -> PassController.conflict("This record cannot receive a document"));
        try {
            client.post().uri("/object/" + BUCKET + "/" + document)
                    .contentType(MediaType.parseMediaType(type)).body(contents).retrieve().toBodilessEntity();
        } catch (RestClientException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Document upload failed");
        }
        return Map.of("id", document);
    }

    private RestClient storage() {
        if (storage == null) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Private document storage is not configured");
        }
        return storage;
    }

    private static String fileType(byte[] contents) {
        if (startsWith(contents, new byte[] { 37, 80, 68, 70, 45 })) {
            return "application/pdf";
        }
        if (startsWith(contents, new byte[] { (byte) 0xff, (byte) 0xd8, (byte) 0xff })) {
            return "image/jpeg";
        }
        if (startsWith(contents, new byte[] { (byte) 0x89, 80, 78, 71, 13, 10, 26, 10 })) {
            return "image/png";
        }
        throw PassController.bad("Select a PDF, JPEG or PNG file");
    }

    private static boolean startsWith(byte[] contents, byte[] header) {
        return contents.length >= header.length && Arrays.equals(contents, 0, header.length, header, 0, header.length);
    }
}
