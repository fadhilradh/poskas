# HANDOFF - poskas (POS & pembukuan resto)

Terakhir diupdate: 2026-12-12 (sesi 3, kasir tahap sementara)

## Tujuan saat ini
App POS kasir (Expo) + dashboard owner (Vite) sesuai spec Claude Doc rev 11: https://claude.ai/artifact/6bGkDUcWsCjL35VshSEyuv
M0 selesai + fitur dashboard tambahan dari user. Berikutnya M1 (pendaftaran HP + alur kasir).

## Status
- Commit terakhir `554d618` (kasir tahap sementara tanpa menu + daftar HP via QR/kode + form pengeluaran tombol "Kirim"), sudah di-push. Belum dites di browser: dashboard /hp, daftar-hp, layar kasir, petunjuk Kirim.
- Kasir tahap sementara (user 2026-12-12: tanpa menu dulu, total saja lalu submit; spec rev 21): migrasi 009 (`device_codes` + RPC `quick_sale` = bon lunas tanpa item + payment, nomor A-001 per HP per hari, idempoten per id) - SUDAH di-push. Edge Function `device_pair` (create = owner buat HP/kode 8 huruf 10 menit; claim = HP tukar kode jadi akun `device-<id>@poskas.invalid`) - SUDAH deploy (`--no-verify-jwt`; dicek: kode palsu & non-owner ditolak). Dashboard `/hp` (HP kasir: tambah, QR + kode, sambungkan ulang; react-qr-code). App: `daftar-hp.tsx` (pindai QR expo-camera / ketik kode), session status `device`, `kasir/{_layout,index(pilih nama),pin(keypad),jual(buka kasir + total + Tunai/QRIS + Kirim + daftar hari ini; tablet ≥768px 2 kolom)}`, `lib/{cashier,cashiers,functions}`. PIN: core `deriveJs` (@noble/hashes 1.8) bila tanpa crypto.subtle. Tes DB 14, core 31, typecheck OK. Belum dites di browser.
- Hapus pemasukan/pengeluaran (user 2026-12-12, commit menyusul): migrasi 010 `cancel_paid_order` (owner saja; bon lunas → cancelled + alasan, tercatat audit) - SUDAH di-push (anon ditolak 42501). Dashboard tab `/pemasukan` (lib/income.ts: bon lunas + uang masuk digabung), `components/delete-dialog.tsx` (tombol tempat sampah + konfirmasi) di Pemasukan, Pengeluaran, detail pengeluaran. Pengeluaran dihapus = isi deleted_at (policy owner). Tes DB 15 lulus, typecheck + build OK; belum dicek di browser (sesi dashboard logout, user harus login).
- Supabase `poskas-sg` ref `hhovirzoehhoeelneksk` (Singapore, org `hykojqcydxnqbtsqitsa`), linked. Migrasi 001-008 sudah di-push. Edge Function `member_login` sudah di-deploy (`pnpm exec supabase functions deploy member_login --use-api --yes`, perlu izin user). Admin juga bisa login di app HP dan catat pengeluaran (layar sama dengan anggota). Teks app: "Catat pengeluaran" (bukan "uang keluar"). Form: Jumlah, Untuk (ketik bebas → kolom `cash_entries.purpose`, migrasi 008; kategori otomatis "Lainnya"/opex), Uang dari Cash (default, = Laci)/Rekening, Foto bukti (wajib; teks "nota" diganti "bukti" di app & dashboard, bucket tetap `nota`), Catatan (tidak wajib); tombol Catat pengeluaran & Simpan menempel di bawah. Dashboard menampilkan purpose sebagai nama pengeluaran.
- Owner: username `admin-ghc` (Auth email `admin-ghc@poskas.invalid`), outlet `ghc` (`45f9033f-...`). Password sementara hanya di chat sesi 2 (tidak di file). PIN owner belum diatur.
- `.env` (URL + kunci publishable `sb_publishable_`) ada di `apps/admin` & `apps/pos`, ter-ignore; `.env.example` dibuat.
- Dashboard (`apps/admin`, shadcn Nova/radix, light, aksen hijau, Sonner):
  - `components/app-shell.tsx`: guard owner + nav Ringkasan / Pengeluaran / Pengguna.
  - Ringkasan: grafik batang pemasukan vs pengeluaran harian (7/14/30 hari, Grafik/Tabel) + kartu total; RPC `daily_income_expense` (004). Warna #16a34a / #257de0 (lolos validator dataviz).
  - `/pengguna`: tambah kasir (nama+PIN), ubah nama/PIN, nonaktif/aktifkan. Trigger `profiles_guard` (004).
  - `/pengeluaran` + `/pengeluaran/$id`: cash_entries type=out, thumbnail nota (klik = dialog preview), detail + preview besar. Bucket privat `nota` (005), path `<outlet_id>/<file>`, signed URL 1 jam, tanpa update/delete. Belum ada data/foto: tampilan berisi foto belum dicek.
  - Login username + `PasswordCredential` store agar browser menawarkan simpan password (belum dikonfirmasi user).
