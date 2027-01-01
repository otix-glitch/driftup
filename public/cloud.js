// Progress kept with the player's Google account, on our own site. The save on the device is always the one being
// played; this carries it to the account and back. Each device remembers what the account last had from it, so when
// two have been used, only what is new on each is added: nothing is lost and no coins are counted twice.
'use strict';
const sorted = o => Array.isArray(o) ? o.map(sorted) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().filter(k => o[k] !== undefined && k !== 'dev').map(k => [k, sorted(o[k])])) : o, alike = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
function mergeSaves(base, mine, theirs) { // base: what the account last had from this device, or null if it never had anything
  const b = base?.career, m = mine.career, t = theirs.career, all = (x, y) => [...new Set([...(x || []), ...(y || [])])], most = (x = {}, y = {}) => { const o = { ...y }; for (const k in x) o[k] = Math.max(x[k], y[k] || 0); return o; };
  if (b && (m.era || 0) !== (t.era || 0)) return (m.era || 0) > (t.era || 0) ? mine : { ...theirs }; // one side pressed Start over since
  const sum = k => Math.max(0, b ? (t[k] || 0) + (m[k] || 0) - (b[k] || 0) : Math.max(m[k] || 0, t[k] || 0)), pick = k => b && !alike(m[k], b[k]) ? m[k] : t[k], up = { ...t.up }; for (const i in m.up || {}) up[i] = up[i] ? m.up[i].map((n, k) => Math.max(n, up[i][k] || 0)) : m.up[i];
  const laps = { ...theirs.laps }; for (const k in mine.laps) laps[k] = laps[k] ? Math.min(laps[k], mine.laps[k]) : mine.laps[k];
  return { career: { ...t, era: Math.max(m.era || 0, t.era || 0), coins: sum('coins'), gears: sum('gears'), globes: sum('globes'), bolts: sum('bolts'), runs: sum('runs'), best: Math.max(m.best || 0, t.best || 0), open: Math.max(m.open || 0, t.open || 0), owned: all(t.owned, m.owned), paints: all(t.paints, m.paints), guns: all(t.guns, m.guns), ...(t.paid?.length || m.paid?.length ? { paid: all(t.paid, m.paid) } : {}), stars: most(m.stars, t.stars), up, car: pick('car') ?? m.car, gun: pick('gun') ?? m.gun, run: b ? pick('run') ?? null : t.run || m.run || null },
    laps, me: base && !alike(mine.me, base.me) ? mine.me : theirs.me || mine.me, taught: Math.max(mine.taught || 0, theirs.taught || 0), school: Math.max(mine.school || 0, theirs.school || 0), chain: Math.max(mine.chain || 0, theirs.chain || 0) };
}
// g: read() the save on this device, write(save) it, fresh() an empty one, busy() while a race is on, told() when the status changes, gone() when the account's save was deleted elsewhere
function cloudSaves(g, store, ask = (o, k) => fetch('/api/save', { cache: 'no-store', ...o, keepalive: !!k })) {
  const C = { on: false, state: 'off' }; let wait, going, slow = 5000; const dev = () => { let d = store.get('device', ''); if (!d) { d = Math.random().toString(36).slice(2, 10); store.set('device', d); } return d; }, mark = () => store.get('cloud', null), put = m => store.set('cloud', m), say = s => { if (C.state !== s) { C.state = s; g.told(); } };
  function settle(r) { // take in what the account has; true when there is something to send back
    let m = mark(), mine = g.read();
    if (m && m.who !== r.who) { // someone else's progress is on this device: put it aside, never mix it in
      store.set('kept.' + m.who, { m, save: mine }); const k = store.get('kept.' + r.who, null); m = k?.m || null; mine = k?.save || g.fresh(); g.write(mine); put(m); }
    if (!r.data) { if (m?.n) { store.set('cloud', null); C.on = false; say('off'); g.gone(); return false; } put({ who: r.who, n: 0, base: null, seq: m?.seq || 0, had: 0, sent: {} }); return true; }
    const got = r.data.dev?.[dev()] || 0, base = !m ? null : got > (m.had || 0) ? m.sent?.[got] || null : m.base, out = alike(mine, r.data) || base && alike(mine, base) ? r.data : base && alike(base, r.data) ? mine : mergeSaves(base, mine, r.data);
    if (!alike(out, mine)) g.write(out); put({ who: r.who, n: r.n, base: r.data, seq: Math.max(m?.seq || 0, got), had: got, sent: {}, dev: r.data.dev }); return !alike(g.read(), r.data);
  }
  async function send(last, again) {
    const m = mark(), save = g.read(); if (!m || m.base && alike(save, m.base)) return say('saved'); const seq = m.seq + 1, others = Object.entries(m.dev || {}).filter(([k]) => k !== dev()).slice(-11), data = { ...save, dev: { ...Object.fromEntries(others), [dev()]: seq } };
    m.seq = seq; m.sent = Object.fromEntries([...Object.entries(m.sent || {}).slice(-5), [seq, save]]); put(m); const q = await ask({ method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: m.n, data }) }, last);
    if (q.status === 409) { const r = await q.json(); if (!C.on) return; if (g.busy()) { C.late = r; return; } if (settle(r)) return again ? C.soon(500) : send(last, true); if (C.on) say('saved'); return; }
    if (q.status === 401) { C.on = false; return say('off'); } if (!q.ok) throw new Error('save ' + q.status); const { n } = await q.json(), now = mark(); if (!now || now.who !== m.who) return; put({ ...now, n, base: save, had: seq, dev: data.dev, sent: {} }); slow = 5000; if (alike(g.read(), save)) say('saved'); else C.soon();
  }
  const turn = f => (going = (going || Promise.resolve()).then(f).catch(() => { if (C.on) { say('waiting'); slow = Math.min(slow * 2, 120000); C.soon(slow); } }));
  C.start = () => turn(async () => { const q = await ask({}); if (!q.ok) { if (q.status === 401) return say('off'); C.on = true; C.first = true; throw new Error('load ' + q.status); } const r = await q.json(); C.on = true; C.first = false; if (g.busy()) { C.late = r; return C.soon(); } if (settle(r)) await send(); else if (C.on) say('saved'); });
  C.soon = (ms = 4000) => { if (!C.on) return; clearTimeout(wait); wait = setTimeout(() => { if (g.busy()) return C.soon(); if (C.first) return C.start(); turn(async () => { if (C.late) { const r = C.late; C.late = null; settle(r); } if (C.on) await send(); }); }, ms); };
  C.flush = last => { if (!C.on || C.first || C.late) return Promise.resolve(); clearTimeout(wait); return turn(() => C.on && send(last)); };
  C.stop = () => { clearTimeout(wait); C.on = false; C.late = null; say('off'); };
  C.erase = async () => { clearTimeout(wait); C.on = false; await going; const q = await ask({ method: 'DELETE' }); if (!q.ok) { C.on = true; throw new Error('erase'); } store.set('cloud', null); say('off'); };
  return C;
}
if (typeof module !== 'undefined') module.exports = { mergeSaves, cloudSaves, alike };
