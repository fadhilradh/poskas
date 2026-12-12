-- Admin menghapus pemasukan/pengeluaran dari dashboard (user 2026-12-12).
-- cash_entries: owner cukup isi deleted_at lewat policy cash_entries_update (sudah ada).
-- Bon lunas tidak pernah diubah langsung (RLS orders_update hanya untuk bon terbuka);
-- pembatalan tercatat lewat RPC ini: status cancelled + siapa, kapan, alasan. Tercatat juga di audit_log.

create or replace function public.cancel_paid_order(p_order uuid, p_reason text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  select p.id into v_owner
    from public.profiles p
   where p.user_id = auth.uid() and p.role = 'owner' and p.active and p.deleted_at is null;
  if v_owner is null then
    raise exception 'Hanya admin yang bisa menghapus pemasukan' using errcode = '42501';
  end if;

  update public.orders o
     set status = 'cancelled',
         cancelled_at = now(),
         cancelled_by = v_owner,
         approved_by = v_owner,
         cancel_reason = coalesce(v_reason, 'Dihapus admin'),
         updated_at = now()
   where o.id = p_order
     and o.outlet_id = public.auth_outlet_id()
     and o.status = 'paid'
     and o.deleted_at is null;
  if not found then
    raise exception 'Bon tidak ditemukan atau sudah dibatalkan' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.cancel_paid_order(uuid, text) from public, anon;
grant execute on function public.cancel_paid_order(uuid, text) to authenticated;
