-- HP kasir + kasir tahap sementara (keputusan user 2026-12-12).
-- 1) Pendaftaran HP: owner membuat kode sekali pakai di dashboard (Edge Function device_pair),
--    HP menukar kode itu dengan akun perangkat. Kode hanya disimpan sebagai hash.
-- 2) Tanpa menu dulu: kasir mengetik total bon lalu memilih Tunai/QRIS. Bon dicatat lunas tanpa item.

create table public.device_codes (
  code_hash   text primary key, -- sha256 hex dari kode
  outlet_id   uuid not null references public.outlets(id),
  device_id   uuid not null references public.devices(id),
  expires_at  timestamptz not null,
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);
-- Tanpa policy: hanya service role (Edge Function) yang membaca/menulis.
alter table public.device_codes enable row level security;
revoke all on public.device_codes from anon, authenticated;

-- Satu transaksi: bon lunas + pembayaran. Security invoker, jadi RLS tetap berlaku
-- (HP hanya atas nama dirinya, pencatat wajib kasir). Aman diulang dengan id yang sama.
create or replace function public.quick_sale(
  p_id uuid, p_session uuid, p_amount bigint, p_method text, p_cashier uuid, p_paid_at timestamptz
) returns text
language plpgsql security invoker set search_path = '' as $$
declare
  v_session public.cash_sessions;
  v_letter  text;
  v_no      text;
  v_channel uuid;
  v_account uuid;
begin
  select order_no into v_no from public.orders where id = p_id;
  if found then return v_no; end if;

  if p_amount is null or p_amount <= 0 then raise exception 'Total harus lebih dari 0'; end if;
  if p_method not in ('cash', 'qris') then raise exception 'Cara bayar tidak dikenal'; end if;

  select * into v_session from public.cash_sessions
   where id = p_session and closed_at is null and deleted_at is null;
  if not found then raise exception 'Kasir belum dibuka'; end if;

  select letter into v_letter from public.devices where id = v_session.device_id;
  select id into v_channel from public.channels
   where outlet_id = v_session.outlet_id and code = 'dine_in' and deleted_at is null;
  select id into v_account from public.money_accounts
   where outlet_id = v_session.outlet_id and deleted_at is null
     and kind = case when p_method = 'cash' then 'cash_drawer' else 'bank' end
   order by created_at limit 1;

  select v_letter || '-' || lpad((count(*) + 1)::text, 3, '0') into v_no
    from public.orders
   where outlet_id = v_session.outlet_id and business_date = v_session.business_date
     and device_id = v_session.device_id;

  insert into public.orders (id, outlet_id, session_id, business_date, order_no, channel_id, status,
                             subtotal, commission, net_total, opened_at, paid_at, created_by, device_id)
  values (p_id, v_session.outlet_id, p_session, v_session.business_date, v_no, v_channel, 'paid',
          p_amount, 0, p_amount, p_paid_at, p_paid_at, p_cashier, v_session.device_id);

  insert into public.payments (outlet_id, order_id, method, amount, account_id, paid_by, paid_at)
  values (v_session.outlet_id, p_id, p_method, p_amount, v_account, p_cashier, p_paid_at);

  return v_no;
end $$;

revoke execute on function public.quick_sale(uuid, uuid, bigint, text, uuid, timestamptz) from public, anon;
grant execute on function public.quick_sale(uuid, uuid, bigint, text, uuid, timestamptz) to authenticated;
