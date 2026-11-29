-- =====================================================================
-- QMS 0005 — Catalog: product categories & products
-- The catalog is a REFERENCE only: prices and costs on quotations/orders
-- are always set per document and never read back from here.
-- =====================================================================

create table public.product_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z][a-z0-9_]{1,39}$'),
  name text not null unique check (char_length(btrim(name)) between 2 and 80),
  description text check (description is null or char_length(description) <= 500),
  sort_order integer not null default 100,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger product_categories_touch before update on public.product_categories for each row execute function app.touch_updated_at();
create trigger product_categories_audit after insert or update or delete on public.product_categories
  for each row execute function app.audit_row('product_category', 'name');

create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null check (sku ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{1,39}$'),
  name text not null check (char_length(btrim(name)) between 2 and 200),
  category_id uuid not null references public.product_categories (id) on delete restrict,
  description text check (description is null or char_length(description) <= 4000),
  unit text not null default 'pcs' check (char_length(btrim(unit)) between 1 and 20),
  reference_price bigint not null default 0 check (reference_price >= 0),
  reference_cost bigint not null default 0 check (reference_cost >= 0),
  material_notes text check (material_notes is null or char_length(material_notes) <= 2000),
  production_days integer check (production_days is null or production_days between 0 and 365),
  min_order_qty numeric(14, 3) check (min_order_qty is null or min_order_qty > 0),
  photo_path text check (photo_path is null or photo_path ~ '^products/'),
  is_active boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index products_sku_unique on public.products (upper(sku)) where deleted_at is null;
create index products_category_idx on public.products (category_id) where deleted_at is null;
create index products_name_trgm on public.products using gin (name extensions.gin_trgm_ops);

create trigger products_actor before insert or update on public.products for each row execute function app.stamp_actor();
create trigger products_touch before update on public.products for each row execute function app.touch_updated_at();
create trigger products_audit after insert or update or delete on public.products for each row execute function app.audit_row('product', 'name');

-- Reference data: the business lines of Qreativa (configuration, not demo data).
insert into public.product_categories (code, name, description, sort_order) values
  ('souvenir', 'Suvenir Custom', 'Suvenir dengan desain dan branding khusus', 10),
  ('seminar_kit', 'Seminar Kit', 'Paket perlengkapan seminar, workshop, dan event', 20),
  ('merchandise', 'Merchandise', 'Merchandise promosi dan brand', 30),
  ('hampers', 'Hampers & Gift Set', 'Hampers dan paket hadiah', 40),
  ('design_service', 'Jasa Desain', 'Jasa desain grafis dan branding', 50),
  ('apparel', 'Konveksi & Apparel', 'Kaos, kemeja, jaket, seragam, dan apparel lainnya', 60),
  ('custom_other', 'Produk Custom Lainnya', 'Produk custom di luar kategori utama', 70);
