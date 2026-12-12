-- Anggota login sendiri di HP pribadinya (username + password dibuat admin; keputusan user 2026-12-12).
-- Akun Auth anggota = profiles.user_id (dibuat Edge Function member_login dengan service role).
-- Anggota hanya boleh: baca master data (kategori, akun uang), baca & catat uang keluarnya sendiri,
-- unggah foto nota. Selain itu ditolak oleh policy restrictive di bawah.

create or replace function public.auth_outlet_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select outlet_id from public.profiles
   where user_id = auth.uid() and role in ('owner', 'member') and active and deleted_at is null
  union all
  select outlet_id from public.devices
   where user_id = auth.uid() and revoked_at is null and deleted_at is null
  limit 1
$$;

-- Profil anggota yang sedang login; null untuk owner & akun perangkat.
create or replace function public.auth_member_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.profiles
   where user_id = auth.uid() and role = 'member' and active and deleted_at is null
$$;
revoke execute on function public.auth_member_id() from public, anon;
grant execute on function public.auth_member_id() to authenticated;

-- Data transaksi & log: tertutup untuk anggota.
do $$
declare t text;
begin
  foreach t in array array['orders','order_items','payments','cash_sessions','audit_log'] loop
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated using (public.auth_member_id() is null)',
      t || '_no_member', t);
  end loop;
end $$;

-- Profil: anggota hanya melihat dirinya (tanpa PIN orang lain).
create policy profiles_member_self on public.profiles as restrictive for select to authenticated
  using (public.auth_member_id() is null or id = public.auth_member_id());

-- Uang: anggota hanya melihat catatannya sendiri; mencatat hanya uang keluar atas namanya.
create policy cash_entries_member_select on public.cash_entries as restrictive for select to authenticated
  using (public.auth_member_id() is null or created_by = public.auth_member_id());

drop policy cash_entries_insert on public.cash_entries;
create policy cash_entries_insert on public.cash_entries for insert to authenticated
  with check (outlet_id = public.auth_outlet_id()
              and (public.is_owner()
                   or (public.auth_member_id() is not null
                       and created_by = public.auth_member_id() and type = 'out')
                   or (public.current_device_id() is not null
                       and public.profile_role(created_by) = 'cashier' and type in ('in', 'transfer'))));

-- Username login anggota, untuk ditampilkan di dashboard. Diisi Edge Function (service role).
alter table public.profiles add column username text unique;

create or replace function public.profiles_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.role not in ('cashier', 'member') or new.user_id is not null or new.username is not null then
      raise exception 'Hanya bisa menambah kasir atau anggota' using errcode = '42501';
    end if;
    return new;
  end if;
  if (new.role is distinct from old.role
      and not (old.role in ('cashier', 'member') and new.role in ('cashier', 'member') and old.user_id is null))
     or new.user_id is distinct from old.user_id
     or new.username is distinct from old.username
     or new.outlet_id is distinct from old.outlet_id then
    raise exception 'Peran atau akun tidak bisa diubah' using errcode = '42501';
  end if;
  if old.user_id = auth.uid() and (not new.active or new.deleted_at is not null) then
    raise exception 'Tidak bisa menonaktifkan akun sendiri' using errcode = '42501';
  end if;
  return new;
end $$;
