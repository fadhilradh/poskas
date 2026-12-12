-- Foto nota pengeluaran (cash_entries.photo_path) di Supabase Storage.
-- Bucket privat; path: <outlet_id>/<nama file>. Akses lewat signed URL.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nota', 'nota', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Anggota outlet (owner + HP) boleh lihat & unggah nota outletnya sendiri.
-- Tidak ada update/delete: nota adalah bukti.
create policy nota_select on storage.objects for select to authenticated
  using (bucket_id = 'nota' and (storage.foldername(name))[1] = public.auth_outlet_id()::text);
create policy nota_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'nota' and (storage.foldername(name))[1] = public.auth_outlet_id()::text);
