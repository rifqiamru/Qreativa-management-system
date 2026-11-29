-- =====================================================================
-- QMS 0004 — CRM: customers, contacts, addresses, communications, leads
-- =====================================================================

create type public.customer_type as enum ('individual', 'company', 'government', 'education', 'organization', 'reseller', 'other');
create type public.communication_type as enum ('call', 'whatsapp', 'email', 'meeting', 'visit', 'note', 'stage_change');
create type public.lead_stage as enum ('new', 'contacted', 'qualified', 'quotation', 'won', 'lost');
create type public.lead_source as enum (
  'whatsapp', 'instagram', 'facebook', 'tiktok', 'website', 'marketplace', 'referral', 'walk_in', 'event', 'repeat_order', 'other');

-- Shared format checks (kept loose on purpose: Indonesian numbers vary).
create or replace function app.valid_phone(p text) returns boolean language sql immutable set search_path = pg_catalog as $$
  select p is null or p ~ '^[0-9+() -]{6,20}$'
$$;
create or replace function app.valid_email(p text) returns boolean language sql immutable set search_path = pg_catalog as $$
  select p is null or (char_length(p) <= 254 and p ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
$$;

-- Fill created_by / updated_by from the JWT.
create or replace function app.stamp_actor()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
  end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  name text not null check (char_length(btrim(name)) between 2 and 200),
  customer_type public.customer_type not null default 'individual',
  company_name text check (company_name is null or char_length(company_name) <= 200),
  phone text check (app.valid_phone(phone)),
  whatsapp text check (app.valid_phone(whatsapp)),
  email text check (app.valid_email(email)),
  address text check (address is null or char_length(address) <= 500),
  city text check (city is null or char_length(city) <= 100),
  province text check (province is null or char_length(province) <= 100),
  postal_code text check (postal_code is null or postal_code ~ '^[0-9]{5}$'),
  tax_id text check (tax_id is null or char_length(tax_id) <= 30),
  notes text check (notes is null or char_length(notes) <= 2000),
  account_manager_id uuid references public.profiles (id) on delete set null,
  is_active boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index customers_name_trgm on public.customers using gin (name extensions.gin_trgm_ops);
create index customers_company_trgm on public.customers using gin (company_name extensions.gin_trgm_ops);
create index customers_type_idx on public.customers (customer_type) where deleted_at is null;
create index customers_manager_idx on public.customers (account_manager_id);
create index customers_phone_idx on public.customers (whatsapp);

create trigger customers_number before insert on public.customers for each row execute function app.assign_document_number('customer');
create trigger customers_number_guard before update on public.customers for each row execute function app.guard_document_number();
create trigger customers_actor before insert or update on public.customers for each row execute function app.stamp_actor();
create trigger customers_touch before update on public.customers for each row execute function app.touch_updated_at();
create trigger customers_audit after insert or update or delete on public.customers for each row execute function app.audit_row('customer', 'name');

create table public.customer_contacts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  position text check (position is null or char_length(position) <= 80),
  phone text check (app.valid_phone(phone)),
  whatsapp text check (app.valid_phone(whatsapp)),
  email text check (app.valid_email(email)),
  is_primary boolean not null default false,
  notes text check (notes is null or char_length(notes) <= 500),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index customer_contacts_customer_idx on public.customer_contacts (customer_id);
create unique index customer_contacts_one_primary on public.customer_contacts (customer_id) where is_primary;
create trigger customer_contacts_touch before update on public.customer_contacts for each row execute function app.touch_updated_at();

create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 2 and 60),
  recipient_name text check (recipient_name is null or char_length(recipient_name) <= 120),
  phone text check (app.valid_phone(phone)),
  address text not null check (char_length(btrim(address)) between 5 and 500),
  city text check (city is null or char_length(city) <= 100),
  province text check (province is null or char_length(province) <= 100),
  postal_code text check (postal_code is null or postal_code ~ '^[0-9]{5}$'),
  is_default boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index customer_addresses_customer_idx on public.customer_addresses (customer_id);
