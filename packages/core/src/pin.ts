/**
 * PIN kasir/owner: PBKDF2-SHA256, disimpan sebagai `pbkdf2$<iterasi>$<salt b64>$<hash b64>`
 * (kolom profiles.pin_hash). Jumlah iterasi ikut tersimpan, jadi bisa dinaikkan nanti
 * tanpa merusak PIN lama. Memakai WebCrypto (browser, Node); HP memverifikasi format yang sama.
 */
export const PIN_ITERATIONS = 100_000;

export function isValidPin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

export async function hashPin(pin: string, iterations = PIN_ITERATIONS): Promise<string> {
  if (!isValidPin(pin)) throw new Error('PIN harus 4-6 angka');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(pin, salt, iterations);
  return `pbkdf2$${iterations}$${toB64(salt)}$${toB64(hash)}`;
}

export async function verifyPin(pin: string, stored: string): Promise<boolean> {
  const [kind, iter, saltB64, hashB64] = stored.split('$');
  const iterations = Number(iter);
  if (kind !== 'pbkdf2' || !Number.isInteger(iterations) || !saltB64 || !hashB64) return false;
  const actual = await derive(pin, fromB64(saltB64), iterations);
  const expected = fromB64(hashB64);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual[i]! ^ expected[i]!;
  return diff === 0;
}

async function derive(pin: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

function toB64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function fromB64(b64: string): Uint8Array {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}
