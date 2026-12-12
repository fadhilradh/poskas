import { describe, expect, it } from 'vitest';
import { emailToUsername, isValidUsername, normalizeUsername, usernameToEmail } from '../src/username';

describe('username', () => {
  it('menormalkan spasi dan huruf besar', () => {
    expect(normalizeUsername('  Admin-GHC ')).toBe('admin-ghc');
    expect(usernameToEmail(' Admin-GHC')).toBe('admin-ghc@poskas.invalid');
  });

  it('menolak username tidak valid', () => {
    for (const bad of ['ab', 'a b c', '-abc', 'abc-', 'ab@c', 'a'.repeat(33), '']) {
      expect(isValidUsername(bad)).toBe(false);
    }
    for (const ok of ['abc', 'admin-ghc', 'kasir.1', 'a_b', 'a'.repeat(32)]) {
      expect(isValidUsername(ok)).toBe(true);
    }
    expect(() => usernameToEmail('a b')).toThrow();
  });

  it('bolak-balik email <-> username', () => {
    expect(emailToUsername('admin-ghc@poskas.invalid')).toBe('admin-ghc');
    expect(emailToUsername('orang@gmail.com')).toBeNull();
    expect(emailToUsername(null)).toBeNull();
  });
});
