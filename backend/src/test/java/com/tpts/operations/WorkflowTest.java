package com.tpts.operations;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "TP_TEST_POSTGRES", matches = "true")
class WorkflowTest {
    private static final String ADMIN = "b0000000-0000-0000-0000-000000000001";
    private static final String DRIVER = "b0000000-0000-0000-0000-000000000002";
    private static final String PASSENGER = "b0000000-0000-0000-0000-000000000003";
    private static final String OTHER = "b0000000-0000-0000-0000-000000000004";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired SimpMessagingTemplate updates;
    @LocalServerPort int port;
    @MockitoBean JwtDecoder decoder;
    private static HttpServer storage;

    @DynamicPropertySource
    static void storageConfiguration(DynamicPropertyRegistry properties) throws IOException {
        storage = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        storage.createContext("/storage/v1/object/", exchange -> {
            try (exchange) {
                if (!"storage-test-key".equals(exchange.getRequestHeaders().getFirst("apikey"))) {
                    exchange.sendResponseHeaders(401, -1);
                    return;
                }
                exchange.getRequestBody().readAllBytes();
                String path = exchange.getRequestURI().getPath().substring("/storage/v1".length());
                if (path.startsWith("/object/sign/")) {
                    byte[] json = ("{\"signedURL\":\"" + path + "?token=test\"}").getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().set("Content-Type", "application/json");
                    exchange.sendResponseHeaders(200, json.length);
                    exchange.getResponseBody().write(json);
                } else {
                    exchange.sendResponseHeaders(200, -1);
                }
            }
        });
        storage.start();
        properties.add("app.storage.url", () -> "http://127.0.0.1:" + storage.getAddress().getPort() + "/storage/v1");
        properties.add("app.storage.key", () -> "storage-test-key");
    }

    @AfterAll
    static void stopStorage() {
        if (storage != null) storage.stop(0);
    }

    @Test
    void manualPaymentPassTripBoardingAndTracking() throws Exception {
        String route = getData("/routes", PASSENGER).get(0).get("id").asText();
        String stop = getData("/routes/" + route + "/stops", PASSENGER).get(0).get("id").asText();
        String vehicle = getData("/admin/vehicles", ADMIN).get(0).get("id").asText();
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Kolkata"));

        submit("/driver-request", DRIVER, Map.of("licenceReference", "DEMO-LICENCE"), 200);
        submit("/admin/drivers/" + DRIVER + "/approve", ADMIN, Map.of(), 200);
        String application = submit("/pass-applications", PASSENGER,
                Map.of("routeId", route, "stopId", stop, "validFrom", today, "validUntil", today.plusDays(14)), 201)
                .get("id").asText();
        submit("/admin/applications/" + application + "/approve", ADMIN, Map.of("feeMinor", 15000), 200);
        assertThat(getData("/passes/me", PASSENGER)).isEmpty();
        submit("/payments", OTHER, Map.of("applicationId", application, "reference", "FORBIDDEN"), 409);
        String payment = submit("/payments", PASSENGER, Map.of("applicationId", application, "reference", "DEMO-01"), 201)
                .get("id").asText();
        verifyPaymentAttachment(payment);
        submit("/admin/payments/" + payment + "/verify", ADMIN, Map.of(), 200);
        String pass = getData("/passes/me", PASSENGER).get(0).get("id").asText();
        submit("/passes/" + pass + "/token", OTHER, Map.of(), 409);
        String token = submit("/passes/" + pass + "/token", PASSENGER, Map.of(), 200).get("token").asText();
        OffsetDateTime departure = OffsetDateTime.now().plusHours(1);
        String trip = submit("/admin/trips", ADMIN, Map.of("routeId", route, "driverId", DRIVER, "vehicleId", vehicle,
                "scheduledAt", departure, "direction", "PICKUP"), 200).get("id").asText();
        submit("/admin/trips", ADMIN, Map.of("routeId", route, "driverId", DRIVER, "vehicleId", vehicle,
                "scheduledAt", departure.plusMinutes(30), "direction", "DROPOFF"), 409);
        String tripPath = "/trips/" + trip;
        submit(tripPath + "/start", PASSENGER, Map.of(), 403);
        submit(tripPath + "/start", DRIVER, Map.of(), 200);

        Map<String, Object> point = Map.of("latitude", 13.04, "longitude", 80.22,
                "accuracy", 20, "recordedAt", OffsetDateTime.now());
        submit(tripPath + "/location", OTHER, point, 403);
        submit(tripPath + "/location", DRIVER, point, 200);
        assertThat(getData(tripPath + "/location", PASSENGER).get("latitude").asDouble()).isEqualTo(13.04);
        mvc.perform(get("/api/v1" + tripPath + "/location").with(as(OTHER))).andExpect(status().isForbidden());

        verifySocket(trip);

        try (var pool = Executors.newFixedThreadPool(2)) {
            var first = pool.submit(() -> scan(tripPath, token));
            var second = pool.submit(() -> scan(tripPath, token));
            assertThat(new int[] { first.get(), second.get() }).containsExactlyInAnyOrder(200, 409);
        }
        assertThat(getData("/trips/history", PASSENGER)).hasSize(1);
        assertThat(getData("/trips/history", OTHER)).isEmpty();
        assertThat(getData("/admin/reports", ADMIN).get("revenue_minor").asLong()).isEqualTo(15000);
        submit(tripPath + "/end", DRIVER, Map.of(), 200);
        submit(tripPath + "/location", DRIVER, point, 403);
        submit(tripPath + "/boarding", DRIVER, Map.of("token", token), 403);
        mvc.perform(get("/api/v1" + tripPath + "/location").with(as(PASSENGER))).andExpect(status().isForbidden());
    }

