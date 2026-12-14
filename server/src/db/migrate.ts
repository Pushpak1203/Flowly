import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

export async function runMigrations(databaseUrl: string): Promise<void> {
  const pool = new Pool({ connectionString: databaseUrl });
  try {
    const migrationPath = path.resolve(__dirname, '../../drizzle/0001_init.sql');
    const sqlText = fs.readFileSync(migrationPath, 'utf8');
    await pool.query(sqlText);
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is required to run migrations');
  }
  runMigrations(url)
    .then(() => {
      process.stdout.write('Migrations applied successfully\n');
    })
    .catch((err) => {
      process.stderr.write(`Migration failed: ${String(err)}\n`);
      process.exit(1);
    });
}
