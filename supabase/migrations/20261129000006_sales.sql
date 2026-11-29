-- =====================================================================
-- QMS 0006 — Sales: quotations, orders, items, status history,
-- attachments, order costs (HPP), payments.
--
-- Money: BIGINT Rupiah. Quantities: NUMERIC(14,3). Percentages: basis points.
-- Totals are ALWAYS derived by triggers from the items; values sent by a
-- client are ignored.
--   line_total  = round(qty × unit_price) − line discount
--   subtotal    = Σ line_total
--   taxable     = subtotal − discount + additional_cost
--   tax         = round(taxable × tax_rate_bp / 10000)
--   grand_total = taxable + tax + shipping_cost   (shipping is not taxed)
-- =====================================================================

create type public.quotation_status as enum ('draft', 'sent', 'approved', 'rejected', 'converted');
create type public.order_status as enum (
  'draft', 'awaiting_payment', 'confirmed', 'in_design', 'design_approval', 'in_production',
  'quality_control', 'ready', 'in_delivery', 'completed', 'on_hold', 'cancelled');
create type public.production_method as enum ('internal', 'vendor', 'hybrid');
create type public.cost_kind as enum ('estimate', 'actual');
create type public.cost_category as enum ('material', 'vendor', 'labor', 'production', 'packaging', 'transport', 'other');
create type public.payment_status as enum ('pending', 'verified', 'rejected', 'refunded');
create type public.payment_type as enum ('down_payment', 'installment', 'settlement', 'full_payment');
create type public.payment_method as enum ('bank_transfer', 'cash', 'qris', 'e_wallet', 'card', 'other');
create type public.attachment_category as enum ('brief', 'reference', 'purchase_order', 'contract', 'invoice', 'other');

-- ---------------------------------------------------------------------
-- Quotations
-- ---------------------------------------------------------------------
create table public.quotations (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  customer_id uuid not null references public.customers (id) on delete restrict,
  lead_id uuid references public.leads (id) on delete set null,
  contact_name text check (contact_name is null or char_length(contact_name) <= 120),
  title text not null check (char_length(btrim(title)) between 2 and 200),
  status public.quotation_status not null default 'draft',
  quotation_date date not null default app.today(),
  valid_until date not null,
  subtotal bigint not null default 0 check (subtotal >= 0),
  discount_amount bigint not null default 0 check (discount_amount >= 0),
  additional_cost bigint not null default 0 check (additional_cost >= 0),
  additional_cost_label text check (additional_cost_label is null or char_length(additional_cost_label) <= 80),
  shipping_cost bigint not null default 0 check (shipping_cost >= 0),
  tax_rate_bp integer not null default 0 check (tax_rate_bp between 0 and 10000),
  tax_amount bigint not null default 0 check (tax_amount >= 0),
  grand_total bigint not null default 0 check (grand_total >= 0),
  notes text check (notes is null or char_length(notes) <= 4000),
  terms text check (terms is null or char_length(terms) <= 4000),
  sent_at timestamptz,
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null,
  decision_note text check (decision_note is null or char_length(decision_note) <= 1000),
  converted_order_id uuid,
  assigned_to uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quotations_valid_range check (valid_until >= quotation_date),
  constraint quotations_rejected_reason check (status <> 'rejected' or decision_note is not null),
  constraint quotations_total_formula check (grand_total = subtotal - discount_amount + additional_cost + tax_amount + shipping_cost)
);
create index quotations_customer_idx on public.quotations (customer_id, quotation_date desc);
create index quotations_status_idx on public.quotations (status, quotation_date desc);
create index quotations_lead_idx on public.quotations (lead_id);
create index quotations_title_trgm on public.quotations using gin (title extensions.gin_trgm_ops);

