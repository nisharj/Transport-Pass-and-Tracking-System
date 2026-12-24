-- V3: Trips, Seat Inventory, Holds, Bookings, Payments, Tickets, Refunds, Wallet Ledger, Events & Notifications

CREATE TABLE trips (
    id                     UUID PRIMARY KEY,
    agency_id              UUID NOT NULL REFERENCES agencies (id) ON DELETE RESTRICT,
    route_id               UUID NOT NULL REFERENCES routes (id) ON DELETE RESTRICT,
    vehicle_id             UUID NOT NULL REFERENCES vehicles (id) ON DELETE RESTRICT,
    driver_id              UUID REFERENCES drivers (id) ON DELETE SET NULL,
    scheduled_departure_at TIMESTAMPTZ NOT NULL,
    revised_departure_at   TIMESTAMPTZ,
    actual_started_at      TIMESTAMPTZ,
    completed_at           TIMESTAMPTZ,
    delay_reason           TEXT,
    status                 VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED',
    base_fare              NUMERIC(12, 2) NOT NULL,
    is_simulated           BOOLEAN NOT NULL DEFAULT FALSE,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_trips_status CHECK (
        status IN ('SCHEDULED', 'DELAYED', 'STARTED', 'IN_TRANSIT', 'STOPPED', 'BREAKDOWN', 'RESUMED', 'COMPLETED', 'CANCELLED')
    )
);

CREATE INDEX idx_trips_route_departure_status ON trips (route_id, scheduled_departure_at, status);
CREATE INDEX idx_trips_agency_departure ON trips (agency_id, scheduled_departure_at);

CREATE TABLE seat_holds (
    id         UUID PRIMARY KEY,
    trip_id    UUID NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    hold_token VARCHAR(64) NOT NULL UNIQUE,
    status     VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_seat_holds_status CHECK (status IN ('ACTIVE', 'CONFIRMED', 'EXPIRED', 'RELEASED'))
);

CREATE INDEX idx_seat_holds_expiry ON seat_holds (status, expires_at);

CREATE TABLE trip_seats (
    id                        UUID PRIMARY KEY,
    trip_id                   UUID NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
    vehicle_seat_id           UUID NOT NULL REFERENCES vehicle_seats (id) ON DELETE RESTRICT,
    seat_code                 VARCHAR(16) NOT NULL,
    fare                      NUMERIC(12, 2) NOT NULL,
    status                    VARCHAR(24) NOT NULL DEFAULT 'AVAILABLE',
    active_hold_id            UUID REFERENCES seat_holds (id) ON DELETE SET NULL,
    locked_gender_restriction VARCHAR(24) NOT NULL DEFAULT 'NONE',
    version                   BIGINT NOT NULL DEFAULT 0,
    updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_trip_seats_trip_code UNIQUE (trip_id, seat_code),
    CONSTRAINT chk_trip_seats_status CHECK (status IN ('AVAILABLE', 'HELD', 'BOOKED')),
    CONSTRAINT chk_trip_seats_gender_restriction CHECK (locked_gender_restriction IN ('NONE', 'FEMALE_ONLY'))
);

CREATE INDEX idx_trip_seats_trip_status ON trip_seats (trip_id, status);

