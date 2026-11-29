-- =====================================================================
-- QMS 0007 — Sales business functions (RPC)
-- INVOKER functions run under the caller's RLS; DEFINER functions perform
-- explicit permission checks and open the internal-write guard.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Payload helpers
-- ---------------------------------------------------------------------
create or replace function app.jtext(p jsonb, k text) returns text language sql immutable set search_path = pg_catalog as $$
  select nullif(btrim(p ->> k), '')
$$;
create or replace function app.jbigint(p jsonb, k text, d bigint default 0) returns bigint language sql immutable set search_path = pg_catalog as $$
  select coalesce(nullif(p ->> k, '')::bigint, d)
$$;
create or replace function app.juuid(p jsonb, k text) returns uuid language sql immutable set search_path = pg_catalog as $$
  select nullif(p ->> k, '')::uuid
$$;
create or replace function app.jdate(p jsonb, k text) returns date language sql immutable set search_path = pg_catalog as $$
  select nullif(p ->> k, '')::date
$$;

-- ---------------------------------------------------------------------
-- Quotations
-- ---------------------------------------------------------------------
-- Create or update a quotation with its items atomically.
create or replace function public.save_quotation(p_payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_id uuid := app.juuid(p_payload, 'id');
  v_items jsonb := coalesce(p_payload -> 'items', '[]'::jsonb);
  v_item jsonb;
  v_keep uuid[] := '{}';
  v_item_id uuid;
  v_idx integer := 0;
  v_lead uuid := app.juuid(p_payload, 'lead_id');
  v_status public.quotation_status;
begin
  if jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) = 0 then
    perform app.fail('P0001', 'Quotation harus memiliki minimal satu item');
  end if;
  if jsonb_array_length(v_items) > 200 then
    perform app.fail('P0001', 'Maksimal 200 item per quotation');
  end if;

  if v_id is null then
    insert into public.quotations (customer_id, lead_id, contact_name, title, quotation_date, valid_until, assigned_to, notes, terms)
    values (
      app.juuid(p_payload, 'customer_id'), v_lead, app.jtext(p_payload, 'contact_name'), app.jtext(p_payload, 'title'),
      coalesce(app.jdate(p_payload, 'quotation_date'), app.today()),
      app.jdate(p_payload, 'valid_until'),
      coalesce(app.juuid(p_payload, 'assigned_to'), auth.uid()),
      app.jtext(p_payload, 'notes'), app.jtext(p_payload, 'terms'))
    returning id into v_id;
  else
    select status into v_status from public.quotations where id = v_id;
    if not found then
      perform app.fail('P0002', 'Quotation tidak ditemukan');
    end if;
    if v_status not in ('draft', 'sent') then
      perform app.fail('P0011', 'Quotation yang sudah diputuskan tidak dapat diubah');
    end if;
    -- Neutralize the discount while items change; the final UPDATE sets the real values.
    update public.quotations set discount_amount = 0 where id = v_id;
  end if;

  for v_item in select value from jsonb_array_elements(v_items) loop
    v_item_id := app.juuid(v_item, 'id');
    if v_item_id is not null and exists (select 1 from public.quotation_items where id = v_item_id and quotation_id = v_id) then
      update public.quotation_items
         set product_id = app.juuid(v_item, 'product_id'), sort_order = v_idx, name = app.jtext(v_item, 'name'),
             specification = app.jtext(v_item, 'specification'), quantity = (v_item ->> 'quantity')::numeric,
             unit = coalesce(app.jtext(v_item, 'unit'), 'pcs'), unit_price = app.jbigint(v_item, 'unit_price'),
             discount_amount = app.jbigint(v_item, 'discount_amount')
       where id = v_item_id;
    else
      insert into public.quotation_items (quotation_id, product_id, sort_order, name, specification, quantity, unit, unit_price, discount_amount)
      values (v_id, app.juuid(v_item, 'product_id'), v_idx, app.jtext(v_item, 'name'), app.jtext(v_item, 'specification'),
              (v_item ->> 'quantity')::numeric, coalesce(app.jtext(v_item, 'unit'), 'pcs'),
              app.jbigint(v_item, 'unit_price'), app.jbigint(v_item, 'discount_amount'))
      returning id into v_item_id;
    end if;
    v_keep := v_keep || v_item_id;
    v_idx := v_idx + 1;
  end loop;
  delete from public.quotation_items where quotation_id = v_id and not (id = any (v_keep));

  update public.quotations
     set customer_id = app.juuid(p_payload, 'customer_id'),
         lead_id = v_lead,
         contact_name = app.jtext(p_payload, 'contact_name'),
         title = app.jtext(p_payload, 'title'),
         quotation_date = coalesce(app.jdate(p_payload, 'quotation_date'), quotation_date),
         valid_until = app.jdate(p_payload, 'valid_until'),
         discount_amount = app.jbigint(p_payload, 'discount_amount'),
         additional_cost = app.jbigint(p_payload, 'additional_cost'),
         additional_cost_label = app.jtext(p_payload, 'additional_cost_label'),
         shipping_cost = app.jbigint(p_payload, 'shipping_cost'),
         tax_rate_bp = coalesce(nullif(p_payload ->> 'tax_rate_bp', '')::integer, 0),
         notes = app.jtext(p_payload, 'notes'),
         terms = app.jtext(p_payload, 'terms'),
         assigned_to = coalesce(app.juuid(p_payload, 'assigned_to'), assigned_to)
   where id = v_id;

  -- A lead that gets a quotation moves to the "quotation" stage.
  if v_lead is not null then
    update public.leads set stage = 'quotation'
     where id = v_lead and stage in ('new', 'contacted', 'qualified') and deleted_at is null;
  end if;

  perform app.log_activity('saved', 'quotation', v_id, (select number from public.quotations where id = v_id), null, null);
  return v_id;
