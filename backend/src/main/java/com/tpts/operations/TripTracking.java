package com.tpts.operations;

import java.time.OffsetDateTime;
import java.util.UUID;

import com.tpts.auth.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.server.ResponseStatusException;

@Service
public class TripTracking {
    static final String ELIGIBLE = """
            exists (select 1 from transport.passes pass join transport.applications a on a.id = pass.application_id
                where a.passenger_id = :user and a.route_id = t.route_id and pass.status = 'ACTIVE'
                and (now() at time zone 'Asia/Kolkata')::date between a.valid_from and a.valid_until)
            """;
    private final JdbcClient db;
    private final Profiles profiles;
    private final SimpMessagingTemplate messages;

    public TripTracking(JdbcClient db, Profiles profiles, SimpMessagingTemplate messages) {
        this.db = db;
        this.profiles = profiles;
        this.messages = messages;
    }

    public record Position(Double latitude, Double longitude, OffsetDateTime recorded_at, OffsetDateTime received_at,
            boolean stale) {
    }

    record PositionUpdated(UUID tripId) {
    }

    public Position position(Jwt jwt, UUID id) {
        var profile = profiles.current(jwt);
        return db.sql("""
                select l.latitude, l.longitude, l.recorded_at, l.received_at,
                    coalesce(l.received_at < now() - interval '30 seconds', true) as stale
                from transport.trips t join public.profiles d on d.id = t.driver_id and d.enabled
                left join transport.locations l on l.trip_id = t.id
                where t.id = :id and t.status = 'ACTIVE' and (
                    :role = 'ADMIN' or (:role = 'DRIVER' and t.driver_id = :user)
                    or (:role = 'PASSENGER' and
                """ + ELIGIBLE + "))").param("id", id).param("role", profile.role()).param("user", profile.id())
                .query(Position.class).optional().orElseThrow(
                        () -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Trip is unavailable to this account"));
    }

    @Scheduled(cron = "${app.gps.cleanup-cron:0 12 3 * * *}", zone = "Asia/Kolkata")
    void expireLocations() {
        db.sql("delete from transport.location_history where received_at < now() - interval '7 days'").update();
        db.sql("delete from transport.locations where received_at < now() - interval '1 day'").update();
    }

    @TransactionalEventListener
    void publish(PositionUpdated update) {
        messages.convertAndSend("/topic/trips/" + update.tripId() + "/location", "updated");
    }
}
