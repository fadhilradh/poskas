-- "Untuk" diketik bebas oleh anggota/admin di app (keputusan user 2026-12-12), bukan dipilih dari kategori.
-- Kategori tetap wajib (cash_entries_accounts_chk); app mengisi kategori uang keluar "Lainnya" (opex).
alter table public.cash_entries add column purpose text check (char_length(purpose) <= 100);