end;
$$;

create or replace function app.quotation_next_statuses(p_from public.quotation_status)
returns public.quotation_status[]
language sql
immutable
set search_path = pg_catalog, public
as $$
  select case p_from
    when 'draft' then array['sent', 'approved', 'rejected']::public.quotation_status[]
    when 'sent' then array['draft', 'approved', 'rejected']::public.quotation_status[]
    when 'rejected' then array['draft']::public.quotation_status[]
    else array[]::public.quotation_status[]
  end
$$;

create or replace function public.set_quotation_status(p_id uuid, p_status public.quotation_status, p_note text default null)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_q public.quotations%rowtype;
  v_note text := nullif(btrim(p_note), '');
begin
  if p_status in ('approved', 'rejected') then
    perform app.require_permission('quotations.approve');
  elsif p_status = 'converted' then
    perform app.fail('P0010', 'Gunakan konversi ke pesanan');
  else
    perform app.require_permission('quotations.manage');
  end if;

  select * into v_q from public.quotations where id = p_id for update;
  if not found then
    perform app.fail('P0002', 'Quotation tidak ditemukan');
  end if;
  if not (p_status = any (app.quotation_next_statuses(v_q.status))) then
    perform app.fail('P0010', format('Status quotation tidak dapat diubah dari %s ke %s', v_q.status, p_status));
  end if;
  if p_status = 'approved' and v_q.valid_until < app.today() then
    perform app.fail('P0010', 'Quotation sudah melewati masa berlaku. Perpanjang masa berlaku terlebih dahulu.');
  end if;
  if p_status = 'rejected' and v_note is null then
    perform app.fail('P0001', 'Alasan penolakan wajib diisi');
  end if;
  if p_status in ('sent', 'approved') and not exists (select 1 from public.quotation_items where quotation_id = p_id) then
    perform app.fail('P0001', 'Quotation belum memiliki item');
  end if;

  perform app.enable_internal_write();
  update public.quotations
     set status = p_status,
         sent_at = case when p_status = 'sent' then now() else sent_at end,
         decided_at = case when p_status in ('approved', 'rejected') then now() when p_status = 'draft' then null else decided_at end,
         decided_by = case when p_status in ('approved', 'rejected') then auth.uid() when p_status = 'draft' then null else decided_by end,
         decision_note = case when p_status in ('approved', 'rejected') then v_note when p_status = 'draft' then null else decision_note end
   where id = p_id;
  perform app.disable_internal_write();

  if p_status = 'approved' and v_q.lead_id is not null then
    update public.leads set stage = 'won' where id = v_q.lead_id and stage not in ('won', 'lost');
  end if;

  perform app.log_activity('status_changed', 'quotation', p_id, v_q.number,
    format('Status %s → %s%s', v_q.status, p_status, coalesce(': ' || v_note, '')),
    jsonb_build_object('from', v_q.status, 'to', p_status));
