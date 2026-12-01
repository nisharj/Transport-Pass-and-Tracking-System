-- Run only in an isolated test database before the real migrations.
create role anon nologin;
create role authenticated nologin;
create role transport_runtime login password 'transport_test';
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
