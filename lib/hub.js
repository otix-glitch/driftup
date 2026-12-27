// Rooms. Everyone in a room has a small "presence" (name, car, position) and sees everyone else's.
// The lobby is a room too: that is how you see who is online. A driver whose connection drops, or is
// cut by Vercel's time limit, has a few seconds to come back as the same driver.
import crypto from 'node:crypto';
import { sign, unsign, cleanName } from './session.js';

const ROOM = /^(lobby|race-[a-z]{4})$/, KEYS = new Set(['n', 'c', 'k', 'rc', 'st', 's', 'b', 'h', 'cfg', 'race']), HOST = ['cfg', 'race', 'b'], FAST = ['s', 'b'];
const RACE_MAX = 12, LOBBY_MAX = 500, SIZE = 4096, RATE = 45, BURST = 90, PER_USER = 4;

export class Hub {
  constructor(bus, { grace = 7000, beat = 45000, life = 240, gather = 90 } = {}) {
    Object.assign(this, { bus, grace, beat, life, gather, id: crypto.randomUUID().slice(0, 8), rooms: new Map(), conns: new Set() });
    this.timer = setInterval(() => this.pulse(), beat); this.timer.unref?.();
  }
  stop() { clearInterval(this.timer); }

  open(ws, user, resume) {
    const old = resume && unsign('peer', resume), id = old?.u === user.id ? old.i : crypto.randomBytes(9).toString('base64url');
    if ([...this.conns].filter(c => c.user.id === user.id && c.id !== id).length >= PER_USER) { ws.close(4003, 'too many tabs'); return; }
    const c = { ws, id, user, rooms: new Set(), tokens: BURST, at: Date.now(), alive: true, bad: 0 }; this.conns.add(c);
    this.send(c, { t: 'hi', id, resume: sign('peer', { i: id, u: user.id, exp: Date.now() / 1000 + 6 * 3600 }), life: this.life });
    ws.on('message', d => { try { this.message(c, d); } catch (e) { console.error('message:', e.message); } });
    ws.on('pong', () => { c.alive = true; }); ws.on('error', () => {}); ws.on('close', () => this.closed(c));
  }
  send(c, m) { const s = typeof m === 'string' ? m : JSON.stringify(m); if (c.ws.readyState === 1 && c.ws.bufferedAmount < 262144) c.ws.send(s); }
  message(c, data) {
    const now = Date.now(); c.tokens = Math.min(BURST, c.tokens + (now - c.at) / 1000 * RATE); c.at = now;
    if (c.tokens < 1) { if (++c.bad > 300) c.ws.close(4008, 'too fast'); return; } c.tokens--;
    let m; try { m = JSON.parse(data); } catch { return; } if (!m || typeof m !== 'object' || !ROOM.test(m.r)) return;
    if (m.t === 'join') return this.join(c, m.r, m.p).catch(e => { console.error('join:', e.message); this.send(c, { t: 'err', r: m.r, code: 'unavailable' }); });
    if (!c.rooms.has(m.r)) return; if (m.t === 'set') this.set(c, m.r, m.p); else if (m.t === 'leave') { c.rooms.delete(m.r); this.gone(m.r, c.id); }
  }
  clean(p) { const o = {}; if (p && typeof p === 'object' && !Array.isArray(p)) for (const k in p) if (KEYS.has(k)) o[k] = k === 'n' ? cleanName(p[k]) : p[k]; return JSON.stringify(o).length > SIZE ? {} : o; }

