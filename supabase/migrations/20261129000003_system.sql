-- =====================================================================
-- QMS 0003 — System: activity logs (audit trail), settings, numbering
-- =====================================================================

-- ---------------------------------------------------------------------
-- Activity log — append-only. Written only by SECURITY DEFINER code.
-- ---------------------------------------------------------------------
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (char_length(action) between 2 and 60),
  entity_type text not null check (char_length(entity_type) between 2 and 40),
  entity_id uuid,
  entity_label text,
  summary text,
  changes jsonb,
  created_at timestamptz not null default now()
);
create index activity_logs_created_idx on public.activity_logs (created_at desc);
create index activity_logs_entity_idx on public.activity_logs (entity_type, entity_id, created_at desc);
create index activity_logs_actor_idx on public.activity_logs (actor_id, created_at desc);

create or replace function app.log_activity(
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_entity_label text default null,
  p_summary text default null,
  p_changes jsonb default null
)
returns void
language sql
security definer
set search_path = pg_catalog, public
as $$
  insert into public.activity_logs (actor_id, action, entity_type, entity_id, entity_label, summary, changes)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, p_entity_label, p_summary, p_changes)
$$;

-- Activity log rows are immutable.
create or replace function app.forbid_change()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception using errcode = 'P0011', message = format('Data %s tidak boleh diubah atau dihapus', tg_table_name);
end;
$$;
create trigger activity_logs_immutable before update or delete on public.activity_logs
  for each row execute function app.forbid_change();

-- Generic audit trigger for master data. TG_ARGV[0] = entity type, TG_ARGV[1] = label column.
create or replace function app.audit_row()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_label text := v_row ->> coalesce(tg_argv[1], 'name');
  v_id uuid;
  v_diff jsonb;
begin
  begin
    v_id := (v_row ->> 'id')::uuid;
  exception when others then
    v_id := null;
  end;
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_object('old', o.value, 'new', n.value))
      into v_diff
      from jsonb_each(v_new) n
      join jsonb_each(v_old) o using (key)
     where n.value is distinct from o.value and n.key not in ('updated_at', 'updated_by', 'last_seen_at');
    if v_diff is null then
      return new;
    end if;
    perform app.log_activity(
      case when (v_old ->> 'deleted_at') is null and (v_new ->> 'deleted_at') is not null then 'archived' else 'updated' end,
      tg_argv[0], v_id, v_label, null, v_diff);
  elsif tg_op = 'INSERT' then
    perform app.log_activity('created', tg_argv[0], v_id, v_label, null, null);
  else
    perform app.log_activity('deleted', tg_argv[0], v_id, v_label, null, v_old);
  end if;
  return coalesce(new, old);
end;
$$;

create trigger profiles_audit after update on public.profiles
  for each row execute function app.audit_row('user', 'full_name');
create trigger roles_audit after insert or update or delete on public.roles
  for each row execute function app.audit_row('role', 'name');

create or replace function app.audit_user_roles()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user text;
  v_role text;
begin
  select full_name into v_user from public.profiles where id = coalesce(new.user_id, old.user_id);
  select name into v_role from public.roles where id = coalesce(new.role_id, old.role_id);
  perform app.log_activity(
    case when tg_op = 'INSERT' then 'role_assigned' else 'role_revoked' end,
    'user', coalesce(new.user_id, old.user_id), v_user,
    format('%s role %s', case when tg_op = 'INSERT' then 'Memberikan' else 'Mencabut' end, v_role), null);
  return coalesce(new, old);
end;
$$;
create trigger user_roles_audit after insert or delete on public.user_roles
  for each row execute function app.audit_user_roles();

create or replace function app.audit_role_permissions()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_role text;
  v_perm text;
begin
  select name into v_role from public.roles where id = coalesce(new.role_id, old.role_id);
  select code into v_perm from public.permissions where id = coalesce(new.permission_id, old.permission_id);
  perform app.log_activity(
    case when tg_op = 'INSERT' then 'permission_granted' else 'permission_revoked' end,
    'role', coalesce(new.role_id, old.role_id), v_role, v_perm, null);
  return coalesce(new, old);
end;
$$;
create trigger role_permissions_audit after insert or delete on public.role_permissions
  for each row execute function app.audit_role_permissions();

-- ---------------------------------------------------------------------
-- System settings (key/value). company_profile is used on documents.
-- ---------------------------------------------------------------------
create table public.system_settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z][a-z0-9_]{1,59}$'),
  value jsonb not null default '{}'::jsonb,
  description text,
  updated_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger system_settings_touch before update on public.system_settings for each row execute function app.touch_updated_at();
create trigger system_settings_audit after insert or update on public.system_settings
  for each row execute function app.audit_row('setting', 'key');

insert into public.system_settings (key, value, description, updated_by) values
  ('company_profile', jsonb_build_object(
      'name', 'Qreativa',
      'tagline', 'Creative agency & custom products',
      'address', '', 'city', '', 'phone', '', 'whatsapp', '', 'email', '', 'website', '', 'npwp', '',
      'bank_accounts', '[]'::jsonb), 'Profil perusahaan untuk dokumen (quotation, invoice)', null),
  ('sales_defaults', jsonb_build_object(
      'quotation_validity_days', 14,
      'default_tax_rate_bp', 0,
      'quotation_terms', 'Harga berlaku sesuai masa berlaku penawaran. Produksi dimulai setelah DP diterima dan desain disetujui.',
      'min_down_payment_percent', 50), 'Bawaan penawaran & pesanan', null);

