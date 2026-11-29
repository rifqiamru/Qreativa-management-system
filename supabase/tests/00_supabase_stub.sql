set client_min_messages = warning;
-- Minimal emulation of the Supabase platform pieces the QMS migrations depend
-- on, so migrations + SQL tests run against a plain PostgreSQL 15+/16.
-- NOT applied on Supabase (the platform already provides all of this).
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;

create schema if not exists extensions;
grant usage on schema extensions to anon, authenticated, service_role;

-- ---------- auth ----------
create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  email_confirmed_at timestamptz,
  raw_user_meta_data jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);
create or replace function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on all functions in schema auth to anon, authenticated, service_role;

-- ---------- storage ----------
create schema if not exists storage;
create table if not exists storage.buckets (
  id text primary key,
  name text not null unique,
  public boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[],
  created_at timestamptz default now()
);
create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text not null,
  owner uuid,
  metadata jsonb,
  created_at timestamptz default now(),
  unique (bucket_id, name)
);
create or replace function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
$$;
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated, service_role;
grant all on storage.objects, storage.buckets to authenticated, service_role;
grant execute on all functions in schema storage to anon, authenticated, service_role;

-- ---------- privileges ----------
grant usage on schema public to anon, authenticated, service_role;

-- Migrations run as a NON-superuser owner (like Supabase's "postgres" role,
-- which is not a superuser) so SECURITY DEFINER + RLS behave realistically.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'migrator') then
    create role migrator nologin noinherit nobypassrls;
  end if;
end $$;
grant anon, authenticated, service_role to migrator;
grant all on schema public to migrator;
grant all on schema extensions to migrator;
grant create on database current_database_placeholder to migrator;
alter table auth.users owner to migrator;
grant usage, create on schema auth to migrator;
grant usage on schema storage to migrator;
alter table storage.objects owner to migrator;
alter table storage.buckets owner to migrator;
-- Supabase sets these default privileges FOR the owning role.
alter default privileges for role migrator in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges for role migrator in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges for role migrator in schema public grant execute on functions to anon, authenticated, service_role;
