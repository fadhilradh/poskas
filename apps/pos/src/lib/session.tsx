import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase';

/** Yang boleh mencatat uang keluar di app: anggota, atau admin (owner) yang login di HP. */
export type Member = { id: string; outletId: string; name: string; role: 'member' | 'owner' };
type State =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'member'; session: Session; member: Member }
  /** Login yang tidak punya profil anggota/admin aktif. */
  | { status: 'unsupported'; session: Session };

const Ctx = createContext<State>({ status: 'loading' });
export const useSession = () => useContext(Ctx);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    async function resolve(session: Session | null) {
      if (!session) return alive && setState({ status: 'signedOut' });
      const { data, error } = await supabase
        .from('profiles')
        .select('id, outlet_id, name, role')
        .eq('user_id', session.user.id)
        .in('role', ['member', 'owner'])
        .eq('active', true)
        .is('deleted_at', null)
        .maybeSingle();
      if (!alive) return;
      if (error && !data) {
        // Offline: tetap masuk dengan data terakhir bila ada.
        const cached = readCachedMember(session.user.id);
        return setState(cached ? { status: 'member', session, member: cached } : { status: 'unsupported', session });
      }
      if (!data) return setState({ status: 'unsupported', session });
      const member: Member = { id: data.id, outletId: data.outlet_id, name: data.name, role: data.role };
      localStorage.setItem(`member:${session.user.id}`, JSON.stringify(member));
      setState({ status: 'member', session, member });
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

function readCachedMember(userId: string): Member | null {
  try {
    const raw = localStorage.getItem(`member:${userId}`);
    return raw ? (JSON.parse(raw) as Member) : null;
  } catch {
    return null;
  }
}
