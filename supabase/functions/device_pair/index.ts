// Pendaftaran HP kasir.
// - action "create" (owner, dari dashboard): buat HP baru (atau pilih HP lama untuk disambung ulang)
//   lalu buat kode sekali pakai, berlaku 10 menit. Dashboard menampilkannya sebagai QR + teks.
// - action "claim" (HP kasir, belum login): tukar kode dengan akun perangkat (email + password acak).
// Di-deploy dengan --no-verify-jwt karena "claim" dipanggil sebelum HP punya akun;
// "create" tetap mengecek owner lewat RPC is_owner dengan token pemanggil.
import { createClient } from 'npm:@supabase/supabase-js@2';

const EMAIL_DOMAIN = 'poskas.invalid';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa I, O, 0, 1
const CODE_LENGTH = 8;
const CODE_TTL_MS = 10 * 60 * 1000;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

async function sha256(text: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

function randomPassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/[^A-Za-z0-9]/g, '');
}

function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'Metode tidak didukung.' });

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin = createClient(url, service, { auth: { persistSession: false } });

  let input: { action?: string; name?: string; device_id?: string; code?: string };
  try {
    input = await req.json();
  } catch {
    return reply(400, { error: 'Data tidak terbaca.' });
  }

  if (input.action === 'create') {
    const auth = req.headers.get('Authorization') ?? '';
    const asCaller = createClient(url, anon, { global: { headers: { Authorization: auth } } });
    const { data: isOwner } = await asCaller.rpc('is_owner');
    if (isOwner !== true) return reply(403, { error: 'Hanya admin yang bisa menambah HP.' });
    const { data: outletId } = await asCaller.rpc('auth_outlet_id');
    if (!outletId) return reply(403, { error: 'Outlet tidak ditemukan.' });

    let deviceId = input.device_id;
    if (deviceId) {
      const { data: dev } = await asCaller
        .from('devices')
        .select('id, revoked_at')
        .eq('id', deviceId)
        .is('deleted_at', null)
        .maybeSingle();
      if (!dev) return reply(404, { error: 'HP tidak ditemukan.' });
      if (dev.revoked_at) return reply(400, { error: 'HP ini sudah dicabut.' });
    } else {
      const name = (input.name ?? '').trim();
      if (!name || name.length > 40) return reply(400, { error: 'Nama HP 1-40 huruf.' });
      const { data: used } = await asCaller.from('devices').select('letter').is('deleted_at', null);
      const taken = new Set((used ?? []).map((d) => d.letter));
      const letter = [...LETTERS].find((l) => !taken.has(l));
      if (!letter) return reply(400, { error: 'Sudah 26 HP. Hapus HP lama dulu.' });
      const { data: dev, error } = await asCaller
        .from('devices')
        .insert({ outlet_id: outletId, name, letter })
        .select('id')
        .single();
      if (error || !dev) return reply(400, { error: 'Gagal menambah HP.' });
      deviceId = dev.id;
    }

    const code = randomCode();
    const expiresAt = new Date(Date.now() + CODE_TTL_MS).toISOString();
    const { error } = await admin
      .from('device_codes')
      .insert({ code_hash: await sha256(code), outlet_id: outletId, device_id: deviceId, expires_at: expiresAt });
    if (error) return reply(500, { error: 'Gagal membuat kode.' });
    return reply(200, { device_id: deviceId, code, expires_at: expiresAt });
  }

  if (input.action === 'claim') {
    const code = normalizeCode(input.code ?? '');
    if (code.length !== CODE_LENGTH) return reply(400, { error: 'Kode harus 8 huruf/angka.' });
    // Tandai terpakai lebih dulu (atomik), baru buat akun: kode tidak bisa dipakai dua kali.
    const { data: row } = await admin
      .from('device_codes')
      .update({ used_at: new Date().toISOString() })
      .eq('code_hash', await sha256(code))
      .is('used_at', null)
      .gt('expires_at', new Date().toISOString())
      .select('device_id')
      .maybeSingle();
    if (!row) return reply(400, { error: 'Kode salah atau sudah kedaluwarsa. Minta kode baru ke admin.' });

    const { data: dev } = await admin
      .from('devices')
      .select('id, user_id, revoked_at, deleted_at')
      .eq('id', row.device_id)
      .single();
    if (!dev || dev.revoked_at || dev.deleted_at) return reply(400, { error: 'HP ini sudah dicabut.' });

    const email = `device-${dev.id}@${EMAIL_DOMAIN}`;
    const password = randomPassword();
    if (dev.user_id) {
      const { error } = await admin.auth.admin.updateUserById(dev.user_id, { password });
      if (error) return reply(500, { error: 'Gagal menyambungkan HP.' });
    } else {
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (error || !data.user) return reply(500, { error: 'Gagal menyambungkan HP.' });
      const { error: linkError } = await admin.from('devices').update({ user_id: data.user.id }).eq('id', dev.id);
      if (linkError) {
        await admin.auth.admin.deleteUser(data.user.id);
        return reply(500, { error: 'Gagal menyambungkan HP.' });
      }
    }
    return reply(200, { email, password });
  }

  return reply(400, { error: 'Aksi tidak dikenal.' });
});
