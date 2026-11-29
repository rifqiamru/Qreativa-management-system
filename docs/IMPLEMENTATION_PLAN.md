# QMS — Rencana implementasi & status

Legenda: ✅ selesai & teruji · 🟡 sebagian · ⬜ belum

## Arsitektur

* **Satu organisasi** (bukan multi-tenant). Akses dikendalikan RBAC: `roles` × `permissions`.
* **Tiga lapis otorisasi**: (1) menu & tombol disembunyikan sesuai izin (UX saja); (2) setiap Server
  Action memanggil `requireAction(permission)` yang membaca izin dari database; (3) RLS di setiap tabel
  memanggil `app.has_permission()`.
* **Jalur tulis**: Server Action → validasi Zod (skema sama dengan form) → client Supabase ber-sesi
  pengguna (RLS berlaku) → RPC/trigger PostgreSQL untuk proses multi-tabel (atomik dalam satu transaksi).
  Service role hanya untuk Auth Admin.
* **Uang**: integer Rupiah; harga × kuantitas memakai BigInt dengan pembulatan half-up identik
  `round()` PostgreSQL. Server selalu menghitung ulang; tes memastikan TS == SQL.
* **File**: diunggah langsung dari browser ke bucket privat (dibatasi storage RLS + batas ukuran/MIME
  bucket); metadata dicatat lewat Server Action yang memverifikasi path.

## Status fase

### Fase 1 — Core Management ✅
Authentication · RBAC · Dashboard · CRM/Customers · Leads · Product Categories · Products · Quotations
(termasuk cetak/PDF) · Orders & Order Items · Payments · Activity Logs · Document Numbering · Company
Profile & System Settings · PWA installable (manifest + service worker shell).

Juga disiapkan di Fase 1 karena diperlukan modul inti: HPP estimasi vs aktual per pesanan
(`order_costs`) dan lampiran pesanan.

### Fase 2 — Creative & Production ⬜
Design briefs/files/revisions/approvals, work orders, production tasks/logs, vendor production, QC.
Status pesanan `in_design`, `design_approval`, `in_production`, `quality_control` sudah ada dan dapat
digerakkan manual; Fase 2 akan mengotomatiskannya dari modul desain/produksi.

### Fase 3 — Inventory & Purchasing ⬜
Warehouses, inventory items, stock movements (stok tidak negatif), suppliers, vendors, PO, goods receipts.
HPP bahan dari pemakaian aktual akan menulis ke `order_costs` (kind `actual`).

### Fase 4 — Finance ⬜
Accounts, cash/bank, expenses, receivables & payables, laba rugi, arus kas, laporan + ekspor CSV/PDF.

### Fase 5 — HR & Operations ⬜ · Fase 6 — Automation ⬜
Employees, attendance, leave, tasks, payroll, shipping · offline drafts, notifikasi, WhatsApp, laporan otomatis.

## Belum selesai / keterbatasan yang diketahui

* E2E terhadap Supabase sungguhan **belum dijalankan** (lingkungan pengembangan tidak memiliki project
  Supabase). Logika database diuji penuh di PostgreSQL lokal; UI diuji lewat smoke test tanpa backend.
  Langkah verifikasi manual pasca-deploy ada di bawah.
* Ekspor PDF quotation memakai dialog cetak browser ("Simpan sebagai PDF"), belum PDF server-side.
* Notifikasi topbar dihitung langsung dari data (pembayaran pending, deadline, follow-up); notifikasi
  tersimpan/push menyusul di Fase 6.
* Offline draft & sinkronisasi (Fase 6) belum ada; service worker hanya menyediakan shell & halaman offline
  dan sengaja tidak menyimpan halaman berisi data bisnis.
* Ekspor CSV/PDF laporan menyusul bersama modul Reports (Fase 4).

## Hasil pengujian (saat commit ini)

| Pemeriksaan | Hasil |
|---|---|
| `npm run typecheck` | lulus |
| `npm run lint` | lulus (0 error, 0 warning) |
| `npm test` (Vitest) | 31 tes lulus |
| `npm run test:db` (10 migration + tes integrasi SQL, 107 asersi) | lulus |
| `npm run build` | lulus |
| `npm run test:e2e` (smoke, desktop + mobile) | 12 tes lulus |

## Checklist verifikasi pasca-deploy (manual, dengan Supabase sungguhan)

1. `/register` → buat Owner → verifikasi email → masuk ke dashboard.
2. Settings → Company Profile: isi identitas & rekening. Settings → Users: undang user Sales & Finance.
3. Leads: buat prospek → catat follow-up → jadikan pelanggan → buat quotation.
4. Quotation: tambah item dari katalog, ubah harga → simpan → cetak/PDF → tandai terkirim → disetujui → jadikan pesanan.
5. Order: (sebagai Sales) catat DP + unggah bukti → (sebagai Finance) verifikasi → status otomatis "Dikonfirmasi".
6. Majukan status hingga Selesai; coba ubah item saat produksi (harus terkunci); batalkan pesanan lain dengan alasan.
7. Login sebagai Designer: tab Pembayaran & HPP tidak tampil dan query langsung ke tabel tersebut kosong (RLS).
8. Activity Log menampilkan seluruh aksi di atas.

## Rekomendasi tahap berikutnya

1. Hubungkan project Supabase staging, jalankan checklist di atas, dan tambahkan E2E Playwright berbasis login.
2. Fase 2: modul desain (brief, versi file, approval pelanggan dengan versi final terkunci) dan work order.
3. Tambahkan Reports + ekspor CSV lebih awal bila tim keuangan membutuhkannya sebelum Fase 4.
