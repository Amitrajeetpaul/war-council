// Storage adapter: Postgres when DATABASE_URL is set (production), otherwise a local SQLite file.
import fs from 'fs';
import path from 'path';

export interface Db {
  kind: 'postgres' | 'sqlite';
  all<T = any>(sql: string, params?: unknown[]): Promise<T[]>;
  run(sql: string, params?: unknown[]): Promise<void>;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    pw_hash TEXT NOT NULL,
    created_at BIGINT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS documents (
    user_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    doc_id TEXT NOT NULL,
    data TEXT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (user_id, kind, doc_id)
  )`,
];

let dbPromise: Promise<Db> | undefined;

async function open(): Promise<Db> {
  let db: Db;
  if (process.env.DATABASE_URL) {
    const pg = await import('pg');
    const Pool = (pg as any).default?.Pool ?? (pg as any).Pool;
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL) ? undefined : { rejectUnauthorized: false },
      max: 3,
    });
    const toPg = (sql: string) => {
      let i = 0;
      return sql.replace(/\?/g, () => `$${++i}`);
    };
    db = {
      kind: 'postgres',
      all: async (sql, params = []) => (await pool.query(toPg(sql), params)).rows,
      run: async (sql, params = []) => {
        await pool.query(toPg(sql), params);
      },
    };
  } else {
    if (process.env.VERCEL) {
      throw new Error('Accounts are not enabled yet: DATABASE_URL is not configured on the server.');
    }
    const { DatabaseSync } = await import('node:sqlite');
    const dir = path.resolve(process.cwd(), '.data');
    fs.mkdirSync(dir, { recursive: true });
    const sqlite = new DatabaseSync(path.join(dir, 'war-council.db'));
    db = {
      kind: 'sqlite',
      all: async (sql, params = []) => sqlite.prepare(sql).all(...(params as any[])) as any[],
      run: async (sql, params = []) => {
        sqlite.prepare(sql).run(...(params as any[]));
      },
    };
  }
  for (const stmt of SCHEMA) await db.run(stmt);
  return db;
}

export function getDb(): Promise<Db> {
  dbPromise ??= open();
  return dbPromise;
}
