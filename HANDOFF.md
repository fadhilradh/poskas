# HANDOFF - poskas (POS & pembukuan resto)

Terakhir diupdate: 2026-12-12

## Tujuan saat ini
Membangun app POS kasir + dashboard owner sesuai spec (Claude Doc, rev 11): https://claude.ai/artifact/6bGkDUcWsCjL35VshSEyuv
Sedang di **M0 Fondasi** (minggu 1 dari 8).

## Status
- Selesai (M0, kode):
  - Monorepo pnpm 12 + Turborepo; Node 26 LTS + pnpm dipasang di laptop (winget / npm -g).
  - `packages/core`: rumus uang (subtotal, komisi bp, net, kembalian, uang laci, selisih, hitung pecahan), laba rugi, formatRupiah, uuidv7, nomor bon. 24 tes lulus.
  - `supabase/migrations`: 001 skema 15 tabel, 002 RLS + audit trigger, 003 `bootstrap_outlet()`. Lulus 9 cek di PGlite (`pnpm test:db`).
  - `apps/pos`: template Expo dibersihkan, skema Drizzle SQLite (salinan tabel + outbox + meta), layar "Kasir siap" yang baca/tulis SQLite. `expo export` Android OK, expo-doctor 20/20.
  - `apps/admin`: login owner (email + kata sandi), tolak akun bukan owner, kerangka Ringkasan. `vite build` OK.
- Belum (M0, butuh user):
  - Project Supabase cloud belum dibuat → migrasi belum di-push, login belum dicoba sungguhan.
  - App belum dicoba di HP asli (Expo Go / dev build).

## Langkah berikutnya
1. User buat project Supabase (region Singapore), kirim URL + anon key → isi `apps/admin/.env` + `apps/pos/.env` (lihat `.env.example`).
2. User jalankan `! pnpm exec supabase login` lalu `supabase link --project-ref <ref>`; `pnpm exec supabase db push`.
3. Buat akun owner di Auth > Users, lalu SQL editor: `select public.bootstrap_outlet('<nama resto>', '<email>', '<nama owner>');`
4. Coba login dashboard (`pnpm dev:admin`) dan app di HP (`pnpm dev:pos`, Expo Go / dev build).
5. Mulai M1: pendaftaran HP via QR (Edge Function `register_device`), pilih nama + PIN (PBKDF2), buka kasir, beranda meja, pesanan, bayar.

## Keputusan penting
- Folder `C:\azx\poskas`, repo GitHub privat `fadhilradh/poskas` - pilihan user.
- Supabase cloud gratis (bukan lokal/Docker) - Docker belum terpasang.
- `nodeLinker: hoisted` - paling aman untuk Expo native modules.
- Kasir tidak punya akun Auth; hanya owner (profiles.user_id) dan akun perangkat (devices.user_id) yang login. `auth_outlet_id()` mencari outlet dari keduanya.
- `orders`/`cash_entries` menyimpan salinan `business_date` dari sesi agar indeks laporan `(outlet_id, business_date)` jalan.
- RLS: bon hanya bisa diubah selama `status='open'` (owner pun tidak bisa ubah bon lunas langsung); pembayaran kedua untuk bon sama hanya masuk bila `is_duplicate=true` (diisi sync_push di M2).
- Tambahan kolom di luar spec: devices.letter (huruf nomor bon), devices.revoked_at, orders.cancel_reason/approved_by, order_items.cancel_reason, payments.account_id/is_duplicate/paid_by/paid_at, cash_sessions.approved_by.
- Kategori uang awal: Belanja sayur, Daging, Galon = bahan baku (cogs); Gas, Listrik, Gaji, Lainnya = operasional (opex). Asumsi, owner bisa ubah.
- pnpm permissions: esbuild boleh build; tawaran "skills" dari expo-sqlite & @tanstack/react-router ditolak.

## Cara menjalankan
- Bash: `export PATH="/c/Program Files/nodejs:$(cygpath "$APPDATA")/npm:$PATH"` dulu.
- `pnpm test`, `pnpm test:db`, `pnpm typecheck`, `pnpm --filter admin build`
- Cek bundle app tanpa HP: `cd apps/pos && CI=1 pnpm exec expo export --platform android --output-dir ../../.tmp-export`

## Jebakan yang diketahui
- PowerShell memblokir `pnpm.ps1` (execution policy) → pakai Bash dengan PATH di atas.
- `npx expo ...` di Git Bash salah resolve path → pakai `pnpm exec expo ...`.
- PGlite tidak punya ekstensi pgcrypto → jangan `create extension pgcrypto` (gen_random_uuid sudah bawaan).
- TS 7 di admin menolak `baseUrl` di tsconfig; pakai `paths` saja.
- Peer warning `@react-native/metro-config` 0.89 vs 0.88.2: expo-doctor tetap 20/20, abaikan dulu.

## Pertanyaan terbuka (dari spec, jawab sebelum M1/M3)
- Uang ojol: masuk "Saldo ojol" dulu lalu dicairkan, atau langsung ke rekening? (ada komentar di doc)
- Satu bon satu metode bayar (tidak campur tunai + QRIS) cukup?
- Siapa yang boleh catat Uang Keluar?
- Pernah buka lewat tengah malam?
- Nama resto + komisi tiap ojol (untuk bootstrap/pengaturan).

## File kunci
- `packages/core/src/money.ts` - semua hitungan uang
- `supabase/migrations/*.sql` - skema, RLS, bootstrap; `supabase/tests/rls.test.mjs` - ujinya
- `apps/pos/src/db/schema.ts` - skema SQLite HP; `apps/pos/drizzle/` - migrasi hasil generate
- `apps/admin/src/lib/auth.ts` - login + cek owner

## Riwayat sesi (5 terakhir)
- 2026-12-12: M0 dimulai: monorepo, core + tes, migrasi + RLS + tes PGlite, kerangka app kasir & dashboard.
