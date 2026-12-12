-- Keamanan (spec: "Role, keamanan, audit").
-- Dua jenis akun login: owner (profiles.user_id) dan akun perangkat (devices.user_id).
-- Kasir tidak punya akun; identitasnya dicatat lewat pilihan nama + PIN di HP.

create or replace function public.auth_outlet_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select outlet_id from public.profiles
   where user_id = auth.uid() and role = 'owner' and active and deleted_at is null
  union all
  select outlet_id from public.devices
   where user_id = auth.uid() and revoked_at is null and deleted_at is null
  limit 1
$$;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
     where user_id = auth.uid() and role = 'owner' and active and deleted_at is null
  )
$$;

create or replace function public.current_device_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.devices
   where user_id = auth.uid() and revoked_at is null and deleted_at is null
$$;

revoke all on all tables in schema public from anon;
revoke execute on function public.auth_outlet_id(), public.is_owner(), public.current_device_id() from anon;

-- ---------------------------------------------------------------- RLS aktif di semua tabel
do $$
declare t text;
begin
  foreach t in array array[
    'outlets','profiles','devices','money_accounts','channels','menu_categories','menu_items',
    'menu_prices','tables','cash_categories','cash_sessions','orders','order_items','payments',
    'cash_entries','audit_log'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- outlets
create policy outlets_select on public.outlets for select to authenticated
  using (id = public.auth_outlet_id());
create policy outlets_update on public.outlets for update to authenticated
  using (id = public.auth_outlet_id() and public.is_owner())
  with check (id = public.auth_outlet_id());

-- Master data: semua anggota outlet boleh baca; hanya owner yang menulis (lewat dashboard).
-- Tidak ada policy DELETE: hapus = isi deleted_at.
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','devices','money_accounts','channels','menu_categories','menu_items',
    'menu_prices','tables','cash_categories'
  ] loop
    execute format($f$
      create policy %1$I on public.%2$I for select to authenticated
        using (outlet_id = public.auth_outlet_id());
      create policy %3$I on public.%2$I for insert to authenticated
        with check (outlet_id = public.auth_outlet_id() and public.is_owner());
      create policy %4$I on public.%2$I for update to authenticated
        using (outlet_id = public.auth_outlet_id() and public.is_owner())
        with check (outlet_id = public.auth_outlet_id());
    $f$, t || '_select', t, t || '_insert', t || '_update');
  end loop;
end $$;

-- cash_sessions: HP membuka sesinya sendiri; mengubah hanya sesi yang belum ditutup.
create policy cash_sessions_select on public.cash_sessions for select to authenticated
  using (outlet_id = public.auth_outlet_id());
create policy cash_sessions_insert on public.cash_sessions for insert to authenticated
  with check (outlet_id = public.auth_outlet_id()
              and (public.is_owner() or device_id = public.current_device_id()));
create policy cash_sessions_update on public.cash_sessions for update to authenticated
  using (outlet_id = public.auth_outlet_id()
         and (public.is_owner() or (device_id = public.current_device_id() and closed_at is null)))
  with check (outlet_id = public.auth_outlet_id());

-- orders: hanya bon yang masih terbuka yang boleh diubah, oleh siapa pun.
-- Bon lunas/batal hanya berubah lewat RPC pembatalan (security definer, wajib approved_by owner).
create policy orders_select on public.orders for select to authenticated
  using (outlet_id = public.auth_outlet_id());
create policy orders_insert on public.orders for insert to authenticated
  with check (outlet_id = public.auth_outlet_id()
              and (public.is_owner() or device_id = public.current_device_id()));
create policy orders_update on public.orders for update to authenticated
  using (outlet_id = public.auth_outlet_id() and status = 'open')
  with check (outlet_id = public.auth_outlet_id());

-- order_items: tambah/tandai batal hanya selama bonnya masih terbuka.
create policy order_items_select on public.order_items for select to authenticated
  using (outlet_id = public.auth_outlet_id());
create policy order_items_insert on public.order_items for insert to authenticated
  with check (outlet_id = public.auth_outlet_id() and exists (
    select 1 from public.orders o where o.id = order_id and o.status = 'open'));
create policy order_items_update on public.order_items for update to authenticated
  using (outlet_id = public.auth_outlet_id() and exists (
    select 1 from public.orders o where o.id = order_id and o.status = 'open'))
  with check (outlet_id = public.auth_outlet_id());

-- payments: hanya ditambah; tidak ada update/hapus langsung.
create policy payments_select on public.payments for select to authenticated
  using (outlet_id = public.auth_outlet_id());
create policy payments_insert on public.payments for insert to authenticated
  with check (outlet_id = public.auth_outlet_id());

-- cash_entries: semua anggota mencatat; koreksi hanya owner.
create policy cash_entries_select on public.cash_entries for select to authenticated
  using (outlet_id = public.auth_outlet_id());
create policy cash_entries_insert on public.cash_entries for insert to authenticated
  with check (outlet_id = public.auth_outlet_id());
create policy cash_entries_update on public.cash_entries for update to authenticated
  using (outlet_id = public.auth_outlet_id() and public.is_owner())
  with check (outlet_id = public.auth_outlet_id());

-- audit_log: hanya owner yang membaca; diisi trigger.
create policy audit_log_select on public.audit_log for select to authenticated
  using (outlet_id = public.auth_outlet_id() and public.is_owner());

-- ---------------------------------------------------------------- audit trigger
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rec_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  rec_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  rec     jsonb := coalesce(rec_new, rec_old);
begin
  -- Abaikan update yang hanya menyentuh updated_at.
  if tg_op = 'UPDATE' and (rec_old - 'updated_at') = (rec_new - 'updated_at') then
    return new;
  end if;
  insert into public.audit_log (outlet_id, actor_id, action, entity, entity_id, before, after)
  values ((rec->>'outlet_id')::uuid, auth.uid(), lower(tg_op), tg_table_name, (rec->>'id')::uuid, rec_old, rec_new);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['orders','order_items','payments','cash_entries','cash_sessions','menu_prices'] loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row()',
      t || '_audit', t);
  end loop;
end $$;
