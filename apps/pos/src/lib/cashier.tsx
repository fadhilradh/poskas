import { createContext, useContext, useState, type ReactNode } from 'react';

import type { Device } from '@/lib/session';

/** Kasir yang sedang memakai HP bersama (dipilih lewat nama + PIN). Disimpan per HP agar tahan reload. */
export type Cashier = { id: string; name: string };
type Ctx = { device: Device; cashier: Cashier | null; setCashier: (c: Cashier | null) => void };

const CashierCtx = createContext<Ctx | null>(null);

export function useCashier(): Ctx {
  const v = useContext(CashierCtx);
  if (!v) throw new Error('useCashier di luar CashierProvider');
  return v;
}

export function CashierProvider({ device, children }: { device: Device; children: ReactNode }) {
  const key = `cashier:${device.id}`;
  const [cashier, setState] = useState<Cashier | null>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as Cashier) : null;
    } catch {
      return null;
    }
  });
  const setCashier = (c: Cashier | null) => {
    if (c) localStorage.setItem(key, JSON.stringify(c));
    else localStorage.removeItem(key);
    setState(c);
  };
  return <CashierCtx.Provider value={{ device, cashier, setCashier }}>{children}</CashierCtx.Provider>;
}
