-- =====================================================================
-- QMS 0002 — Identity & Access (RBAC)
-- profiles · roles · permissions · role_permissions · user_roles
-- The FIRST user that signs up becomes Owner automatically; everyone else
-- starts without a role (no access) until an Owner/Admin assigns one.
-- =====================================================================

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  email text not null default '',
  phone text check (phone is null or phone ~ '^[0-9+() -]{6,20}$'),
  job_title text check (job_title is null or char_length(job_title) <= 80),
  avatar_path text,
  is_active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_email_idx on public.profiles (lower(email));
create trigger profiles_touch before update on public.profiles for each row execute function app.touch_updated_at();

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z][a-z0-9_]{1,39}$'),
  name text not null check (char_length(name) between 2 and 60),
  description text check (description is null or char_length(description) <= 300),
  is_system boolean not null default false,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger roles_touch before update on public.roles for each row execute function app.touch_updated_at();

create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z_]+\.[a-z_]+$'),
  module text not null,
  name text not null,
  description text,
  sort_order integer not null default 100,
  created_at timestamptz not null default now()
);

create table public.role_permissions (
  role_id uuid not null references public.roles (id) on delete cascade,
  permission_id uuid not null references public.permissions (id) on delete cascade,
  granted_by uuid references public.profiles (id) on delete set null default auth.uid(),
  granted_at timestamptz not null default now(),
  primary key (role_id, permission_id)
);
create index role_permissions_permission_idx on public.role_permissions (permission_id);

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role_id uuid not null references public.roles (id) on delete restrict,
  assigned_by uuid references public.profiles (id) on delete set null default auth.uid(),
  assigned_at timestamptz not null default now(),
  primary key (user_id, role_id)
);
create index user_roles_role_idx on public.user_roles (role_id);

-- ---------------------------------------------------------------------
-- Authorization helpers (SECURITY DEFINER: they read RBAC tables without
-- being subject to their RLS, avoiding recursive policies).
-- ---------------------------------------------------------------------
create or replace function app.is_active_user(p_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select p_uid is not null and exists (select 1 from public.profiles p where p.id = p_uid and p.is_active)
$$;

create or replace function app.is_owner(p_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select p_uid is not null and exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    join public.profiles p on p.id = ur.user_id
    where ur.user_id = p_uid and r.code = 'owner' and p.is_active
  )
$$;

create or replace function app.has_permission(p_code text, p_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select app.is_active_user(p_uid) and (
    app.is_owner(p_uid)
    or exists (
      select 1
      from public.user_roles ur
      join public.role_permissions rp on rp.role_id = ur.role_id
      join public.permissions pm on pm.id = rp.permission_id
      where ur.user_id = p_uid and pm.code = p_code
    )
  )
$$;

create or replace function app.require_permission(p_code text)
returns void
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  if not app.has_permission(p_code) then
    raise exception using errcode = '42501', message = format('Akses ditolak: membutuhkan izin %s', p_code);
  end if;
end;
$$;

-- What the current user may do — used by the app to build its session context.
create or replace function public.my_access()
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select jsonb_build_object(
    'user_id', p.id,
    'full_name', p.full_name,
    'email', p.email,
    'is_active', p.is_active,
    'is_owner', app.is_owner(p.id),
    'roles', coalesce((
      select jsonb_agg(jsonb_build_object('code', r.code, 'name', r.name) order by r.sort_order)
      from public.user_roles ur join public.roles r on r.id = ur.role_id
      where ur.user_id = p.id
    ), '[]'::jsonb),
    'permissions', case
      when not p.is_active then '[]'::jsonb
      when app.is_owner(p.id) then (select coalesce(jsonb_agg(code order by code), '[]'::jsonb) from public.permissions)
      else coalesce((
        select jsonb_agg(distinct pm.code)
        from public.user_roles ur
        join public.role_permissions rp on rp.role_id = ur.role_id
        join public.permissions pm on pm.id = rp.permission_id
        where ur.user_id = p.id
      ), '[]'::jsonb)
    end
  )
  from public.profiles p
  where p.id = auth.uid()
$$;

-- True while no Owner exists yet (first-run setup). Safe for anon: returns a boolean only.
create or replace function public.setup_required()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select not exists (
    select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id where r.code = 'owner'
  )
$$;
grant execute on function public.setup_required() to anon;

-- ---------------------------------------------------------------------
-- New auth user → profile (+ Owner role for the very first user).
-- ---------------------------------------------------------------------
create or replace function app.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_owner_role uuid;
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, ''), '@', 1)), 120),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;

  -- Serialize concurrent first sign-ups so exactly one becomes Owner.
  perform pg_advisory_xact_lock(hashtext('qms.bootstrap_owner'));
  select id into v_owner_role from public.roles where code = 'owner';
  if v_owner_role is not null and not exists (select 1 from public.user_roles where role_id = v_owner_role) then
    insert into public.user_roles (user_id, role_id, assigned_by) values (new.id, v_owner_role, null);
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function app.handle_new_auth_user();

