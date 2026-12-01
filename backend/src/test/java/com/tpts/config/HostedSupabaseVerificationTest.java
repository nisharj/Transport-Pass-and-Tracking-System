package com.tpts.config;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.time.Duration;
import java.util.List;
import java.util.Set;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

@EnabledIfEnvironmentVariable(named = "TP_VERIFY_HOSTED", matches = "true")
class HostedSupabaseVerificationTest {
    private static final Set<String> PROTECTED = Set.of("audit", "boarding", "notifications", "location_history");
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    @Test
    void runtimeConnectionUsesTlsAndLeastPrivilegeRole() throws Exception {
        String url = required("DB_URL");
        assertThat(url).contains("aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres")
                .containsPattern("(?i)[?&]sslmode=(require|verify-full)(&|$)");
        assertThat(required("DB_USERNAME")).isEqualTo("transport_runtime.yziorpbaxcpotvbdvxbi");

        try (Connection connection = DriverManager.getConnection(url, required("DB_USERNAME"), required("DB_PASSWORD"))) {
            try (var statement = connection.createStatement();
                 ResultSet row = statement.executeQuery("""
                         select current_user, current_database(), r.rolsuper, r.rolinherit, r.rolcreaterole,
                                r.rolcreatedb, r.rolcanlogin, r.rolreplication, r.rolbypassrls
                         from pg_roles r where r.rolname = current_user
                         """)) {
                assertThat(row.next()).isTrue();
                assertThat(row.getString(1)).isEqualTo("transport_runtime");
                assertThat(row.getString(2)).isEqualTo("postgres");
                assertThat(row.getBoolean(3)).isFalse();
                assertThat(row.getBoolean(5)).isFalse();
                assertThat(row.getBoolean(6)).isFalse();
                assertThat(row.getBoolean(7)).isTrue();
                assertThat(row.getBoolean(8)).isFalse();
                assertThat(row.getBoolean(9)).isFalse();
            }
            assertBoolean(connection, "select has_schema_privilege(current_user, 'transport', 'USAGE')", true);
            assertCount(connection, "select count(*) from information_schema.tables where table_schema = 'transport'", 14);
            for (String table : PROTECTED) {
                assertBoolean(connection, "select has_table_privilege(current_user, 'transport." + table + "', 'UPDATE')", false);
            }
            assertBoolean(connection, "select has_table_privilege(current_user, 'transport.audit', 'INSERT')", true);
            assertBoolean(connection, "select has_table_privilege(current_user, 'transport.boarding', 'INSERT')", true);
            assertBoolean(connection, "select has_column_privilege(current_user, 'public.profiles', 'role', 'UPDATE')", true);
            assertBoolean(connection, "select has_column_privilege(current_user, 'public.profiles', 'id', 'UPDATE')", false);
            assertBoolean(connection, "select has_table_privilege(current_user, 'public.profiles', 'DELETE')", false);
        }
    }

    @Test
    void hostedJwksUsesAnAcceptedAsymmetricAlgorithm() throws Exception {
        HttpResponse<String> response = get(required("SUPABASE_JWKS_URI"), null);
        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode keys = json.readTree(response.body()).path("keys");
        assertThat(keys.isArray()).isTrue();
        assertThat(keys.size()).isGreaterThan(0);
        for (JsonNode key : keys) {
            assertThat(key.path("alg").asText()).isIn("ES256", "RS256");
            assertThat(key.path("kty").asText()).isIn("EC", "RSA");
        }
    }

    @Test
    void privateStorageBucketIsAvailableToBackendSecret() throws Exception {
        String key = required("SUPABASE_STORAGE_KEY");
        assertThat(key).doesNotStartWith("sb_publishable_");
        HttpResponse<String> response = get(required("SUPABASE_STORAGE_URL") + "/bucket/transport-documents", key);
        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode bucket = json.readTree(response.body());
        assertThat(bucket.path("public").asBoolean()).isFalse();
        assertThat(bucket.path("file_size_limit").asLong()).isEqualTo(5L * 1024 * 1024);
        List<String> types = StreamSupport.stream(bucket.path("allowed_mime_types").spliterator(), false)
                .map(JsonNode::asText).toList();
        assertThat(types).containsExactlyInAnyOrder("application/pdf", "image/jpeg", "image/png");
    }

    private HttpResponse<String> get(String url, String apiKey) throws Exception {
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(15)).GET();
        if (apiKey != null) {
            request.header("apikey", apiKey);
            if (!apiKey.startsWith("sb_secret_")) request.header("Authorization", "Bearer " + apiKey);
        }
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private static void assertBoolean(Connection connection, String sql, boolean expected) throws Exception {
        try (var statement = connection.createStatement(); ResultSet result = statement.executeQuery(sql)) {
            assertThat(result.next()).isTrue();
            assertThat(result.getBoolean(1)).isEqualTo(expected);
        }
    }

    private static void assertCount(Connection connection, String sql, int expected) throws Exception {
        try (var statement = connection.createStatement(); ResultSet result = statement.executeQuery(sql)) {
            assertThat(result.next()).isTrue();
            assertThat(result.getInt(1)).isEqualTo(expected);
        }
    }

    private static String required(String name) {
        String value = System.getenv(name);
        assertThat(value).as(name + " must be configured").isNotBlank();
        return value;
    }
}
