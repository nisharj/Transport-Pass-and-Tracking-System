begin;
alter table public.profiles
    add column enabled boolean not null default true,
    add column display_name text not null default '',
    add column institution_id text not null default '';
create schema transport;
revoke all on schema transport from public;

create table transport.routes (
    id uuid primary key default gen_random_uuid(),
    code text not null unique,
    name text not null,
    active boolean not null default true
);
create table transport.stops (
    id uuid primary key default gen_random_uuid(),
    route_id uuid not null references transport.routes(id),
    name text not null,
    sequence integer not null check (sequence > 0),
    pickup time,
    dropoff time,
    unique (route_id, sequence),
    unique (route_id, id)
);
create table transport.vehicles (
    id uuid primary key default gen_random_uuid(),
    registration text not null unique,
    capacity integer not null check (capacity between 1 and 200),
    active boolean not null default true
);
create table transport.driver_requests (
    profile_id uuid primary key references public.profiles(id),
    licence_reference text not null,
    requested_at timestamptz not null default now(),
    approved_at timestamptz
);
create table transport.trips (
    id uuid primary key default gen_random_uuid(),
    route_id uuid not null references transport.routes(id),
    driver_id uuid not null references public.profiles(id),
    vehicle_id uuid not null references transport.vehicles(id),
    scheduled_at timestamptz not null,
    planned_end timestamptz not null check (planned_end > scheduled_at),
    direction text not null check (direction in ('PICKUP', 'DROPOFF')),
    status text not null default 'SCHEDULED' check (status in ('SCHEDULED', 'ACTIVE', 'COMPLETED', 'CANCELLED')),
    started_at timestamptz,
    ended_at timestamptz
);
create unique index active_driver on transport.trips(driver_id) where status = 'ACTIVE';
create unique index active_vehicle on transport.trips(vehicle_id) where status = 'ACTIVE';
create unique index scheduled_driver on transport.trips(driver_id, scheduled_at) where status <> 'CANCELLED';
create unique index scheduled_vehicle on transport.trips(vehicle_id, scheduled_at) where status <> 'CANCELLED';

create table transport.applications (
    id uuid primary key default gen_random_uuid(),
    passenger_id uuid not null references public.profiles(id),
    route_id uuid not null,
    stop_id uuid not null,
    valid_from date not null,
    valid_until date not null check (valid_until between valid_from and valid_from + 365),
    status text not null default 'SUBMITTED' check (status in ('SUBMITTED','PAYMENT_PENDING','APPROVED','REJECTED')),
    fee_minor integer check (fee_minor >= 0),
    review_reason text,
    created_at timestamptz not null default now(),
    foreign key (route_id, stop_id) references transport.stops(route_id, id)
);
create unique index pending_application on transport.applications(passenger_id, route_id)
    where status in ('SUBMITTED', 'PAYMENT_PENDING');
create table transport.passes (
    id uuid primary key default gen_random_uuid(),
    application_id uuid not null unique references transport.applications(id),
    status text not null default 'ACTIVE' check (status in ('ACTIVE','SUSPENDED')),
    token_hash text unique
);
create table transport.payments (
    id uuid primary key default gen_random_uuid(),
    application_id uuid not null references transport.applications(id),
    reference text not null,
    amount_minor integer not null check (amount_minor > 0),
    status text not null default 'SUBMITTED' check (status in ('SUBMITTED','VERIFIED','REJECTED')),
    created_at timestamptz not null default now()
);
create unique index open_payment on transport.payments(application_id) where status in ('SUBMITTED','VERIFIED');
create unique index verified_payment_reference on transport.payments(upper(reference)) where status = 'VERIFIED';
create table transport.documents (
    id uuid primary key default gen_random_uuid(),
    owner_id uuid not null references public.profiles(id),
    payment_id uuid unique references transport.payments(id),
    driver_id uuid unique references transport.driver_requests(profile_id),
    media_type text not null check (media_type in ('application/pdf','image/jpeg','image/png')),
    size_bytes integer not null check (size_bytes between 1 and 5242880),
    created_at timestamptz not null default now(),
    check (num_nonnulls(payment_id, driver_id) = 1)
);
create table transport.boarding (
    trip_id uuid not null references transport.trips(id),
    pass_id uuid not null references transport.passes(id),
    passenger_id uuid not null references public.profiles(id),
    scanned_at timestamptz not null default now(),
    primary key (trip_id, pass_id),
    unique (trip_id, passenger_id)
);
create table transport.locations (
    trip_id uuid primary key references transport.trips(id),
    latitude double precision not null check (latitude between -90 and 90),
    longitude double precision not null check (longitude between -180 and 180),
    recorded_at timestamptz not null,
    received_at timestamptz not null default now()
);
create table transport.location_history (
    trip_id uuid not null references transport.trips(id),
    recorded_at timestamptz not null,
    received_at timestamptz not null default now(),
    latitude double precision not null check (latitude between -90 and 90),
    longitude double precision not null check (longitude between -180 and 180),
    primary key (trip_id, received_at)
);
create index location_history_retention on transport.location_history(received_at);
create table transport.notifications (
    id uuid primary key default gen_random_uuid(),
    recipient uuid not null references public.profiles(id),
    message text not null,
    created_at timestamptz not null default now()
);
create table transport.audit (
    id uuid primary key default gen_random_uuid(),
    actor uuid not null references public.profiles(id),
    action text not null,
    entity_id uuid not null,
    created_at timestamptz not null default now()
);
create index application_passenger on transport.applications(passenger_id, created_at desc);
create index trip_route on transport.trips(route_id, status, scheduled_at);
create index passenger_boarding on transport.boarding(passenger_id, scanned_at desc);
create index notification_recipient on transport.notifications(recipient, created_at desc);
commit;
