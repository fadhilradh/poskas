-- Tiga tipe pengguna (keputusan user 2026-12-12):
--   owner   = admin, dashboard penuh
--   cashier = kasir, hanya POS di HP; satu-satunya yang mencatat uang masuk (lewat POS)
--   member  = anggota, hanya catat uang keluar + foto nota di HP
-- Kasir & anggota tidak punya akun Auth; identitasnya dipilih di HP (nama + PIN).

alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('owner', 'cashier', 'member'));

-- Peran profil aktif di outlet pemanggil; null bila bukan profil outlet itu.
create or replace function public.profile_role(p_profile uuid) returns text
language sql stable security definer set search_path = '' as $$
  select role from public.profiles
   where id = p_profile and outlet_id = public.auth_outlet_id()
     and active and deleted_at is null
$$;
revoke execute on function public.profile_role(uuid) from public, anon;
grant execute on function public.profile_role(uuid) to authenticated;

-- Owner hanya bisa menambah kasir/anggota dan memindah tipe di antara keduanya.
create or replace function public.profiles_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.role not in ('cashier', 'member') or new.user_id is not null then
      raise exception 'Hanya bisa menambah kasir atau anggota' using errcode = '42501';
    end if;
    return new;
  end if;
  if (new.role is distinct from old.role
      and not (old.role in ('cashier', 'member') and new.role in ('cashier', 'member')))
     or new.user_id is distinct from old.user_id
     or new.outlet_id is distinct from old.outlet_id then
    raise exception 'Peran atau akun tidak bisa diubah' using errcode = '42501';
  end if;
  if old.user_id = auth.uid() and (not new.active or new.deleted_at is not null) then
    raise exception 'Tidak bisa menonaktifkan akun sendiri' using errcode = '42501';
  end if;
  return new;
end $$;

-- Buka kasir & buat bon dari HP: hanya atas nama kasir.
drop policy cash_sessions_insert on public.cash_sessions;
create policy cash_sessions_insert on public.cash_sessions for insert to authenticated
  with check (outlet_id = public.auth_outlet_id()
              and (public.is_owner()
                   or (device_id = public.current_device_id()
                       and public.profile_role(opened_by) = 'cashier')));

drop policy orders_insert on public.orders;
create policy orders_insert on public.orders for insert to authenticated
  with check (outlet_id = public.auth_outlet_id()
              and (public.is_owner()
                   or (device_id = public.current_device_id()
                       and public.profile_role(created_by) = 'cashier')));

-- Uang dari HP: anggota hanya uang keluar; kasir hanya uang masuk/pindah (lewat POS).
drop policy cash_entries_insert on public.cash_entries;
create policy cash_entries_insert on public.cash_entries for insert to authenticated
  with check (outlet_id = public.auth_outlet_id()
              and (public.is_owner()
                   or (public.profile_role(created_by) = 'member' and type = 'out')
                   or (public.profile_role(created_by) = 'cashier' and type in ('in', 'transfer'))));
