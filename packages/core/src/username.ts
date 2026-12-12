/**
 * Login pakai username, bukan email. Supabase Auth butuh email, jadi username
 * dipetakan ke alamat internal di domain `.invalid` (RFC 2606: tidak pernah
 * menerima email). Reset kata sandi dilakukan owner/admin, bukan lewat email.
 */
export const USERNAME_EMAIL_DOMAIN = 'poskas.invalid';

const USERNAME_RE = /^[a-z0-9](?:[a-z0-9._-]{1,30}[a-z0-9])$/;

/** Rapikan ketikan user: buang spasi di tepi, huruf kecil semua. */
export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase();
}

/** 3-32 karakter: huruf kecil, angka, titik, minus, garis bawah; awal & akhir huruf/angka. */
export function isValidUsername(username: string): boolean {
  return USERNAME_RE.test(username);
}

export function usernameToEmail(input: string): string {
  const u = normalizeUsername(input);
  if (!isValidUsername(u)) throw new Error('Username tidak valid');
  return `${u}@${USERNAME_EMAIL_DOMAIN}`;
}

/** Kebalikan usernameToEmail; null bila email bukan akun username. */
export function emailToUsername(email: string | null | undefined): string | null {
  const suffix = `@${USERNAME_EMAIL_DOMAIN}`;
  if (!email || !email.endsWith(suffix)) return null;
  return email.slice(0, -suffix.length);
}