- App kasir (`apps/pos`): RNR + NativeWind 4.2.7 / Tailwind 3.4 (dashboard tetap Tailwind 4, sudah dicek terpisah). Komponen `src/components/ui/{button,text,input,card,label}`, layar index & error pakai className. typecheck + `expo export` Android OK; belum dicoba di HP.
- App kasir: `src/lib/use-action.ts` + `src/components/loading-button.tsx` + `<Toaster>` sonner-native 0.27.0 (dikunci) di `_layout` (dalam GestureHandlerRootView). Belum dipakai di layar mana pun.
- EAS (sesi 3): akun Expo `fadhilradh`, project `@fadhilradh/poskas` id `149cbd6c-7311-44db-9f1e-982be53eee3c`. expo-updates 58, `runtimeVersion` policy fingerprint, `updates.url` u.expo.dev. `eas.json`: profil preview/production → APK, channel sama dengan nama profil. Env EAS `EXPO_PUBLIC_SUPABASE_URL/ANON_KEY` (preview+production; `.env` tidak ikut upload build). `src/lib/use-auto-update.ts`: cek+unduh saat app kembali ke depan (≤ tiap 15 mnt), reload pada resume berikutnya. APK terbaru: versionCode 6, build `7002e490` (expo-crypto + expo-file-system + orientation default) https://expo.dev/artifacts/eas/M2rrHKsXlpbGPbaCRQDxTfGp0jalwl5rRkCGud7Cq0o.apk; belum dicoba di HP; uji lokal layar kasir belum sempat (8090 terkunci tab lain).
- Sesi 3 lanjutan: build EAS gagal 2x (eas-cli devDep → ignored builds; web.output server → crash) lalu dibatalkan krn sonner-native 0.28 crash (TDZ `elasticResistance`) → dikunci 0.27.0. Pratinjau web jalan lewat proxy COOP/COEP (`scripts/web-preview-proxy.mjs`) + `src/db/client.web.ts` (tunggu worker lewat `:memory:`, file `poskas.db` dibuka sekali; satu tab browser saja karena OPFS mengunci file). 3 tipe pengguna admin/kasir/anggota dicatat di spec + memory; Role anggota: migrasi 006 (`member`; `profile_role()`; anggota hanya insert uang keluar, kasir hanya in/transfer, buka kasir & bon hanya atas nama kasir; owner bisa pindah tipe kasir<->anggota). /pengguna: pilihan Tipe Kasir/Anggota, badge Admin/Kasir/Anggota; dicek di browser (ubah "test" ke Anggota lalu kembali ke Kasir).
- Perangkat (user 2026-12-12): anggota pakai HP sendiri, login username+password (akun Auth = profiles.user_id + kolom username, dibuat Edge Function `member_login` dengan service role); kasir = satu HP/tablet bersama (QR + nama/PIN). Migrasi 007: auth_outlet_id termasuk anggota, `auth_member_id()`, policy restrictive (anggota tak bisa lihat bon/kasir/payments/audit, hanya profil & uang keluarnya sendiri). App HP: `src/lib/{supabase,session,wib}.ts(x)`, `src/app/{index,masuk}.tsx`, `src/app/anggota/{_layout,index,baru}.tsx` (online langsung, belum offline). Layar uji M0 dihapus.
- Tes: core 30 (vitest), `pnpm test:db` 13 cek (PGlite, ada stub storage).

