# Loop – Database Schema Specification

> **Status:** Flyway PostgreSQL schema (`V1__init_auth_and_users.sql`, `V2__init_agency_and_fleet_schema.sql`, `V3__init_trips_booking_and_ledger_schema.sql`) implemented in `backend/` and validated by Hibernate `ddl-auto: validate`. Auth, Role, Agency, AgencyMember, ApprovalRequest, RefreshToken, and OtpChallenge workflows are active in Phase 2; remaining domain entities (`Driver`, `Vehicle`, `VehicleSeat`, `Route`, `RouteStop`, `Trip`, `TripSeat`, `SeatHold`, `Booking`, `BookingPassenger`, `Payment`, `Ticket`, `Refund`, `WalletTransaction`, `TripEvent`, `Notification`) are mapped and ready for Phases 3–7.

---

## 1. Entity Relationship Overview

```text
Role ──< User ──< AgencyMember >── Agency
                                    ├──< Driver
                                    ├──< Vehicle ──< VehicleSeat (with pairedSeatId / adjacencyGroup)
                                    ├──< Route ──< RouteStop
                                    ├──< ApprovalRequest (polymorphic targetType + targetId)
                                    └──< Trip ──< TripSeat ──< SeatHold
                                          │                     │
                                          ├──< TripEvent        ▼
                                          ├──< Notification    Booking ──< BookingPassenger
                                          │                     ├──< Payment
                                          │                     ├──< Ticket (unique PNR + QR payload)
                                          │                     └──< Refund
                                          └──< WalletTransaction (linked to User & optional Booking/Refund)
```

---

## 2. Core Entities & Constraints

### 2.1 Identity & Access (Phase 2)
- **`roles` (`Role`)**
  - `id` (PK), `name` (`PASSENGER`, `AGENCY`, `ADMIN`, unique)
- **`users` (`User`)**
  - `id` (UUID PK), `phone` (unique, nullable for admin email), `email` (unique, nullable), `password_hash`, `full_name`, `gender` (`MALE`, `FEMALE`, `OTHER`, `UNSPECIFIED`), `preferred_language` (`en`, `ta`), `phone_verified`, `email_verified`, `status` (`ACTIVE`, `SUSPENDED`), `created_at`, `updated_at`
  - Join/FK: `user_roles` (`user_id`, `role_id`, `granted_at`)
- **`refresh_tokens` (`RefreshToken`)**
  - `id` (UUID PK), `user_id` (FK → `users`), `family_id` (UUID for token reuse detection), `token_hash` (SHA-256 unique), `client_platform`, `expires_at`, `revoked_at`, `replaced_by_id`, `created_at`
- **`otp_challenges` (`OtpChallenge`)**
  - `id` (UUID PK), `phone`, `code_hash` (BCrypt), `attempts`, `max_attempts`, `expires_at`, `consumed_at`, `created_at`

### 2.2 Agency, Fleet & Approvals (Phase 2–3)
- **`agencies` (`Agency`)**
  - `id` (UUID PK), `name`, `registration_number` (unique), `contact_phone`, `contact_email`, `approval_status` (`PENDING`, `APPROVED`, `REJECTED`, `CORRECTION_REQUIRED`, `SUSPENDED`), `female_adjacent_policy_enabled` (boolean, default false), `created_at`, `updated_at`
- **`agency_members` (`AgencyMember`)**
  - `id` (UUID PK), `agency_id` (FK → `agencies`), `user_id` (FK → `users`), `member_role` (`OWNER`, `MANAGER`, `OPERATOR`), unique `(agency_id, user_id)`
- **`drivers` (`Driver`)** *(agency-managed records; no separate login account)*
  - `id` (UUID PK), `agency_id` (FK → `agencies`), `full_name`, `phone`, `license_number` (unique per agency), `license_expiry`, `active` (boolean)
- **`vehicles` (`Vehicle`)**
  - `id` (UUID PK), `agency_id` (FK → `agencies`), `registration_no` (unique), `bus_type`, `layout_type` (`1+2`, `2+2`), `has_upper_deck`, `total_capacity`, `amenities_json`, `documents_ref`, `approval_status`, `active`
- **`vehicle_seats` (`VehicleSeat`)**
  - `id` (UUID PK), `vehicle_id` (FK → `vehicles`), `seat_code` (`L1`, `L2`, `1A`, etc.), `deck` (`LOWER`, `UPPER`), `row_index`, `col_index`, `seat_kind` (`SEATER`, `SLEEPER`), `is_window`, `base_price_delta`, `adjacent_seat_id` (nullable self-FK within same row & side of aisle — never across the aisle)
  - Unique `(vehicle_id, seat_code)`
- **`routes` (`Route`)**
  - `id` (UUID PK), `agency_id` (FK → `agencies`), `route_code`, `origin_city`, `destination_city`, `route_type` (`LOCAL`, `INTERCITY`), `distance_km`, `estimated_duration_mins`, `base_fare`, `polyline_geojson`, `approval_status`
- **`route_stops` (`RouteStop`)**
  - `id` (UUID PK), `route_id` (FK → `routes`), `stop_order`, `stop_name`, `landmark`, `address`, `lat`, `lng`, `offset_mins`, `stop_role` (`BOARDING`, `DROPPING`, `BOTH`)
  - Unique `(route_id, stop_order)`
- **`approval_requests` (`ApprovalRequest`)**
  - `id` (UUID PK), `agency_id` (FK → `agencies`), `entity_type` (`AGENCY`, `VEHICLE`, `ROUTE`), `entity_id` (UUID), `status` (`PENDING`, `APPROVED`, `REJECTED`, `CORRECTION_REQUIRED`, `SUSPENDED`), `submitted_by` (FK → `users`), `reviewed_by` (nullable FK → `users`), `review_notes`, `submitted_at`, `reviewed_at`
  - Index on `(entity_type, entity_id, submitted_at DESC)` and `(status)`

