begin;
-- Create transport_runtime as a login with a privately generated password before applying.
grant usage on schema public, transport to transport_runtime;
grant select (id, role, enabled, display_name, institution_id),
    update (role, enabled, display_name, institution_id) on public.profiles to transport_runtime;
create policy runtime_profile_read on public.profiles for select to transport_runtime using (true);
create policy runtime_profile_update on public.profiles for update to transport_runtime using (true) with check (true);
grant select, insert, update on all tables in schema transport to transport_runtime;
revoke update on transport.audit, transport.boarding, transport.notifications from transport_runtime;
revoke update on transport.location_history from transport_runtime;
grant delete on transport.locations, transport.location_history to transport_runtime;
commit;
