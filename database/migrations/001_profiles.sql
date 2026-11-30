begin;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 role text not null default 'PASSENGER' check (role in ('PASSENGER','DRIVER','ADMIN')),
 created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
create policy own_profile_read on public.profiles for select to authenticated using ((select auth.uid()) = id);
create function public.create_transport_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 insert into public.profiles(id) values (new.id) on conflict (id) do nothing;
 return new;
end;
$$;
revoke execute on function public.create_transport_profile() from public, anon, authenticated;
create trigger transport_profile_on_signup after insert on auth.users
for each row execute function public.create_transport_profile();
insert into public.profiles(id) select id from auth.users on conflict (id) do nothing;
commit;