CREATE TABLE bookings (
    id               UUID PRIMARY KEY,
    pnr              VARCHAR(24) NOT NULL UNIQUE,
    user_id          UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    trip_id          UUID NOT NULL REFERENCES trips (id) ON DELETE RESTRICT,
    seat_hold_id     UUID REFERENCES seat_holds (id) ON DELETE SET NULL,
    boarding_stop_id UUID REFERENCES route_stops (id) ON DELETE SET NULL,
    dropping_stop_id UUID REFERENCES route_stops (id) ON DELETE SET NULL,
    status           VARCHAR(32) NOT NULL DEFAULT 'PENDING_PAYMENT',
    base_amount      NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    addons_amount    NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    discount_amount  NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    total_amount     NUMERIC(12, 2) NOT NULL,
    currency         VARCHAR(8) NOT NULL DEFAULT 'INR',
    contact_phone    VARCHAR(24) NOT NULL,
    contact_email    VARCHAR(180),
    idempotency_key  VARCHAR(80) NOT NULL UNIQUE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancelled_at     TIMESTAMPTZ,
    CONSTRAINT chk_bookings_status CHECK (
        status IN ('PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'FAILED', 'RECONCILIATION_REQUIRED')
    )
);

CREATE INDEX idx_bookings_user_created ON bookings (user_id, created_at DESC);
CREATE INDEX idx_bookings_trip_id ON bookings (trip_id);

CREATE TABLE booking_passengers (
    id           UUID PRIMARY KEY,
    booking_id   UUID NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
    trip_seat_id UUID NOT NULL REFERENCES trip_seats (id) ON DELETE RESTRICT,
    seat_code    VARCHAR(16) NOT NULL,
    full_name    VARCHAR(120) NOT NULL,
    age          INTEGER NOT NULL,
    gender       VARCHAR(24) NOT NULL,
    fare         NUMERIC(12, 2) NOT NULL,
    CONSTRAINT uq_booking_passengers_booking_seat UNIQUE (booking_id, trip_seat_id)
);

CREATE TABLE payments (
    id                  UUID PRIMARY KEY,
    booking_id          UUID NOT NULL REFERENCES bookings (id) ON DELETE RESTRICT,
    user_id             UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    provider            VARCHAR(32) NOT NULL,
    provider_order_id   VARCHAR(100) UNIQUE,
    provider_payment_id VARCHAR(100) UNIQUE,
    idempotency_key     VARCHAR(80) NOT NULL UNIQUE,
    amount              NUMERIC(12, 2) NOT NULL,
    currency            VARCHAR(8) NOT NULL DEFAULT 'INR',
    status              VARCHAR(32) NOT NULL DEFAULT 'CREATED',
    raw_verified_at     TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_payments_status CHECK (
        status IN ('CREATED', 'PENDING', 'SUCCEEDED', 'FAILED', 'LATE_AFTER_EXPIRY', 'REFUNDED')
    )
);

CREATE INDEX idx_payments_booking_id ON payments (booking_id);

CREATE TABLE tickets (
    id           UUID PRIMARY KEY,
    booking_id   UUID NOT NULL UNIQUE REFERENCES bookings (id) ON DELETE CASCADE,
    pnr          VARCHAR(24) NOT NULL UNIQUE,
    qr_payload   TEXT NOT NULL,
    qr_signature VARCHAR(255) NOT NULL,
    status       VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    issued_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    validated_at TIMESTAMPTZ,
    CONSTRAINT chk_tickets_status CHECK (status IN ('ACTIVE', 'USED', 'CANCELLED'))
);

CREATE TABLE refunds (
    id               UUID PRIMARY KEY,
    booking_id       UUID NOT NULL UNIQUE REFERENCES bookings (id) ON DELETE RESTRICT,
    payment_id       UUID REFERENCES payments (id) ON DELETE SET NULL,
    refund_percent   INTEGER NOT NULL,
    refund_amount    NUMERIC(12, 2) NOT NULL,
    cancellation_fee NUMERIC(12, 2) NOT NULL,
    status           VARCHAR(24) NOT NULL DEFAULT 'INITIATED',
    idempotency_key  VARCHAR(80) NOT NULL UNIQUE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    credited_at      TIMESTAMPTZ,
    CONSTRAINT chk_refunds_status CHECK (status IN ('INITIATED', 'CREDITED', 'FAILED'))
);

CREATE TABLE wallet_transactions (
    id              UUID PRIMARY KEY,
    user_id         UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    booking_id      UUID REFERENCES bookings (id) ON DELETE SET NULL,
    refund_id       UUID REFERENCES refunds (id) ON DELETE SET NULL,
    tx_type         VARCHAR(16) NOT NULL,
    amount          NUMERIC(12, 2) NOT NULL,
    balance_after   NUMERIC(12, 2) NOT NULL,
    idempotency_key VARCHAR(80) NOT NULL UNIQUE,
    description     VARCHAR(255) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_wallet_tx_type CHECK (tx_type IN ('CREDIT', 'DEBIT'))
);

CREATE INDEX idx_wallet_tx_user_created ON wallet_transactions (user_id, created_at DESC);

CREATE TABLE trip_events (
    id              UUID PRIMARY KEY,
    trip_id         UUID NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
    event_type      VARCHAR(48) NOT NULL,
    previous_status VARCHAR(24),
    new_status      VARCHAR(24),
    occurred_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    source          VARCHAR(24) NOT NULL,
    reason          TEXT,
    is_simulated    BOOLEAN NOT NULL DEFAULT FALSE,
    dedupe_key      VARCHAR(120) UNIQUE
);

CREATE INDEX idx_trip_events_trip_occurred ON trip_events (trip_id, occurred_at DESC);

CREATE TABLE notifications (
    id            UUID PRIMARY KEY,
    user_id       UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    trip_id       UUID REFERENCES trips (id) ON DELETE SET NULL,
    trip_event_id UUID REFERENCES trip_events (id) ON DELETE SET NULL,
    language      VARCHAR(8) NOT NULL DEFAULT 'en',
    title         VARCHAR(160) NOT NULL,
    body          TEXT NOT NULL,
    channel       VARCHAR(24) NOT NULL DEFAULT 'IN_APP',
    read_at       TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    dedupe_key    VARCHAR(140) NOT NULL UNIQUE,
    CONSTRAINT uq_notifications_user_event UNIQUE (user_id, trip_event_id),
    CONSTRAINT chk_notifications_lang CHECK (language IN ('en', 'ta')),
    CONSTRAINT chk_notifications_channel CHECK (channel IN ('IN_APP', 'WEBSOCKET'))
);

CREATE INDEX idx_notifications_user_created ON notifications (user_id, created_at DESC);
