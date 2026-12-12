import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { AppState } from 'react-native';

const CHECK_EVERY_MS = 15 * 60_000;

/**
 * Update OTA (EAS Update) tanpa tombol:
 * - saat app dibuka dingin, expo-updates sendiri sudah mengecek (checkAutomatically ON_LOAD);
 * - saat app kembali ke depan: bila update sudah terunduh → muat ulang saat itu juga
 *   (kasir belum menyentuh apa pun); bila belum, cek + unduh di latar (maks. tiap 15 menit)
 *   dan dipakai saat app kembali ke depan berikutnya.
 * Aman karena semua data kasir ada di SQLite, bukan di memori layar.
 */
export function useAutoUpdate() {
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;
    let downloaded = false;
    let busy = false;
    let lastCheck = Date.now();

    const sub = AppState.addEventListener('change', async (state) => {
      if (state !== 'active' || busy) return;
      if (downloaded) {
        await Updates.reloadAsync().catch(() => {});
        return;
      }
      if (Date.now() - lastCheck < CHECK_EVERY_MS) return;
      busy = true;
      lastCheck = Date.now();
      try {
        const check = await Updates.checkForUpdateAsync();
        if (check.isAvailable) {
          const res = await Updates.fetchUpdateAsync();
          downloaded = res.isNew;
        }
      } catch {
        // offline / server bermasalah: coba lagi di kesempatan berikutnya
      } finally {
        busy = false;
      }
    });
    return () => sub.remove();
  }, []);
}
