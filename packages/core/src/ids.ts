type RandomFill = (bytes: Uint8Array) => Uint8Array;

const defaultRandom: RandomFill = (bytes) => {
  const c = (globalThis as { crypto?: { getRandomValues?: RandomFill } }).crypto;
  if (!c?.getRandomValues) throw new Error('crypto.getRandomValues tidak tersedia');
  return c.getRandomValues(bytes);
};

/**
 * UUID v7 (RFC 9562): 48 bit waktu ms + acak. Dibuat di HP, jadi transaksi offline
 * tidak bentrok dan urut menurut waktu.
 */
export function uuidv7(now: number = Date.now(), random: RandomFill = defaultRandom): string {
  const b = random(new Uint8Array(16));
  let ts = now;
  for (let i = 5; i >= 0; i--) {
    b[i] = ts % 256;
    ts = Math.floor(ts / 256);
  }
  b[6] = (b[6]! & 0x0f) | 0x70; // versi 7
  b[8] = (b[8]! & 0x3f) | 0x80; // varian RFC
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Nomor bon: huruf HP + nomor urut harian, mis. A-023. */
export function formatOrderNo(deviceLetter: string, seq: number): string {
  if (!/^[A-Z]$/.test(deviceLetter)) throw new Error(`Huruf HP harus A-Z: ${deviceLetter}`);
  if (!Number.isInteger(seq) || seq < 1) throw new Error(`Nomor urut tidak valid: ${seq}`);
  return `${deviceLetter}-${seq.toString().padStart(3, '0')}`;
}