create table public.quotation_items (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.quotations (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  sort_order integer not null default 0,
  name text not null check (char_length(btrim(name)) between 2 and 200),
  specification text check (specification is null or char_length(specification) <= 4000),
  quantity numeric(14, 3) not null check (quantity > 0),
  unit text not null default 'pcs' check (char_length(btrim(unit)) between 1 and 20),
  unit_price bigint not null check (unit_price >= 0),
  discount_amount bigint not null default 0 check (discount_amount >= 0),
  line_total bigint not null default 0 check (line_total >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index quotation_items_quotation_idx on public.quotation_items (quotation_id, sort_order);
create index quotation_items_product_idx on public.quotation_items (product_id);

-- ---------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  customer_id uuid not null references public.customers (id) on delete restrict,
  quotation_id uuid unique references public.quotations (id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 2 and 200),
  order_date date not null default app.today(),
  deadline date,
  status public.order_status not null default 'draft',
  hold_from_status public.order_status,
  subtotal bigint not null default 0 check (subtotal >= 0),
  discount_amount bigint not null default 0 check (discount_amount >= 0),
  additional_cost bigint not null default 0 check (additional_cost >= 0),
  additional_cost_label text check (additional_cost_label is null or char_length(additional_cost_label) <= 80),
  shipping_cost bigint not null default 0 check (shipping_cost >= 0),
  tax_rate_bp integer not null default 0 check (tax_rate_bp between 0 and 10000),
  tax_amount bigint not null default 0 check (tax_amount >= 0),
  grand_total bigint not null default 0 check (grand_total >= 0),
  paid_amount bigint not null default 0 check (paid_amount >= 0),
  balance_due bigint generated always as (grand_total - paid_amount) stored,
  shipping_address text check (shipping_address is null or char_length(shipping_address) <= 1000),
  customer_notes text check (customer_notes is null or char_length(customer_notes) <= 4000),
  internal_notes text check (internal_notes is null or char_length(internal_notes) <= 4000),
  assigned_to uuid references public.profiles (id) on delete set null,
  confirmed_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id) on delete set null,
  cancel_reason text check (cancel_reason is null or char_length(cancel_reason) <= 1000),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_deadline_range check (deadline is null or deadline >= order_date),
  constraint orders_cancel_reason check (status <> 'cancelled' or cancel_reason is not null),
  constraint orders_hold_origin check ((status = 'on_hold') = (hold_from_status is not null)),
  constraint orders_total_formula check (grand_total = subtotal - discount_amount + additional_cost + tax_amount + shipping_cost)
);
create index orders_customer_idx on public.orders (customer_id, order_date desc);
create index orders_status_idx on public.orders (status, deadline);
create index orders_date_idx on public.orders (order_date desc);
create index orders_deadline_idx on public.orders (deadline) where status not in ('completed', 'cancelled');
create index orders_assigned_idx on public.orders (assigned_to);
create index orders_title_trgm on public.orders using gin (title extensions.gin_trgm_ops);

alter table public.quotations
  add constraint quotations_converted_order_fk foreign key (converted_order_id) references public.orders (id) on delete set null;

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  quotation_item_id uuid references public.quotation_items (id) on delete set null,
  sort_order integer not null default 0,
  name text not null check (char_length(btrim(name)) between 2 and 200),
  specification text check (specification is null or char_length(specification) <= 4000),
  quantity numeric(14, 3) not null check (quantity > 0),
  unit text not null default 'pcs' check (char_length(btrim(unit)) between 1 and 20),
  unit_price bigint not null check (unit_price >= 0),
  discount_amount bigint not null default 0 check (discount_amount >= 0),
  line_total bigint not null default 0 check (line_total >= 0),
  production_method public.production_method not null default 'internal',
  requires_design boolean not null default true,
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index order_items_order_idx on public.order_items (order_id, sort_order);
create index order_items_product_idx on public.order_items (product_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  note text check (note is null or char_length(note) <= 1000),
  changed_by uuid references public.profiles (id) on delete set null,
  changed_at timestamptz not null default now()
);
create index order_status_history_order_idx on public.order_status_history (order_id, changed_at desc);
create trigger order_status_history_immutable before update on public.order_status_history
  for each row execute function app.forbid_change();

create table public.order_attachments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  category public.attachment_category not null default 'other',
  file_path text not null unique check (file_path ~ '^orders/[0-9a-f-]{36}/'),
  file_name text not null check (char_length(file_name) between 1 and 200),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 20971520),
  description text check (description is null or char_length(description) <= 500),
  uploaded_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index order_attachments_order_idx on public.order_attachments (order_id, created_at desc);

