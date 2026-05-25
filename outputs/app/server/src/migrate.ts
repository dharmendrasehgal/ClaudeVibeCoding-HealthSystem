import 'dotenv/config';
import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';

const MIGRATIONS_DIR = path.join(__dirname, '../migrations');

const MIGRATION_FILES = [
  '0000_thin_leech.sql',
  '0001_add_phone.sql',
  '0002_note_threading.sql',
  '0003_settings.sql',
  '0004_patient_extended.sql',
];

// Execute a single SQL chunk in auto-commit mode (no wrapping BEGIN/COMMIT).
// PostgreSQL forbids ALTER TYPE ... ADD VALUE inside a transaction block,
// so we never use explicit transactions here.
async function execChunk(pool: Pool, sql: string): Promise<void> {
  const cleaned = sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .trim();
  if (cleaned) {
    await pool.query(cleaned);
  }
}

async function applyFile(pool: Pool, filename: string): Promise<void> {
  const content = fs.readFileSync(path.join(MIGRATIONS_DIR, filename), 'utf-8');
  // Split on Drizzle's statement-breakpoint marker (with or without the space)
  // so each SQL statement runs as its own auto-commit query.
  const chunks = content.split(/--> ?statement-breakpoint/);
  for (const chunk of chunks) {
    await execChunk(pool, chunk);
  }
}

async function runMigrations(): Promise<void> {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  // Own lightweight tracking table — avoids Drizzle's transaction-wrapped migrator,
  // which cannot handle ALTER TYPE ... ADD VALUE (forbidden in transaction blocks).
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "_migrations_log" (
      "name"       text        PRIMARY KEY,
      "applied_at" timestamptz NOT NULL DEFAULT now()
    )
  `);

  console.log('[DB] Running migrations…');

  for (const file of MIGRATION_FILES) {
    const { rowCount } = await pool.query(
      'SELECT 1 FROM "_migrations_log" WHERE "name" = $1',
      [file],
    );

    if ((rowCount ?? 0) > 0) {
      console.log(`[DB] Skip (already applied): ${file}`);
      continue;
    }

    console.log(`[DB] Applying: ${file}…`);
    await applyFile(pool, file);
    await pool.query(
      'INSERT INTO "_migrations_log" ("name") VALUES ($1) ON CONFLICT DO NOTHING',
      [file],
    );
    console.log(`[DB] Applied: ${file}`);
  }

  console.log('[DB] All migrations complete.');
  await pool.end();
}

runMigrations().catch((err) => {
  console.error('[DB] Migration failed:', err);
  process.exit(1);
});
