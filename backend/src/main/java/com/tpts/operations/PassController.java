package com.tpts.operations;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.tpts.auth.Profiles;

@RestController
@RequestMapping("/api/v1")
public class PassController {
    private final JdbcClient db;
    private final Profiles profiles;

    public PassController(JdbcClient db, Profiles profiles) {
        this.db = db;
        this.profiles = profiles;
    }

    @GetMapping("/routes")
    Object routes(@AuthenticationPrincipal Jwt jwt) {
        profiles.current(jwt);
        return db.sql("select id, code, name from transport.routes where active order by code limit 200").query()
                .listOfRows();
    }

    @GetMapping("/routes/{id}/stops")
    Object stops(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        profiles.current(jwt);
        return db.sql("""
                select s.id, s.name, s.sequence, s.pickup, s.dropoff from transport.stops s
                join transport.routes r on r.id = s.route_id and r.active
                where s.route_id = :id order by s.sequence limit 200
                """).param("id", id).query().listOfRows();
    }

    public record Application(UUID routeId, UUID stopId, LocalDate validFrom, LocalDate validUntil) {
    }

    public record Review(Integer feeMinor, String reason) {
    }

    public record Payment(UUID applicationId, String reference) {
    }

    @PostMapping("/pass-applications")
    @ResponseStatus(HttpStatus.CREATED)
    Object apply(@AuthenticationPrincipal Jwt jwt, @RequestBody Application input) {
        var profile = profiles.current(jwt);
        profile.require("PASSENGER");
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Kolkata"));
        if (input.routeId() == null || input.stopId() == null || input.validFrom() == null || input.validUntil() == null
                || input.validFrom().isBefore(today) || input.validFrom().isAfter(today.plusDays(365))
                || input.validUntil().isBefore(input.validFrom())
                || input.validUntil().isAfter(input.validFrom().plusDays(365))) {
            throw bad("Select a route, stop and valid dates");
        }
        return db.sql("""
                insert into transport.applications(passenger_id, route_id, stop_id, valid_from, valid_until)
                select :passenger, r.id, s.id, :start, :finish from transport.routes r
                join transport.stops s on s.route_id = r.id and s.id = :stop
                where r.id = :route and r.active returning id
                """).param("passenger", profile.id()).param("route", input.routeId()).param("stop", input.stopId())
                .param("start", input.validFrom()).param("finish", input.validUntil()).query(UUID.class).optional()
                .map(id -> Map.of("id", id)).orElseThrow(() -> bad("Route or stop is unavailable"));
    }

    @GetMapping("/pass-applications")
    Object applications(@AuthenticationPrincipal Jwt jwt) {
        var profile = profiles.current(jwt);
        profile.require("PASSENGER");
        return db
                .sql("""
                        select a.id, r.name as route, s.name as stop, a.valid_from, a.valid_until, a.status, a.fee_minor, a.review_reason
                        from transport.applications a join transport.routes r on r.id = a.route_id
                        join transport.stops s on s.id = a.stop_id where a.passenger_id = :id order by a.created_at desc limit 100
                        """)
                .param("id", profile.id()).query().listOfRows();
    }

    @GetMapping("/admin/applications")
    Object inbox(@AuthenticationPrincipal Jwt jwt) {
        profiles.current(jwt).require("ADMIN");
        return db
                .sql("""
                        select a.id, p.display_name as passenger, r.name as route, s.name as stop, a.valid_from, a.valid_until, a.status, a.fee_minor
                        from transport.applications a join public.profiles p on p.id = a.passenger_id
                        join transport.routes r on r.id = a.route_id join transport.stops s on s.id = a.stop_id
                        order by (a.status = 'SUBMITTED') desc, a.created_at desc limit 100
                        """)
                .query().listOfRows();
    }