-- Estimated vs actual cost lines per order (HPP). Kept in its own table so that
-- RLS can hide costs/profit from roles without `costs.view`.
create table public.order_costs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  order_item_id uuid references public.order_items (id) on delete set null,
  kind public.cost_kind not null,
  category public.cost_category not null,
  description text not null check (char_length(btrim(description)) between 2 and 200),
  quantity numeric(14, 3) not null default 1 check (quantity > 0),
  unit_cost bigint not null check (unit_cost >= 0),
  amount bigint not null default 0 check (amount >= 0),
  incurred_on date not null default app.today(),
  notes text check (notes is null or char_length(notes) <= 1000),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index order_costs_order_idx on public.order_costs (order_id, kind);
create index order_costs_incurred_idx on public.order_costs (incurred_on) where kind = 'actual';

-- ---------------------------------------------------------------------
-- Payments
-- ---------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  order_id uuid not null references public.orders (id) on delete restrict,
  customer_id uuid not null references public.customers (id) on delete restrict,
  payment_type public.payment_type not null,
  method public.payment_method not null,
  amount bigint not null check (amount > 0),
  payment_date date not null default app.today(),
  destination_account text check (destination_account is null or char_length(destination_account) <= 120),
  payer_name text check (payer_name is null or char_length(payer_name) <= 120),
  reference_no text check (reference_no is null or char_length(reference_no) <= 80),
  proof_path text check (proof_path is null or proof_path ~ '^payments/'),
  notes text check (notes is null or char_length(notes) <= 1000),
  status public.payment_status not null default 'pending',
  verified_by uuid references public.profiles (id) on delete set null,
  verified_at timestamptz,
  verification_note text check (verification_note is null or char_length(verification_note) <= 500),
  rejected_by uuid references public.profiles (id) on delete set null,
  rejected_at timestamptz,
  rejection_reason text check (rejection_reason is null or char_length(rejection_reason) <= 500),
  refunded_by uuid references public.profiles (id) on delete set null,
  refunded_at timestamptz,
  refund_reason text check (refund_reason is null or char_length(refund_reason) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payments_verified_fields check (status not in ('verified', 'refunded') or (verified_at is not null)),
  constraint payments_rejected_fields check (status <> 'rejected' or (rejected_at is not null and rejection_reason is not null)),
  constraint payments_refunded_fields check (status <> 'refunded' or (refunded_at is not null and refund_reason is not null))
);
create index payments_order_idx on public.payments (order_id, payment_date);
create index payments_customer_idx on public.payments (customer_id);
create index payments_status_idx on public.payments (status, payment_date desc);
create index payments_date_idx on public.payments (payment_date desc) where status = 'verified';

-- =====================================================================
-- Triggers: numbering, actor stamps, timestamps
-- =====================================================================
create trigger quotations_number before insert on public.quotations for each row execute function app.assign_document_number('quotation');
create trigger quotations_number_guard before update on public.quotations for each row execute function app.guard_document_number();
create trigger quotations_actor before insert or update on public.quotations for each row execute function app.stamp_actor();
create trigger quotation_items_touch before update on public.quotation_items for each row execute function app.touch_updated_at();

create trigger orders_number before insert on public.orders for each row execute function app.assign_document_number('order');
create trigger orders_number_guard before update on public.orders for each row execute function app.guard_document_number();
create trigger orders_actor before insert or update on public.orders for each row execute function app.stamp_actor();
create trigger order_items_touch before update on public.order_items for each row execute function app.touch_updated_at();

create trigger order_costs_actor before insert or update on public.order_costs for each row execute function app.stamp_actor();
create trigger order_costs_touch before update on public.order_costs for each row execute function app.touch_updated_at();

create trigger payments_number before insert on public.payments for each row execute function app.assign_document_number('payment');
create trigger payments_number_guard before update on public.payments for each row execute function app.guard_document_number();
create trigger payments_actor before insert or update on public.payments for each row execute function app.stamp_actor();
create trigger payments_touch before update on public.payments for each row execute function app.touch_updated_at();

-- =====================================================================
-- Derived amounts
-- =====================================================================
create or replace function app.compute_line_total()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_gross bigint := app.line_amount(new.quantity, new.unit_price);
begin
  if new.discount_amount > v_gross then
    raise exception using errcode = 'P0001', message = format('Diskon item "%s" melebihi nilai item', new.name);
  end if;
  new.line_total := v_gross - new.discount_amount;
  return new;
