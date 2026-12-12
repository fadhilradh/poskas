import { describe, expect, it } from 'vitest';
import { hashPin, isValidPin, verifyPin } from '../src/pin';

describe('pin', () => {
  it('hanya 4-6 angka', () => {
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('123456')).toBe(true);
    for (const bad of ['123', '1234567', '12a4', ' 1234', '']) expect(isValidPin(bad)).toBe(false);
  });

  it('hash berformat pbkdf2$iter$salt$hash, salt acak, bisa diverifikasi', async () => {
    const a = await hashPin('1234', 1000);
    const b = await hashPin('1234', 1000);
    expect(a).toMatch(/^pbkdf2\$1000\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
    expect(a).not.toBe(b);
    expect(await verifyPin('1234', a)).toBe(true);
    expect(await verifyPin('1235', a)).toBe(false);
    expect(await verifyPin('1234', 'rusak')).toBe(false);
  });

  it('menolak PIN tidak valid', async () => {
    await expect(hashPin('12')).rejects.toThrow();
  });
});
