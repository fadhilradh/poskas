-- Grafik pemasukan/pengeluaran harian + pengaman kelola pengguna (dashboard).

-- Pemasukan = penjualan bersih bon lunas + uang masuk kelompok other_income.
-- Pengeluaran = uang keluar kelompok cogs + opex. Sama dengan profitAndLoss() di packages/core.
-- non_pnl (setor bank, modal, ambil pribadi) dan transfer tidak dihitung.
-- security invoker: RLS tetap berlaku; hanya data outlet pemanggil.
create or replace function public.daily_income_expense(p_from date, p_to date)
returns table (day date, income bigint, expense bigint)
language sql stable security invoker set search_path = '' as $$
  with days as (
    select d::date as day
      from generate_series(p_from, least(p_to, p_from + 366), interval '1 day') d
  ),
  sales as (
    select o.business_date as day, sum(o.net_total) as amt
      from public.orders o
     where o.outlet_id = public.auth_outlet_id() and o.status = 'paid' and o.deleted_at is null
       and o.business_date between p_from and p_to
     group by 1
  ),
  entries as (
    select e.business_date as day,
           sum(e.amount) filter (where e.type = 'in' and c.pnl_group = 'other_income') as inc,
           sum(e.amount) filter (where e.type = 'out' and c.pnl_group in ('cogs', 'opex')) as exp
      from public.cash_entries e
      join public.cash_categories c on c.id = e.category_id
     where e.outlet_id = public.auth_outlet_id() and e.deleted_at is null
       and e.business_date between p_from and p_to
     group by 1
  )
  select days.day,
         (coalesce(s.amt, 0) + coalesce(en.inc, 0))::bigint as income,
         coalesce(en.exp, 0)::bigint as expense
    from days
    left join sales s on s.day = days.day
    left join entries en on en.day = days.day
   order by days.day
$$;

revoke execute on function public.daily_income_expense(date, date) from public, anon;
grant execute on function public.daily_income_expense(date, date) to authenticated;

-- Pengaman profiles untuk permintaan dari app/dashboard (ada auth.uid()).
-- Bootstrap & admin server (tanpa auth.uid()) tidak dibatasi.
create or replace function public.profiles_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.role <> 'cashier' or new.user_id is not null then
      raise exception 'Hanya bisa menambah kasir' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.role is distinct from old.role
     or new.user_id is distinct from old.user_id
     or new.outlet_id is distinct from old.outlet_id then
    raise exception 'Peran atau akun tidak bisa diubah' using errcode = '42501';
  end if;
  if old.user_id = auth.uid() and (not new.active or new.deleted_at is not null) then
    raise exception 'Tidak bisa menonaktifkan akun sendiri' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.profiles_guard();
