-- =====================================================================
-- QMS 0001 — Foundation
-- Internal schema `app` holds helpers that are NOT exposed through the
-- Supabase Data API (only `public` is exposed). Business tables live in
-- `public` and are all protected by RLS (see 0008_rls.sql).
-- =====================================================================

create extension if not exists pg_trgm with schema extensions;

create schema if not exists app;
grant usage on schema app to authenticated, service_role;

-- Keep updated_at fresh on every UPDATE.
create or replace function app.touch_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Business "today" in Asia/Jakarta (WIB), independent of server timezone.
create or replace function app.today()
returns date
language sql
stable
set search_path = pg_catalog
as $$
  select (now() at time zone 'Asia/Jakarta')::date
$$;

-- Raise a business-rule violation with a stable SQLSTATE the app maps to HTTP 400/409.
--   P0001 invalid request, P0010 invalid state transition, P0011 locked document,
--   P0012 payment rule, 42501 forbidden.
create or replace function app.fail(p_code text, p_message text)
returns void
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception using errcode = p_code, message = p_message;
end;
$$;

-- Rounds price x quantity half-up to whole Rupiah (money is BIGINT Rupiah).
create or replace function app.line_amount(p_quantity numeric, p_unit_price bigint)
returns bigint
language sql
immutable
set search_path = pg_catalog
as $$
  select round(p_quantity * p_unit_price)::bigint
$$;

-- Internal-write guard. Columns such as orders.status / orders.paid_amount may
-- only change inside trusted functions, which flip this transaction-local flag.
create or replace function app.internal_write_enabled()
returns boolean
language sql
stable
set search_path = pg_catalog
as $$
  select coalesce(current_setting('qms.internal_write', true), '') = 'on'
$$;

create or replace function app.enable_internal_write()
returns void
language sql
set search_path = pg_catalog
as $$
  select set_config('qms.internal_write', 'on', true)
$$;

create or replace function app.disable_internal_write()
returns void
language sql
set search_path = pg_catalog
as $$
  select set_config('qms.internal_write', 'off', true)
$$;

grant execute on all functions in schema app to authenticated, service_role;
-- Only SECURITY DEFINER functions (running as the schema owner) may open the guard.
revoke execute on function app.enable_internal_write() from public, anon, authenticated, service_role;
revoke execute on function app.disable_internal_write() from public, anon, authenticated, service_role;
