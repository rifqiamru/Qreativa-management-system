-- =====================================================================
-- OPTIONAL DEMO DATA — NOT operational data. Never run on production.
-- Adds example catalog products so a fresh install can be explored.
-- Run manually (SQL editor or psql) only on a development project.
-- Products are tagged with SKU prefix DEMO- so they are easy to remove:
--   update public.products set deleted_at = now(), is_active = false where sku like 'DEMO-%';
-- =====================================================================
insert into public.products (sku, name, category_id, description, unit, reference_price, reference_cost, material_notes, production_days, min_order_qty)
select v.sku, v.name, c.id, v.description, v.unit, v.price, v.cost, v.material, v.days, v.moq
from (values
  ('DEMO-TMB-500', 'Tumbler stainless 500 ml', 'souvenir', 'Tumbler double wall dengan logo laser engraving', 'pcs', 65000, 38000, 'Stainless 304, laser engraving 1 sisi', 10, 50),
  ('DEMO-SKT-BSC', 'Seminar kit basic', 'seminar_kit', 'Tas spunbond, notebook A5, pulpen, ID card', 'paket', 45000, 29000, 'Spunbond 75gsm sablon 1 warna', 14, 100),
  ('DEMO-KAOS-30S', 'Kaos cotton combed 30s', 'apparel', 'Kaos custom sablon plastisol', 'pcs', 85000, 52000, 'Cotton combed 30s, sablon plastisol A4', 14, 24),
  ('DEMO-HMP-PRM', 'Hampers premium', 'hampers', 'Box hampers dengan kartu ucapan custom', 'box', 350000, 240000, 'Hard box, isi sesuai brief', 7, 10),
  ('DEMO-DSN-LOGO', 'Desain logo & brand kit', 'design_service', '3 konsep, 2x revisi, file master', 'paket', 1500000, 400000, null, 7, 1)
) as v(sku, name, category_code, description, unit, price, cost, material, days, moq)
join public.product_categories c on c.code = v.category_code
on conflict do nothing;
