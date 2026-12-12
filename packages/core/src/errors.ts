/** Teks detail dari error apa pun (Error, error Supabase/PostgREST, string) untuk ditampilkan ke pengguna. */
export function errorDetail(e: unknown): string {
  if (typeof e === 'string') return e;
  if (e && typeof e === 'object') {
    const o = e as { message?: unknown; code?: unknown; details?: unknown; hint?: unknown; name?: unknown };
    const parts: string[] = [];
    if (typeof o.message === 'string' && o.message) parts.push(o.message);
    if (typeof o.details === 'string' && o.details) parts.push(o.details);
    if (typeof o.hint === 'string' && o.hint) parts.push(o.hint);
    let text = parts.join(' · ');
    if (typeof o.code === 'string' && o.code) text = `${text} [${o.code}]`;
    if (!text && typeof o.name === 'string') text = o.name;
    if (text) return text;
  }
  return String(e);
}

/** Error karena fetch tidak sampai ke server (offline / jaringan putus). */
export function isNetworkError(e: unknown): boolean {
  const m = errorDetail(e);
  return /Network request failed|Failed to fetch|NetworkError|Load failed/i.test(m);
}
