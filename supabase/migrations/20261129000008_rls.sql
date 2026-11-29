-- =====================================================================
-- QMS 0008 — Row Level Security
-- Every business table has RLS enabled. Policies call app.has_permission(),
-- which also requires an ACTIVE profile, so deactivated users lose access
-- immediately even while their JWT is still valid.
-- =====================================================================

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'roles', 'permissions', 'role_permissions', 'user_roles',
    'activity_logs', 'system_settings', 'document_types', 'document_sequences',
    'customers', 'customer_contacts', 'customer_addresses', 'customer_activities', 'leads', 'lead_activities',
    'product_categories', 'products',
    'quotations', 'quotation_items', 'orders', 'order_items', 'order_status_history', 'order_attachments',
    'order_costs', 'payments'
  ] loop
    -- ENABLE (not FORCE): the owning role used by SECURITY DEFINER functions bypasses RLS.
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ---------- Identity & access ----------
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or app.is_active_user());
create policy profiles_update on public.profiles for update to authenticated
  using ((id = auth.uid() and app.is_active_user()) or app.has_permission('users.manage'))
  with check ((id = auth.uid() and app.is_active_user()) or app.has_permission('users.manage'));

create policy roles_select on public.roles for select to authenticated using (app.is_active_user());
create policy roles_insert on public.roles for insert to authenticated with check (app.has_permission('roles.manage'));
create policy roles_update on public.roles for update to authenticated
  using (app.has_permission('roles.manage')) with check (app.has_permission('roles.manage'));
create policy roles_delete on public.roles for delete to authenticated using (app.has_permission('roles.manage'));

create policy permissions_select on public.permissions for select to authenticated using (app.is_active_user());

create policy role_permissions_select on public.role_permissions for select to authenticated using (app.is_active_user());
create policy role_permissions_insert on public.role_permissions for insert to authenticated with check (app.has_permission('roles.manage'));
create policy role_permissions_delete on public.role_permissions for delete to authenticated using (app.has_permission('roles.manage'));

create policy user_roles_select on public.user_roles for select to authenticated
  using (user_id = auth.uid() or app.is_active_user());
create policy user_roles_insert on public.user_roles for insert to authenticated with check (app.has_permission('users.manage'));
create policy user_roles_delete on public.user_roles for delete to authenticated using (app.has_permission('users.manage'));

-- ---------- System ----------
create policy activity_logs_select on public.activity_logs for select to authenticated using (app.has_permission('activity.view'));

create policy system_settings_select on public.system_settings for select to authenticated using (app.is_active_user());
create policy system_settings_update on public.system_settings for update to authenticated
  using (app.has_permission('settings.manage')) with check (app.has_permission('settings.manage'));

create policy document_types_select on public.document_types for select to authenticated using (app.is_active_user());
create policy document_types_update on public.document_types for update to authenticated
  using (app.has_permission('numbering.manage')) with check (app.has_permission('numbering.manage'));

create policy document_sequences_select on public.document_sequences for select to authenticated using (app.is_active_user());
create policy document_sequences_update on public.document_sequences for update to authenticated
  using (app.has_permission('numbering.manage')) with check (app.has_permission('numbering.manage'));

-- ---------- CRM ----------
create policy customers_select on public.customers for select to authenticated using (app.has_permission('customers.view'));
create policy customers_insert on public.customers for insert to authenticated with check (app.has_permission('customers.manage'));
create policy customers_update on public.customers for update to authenticated
  using (app.has_permission('customers.manage')) with check (app.has_permission('customers.manage'));

do $$
declare
  t text;
