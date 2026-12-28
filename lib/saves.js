// Players' progress, one row each, under the one-way tag made from their Google account. Every write names the
// version it was based on; if another device got there first, nothing is written and the newer save comes back.
export class MemorySaves {
  rows = new Map();
  async get(id) { return this.rows.get(id) || null; }
  async put(id, n, v) { const at = this.rows.get(id)?.n || 0; if (at !== n) return null; this.rows.set(id, { n: n + 1, v }); return n + 1; }
  async drop(id) { this.rows.delete(id); }
}
export class PostgresSaves {
  static async open(url) {
    const { default: pg } = await import('pg'), s = new PostgresSaves(); s.pool = new pg.Pool({ connectionString: url.replace(/sslmode=(prefer|require|verify-ca)/, 'sslmode=verify-full'), max: 2, idleTimeoutMillis: 20000, connectionTimeoutMillis: 10000 }); s.pool.on('error', e => console.error('saves:', e.message));
    if (process.env.VERCEL) (await import('@vercel/functions')).attachDatabasePool(s.pool);
    await s.pool.query('create table if not exists du_saves (id text primary key, n integer not null, v text not null, at timestamptz not null default now())').catch(e => { if (!['23505', '42P07'].includes(e.code)) throw e; }); return s;
  }
  async get(id) { return (await this.pool.query('select n, v from du_saves where id = $1', [id])).rows[0] || null; }
  async put(id, n, v) { const r = n ? await this.pool.query('update du_saves set n = n + 1, v = $3, at = now() where id = $1 and n = $2 returning n', [id, n, v]) : await this.pool.query('insert into du_saves (id, n, v) values ($1, 1, $2) on conflict (id) do nothing returning n', [id, v]); return r.rows[0]?.n || null; }
  async drop(id) { await this.pool.query('delete from du_saves where id = $1', [id]); }
  async close() { await this.pool.end(); }
}
let open;
export const saves = () => (open ||= (async () => { if (process.env.DATABASE_URL) return PostgresSaves.open(process.env.DATABASE_URL); if (process.env.VERCEL) throw new Error('no database'); return new MemorySaves(); })().catch(e => { open = null; throw e; }));
