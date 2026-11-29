# Qreativa Management System (QMS)

Aplikasi web internal untuk mengelola operasional **Qreativa** — creative agency & produk custom
(suvenir, seminar kit, merchandise, hampers, jasa desain, konveksi). Satu organisasi, multi-pengguna
dengan RBAC.

* Rencana & status fase → [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md)
* Skema & relasi database → [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md)
* Konfigurasi Supabase → [`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md)

## Stack

Next.js 16 (App Router, `proxy.ts`, Server Actions) · TypeScript strict (+ `noUncheckedIndexedAccess`) ·
Tailwind CSS 4 · komponen gaya shadcn/ui di atas Radix · Lucide · React Hook Form + Zod · TanStack Table ·
Recharts · Supabase (PostgreSQL, Auth, Storage, RLS) · Vitest · Playwright.

## Fase 1 — Core Management (selesai)

| Modul | Yang tersedia |
|---|---|
| Auth | Setup Owner pertama, login, lupa/atur password, undangan pengguna, profil, ganti password, logout |
| RBAC | 9 role bawaan, 25 izin, matriks izin yang dapat diubah Owner, aktif/nonaktif pengguna — dicek di server **dan** RLS |
| Dashboard | Filter periode; total/baru/proses/menunggu DP/terlambat; omzet, pembayaran diterima, piutang, estimasi laba, biaya aktual; grafik penjualan & status; daftar tindak lanjut; aktivitas terbaru |
| CRM | Pelanggan (7 jenis), kontak & alamat tambahan, riwayat komunikasi, total transaksi/pembayaran/piutang, arsip |
| Leads | Sumber, kebutuhan, anggaran, target, tahap New→Contacted→Qualified→Quotation→Won/Lost, follow-up, konversi ke pelanggan & quotation |
| Katalog | Kategori, produk (SKU, foto privat, satuan, referensi harga/HPP/bahan, waktu produksi) — hanya referensi |
| Quotation | Multi-item, spesifikasi, diskon item & dokumen, biaya tambahan, ongkir, pajak, masa berlaku, kirim/setujui/tolak/revisi, duplikat, cetak & PDF, konversi ke order |
| Order | Multi-item (metode produksi, perlu desain), deadline, PIC, alur status lengkap + On Hold/Cancel dengan riwayat, lampiran privat, HPP estimasi vs aktual & laba |
| Pembayaran | DP/cicilan/pelunasan, bukti transfer privat, verifikasi/tolak/refund, pending tidak dihitung |
| Sistem | Penomoran atomik, activity log immutable, profil perusahaan, pengaturan bawaan |

Nomor dokumen: `QRT/ORD/2026/0001`, `QRT/QTN/2026/0001`, `QRT/PAY/2026/0001`, `QRT/CUS/000001`, `QRT/LED/2026/0001`.

## Menjalankan secara lokal

Prasyarat: Node 22+, sebuah project Supabase (cloud), dan — untuk tes database — PostgreSQL 15+ lokal.

```bash
npm install
cp .env.example .env.local     # isi URL, anon key, service role key (lihat docs/SUPABASE_SETUP.md)
npx supabase link --project-ref <ref>
npx supabase db push           # menerapkan supabase/migrations/*.sql
npm run dev                    # http://localhost:3000 → "Buat akun Owner"
```

Akun pertama yang mendaftar otomatis menjadi **Owner**. Setelah itu halaman pendaftaran tertutup;
tambahkan karyawan melalui **Settings → Users & Roles → Undang pengguna**.

### Skrip

| Perintah | Fungsi |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` · `npm run typecheck` | ESLint · `tsc --noEmit` |
| `npm test` | Vitest (pricing, paritas TS↔SQL, schema, util) |
| `npm run test:db` | Menerapkan semua migration ke PostgreSQL sementara (sebagai non-superuser) lalu menjalankan tes integrasi SQL (RLS, RBAC, penomoran, total, status, pembayaran) |
| `npm run db:types` | Membuat ulang `src/types/database.ts` dari migration |
| `npm run test:e2e` | Smoke test Playwright terhadap aplikasi yang sedang berjalan (`E2E_BASE_URL`) |

## Variabel lingkungan

| Variabel | Lingkup | Wajib | Keterangan |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | publik | ya | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | publik | ya | Anon key (dilindungi RLS) |
| `NEXT_PUBLIC_APP_URL` | publik | ya (prod) | URL aplikasi untuk tautan undangan & reset password |
| `SUPABASE_SERVICE_ROLE_KEY` | **server** | ya | Hanya untuk undang/nonaktifkan user di Supabase Auth, setelah cek izin. Jangan pernah diberi prefix `NEXT_PUBLIC_` |
| `DATABASE_ADMIN_URL` | tooling | untuk `test:db` | URL superuser PostgreSQL lokal |
| `E2E_BASE_URL`, `PW_CHROMIUM_PATH` | tooling | opsional | Smoke test |

## Struktur folder

```
src/
  app/(auth)/        login, register (setup Owner), forgot/reset password
  app/(app)/         dashboard, leads, customers, products, quotations, orders, payments, activity, settings/*, profile
  app/quotations/[id]/print   dokumen cetak A4 (tanpa shell)
  app/auth/          callback & signout
  components/ui      komponen dasar (button, dialog/sheet, input, table, badge, confirm-dialog, …)
  components/data-table  tabel TanStack + filter/pencarian/pagination via URL
  components/forms   combobox pelanggan/produk, pemilih user, link file privat
  components/layout  app shell (sidebar per-permission, topbar, notifikasi), tema
  features/<modul>/  schemas.ts (Zod) · actions.ts (Server Actions) · queries.server.ts · components/
  lib/               supabase clients, session/RBAC, action result, validation, util uang & tanggal
  types/database.ts  tipe hasil generate dari migration
supabase/
  migrations/        0001…0010
  tests/             stub Supabase + tes integrasi SQL
  seed/demo_catalog.sql   data DEMO opsional (jangan di produksi)
e2e/                 Playwright smoke test
```
