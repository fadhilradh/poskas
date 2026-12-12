import type { Session } from '@supabase/supabase-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

import { supabase } from './supabase'

export interface OwnerProfile {
  id: string
  name: string
  outlet_id: string
  outlet_name: string
}

/** Sesi login + profil owner. Akun yang bukan owner (mis. akun HP kasir) ditolak. */
export function useOwner() {
  const qc = useQueryClient()

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange(() => {
      qc.invalidateQueries({ queryKey: ['owner'] })
    })
    return () => data.subscription.unsubscribe()
  }, [qc])

  return useQuery({
    queryKey: ['owner'],
    queryFn: async (): Promise<{ session: Session | null; owner: OwnerProfile | null }> => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return { session: null, owner: null }
      const { data, error } = await supabase
        .from('profiles')
        .select('id, name, outlet_id, outlets(name)')
        .eq('user_id', session.user.id)
        .eq('role', 'owner')
        .maybeSingle()
      if (error) throw error
      if (!data) return { session, owner: null }
      const outlet = data.outlets as unknown as { name: string } | null
      return {
        session,
        owner: { id: data.id, name: data.name, outlet_id: data.outlet_id, outlet_name: outlet?.name ?? '' },
      }
    },
  })
}
