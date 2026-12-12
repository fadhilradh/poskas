import { describe, expect, it } from 'vitest';
import {
  cashChange,
  commission,
  countDenominations,
  drawerDifference,
  expectedDrawerCash,
  formatRupiah,
  orderSubtotal,
  orderTotals,
} from '../src';

describe('orderSubtotal', () => {
  it('menjumlahkan qty × harga dan melewati item batal', () => {
    expect(
      orderSubtotal([
        { qty: 2, unitPrice: 25000 },
        { qty: 1, unitPrice: 8000 },
        { qty: 3, unitPrice: 15000, cancelled: true },
      ]),
    ).toBe(58000);
  });
  it('bon kosong = 0', () => expect(orderSubtotal([])).toBe(0));
  it('menolak harga pecahan', () => {
    expect(() => orderSubtotal([{ qty: 1, unitPrice: 1000.5 }])).toThrow();
  });
});

describe('commission', () => {
  it('20% dari 87.000 = 17.400', () => expect(commission(87000, 2000)).toBe(17400));
  it('dibulatkan ke rupiah terdekat', () => {
    expect(commission(12345, 2000)).toBe(2469); // 2469.0
    expect(commission(10003, 2500)).toBe(2501); // 2500.75 -> 2501
    expect(commission(10002, 2500)).toBe(2501); // 2500.5 -> 2501 (setengah ke atas)
    expect(commission(10001, 2500)).toBe(2500); // 2500.25 -> 2500
  });
  it('bp 0 = tanpa komisi', () => expect(commission(50000, 0)).toBe(0));
  it('menolak bp di luar 0..10000', () => expect(() => commission(1000, 10001)).toThrow());
});

describe('orderTotals', () => {
  it('ojol: net = subtotal − komisi', () => {
    expect(orderTotals([{ qty: 3, unitPrice: 29000 }], 2000)).toEqual({
      subtotal: 87000,
      commission: 17400,
      netTotal: 69600,
    });
  });
  it('makan di sini: tanpa komisi', () => {
    expect(orderTotals([{ qty: 1, unitPrice: 25000 }]).netTotal).toBe(25000);
  });
});

describe('kas laci', () => {
  it('kembalian', () => {
    expect(cashChange(87000, 100000)).toBe(13000);
    expect(cashChange(87000, 82000)).toBe(-5000);
  });
  it('uang laci seharusnya', () => {
    expect(
      expectedDrawerCash({
        openingCash: 200000,
        cashSales: 1500000,
        cashIn: 50000,
        cashOut: 300000,
        depositsOut: 1000000,
      }),
    ).toBe(450000);
  });
  it('selisih: lebih positif, kurang negatif', () => {
    expect(drawerDifference(460000, 450000)).toBe(10000);
    expect(drawerDifference(440000, 450000)).toBe(-10000);
  });
  it('hitung pecahan', () => {
    expect(countDenominations({ 100000: 3, 50000: 1, 2000: 4, 500: 2 })).toBe(359000);
    expect(() => countDenominations({ 75000: 1 })).toThrow();
  });
});

describe('formatRupiah', () => {
  it.each([
    [0, 'Rp 0'],
    [500, 'Rp 500'],
    [25000, 'Rp 25.000'],
    [1250000, 'Rp 1.250.000'],
    [-10000, '-Rp 10.000'],
  ])('%i -> %s', (v, s) => expect(formatRupiah(v)).toBe(s));
});