end;
$$;

-- ---------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------
create or replace function app.order_next_statuses(p_from public.order_status)
returns public.order_status[]
language sql
immutable
set search_path = pg_catalog, public
as $$
  select case p_from
    when 'draft' then array['awaiting_payment', 'cancelled']
    when 'awaiting_payment' then array['confirmed', 'on_hold', 'cancelled']
    when 'confirmed' then array['in_design', 'in_production', 'on_hold', 'cancelled']
    when 'in_design' then array['design_approval', 'on_hold', 'cancelled']
    when 'design_approval' then array['in_design', 'in_production', 'on_hold', 'cancelled']
    when 'in_production' then array['quality_control', 'on_hold', 'cancelled']
    when 'quality_control' then array['in_production', 'ready', 'on_hold', 'cancelled']
    when 'ready' then array['in_delivery', 'completed', 'on_hold', 'cancelled']
    when 'in_delivery' then array['ready', 'completed']
    else array[]::text[]
  end::public.order_status[]
$$;

-- Applies a status change (already authorized) and writes history + activity.
create or replace function app.apply_order_status(p_order public.orders, p_to public.order_status, p_note text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform app.enable_internal_write();
  update public.orders
     set status = p_to,
         hold_from_status = case when p_to = 'on_hold' then p_order.status else null end,
         confirmed_at = case when p_to = 'confirmed' and confirmed_at is null then now() else confirmed_at end,
         completed_at = case when p_to = 'completed' then now() else completed_at end,
         cancelled_at = case when p_to = 'cancelled' then now() else cancelled_at end,
         cancelled_by = case when p_to = 'cancelled' then auth.uid() else cancelled_by end,
         cancel_reason = case when p_to = 'cancelled' then p_note else cancel_reason end
   where id = p_order.id;
  insert into public.order_status_history (order_id, from_status, to_status, note, changed_by)
  values (p_order.id, p_order.status, p_to, p_note, auth.uid());
  perform app.disable_internal_write();
  perform app.log_activity('status_changed', 'order', p_order.id, p_order.number,
    format('Status %s → %s%s', p_order.status, p_to, coalesce(': ' || p_note, '')),
    jsonb_build_object('from', p_order.status, 'to', p_to));
end;
$$;
revoke execute on function app.apply_order_status(public.orders, public.order_status, text) from public, anon, authenticated;

create or replace function public.change_order_status(p_id uuid, p_status public.order_status, p_note text default null)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_order public.orders%rowtype;
  v_note text := nullif(btrim(p_note), '');
begin
  if p_status = 'cancelled' then
    perform app.require_permission('orders.cancel');
  else
    perform app.require_permission('orders.status');
  end if;

  select * into v_order from public.orders where id = p_id for update;
  if not found then
    perform app.fail('P0002', 'Pesanan tidak ditemukan');
  end if;
  if v_order.status = p_status then
    perform app.fail('P0010', 'Pesanan sudah berada pada status tersebut');
  end if;

  if v_order.status = 'on_hold' then
    if p_status not in (v_order.hold_from_status, 'cancelled') then
      perform app.fail('P0010', format('Pesanan ditahan dari status %s; lanjutkan ke status tersebut atau batalkan', v_order.hold_from_status));
    end if;
  elsif not (p_status = any (app.order_next_statuses(v_order.status))) then
    perform app.fail('P0010', format('Status pesanan tidak dapat diubah dari %s ke %s', v_order.status, p_status));
  end if;

  if p_status in ('cancelled', 'on_hold') and v_note is null then
    perform app.fail('P0001', case when p_status = 'cancelled' then 'Alasan pembatalan wajib diisi' else 'Alasan penundaan wajib diisi' end);
  end if;
  if v_order.status = 'draft' and p_status <> 'cancelled' and not exists (select 1 from public.order_items where order_id = p_id) then
    perform app.fail('P0001', 'Pesanan belum memiliki item');
  end if;
  if p_status = 'confirmed' and v_order.paid_amount = 0 and v_note is null then
    perform app.fail('P0010', 'Belum ada DP terverifikasi. Isi catatan alasan untuk mengonfirmasi tanpa DP.');
  end if;

  perform app.apply_order_status(v_order, p_status, v_note);
end;
$$;

-- Create or update an order with items. Financial fields and items are only
-- applied while the order is still editable (before production).
create or replace function public.save_order(p_payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_id uuid := app.juuid(p_payload, 'id');
  v_items jsonb := coalesce(p_payload -> 'items', '[]'::jsonb);
  v_item jsonb;
  v_keep uuid[] := '{}';
  v_item_id uuid;
  v_idx integer := 0;
  v_status public.order_status;
  v_editable boolean := true;
begin
  if v_id is null then
    if jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) = 0 then
      perform app.fail('P0001', 'Pesanan harus memiliki minimal satu item');
    end if;
    insert into public.orders (customer_id, title, order_date, deadline, assigned_to)
    values (app.juuid(p_payload, 'customer_id'), app.jtext(p_payload, 'title'),
            coalesce(app.jdate(p_payload, 'order_date'), app.today()), app.jdate(p_payload, 'deadline'),
            coalesce(app.juuid(p_payload, 'assigned_to'), auth.uid()))
    returning id into v_id;
  else
    select status into v_status from public.orders where id = v_id;
    if not found then
      perform app.fail('P0002', 'Pesanan tidak ditemukan');
    end if;
    if v_status in ('completed', 'cancelled') then
      perform app.fail('P0011', 'Pesanan yang sudah selesai atau dibatalkan tidak dapat diubah');
    end if;
    v_editable := app.order_items_editable(v_status);
    if v_editable then
      update public.orders set discount_amount = 0 where id = v_id;
    end if;
  end if;

  if v_editable then
    if jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) = 0 then
      perform app.fail('P0001', 'Pesanan harus memiliki minimal satu item');
    end if;
    if jsonb_array_length(v_items) > 200 then
      perform app.fail('P0001', 'Maksimal 200 item per pesanan');
    end if;
    for v_item in select value from jsonb_array_elements(v_items) loop
      v_item_id := app.juuid(v_item, 'id');
      if v_item_id is not null and exists (select 1 from public.order_items where id = v_item_id and order_id = v_id) then
        update public.order_items
           set product_id = app.juuid(v_item, 'product_id'), sort_order = v_idx, name = app.jtext(v_item, 'name'),
               specification = app.jtext(v_item, 'specification'), quantity = (v_item ->> 'quantity')::numeric,
               unit = coalesce(app.jtext(v_item, 'unit'), 'pcs'), unit_price = app.jbigint(v_item, 'unit_price'),
               discount_amount = app.jbigint(v_item, 'discount_amount'),
               production_method = coalesce(app.jtext(v_item, 'production_method'), 'internal')::public.production_method,
               requires_design = coalesce((v_item ->> 'requires_design')::boolean, true),
               notes = app.jtext(v_item, 'notes')
         where id = v_item_id;
      else
        insert into public.order_items (order_id, product_id, sort_order, name, specification, quantity, unit, unit_price,
                                        discount_amount, production_method, requires_design, notes)
        values (v_id, app.juuid(v_item, 'product_id'), v_idx, app.jtext(v_item, 'name'), app.jtext(v_item, 'specification'),
                (v_item ->> 'quantity')::numeric, coalesce(app.jtext(v_item, 'unit'), 'pcs'), app.jbigint(v_item, 'unit_price'),
                app.jbigint(v_item, 'discount_amount'),
                coalesce(app.jtext(v_item, 'production_method'), 'internal')::public.production_method,
                coalesce((v_item ->> 'requires_design')::boolean, true), app.jtext(v_item, 'notes'))
        returning id into v_item_id;
      end if;
      v_keep := v_keep || v_item_id;
      v_idx := v_idx + 1;
    end loop;
    delete from public.order_items where order_id = v_id and not (id = any (v_keep));

    update public.orders
       set customer_id = app.juuid(p_payload, 'customer_id'),
           order_date = coalesce(app.jdate(p_payload, 'order_date'), order_date),
           discount_amount = app.jbigint(p_payload, 'discount_amount'),
           additional_cost = app.jbigint(p_payload, 'additional_cost'),
           additional_cost_label = app.jtext(p_payload, 'additional_cost_label'),
           shipping_cost = app.jbigint(p_payload, 'shipping_cost'),
           tax_rate_bp = coalesce(nullif(p_payload ->> 'tax_rate_bp', '')::integer, 0)
     where id = v_id;
  end if;

  update public.orders
     set title = app.jtext(p_payload, 'title'),
         deadline = app.jdate(p_payload, 'deadline'),
         shipping_address = app.jtext(p_payload, 'shipping_address'),
         customer_notes = app.jtext(p_payload, 'customer_notes'),
         internal_notes = app.jtext(p_payload, 'internal_notes'),
         assigned_to = coalesce(app.juuid(p_payload, 'assigned_to'), assigned_to)
   where id = v_id;

  perform app.log_activity('saved', 'order', v_id, (select number from public.orders where id = v_id), null, null);
  return v_id;