## Langkah berikutnya
1. Migrasi 009 + device_pair sudah terpasang. USER (bukan Claude: kode/PIN = kredensial yang dikirim/diverifikasi) di dashboard /hp Tambah HP → di 8090 Daftarkan HP kasir → ketik kode → pilih kasir + PIN (atur PIN kasir di /pengguna). Claude lalu tes buka kasir, kirim penjualan, tampilan HP & tablet. Lalu tutup kasir (M3) dan offline.
2. User coba: login (tawaran simpan password), atur PIN owner di /pengguna, tambah pengguna.
3. Sarankan user pause/hapus project Sydney `gijshjbsgszzdhnyrjat` (kosong; batas 2 project gratis).
4. Build APK hanya setelah app dicek jalan di lokal (`pnpm web` + `pnpm web:proxy` di apps/pos → http://localhost:8090). Lalu `pnpm build:apk` (di apps/pos) setelah user setuju → instal APK di HP. Sesudahnya perubahan JS cukup `pnpm update`; cek `pnpm fingerprint` bila ragu perlu APK baru. Keranjang pesanan wajib disimpan di SQLite (auto-update me-reload app saat resume).
5. M1: daftar HP via QR (Edge Function `register_device`, akun perangkat pola `usernameToEmail`), pilih nama + PIN (verifyPin; Hermes tanpa crypto.subtle → kandidat @noble/hashes), buka kasir, meja, pesanan, bayar; input uang keluar + unggah foto ke bucket `nota`.

## Keputusan penting
- Login pakai username → `usernameToEmail()` (`packages/core/src/username.ts`) = `<u>@poskas.invalid`; reset password lewat Admin API, bukan email.
- Tombol yang memanggil API/DB: `useAction` + `LoadingButton` (nonaktif+spinner → snackbar → aktif). Aturan di CLAUDE.md.
- Teks UI tanpa subtitle/keterangan/sapaan (user: "terlihat sangat AI"). Aturan di CLAUDE.md + memory.
- PIN: PBKDF2-SHA256 100k, `pbkdf2$iter$salt$hash` (`packages/core/src/pin.ts`), di-hash di klien.
- Pemasukan = penjualan bersih + other_income; pengeluaran = cogs + opex (sama dengan profitAndLoss).
- Supabase cloud gratis, region Singapore (pilihan user); `nodeLinker: hoisted`.
- Kasir tanpa akun Auth; hanya owner & akun perangkat login. Bon lunas tidak bisa diubah (RLS).
- Kategori uang awal: sayur/daging/galon = cogs; gas/listrik/gaji/lainnya = opex (asumsi).

## Cara menjalankan
- Bash: `export PATH="/c/Program Files/nodejs:$(cygpath "$APPDATA")/npm:$PATH"`
- `pnpm test`, `pnpm test:db`, `pnpm typecheck`, `pnpm --filter admin build`, `pnpm dev:admin` (localhost:5173)
- Bundle HP: di `apps/pos`: `CI=1 pnpm exec expo export --platform android --output-dir <folder scratch>`
- Supabase: `pnpm exec supabase db push --remote --yes`; query `supabase db query --remote [--read-only] "<sql>"`
- Komponen web: `pnpm dlx shadcn@latest add <nama> -y` di `apps/admin`.
- Komponen HP: unduh `https://reactnativereusables.com/r/nativewind/<nama>.json`, tulis `files[].content` ke `src/components/ui/`, deps via `pnpm exec expo install`.

## Jebakan yang diketahui
- CLI RNR / `shadcn add` untuk HP gagal: `npx expo install` salah resolve bin expo hoisted (`apps/expo/bin/cli`) → pakai cara unduh JSON di atas.
- `node -e` + `String.replace`: `$$`, `` $` `` dan `$'` di teks pengganti diartikan khusus (pernah merusak HANDOFF.md) → pakai Edit/Write atau split/join.
- Vite dev server bisa menyimpan modul kosong bila file ditulis ulang saat jalan → restart `pnpm dev:admin`.
- Supabase CLI 3.6: default lokal → wajib `--remote`; tulis perlu `--yes`; config di `supabase/config.jsonc`.
- TS 6 (pos) memeriksa import CSS → `declare module '*.css'` di `nativewind-env.d.ts`. TS 7 (admin) menolak `baseUrl`.
- PowerShell blokir `pnpm.ps1` → pakai Bash. PGlite tanpa pgcrypto. Peer warning metro-config 0.89 vs 0.88.2 diabaikan.
- Admin API: service_role legacy JWT hanya di variabel shell. DB password hanya user yang tahu.

## Pertanyaan terbuka (sebelum M1/M3)
- Uang ojol: "Saldo ojol" dulu atau langsung rekening? Komisi tiap ojol (saat ini 0 bp).
- Satu bon satu metode bayar cukup? Pernah buka lewat tengah malam?

## File kunci
- `packages/core/src/{money,pnl,username,pin}.ts` - logika bersama + tes di `packages/core/test`
- `supabase/migrations/2026121200000{1..6}_*.sql`; `supabase/tests/rls.test.mjs`
- `apps/admin/src/lib/{use-action,expenses,dates,auth}.ts`, `src/components/{app-shell,income-expense,nota-preview,loading-button}.tsx`, `src/routes/*`
- `apps/pos/src/{global.css,lib/theme.ts,components/ui}`, `tailwind.config.js`, `babel.config.js`, `metro.config.js`

## Riwayat sesi (5 terakhir)
- 2026-12-12 (3): useAction/LoadingButton/sonner-native di HP; expo-updates + EAS Update (fingerprint, env EAS, auto-update saat resume).; pratinjau web; role anggota (DB + dashboard).
- 2026-12-12 (2): Supabase SG + owner; shadcn hijau; login username; useAction+snackbar; grafik harian; Pengguna; Pengeluaran + bucket nota; RNR+NativeWind di HP; simpan password.
- 2026-12-12 (1): M0: monorepo, core + tes, migrasi + RLS + PGlite, kerangka app kasir & dashboard, push GitHub.
