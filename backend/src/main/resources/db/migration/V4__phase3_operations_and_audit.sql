-- V4: Phase 3 entity review notes and immutable admin audit logs

ALTER TABLE vehicles
    ADD COLUMN IF NOT EXISTS review_notes TEXT;

ALTER TABLE routes
    ADD COLUMN IF NOT EXISTS review_notes TEXT;

CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id              UUID PRIMARY KEY,
    actor_user_id   UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    agency_id       UUID REFERENCES agencies (id) ON DELETE SET NULL,
    entity_type     VARCHAR(24) NOT NULL,
    entity_id       UUID NOT NULL,
    action          VARCHAR(32) NOT NULL,
    previous_status VARCHAR(32),
    new_status      VARCHAR(32),
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_admin_audit_entity_type CHECK (entity_type IN ('AGENCY', 'VEHICLE', 'ROUTE', 'TRIP')),
    CONSTRAINT chk_admin_audit_action CHECK (
        action IN ('APPROVE', 'REJECT', 'REQUEST_CORRECTIONS', 'SUSPEND', 'REACTIVATE')
    )
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_entity ON admin_audit_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_agency ON admin_audit_logs (agency_id, created_at DESC);
