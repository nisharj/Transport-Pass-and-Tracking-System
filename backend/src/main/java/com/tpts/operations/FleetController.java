package com.tpts.operations;

import java.time.OffsetDateTime;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.LocalTime;
import java.util.Map;
import java.util.UUID;
import java.util.Locale;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import com.tpts.auth.Profiles;
import static com.tpts.operations.PassController.bad;
import static com.tpts.operations.PassController.conflict;

@RestController
@RequestMapping("/api/v1")
public class FleetController {
    private final JdbcClient db;
    private final Profiles profiles;

    public FleetController(JdbcClient db, Profiles profiles) {
        this.db = db;
        this.profiles = profiles;
    }

    public record Route(String code, String name, boolean active) {
    }

    public record Stop(String name, Integer sequence, LocalTime pickup, LocalTime dropoff) {
    }

    public record Vehicle(String registration, Integer capacity, boolean active) {
    }

    public record DriverRequest(String licenceReference) {
    }

    public record Announcement(String audience, String message) {
    }

    public record Trip(UUID routeId, UUID driverId, UUID vehicleId, OffsetDateTime scheduledAt,
            OffsetDateTime plannedEnd, String direction) {
    }

    @GetMapping("/admin/routes")
    Object routes(@AuthenticationPrincipal Jwt jwt) {
        admin(jwt);
        return db.sql("select id, code, name, active from transport.routes order by code limit 200").query()
                .listOfRows();
    }

    @PostMapping("/admin/routes")
    Object route(@AuthenticationPrincipal Jwt jwt, @RequestBody Route route) {
        admin(jwt);
        return Map.of("id", db.sql("insert into transport.routes(code, name) values (:code, :name) returning id")
                .param("code", text(route.code(), 20).toUpperCase(Locale.ROOT))
                .param("name", text(route.name(), 100)).query(UUID.class).single());
    }

    @PatchMapping("/admin/routes/{id}")
    void editRoute(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody Route route) {
        admin(jwt);
        changed(db.sql("update transport.routes set code = :code, name = :name, active = :active where id = :id")
                .param("code", text(route.code(), 20).toUpperCase(Locale.ROOT)).param("name", text(route.name(), 100))
                .param("active", route.active()).param("id", id).update());
    }

    @PostMapping("/admin/routes/{id}/stops")
    void stop(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody Stop stop) {
        admin(jwt);
        if (stop.sequence() == null || stop.sequence() < 1) {
            throw bad("Enter a positive stop sequence");
        }
        db.sql("""
                insert into transport.stops(route_id, name, sequence, pickup, dropoff)
                values (:id, :name, :sequence, :pickup, :dropoff)
                """).param("id", id).param("name", text(stop.name(), 100)).param("sequence", stop.sequence())
                .param("pickup", stop.pickup(), java.sql.Types.TIME)
                .param("dropoff", stop.dropoff(), java.sql.Types.TIME).update();
    }

    @GetMapping("/admin/vehicles")
    Object vehicles(@AuthenticationPrincipal Jwt jwt) {
        admin(jwt);
        return db.sql(
                "select id, registration, capacity, active from transport.vehicles order by registration limit 200")
                .query().listOfRows();
    }

    @PostMapping("/admin/vehicles")
    void vehicle(@AuthenticationPrincipal Jwt jwt, @RequestBody Vehicle vehicle) {
        admin(jwt);
        db.sql("insert into transport.vehicles(registration, capacity) values (:registration, :capacity)")
                .param("registration", text(vehicle.registration(), 30).toUpperCase(Locale.ROOT))
                .param("capacity", capacity(vehicle)).update();
    }

    @PatchMapping("/admin/vehicles/{id}")
    void editVehicle(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody Vehicle vehicle) {
        admin(jwt);
        changed(db.sql("""
                update transport.vehicles set registration = :registration, capacity = :capacity, active = :active
                where id = :id
                """).param("registration", text(vehicle.registration(), 30).toUpperCase(Locale.ROOT))
                .param("capacity", capacity(vehicle)).param("active", vehicle.active()).param("id", id).update());
    }

    @PostMapping("/driver-request")
    void requestDriver(@AuthenticationPrincipal Jwt jwt, @RequestBody DriverRequest request) {
        var profile = profiles.current(jwt);
        profile.require("PASSENGER");
        db.sql("insert into transport.driver_requests(profile_id, licence_reference) values (:id, :reference)")
                .param("id", profile.id()).param("reference", text(request.licenceReference(), 80)).update();
    }

