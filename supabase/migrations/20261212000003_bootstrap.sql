-- Membuat outlet baru beserta data awal dan menautkan akun owner.
-- Dijalankan sekali dari SQL editor Supabase (atau CLI) SETELAH akun owner dibuat di Auth:
--   select public.bootstrap_outlet('Nama Resto', 'email-owner@contoh.com', 'Nama Owner');
-- Tidak bisa dipanggil dari app/dashboard (hak eksekusi dicabut dari anon & authenticated).

create or replace function public.bootstrap_outlet(p_outlet_name text, p_owner_email text, p_owner_name text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user_id  uuid;
  v_outlet   uuid;
  v_drawer   uuid;
  v_bank     uuid;
  v_platform uuid;
begin
  select id into v_user_id from auth.users where lower(email) = lower(p_owner_email);
  if v_user_id is null then
    raise exception 'Akun % belum ada di Supabase Auth. Buat dulu lewat Authentication > Users.', p_owner_email;
  end if;
  if exists (select 1 from public.profiles where user_id = v_user_id) then
    raise exception 'Akun % sudah tertaut ke outlet.', p_owner_email;
  end if;

  insert into public.outlets (name) values (p_outlet_name) returning id into v_outlet;

  insert into public.profiles (outlet_id, user_id, name, role)
  values (v_outlet, v_user_id, p_owner_name, 'owner');

  insert into public.money_accounts (outlet_id, name, kind) values (v_outlet, 'Laci', 'cash_drawer') returning id into v_drawer;
  insert into public.money_accounts (outlet_id, name, kind) values (v_outlet, 'Rekening', 'bank') returning id into v_bank;
  insert into public.money_accounts (outlet_id, name, kind) values (v_outlet, 'Saldo ojol', 'platform') returning id into v_platform;

  -- Komisi ojol diisi owner di dashboard (Pengaturan > Channel).
  insert into public.channels (outlet_id, code, name, commission_bp, settles_to, sort) values
    (v_outlet, 'dine_in',    'Makan di sini', 0, null,       1),
    (v_outlet, 'take_away',  'Bungkus',       0, null,       2),
    (v_outlet, 'gofood',     'GoFood',        0, v_platform, 3),
    (v_outlet, 'grabfood',   'GrabFood',      0, v_platform, 4),
    (v_outlet, 'shopeefood', 'ShopeeFood',    0, v_platform, 5);

  -- Kategori awal; nama dan kelompok laba rugi bisa diubah owner.
  insert into public.cash_categories (outlet_id, type, name, icon, pnl_group, sort) values
    (v_outlet, 'out', 'Belanja sayur',       'carrot',      'cogs',         1),
    (v_outlet, 'out', 'Daging',              'beef',        'cogs',         2),
    (v_outlet, 'out', 'Gas',                 'flame',       'opex',         3),
    (v_outlet, 'out', 'Galon',               'droplet',     'cogs',         4),
    (v_outlet, 'out', 'Listrik',             'zap',         'opex',         5),
    (v_outlet, 'out', 'Gaji',                'users',       'opex',         6),
    (v_outlet, 'out', 'Ambil pribadi owner', 'wallet',      'non_pnl',      7),
    (v_outlet, 'out', 'Lainnya',             'ellipsis',    'opex',         99),
    (v_outlet, 'in',  'Tambah modal',        'piggy-bank',  'non_pnl',      1),
    (v_outlet, 'in',  'Pendapatan lain',     'hand-coins',  'other_income', 2),
    (v_outlet, 'in',  'Lainnya',             'ellipsis',    'other_income', 99);

  return v_outlet;
end $$;

revoke execute on function public.bootstrap_outlet(text, text, text) from public, anon, authenticated;
