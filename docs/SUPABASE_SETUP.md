# Konfigurasi Supabase

1. **Buat project** di <https://supabase.com> (region Singapore `ap-southeast-1` paling dekat).
2. **Kunci API** — *Project Settings → API*:
   * `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   * `anon public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   * `service_role` → `SUPABASE_SERVICE_ROLE_KEY` (rahasia, hanya di server / env hosting)
3. **Migration** — dari root repo:
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```
   Ini membuat seluruh tabel, RLS, fungsi, data referensi (role, izin, kategori, format nomor) dan
   bucket privat `qms-files`. Tidak ada data operasional dummy.
4. **Auth → URL Configuration**
   * Site URL: URL produksi (mis. `https://qms.qreativa.id`)
   * Redirect URLs: `http://localhost:3000/auth/callback` dan `https://<domain>/auth/callback`
5. **Auth → Providers → Email**: aktifkan *Confirm email*. Atur **SMTP kustom** (Auth → SMTP) agar
   email undangan/reset terkirim andal.
6. **Buat akun Owner**: buka `/register` di aplikasi. Akun pertama otomatis menjadi Owner
   (dikunci dengan advisory lock agar hanya satu).
7. **Tutup pendaftaran publik** setelah Owner dibuat: *Auth → Providers → Email → Allow new users to
   sign up* = off. Undangan dari aplikasi tetap berfungsi (memakai Admin API). Pengguna yang
   mendaftar langsung lewat API tanpa role tidak dapat membaca data apa pun (semua RLS mensyaratkan izin).
8. **Backup**: aktifkan PITR/backups sesuai paket.

## Keamanan yang diterapkan

* RLS aktif di **semua** tabel bisnis; kebijakan memanggil `app.has_permission()` yang juga
  mensyaratkan profil **aktif** — user yang dinonaktifkan langsung kehilangan akses walau JWT masih berlaku.
* Kolom sensitif (`orders.status`, `orders.paid_amount`, status pembayaran) hanya dapat diubah oleh
  fungsi `SECURITY DEFINER` resmi; update langsung ditolak trigger.
* Total dokumen selalu dihitung ulang di database; nilai dari klien diabaikan.
* Pembayaran tidak pernah dihapus (trigger menolak bahkan untuk service role); koreksi via refund.
* File di bucket privat `qms-files`; akses per folder (`orders/`, `payments/`, `products/`) diatur
  storage RLS; dibuka hanya lewat signed URL 5–10 menit.
* Service role key hanya dipakai untuk Auth Admin (undang/ban) setelah cek izin di server.