-- ---------------------------------------------------------------------
-- Document numbering — atomic, gap-free within a transaction, never reused.
--   QRT/ORD/2026/0001 · QRT/QTN/2026/0001 · QRT/PAY/2026/0001 · QRT/CUS/000001
-- ---------------------------------------------------------------------
create table public.document_types (
  id uuid primary key default gen_random_uuid(),
  doc_type text not null unique check (doc_type ~ '^[a-z_]{3,30}$'),
  name text not null,
  prefix text not null check (prefix ~ '^[A-Z0-9]{1,10}$'),
  code text not null check (code ~ '^[A-Z0-9]{1,10}$'),
  yearly_reset boolean not null default true,
  padding integer not null check (padding between 3 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger document_types_touch before update on public.document_types for each row execute function app.touch_updated_at();
create trigger document_types_audit after update on public.document_types
  for each row execute function app.audit_row('document_type', 'name');

create table public.document_sequences (
  id uuid primary key default gen_random_uuid(),
  doc_type text not null references public.document_types (doc_type) on update cascade on delete restrict,
  period_year integer not null default 0 check (period_year = 0 or period_year between 2000 and 2999),
  last_number bigint not null default 0 check (last_number >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (doc_type, period_year)
);
create trigger document_sequences_touch before update on public.document_sequences for each row execute function app.touch_updated_at();

-- A sequence may only move forward (protects against re-issuing numbers).
create or replace function app.guard_sequence_forward()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.last_number < old.last_number then
    raise exception using errcode = 'P0011', message = 'Nomor urut tidak boleh dimundurkan (nomor yang sudah terbit tidak boleh dipakai ulang)';
  end if;
  if new.doc_type <> old.doc_type or new.period_year <> old.period_year then
    raise exception using errcode = 'P0011', message = 'Periode nomor urut tidak dapat diubah';
  end if;
  return new;
end;
$$;
create trigger document_sequences_forward before update on public.document_sequences
  for each row execute function app.guard_sequence_forward();
create trigger document_sequences_no_delete before delete on public.document_sequences
  for each row execute function app.forbid_change();

insert into public.document_types (doc_type, name, prefix, code, yearly_reset, padding) values
  ('customer', 'Pelanggan', 'QRT', 'CUS', false, 6),
  ('lead', 'Prospek', 'QRT', 'LED', true, 4),
  ('quotation', 'Quotation', 'QRT', 'QTN', true, 4),
  ('order', 'Order', 'QRT', 'ORD', true, 4),
  ('payment', 'Pembayaran', 'QRT', 'PAY', true, 4);

-- Issues the next number. Runs in the caller's transaction: the row lock taken by
-- the upsert serializes concurrent callers, and a rollback also rolls back the counter.
create or replace function app.issue_document_number(p_doc_type text)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_type public.document_types%rowtype;
  v_year integer;
  v_number bigint;
begin
  select * into v_type from public.document_types where doc_type = p_doc_type;
  if not found then
    raise exception using errcode = 'P0001', message = format('Jenis dokumen %s tidak dikenal', p_doc_type);
  end if;
  v_year := case when v_type.yearly_reset then extract(year from app.today())::integer else 0 end;

  insert into public.document_sequences (doc_type, period_year, last_number)
  values (p_doc_type, v_year, 1)
  on conflict (doc_type, period_year)
  do update set last_number = public.document_sequences.last_number + 1
  returning last_number into v_number;

  if v_type.yearly_reset then
    return format('%s/%s/%s/%s', v_type.prefix, v_type.code, v_year, lpad(v_number::text, v_type.padding, '0'));
  end if;
  return format('%s/%s/%s', v_type.prefix, v_type.code, lpad(v_number::text, v_type.padding, '0'));
end;
$$;
revoke execute on function app.issue_document_number(text) from public, anon, authenticated;

-- BEFORE INSERT trigger: number is ALWAYS assigned by the database. TG_ARGV[0] = doc type.
create or replace function app.assign_document_number()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  new.number := app.issue_document_number(tg_argv[0]);
  return new;
end;
$$;

-- Numbers are immutable once issued.
create or replace function app.guard_document_number()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.number is distinct from old.number then
    raise exception using errcode = 'P0011', message = 'Nomor dokumen yang sudah terbit tidak dapat diubah';
  end if;
  return new;
end;
$$;

-- Preview the next number without consuming it (for the settings page).
create or replace function public.preview_document_number(p_doc_type text)
returns text
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_type public.document_types%rowtype;
  v_year integer;
  v_next bigint;
begin
  if not app.is_active_user() then
    raise exception using errcode = '42501', message = 'Akses ditolak';
  end if;
  select * into v_type from public.document_types where doc_type = p_doc_type;
  if not found then
    return null;
  end if;
  v_year := case when v_type.yearly_reset then extract(year from app.today())::integer else 0 end;
  select coalesce(max(last_number), 0) + 1 into v_next from public.document_sequences where doc_type = p_doc_type and period_year = v_year;
  if v_type.yearly_reset then
    return format('%s/%s/%s/%s', v_type.prefix, v_type.code, v_year, lpad(v_next::text, v_type.padding, '0'));
  end if;
  return format('%s/%s/%s', v_type.prefix, v_type.code, lpad(v_next::text, v_type.padding, '0'));
end;
$$;