end;
$$;
create trigger quotation_items_line before insert or update on public.quotation_items for each row execute function app.compute_line_total();
create trigger order_items_line before insert or update on public.order_items for each row execute function app.compute_line_total();

create or replace function app.compute_cost_amount()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.amount := app.line_amount(new.quantity, new.unit_cost);
  return new;
end;
$$;
create trigger order_costs_amount before insert or update on public.order_costs for each row execute function app.compute_cost_amount();

-- Header totals (BEFORE INSERT/UPDATE on the header). TG_ARGV[0] = items table.
create or replace function app.compute_document_totals()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_subtotal bigint;
  v_taxable bigint;
begin
  if tg_argv[0] = 'quotation_items' then
    select coalesce(sum(line_total), 0) into v_subtotal from public.quotation_items where quotation_id = new.id;
  else
    select coalesce(sum(line_total), 0) into v_subtotal from public.order_items where order_id = new.id;
  end if;
  if new.discount_amount > v_subtotal + new.additional_cost then
    raise exception using errcode = 'P0001', message = 'Diskon tidak boleh melebihi subtotal ditambah biaya tambahan';
  end if;
  v_taxable := v_subtotal - new.discount_amount + new.additional_cost;
  new.subtotal := v_subtotal;
  new.tax_amount := round(v_taxable::numeric * new.tax_rate_bp / 10000)::bigint;
  new.grand_total := v_taxable + new.tax_amount + new.shipping_cost;
  return new;
end;
$$;
create trigger quotations_totals before insert or update on public.quotations for each row execute function app.compute_document_totals('quotation_items');
create trigger orders_totals before insert or update on public.orders for each row execute function app.compute_document_totals('order_items');

-- Item change → recompute the header (fires the header BEFORE UPDATE trigger).
create or replace function app.touch_parent_document()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_table_name = 'quotation_items' then
    update public.quotations set updated_at = now() where id = coalesce(new.quotation_id, old.quotation_id);
    if tg_op = 'UPDATE' and new.quotation_id <> old.quotation_id then
      update public.quotations set updated_at = now() where id = old.quotation_id;
    end if;
  else
    update public.orders set updated_at = now() where id = coalesce(new.order_id, old.order_id);
    if tg_op = 'UPDATE' and new.order_id <> old.order_id then
      update public.orders set updated_at = now() where id = old.order_id;
    end if;
  end if;
  return null;
end;
$$;
create trigger quotation_items_parent after insert or update or delete on public.quotation_items
  for each row execute function app.touch_parent_document();
create trigger order_items_parent after insert or update or delete on public.order_items
  for each row execute function app.touch_parent_document();

-- =====================================================================
-- Locks & integrity rules
-- =====================================================================
create or replace function app.order_items_editable(p_status public.order_status)
returns boolean language sql immutable set search_path = pg_catalog, public as $$
  select p_status in ('draft', 'awaiting_payment', 'confirmed', 'in_design', 'design_approval')
$$;

-- Quotation header: content locked after approval/rejection/conversion; status via functions only.
create or replace function app.guard_quotation()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then
      raise exception using errcode = 'P0011', message = 'Hanya quotation draft yang dapat dihapus';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'draft' and not app.internal_write_enabled() then
      raise exception using errcode = 'P0010', message = 'Quotation baru harus berstatus draft';
    end if;
    return new;
  end if;
  if app.internal_write_enabled() then
    return new;
  end if;
  if new.status is distinct from old.status or new.decided_at is distinct from old.decided_at
     or new.decided_by is distinct from old.decided_by or new.converted_order_id is distinct from old.converted_order_id
     or new.sent_at is distinct from old.sent_at then
    raise exception using errcode = 'P0010', message = 'Status quotation hanya dapat diubah melalui aksi status';
  end if;
  if old.status not in ('draft', 'sent') and (
       new.customer_id, new.title, new.quotation_date, new.valid_until, new.discount_amount, new.additional_cost,
       new.shipping_cost, new.tax_rate_bp, new.notes, new.terms, new.contact_name, new.additional_cost_label, new.lead_id
     ) is distinct from (
       old.customer_id, old.title, old.quotation_date, old.valid_until, old.discount_amount, old.additional_cost,
       old.shipping_cost, old.tax_rate_bp, old.notes, old.terms, old.contact_name, old.additional_cost_label, old.lead_id
     ) then
    raise exception using errcode = 'P0011', message = 'Quotation yang sudah disetujui/ditolak/dikonversi tidak dapat diubah';
  end if;
  return new;