create unique index customer_addresses_one_default on public.customer_addresses (customer_id) where is_default;
create trigger customer_addresses_touch before update on public.customer_addresses for each row execute function app.touch_updated_at();

-- Communication history with a customer (calls, WhatsApp, meetings, notes).
create table public.customer_activities (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  activity_type public.communication_type not null default 'note',
  summary text not null check (char_length(btrim(summary)) between 2 and 2000),
  occurred_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index customer_activities_customer_idx on public.customer_activities (customer_id, occurred_at desc);

-- ---------------------------------------------------------------------
-- Leads
-- ---------------------------------------------------------------------
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  name text not null check (char_length(btrim(name)) between 2 and 200),
  company_name text check (company_name is null or char_length(company_name) <= 200),
  customer_type public.customer_type not null default 'individual',
  phone text check (app.valid_phone(phone)),
  whatsapp text check (app.valid_phone(whatsapp)),
  email text check (app.valid_email(email)),
  source public.lead_source not null default 'whatsapp',
  needs text check (needs is null or char_length(needs) <= 2000),
  estimated_budget bigint check (estimated_budget is null or estimated_budget >= 0),
  estimated_quantity numeric(14, 3) check (estimated_quantity is null or estimated_quantity > 0),
  target_date date,
  stage public.lead_stage not null default 'new',
  lost_reason text check (lost_reason is null or char_length(lost_reason) <= 500),
  next_follow_up_at timestamptz,
  assigned_to uuid references public.profiles (id) on delete set null,
  customer_id uuid references public.customers (id) on delete set null,
  converted_at timestamptz,
  notes text check (notes is null or char_length(notes) <= 2000),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint leads_lost_needs_reason check (stage <> 'lost' or lost_reason is not null)
);
create index leads_stage_idx on public.leads (stage) where deleted_at is null;
create index leads_assigned_idx on public.leads (assigned_to);
create index leads_follow_up_idx on public.leads (next_follow_up_at) where deleted_at is null and stage not in ('won', 'lost');
create index leads_name_trgm on public.leads using gin (name extensions.gin_trgm_ops);
create index leads_customer_idx on public.leads (customer_id);

create trigger leads_number before insert on public.leads for each row execute function app.assign_document_number('lead');
create trigger leads_number_guard before update on public.leads for each row execute function app.guard_document_number();
create trigger leads_actor before insert or update on public.leads for each row execute function app.stamp_actor();
create trigger leads_touch before update on public.leads for each row execute function app.touch_updated_at();
create trigger leads_audit after insert or update or delete on public.leads for each row execute function app.audit_row('lead', 'name');

create table public.lead_activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads (id) on delete cascade,
  activity_type public.communication_type not null default 'note',
  summary text not null check (char_length(btrim(summary)) between 2 and 2000),
  occurred_at timestamptz not null default now(),
  next_follow_up_at timestamptz,
  from_stage public.lead_stage,
  to_stage public.lead_stage,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index lead_activities_lead_idx on public.lead_activities (lead_id, occurred_at desc);

-- Stage changes are recorded automatically in the lead timeline.
create or replace function app.log_lead_stage_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.stage is distinct from old.stage then
    insert into public.lead_activities (lead_id, activity_type, summary, from_stage, to_stage, created_by)
    values (new.id, 'stage_change',
            case when new.stage = 'lost' then format('Tahap diubah ke lost: %s', new.lost_reason)
                 else format('Tahap diubah dari %s ke %s', old.stage, new.stage) end,
            old.stage, new.stage, auth.uid());
  end if;
  return new;
end;
$$;
create trigger leads_stage_log after update of stage on public.leads for each row execute function app.log_lead_stage_change();

-- Logging a follow-up activity can move "next follow-up" on the lead.
create or replace function app.apply_lead_follow_up()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.activity_type <> 'stage_change' then
    update public.leads
       set next_follow_up_at = new.next_follow_up_at,
           stage = case when stage = 'new' then 'contacted'::public.lead_stage else stage end
     where id = new.lead_id;
  end if;
  return new;
end;
$$;
create trigger lead_activities_follow_up after insert on public.lead_activities for each row execute function app.apply_lead_follow_up();