    @GetMapping("/driver-request")
    Object driverStatus(@AuthenticationPrincipal Jwt jwt) {
        return db.sql("""
                select r.requested_at, r.approved_at, f.id as document_id from transport.driver_requests r
                left join transport.documents f on f.driver_id = r.profile_id where r.profile_id = :id
                """).param("id", profiles.current(jwt).id()).query().listOfRows();
    }

    @GetMapping("/admin/drivers")
    Object drivers(@AuthenticationPrincipal Jwt jwt) {
        admin(jwt);
        return db.sql("""
                select p.id, p.display_name, p.enabled, d.licence_reference, d.approved_at, f.id as document_id
                from transport.driver_requests d join public.profiles p on p.id = d.profile_id
                left join transport.documents f on f.driver_id = d.profile_id
                order by d.requested_at desc limit 200
                """).query().listOfRows();
    }

    @PostMapping("/admin/drivers/{id}/approve")
    @Transactional
    void approveDriver(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        var actor = admin(jwt);
        changed(db
                .sql("""
                        update public.profiles p set role = 'DRIVER' where p.id = :id and p.role = 'PASSENGER' and p.enabled
                        and exists (select 1 from transport.driver_requests d where d.profile_id = p.id and d.approved_at is null)
                        """)
                .param("id", id).update());
        db.sql("update transport.driver_requests set approved_at = now() where profile_id = :id").param("id", id)
                .update();
        audit(actor.id(), "DRIVER_APPROVED", id);
    }

    @GetMapping("/admin/accounts")
    Object accounts(@AuthenticationPrincipal Jwt jwt) {
        admin(jwt);
        return db.sql("""
                select id, display_name, institution_id, role, enabled
                from public.profiles order by display_name, id limit 200
                """).query().listOfRows();
    }

    @PostMapping("/admin/accounts/{id}/{decision:suspend|enable}")
    @Transactional
    void account(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @PathVariable String decision) {
        var actor = admin(jwt);
        changed(db.sql("update public.profiles set enabled = :enabled where id = :id and role <> 'ADMIN'")
                .param("enabled", decision.equals("enable")).param("id", id).update());
        audit(actor.id(), "ACCOUNT_" + decision.toUpperCase(Locale.ROOT), id);
    }

    @PostMapping("/admin/trips")
    @Transactional
    Object schedule(@AuthenticationPrincipal Jwt jwt, @RequestBody Trip trip) {
        var actor = admin(jwt);
        if (trip.routeId() == null || trip.driverId() == null || trip.vehicleId() == null || trip.scheduledAt() == null
                || trip.scheduledAt().isBefore(OffsetDateTime.now())
                || !("PICKUP".equals(trip.direction()) || "DROPOFF".equals(trip.direction()))) {
            throw bad("Select an eligible route, driver, vehicle, direction and future departure");
        }
        OffsetDateTime plannedEnd = trip.plannedEnd() == null ? trip.scheduledAt().plusHours(1) : trip.plannedEnd();
        if (!plannedEnd.isAfter(trip.scheduledAt()) || plannedEnd.isAfter(trip.scheduledAt().plusDays(1))) {
            throw bad("Planned arrival must be within 24 hours of departure");
        }
        db.sql("""
                select p.id from public.profiles p join transport.driver_requests d on d.profile_id = p.id
                where p.id = :id and p.enabled and p.role = 'DRIVER' and d.approved_at is not null for update of p
                """).param("id", trip.driverId()).query(UUID.class).optional()
                .orElseThrow(() -> bad("Driver is unavailable"));
        db.sql("select id from transport.vehicles where id = :id and active for update")
                .param("id", trip.vehicleId()).query(UUID.class).optional()
                .orElseThrow(() -> bad("Vehicle is unavailable"));
        boolean overlaps = db.sql("""
                select exists (select 1 from transport.trips
                    where status in ('SCHEDULED','ACTIVE') and (driver_id = :driver or vehicle_id = :vehicle)
                    and scheduled_at < :arrival and planned_end > :departure)
                """).param("driver", trip.driverId()).param("vehicle", trip.vehicleId())
                .param("departure", trip.scheduledAt()).param("arrival", plannedEnd).query(Boolean.class).single();
        if (overlaps) {
            throw conflict("An overlapping trip already uses this driver or vehicle");
        }
        UUID id = db.sql("""
                insert into transport.trips(route_id, driver_id, vehicle_id, scheduled_at, planned_end, direction)
                select id, :driver, :vehicle, :scheduled, :arrival, :direction
                from transport.routes where id = :route and active returning id
                """).param("scheduled", trip.scheduledAt()).param("arrival", plannedEnd)
                .param("direction", trip.direction())
                .param("route", trip.routeId()).param("vehicle", trip.vehicleId()).param("driver", trip.driverId())
                .query(UUID.class).optional().orElseThrow(() -> bad("Route is unavailable"));
        audit(actor.id(), "TRIP_SCHEDULED", id);
        return Map.of("id", id);
    }