    @PostMapping("/admin/applications/{id}/approve")
    @Transactional
    void approve(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody Review review) {
        var profile = profiles.current(jwt);
        profile.require("ADMIN");
        if (review.feeMinor() == null || review.feeMinor() < 0) {
            throw bad("Enter a fee in minor units or use zero for an explicit waiver");
        }
        String next = review.feeMinor() == 0 ? "APPROVED" : "PAYMENT_PENDING";
        UUID passenger = db.sql("""
                update transport.applications set status = :next, fee_minor = :fee
                where id = :id and status = 'SUBMITTED' and valid_until >= (now() at time zone 'Asia/Kolkata')::date
                returning passenger_id
                """).param("next", next).param("fee", review.feeMinor()).param("id", id).query(UUID.class).optional()
                .orElseThrow(() -> conflict("Application is not available for approval"));
        if (review.feeMinor() == 0) {
            issue(id);
        }
        record(profile.id(), "APPLICATION_" + next, id, passenger,
                review.feeMinor() == 0 ? "Your transport pass is ready."
                        : "Your application was approved. Submit your payment reference.");
    }

    @PostMapping("/admin/applications/{id}/reject")
    @Transactional
    void reject(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody Review review) {
        var profile = profiles.current(jwt);
        profile.require("ADMIN");
        if (review.reason() == null || review.reason().isBlank() || review.reason().length() > 300) {
            throw bad("Enter a rejection reason of up to 300 characters");
        }
        UUID passenger = db.sql("""
                update transport.applications set status = 'REJECTED', review_reason = :reason
                where id = :id and status = 'SUBMITTED' returning passenger_id
                """).param("reason", review.reason().trim()).param("id", id).query(UUID.class).optional()
                .orElseThrow(() -> conflict("Application is not available for review"));
        record(profile.id(), "APPLICATION_REJECTED", id, passenger,
                "Your application was rejected. Review the reason in Applications.");
    }

    @PostMapping("/payments")
    @ResponseStatus(HttpStatus.CREATED)
    Object submitPayment(@AuthenticationPrincipal Jwt jwt, @RequestBody Payment payment) {
        var profile = profiles.current(jwt);
        profile.require("PASSENGER");
        if (payment.applicationId() == null || payment.reference() == null || payment.reference().isBlank()
                || payment.reference().length() > 120) {
            throw bad("Enter an application and payment reference");
        }
        return db.sql("""
                insert into transport.payments(application_id, reference, amount_minor)
                select id, :reference, fee_minor from transport.applications
                where id = :application and passenger_id = :passenger and status = 'PAYMENT_PENDING'
                returning id
                """).param("reference", payment.reference().trim()).param("application", payment.applicationId())
                .param("passenger", profile.id()).query(UUID.class).optional().map(id -> Map.of("id", id))
                .orElseThrow(() -> conflict("Application is not awaiting your payment"));
    }

    @GetMapping("/payments")
    Object payments(@AuthenticationPrincipal Jwt jwt) {
        var profile = profiles.current(jwt);
        profile.require("PASSENGER");
        return db.sql("""
                select p.id, p.application_id, p.reference, p.amount_minor, p.status, p.created_at, f.id as document_id
                from transport.payments p join transport.applications a on a.id = p.application_id
                left join transport.documents f on f.payment_id = p.id
                where a.passenger_id = :id order by p.created_at desc limit 100
                """).param("id", profile.id()).query().listOfRows();
    }

    @GetMapping("/admin/payments")
    Object pendingPayments(@AuthenticationPrincipal Jwt jwt) {
        profiles.current(jwt).require("ADMIN");
        return db.sql("""
                select p.id, p.application_id, p.reference, p.amount_minor, p.status, p.created_at, f.id as document_id
                from transport.payments p left join transport.documents f on f.payment_id = p.id
                order by (p.status = 'SUBMITTED') desc, p.created_at desc limit 100
                """).query().listOfRows();
    }

