-- =====================================================================
-- QMS SQL integration tests — Phase 1 core flows.
-- Runs as superuser for setup, then switches to the `authenticated` role
-- with a JWT subject to exercise RLS, triggers and RPCs like PostgREST does.
-- Any failed assertion raises and stops the run (ON_ERROR_STOP).
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create schema tests;
grant usage on schema tests to authenticated;

create function tests.login(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), false);
  select set_config('request.jwt.claims', case when p_uid is null then '' else json_build_object('sub', p_uid, 'role', 'authenticated')::text end, false);
$$;

create function tests.eq(p_actual anyelement, p_expected anyelement, p_label text) returns void language plpgsql as $$
begin
  if p_actual is distinct from p_expected then
    raise exception 'ASSERT FAILED [%]: expected %, got %', p_label, p_expected, p_actual;
  end if;
end $$;

create function tests.ok(p_cond boolean, p_label text) returns void language plpgsql as $$
begin
  if not coalesce(p_cond, false) then
    raise exception 'ASSERT FAILED [%]', p_label;
  end if;
end $$;

create function tests.expect_error(p_sql text, p_state text, p_label text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlstate <> p_state then
      raise exception 'ASSERT FAILED [%]: expected SQLSTATE %, got % (%)', p_label, p_state, sqlstate, sqlerrm;
    end if;
    return;
  end;
  raise exception 'ASSERT FAILED [%]: expected SQLSTATE % but statement succeeded', p_label, p_state;
end $$;
grant execute on all functions in schema tests to authenticated;

-- ---------------------------------------------------------------------
-- Users. The first sign-up becomes Owner automatically.
-- ---------------------------------------------------------------------
select tests.eq(public.setup_required(), true, 'setup required before first user');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'owner@qreativa.test', '{"full_name":"Owner Q"}');
select tests.eq(public.setup_required(), false, 'setup done after first user');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a2', 'sales@qreativa.test', '{"full_name":"Sales Q"}'),
  ('00000000-0000-0000-0000-0000000000a3', 'finance@qreativa.test', '{"full_name":"Finance Q"}'),
  ('00000000-0000-0000-0000-0000000000a4', 'designer@qreativa.test', '{"full_name":"Designer Q"}'),
  ('00000000-0000-0000-0000-0000000000a5', 'viewer@qreativa.test', '{"full_name":"Viewer Q"}'),
  ('00000000-0000-0000-0000-0000000000a6', 'norole@qreativa.test', '{"full_name":"No Role"}'),
  ('00000000-0000-0000-0000-0000000000a7', 'admin@qreativa.test', '{"full_name":"Admin Q"}');

select tests.eq((select count(*) from public.profiles)::int, 7, 'profiles created by trigger');
select tests.eq((select count(*) from public.user_roles ur join public.roles r on r.id = ur.role_id where r.code = 'owner')::int, 1, 'exactly one owner');
select tests.ok(app.is_owner('00000000-0000-0000-0000-0000000000a1'), 'first user is owner');
select tests.ok(not app.is_owner('00000000-0000-0000-0000-0000000000a2'), 'second user is not owner');

-- Owner assigns roles (through RLS, as a real request would).
set role authenticated;
select tests.login('00000000-0000-0000-0000-0000000000a1');
insert into public.user_roles (user_id, role_id)
select u.uid::uuid, r.id from (values
  ('00000000-0000-0000-0000-0000000000a2', 'sales'),
  ('00000000-0000-0000-0000-0000000000a3', 'finance'),
  ('00000000-0000-0000-0000-0000000000a4', 'designer'),
  ('00000000-0000-0000-0000-0000000000a5', 'viewer'),
  ('00000000-0000-0000-0000-0000000000a7', 'admin')) u(uid, code)
join public.roles r on r.code = u.code;
select tests.ok((public.my_access() ->> 'is_owner')::boolean, 'my_access owner flag');
select tests.ok(jsonb_array_length(public.my_access() -> 'permissions') = (select count(*) from public.permissions), 'owner has all permissions');

