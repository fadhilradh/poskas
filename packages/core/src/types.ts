/** Kode tetap; nama tampilan diatur owner di tabel channels. */
export const CHANNEL_CODES = ['dine_in', 'take_away', 'gofood', 'grabfood', 'shopeefood'] as const;
export type ChannelCode = (typeof CHANNEL_CODES)[number];

export const ORDER_STATUSES = ['open', 'paid', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ['cash', 'qris', 'platform'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const ROLES = ['owner', 'cashier'] as const;
export type Role = (typeof ROLES)[number];

export const ACCOUNT_KINDS = ['cash_drawer', 'bank', 'platform'] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

export const CASH_ENTRY_TYPES = ['in', 'out', 'transfer'] as const;
export type CashEntryType = (typeof CASH_ENTRY_TYPES)[number];

export const PNL_GROUPS = ['cogs', 'opex', 'other_income', 'non_pnl'] as const;
export type PnlGroup = (typeof PNL_GROUPS)[number];

/** Uang selalu rupiah bulat (integer), tidak pernah float. */
export type Rupiah = number;
/** Basis poin: 2000 = 20%. */
export type BasisPoints = number;
