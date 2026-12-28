// A signed-in player's own progress: GET it, PUT a newer one, or DELETE it for good.
import { session, ownOrigin, json, body } from '../lib/session.js';
import { saves } from '../lib/saves.js';
const MAX = 60000, plain = o => !!o && typeof o === 'object' && !Array.isArray(o);
export default async function handler(req, res) {
  if (!['GET', 'PUT', 'DELETE'].includes(req.method)) return json(res, 405, { error: 'method' });
  if (req.method !== 'GET' && !ownOrigin(req)) return json(res, 403, { error: 'origin' });
  const me = session(req); if (!me) return json(res, 401, { error: 'signed_out' });
  let q; if (req.method === 'PUT') { try { q = await body(req, MAX + 500); } catch { return json(res, 400, { error: 'bad_save' }); } }
  const v = q && plain(q.data) && plain(q.data.career) ? JSON.stringify(q.data) : ''; if (q && (!v || v.length > MAX || !Number.isInteger(q.base) || q.base < 0)) return json(res, 400, { error: 'bad_save' });
  if (req.method === 'PUT' && !q) return json(res, 400, { error: 'bad_save' });
  const show = r => ({ who: me.id, n: r?.n || 0, data: r ? JSON.parse(r.v) : null });
  try {
    const s = await saves(); if (req.method === 'DELETE') { await s.drop(me.id); return json(res, 200, { ok: true }); }
    if (req.method === 'GET') return json(res, 200, show(await s.get(me.id)));
    const n = await s.put(me.id, q.base, v); return n ? json(res, 200, { who: me.id, n }) : json(res, 409, show(await s.get(me.id)));
  } catch (e) { console.error('save:', e.message); json(res, 503, { error: 'try_again' }); }
}