### 2.3 Trips & Seat Inventory (Phase 4)
- **`trips` (`Trip`)**
  - `id` (UUID PK), `agency_id` (FK → `agencies`), `route_id` (FK → `routes`), `vehicle_id` (FK → `vehicles`), `driver_id` (FK → `drivers`), `scheduled_departure_at` (TIMESTAMPTZ), `revised_departure_at` (TIMESTAMPTZ nullable), `actual_started_at`, `completed_at`, `delay_reason`, `status` (`SCHEDULED`, `DELAYED`, `STARTED`, `IN_TRANSIT`, `STOPPED`, `BREAKDOWN`, `RESUMED`, `COMPLETED`, `CANCELLED`), `is_simulated` (boolean), `base_fare`
  - Index on `(route_id, scheduled_departure_at, status)`
- **`trip_seats` (`TripSeat`)**
  - `id` (UUID PK), `trip_id` (FK → `trips`), `vehicle_seat_id` (FK → `vehicle_seats`), `seat_code`, `fare`, `status` (`AVAILABLE`, `HELD`, `BOOKED`), `active_hold_id` (nullable FK → `seat_holds`), `locked_gender_restriction` (`NONE`, `FEMALE_ONLY`), `version` (optimistic/pessimistic lock)
  - Unique `(trip_id, seat_code)`
  - Index on `(trip_id, status)`
- **`seat_holds` (`SeatHold`)**
  - `id` (UUID PK), `trip_id` (FK → `trips`), `user_id` (FK → `users`), `hold_token` (unique), `status` (`ACTIVE`, `CONFIRMED`, `EXPIRED`, `RELEASED`), `expires_at` (TIMESTAMPTZ), `created_at`
  - Index on `(status, expires_at)` for server-time expiry job

### 2.4 Booking, Payments, Wallet & Tickets (Phase 5)
- **`bookings` (`Booking`)**
  - `id` (UUID PK), `pnr` (unique), `user_id` (FK → `users`), `trip_id` (FK → `trips`), `seat_hold_id` (nullable FK → `seat_holds`), `boarding_stop_id` (FK → `route_stops`), `dropping_stop_id` (FK → `route_stops`), `status` (`PENDING_PAYMENT`, `CONFIRMED`, `CANCELLED`, `FAILED`, `RECONCILIATION_REQUIRED`), `base_amount`, `addons_amount`, `discount_amount`, `total_amount`, `currency` (`INR`), `contact_phone`, `contact_email`, `idempotency_key` (unique), `created_at`, `cancelled_at`
- **`booking_passengers` (`BookingPassenger`)**
  - `id` (UUID PK), `booking_id` (FK → `bookings`), `trip_seat_id` (FK → `trip_seats`), `seat_code`, `full_name`, `age`, `gender`, `fare`
  - Unique `(booking_id, trip_seat_id)`
- **`payments` (`Payment`)**
  - `id` (UUID PK), `booking_id` (FK → `bookings`), `user_id` (FK → `users`), `provider` (`DEMO_WALLET`, `TEST_GATEWAY`, `UPI`), `provider_order_id` (unique nullable), `provider_payment_id` (unique nullable), `idempotency_key` (unique), `amount`, `currency`, `status` (`CREATED`, `PENDING`, `SUCCEEDED`, `FAILED`, `LATE_AFTER_EXPIRY`, `REFUNDED`), `raw_verified_at`, `created_at`
- **`tickets` (`Ticket`)**
  - `id` (UUID PK), `booking_id` (unique FK → `bookings`), `pnr` (unique), `qr_payload`, `qr_signature`, `status` (`ACTIVE`, `USED`, `CANCELLED`), `issued_at`, `validated_at`
- **`refunds` (`Refund`)**
  - `id` (UUID PK), `booking_id` (unique FK → `bookings` — prevents double refund), `payment_id` (FK → `payments`), `refund_percent`, `refund_amount`, `cancellation_fee`, `status` (`INITIATED`, `CREDITED`, `FAILED`), `idempotency_key` (unique), `created_at`, `credited_at`
- **`wallet_transactions` (`WalletTransaction`)**
  - `id` (UUID PK), `user_id` (FK → `users`), `booking_id` (nullable FK → `bookings`), `refund_id` (nullable FK → `refunds`), `tx_type` (`CREDIT`, `DEBIT`), `amount`, `balance_after`, `idempotency_key` (unique), `description`, `created_at`

### 2.5 Events, Telemetry & Notifications (Phase 6–7)
- **`trip_events` (`TripEvent`)**
  - `id` (UUID PK), `trip_id` (FK → `trips`), `event_type`, `previous_status`, `new_status`, `occurred_at`, `source` (`SCHEDULER`, `AGENCY`, `SIMULATION`, `GPS_DEVICE`), `reason`, `is_simulated`, `dedupe_key` (unique nullable)
- **`notifications` (`Notification`)**
  - `id` (UUID PK), `user_id` (FK → `users`), `trip_id` (nullable FK → `trips`), `trip_event_id` (nullable FK → `trip_events`), `language` (`en`, `ta`), `title`, `body`, `channel` (`IN_APP`, `WEBSOCKET`), `read_at`, `created_at`, `dedupe_key` (unique)
  - Unique `(user_id, trip_event_id)` prevents duplicate notifications per event and recipient even across scheduler restarts.
