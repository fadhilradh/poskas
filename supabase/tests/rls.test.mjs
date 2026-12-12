// Menjalankan semua migrasi di Postgres WASM (PGlite) dengan stub skema auth Supabase,
// lalu menguji RLS dasar. Jalankan: pnpm test:db
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');
const db = new PGlite();

await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema public, auth, storage to anon, authenticated;
  grant select, insert on storage.objects to authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant usage, select on sequences to anon, authenticated;
`);

for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
  try { await db.exec(readFileSync(join(dir, f), 'utf8')); }
  catch (e) { console.error(`GAGAL di ${f}:`, e.message); process.exit(1); }
  console.log('ok', f);
}

const OWNER = '00000000-0000-7000-8000-000000000001';
const DEVICE = '00000000-0000-7000-8000-000000000002';
const STRANGER = '00000000-0000-7000-8000-000000000003';
await db.exec(`insert into auth.users values
  ('${OWNER}','owner@resto.test'), ('${DEVICE}','hp-a@device.local'), ('${STRANGER}','x@x.test')`);
const outlet = (await db.query(`select public.bootstrap_outlet('Resto Uji','OWNER@resto.test','Pak Owner') id`)).rows[0].id;
await db.exec(`insert into public.devices (outlet_id, user_id, name, letter) values ('${outlet}','${DEVICE}','HP A','A')`);

async function as(uid, sql, params) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try { return await db.query(sql, params); }
  finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`); }
}
const count = async (uid, t) => Number((await as(uid, `select count(*) n from public.${t}`)).rows[0].n);

let passed = 0;
const check = async (name, fn) => { await fn(); passed++; console.log('  ✓', name); };

await check('owner melihat 5 channel, perangkat juga, orang lain 0', async () => {
  assert.equal(await count(OWNER, 'channels'), 5);
  assert.equal(await count(DEVICE, 'channels'), 5);
  assert.equal(await count(STRANGER, 'channels'), 0);
});
await check('bootstrap menolak outlet ganda untuk owner yang sama', async () => {
  await assert.rejects(db.query(`select public.bootstrap_outlet('X','owner@resto.test','X')`));
});
await check('perangkat tidak bisa mengubah harga/menu', async () => {
  await assert.rejects(as(DEVICE, `insert into public.menu_categories (outlet_id, name) values ($1, 'Hack')`, [outlet]));
  const r = await as(DEVICE, `update public.channels set commission_bp = 0`);
  assert.equal(r.affectedRows, 0);
});

// Data transaksi oleh perangkat
const ids = (await db.query(`select
  (select id from public.profiles where role='owner') owner_profile,
  (select id from public.channels where code='dine_in') ch,
  (select id from public.devices limit 1) dev,
  (select id from public.money_accounts where kind='cash_drawer') drawer`)).rows[0];
await db.exec(`insert into public.profiles (id, outlet_id, name, role) values ('00000000-0000-7000-8000-0000000000c1','${outlet}','Siti','cashier')`);
const kasir = '00000000-0000-7000-8000-0000000000c1';
await db.exec(`insert into public.menu_categories (id, outlet_id, name) values ('00000000-0000-7000-8000-0000000000a1','${outlet}','Makanan');
  insert into public.menu_items (id, outlet_id, category_id, name) values ('00000000-0000-7000-8000-0000000000b1','${outlet}','00000000-0000-7000-8000-0000000000a1','Nasi Goreng');`);
const SESSION = '00000000-0000-7000-8000-0000000000d1';
const ORDER = '00000000-0000-7000-8000-0000000000e1';