    @PostMapping("/admin/payments/{id}/{decision:verify|reject}")
    @Transactional
    void reviewPayment(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @PathVariable String decision) {
        var profile = profiles.current(jwt);
        profile.require("ADMIN");
        boolean approved = decision.equals("verify");
        String next = approved ? "VERIFIED" : "REJECTED";
        UUID application = db.sql("""
                update transport.payments set status = :next where id = :id and status = 'SUBMITTED'
                returning application_id
                """).param("next", next).param("id", id).query(UUID.class).optional()
                .orElseThrow(() -> conflict("Payment is not available for review"));
        if (approved) {
            int updated = db
                    .sql("""
                            update transport.applications set status = 'APPROVED'
                            where id = :id and status = 'PAYMENT_PENDING' and valid_until >= (now() at time zone 'Asia/Kolkata')::date
                            """)
                    .param("id", application).update();
            if (updated != 1) {
                throw conflict("Application has expired or is no longer awaiting payment");
            }
            issue(application);
        }
        UUID passenger = db.sql("select passenger_id from transport.applications where id = :id")
                .param("id", application).query(UUID.class).single();
        record(profile.id(), "PAYMENT_" + next, id, passenger,
                approved ? "Payment verified. Your pass is ready."
                        : "Payment rejected. Check the reference and resubmit.");
    }

    @GetMapping("/passes/me")
    Object passes(@AuthenticationPrincipal Jwt jwt) {
        var profile = profiles.current(jwt);
        profile.require("PASSENGER");
        return db.sql("""
                select p.id, r.name as route, s.name as stop, a.valid_from, a.valid_until,
                    case when p.status = 'ACTIVE' and a.valid_until < (now() at time zone 'Asia/Kolkata')::date
                        then 'EXPIRED' else p.status end as status
                from transport.passes p join transport.applications a on a.id = p.application_id
                join transport.routes r on r.id = a.route_id join transport.stops s on s.id = a.stop_id
                where a.passenger_id = :id order by a.valid_until desc limit 100
                """).param("id", profile.id()).query().listOfRows();
    }

    @PostMapping("/passes/{id}/token")
    Object token(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        var profile = profiles.current(jwt);
        profile.require("PASSENGER");
        String token = UUID.randomUUID().toString() + UUID.randomUUID();
        int updated = db.sql("""
                update transport.passes p set token_hash = :hash from transport.applications a
                where p.id = :id and a.id = p.application_id and a.passenger_id = :passenger and p.status = 'ACTIVE'
                and (now() at time zone 'Asia/Kolkata')::date between a.valid_from and a.valid_until
                """).param("hash", tokenHash(token)).param("id", id).param("passenger", profile.id()).update();
        if (updated != 1) {
            throw conflict("This pass is unavailable");
        }
        return Map.of("token", token);
    }

    @PostMapping("/admin/passes/{id}/suspend")
    @Transactional
    void suspend(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        var profile = profiles.current(jwt);
        profile.require("ADMIN");
        UUID application = db.sql("""
                update transport.passes set status = 'SUSPENDED', token_hash = null
                where id = :id and status = 'ACTIVE' returning application_id
                """).param("id", id).query(UUID.class).optional().orElseThrow(() -> conflict("Active pass not found"));
        UUID passenger = db.sql("select passenger_id from transport.applications where id = :id")
                .param("id", application).query(UUID.class).single();
        record(profile.id(), "PASS_SUSPENDED", id, passenger, "Your pass was suspended.");
    }

    @GetMapping("/notifications")
    Object notifications(@AuthenticationPrincipal Jwt jwt) {
        var profile = profiles.current(jwt);
        return db.sql("""
                select id, message, created_at from transport.notifications
                where recipient = :id order by created_at desc limit 100
                """).param("id", profile.id()).query().listOfRows();
    }

    private void issue(UUID application) {
        db.sql("insert into transport.passes(application_id) values (:id)").param("id", application).update();
    }

    private void record(UUID actor, String action, UUID id, UUID passenger, String message) {
        db.sql("insert into transport.audit(actor, action, entity_id) values (:actor, :action, :id)")
                .param("actor", actor).param("action", action).param("id", id).update();
        db.sql("insert into transport.notifications(recipient, message) values (:passenger, :message)")
                .param("passenger", passenger).param("message", message).update();
    }

    static String tokenHash(String token) {
        try {
            var digest = java.security.MessageDigest.getInstance("SHA-256");
            return java.util.HexFormat.of()
                    .formatHex(digest.digest(token.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }

    static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }
}