-- Admin cannot grant Owner; Owner cannot remove the last Owner or deactivate self.
select tests.login('00000000-0000-0000-0000-0000000000a7');
select tests.expect_error($$insert into public.user_roles (user_id, role_id) select '00000000-0000-0000-0000-0000000000a2', id from public.roles where code = 'owner'$$, '42501', 'admin cannot grant owner');
select tests.expect_error($$insert into public.role_permissions (role_id, permission_id) select r.id, p.id from public.roles r, public.permissions p where r.code = 'viewer' and p.code = 'orders.manage'$$, '42501', 'admin cannot edit role permissions');
select tests.login('00000000-0000-0000-0000-0000000000a1');
select tests.expect_error($$delete from public.user_roles where user_id = '00000000-0000-0000-0000-0000000000a1'$$, 'P0001', 'last owner cannot be removed');
select tests.expect_error($$update public.profiles set is_active = false where id = '00000000-0000-0000-0000-0000000000a1'$$, 'P0001', 'cannot deactivate self');

-- A user without roles sees no business data and cannot write.
select tests.login('00000000-0000-0000-0000-0000000000a6');
select tests.eq(jsonb_array_length(public.my_access() -> 'permissions'), 0, 'no-role user has no permissions');
select tests.eq((select count(*) from public.product_categories)::int, 7, 'active user can read categories');
select tests.expect_error($$insert into public.customers (name) values ('Hacker')$$, '42501', 'no-role user cannot insert customer');
select tests.expect_error($$update public.profiles set email = 'x@y.z' where id = '00000000-0000-0000-0000-0000000000a6'$$, '42501', 'user cannot change own email');

-- ---------------------------------------------------------------------
-- CRM & numbering
-- ---------------------------------------------------------------------
select tests.login('00000000-0000-0000-0000-0000000000a2');
insert into public.customers (name, customer_type, whatsapp, email) values ('PT Kopi Banyumas', 'company', '081234567890', 'po@kopi.test');
insert into public.customers (name, customer_type) values ('Universitas Jenderal', 'education');
select tests.eq((select number from public.customers where name = 'PT Kopi Banyumas'), 'QRT/CUS/000001', 'customer number 1');
select tests.eq((select number from public.customers where name = 'Universitas Jenderal'), 'QRT/CUS/000002', 'customer number 2');
select tests.eq((select created_by from public.customers where name = 'PT Kopi Banyumas'), '00000000-0000-0000-0000-0000000000a2'::uuid, 'created_by stamped');
select tests.expect_error($$update public.customers set number = 'QRT/CUS/999999' where name = 'PT Kopi Banyumas'$$, 'P0011', 'customer number immutable');
select tests.expect_error($$insert into public.customers (name, email) values ('Bad Email', 'not-an-email')$$, '23514', 'email check constraint');

select tests.login('00000000-0000-0000-0000-0000000000a4');
select tests.expect_error($$insert into public.customers (name) values ('By Designer')$$, '42501', 'designer cannot create customer');
select tests.eq((select count(*) from public.customers)::int, 2, 'designer can view customers');

-- Lead → customer conversion
select tests.login('00000000-0000-0000-0000-0000000000a2');
insert into public.leads (name, company_name, customer_type, whatsapp, source, needs, estimated_budget)
values ('Bu Rina', 'Dinas Pariwisata', 'government', '0811111111', 'instagram', '200 seminar kit', 15000000);
select tests.ok((select number like 'QRT/LED/%/0001' from public.leads where name = 'Bu Rina'), 'lead number format');
insert into public.lead_activities (lead_id, activity_type, summary, next_follow_up_at)
select id, 'whatsapp', 'Kirim katalog seminar kit', now() + interval '2 days' from public.leads where name = 'Bu Rina';
select tests.eq((select stage from public.leads where name = 'Bu Rina'), 'contacted'::public.lead_stage, 'follow-up moves new → contacted');
select tests.expect_error($$update public.leads set stage = 'lost' where name = 'Bu Rina'$$, '23514', 'lost needs reason');
select public.convert_lead_to_customer((select id from public.leads where name = 'Bu Rina')) as lead_customer_id \gset
select tests.eq((select name from public.customers where id = :'lead_customer_id'), 'Dinas Pariwisata', 'org lead → customer named after company');
select tests.eq((select count(*) from public.customer_contacts where customer_id = :'lead_customer_id' and is_primary)::int, 1, 'primary contact created');
select tests.eq((select customer_id from public.leads where name = 'Bu Rina'), :'lead_customer_id'::uuid, 'lead linked to customer');
select tests.ok((select count(*) >= 2 from public.lead_activities where lead_id = (select id from public.leads where name = 'Bu Rina') and activity_type = 'stage_change'), 'stage changes logged');

