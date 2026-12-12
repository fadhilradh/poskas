# poskas - POS & pembukuan resto

App POS Android offline-first untuk kasir (Expo) + dashboard web owner (Vite), backend Supabase paket gratis. 1 outlet, 1-2 HP kasir.
Spec lengkap (sumber kebenaran): Claude Doc "Tech Spec — POS & Pembukuan Restoran" https://claude.ai/artifact/6bGkDUcWsCjL35VshSEyuv

## Stack
- pnpm 12 workspace + Turborepo, `nodeLinker: hoisted` (pnpm-workspace.yaml)
- `apps/pos`: Expo SDK 58, expo-router (`src/app/`), expo-sqlite + Drizzle (migrasi di `drizzle/`, dibundle via babel-plugin-inline-import)
- `apps/admin`: Vite 8 + React 19 + TanStack Router/Query + Tailwind 4 + supabase-js
- `packages/core`: rumus uang, format Rupiah, UUID v7, nomor bon (TS source, tanpa build)
- `supabase/`: migrasi SQL, RLS, bootstrap; `supabase/tests` = uji migrasi + RLS di PGlite

## Perintah (dari root)
- Install: `pnpm install` (paket baru yang minta izin build/skills: `pnpm permissions list`)
- Tes: `pnpm test` (core, vitest) dan `pnpm test:db` (migrasi + RLS di PGlite)
- Typecheck: `pnpm typecheck`
- App kasir: `pnpm dev:pos`; tambah paket Expo pakai `pnpm exec expo install <pkg>` di `apps/pos` (bukan npx)
- Skema SQLite berubah: edit `apps/pos/src/db/schema.ts` lalu `pnpm --filter pos db:generate`
- Dashboard: `pnpm dev:admin`, build `pnpm --filter admin build`
- Supabase CLI: `pnpm exec supabase ...`

## Konvensi
- Uang selalu integer rupiah (bigint di Postgres), tidak pernah float. Komisi dalam basis poin (2000 = 20%).
- id = UUID v7 dibuat di HP. Setiap tabel: outlet_id, created_at, updated_at (diisi server), deleted_at.
- Bon lunas tidak pernah diubah; koreksi hanya lewat pembatalan tercatat (RPC + PIN owner).
- App kasir: hanya kata sehari-hari dari kamus kata di spec, tanpa istilah asing/pembukuan. Konsep laba rugi hanya di dashboard.
- Hitungan uang ditulis sekali di `packages/core` dan wajib ada tesnya.
- Setiap tombol yang memanggil API/database: nonaktif + loading selama proses → snackbar berhasil/gagal → baru aktif lagi; klik ganda diabaikan. Web: `useAction` (`apps/admin/src/lib/use-action.ts`) + `LoadingButton` + toast Sonner. App kasir: pola yang sama (dibuat saat UI Android dipasang).
- Teks UI: tanpa subtitle/keterangan penjelas di bawah judul dan tanpa sapaan ("Khusus pemilik resto.", "Halo, ..." dll. ditolak user). Hanya judul, label, data, aksi, dan pesan error yang memberi langkah.
- UI web: shadcn light, aksen hijau (`apps/admin/src/index.css`). Login pakai username → `usernameToEmail()` di `packages/core`.
- Rahasia (anon key, URL) di `.env` per app, tidak di-commit; service_role key tidak boleh masuk app/dashboard.
- Shell Windows: PATH Node belum tentu ada di sesi Bash; awali dengan `export PATH="/c/Program Files/nodejs:$(cygpath "$APPDATA")/npm:$PATH"`.
- Balas user dalam Bahasa Indonesia; tanya bila ragu.

Sebelum mulai kerja, baca HANDOFF.md. Sebelum compact/clear atau di akhir milestone, perbarui HANDOFF.md (skill handoff).
