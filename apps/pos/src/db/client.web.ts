// Hanya untuk pratinjau di browser. Worker SQLite (WASM) di web harus selesai dimuat
// sebelum API sinkron boleh dipakai, jadi `db` baru terisi setelah `dbReady` selesai.
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseAsync, openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import * as schema from './schema';

type Db = ReturnType<typeof drizzle<typeof schema>>;

export let sqlite: SQLiteDatabase;
export let db: Db;

export const dbReady: Promise<void> = openDatabaseAsync(':memory:').then(async (warmup) => {
  // ':memory:' hanya untuk menunggu worker siap; file poskas.db dibuka sekali saja (OPFS menolak dua handle).
  await warmup.closeAsync();
  sqlite = openDatabaseSync('poskas.db', { enableChangeListener: true });
  sqlite.execSync('PRAGMA foreign_keys = ON;');
  db = drizzle(sqlite, { schema });
});

export type { Db };
export { schema };
