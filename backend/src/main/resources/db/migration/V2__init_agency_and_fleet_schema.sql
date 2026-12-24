-- V2: Agencies, Agency Members, Drivers, Vehicles, Vehicle Seats, Routes, Route Stops, and Approval Requests

CREATE TABLE agencies (
    id                             UUID PRIMARY KEY,
    name                           VARCHAR(160) NOT NULL,
    registration_number            VARCHAR(80) NOT NULL UNIQUE,
    contact_phone                  VARCHAR(24) NOT NULL,
    contact_email                  VARCHAR(180) NOT NULL,
    city                           VARCHAR(100) NOT NULL DEFAULT 'Coimbatore',
    approval_status                VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    female_adjacent_policy_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    review_notes                   TEXT,
    created_at                     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_agencies_approval_status CHECK (
        approval_status IN ('PENDING', 'APPROVED', 'REJECTED', 'CORRECTION_REQUIRED', 'SUSPENDED')
    )
);

CREATE INDEX idx_agencies_approval_status ON agencies (approval_status);

CREATE TABLE agency_members (
    id          UUID PRIMARY KEY,
    agency_id   UUID NOT NULL REFERENCES agencies (id) ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    member_role VARCHAR(32) NOT NULL DEFAULT 'OWNER',
    active      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_agency_members_agency_user UNIQUE (agency_id, user_id),
    CONSTRAINT chk_agency_member_role CHECK (member_role IN ('OWNER', 'MANAGER', 'OPERATOR'))
);

CREATE INDEX idx_agency_members_user_id ON agency_members (user_id);

-- Drivers are managed by agencies and never have individual login accounts
CREATE TABLE drivers (
    id             UUID PRIMARY KEY,
    agency_id      UUID NOT NULL REFERENCES agencies (id) ON DELETE CASCADE,
    full_name      VARCHAR(120) NOT NULL,
    phone          VARCHAR(24) NOT NULL,
    license_number VARCHAR(64) NOT NULL,
    license_expiry DATE,
    active         BOOLEAN NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_drivers_agency_license UNIQUE (agency_id, license_number)
);

CREATE INDEX idx_drivers_agency_id ON drivers (agency_id);

CREATE TABLE vehicles (
    id               UUID PRIMARY KEY,
    agency_id        UUID NOT NULL REFERENCES agencies (id) ON DELETE CASCADE,
    registration_no  VARCHAR(40) NOT NULL UNIQUE,
    bus_type         VARCHAR(64) NOT NULL,
    layout_type      VARCHAR(16) NOT NULL DEFAULT '2+2',
    has_upper_deck   BOOLEAN NOT NULL DEFAULT FALSE,
    total_capacity   INTEGER NOT NULL,
    amenities_json   TEXT,
    documents_ref    TEXT,
    approval_status  VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    active           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_vehicles_capacity CHECK (total_capacity > 0),
    CONSTRAINT chk_vehicles_approval_status CHECK (
        approval_status IN ('PENDING', 'APPROVED', 'REJECTED', 'CORRECTION_REQUIRED', 'SUSPENDED')
    )
);

CREATE INDEX idx_vehicles_agency_status ON vehicles (agency_id, approval_status);

CREATE TABLE vehicle_seats (
    id               UUID PRIMARY KEY,
    vehicle_id       UUID NOT NULL REFERENCES vehicles (id) ON DELETE CASCADE,
    seat_code        VARCHAR(16) NOT NULL,
    deck             VARCHAR(16) NOT NULL DEFAULT 'LOWER',
    row_index        INTEGER NOT NULL,
    col_index        INTEGER NOT NULL,
    seat_kind        VARCHAR(16) NOT NULL DEFAULT 'SEATER',
    is_window        BOOLEAN NOT NULL DEFAULT FALSE,
    base_price_delta NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    adjacent_seat_id UUID REFERENCES vehicle_seats (id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_vehicle_seats_vehicle_code UNIQUE (vehicle_id, seat_code),
    CONSTRAINT chk_vehicle_seats_deck CHECK (deck IN ('LOWER', 'UPPER')),
    CONSTRAINT chk_vehicle_seats_kind CHECK (seat_kind IN ('SEATER', 'SLEEPER'))
);

CREATE INDEX idx_vehicle_seats_vehicle_id ON vehicle_seats (vehicle_id);

CREATE TABLE routes (
    id                      UUID PRIMARY KEY,
    agency_id               UUID NOT NULL REFERENCES agencies (id) ON DELETE CASCADE,
    route_code              VARCHAR(40) NOT NULL,
    origin_city             VARCHAR(120) NOT NULL,
    destination_city        VARCHAR(120) NOT NULL,
    route_type              VARCHAR(24) NOT NULL DEFAULT 'INTERCITY',
    distance_km             NUMERIC(8, 2) NOT NULL DEFAULT 0.00,
    estimated_duration_mins INTEGER NOT NULL DEFAULT 60,
    base_fare               NUMERIC(12, 2) NOT NULL,
    polyline_geojson        TEXT,
    approval_status         VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_routes_agency_code UNIQUE (agency_id, route_code),
    CONSTRAINT chk_routes_type CHECK (route_type IN ('LOCAL', 'INTERCITY')),
    CONSTRAINT chk_routes_fare CHECK (base_fare >= 0),
    CONSTRAINT chk_routes_approval_status CHECK (
        approval_status IN ('PENDING', 'APPROVED', 'REJECTED', 'CORRECTION_REQUIRED', 'SUSPENDED')
    )
);

CREATE INDEX idx_routes_origin_dest_status ON routes (origin_city, destination_city, approval_status);

CREATE TABLE route_stops (
    id          UUID PRIMARY KEY,
    route_id    UUID NOT NULL REFERENCES routes (id) ON DELETE CASCADE,
    stop_order  INTEGER NOT NULL,
    stop_name   VARCHAR(160) NOT NULL,
    landmark    VARCHAR(200),
    address     VARCHAR(255),
    lat         DOUBLE PRECISION,
    lng         DOUBLE PRECISION,
    offset_mins INTEGER NOT NULL DEFAULT 0,
    stop_role   VARCHAR(24) NOT NULL DEFAULT 'BOTH',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_route_stops_order UNIQUE (route_id, stop_order),
    CONSTRAINT chk_route_stops_role CHECK (stop_role IN ('BOARDING', 'DROPPING', 'BOTH'))
);

CREATE TABLE approval_requests (
    id           UUID PRIMARY KEY,
    agency_id    UUID NOT NULL REFERENCES agencies (id) ON DELETE CASCADE,
    entity_type  VARCHAR(24) NOT NULL,
    entity_id    UUID NOT NULL,
    status       VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    submitted_by UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    reviewed_by  UUID REFERENCES users (id) ON DELETE SET NULL,
    review_notes TEXT,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at  TIMESTAMPTZ,
    CONSTRAINT chk_approval_entity_type CHECK (entity_type IN ('AGENCY', 'VEHICLE', 'ROUTE')),
    CONSTRAINT chk_approval_status CHECK (
        status IN ('PENDING', 'APPROVED', 'REJECTED', 'CORRECTION_REQUIRED', 'SUSPENDED')
    )
);

CREATE INDEX idx_approval_requests_entity ON approval_requests (entity_type, entity_id, submitted_at DESC);
CREATE INDEX idx_approval_requests_status ON approval_requests (status);