end;
$$;

-- Approved quotation → order (status: awaiting_payment).
create or replace function public.convert_quotation_to_order(p_quotation_id uuid, p_deadline date default null, p_order_date date default null)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_q public.quotations%rowtype;
  v_order public.orders%rowtype;
begin
  perform app.require_permission('orders.manage');
  perform app.require_permission('quotations.view');

  select * into v_q from public.quotations where id = p_quotation_id for update;
  if not found then
    perform app.fail('P0002', 'Quotation tidak ditemukan');
  end if;
  if v_q.status <> 'approved' then
    perform app.fail('P0010', 'Hanya quotation yang sudah disetujui pelanggan yang dapat dikonversi menjadi pesanan');
  end if;
  if exists (select 1 from public.orders where quotation_id = p_quotation_id) then
    perform app.fail('P0010', 'Quotation ini sudah dikonversi menjadi pesanan');
  end if;
  if p_deadline is not null and p_deadline < coalesce(p_order_date, app.today()) then
    perform app.fail('P0001', 'Deadline tidak boleh sebelum tanggal pesanan');
  end if;

  perform app.enable_internal_write();
  insert into public.orders (customer_id, quotation_id, title, order_date, deadline, assigned_to, customer_notes, tax_rate_bp)
  values (v_q.customer_id, v_q.id, v_q.title, coalesce(p_order_date, app.today()), p_deadline,
          coalesce(v_q.assigned_to, auth.uid()), v_q.notes, v_q.tax_rate_bp)
  returning * into v_order;

  insert into public.order_items (order_id, product_id, quotation_item_id, sort_order, name, specification, quantity, unit, unit_price, discount_amount)
  select v_order.id, qi.product_id, qi.id, qi.sort_order, qi.name, qi.specification, qi.quantity, qi.unit, qi.unit_price, qi.discount_amount
    from public.quotation_items qi
   where qi.quotation_id = v_q.id
   order by qi.sort_order;

  update public.orders
     set discount_amount = v_q.discount_amount, additional_cost = v_q.additional_cost,
         additional_cost_label = v_q.additional_cost_label, shipping_cost = v_q.shipping_cost
   where id = v_order.id
  returning * into v_order;

  update public.quotations set status = 'converted', converted_order_id = v_order.id where id = v_q.id;
  perform app.disable_internal_write();

  insert into public.order_status_history (order_id, from_status, to_status, note, changed_by)
  values (v_order.id, null, 'draft', format('Dibuat dari quotation %s', v_q.number), auth.uid());
  perform app.apply_order_status(v_order, 'awaiting_payment', 'Menunggu DP pelanggan');

  perform app.log_activity('converted', 'quotation', v_q.id, v_q.number, format('Dikonversi menjadi pesanan %s', v_order.number), null);
  return v_order.id;