create or replace function app.sync_auth_email()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = coalesce(new.email, '') where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function app.sync_auth_email();

-- ---------------------------------------------------------------------
-- Guards
-- ---------------------------------------------------------------------
-- Users may edit their own name/phone/title; activation & email are admin-only.
create or replace function app.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null then
    return new; -- service role / maintenance
  end if;
  if (new.is_active is distinct from old.is_active or new.email is distinct from old.email or new.id is distinct from old.id)
     and not app.has_permission('users.manage') then
    raise exception using errcode = '42501', message = 'Hanya admin yang dapat mengubah status atau email pengguna';
  end if;
  if new.is_active = false and old.is_active = true then
    if new.id = auth.uid() then
      raise exception using errcode = 'P0001', message = 'Anda tidak dapat menonaktifkan akun sendiri';
    end if;
    if app.is_owner(new.id) and not app.is_owner(auth.uid()) then
      raise exception using errcode = '42501', message = 'Hanya Owner yang dapat menonaktifkan Owner lain';
    end if;
    if app.is_owner(new.id) and (
      select count(*) from public.user_roles ur join public.roles r on r.id = ur.role_id join public.profiles p on p.id = ur.user_id
      where r.code = 'owner' and p.is_active and p.id <> new.id
    ) = 0 then
      raise exception using errcode = 'P0001', message = 'Minimal harus ada satu Owner aktif';
    end if;
  end if;
  return new;
end;
$$;
create trigger profiles_guard before update on public.profiles for each row execute function app.guard_profile_update();

-- Owner role may only be granted/revoked by an Owner; the last Owner cannot be removed.
create or replace function app.guard_user_roles()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_role_id uuid := coalesce(new.role_id, old.role_id);
  v_user_id uuid := coalesce(new.user_id, old.user_id);
  v_is_owner_role boolean;
begin
  select code = 'owner' into v_is_owner_role from public.roles where id = v_role_id;
  if not coalesce(v_is_owner_role, false) then
    return coalesce(new, old);
  end if;
  -- Bootstrap (trigger on auth.users) and service-role maintenance run without a JWT.
  if auth.uid() is not null and not app.is_owner(auth.uid()) then
    raise exception using errcode = '42501', message = 'Hanya Owner yang dapat memberikan atau mencabut role Owner';
  end if;
  if tg_op = 'DELETE' and (
    select count(*) from public.user_roles ur join public.profiles p on p.id = ur.user_id
    where ur.role_id = v_role_id and p.is_active and ur.user_id <> v_user_id
  ) = 0 then
    raise exception using errcode = 'P0001', message = 'Minimal harus ada satu Owner aktif';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger user_roles_guard before insert or delete on public.user_roles for each row execute function app.guard_user_roles();

-- System roles cannot be deleted or renamed (code); Owner permissions are implicit.
create or replace function app.guard_roles()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'DELETE' and old.is_system then
    raise exception using errcode = 'P0001', message = 'Role bawaan sistem tidak dapat dihapus';
  end if;
  if tg_op = 'UPDATE' and old.is_system and (new.code <> old.code or new.is_system <> old.is_system) then
    raise exception using errcode = 'P0001', message = 'Kode role bawaan sistem tidak dapat diubah';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger roles_guard before update or delete on public.roles for each row execute function app.guard_roles();

create or replace function app.guard_role_permissions()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if exists (select 1 from public.roles where id = coalesce(new.role_id, old.role_id) and code = 'owner') then
    raise exception using errcode = 'P0001', message = 'Owner selalu memiliki akses penuh; izinnya tidak dapat diubah';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger role_permissions_guard before insert or delete on public.role_permissions for each row execute function app.guard_role_permissions();

-- ---------------------------------------------------------------------
-- Reference data: roles & permissions (configuration, not demo data)
-- ---------------------------------------------------------------------
insert into public.roles (code, name, description, is_system, sort_order) values
  ('owner', 'Owner', 'Pemilik usaha. Akses penuh ke seluruh modul.', true, 1),
  ('admin', 'Admin', 'Mengelola operasional dan pengguna, kecuali pengaturan role.', true, 2),
  ('sales', 'Sales', 'Mengelola prospek, pelanggan, penawaran, dan pesanan.', true, 3),
  ('designer', 'Designer', 'Mengerjakan desain pesanan.', true, 4),
  ('production', 'Production', 'Mengerjakan dan memperbarui progres produksi.', true, 5),
  ('warehouse', 'Warehouse', 'Mengelola gudang dan stok.', true, 6),
  ('finance', 'Finance', 'Memverifikasi pembayaran dan mengelola keuangan.', true, 7),
  ('hr', 'HR', 'Mengelola data karyawan.', true, 8),
  ('viewer', 'Viewer', 'Hanya dapat melihat data.', true, 9);

