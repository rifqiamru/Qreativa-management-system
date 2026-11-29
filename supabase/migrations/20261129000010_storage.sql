-- =====================================================================
-- QMS 0010 — Private storage for internal documents
-- One private bucket; access is decided by the first folder of the path:
--   orders/{order_id}/…      → orders.view / orders.manage
--   payments/{order_id}/…    → payments.view / payments.create
--   products/{product_id}/…  → products.view / products.manage
-- Files are served only through short-lived signed URLs.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('qms-files', 'qms-files', false, 20971520, array[
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/msword', 'application/vnd.ms-excel', 'application/zip', 'text/plain',
  'application/postscript', 'image/svg+xml', 'image/vnd.adobe.photoshop'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function app.storage_can(p_name text, p_write boolean)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select case (storage.foldername(p_name))[1]
    when 'orders' then app.has_permission(case when p_write then 'orders.manage' else 'orders.view' end)
    when 'payments' then app.has_permission(case when p_write then 'payments.create' else 'payments.view' end)
    when 'products' then app.has_permission(case when p_write then 'products.manage' else 'products.view' end)
    else false
  end
$$;

create policy qms_files_select on storage.objects for select to authenticated
  using (bucket_id = 'qms-files' and app.storage_can(name, false));
create policy qms_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'qms-files' and app.storage_can(name, true));
-- Payment proofs are immutable evidence: no delete/update for the payments folder.
create policy qms_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'qms-files' and (storage.foldername(name))[1] in ('orders', 'products') and app.storage_can(name, true));
