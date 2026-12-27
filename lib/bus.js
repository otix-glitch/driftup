// How copies of the server talk to each other. Vercel runs several, and two drivers in one race are often
// connected to different ones. With a Postgres database (Neon) they share rooms through it: a small table
// says who is there, and LISTEN / NOTIFY carries what happens. Without one, each copy is on its own, which
// is fine on one machine.
export class MemoryBus {
  constructor(shared = { subs: new Map(), hash: new Map() }) { this.s = shared; }
  async publish(ch, msg) { for (const f of [...(this.s.subs.get(ch) || [])]) setImmediate(f, msg); }
  async subscribe(ch, f) { if (!this.s.subs.has(ch)) this.s.subs.set(ch, new Set()); this.s.subs.get(ch).add(f); return async () => { this.s.subs.get(ch)?.delete(f); }; }
  async put(k, f, v) { if (!this.s.hash.has(k)) this.s.hash.set(k, new Map()); this.s.hash.get(k).set(f, v); }
  async drop(k, f) { this.s.hash.get(k)?.delete(f); }
  async all(k) { return Object.fromEntries(this.s.hash.get(k) || []); }
}
const GONE = "now() - interval '5 minutes'";
export class PostgresBus {
  static async open(url, direct = url) { const b = new PostgresBus(), strict = u => u.replace(/sslmode=(prefer|require|verify-ca)/, 'sslmode=verify-full'); await b.start(strict(url), strict(direct)); return b; }
  async start(url, direct) {
    const { default: pg } = await import('pg'); this.pg = pg; this.direct = direct; this.subs = new Map(); this.pool = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 20000, connectionTimeoutMillis: 10000 }); this.pool.on('error', e => console.error('database:', e.message));
    if (process.env.VERCEL) (await import('@vercel/functions')).attachDatabasePool(this.pool); // lets idle connections close before Vercel pauses this copy
    await this.pool.query('create unlogged table if not exists du_here (room text, id text, v text not null, seen timestamptz not null default now(), primary key (room, id))').catch(e => { if (!['23505', '42P07'].includes(e.code)) throw e; }); // two copies may create it at once
    await this.pool.query(`delete from du_here where seen < ${GONE}`);
  }
  // One connection listens. It has to be a direct one: poolers don't keep a listener. If it drops, it is
  // reopened, and every room is told to look again at who is there.
  listener() { return (this.ear ||= (async () => {
    const c = new this.pg.Client({ connectionString: this.direct, keepAlive: true, connectionTimeoutMillis: 10000 }); let over = false;
    const lost = e => { if (over) return; over = true; if (e && !this.closed) console.error('listener:', e.message); this.ear = null; c.end().catch(() => {}); if (this.subs.size && !this.closed) this.again(500); };
    c.on('error', lost); c.on('end', () => lost()); c.on('notification', n => { const s = this.subs.get(n.channel); if (s) for (const f of [...s]) f(n.payload); });
    try { await c.connect(); for (const ch of this.subs.keys()) await c.query(`listen ${c.escapeIdentifier(ch)}`); } catch (e) { over = true; this.ear = null; c.end().catch(() => {}); throw e; } this.client = c; return c;
  })()); }
  again(wait) { clearTimeout(this.retry); this.retry = setTimeout(() => this.listener().then(() => { for (const s of this.subs.values()) for (const f of s) f('{"k":"look"}'); }, () => this.again(Math.min(wait * 2, 10000))), wait); }
  async publish(ch, msg) { await this.pool.query('select pg_notify($1, $2)', ['du:' + ch, msg]); }
  async subscribe(room, f) {
    const ch = 'du:' + room, c = await this.listener(); if (!this.subs.has(ch)) this.subs.set(ch, new Set()); this.subs.get(ch).add(f); await c.query(`listen ${c.escapeIdentifier(ch)}`);
    return async () => { const s = this.subs.get(ch); s?.delete(f); if (s?.size) return; this.subs.delete(ch); const e = await this.ear; await e?.query(`unlisten ${e.escapeIdentifier(ch)}`); if (!this.subs.size && this.ear) { const last = await this.ear; this.ear = null; last?.removeAllListeners('end'); await last?.end().catch(() => {}); } };
  }
  async put(k, f, v) { await this.pool.query('insert into du_here (room, id, v) values ($1, $2, $3) on conflict (room, id) do update set v = excluded.v, seen = now()', [k, f, v]); }
  async drop(k, f) { await this.pool.query('delete from du_here where room = $1 and id = $2', [k, f]); }
  async all(k) { return Object.fromEntries((await this.pool.query(`select id, v from du_here where room = $1 and seen > ${GONE}`, [k])).rows.map(r => [r.id, r.v])); }
  async close() { this.closed = true; clearTimeout(this.retry); const c = await Promise.resolve(this.ear).catch(() => null); await c?.end().catch(() => {}); await this.pool.end(); }
}
// the names Neon's Vercel integration uses
export const openBus = async () => process.env.DATABASE_URL ? PostgresBus.open(process.env.DATABASE_URL, process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL) : new MemoryBus();