end;
$$;
create trigger quotations_guard before insert or update or delete on public.quotations for each row execute function app.guard_quotation();

create or replace function app.guard_quotation_items()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_status public.quotation_status;
begin
  select status into v_status from public.quotations where id = coalesce(new.quotation_id, old.quotation_id);
  if v_status is null then
    return coalesce(new, old); -- parent being deleted (cascade)
  end if;
  if v_status not in ('draft', 'sent') then
    raise exception using errcode = 'P0011', message = 'Item quotation terkunci karena quotation sudah diputuskan';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger quotation_items_guard before insert or update or delete on public.quotation_items
  for each row execute function app.guard_quotation_items();

-- Order header: status/payment columns via trusted functions only; financial
-- fields locked once production starts; fully locked when completed/cancelled.
create or replace function app.guard_order()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then
      raise exception using errcode = 'P0011', message = 'Hanya pesanan draft yang dapat dihapus. Gunakan pembatalan.';
    end if;
    if exists (select 1 from public.payments where order_id = old.id) then
      raise exception using errcode = 'P0011', message = 'Pesanan yang memiliki transaksi pembayaran tidak dapat dihapus';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    if (new.status <> 'draft' or new.paid_amount <> 0) and not app.internal_write_enabled() then
      raise exception using errcode = 'P0010', message = 'Pesanan baru harus berstatus draft';
    end if;
    return new;
  end if;
  if app.internal_write_enabled() then
    return new;
  end if;
  if (new.status, new.hold_from_status, new.paid_amount, new.confirmed_at, new.completed_at,
      new.cancelled_at, new.cancelled_by, new.cancel_reason, new.quotation_id)
     is distinct from
     (old.status, old.hold_from_status, old.paid_amount, old.confirmed_at, old.completed_at,
      old.cancelled_at, old.cancelled_by, old.cancel_reason, old.quotation_id) then
    raise exception using errcode = 'P0010', message = 'Status dan pembayaran pesanan hanya dapat diubah melalui aksi resmi';
  end if;
  if old.status in ('completed', 'cancelled') and (
       new.title, new.deadline, new.order_date, new.customer_id, new.shipping_address, new.customer_notes,
       new.internal_notes, new.assigned_to, new.discount_amount, new.additional_cost, new.shipping_cost, new.tax_rate_bp
     ) is distinct from (
       old.title, old.deadline, old.order_date, old.customer_id, old.shipping_address, old.customer_notes,
       old.internal_notes, old.assigned_to, old.discount_amount, old.additional_cost, old.shipping_cost, old.tax_rate_bp
     ) then
    raise exception using errcode = 'P0011', message = 'Pesanan yang sudah selesai atau dibatalkan tidak dapat diubah';
  end if;
  if not app.order_items_editable(old.status) and (
       new.customer_id, new.order_date, new.discount_amount, new.additional_cost, new.shipping_cost, new.tax_rate_bp
     ) is distinct from (
       old.customer_id, old.order_date, old.discount_amount, old.additional_cost, old.shipping_cost, old.tax_rate_bp
     ) then
    raise exception using errcode = 'P0011', message = 'Nilai transaksi pesanan terkunci setelah produksi dimulai';
  end if;
  if new.customer_id <> old.customer_id and exists (select 1 from public.payments where order_id = old.id) then
    raise exception using errcode = 'P0011', message = 'Pelanggan tidak dapat diganti karena pesanan sudah memiliki pembayaran';
  end if;
  return new;
end;
$$;
create trigger orders_guard before insert or update or delete on public.orders for each row execute function app.guard_order();

-- Verified payments may never exceed the order total. Checked at COMMIT so that a
-- multi-step item edit inside one transaction is judged on its final state.
create or replace function app.check_order_not_overpaid()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = new.id;
  if found and v_order.paid_amount > v_order.grand_total then
    raise exception using errcode = 'P0012',
      message = format('Total pesanan (%s) tidak boleh lebih kecil dari pembayaran terverifikasi (%s)', v_order.grand_total, v_order.paid_amount);
  end if;
  return null;
