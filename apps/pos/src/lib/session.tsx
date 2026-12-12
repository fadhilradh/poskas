import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase';

/** Yang boleh mencatat uang keluar di app: anggota, atau admin (owner) yang login di HP. */
export type Member = { id: string; outletId: string; name: string; role: 'member' | 'owner' };
/** HP kasir bersama: login dengan akun perangkat (didaftarkan lewat kode/QR dari dashboard). */
export type Device = { id: string; outletId: string; name: string; letter: string };
type State =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'member'; session: Session; member: Member }
  | { status: 'device'; session: Session; device: Device }
  /** Login yang tidak punya profil anggota/admin aktif, atau HP yang sudah dicabut. */
  | { status: 'unsupported'; session: Session };

const Ctx = createContext<State>({ status: 'loading' });
export const useSession = () => useContext(Ctx);

/** Akun perangkat dibuat Edge Function device_pair dengan email `device-<id>@poskas.invalid`. */
const isDeviceAccount = (session: Session) => session.user.email?.startsWith('device-') ?? false;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    async function resolve(session: Session | null) {
      if (!session) return alive && setState({ status: 'signedOut' });
      const next = isDeviceAccount(session) ? await resolveDevice(session) : await resolveMember(session);
      if (alive) setState(next);
    }
    supabase.auth.getSession().then(({ data }) => resolve(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') resolve(session);
    });
    // Perpanjang token hanya saat app di depan (anjuran Supabase untuk React Native).
    const app = AppState.addEventListener('change', (s) =>
      s === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh(),
    );
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
      app.remove();
    };
  }, []);

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

async function resolveMember(session: Session): Promise<State> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, outlet_id, name, role')
    .eq('user_id', session.user.id)
    .in('role', ['member', 'owner'])
    .eq('active', true)
    .is('deleted_at', null)
    .maybeSingle();
  const key = `member:${session.user.id}`;
  if (error && !data) {
    // Offline: tetap masuk dengan data terakhir bila ada.
    const cached = readCached<Member>(key);
    return cached ? { status: 'member', session, member: cached } : { status: 'unsupported', session };
  }
  if (!data) return { status: 'unsupported', session };
  const member: Member = { id: data.id, outletId: data.outlet_id, name: data.name, role: data.role };
  localStorage.setItem(key, JSON.stringify(member));
  return { status: 'member', session, member };
}

async function resolveDevice(session: Session): Promise<State> {
  const { data, error } = await supabase
    .from('devices')
    .select('id, outlet_id, name, letter')
    .eq('user_id', session.user.id)
    .is('revoked_at', null)
    .is('deleted_at', null)
    .maybeSingle();
  const key = `device:${session.user.id}`;
  if (error && !data) {
    const cached = readCached<Device>(key);
    return cached ? { status: 'device', session, device: cached } : { status: 'unsupported', session };
  }
  if (!data) return { status: 'unsupported', session };
  const device: Device = { id: data.id, outletId: data.outlet_id, name: data.name, letter: data.letter };
  localStorage.setItem(key, JSON.stringify(device));
  return { status: 'device', session, device };
}

function readCached<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