-- ---------------------------------------------------------------------
-- Quotation: server-side totals, locking, approval, conversion
-- ---------------------------------------------------------------------
select public.save_quotation(jsonb_build_object(
  'customer_id', (select id from public.customers where name = 'PT Kopi Banyumas'),
  'lead_id', (select id from public.leads where name = 'Bu Rina'),
  'title', 'Merchandise launching kopi',
  'valid_until', (app.today() + 14)::text,
  'discount_amount', 2, 'additional_cost', 50000, 'additional_cost_label', 'Biaya desain',
  'shipping_cost', 25000, 'tax_rate_bp', 1100,
  'grand_total', 1, -- ignored by the server
  'items', jsonb_build_array(
    jsonb_build_object('name', 'Tumbler custom', 'quantity', 100, 'unit', 'pcs', 'unit_price', 25000, 'discount_amount', 50000),
    jsonb_build_object('name', 'Totebag kanvas', 'quantity', 1.5, 'unit', 'lusin', 'unit_price', 1000001)))) as qid \gset

select tests.eq((select subtotal from public.quotations where id = :'qid'), 3950002::bigint, 'quotation subtotal (half-up rounding)');
select tests.eq((select tax_amount from public.quotations where id = :'qid'), 440000::bigint, 'quotation tax 11% of taxable');
select tests.eq((select grand_total from public.quotations where id = :'qid'), 4465000::bigint, 'quotation grand total');
select tests.ok((select number like 'QRT/QTN/%/0001' from public.quotations where id = :'qid'), 'quotation number format');
select tests.eq((select stage from public.leads where name = 'Bu Rina'), 'quotation'::public.lead_stage, 'lead stage moves to quotation');

-- Totals cannot be forged by a direct update.
update public.quotations set grand_total = 10, subtotal = 10 where id = :'qid';
select tests.eq((select grand_total from public.quotations where id = :'qid'), 4465000::bigint, 'forged totals are recomputed');
select tests.expect_error(format($$update public.quotations set status = 'approved' where id = %L$$, :'qid'), 'P0010', 'quotation status only via RPC');

-- Update: replace items (one removed, one changed).
select public.save_quotation(jsonb_build_object(
  'id', :'qid', 'customer_id', (select customer_id from public.quotations where id = :'qid'),
  'lead_id', (select id from public.leads where name = 'Bu Rina'),
  'title', 'Merchandise launching kopi (revisi)', 'valid_until', (app.today() + 14)::text, 'tax_rate_bp', 0,
  'items', jsonb_build_array(jsonb_build_object(
    'id', (select id from public.quotation_items where quotation_id = :'qid' and name = 'Tumbler custom'),
    'name', 'Tumbler custom', 'quantity', 120, 'unit_price', 25000)))) is not null as saved \gset
select tests.eq((select count(*) from public.quotation_items where quotation_id = :'qid')::int, 1, 'removed item deleted');
select tests.eq((select grand_total from public.quotations where id = :'qid'), 3000000::bigint, 'grand total after revision');

select tests.login('00000000-0000-0000-0000-0000000000a5');
select tests.expect_error(format($$select public.set_quotation_status(%L, 'approved')$$, :'qid'), '42501', 'viewer cannot approve');