    private void verifyPaymentAttachment(String payment) throws Exception {
        String upload = "/api/v1/payments/" + payment + "/document";
        var invalid = new MockMultipartFile("file", "test.pdf", "application/pdf", new byte[] {1, 2, 3});
        var valid = new MockMultipartFile("file", "test.pdf", "application/pdf",
                "%PDF-1.7\n".getBytes(StandardCharsets.US_ASCII));
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart(upload)
                .file(invalid).with(as(PASSENGER))).andExpect(status().isBadRequest());
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart(upload)
                .file(valid).with(as(OTHER))).andExpect(status().isConflict());
        byte[] result = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart(upload)
                .file(valid).with(as(PASSENGER))).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsByteArray();
        String id = json.readTree(result).get("id").asText();
        mvc.perform(get("/api/v1/documents/" + id).with(as(OTHER))).andExpect(status().isNotFound());
        assertThat(getData("/documents/" + id, ADMIN).get("url").asText())
                .endsWith("/storage/v1/object/sign/transport-documents/" + id + "?token=test&download=true");
    }

    private void verifySocket(String trip) throws Exception {
        String destination = "/topic/trips/" + trip + "/location";
        try (HttpClient client = HttpClient.newHttpClient()) {
            Frames permitted = new Frames();
            Frames unrelated = new Frames();
            WebSocket subscriber = socket(client, PASSENGER, permitted);
            WebSocket denied = socket(client, OTHER, unrelated);
            try {
                subscriber.sendText("SUBSCRIBE\nid:location\ndestination:" + destination + "\n\n\0", true).join();
                denied.sendText("SUBSCRIBE\nid:location\ndestination:" + destination + "\n\n\0", true).join();
                assertThat(unrelated.messages.poll(5, TimeUnit.SECONDS)).startsWith("ERROR");
                String message = null;
                for (int attempt = 0; attempt < 20 && message == null; attempt++) {
                    updates.convertAndSend(destination, "updated");
                    message = permitted.messages.poll(200, TimeUnit.MILLISECONDS);
                }
                assertThat(message).startsWith("MESSAGE").contains("updated");
                subscriber.sendText("SEND\ndestination:" + destination + "\n\nclient-broadcast\0", true).join();
                boolean deniedBroadcast = false;
                for (int attempt = 0; attempt < 5 && !deniedBroadcast; attempt++) {
                    String frame = permitted.messages.poll(1, TimeUnit.SECONDS);
                    deniedBroadcast = frame != null && frame.startsWith("ERROR");
                    assertThat(frame).doesNotContain("client-broadcast");
                }
                assertThat(deniedBroadcast).isTrue();
            } finally {
                subscriber.abort();
                denied.abort();
            }
        }
    }

    private WebSocket socket(HttpClient client, String account, Frames listener) throws Exception {
        String credential = "fixture-" + account;
        when(decoder.decode(credential)).thenReturn(Jwt.withTokenValue(credential).header("alg", "RS256")
                .subject(account).issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(300)).build());
        WebSocket socket = client.newWebSocketBuilder().subprotocols("v12.stomp")
                .buildAsync(URI.create("ws://127.0.0.1:" + port + "/ws"), listener).get(5, TimeUnit.SECONDS);
        socket.sendText("CONNECT\naccept-version:1.2\nhost:localhost\nAuthorization:Bearer " + credential + "\n\n\0", true).join();
        assertThat(listener.messages.poll(5, TimeUnit.SECONDS)).startsWith("CONNECTED");
        return socket;
    }

    private static class Frames implements WebSocket.Listener {
        final LinkedBlockingQueue<String> messages = new LinkedBlockingQueue<>();
        final StringBuilder fragments = new StringBuilder();

        @Override
        public java.util.concurrent.CompletionStage<?> onText(WebSocket socket, CharSequence data, boolean last) {
            fragments.append(data);
            if (last) {
                messages.add(fragments.toString());
                fragments.setLength(0);
            }
            socket.request(1);
            return null;
        }
    }

    private int scan(String path, String token) throws Exception {
        return mvc.perform(post("/api/v1" + path + "/boarding").with(as(DRIVER)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(Map.of("token", token)))).andReturn().getResponse().getStatus();
    }

    private JsonNode getData(String path, String user) throws Exception {
        byte[] body = mvc.perform(get("/api/v1" + path).with(as(user))).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        return json.readTree(body);
    }

    private JsonNode submit(String path, String user, Map<String, ?> body, int expected) throws Exception {
        byte[] data = mvc.perform(post("/api/v1" + path).with(as(user)).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsBytes(body))).andExpect(status().is(expected))
                .andReturn().getResponse().getContentAsByteArray();
        return json.readTree(data);
    }

    private static RequestPostProcessor as(String id) {
        return jwt().jwt(token -> token.subject(id));
    }
}
