/**
 * Skema SQLite di HP: salinan tabel Postgres (supabase/migrations) yang dibutuhkan kasir,
 * ditambah outbox dan meta. Kolom memakai nama yang sama dengan server agar sync tinggal salin.
 * Uang = integer rupiah. Waktu = teks ISO 8601 (UTC). id = UUID v7 dari @poskas/core.
 */
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const base = {
  id: text('id').primaryKey(),
  outlet_id: text('outlet_id').notNull(),
  created_at: text('created_at'),
  updated_at: text('updated_at'),
  deleted_at: text('deleted_at'),
};

// ---------------------------------------------------------------- master data (ditarik dari server)

export const profiles = sqliteTable('profiles', {
  ...base,
  name: text('name').notNull(),
  photo_url: text('photo_url'),
  role: text('role', { enum: ['owner', 'cashier'] }).notNull(),
  pin_hash: text('pin_hash'),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
});

export const channels = sqliteTable('channels', {
  ...base,
  code: text('code', { enum: ['dine_in', 'take_away', 'gofood', 'grabfood', 'shopeefood'] }).notNull(),
  name: text('name').notNull(),
  logo: text('logo'),
  commission_bp: integer('commission_bp').notNull().default(0),
  settles_to: text('settles_to'),
  sort: integer('sort').notNull().default(0),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
});

export const menuCategories = sqliteTable('menu_categories', {
  ...base,
  name: text('name').notNull(),
  sort: integer('sort').notNull().default(0),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
});

export const menuItems = sqliteTable('menu_items', {
  ...base,
  category_id: text('category_id').notNull(),
  name: text('name').notNull(),
  photo_url: text('photo_url'),
  sort: integer('sort').notNull().default(0),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
});

export const menuPrices = sqliteTable(
  'menu_prices',
  {
    ...base,
    menu_item_id: text('menu_item_id').notNull(),
    channel_id: text('channel_id').notNull(),
    price: integer('price').notNull(),
  },
  (t) => [index('menu_prices_item_idx').on(t.menu_item_id)],
);

export const tables = sqliteTable('tables', {
  ...base,
  label: text('label').notNull(),
  sort: integer('sort').notNull().default(0),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
});

export const moneyAccounts = sqliteTable('money_accounts', {
  ...base,
  name: text('name').notNull(),
  kind: text('kind', { enum: ['cash_drawer', 'bank', 'platform'] }).notNull(),
});

export const cashCategories = sqliteTable('cash_categories', {
  ...base,
  type: text('type', { enum: ['in', 'out'] }).notNull(),
  name: text('name').notNull(),
  icon: text('icon'),
  sort: integer('sort').notNull().default(0),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  // pnl_group sengaja tidak disimpan di HP: konsep laba rugi hanya untuk owner.
});

// ---------------------------------------------------------------- transaksi (dibuat di HP)

export const cashSessions = sqliteTable('cash_sessions', {
  ...base,
  device_id: text('device_id').notNull(),
  business_date: text('business_date').notNull(),
  opened_by: text('opened_by').notNull(),
  opened_at: text('opened_at').notNull(),
  opening_cash: integer('opening_cash').notNull(),
  closed_by: text('closed_by'),
  closed_at: text('closed_at'),
  counted_cash: integer('counted_cash'),
  expected_cash: integer('expected_cash'),
  difference: integer('difference'),
  note: text('note'),
  approved_by: text('approved_by'),
});

export const orders = sqliteTable(
  'orders',
  {
    ...base,
    session_id: text('session_id').notNull(),
    business_date: text('business_date').notNull(),
    order_no: text('order_no').notNull(),
    channel_id: text('channel_id').notNull(),
    table_id: text('table_id'),
    customer_label: text('customer_label'),
    ojol_ref: text('ojol_ref'),
    status: text('status', { enum: ['open', 'paid', 'cancelled'] }).notNull().default('open'),
    subtotal: integer('subtotal').notNull().default(0),
    commission: integer('commission').notNull().default(0),
    net_total: integer('net_total').notNull().default(0),
    opened_at: text('opened_at').notNull(),
    paid_at: text('paid_at'),
    cancelled_at: text('cancelled_at'),
    cancelled_by: text('cancelled_by'),
    cancel_reason: text('cancel_reason'),
    approved_by: text('approved_by'),
    created_by: text('created_by').notNull(),
    device_id: text('device_id').notNull(),
  },
  (t) => [index('orders_status_idx').on(t.status), index('orders_date_idx').on(t.business_date)],
);

export const orderItems = sqliteTable(
  'order_items',
  {
    ...base,
    order_id: text('order_id').notNull(),
    menu_item_id: text('menu_item_id').notNull(),
    name_snapshot: text('name_snapshot').notNull(),
    unit_price_snapshot: integer('unit_price_snapshot').notNull(),
    qty: integer('qty').notNull(),
    note: text('note'),
    cancelled_at: text('cancelled_at'),
    cancelled_by: text('cancelled_by'),
    cancel_reason: text('cancel_reason'),
    created_by: text('created_by'),
  },
  (t) => [index('order_items_order_idx').on(t.order_id)],
);

export const payments = sqliteTable('payments', {
  ...base,
  order_id: text('order_id').notNull(),
  method: text('method', { enum: ['cash', 'qris', 'platform'] }).notNull(),
  amount: integer('amount').notNull(),
  cash_received: integer('cash_received'),
  change: integer('change'),
  account_id: text('account_id'),
  is_duplicate: integer('is_duplicate', { mode: 'boolean' }).notNull().default(false),
  paid_by: text('paid_by'),
  paid_at: text('paid_at').notNull(),
});

export const cashEntries = sqliteTable('cash_entries', {
  ...base,
  session_id: text('session_id'),
  business_date: text('business_date').notNull(),
  type: text('type', { enum: ['in', 'out', 'transfer'] }).notNull(),
  category_id: text('category_id'),
  amount: integer('amount').notNull(),
  from_account_id: text('from_account_id'),
  to_account_id: text('to_account_id'),
  photo_path: text('photo_path'),
  note: text('note'),
  occurred_at: text('occurred_at').notNull(),
  created_by: text('created_by').notNull(),
});

// ---------------------------------------------------------------- lokal saja

/** Antrean perubahan yang belum terkirim ke server (dikirim berurutan oleh worker sync, M2). */
export const outbox = sqliteTable('outbox', {
  seq: integer('seq').primaryKey({ autoIncrement: true }),
  table_name: text('table_name').notNull(),
  row_id: text('row_id').notNull(),
  op: text('op', { enum: ['upsert'] }).notNull().default('upsert'),
  payload: text('payload', { mode: 'json' }).notNull(),
  created_at: text('created_at').notNull(),
  attempts: integer('attempts').notNull().default(0),
  last_error: text('last_error'),
  rejected: integer('rejected', { mode: 'boolean' }).notNull().default(false),
});

/** Nilai kunci-isi: device_id, outlet_id, huruf HP, waktu sync_pull terakhir, mode latihan. */
export const meta = sqliteTable('meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
