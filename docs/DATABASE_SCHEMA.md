# Database schema (Fase 1)

PostgreSQL (Supabase). Primary key UUID; uang `BIGINT` Rupiah; kuantitas `NUMERIC(14,3)`; persentase
basis poin (`1100` = 11%). Semua tabel bisnis memiliki RLS. Fungsi internal di schema `app`
(tidak diekspos Data API).

## Migration

| File | Isi |
|---|---|
| `0001_foundation` | schema `app`, `pg_trgm`, helper (`app.today()` WIB, guard internal-write) |
| `0002_identity_access` | `profiles`, `roles`, `permissions`, `role_permissions`, `user_roles`, helper izin, bootstrap Owner, guard Owner terakhir, seed role/izin |
| `0003_system` | `activity_logs` (immutable) + trigger audit, `system_settings`, `document_types`, `document_sequences`, penomoran atomik |
| `0004_crm` | `customers`, `customer_contacts`, `customer_addresses`, `customer_activities`, `leads`, `lead_activities` |
| `0005_catalog` | `product_categories` (7 kategori Qreativa), `products` |
| `0006_sales` | `quotations`, `quotation_items`, `orders`, `order_items`, `order_status_history`, `order_attachments`, `order_costs`, `payments` + trigger total & penguncian |
| `0007_sales_functions` | RPC: `save_quotation`, `set_quotation_status`, `convert_quotation_to_order`, `save_order`, `change_order_status`, `verify_payment`, `reject_payment`, `refund_payment`, `convert_lead_to_customer` |
| `0008_rls` | Kebijakan RLS seluruh tabel + pengerasan hak akses |
| `0009_reporting` | View `customer_stats`, `order_financials`; RPC `dashboard_summary` |
| `0010_storage` | Bucket privat `qms-files` + kebijakan storage per folder |

## Relasi utama

```
auth.users 1─1 profiles ─< user_roles >─ roles ─< role_permissions >─ permissions
customers ─< customer_contacts | customer_addresses | customer_activities
leads ─> customers (setelah konversi) ; leads ─< lead_activities
product_categories ─< products
customers ─< quotations ─< quotation_items ─> products (referensi, nullable)
quotations 1─1 orders (orders.quotation_id unik)
customers ─< orders ─< order_items ─> products / quotation_items
orders ─< order_status_history | order_attachments | order_costs | payments
activity_logs ─> profiles (actor)
document_types ─< document_sequences (per tahun)
```

## Aturan integritas penting

| Aturan | Diterapkan oleh |
|---|---|
| Nomor dokumen atomik, tidak dipakai ulang, tidak dapat diubah | trigger `assign_document_number` (upsert dengan row lock), `guard_document_number`, sequence hanya maju |
| Total = Σ(round(qty×harga) − diskon item) − diskon + biaya tambahan + pajak + ongkir | trigger `compute_line_total` & `compute_document_totals` + CHECK formula |
| Quotation terkunci setelah disetujui/ditolak/dikonversi | `guard_quotation`, `guard_quotation_items` |
| Item & nilai pesanan terkunci setelah produksi dimulai; selesai/batal terkunci penuh | `guard_order`, `guard_order_items` |
| Transisi status hanya sesuai alur; batal/tahan wajib alasan; riwayat dicatat | `change_order_status` + `order_status_history` (immutable) |
| Pesanan yang dibatalkan/ber-transaksi tidak dapat dihapus | `guard_order` (hanya draft tanpa pembayaran) |
| Pembayaran baru selalu pending; pending tidak dihitung; tidak boleh melebihi total | `guard_payment`, `verify_payment`, constraint trigger `orders_not_overpaid` (deferred) |
| Pembayaran tidak pernah dihapus; koreksi lewat refund | `guard_payment` + tidak ada kebijakan DELETE |
| Estimasi vs aktual HPP terpisah, disembunyikan dari role tanpa `costs.view` | tabel `order_costs` + RLS, view `order_financials` |
| Owner terakhir tidak dapat dicabut/dinonaktifkan | `guard_user_roles`, `guard_profile_update` |

## Role & izin bawaan

Owner (semua) · Admin (semua kecuali `roles.manage`) · Sales (CRM, katalog lihat, quotation, order, catat pembayaran) ·
Designer & Production (lihat order, ubah status) · Warehouse (lihat) · Finance (pembayaran, HPP, log) · HR (dashboard) ·
Viewer (lihat). Matriks dapat diubah Owner di **Settings → Permissions**.
