-- Skema inti POS & pembukuan (lihat spec: bagian "Model data").
-- Aturan: uang = bigint rupiah bulat; komisi = basis poin; id = UUID (v7 dibuat di HP);
-- setiap tabel punya outlet_id, created_at, updated_at (diisi server), deleted_at (hapus lunak).


-- updated_at selalu diisi server, dipakai sync_pull (updated_at > since).
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.created_at := coalesce(new.created_at, now());
  else
    new.created_at := old.created_at;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- master data

create table public.outlets (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  timezone    text not null default 'Asia/Jakarta',
  settings    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create table public.profiles (
  id          uuid primary key default gen_random_uuid(),
  outlet_id   uuid not null references public.outlets(id),
  user_id     uuid unique references auth.users(id), -- hanya owner; kasir tidak punya akun login
  name        text not null,
  photo_url   text,
  role        text not null check (role in ('owner', 'cashier')),
  pin_hash    text, -- format: pbkdf2$<iterasi>$<salt b64>$<hash b64>
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create table public.devices (
  id            uuid primary key default gen_random_uuid(),
  outlet_id     uuid not null references public.outlets(id),
  user_id       uuid unique references auth.users(id), -- akun perangkat
  name          text not null,
  letter        char(1) not null check (letter ~ '^[A-Z]$'), -- awalan nomor bon: A-023
  last_seen_at  timestamptz,
  app_version   text,
  revoked_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz
);
create unique index devices_letter_uq on public.devices (outlet_id, letter) where deleted_at is null;

create table public.money_accounts (
  id          uuid primary key default gen_random_uuid(),
  outlet_id   uuid not null references public.outlets(id),
  name        text not null,
  kind        text not null check (kind in ('cash_drawer', 'bank', 'platform')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create table public.channels (
  id             uuid primary key default gen_random_uuid(),
  outlet_id      uuid not null references public.outlets(id),
  code           text not null check (code in ('dine_in', 'take_away', 'gofood', 'grabfood', 'shopeefood')),
  name           text not null,
  logo           text,
  commission_bp  integer not null default 0 check (commission_bp between 0 and 10000),
  settles_to     uuid references public.money_accounts(id), -- ojol: akun "Saldo ojol"
  sort           integer not null default 0,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);
create unique index channels_code_uq on public.channels (outlet_id, code) where deleted_at is null;

create table public.menu_categories (
  id          uuid primary key default gen_random_uuid(),
  outlet_id   uuid not null references public.outlets(id),
  name        text not null,
  sort        integer not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create table public.menu_items (
  id           uuid primary key default gen_random_uuid(),
  outlet_id    uuid not null references public.outlets(id),
  category_id  uuid not null references public.menu_categories(id),
  name         text not null,
  photo_url    text,
  sort         integer not null default 0,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

-- Harga per channel; tidak ada baris untuk channel = pakai harga dine_in.
create table public.menu_prices (
  id            uuid primary key default gen_random_uuid(),
  outlet_id     uuid not null references public.outlets(id),
  menu_item_id  uuid not null references public.menu_items(id),
  channel_id    uuid not null references public.channels(id),
  price         bigint not null check (price >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz
);
create unique index menu_prices_uq on public.menu_prices (menu_item_id, channel_id) where deleted_at is null;

create table public.tables (
  id          uuid primary key default gen_random_uuid(),
  outlet_id   uuid not null references public.outlets(id),
  label       text not null,
  sort        integer not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create table public.cash_categories (
  id          uuid primary key default gen_random_uuid(),
  outlet_id   uuid not null references public.outlets(id),
  type        text not null check (type in ('in', 'out')),
  name        text not null,
  icon        text,
  pnl_group   text not null check (pnl_group in ('cogs', 'opex', 'other_income', 'non_pnl')),
  sort        integer not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

-- ---------------------------------------------------------------- transaksi

-- "Buka/Tutup Kasir" (shift). business_date menentukan hari laporan.
create table public.cash_sessions (
  id             uuid primary key default gen_random_uuid(),
  outlet_id      uuid not null references public.outlets(id),
  device_id      uuid not null references public.devices(id),
  business_date  date not null,
  opened_by      uuid not null references public.profiles(id),
  opened_at      timestamptz not null,
  opening_cash   bigint not null check (opening_cash >= 0),
  closed_by      uuid references public.profiles(id),
  closed_at      timestamptz,
  counted_cash   bigint check (counted_cash >= 0),
  expected_cash  bigint,
  difference     bigint,
  note           text,
  approved_by    uuid references public.profiles(id), -- PIN owner bila ada selisih
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);
create index cash_sessions_date_idx on public.cash_sessions (outlet_id, business_date);

create table public.orders (
  id              uuid primary key default gen_random_uuid(),
  outlet_id       uuid not null references public.outlets(id),
  session_id      uuid not null references public.cash_sessions(id),
  business_date   date not null, -- salinan dari sesi, untuk indeks laporan
  order_no        text not null, -- huruf HP + nomor urut harian, mis. A-023
  channel_id      uuid not null references public.channels(id),
  table_id        uuid references public.tables(id),
  customer_label  text,
  ojol_ref        text,
  status          text not null default 'open' check (status in ('open', 'paid', 'cancelled')),
  subtotal        bigint not null default 0 check (subtotal >= 0),
  commission      bigint not null default 0 check (commission >= 0),
  net_total       bigint not null default 0,
  opened_at       timestamptz not null,
  paid_at         timestamptz,
  cancelled_at    timestamptz,
  cancelled_by    uuid references public.profiles(id),
  cancel_reason   text,
  approved_by     uuid references public.profiles(id), -- owner yang menyetujui pembatalan bon lunas
  created_by      uuid not null references public.profiles(id),
  device_id       uuid not null references public.devices(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz
);
create unique index orders_no_uq on public.orders (outlet_id, business_date, order_no);
create index orders_date_idx on public.orders (outlet_id, business_date);
create index orders_open_idx on public.orders (outlet_id) where status = 'open';

-- Hanya ditambah; batal = tandai (cancelled_at), bukan hapus.
create table public.order_items (
  id                   uuid primary key default gen_random_uuid(),
  outlet_id            uuid not null references public.outlets(id),
  order_id             uuid not null references public.orders(id),
  menu_item_id         uuid not null references public.menu_items(id),
  name_snapshot        text not null,
  unit_price_snapshot  bigint not null check (unit_price_snapshot >= 0),
  qty                  integer not null check (qty > 0),
  note                 text,
  cancelled_at         timestamptz,
  cancelled_by         uuid references public.profiles(id),
  cancel_reason        text,
  created_by           uuid references public.profiles(id),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  deleted_at           timestamptz
);
create index order_items_order_idx on public.order_items (order_id);

-- Satu pembayaran per pesanan di v1. Pembayaran kedua dari HP lain ditandai is_duplicate.
create table public.payments (
  id             uuid primary key default gen_random_uuid(),
  outlet_id      uuid not null references public.outlets(id),
  order_id       uuid not null references public.orders(id),
  method         text not null check (method in ('cash', 'qris', 'platform')),
  amount         bigint not null check (amount >= 0),
  cash_received  bigint check (cash_received >= 0),
  change         bigint check (change >= 0),
  account_id     uuid references public.money_accounts(id), -- laci / rekening / saldo ojol
  is_duplicate   boolean not null default false,
  paid_by        uuid references public.profiles(id),
  paid_at        timestamptz not null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);
create index payments_order_idx on public.payments (order_id);
create unique index payments_one_per_order on public.payments (order_id) where not is_duplicate and deleted_at is null;

-- Uang masuk/keluar di luar penjualan, termasuk setor ke bank (transfer).
create table public.cash_entries (
  id               uuid primary key default gen_random_uuid(),
  outlet_id        uuid not null references public.outlets(id),
  session_id       uuid references public.cash_sessions(id), -- null bila dicatat owner di dashboard
  business_date    date not null,
  type             text not null check (type in ('in', 'out', 'transfer')),
  category_id      uuid references public.cash_categories(id),
  amount           bigint not null check (amount > 0),
  from_account_id  uuid references public.money_accounts(id),
  to_account_id    uuid references public.money_accounts(id),
  photo_path       text,
  note             text,
  occurred_at      timestamptz not null,
  created_by       uuid not null references public.profiles(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz,
  constraint cash_entries_accounts_chk check (
    (type = 'in'       and to_account_id is not null   and from_account_id is null and category_id is not null) or
    (type = 'out'      and from_account_id is not null and to_account_id is null   and category_id is not null) or
    (type = 'transfer' and from_account_id is not null and to_account_id is not null and from_account_id <> to_account_id)
  )
);
create index cash_entries_date_idx on public.cash_entries (outlet_id, business_date);

create table public.audit_log (
  id          bigint generated always as identity primary key,
  outlet_id   uuid not null references public.outlets(id),
  actor_id    uuid, -- auth.uid(): akun owner atau akun perangkat
  action      text not null check (action in ('insert', 'update', 'delete')),
  entity      text not null,
  entity_id   uuid not null,
  before      jsonb,
  after       jsonb,
  at          timestamptz not null default now()
);
create index audit_log_entity_idx on public.audit_log (entity, entity_id);

-- Trigger updated_at untuk semua tabel yang punya kolomnya.
do $$
declare t text;
begin
  foreach t in array array[
    'outlets','profiles','devices','money_accounts','channels','menu_categories','menu_items',
    'menu_prices','tables','cash_categories','cash_sessions','orders','order_items','payments','cash_entries'
  ] loop
    execute format(
      'create trigger %I before insert or update on public.%I for each row execute function public.set_updated_at()',
      t || '_set_updated_at', t);
    if t <> 'outlets' then
      execute format('create index %I on public.%I (outlet_id, updated_at)', t || '_sync_idx', t);
    end if;
  end loop;
end $$;
