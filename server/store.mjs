import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';

export async function createStore() {
  const databaseUrl = process.env.DATABASE_URL;
  if (process.env.NODE_ENV === 'production' && !databaseUrl) throw new Error('DATABASE_URL is required in production so progress survives deployments.');
  let query;
  let close;
  if (databaseUrl) {
    const pool = new pg.Pool({ connectionString: databaseUrl });
    query = async (sql, args = []) => (await pool.query(sql, args)).rows;
    close = () => pool.end();
  } else {
    const path = resolve(process.env.SQLITE_PATH || '.data/portfolio.db');
    mkdirSync(dirname(path), { recursive: true });
    const db = new DatabaseSync(path);
    db.exec('PRAGMA journal_mode=WAL;');
    query = async (sql, args = []) => {
      const statement = db.prepare(sql.replace(/\$\d+/g, '?'));
      return statement.columns().length ? statement.all(...args) : (statement.run(...args), []);
    };
    close = () => db.close();
  }
  await query('CREATE TABLE IF NOT EXISTS projects (day INTEGER PRIMARY KEY, status TEXT NOT NULL, published INTEGER NOT NULL DEFAULT 0, summary TEXT NOT NULL DEFAULT \'\', notes TEXT NOT NULL DEFAULT \'\', artifact_url TEXT NOT NULL DEFAULT \'\', repo_url TEXT NOT NULL DEFAULT \'\', evidence_url TEXT NOT NULL DEFAULT \'\', updated_at TEXT NOT NULL)');
  await query('CREATE TABLE IF NOT EXISTS courses (id TEXT PRIMARY KEY, status TEXT NOT NULL, credential_url TEXT NOT NULL DEFAULT \'\', completed_at TEXT NOT NULL DEFAULT \'\')');
  await query(`CREATE TABLE IF NOT EXISTS assets (id TEXT PRIMARY KEY, filename TEXT NOT NULL, mime TEXT NOT NULL, data ${databaseUrl ? 'BYTEA' : 'BLOB'} NOT NULL)`);
  await query('CREATE TABLE IF NOT EXISTS event_planner (id INTEGER PRIMARY KEY, payload TEXT NOT NULL)');
  const plannerColumns = databaseUrl ? [] : await query('PRAGMA table_info(event_planner)');
  for (const column of ['removed', 'applied_imports', 'archived_town_events']) {
    if (databaseUrl || !plannerColumns.some(existing => existing.name === column)) {
      const ifMissing = databaseUrl ? 'IF NOT EXISTS ' : '';
      await query("ALTER TABLE event_planner ADD COLUMN " + ifMissing + column + " TEXT NOT NULL DEFAULT '[]'");
    }
  }
  await query('CREATE TABLE IF NOT EXISTS event_planner_alert (id INTEGER PRIMARY KEY, digest TEXT NOT NULL)');
  return { query, close, mode: databaseUrl ? 'postgres' : 'sqlite' };
}
