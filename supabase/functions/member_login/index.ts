// Buat atau ubah login (username + password) untuk pengguna tipe anggota.
// Dipanggil dashboard oleh owner. Butuh service role untuk Admin API Auth;
// kunci itu hanya ada di lingkungan Edge Function, tidak pernah di app/dashboard.
import { createClient } from 'npm:@supabase/supabase-js@2';

// Sama dengan packages/core/src/username.ts (Edge Function dibundel terpisah).
const USERNAME_RE = /^[a-z0-9](?:[a-z0-9._-]{1,30}[a-z0-9])$/;
const EMAIL_DOMAIN = 'poskas.invalid';
const MIN_PASSWORD = 8;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'Metode tidak didukung.' });

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const auth = req.headers.get('Authorization') ?? '';

  let input: { profile_id?: string; username?: string; password?: string };
  try {
    input = await req.json();
  } catch {
    return reply(400, { error: 'Data tidak terbaca.' });
  }
  const username = (input.username ?? '').trim().toLowerCase();
  const password = input.password ?? '';
  if (!input.profile_id) return reply(400, { error: 'Pengguna tidak dikenal.' });
  if (!USERNAME_RE.test(username)) {
    return reply(400, { error: 'Username 3-32 huruf kecil/angka, boleh titik, minus, garis bawah.' });
  }
  if (password && password.length < MIN_PASSWORD) {
    return reply(400, { error: `Password minimal ${MIN_PASSWORD} karakter.` });
  }

  // Pemanggil: harus owner, dan profil harus anggota di outletnya (RLS menyaring outlet).
  const asCaller = createClient(url, anon, { global: { headers: { Authorization: auth } } });
  const { data: isOwner } = await asCaller.rpc('is_owner');
  if (isOwner !== true) return reply(403, { error: 'Hanya admin yang bisa mengatur login.' });
  const { data: profile } = await asCaller
    .from('profiles')
    .select('id, role, user_id')
    .eq('id', input.profile_id)
    .is('deleted_at', null)
    .maybeSingle();
  if (!profile) return reply(404, { error: 'Pengguna tidak ditemukan.' });
  if (profile.role !== 'member') return reply(400, { error: 'Login hanya untuk tipe anggota.' });

  const admin = createClient(url, service, { auth: { persistSession: false } });
  const email = `${username}@${EMAIL_DOMAIN}`;

  if (!profile.user_id) {
    if (!password) return reply(400, { error: `Password minimal ${MIN_PASSWORD} karakter.` });
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) return reply(409, { error: taken(error?.message) });
    const { error: linkError } = await admin.from('profiles').update({ user_id: data.user.id, username }).eq('id', profile.id);
    if (linkError) {
      await admin.auth.admin.deleteUser(data.user.id);
      return reply(500, { error: 'Gagal menyimpan. Coba lagi.' });
    }
  } else {
    const changes: { email: string; password?: string; email_confirm: boolean } = { email, email_confirm: true };
    if (password) changes.password = password;
    const { error } = await admin.auth.admin.updateUserById(profile.user_id, changes);
    if (error) return reply(409, { error: taken(error.message) });
    const { error: nameError } = await admin.from('profiles').update({ username }).eq('id', profile.id);
    if (nameError) return reply(500, { error: 'Gagal menyimpan. Coba lagi.' });
  }
  return reply(200, { ok: true, username });
});

function taken(message?: string) {
  return message && /already|registered|exists/i.test(message)
    ? 'Username sudah dipakai.'
    : 'Gagal menyimpan. Coba lagi.';
}