  async room(name) {
    let r = this.rooms.get(name); if (!r) { r = { name, peers: new Map() }; this.rooms.set(name, r); r.ready = this.fill(r); r.ready.catch(() => this.rooms.delete(name)); }
    await r.ready; return r;
  }
  async fill(r) { // listen first, then read who is already there
    r.off = await this.bus.subscribe(r.name, m => this.heard(r, m)); const now = Date.now();
    for (const [id, v] of Object.entries(await this.bus.all(r.name))) { if (r.peers.has(id)) continue; const d = JSON.parse(v); if (now - d.t > this.beat * 2.5) this.bus.drop(r.name, id); else r.peers.set(id, { p: d.p, u: d.u, local: null, seen: now }); }
  }
  async look(r) { // after a gap: add whoever we missed, and make sure the others know about ours
    if (r.looking) return; r.looking = true; try { const all = await this.bus.all(r.name), now = Date.now(); for (const [id, v] of Object.entries(all)) { if (r.peers.has(id)) continue; const d = JSON.parse(v); if (now - d.t > this.beat * 2.5) continue; r.peers.set(id, { p: d.p, u: d.u, local: null, seen: now }); this.tell(r, { t: 'set', r: r.name, i: id, p: d.p, u: d.u, full: 1 }); } for (const [i, x] of r.peers) if (x.local && !all[i]) { await this.keep(r, i); this.shout(r, { k: 'set', i, p: x.p, u: x.u, full: 1 }); } } catch (e) { console.error('look:', e.message); } r.looking = false;
  }
  async join(c, name, p) {
    if (name !== 'lobby') for (const o of [...c.rooms]) if (o !== 'lobby' && o !== name) { c.rooms.delete(o); this.gone(o, c.id); }
    const r = await this.room(name); if (c.dead) return;
    if (!r.peers.has(c.id) && r.peers.size >= (name === 'lobby' ? LOBBY_MAX : RACE_MAX)) { this.send(c, { t: 'err', r: name, code: 'full' }); return this.tidy(r); }
    this.rooms.set(name, r); const was = r.peers.get(c.id); if (was?.local && was.local !== c) this.detach(was.local); clearTimeout(was?.timer);
    const q = this.guard(r, c.id, this.clean(p), {}); r.peers.set(c.id, { p: q, u: c.user.id, local: c, seen: Date.now() }); c.rooms.add(name);
    this.send(c, { t: 'room', r: name, peers: [...r.peers].map(([i, x]) => [i, x.p, x.u]) }); this.tell(r, { t: 'set', r: name, i: c.id, p: q, u: c.user.id, full: 1 }, c); await this.keep(r, c.id); const x = r.peers.get(c.id); if (x?.local === c) this.shout(r, { k: 'set', i: c.id, p: x.p, u: c.user.id, full: 1 }); // written down first, then announced: whoever starts listening in between still finds us
  }
  guard(r, id, patch, cur) { // one host at a time, and only the host may change the race
    if (patch.h && [...r.peers].some(([i, x]) => i !== id && x.p.h)) delete patch.h; if (!(patch.h ?? cur.h)) for (const k of HOST) if (patch[k] !== null) delete patch[k]; return patch;
  }
  set(c, name, raw) {
    const r = this.rooms.get(name), x = r?.peers.get(c.id); if (!x || x.local !== c) return; const p = this.guard(r, c.id, this.clean(raw), x.p); if (!Object.keys(p).length) return;
    this.merge(x, p); this.tell(r, { t: 'set', r: name, i: c.id, p }, c); const slow = Object.keys(p).some(k => !FAST.includes(k));
    if (slow) { const w = r.batch?.get(c.id); if (w) for (const k in p) delete w[k]; this.keep(r, c.id); this.shout(r, { k: 'set', i: c.id, p }); }
    else if ([...r.peers.values()].some(q => !q.local && !q.timer)) { // positions only travel between servers when someone there needs them, and everyone's go together in one message
      r.batch ||= new Map(); r.batch.set(c.id, { ...r.batch.get(c.id), ...p }); r.flush ||= setTimeout(() => { const l = [...r.batch].filter(([i, q]) => r.peers.has(i) && Object.keys(q).length); r.batch = r.flush = null; for (let part = []; l.length || part.length;) { const x = l.shift(); if (x && JSON.stringify([...part, x]).length < 6500) { part.push(x); if (l.length) continue; } else if (x) l.unshift(x); if (!part.length) { l.shift(); continue; } this.shout(r, { k: 'many', l: part }); part = []; } }, this.gather);
    }
  }
  merge(x, p) { for (const k in p) if (p[k] === null) delete x.p[k]; else x.p[k] = p[k]; }
  tell(r, m, but) { const s = JSON.stringify(m); for (const x of r.peers.values()) if (x.local && x.local !== but) this.send(x.local, s); }
  shout(r, m) { this.bus.publish(r.name, JSON.stringify({ f: this.id, ...m }))?.catch?.(e => console.error('bus:', e.message)); }
  keep(r, id) { const x = r.peers.get(id); if (!x) return; const p = { ...x.p }; for (const k of FAST) delete p[k]; return this.bus.put(r.name, id, JSON.stringify({ p, u: x.u, t: Date.now() }))?.catch?.(e => console.error('bus:', e.message)); }
  heard(r, raw) {
    const m = JSON.parse(raw); if (m.f === this.id) return; if (m.k === 'look') { this.look(r); return; } let x = r.peers.get(m.i);
    if (m.k === 'beat') { for (const i of m.ids) { const q = r.peers.get(i); if (q) q.seen = Date.now(); else this.look(r); } return; }
    if (m.k === 'many') { for (const [i, p] of m.l) { const q = r.peers.get(i); if (!q || q.local) continue; this.merge(q, p); q.seen = Date.now(); this.tell(r, { t: 'set', r: r.name, i, p }); } return; }
    if (m.k === 'bye') { if (x && !x.local) { r.peers.delete(m.i); this.tell(r, { t: 'bye', r: r.name, i: m.i }); } return; }
    if (m.full) { if (x?.local) this.detach(x.local); clearTimeout(x?.timer); x = { p: m.p, u: m.u, local: null, seen: Date.now() }; r.peers.set(m.i, x); } else if (x && !x.local) { this.merge(x, m.p); x.seen = Date.now(); } else return;
    this.tell(r, { t: 'set', r: r.name, i: m.i, p: m.p, u: m.u, full: m.full });
  }
  detach(c) { c.moved = true; this.conns.delete(c); c.ws.close(4001, 'moved'); } // the same driver has a newer connection
  closed(c) {
    c.dead = true; this.conns.delete(c); if (c.moved) return;
    for (const n of c.rooms) { const r = this.rooms.get(n), x = r?.peers.get(c.id); if (x?.local !== c) continue; x.local = null; x.timer = setTimeout(() => { if (r.peers.get(c.id) === x && !x.local) this.gone(n, c.id); }, this.grace); }
  }
  gone(name, id) { const r = this.rooms.get(name); if (!r?.peers.delete(id)) return; this.bus.drop(name, id)?.catch?.(() => {}); this.tell(r, { t: 'bye', r: name, i: id }); this.shout(r, { k: 'bye', i: id }); this.tidy(r); }
  tidy(r) { if (this.rooms.get(r.name) === r && ![...r.peers.values()].some(x => x.local || x.timer)) { this.rooms.delete(r.name); r.off?.(); } }
  pulse() {
    const now = Date.now();
    for (const c of this.conns) { if (!c.alive) { c.ws.terminate(); continue; } c.alive = false; c.ws.ping(); }
    for (const r of this.rooms.values()) { const ids = []; for (const [i, x] of r.peers) if (x.local) { ids.push(i); this.keep(r, i); } else if (!x.timer && now - x.seen > this.beat * 2.5) { r.peers.delete(i); this.bus.drop(r.name, i)?.catch?.(() => {}); this.tell(r, { t: 'bye', r: r.name, i }); } if (ids.length) this.shout(r, { k: 'beat', ids }); }
  }
}