select tests.login('00000000-0000-0000-0000-0000000000a2');
select public.set_quotation_status(:'qid', 'sent');
select tests.expect_error(format($$select public.set_quotation_status(%L, 'rejected')$$, :'qid'), 'P0001', 'reject needs reason');
select public.set_quotation_status(:'qid', 'approved', 'Disetujui via WhatsApp');
select tests.eq((select stage from public.leads where name = 'Bu Rina'), 'won'::public.lead_stage, 'approval wins the lead');
select tests.expect_error(format($$update public.quotations set title = 'x x' where id = %L$$, :'qid'), 'P0011', 'approved quotation is locked');
select tests.expect_error(format($$update public.quotation_items set quantity = 1 where quotation_id = %L$$, :'qid'), 'P0011', 'approved quotation items are locked');
select tests.expect_error(format($$delete from public.quotations where id = %L$$, :'qid'), 'P0011', 'only draft quotations can be deleted');

select public.convert_quotation_to_order(:'qid', app.today() + 10) as oid \gset
select tests.eq((select status from public.orders where id = :'oid'), 'awaiting_payment'::public.order_status, 'converted order awaits payment');
select tests.ok((select number like 'QRT/ORD/%/0001' from public.orders where id = :'oid'), 'order number format');
select tests.eq((select grand_total from public.orders where id = :'oid'), 3000000::bigint, 'order total equals quotation');
select tests.eq((select count(*) from public.order_items where order_id = :'oid')::int, 1, 'items copied');
select tests.eq((select status from public.quotations where id = :'qid'), 'converted'::public.quotation_status, 'quotation marked converted');
select tests.expect_error(format($$select public.convert_quotation_to_order(%L)$$, :'qid'), 'P0010', 'cannot convert twice');
select tests.eq((select count(*) from public.order_status_history where order_id = :'oid')::int, 2, 'history: draft + awaiting_payment');

-- Order status & payment columns are protected.
select tests.expect_error(format($$update public.orders set status = 'completed' where id = %L$$, :'oid'), 'P0010', 'order status only via RPC');
select tests.expect_error(format($$update public.orders set paid_amount = 3000000 where id = %L$$, :'oid'), 'P0010', 'paid amount only via payments');
select tests.expect_error(format($$select public.change_order_status(%L, 'completed')$$, :'oid'), 'P0010', 'invalid transition rejected');
select tests.expect_error(format($$select public.change_order_status(%L, 'confirmed')$$, :'oid'), 'P0010', 'confirm without DP needs a note');

-- ---------------------------------------------------------------------
-- Payments
-- ---------------------------------------------------------------------
insert into public.payments (order_id, customer_id, payment_type, method, amount, status)
values (:'oid', :'lead_customer_id', 'down_payment', 'bank_transfer', 1500000, 'verified')
returning id as pay1, status as pay1_status, customer_id as pay1_customer \gset
select tests.eq(:'pay1_status'::public.payment_status, 'pending'::public.payment_status, 'new payment forced to pending');
select tests.eq(:'pay1_customer'::uuid, (select customer_id from public.orders where id = :'oid'), 'payment customer taken from order');
select tests.eq((select paid_amount from public.orders where id = :'oid'), 0::bigint, 'pending payment is not counted');
select tests.expect_error(format($$select public.verify_payment(%L)$$, :'pay1'), '42501', 'sales cannot verify');
select tests.expect_error(format($$update public.payments set status = 'verified' where id = %L$$, :'pay1'), 'P0012', 'status not directly editable');

select tests.login('00000000-0000-0000-0000-0000000000a3');
select public.verify_payment(:'pay1', 'Masuk BCA');
select tests.eq((select paid_amount from public.orders where id = :'oid'), 1500000::bigint, 'verified payment counted');
select tests.eq((select status from public.orders where id = :'oid'), 'confirmed'::public.order_status, 'DP auto-confirms order');
select tests.eq((select balance_due from public.orders where id = :'oid'), 1500000::bigint, 'balance due');

-- Verified payments cannot be deleted (no policy → nothing deleted; superuser blocked by trigger).
delete from public.payments where id = :'pay1';
select tests.eq((select count(*) from public.payments where id = :'pay1')::int, 1, 'RLS: verified payment not deleted');

