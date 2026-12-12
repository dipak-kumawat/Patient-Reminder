import { DB } from '@op-engineering/op-sqlite';
import { SCHEMA_STATEMENTS_V1 } from './schema';

export interface Migration {
  version: number;
  name: string;
  up: (db: DB) => Promise<void>;
}

const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial_patient_reminder_schema',
    up: async (db: DB) => {
      await db.transaction(async (tx) => {
        for (const statement of SCHEMA_STATEMENTS_V1) {
          await tx.execute(statement);
        }
      });
    },
  },
];

export async function runMigrations(db: DB): Promise<void> {
  await db.execute(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );`,
  );

  const appliedResult = await db.execute(
    'SELECT version FROM schema_migrations ORDER BY version ASC;',
  );
  const appliedVersions = new Set(
    appliedResult.rows.map((row) => Number(row.version)),
  );

  for (const migration of migrations) {
    if (!appliedVersions.has(migration.version)) {
      await migration.up(db);
      await db.execute(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?);',
        [migration.version, migration.name, new Date().toISOString()],
      );
    }
  }
}