end;
$$;

-- Initial history row for orders created directly (not from a quotation).
create or replace function app.order_initial_history()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.quotation_id is null then
    insert into public.order_status_history (order_id, from_status, to_status, note, changed_by)
    values (new.id, null, new.status, 'Pesanan dibuat', auth.uid());
  end if;
  return new;
end;
$$;
create trigger orders_initial_history after insert on public.orders for each row execute function app.order_initial_history();

-- ---------------------------------------------------------------------
-- Payments
-- ---------------------------------------------------------------------
create or replace function app.recalc_order_paid(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform app.enable_internal_write();
  update public.orders
     set paid_amount = coalesce((select sum(amount) from public.payments where order_id = p_order_id and status = 'verified'), 0)
   where id = p_order_id;
  perform app.disable_internal_write();
end;
$$;
revoke execute on function app.recalc_order_paid(uuid) from public, anon, authenticated;

create or replace function public.verify_payment(p_id uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_pay public.payments%rowtype;
  v_order public.orders%rowtype;
begin
  perform app.require_permission('payments.verify');
  select * into v_pay from public.payments where id = p_id for update;
  if not found then
    perform app.fail('P0002', 'Pembayaran tidak ditemukan');
  end if;
  if v_pay.status <> 'pending' then
    perform app.fail('P0012', 'Hanya pembayaran pending yang dapat diverifikasi');
  end if;
  select * into v_order from public.orders where id = v_pay.order_id for update;
  if v_order.status = 'cancelled' then
    perform app.fail('P0012', 'Pesanan sudah dibatalkan; pembayaran tidak dapat diverifikasi');
  end if;
  if v_order.paid_amount + v_pay.amount > v_order.grand_total then
    perform app.fail('P0012', format('Pembayaran melebihi sisa tagihan (sisa %s)', v_order.grand_total - v_order.paid_amount));
  end if;

  perform app.enable_internal_write();
  update public.payments
     set status = 'verified', verified_by = auth.uid(), verified_at = now(), verification_note = nullif(btrim(p_note), '')
   where id = p_id;
  perform app.disable_internal_write();
  perform app.recalc_order_paid(v_order.id);
  perform app.log_activity('verified', 'payment', p_id, v_pay.number,
    format('Pembayaran %s untuk %s diverifikasi', v_pay.amount, v_order.number), null);

  -- First verified payment confirms an order that is waiting for its DP.
  if v_order.status = 'awaiting_payment' then
    select * into v_order from public.orders where id = v_order.id;
    perform app.apply_order_status(v_order, 'confirmed', format('Otomatis: pembayaran %s terverifikasi', v_pay.number));
  end if;
end;
$$;

create or replace function public.reject_payment(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_pay public.payments%rowtype;
  v_reason text := nullif(btrim(p_reason), '');
begin
  perform app.require_permission('payments.verify');
  if v_reason is null then
    perform app.fail('P0001', 'Alasan penolakan wajib diisi');
  end if;
  select * into v_pay from public.payments where id = p_id for update;
  if not found then
    perform app.fail('P0002', 'Pembayaran tidak ditemukan');
  end if;
  if v_pay.status <> 'pending' then
    perform app.fail('P0012', 'Hanya pembayaran pending yang dapat ditolak');
  end if;
  perform app.enable_internal_write();
  update public.payments set status = 'rejected', rejected_by = auth.uid(), rejected_at = now(), rejection_reason = v_reason where id = p_id;
  perform app.disable_internal_write();
  perform app.log_activity('rejected', 'payment', p_id, v_pay.number, v_reason, null);
end;
$$;

-- A verified payment is never deleted: it is reversed with a refund that keeps the audit trail.
create or replace function public.refund_payment(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_pay public.payments%rowtype;
  v_reason text := nullif(btrim(p_reason), '');
begin
  perform app.require_permission('payments.refund');
  if v_reason is null then
    perform app.fail('P0001', 'Alasan refund wajib diisi');
  end if;
  select * into v_pay from public.payments where id = p_id for update;
  if not found then
    perform app.fail('P0002', 'Pembayaran tidak ditemukan');
  end if;
  if v_pay.status <> 'verified' then
    perform app.fail('P0012', 'Hanya pembayaran terverifikasi yang dapat direfund');
  end if;
  perform 1 from public.orders where id = v_pay.order_id for update;
  perform app.enable_internal_write();
  update public.payments set status = 'refunded', refunded_by = auth.uid(), refunded_at = now(), refund_reason = v_reason where id = p_id;
  perform app.disable_internal_write();
  perform app.recalc_order_paid(v_pay.order_id);
  perform app.log_activity('refunded', 'payment', p_id, v_pay.number, v_reason, null);
end;
$$;

-- ---------------------------------------------------------------------
-- Leads → customers
-- ---------------------------------------------------------------------
create or replace function public.convert_lead_to_customer(p_lead_id uuid, p_customer_id uuid default null)
returns uuid
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_lead public.leads%rowtype;
  v_customer uuid := p_customer_id;
  v_is_org boolean;
begin
  select * into v_lead from public.leads where id = p_lead_id and deleted_at is null for update;
  if not found then
    perform app.fail('P0002', 'Prospek tidak ditemukan');
  end if;
  if v_lead.customer_id is not null then
    return v_lead.customer_id;
  end if;

  if v_customer is null then
    v_is_org := v_lead.customer_type <> 'individual' and v_lead.company_name is not null;
    insert into public.customers (name, customer_type, company_name, phone, whatsapp, email, notes, account_manager_id)
    values (case when v_is_org then v_lead.company_name else v_lead.name end,
            v_lead.customer_type, v_lead.company_name, v_lead.phone, v_lead.whatsapp, v_lead.email,
            v_lead.needs, coalesce(v_lead.assigned_to, auth.uid()))
    returning id into v_customer;
    if v_is_org then
      insert into public.customer_contacts (customer_id, name, phone, whatsapp, email, is_primary)
      values (v_customer, v_lead.name, v_lead.phone, v_lead.whatsapp, v_lead.email, true);
    end if;
  elsif not exists (select 1 from public.customers where id = v_customer and deleted_at is null) then
    perform app.fail('P0002', 'Pelanggan tidak ditemukan');
  end if;

  update public.leads
     set customer_id = v_customer, converted_at = now(),
         stage = case when stage in ('new', 'contacted') then 'qualified'::public.lead_stage else stage end
   where id = p_lead_id;
  perform app.log_activity('converted', 'lead', p_lead_id, v_lead.name, 'Prospek dikonversi menjadi pelanggan', null);
  return v_customer;
end;
$$;