insert into public.payments (order_id, customer_id, payment_type, method, amount)
values (:'oid', :'lead_customer_id', 'settlement', 'cash', 2000000) returning id as pay2 \gset
select tests.expect_error(format($$select public.verify_payment(%L)$$, :'pay2'), 'P0012', 'overpayment rejected');
select tests.expect_error(format($$select public.reject_payment(%L, '')$$, :'pay2'), 'P0001', 'reject needs a reason');
select public.reject_payment(:'pay2', 'Nominal salah');
select tests.eq((select status from public.payments where id = :'pay2'), 'rejected'::public.payment_status, 'payment rejected');
select tests.expect_error(format($$select public.verify_payment(%L)$$, :'pay2'), 'P0012', 'rejected payment cannot be verified');

-- Refund keeps the row, reverses the amount and leaves an audit trail.
select public.refund_payment(:'pay1', 'Salah transfer, dikembalikan');
select tests.eq((select status from public.payments where id = :'pay1'), 'refunded'::public.payment_status, 'payment refunded');
select tests.eq((select paid_amount from public.orders where id = :'oid'), 0::bigint, 'refund reverses paid amount');
select tests.eq((select count(*) from public.activity_logs where entity_id = :'pay1' and action in ('created', 'verified', 'refunded'))::int, 3, 'payment audit trail');
select tests.expect_error(format($$select public.refund_payment(%L, 'lagi')$$, :'pay1'), 'P0012', 'cannot refund twice');

-- ---------------------------------------------------------------------
-- Costs (HPP) are hidden from roles without costs.view
-- ---------------------------------------------------------------------
insert into public.order_costs (order_id, kind, category, description, quantity, unit_cost)
values (:'oid', 'estimate', 'material', 'Tumbler polos', 120, 12500),
       (:'oid', 'actual', 'vendor', 'Sablon vendor', 1, 400000);
select tests.eq((select estimated_cost from public.order_financials where order_id = :'oid'), 1500000::bigint, 'estimated cost');
select tests.eq((select estimated_profit from public.order_financials where order_id = :'oid'), 1500000::bigint, 'estimated profit');
select tests.eq((select actual_cost from public.order_financials where order_id = :'oid'), 400000::bigint, 'actual cost');
select tests.login('00000000-0000-0000-0000-0000000000a4');
select tests.eq((select count(*) from public.order_costs)::int, 0, 'designer cannot read costs');
select tests.eq((select count(*) from public.order_financials)::int, 0, 'designer cannot read profitability');
select tests.eq((select count(*) from public.payments)::int, 0, 'designer cannot read payments');
select tests.ok(public.dashboard_summary(app.today() - 30, app.today()) -> 'payments_received' = 'null'::jsonb, 'dashboard hides finance from designer');
select tests.ok((public.dashboard_summary(app.today() - 30, app.today()) -> 'orders' ->> 'new')::int >= 1, 'dashboard shows order counts');

-- ---------------------------------------------------------------------
-- Status workflow, item locks, hold/resume, cancellation
-- ---------------------------------------------------------------------
select tests.login('00000000-0000-0000-0000-0000000000a2');
select public.change_order_status(:'oid', 'in_design');
select public.change_order_status(:'oid', 'design_approval');
select public.change_order_status(:'oid', 'in_production');
select tests.expect_error(format($$update public.order_items set quantity = 1 where order_id = %L$$, :'oid'), 'P0011', 'items locked in production');
select tests.expect_error(format($$update public.orders set discount_amount = 1000 where id = %L$$, :'oid'), 'P0011', 'financials locked in production');
update public.orders set deadline = app.today() + 20, internal_notes = 'Prioritas' where id = :'oid';
select tests.eq((select internal_notes from public.orders where id = :'oid'), 'Prioritas', 'non-financial fields still editable');
select tests.expect_error(format($$select public.change_order_status(%L, 'on_hold')$$, :'oid'), 'P0001', 'hold needs a reason');
select public.change_order_status(:'oid', 'on_hold', 'Menunggu bahan');
select tests.expect_error(format($$select public.change_order_status(%L, 'ready')$$, :'oid'), 'P0010', 'resume only to previous status');
select public.change_order_status(:'oid', 'in_production', 'Bahan datang');
select tests.eq((select hold_from_status from public.orders where id = :'oid'), null::public.order_status, 'hold origin cleared');
select tests.expect_error(format($$select public.change_order_status(%L, 'cancelled', 'Batal')$$, :'oid'), '42501', 'sales cannot cancel');

