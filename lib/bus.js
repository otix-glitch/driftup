// How copies of the server talk to each other. Vercel may run several, and two drivers in one race can
// be connected to different ones. With REDIS_URL set they share rooms through Redis; without it each
// copy is on its own, which is fine on one machine.
export class MemoryBus {
  constructor(shared = { subs: new Map(), hash: new Map() }) { this.s = shared; }
  async publish(ch, msg) { for (const f of [...(this.s.subs.get(ch) || [])]) setImmediate(f, msg); }
  async subscribe(ch, f) { if (!this.s.subs.has(ch)) this.s.subs.set(ch, new Set()); this.s.subs.get(ch).add(f); return async () => { this.s.subs.get(ch)?.delete(f); }; }
  async put(k, f, v) { if (!this.s.hash.has(k)) this.s.hash.set(k, new Map()); this.s.hash.get(k).set(f, v); }
  async drop(k, f) { this.s.hash.get(k)?.delete(f); }
  async all(k) { return Object.fromEntries(this.s.hash.get(k) || []); }
}
export class RedisBus {
  static async open(url) {
    const { createClient } = await import('redis'), b = new RedisBus(); b.c = createClient({ url, socket: { reconnectStrategy: n => Math.min(200 * 2 ** n, 5000) } }); b.sub = b.c.duplicate();
    for (const x of [b.c, b.sub]) x.on('error', e => console.error('redis:', e.message));
    await Promise.all([b.c.connect(), b.sub.connect()]); return b;
  }
  publish(ch, msg) { return this.c.publish('du:' + ch, msg); }
  async subscribe(ch, f) { const l = m => f(m); await this.sub.subscribe('du:' + ch, l); return () => this.sub.unsubscribe('du:' + ch, l); }
  async put(k, f, v) { await this.c.multi().hSet('du:' + k, f, v).expire('du:' + k, 300).exec(); }
  drop(k, f) { return this.c.hDel('du:' + k, f); }
  all(k) { return this.c.hGetAll('du:' + k); }
}
const url = () => process.env.REDIS_URL || process.env.KV_URL; // the names Vercel's Redis databases use
export const openBus = async () => url() ? RedisBus.open(url()) : new MemoryBus();
