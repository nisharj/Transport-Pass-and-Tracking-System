package com.tpts.operations;

import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.tpts.auth.Profiles;
import static com.tpts.operations.PassController.bad;
import static com.tpts.operations.PassController.conflict;

@RestController
@RequestMapping("/api/v1/trips")
public class TripController {
    private final JdbcClient db;
    private final Profiles profiles;
    private final TripTracking tracking;
    private final ApplicationEventPublisher events;

    public TripController(JdbcClient db, Profiles profiles, TripTracking tracking, ApplicationEventPublisher events) {
        this.db = db;
        this.profiles = profiles;
        this.tracking = tracking;
        this.events = events;
    }

    public record Scan(String token) {
    }

    public record Location(Double latitude, Double longitude, Double accuracy, OffsetDateTime recordedAt) {
    }

    public record ActiveTrip(UUID routeId, int capacity) {
    }

    @GetMapping
    Object trips(@AuthenticationPrincipal Jwt jwt) {
        var profile = profiles.current(jwt);
        return db.sql("""
                select t.id, r.name as route, v.registration, t.direction, t.status, t.scheduled_at,
                    (select count(*) from transport.boarding b where b.trip_id = t.id) as boarded
                from transport.trips t join transport.routes r on r.id = t.route_id
                join transport.vehicles v on v.id = t.vehicle_id
                where :role = 'ADMIN' or (:role = 'DRIVER' and t.driver_id = :user)
                or (:role = 'PASSENGER' and t.status = 'ACTIVE' and
                """ + TripTracking.ELIGIBLE + """
                )
                order by (t.status = 'ACTIVE') desc, (t.status = 'SCHEDULED') desc, t.scheduled_at desc limit 100
                """).param("role", profile.role()).param("user", profile.id()).query().listOfRows();
    }

    @PostMapping("/{id}/start")
    void start(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        var profile = profiles.current(jwt);
        profile.require("DRIVER");
        int updated = db
                .sql("""
                        update transport.trips t set status = 'ACTIVE', started_at = now()
                        where t.id = :id and t.driver_id = :user and t.status = 'SCHEDULED'
                        and exists (select 1 from transport.routes r where r.id = t.route_id and r.active)
                        and exists (select 1 from transport.vehicles v where v.id = t.vehicle_id and v.active)
                        and exists (select 1 from transport.driver_requests d where d.profile_id = :user and d.approved_at is not null)
                        """)
                .param("id", id).param("user", profile.id()).update();
        if (updated != 1) {
            throw conflict("This scheduled trip cannot be started");
        }
    }

    @PostMapping("/{id}/end")
    @Transactional
    void end(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        lockTrip(jwt, id);
        db.sql("update transport.trips set status = 'COMPLETED', ended_at = now() where id = :id").param("id", id)
                .update();
        db.sql("delete from transport.locations where trip_id = :id").param("id", id).update();
    }

    @PostMapping("/{id}/boarding")
    @Transactional
    Object board(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody Scan scan) {
        ActiveTrip trip = lockTrip(jwt, id);
        if (scan.token() == null || scan.token().length() != 72) {
            throw bad("Scan a valid transport pass");
        }
        long count = db.sql("select count(*) from transport.boarding where trip_id = :id")
                .param("id", id).query(Long.class).single();
        if (count >= trip.capacity()) {
            throw conflict("Vehicle boarding capacity reached");
        }
        return db.sql("""
                insert into transport.boarding(trip_id, pass_id, passenger_id)
                select :trip, p.id, a.passenger_id
                from transport.passes p join transport.applications a on a.id = p.application_id
                join public.profiles passenger on passenger.id = a.passenger_id and passenger.enabled
                where p.token_hash = :hash and p.status = 'ACTIVE' and a.route_id = :route
                and (now() at time zone 'Asia/Kolkata')::date between a.valid_from and a.valid_until
                for update of p
                on conflict do nothing returning scanned_at
                """).param("trip", id).param("route", trip.routeId())
                .param("hash", PassController.tokenHash(scan.token()))
                .query(OffsetDateTime.class).optional().map(time -> Map.of("boarded", count + 1, "scannedAt", time))
                .orElseThrow(() -> conflict("Pass is invalid for this trip or already boarded"));
    }

