import { DB, open } from '@op-engineering/op-sqlite';
import { runMigrations } from './migrations';

const DB_NAME = 'patient_reminder.db';

let dbInstance: DB | null = null;
let initPromise: Promise<DB> | null = null;

export async function getDatabase(): Promise<DB> {
  if (dbInstance) {
    return dbInstance;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const db = open({ name: DB_NAME });
    await db.execute('PRAGMA foreign_keys = ON;');
    await db.execute('PRAGMA journal_mode = WAL;');
    await runMigrations(db);
    dbInstance = db;
    return db;
  })();

  try {
    return await initPromise;
  } catch (error) {
    initPromise = null;
    throw error;
  }
}

export async function getSetting(key: string): Promise<string | null> {
  const db = await getDatabase();
  const result = await db.execute(
    'SELECT value FROM app_settings WHERE key = ? LIMIT 1;',
    [key],
  );
  if (result.rows.length === 0) {
    return null;
  }
  return String(result.rows[0].value);
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDatabase();
  await db.execute(
    `INSERT INTO app_settings (key, value)
     VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
    [key, value],
  );
}
