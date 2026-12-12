/** Tanggal bisnis YYYY-MM-DD di WIB (UTC+7, tanpa DST). Tidak bergantung pada Intl timeZone di Hermes. */
export function todayWib(now: number = Date.now()): string {
  return new Date(now + 7 * 3600_000).toISOString().slice(0, 10);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** "12 Des, 14.05" dari timestamp ISO, ditampilkan dalam WIB. */
export function fmtWib(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 7 * 3600_000);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${hh}.${mm}`;
}

/** "14.05" (jam WIB) dari timestamp ISO. */
export function timeWib(iso: string): string {
  return fmtWib(iso).split(', ')[1] ?? '';
}