insert into public.permissions (code, module, name, description, sort_order) values
  ('dashboard.view', 'Dashboard', 'Lihat dashboard', 'Melihat ringkasan dan grafik bisnis', 10),
  ('customers.view', 'CRM', 'Lihat pelanggan', 'Melihat data pelanggan, kontak, dan riwayat', 20),
  ('customers.manage', 'CRM', 'Kelola pelanggan', 'Menambah, mengubah, dan menonaktifkan pelanggan', 21),
  ('leads.view', 'CRM', 'Lihat prospek', 'Melihat data prospek', 30),
  ('leads.manage', 'CRM', 'Kelola prospek', 'Menambah, mengubah, follow-up, dan konversi prospek', 31),
  ('products.view', 'Katalog', 'Lihat katalog', 'Melihat produk dan kategori', 40),
  ('products.manage', 'Katalog', 'Kelola katalog', 'Menambah dan mengubah produk serta kategori', 41),
  ('quotations.view', 'Penjualan', 'Lihat penawaran', 'Melihat quotation', 50),
  ('quotations.manage', 'Penjualan', 'Kelola penawaran', 'Membuat, mengubah, dan mengirim quotation', 51),
  ('quotations.approve', 'Penjualan', 'Catat persetujuan', 'Mencatat persetujuan/penolakan pelanggan atas quotation', 52),
  ('orders.view', 'Penjualan', 'Lihat pesanan', 'Melihat pesanan dan item pesanan', 60),
  ('orders.manage', 'Penjualan', 'Kelola pesanan', 'Membuat dan mengubah pesanan, lampiran', 61),
  ('orders.status', 'Penjualan', 'Ubah status pesanan', 'Memajukan alur status pesanan', 62),
  ('orders.cancel', 'Penjualan', 'Batalkan pesanan', 'Membatalkan pesanan dengan alasan', 63),
  ('costs.view', 'HPP', 'Lihat HPP & laba', 'Melihat estimasi/aktual HPP dan keuntungan', 70),
  ('costs.manage', 'HPP', 'Kelola HPP', 'Mencatat estimasi dan biaya aktual pesanan', 71),
  ('payments.view', 'Keuangan', 'Lihat pembayaran', 'Melihat pembayaran dan piutang', 80),
  ('payments.create', 'Keuangan', 'Catat pembayaran', 'Mencatat pembayaran pelanggan (status pending)', 81),
  ('payments.verify', 'Keuangan', 'Verifikasi pembayaran', 'Memverifikasi atau menolak pembayaran', 82),
  ('payments.refund', 'Keuangan', 'Refund pembayaran', 'Membatalkan pembayaran terverifikasi melalui refund', 83),
  ('activity.view', 'Sistem', 'Lihat log aktivitas', 'Melihat jejak audit aktivitas', 90),
  ('users.manage', 'Pengaturan', 'Kelola pengguna', 'Mengundang, mengaktifkan, dan memberi role pengguna', 100),
  ('roles.manage', 'Pengaturan', 'Kelola role & izin', 'Mengubah matriks izin setiap role', 101),
  ('settings.manage', 'Pengaturan', 'Kelola pengaturan', 'Mengubah profil perusahaan dan pengaturan sistem', 102),
  ('numbering.manage', 'Pengaturan', 'Kelola penomoran', 'Mengubah format penomoran dokumen', 103);

-- Default permission matrix (editable later by an Owner).
insert into public.role_permissions (role_id, permission_id, granted_by)
select r.id, p.id, null
from public.roles r
join public.permissions p on (
  (r.code = 'admin' and p.code <> 'roles.manage')
  or (r.code = 'sales' and p.code in (
    'dashboard.view', 'customers.view', 'customers.manage', 'leads.view', 'leads.manage', 'products.view',
    'quotations.view', 'quotations.manage', 'quotations.approve', 'orders.view', 'orders.manage', 'orders.status',
    'payments.view', 'payments.create'))
  or (r.code = 'designer' and p.code in ('dashboard.view', 'customers.view', 'products.view', 'orders.view', 'orders.status'))
  or (r.code = 'production' and p.code in ('dashboard.view', 'products.view', 'orders.view', 'orders.status'))
  or (r.code = 'warehouse' and p.code in ('dashboard.view', 'products.view', 'orders.view'))
  or (r.code = 'finance' and p.code in (
    'dashboard.view', 'customers.view', 'products.view', 'quotations.view', 'orders.view', 'costs.view', 'costs.manage',
    'payments.view', 'payments.create', 'payments.verify', 'payments.refund', 'activity.view'))
  or (r.code = 'hr' and p.code in ('dashboard.view'))
  or (r.code = 'viewer' and p.code in ('dashboard.view', 'customers.view', 'leads.view', 'products.view', 'quotations.view', 'orders.view'))
);