    @PostMapping("/admin/trips/{id}/cancel")
    @Transactional
    void cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        var actor = admin(jwt);
        changed(db.sql("update transport.trips set status = 'CANCELLED' where id = :id and status = 'SCHEDULED'")
                .param("id", id).update());
        audit(actor.id(), "TRIP_CANCELLED", id);
    }

    @PostMapping("/admin/trips/{id}/end")
    @Transactional
    void endActiveTrip(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        var actor = admin(jwt);
        changed(db.sql("""
                update transport.trips set status = 'COMPLETED', ended_at = now() where id = :id and status = 'ACTIVE'
                """).param("id", id).update());
        db.sql("delete from transport.locations where trip_id = :id").param("id", id).update();
        audit(actor.id(), "TRIP_ENDED_BY_ADMIN", id);
    }

    @GetMapping("/admin/passes")
    Object passes(@AuthenticationPrincipal Jwt jwt) {
        admin(jwt);
        return db.sql("""
                select p.id, u.display_name as passenger, r.name as route, a.valid_from, a.valid_until, p.status
                from transport.passes p join transport.applications a on a.id = p.application_id
                join public.profiles u on u.id = a.passenger_id join transport.routes r on r.id = a.route_id
                order by a.created_at desc limit 100
                """).query().listOfRows();
    }

    @GetMapping("/admin/reports")
    Object reports(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate until) {
        admin(jwt);
        LocalDate start = from == null ? LocalDate.of(2000, 1, 1) : from;
        LocalDate end = until == null ? LocalDate.of(9999, 1, 1) : until;
        if (end.isBefore(start) || start.getYear() < 2000 || end.getYear() > 9999) {
            throw bad("Enter a valid report date range");
        }
        ZoneId zone = ZoneId.of("Asia/Kolkata");
        return db.sql("""
                select (select count(*) from transport.trips where status = 'ACTIVE'
                        and scheduled_at >= :start and scheduled_at < :end) as active_trips,
                (select count(*) from transport.boarding where scanned_at >= :start and scanned_at < :end) as boardings,
                (select count(*) from transport.applications where status = 'SUBMITTED'
                        and created_at >= :start and created_at < :end) as pending_applications,
                (select coalesce(sum(amount_minor), 0) from transport.payments where status = 'VERIFIED'
                        and created_at >= :start and created_at < :end) as revenue_minor
                """).param("start", start.atStartOfDay(zone).toOffsetDateTime())
                .param("end", end.plusDays(1).atStartOfDay(zone).toOffsetDateTime()).query().singleRow();
    }

    @PostMapping("/admin/announcements")
    @Transactional
    Object announce(@AuthenticationPrincipal Jwt jwt, @RequestBody Announcement announcement) {
        var actor = admin(jwt);
        String audience = announcement.audience();
        if (!("ALL".equals(audience) || "PASSENGER".equals(audience) || "DRIVER".equals(audience))) {
            throw bad("Select an announcement audience");
        }
        int recipients = db.sql("""
                insert into transport.notifications(recipient, message)
                select id, :message from public.profiles where enabled and (:audience = 'ALL' or role = :audience)
                """).param("message", text(announcement.message(), 300)).param("audience", audience).update();
        audit(actor.id(), "ANNOUNCEMENT_SENT", UUID.randomUUID());
        return Map.of("recipients", recipients);
    }

    @GetMapping("/admin/audit")
    Object auditLog(@AuthenticationPrincipal Jwt jwt) {
        admin(jwt);
        return db.sql(
                "select id, actor, action, entity_id, created_at from transport.audit order by created_at desc limit 100")
                .query().listOfRows();
    }

    private Profiles.Profile admin(Jwt jwt) {
        var profile = profiles.current(jwt);
        profile.require("ADMIN");
        return profile;
    }

    private void audit(UUID actor, String action, UUID id) {
        db.sql("insert into transport.audit(actor, action, entity_id) values (:actor, :action, :id)")
                .param("actor", actor).param("action", action).param("id", id).update();
    }

    private static int capacity(Vehicle vehicle) {
        if (vehicle.capacity() == null || vehicle.capacity() < 1 || vehicle.capacity() > 200) {
            throw bad("Capacity must be between 1 and 200");
        }
        return vehicle.capacity();
    }

    private static String text(String value, int limit) {
        if (value == null || value.isBlank() || value.length() > limit) {
            throw bad("Enter a value of up to " + limit + " characters");
        }
        return value.trim();
    }

    private static void changed(int updated) {
        if (updated != 1) {
            throw conflict("The record is unavailable for this operation");
        }
    }
}