select tests.login('00000000-0000-0000-0000-0000000000a1');
select tests.expect_error(format($$select public.change_order_status(%L, 'cancelled')$$, :'oid'), 'P0001', 'cancel needs a reason');
select public.change_order_status(:'oid', 'cancelled', 'Pelanggan membatalkan event');
select tests.eq((select cancel_reason from public.orders where id = :'oid'), 'Pelanggan membatalkan event', 'cancel reason stored');
select tests.expect_error(format($$delete from public.orders where id = %L$$, :'oid'), 'P0011', 'cancelled order cannot be deleted');
select tests.expect_error(format($$insert into public.payments (order_id, customer_id, payment_type, method, amount) values (%L, %L, 'settlement', 'cash', 1000)$$, :'oid', :'lead_customer_id'), 'P0012', 'no payments on cancelled order');
select tests.ok((select count(*) = 9 from public.order_status_history where order_id = :'oid'), 'every status change recorded');
select tests.ok((select bool_and(changed_by is not null) from public.order_status_history where order_id = :'oid' and from_status is not null), 'history records actor');

-- Direct order: draft can be deleted while it has no payments.
select public.save_order(jsonb_build_object(
  'customer_id', (select id from public.customers where name = 'Universitas Jenderal'),
  'title', 'Kaos panitia', 'deadline', (app.today() + 7)::text,
  'items', jsonb_build_array(jsonb_build_object('name', 'Kaos sablon', 'quantity', 50, 'unit_price', 65000, 'production_method', 'vendor')))) as oid2 \gset
select tests.eq((select status from public.orders where id = :'oid2'), 'draft'::public.order_status, 'direct order starts as draft');
select tests.eq((select grand_total from public.orders where id = :'oid2'), 3250000::bigint, 'direct order total');
select tests.ok((select number like 'QRT/ORD/%/0002' from public.orders where id = :'oid2'), 'order numbers continue');
select tests.expect_error(format($$insert into public.payments (order_id, customer_id, payment_type, method, amount) values (%L, %L, 'down_payment', 'cash', 1000)$$, :'oid2', :'lead_customer_id'), 'P0012', 'no payments on draft order');
delete from public.orders where id = :'oid2';
select tests.eq((select count(*) from public.orders where id = :'oid2')::int, 0, 'draft order deleted');

-- Deleted documents never release their numbers.
select public.save_order(jsonb_build_object(
  'customer_id', (select id from public.customers where name = 'Universitas Jenderal'), 'title', 'Kaos panitia 2',
  'items', jsonb_build_array(jsonb_build_object('name', 'Kaos', 'quantity', 1, 'unit_price', 1)))) as oid3 \gset
select tests.ok((select number like 'QRT/ORD/%/0003' from public.orders where id = :'oid3'), 'deleted number not reused');

-- ---------------------------------------------------------------------
-- Numbering & audit immutability
-- ---------------------------------------------------------------------
select tests.expect_error($$update public.document_sequences set last_number = 0 where doc_type = 'order'$$, 'P0011', 'sequence cannot move backwards');
update public.document_sequences set last_number = last_number + 10 where doc_type = 'customer';
select tests.eq(public.preview_document_number('customer'), 'QRT/CUS/000014', 'sequence may jump forward');
select tests.expect_error($$update public.document_types set padding = 2 where doc_type = 'order'$$, '23514', 'padding range');

-- Deactivated users lose access immediately.
update public.profiles set is_active = false where id = '00000000-0000-0000-0000-0000000000a2';
select tests.login('00000000-0000-0000-0000-0000000000a2');
select tests.eq((select count(*) from public.customers)::int, 0, 'deactivated user sees nothing');

reset role;
select tests.expect_error($$delete from public.payments$$, 'P0012', 'payments never deleted, even by superuser');
select tests.expect_error($$update public.activity_logs set summary = 'x'$$, 'P0011', 'activity log immutable');
select tests.ok((select count(*) > 20 from public.activity_logs), 'activity log populated');

\echo 'core flows: OK'