begin
  foreach t in array array['customer_contacts', 'customer_addresses'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated using (app.has_permission(''customers.view''))', t);
    execute format('create policy %1$s_insert on public.%1$I for insert to authenticated with check (app.has_permission(''customers.manage''))', t);
    execute format('create policy %1$s_update on public.%1$I for update to authenticated using (app.has_permission(''customers.manage'')) with check (app.has_permission(''customers.manage''))', t);
    execute format('create policy %1$s_delete on public.%1$I for delete to authenticated using (app.has_permission(''customers.manage''))', t);
  end loop;
end $$;

create policy customer_activities_select on public.customer_activities for select to authenticated using (app.has_permission('customers.view'));
create policy customer_activities_insert on public.customer_activities for insert to authenticated
  with check (app.has_permission('customers.manage') and created_by = auth.uid());
create policy customer_activities_delete on public.customer_activities for delete to authenticated
  using (app.has_permission('customers.manage') and created_by = auth.uid());

create policy leads_select on public.leads for select to authenticated using (app.has_permission('leads.view'));
create policy leads_insert on public.leads for insert to authenticated with check (app.has_permission('leads.manage'));
create policy leads_update on public.leads for update to authenticated
  using (app.has_permission('leads.manage')) with check (app.has_permission('leads.manage'));

create policy lead_activities_select on public.lead_activities for select to authenticated using (app.has_permission('leads.view'));
create policy lead_activities_insert on public.lead_activities for insert to authenticated
  with check (app.has_permission('leads.manage') and created_by = auth.uid() and activity_type <> 'stage_change');
create policy lead_activities_delete on public.lead_activities for delete to authenticated
  using (app.has_permission('leads.manage') and created_by = auth.uid() and activity_type <> 'stage_change');

-- ---------- Catalog ----------
create policy product_categories_select on public.product_categories for select to authenticated using (app.is_active_user());
create policy product_categories_insert on public.product_categories for insert to authenticated with check (app.has_permission('products.manage'));
create policy product_categories_update on public.product_categories for update to authenticated
  using (app.has_permission('products.manage')) with check (app.has_permission('products.manage'));
create policy product_categories_delete on public.product_categories for delete to authenticated using (app.has_permission('products.manage'));

create policy products_select on public.products for select to authenticated
  using (app.has_permission('products.view') or app.has_permission('quotations.manage') or app.has_permission('orders.manage'));
create policy products_insert on public.products for insert to authenticated with check (app.has_permission('products.manage'));
create policy products_update on public.products for update to authenticated
  using (app.has_permission('products.manage')) with check (app.has_permission('products.manage'));

-- ---------- Sales ----------
create policy quotations_select on public.quotations for select to authenticated using (app.has_permission('quotations.view'));
create policy quotations_insert on public.quotations for insert to authenticated with check (app.has_permission('quotations.manage'));
create policy quotations_update on public.quotations for update to authenticated
  using (app.has_permission('quotations.manage')) with check (app.has_permission('quotations.manage'));
create policy quotations_delete on public.quotations for delete to authenticated using (app.has_permission('quotations.manage'));

create policy quotation_items_select on public.quotation_items for select to authenticated using (app.has_permission('quotations.view'));
create policy quotation_items_insert on public.quotation_items for insert to authenticated with check (app.has_permission('quotations.manage'));
create policy quotation_items_update on public.quotation_items for update to authenticated
  using (app.has_permission('quotations.manage')) with check (app.has_permission('quotations.manage'));
create policy quotation_items_delete on public.quotation_items for delete to authenticated using (app.has_permission('quotations.manage'));

create policy orders_select on public.orders for select to authenticated using (app.has_permission('orders.view'));
create policy orders_insert on public.orders for insert to authenticated with check (app.has_permission('orders.manage'));
create policy orders_update on public.orders for update to authenticated
  using (app.has_permission('orders.manage')) with check (app.has_permission('orders.manage'));
create policy orders_delete on public.orders for delete to authenticated using (app.has_permission('orders.manage'));

create policy order_items_select on public.order_items for select to authenticated using (app.has_permission('orders.view'));
create policy order_items_insert on public.order_items for insert to authenticated with check (app.has_permission('orders.manage'));
create policy order_items_update on public.order_items for update to authenticated
  using (app.has_permission('orders.manage')) with check (app.has_permission('orders.manage'));
create policy order_items_delete on public.order_items for delete to authenticated using (app.has_permission('orders.manage'));

create policy order_status_history_select on public.order_status_history for select to authenticated using (app.has_permission('orders.view'));

create policy order_attachments_select on public.order_attachments for select to authenticated using (app.has_permission('orders.view'));
create policy order_attachments_insert on public.order_attachments for insert to authenticated
  with check (app.has_permission('orders.manage') and uploaded_by = auth.uid());
create policy order_attachments_delete on public.order_attachments for delete to authenticated using (app.has_permission('orders.manage'));

create policy order_costs_select on public.order_costs for select to authenticated using (app.has_permission('costs.view'));
create policy order_costs_insert on public.order_costs for insert to authenticated with check (app.has_permission('costs.manage'));
create policy order_costs_update on public.order_costs for update to authenticated
  using (app.has_permission('costs.manage')) with check (app.has_permission('costs.manage'));
create policy order_costs_delete on public.order_costs for delete to authenticated using (app.has_permission('costs.manage'));

create policy payments_select on public.payments for select to authenticated using (app.has_permission('payments.view'));
create policy payments_insert on public.payments for insert to authenticated with check (app.has_permission('payments.create'));
create policy payments_update on public.payments for update to authenticated
  using (app.has_permission('payments.create') and status = 'pending')
  with check (app.has_permission('payments.create') and status = 'pending');
-- No DELETE policy on payments: corrections go through reject/refund.

-- ---------- Privilege hardening ----------
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
grant execute on function public.setup_required() to anon;