end;
$$;
create constraint trigger orders_not_overpaid after insert or update on public.orders
  deferrable initially deferred for each row execute function app.check_order_not_overpaid();

create or replace function app.guard_order_items()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_status public.order_status;
begin
  select status into v_status from public.orders where id = coalesce(new.order_id, old.order_id);
  if v_status is null then
    return coalesce(new, old); -- parent being deleted (cascade)
  end if;
  if app.internal_write_enabled() then
    return coalesce(new, old);
  end if;
  if not app.order_items_editable(v_status) then
    raise exception using errcode = 'P0011', message = 'Item pesanan terkunci setelah produksi dimulai';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger order_items_guard before insert or update or delete on public.order_items
  for each row execute function app.guard_order_items();

-- Order costs: the order must not be cancelled; the item must belong to the order.
create or replace function app.guard_order_costs()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_status public.order_status;
begin
  select status into v_status from public.orders where id = coalesce(new.order_id, old.order_id);
  if v_status is null then
    return coalesce(new, old);
  end if;
  if v_status = 'cancelled' then
    raise exception using errcode = 'P0011', message = 'Biaya pesanan yang dibatalkan tidak dapat diubah';
  end if;
  if tg_op <> 'DELETE' and new.order_item_id is not null
     and not exists (select 1 from public.order_items where id = new.order_item_id and order_id = new.order_id) then
    raise exception using errcode = 'P0001', message = 'Item tidak termasuk dalam pesanan ini';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger order_costs_guard before insert or update or delete on public.order_costs
  for each row execute function app.guard_order_costs();

-- Payments: new payments are pending; customer comes from the order; state
-- columns are changed only by verify/reject/refund; nothing is ever deleted.
create or replace function app.guard_payment()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_order public.orders%rowtype;
begin
  if tg_op = 'DELETE' then
    raise exception using errcode = 'P0012', message = 'Pembayaran tidak dapat dihapus. Gunakan penolakan atau refund.';
  end if;
  if tg_op = 'INSERT' then
    select * into v_order from public.orders where id = new.order_id;
    if not found then
      raise exception using errcode = '23503', message = 'Pesanan tidak ditemukan';
    end if;
    if v_order.status in ('draft', 'cancelled') then
      raise exception using errcode = 'P0012', message = 'Pembayaran hanya dapat dicatat untuk pesanan aktif (bukan draft/dibatalkan)';
    end if;
    new.customer_id := v_order.customer_id;
    new.status := 'pending';
    new.verified_by := null; new.verified_at := null; new.verification_note := null;
    new.rejected_by := null; new.rejected_at := null; new.rejection_reason := null;
    new.refunded_by := null; new.refunded_at := null; new.refund_reason := null;
    return new;
  end if;
  if app.internal_write_enabled() then
    return new;
  end if;
  if (new.status, new.verified_by, new.verified_at, new.rejected_by, new.rejected_at, new.rejection_reason,
      new.refunded_by, new.refunded_at, new.refund_reason, new.order_id, new.customer_id, new.verification_note)
     is distinct from
     (old.status, old.verified_by, old.verified_at, old.rejected_by, old.rejected_at, old.rejection_reason,
      old.refunded_by, old.refunded_at, old.refund_reason, old.order_id, old.customer_id, old.verification_note) then
    raise exception using errcode = 'P0012', message = 'Status pembayaran hanya dapat diubah melalui verifikasi, penolakan, atau refund';
  end if;
  if old.status <> 'pending' then
    raise exception using errcode = 'P0012', message = 'Pembayaran yang sudah diproses tidak dapat diubah';
  end if;
  return new;
end;
$$;
create trigger payments_guard before insert or update or delete on public.payments for each row execute function app.guard_payment();

-- =====================================================================
-- Activity log for transactional documents
-- =====================================================================
create trigger quotations_audit after insert or delete on public.quotations for each row execute function app.audit_row('quotation', 'number');
create trigger orders_audit after insert or delete on public.orders for each row execute function app.audit_row('order', 'number');
create trigger payments_audit after insert on public.payments for each row execute function app.audit_row('payment', 'number');
create trigger order_costs_audit after insert or update or delete on public.order_costs for each row execute function app.audit_row('order_cost', 'description');
create trigger order_attachments_audit after insert or delete on public.order_attachments for each row execute function app.audit_row('order_attachment', 'file_name');