await check('perangkat buka kasir, buat bon, tambah item, bayar', async () => {
  await as(DEVICE, `insert into public.cash_sessions (id, outlet_id, device_id, business_date, opened_by, opened_at, opening_cash)
    values ($1,$2,$3,'2026-12-12',$4, now(), 200000)`, [SESSION, outlet, ids.dev, kasir]);
  await as(DEVICE, `insert into public.orders (id, outlet_id, session_id, business_date, order_no, channel_id, status, opened_at, created_by, device_id)
    values ($1,$2,$3,'2026-12-12','A-001',$4,'open', now(), $5, $6)`, [ORDER, outlet, SESSION, ids.ch, kasir, ids.dev]);
  await as(DEVICE, `insert into public.order_items (outlet_id, order_id, menu_item_id, name_snapshot, unit_price_snapshot, qty)
    values ($1,$2,'00000000-0000-7000-8000-0000000000b1','Nasi Goreng', 25000, 2)`, [outlet, ORDER]);
  await as(DEVICE, `insert into public.payments (outlet_id, order_id, method, amount, cash_received, change, account_id, paid_at)
    values ($1,$2,'cash',50000,50000,0,$3, now())`, [outlet, ORDER, ids.drawer]);
  const r = await as(DEVICE, `update public.orders set status='paid', subtotal=50000, net_total=50000, paid_at=now() where id=$1`, [ORDER]);
  assert.equal(r.affectedRows, 1);
});
await check('bon lunas tidak bisa diubah lagi, juga oleh owner', async () => {
  assert.equal((await as(DEVICE, `update public.orders set net_total=1 where id=$1`, [ORDER])).affectedRows, 0);
  assert.equal((await as(OWNER, `update public.orders set net_total=1 where id=$1`, [ORDER])).affectedRows, 0);
  await assert.rejects(as(DEVICE, `insert into public.order_items (outlet_id, order_id, menu_item_id, name_snapshot, unit_price_snapshot, qty)
    values ($1,$2,'00000000-0000-7000-8000-0000000000b1','Nasi Goreng', 25000, 1)`, [outlet, ORDER]));
});
await check('pembayaran kedua untuk bon yang sama ditolak kecuali ditandai ganda', async () => {
  await assert.rejects(db.query(`insert into public.payments (outlet_id, order_id, method, amount, paid_at) values ($1,$2,'qris',50000, now())`, [outlet, ORDER]));
  await db.query(`insert into public.payments (outlet_id, order_id, method, amount, paid_at, is_duplicate) values ($1,$2,'qris',50000, now(), true)`, [outlet, ORDER]);
});
await check('audit_log mencatat perubahan; hanya owner yang bisa membaca', async () => {
  assert.ok(await count(OWNER, 'audit_log') >= 5);
  assert.equal(await count(DEVICE, 'audit_log'), 0);
});
await check('uang keluar wajib akun asal + kategori', async () => {
  await assert.rejects(db.query(`insert into public.cash_entries (outlet_id, business_date, type, amount, occurred_at, created_by)
    values ($1,'2026-12-12','out',150000, now(), $2)`, [outlet, kasir]));
});
await check('updated_at diisi server dan naik saat update', async () => {
  const before = (await db.query(`select updated_at from public.outlets`)).rows[0].updated_at;
  await new Promise((r) => setTimeout(r, 5));
  await db.exec(`update public.outlets set name = 'Resto Uji 2'`);
  const after = (await db.query(`select updated_at from public.outlets`)).rows[0].updated_at;
  assert.ok(after > before);
});
await check('grafik harian: pemasukan = penjualan + other_income, pengeluaran = cogs + opex', async () => {
  const cat = (await db.query(`select id from public.cash_categories where type='out' and pnl_group in ('cogs','opex') limit 1`)).rows[0].id;
  await db.query(`insert into public.cash_entries (outlet_id, business_date, type, category_id, amount, from_account_id, occurred_at, created_by)
    values ($1,'2026-12-12','out',$2,30000,$3, now(), $4)`, [outlet, cat, ids.drawer, kasir]);
  const rows = (await as(OWNER, `select day::text, income, expense from public.daily_income_expense('2026-12-11','2026-12-13')`)).rows;
  assert.deepEqual(rows.map((r) => [r.day, Number(r.income), Number(r.expense)]),
    [['2026-12-11', 0, 0], ['2026-12-12', 50000, 30000], ['2026-12-13', 0, 0]]);
  const other = (await as(STRANGER, `select sum(income) s from public.daily_income_expense('2026-12-11','2026-12-13')`)).rows[0].s;
  assert.equal(Number(other), 0);
});
await check('kelola pengguna: owner tambah/ubah kasir; tidak bisa jadi owner/nonaktifkan diri', async () => {
  await as(OWNER, `insert into public.profiles (outlet_id, name, role) values ($1,'Budi','cashier')`, [outlet]);
  await assert.rejects(as(OWNER, `insert into public.profiles (outlet_id, name, role) values ($1,'Palsu','owner')`, [outlet]));
  await assert.rejects(as(OWNER, `insert into public.profiles (outlet_id, name, role, user_id) values ($1,'X','cashier',$2)`, [outlet, STRANGER]));
  assert.equal((await as(OWNER, `update public.profiles set active=false where name='Budi'`)).affectedRows, 1);
  await assert.rejects(as(OWNER, `update public.profiles set role='owner' where name='Budi'`));
  await assert.rejects(as(OWNER, `update public.profiles set active=false where user_id=$1`, [OWNER]));
  await assert.rejects(as(DEVICE, `insert into public.profiles (outlet_id, name, role) values ($1,'Hack','cashier')`, [outlet]));
});
await check('anggota login sendiri: hanya uang keluar miliknya; tidak lihat bon/kasir/PIN orang lain', async () => {
  const ANGGOTA = '00000000-0000-7000-8000-0000000000c2';
  const MEMBER_USER = '00000000-0000-7000-8000-000000000004';
  await as(OWNER, `insert into public.profiles (id, outlet_id, name, role) values ($1,$2,'Rina','member')`, [ANGGOTA, outlet]);
  await assert.rejects(as(OWNER, `update public.profiles set user_id=$1 where id=$2`, [MEMBER_USER, ANGGOTA]));
  await db.query(`insert into auth.users values ($1,'rina@poskas.invalid')`, [MEMBER_USER]);
  await db.query(`update public.profiles set user_id=$1 where id=$2`, [MEMBER_USER, ANGGOTA]); // = Edge Function (service role)
  const out = (await db.query(`select id from public.cash_categories where type='out' limit 1`)).rows[0].id;
  const inc = (await db.query(`select id from public.cash_categories where type='in' limit 1`)).rows[0].id;
  const entry = (uid, type, cat, by) => as(uid, `insert into public.cash_entries
    (outlet_id, business_date, type, category_id, amount, from_account_id, to_account_id, occurred_at, created_by)
    values ($1,'2026-12-12',$2,$3,10000,$4,$5, now(), $6)`,
    [outlet, type, cat, type === 'out' ? ids.drawer : null, type === 'in' ? ids.drawer : null, by]);
  await entry(MEMBER_USER, 'out', out, ANGGOTA);
  await assert.rejects(entry(MEMBER_USER, 'in', inc, ANGGOTA));
  await assert.rejects(entry(MEMBER_USER, 'out', out, kasir));
  await assert.rejects(entry(DEVICE, 'out', out, ANGGOTA));
  await assert.rejects(entry(DEVICE, 'out', out, kasir));
  await entry(DEVICE, 'in', inc, kasir);
  assert.equal(await count(MEMBER_USER, 'cash_entries'), 1);
  assert.equal(await count(MEMBER_USER, 'orders'), 0);
  assert.equal(await count(MEMBER_USER, 'payments'), 0);
  assert.equal(await count(MEMBER_USER, 'cash_sessions'), 0);
  assert.equal(await count(MEMBER_USER, 'profiles'), 1);
  assert.equal(await count(MEMBER_USER, 'cash_categories') > 0, true);
  assert.equal(await count(MEMBER_USER, 'money_accounts'), 3);
  assert.ok(await count(DEVICE, 'profiles') >= 3);
  await assert.rejects(as(MEMBER_USER, `insert into public.cash_sessions (outlet_id, device_id, business_date, opened_by, opened_at, opening_cash)
    values ($1,$2,'2026-12-13',$3, now(), 0)`, [outlet, ids.dev, ANGGOTA]));
  await assert.rejects(as(MEMBER_USER, `insert into public.payments (outlet_id, order_id, method, amount, paid_at, is_duplicate) values ($1,$2,'qris',1, now(), true)`, [outlet, ORDER]));
  await as(MEMBER_USER, `insert into storage.objects (bucket_id, name) values ('nota', $1)`, [`${outlet}/rina.jpg`]);
  await assert.rejects(as(DEVICE, `insert into public.cash_sessions (outlet_id, device_id, business_date, opened_by, opened_at, opening_cash)
    values ($1,$2,'2026-12-13',$3, now(), 0)`, [outlet, ids.dev, ANGGOTA]));
  await assert.rejects(as(DEVICE, `insert into public.orders (outlet_id, session_id, business_date, order_no, channel_id, status, opened_at, created_by, device_id)
    values ($1,$2,'2026-12-12','A-099',$3,'open', now(), $4, $5)`, [outlet, SESSION, ids.ch, ANGGOTA, ids.dev]));
  await assert.rejects(as(OWNER, `update public.profiles set role='owner' where id=$1`, [ANGGOTA]));
  await assert.rejects(as(OWNER, `insert into public.profiles (outlet_id, name, role) values ($1,'Palsu','admin')`, [outlet]));
  assert.equal((await as(OWNER, `update public.profiles set role='cashier' where name='Budi'`)).affectedRows, 1);
  assert.equal((await as(OWNER, `update public.profiles set role='member' where name='Budi'`)).affectedRows, 1);
  await assert.rejects(as(OWNER, `update public.profiles set role='cashier' where id=$1`, [ANGGOTA])); // sudah punya login
  await assert.rejects(as(OWNER, `update public.profiles set username='x' where name='Budi'`));
});
await check('nota: HP unggah ke folder outletnya; orang lain tidak bisa lihat/unggah', async () => {
  await as(DEVICE, `insert into storage.objects (bucket_id, name) values ('nota', $1)`, [`${outlet}/n1.jpg`]);
  await assert.rejects(as(DEVICE, `insert into storage.objects (bucket_id, name) values ('nota', 'lain/n2.jpg')`));
  assert.equal(Number((await as(OWNER, `select count(*) n from storage.objects`)).rows[0].n), 2); // + nota anggota
  assert.equal(Number((await as(STRANGER, `select count(*) n from storage.objects`)).rows[0].n), 0);
  await assert.rejects(as(STRANGER, `insert into storage.objects (bucket_id, name) values ('nota', $1)`, [`${outlet}/x.jpg`]));
});
await check('kasir tanpa menu: quick_sale = bon lunas + bayar, nomor urut, aman diulang', async () => {
  const SALE = '00000000-0000-7000-8000-0000000000e2';
  const sale = (uid, id, method = 'qris', who = kasir) =>
    as(uid, `select public.quick_sale($1,$2,35000,$3,$4, now()) no`, [id, SESSION, method, who]);
  assert.equal((await sale(DEVICE, SALE)).rows[0].no, 'A-002');
  assert.equal((await sale(DEVICE, SALE)).rows[0].no, 'A-002'); // kirim ulang tidak dobel
  const o = (await db.query(`select status, net_total, (select count(*) from public.payments p where p.order_id=o.id) n,
    (select m.kind from public.payments p join public.money_accounts m on m.id=p.account_id where p.order_id=o.id) kind
    from public.orders o where id=$1`, [SALE])).rows[0];
  assert.deepEqual([o.status, Number(o.net_total), Number(o.n), o.kind], ['paid', 35000, 1, 'bank']);
  await assert.rejects(sale(DEVICE, '00000000-0000-7000-8000-0000000000e3', 'cash', ids.owner_profile)); // bukan kasir
  await assert.rejects(sale('00000000-0000-7000-8000-000000000004', '00000000-0000-7000-8000-0000000000e4')); // anggota
  await assert.rejects(as(DEVICE, `select * from public.device_codes`));
});
await check('admin hapus pemasukan: cancel_paid_order hanya owner, tercatat, tidak bisa dua kali', async () => {
  const SALE = '00000000-0000-7000-8000-0000000000e2';
  const cancel = (uid) => as(uid, `select public.cancel_paid_order($1, 'salah ketik')`, [SALE]);
  await assert.rejects(cancel(DEVICE)); // HP kasir
  await assert.rejects(cancel('00000000-0000-7000-8000-000000000004')); // anggota
  const direct = await as(OWNER, `update public.orders set status='cancelled' where id=$1`, [SALE]);
  assert.equal(direct.affectedRows ?? 0, 0); // bon lunas tidak bisa diubah langsung
  await cancel(OWNER);
  const o = (await db.query(`select status, cancel_reason, cancelled_by = approved_by same from public.orders where id=$1`, [SALE])).rows[0];
  assert.deepEqual([o.status, o.cancel_reason, o.same], ['cancelled', 'salah ketik', true]);
  await assert.rejects(cancel(OWNER)); // sudah dibatalkan
  const audit = await db.query(`select count(*) n from public.audit_log where entity='orders' and entity_id=$1 and action='update'`, [SALE]);
  assert.ok(Number(audit.rows[0].n) >= 1);
});
console.log(`\n${passed} cek RLS/skema lulus`);
