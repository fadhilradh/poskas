import { describe, expect, it } from 'vitest';
import { formatOrderNo, profitAndLoss, uuidv7 } from '../src';

describe('profitAndLoss', () => {
  it('basis kas, non_pnl diabaikan', () => {
    expect(
      profitAndLoss({
        netSales: 30000000,
        byGroup: { other_income: 500000, cogs: 12000000, opex: 8000000, non_pnl: 9999999 },
      }),
    ).toEqual({ revenue: 30500000, cogs: 12000000, grossProfit: 18500000, opex: 8000000, netProfit: 10500000 });
  });
});

describe('uuidv7', () => {
  it('format v7 dan varian RFC', () => {
    const id = uuidv7();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
  it('urut menurut waktu', () => {
    const a = uuidv7(1_700_000_000_000);
    const b = uuidv7(1_700_000_000_001);
    expect(a < b).toBe(true);
  });
  it('unik', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => uuidv7()));
    expect(ids.size).toBe(1000);
  });
});

describe('formatOrderNo', () => {
  it('huruf HP + 3 digit', () => {
    expect(formatOrderNo('A', 23)).toBe('A-023');
    expect(formatOrderNo('B', 1234)).toBe('B-1234');
  });
  it('menolak input salah', () => {
    expect(() => formatOrderNo('a', 1)).toThrow();
    expect(() => formatOrderNo('A', 0)).toThrow();
  });
});
