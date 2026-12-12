import { describe, expect, it } from 'vitest';

import { errorDetail, isNetworkError } from '../src/errors';

describe('errorDetail', () => {
  it('Error biasa: pesannya', () => {
    expect(errorDetail(new Error('crypto.getRandomValues tidak tersedia'))).toBe('crypto.getRandomValues tidak tersedia');
  });
  it('error PostgREST: pesan, detail, hint, kode', () => {
    expect(
      errorDetail({ message: 'new row violates row-level security policy', details: null, hint: 'cek role', code: '42501' })
    ).toBe('new row violates row-level security policy · cek role [42501]');
  });
  it('string dan nilai lain', () => {
    expect(errorDetail('putus')).toBe('putus');
    expect(errorDetail(42)).toBe('42');
  });
  it('kenali error jaringan', () => {
    expect(isNetworkError(new TypeError('Network request failed'))).toBe(true);
    expect(isNetworkError({ message: 'TypeError: Failed to fetch' })).toBe(true);
    expect(isNetworkError(new TypeError('undefined is not a function'))).toBe(false);
  });
});