    @GetMapping("/{id}/boarding")
    Object roster(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        var profile = profiles.current(jwt);
        if (profile.role().equals("PASSENGER")) {
            throw forbidden();
        }
        return db.sql("""
                select p.display_name as passenger, b.scanned_at from transport.boarding b
                join transport.trips t on t.id = b.trip_id join public.profiles p on p.id = b.passenger_id
                where t.id = :id and (:role = 'ADMIN' or t.driver_id = :user) order by b.scanned_at limit 200
                """).param("id", id).param("user", profile.id()).param("role", profile.role()).query().listOfRows();
    }

    @GetMapping("/history")
    Object history(@AuthenticationPrincipal Jwt jwt) {
        var profile = profiles.current(jwt);
        profile.require("PASSENGER");
        return db.sql("""
                select t.id, r.name as route, t.direction, b.scanned_at from transport.boarding b
                join transport.trips t on t.id = b.trip_id join transport.routes r on r.id = t.route_id
                where b.passenger_id = :user order by b.scanned_at desc limit 100
                """).param("user", profile.id()).query().listOfRows();
    }

    @PostMapping("/{id}/location")
    @Transactional
    void location(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody Location point) {
        lockTrip(jwt, id);
        OffsetDateTime now = OffsetDateTime.now();
        if (point.latitude() == null || point.longitude() == null || point.accuracy() == null
                || point.recordedAt() == null
                || !Double.isFinite(point.latitude()) || !Double.isFinite(point.longitude())
                || !Double.isFinite(point.accuracy())
                || Math.abs(point.latitude()) > 90 || Math.abs(point.longitude()) > 180 || point.accuracy() < 0
                || point.accuracy() > 1500 || point.recordedAt().isBefore(now.minusMinutes(2))
                || point.recordedAt().isAfter(now.plusSeconds(10))) {
            throw bad("Location is invalid, stale or too imprecise");
        }
        int updated = db.sql("""
                insert into transport.locations(trip_id, latitude, longitude, recorded_at)
                values (:id, :lat, :lon, :time)
                on conflict (trip_id) do update set latitude = excluded.latitude, longitude = excluded.longitude,
                    recorded_at = excluded.recorded_at, received_at = now()
                where transport.locations.recorded_at < excluded.recorded_at
                and transport.locations.received_at <= now() - interval '8 seconds'
                """).param("id", id).param("lat", point.latitude()).param("lon", point.longitude())
                .param("time", point.recordedAt()).update();
        if (updated == 1) {
            db.sql("""
                    insert into transport.location_history(trip_id, recorded_at, latitude, longitude)
                    select trip_id, recorded_at, latitude, longitude from transport.locations
                    where trip_id = :id and not exists (
                        select 1 from transport.location_history
                        where trip_id = :id and received_at > now() - interval '60 seconds'
                    )
                    """).param("id", id).update();
            events.publishEvent(new TripTracking.PositionUpdated(id));
        }
    }

    @GetMapping("/{id}/location")
    Object location(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return tracking.position(jwt, id);
    }

    private ActiveTrip lockTrip(Jwt jwt, UUID id) {
        var profile = profiles.current(jwt);
        profile.require("DRIVER");
        return db.sql("""
                select t.route_id, v.capacity from transport.trips t join transport.vehicles v on v.id = t.vehicle_id
                join transport.driver_requests d on d.profile_id = t.driver_id and d.approved_at is not null
                where t.id = :id and t.driver_id = :user and t.status = 'ACTIVE' for update of t
                """).param("id", id).param("user", profile.id()).query(ActiveTrip.class).optional()
                .orElseThrow(TripController::forbidden);
    }

    private static ResponseStatusException forbidden() {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, "Trip is unavailable to this account");
    }
}
