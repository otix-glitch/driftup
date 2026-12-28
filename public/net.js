// Online races. Everyone in a named room publishes presence: who they are, and where
// their own car is. The host's presence also carries the settings, the start signal
// and the bots. Everything read from other players is checked before use.
'use strict';
const NET = { api: null, room: null, code: '', hosting: false, raceId: '', joinedAt: 0, onLobby() {}, onRace() {}, onOpen() {}, onLost() {} };
const num = (v, d = 0, lim = 1e5) => typeof v === 'number' && isFinite(v) ? clamp(v, -lim, lim) : d;
const cleanName = v => (typeof v === 'string' ? v.replace(/[^\p{L}\p{N} ._'-]/gu, '').trim().slice(0, 14) : '') || 'Driver';
const cleanCfg = c => ({ t: clamp(num(c?.t) | 0, 0, TRACKS.length - 1), l: clamp(num(c?.l, 3) | 0, 1, 10), b: c?.b ? 1 : 0, d: clamp(num(c?.d, 1) | 0, 0, 2) });

// On our own site the races run through our server (/api) after a Google sign-in. On claude.ai the page's
// own rooms are used instead. Both offer the same thing: peers(), onPeers(), presence(), join(), leave().
const SITE = !!document.querySelector('meta[name="driftup-server"]');
function serverRooms(onGone) {
  const rooms = new Map(); let sock, id, resume, life, renew, delay = 500, lostAt = 0, shut = false, live = false;
  const say = m => { if (sock?.readyState === 1) sock.send(JSON.stringify(m)); };
  const fire = r => { for (const f of r.cbs) f({ peers: r.list() }); };
  const make = name => { const r = { name, mine: {}, others: new Map(), cbs: [], errs: [], wait: null, list: () => [{ peer: id, sameTab: true, isMe: true, kind: 'viewer', presence: r.mine }, ...[...r.others].map(([i, x]) => ({ peer: i, sameTab: false, kind: 'viewer', user: x.u, presence: x.p }))] }; rooms.set(name, r); return r; };
  const face = r => ({ peers: r.list, onPeers(f, e) { r.cbs.push(f); if (e) r.errs.push(e); setTimeout(() => f({ peers: r.list() }), 0); }, async presence(p) { for (const k in p) if (p[k] === null || p[k] === undefined) delete r.mine[k]; else r.mine[k] = p[k]; say({ t: 'set', r: r.name, p }); if (!('s' in p || 'b' in p) || Object.keys(p).length > 2) fire(r); }, async leave() { rooms.delete(r.name); say({ t: 'leave', r: r.name }); } });
  const drop = (r, code) => { rooms.delete(r.name); r.wait?.no(Object.assign(new Error(code), { code })); for (const f of r.errs) f(); };
  function hear(ws, d) {
    if (ws !== sock) return; const m = JSON.parse(d); const r = rooms.get(m.r);
    if (m.t === 'hi') { id = m.id; resume = m.resume; life = m.life; live = true; lostAt = 0; delay = 500; clearTimeout(renew); renew = setTimeout(open, life * 1000); for (const q of rooms.values()) say({ t: 'join', r: q.name, p: q.mine }); return; }
    if (!r) return;
    if (m.t === 'room') { r.others = new Map(m.peers.filter(p => p[0] !== id).map(([i, p, u]) => [i, { p, u }])); r.wait?.ok(); r.wait = null; fire(r); }
    else if (m.t === 'set') { let x = r.others.get(m.i); if (!x || m.full) r.others.set(m.i, x = { p: {}, u: m.u }); let slow = m.full; for (const k in m.p) { if (m.p[k] === null) delete x.p[k]; else x.p[k] = m.p[k]; if (k !== 's' && k !== 'b') slow = true; } if (slow) fire(r); }
    else if (m.t === 'bye') { r.others.delete(m.i); fire(r); } else if (m.t === 'err') drop(r, m.code === 'full' ? 'limit_reached' : m.code);
  }
  function open() { // also used to swap to a fresh connection before the server's time limit cuts the old one
    if (shut) return; const old = sock, ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/ws' + (resume ? '?resume=' + encodeURIComponent(resume) : '')); let took = false;
    const take = () => { if (took) return; took = true; sock = ws; if (old && old !== ws) old.close(1000); };
    ws.onmessage = e => { take(); hear(ws, e.data); };
    ws.onclose = e => { if (shut || ws !== sock && old?.readyState === 1 && !took) { if (!shut) renew = setTimeout(open, 3000); return; } if (took && ws !== sock) return; if (e.code === 4001 || e.code === 4003) { shut = true; for (const r of [...rooms.values()]) drop(r, 'moved'); onGone(e.code); return; } lostAt ||= Date.now(); if (Date.now() - lostAt > 9000) for (const r of [...rooms.values()]) if (r.name !== 'lobby') drop(r, 'lost'); clearTimeout(renew); renew = setTimeout(check, delay); delay = Math.min(delay * 1.8, 15000); };
  }
  async function check() { try { const q = await (await fetch('/api/me')).json(); if (!q.user) { shut = true; for (const r of [...rooms.values()]) drop(r, 'signed_out'); onGone(4401); return; } } catch {} open(); }
  open(); const lobby = make('lobby');
  return { ...face(lobby), close() { shut = true; clearTimeout(renew); sock?.close(1000); }, live: () => live, swap: () => open(), async join(name) { const r = make(name); const p = new Promise((ok, no) => { r.wait = { ok, no }; setTimeout(() => r.wait && drop(r, 'timeout'), 8000); }); say({ t: 'join', r: name, p: {} }); await p; return face(r); } };
}
const NOW = { menu: 'In the menu', career: 'In Career', gaunt: 'In the Gauntlet', trial: 'In Time trial', online: 'Racing online' };
function listen() {
  NET.api.onPeers(ch => {
    const open = {}, seen = new Set(), on = []; for (const p of ch.peers) { if (p.kind !== 'viewer') continue; const c = p.presence.rc, code = typeof c === 'string' && /^[A-Z]{4}$/.test(c) ? c : ''; if (code && !p.sameTab) (open[code] ||= []).push(cleanName(p.presence.n));
      if (!p.presence.n || p.user && seen.has(p.user)) continue; if (p.user) seen.add(p.user); on.push({ id: p.peer, me: !!p.sameTab, name: cleanName(p.presence.n), color: clamp(num(p.presence.c) | 0, 0, COLORS.length - 1), kit: clamp(num(p.presence.k) | 0, 0, VEHICLES.length - 1), code, doing: NOW[p.presence.st] ? p.presence.st : 'menu' }); }
    NET.online = on.sort((a, b) => b.me - a.me || a.name.localeCompare(b.name)); NET.onOpen(open);
  }, () => { NET.api = null; NET.online = []; NET.onOpen({}); });
}
async function netInit() {
  NET.online = []; NET.user = null; NET.google = null;
  if (SITE) { try { const early = self.ME; self.ME = null; const q = await (early || fetch('/api/me').then(r => r.json())); try { q.user ? localStorage.setItem('riviera.signed', '1') : localStorage.removeItem('riviera.signed'); } catch {} NET.user = q.user; NET.google = q.clientId ? { id: q.clientId, nonce: q.nonce } : null; NET.why = ''; } catch { NET.why = 'The race server can’t be reached. Check your connection and try again.'; }
    if (NET.user) { NET.api = serverRooms(c => { NET.api = null; NET.online = []; if (c === 4003) NET.why = 'Drift Up is open in too many tabs. Close one and reload.'; else if (c === 4401) netInit(); else NET.why = 'You’re playing online in another tab.'; NET.onOpen({}); }); listen(); } }
  else { try { NET.api = await (self.claude?.use?.('room') ?? null); } catch { NET.api = null; } if (NET.api) listen(); }
  NET.ready = true; NET.onUser?.(); NET.onOpen({});
}
let gsi; // Google's own sign-in button; it hands back a signed token, which our server checks
async function googleButton(box) {
  if (self.DriftApp) { // in the Android app the phone's own account picker signs you in
    if (!NET.google || !box.isConnected) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'appsign'; b.textContent = 'Sign in with Google'; b.onclick = () => { b.disabled = true; const say = t => { box.querySelector('.why')?.remove(); if (t) b.after(Object.assign(document.createElement('p'), { className: 'why', textContent: t })); }; say(''); self.driftSignedIn = (token, why) => { b.disabled = false; if (token) netSignIn({ credential: token }); else say(why === 'cancelled' ? 'Sign-in closed before it finished. Try again, or play as a guest.' : 'Google sign-in didn’t work on this phone. Try again, or play as a guest. Reason: ' + String(why || 'unknown').slice(0, 220)); }; DriftApp.signIn(NET.google.id, NET.google.nonce); }; box.replaceChildren(b); return;
  }
  if (!NET.google) return; await (gsi ||= self.GSI || new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = () => { gsi = self.GSI = null; no(new Error('gsi')); }; document.head.append(s); }));
  if (!box.isConnected) return; google.accounts.id.initialize({ client_id: NET.google.id, nonce: NET.google.nonce, callback: netSignIn, ux_mode: 'popup', auto_select: false }); google.accounts.id.renderButton(box, { theme: 'filled_white', size: 'large', text: 'signin_with', width: Math.min(320, box.clientWidth || 280) });
}
async function netSignIn(r) { let q; try { q = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ credential: r.credential }) }); } catch {} const no = q ? q.ok ? 'not-kept' : (await q.json().catch(() => ({}))).why || 'code ' + q.status : 'no-connection'; await netInit(); if (!NET.user) { NET.why = 'Google sign-in didn’t work that time. Try again.' + (self.DriftApp ? ' Reason: server ' + no : ''); NET.onOpen({}); NET.onUser?.(); } }
async function netSignOut() { await NET.onSignOut?.(); await netLeave(); NET.api?.close?.(); NET.api = null; try { await fetch('/api/logout', { method: 'POST' }); self.google?.accounts?.id?.disableAutoSelect(); } catch {} await netInit(); }
let said = ''; function netStatus(st, name, color, kit) { if (!NET.api) { said = ''; return; } const k = [st, name, color, kit].join(); if (k === said) return; said = k; quiet(NET.api.presence({ st, n: name, c: color, k: kit })); }
const netPeers = () => NET.room ? NET.room.peers().filter(p => p.kind === 'viewer').map(p => ({ id: p.peer, me: p.sameTab, p: p.presence, name: cleanName(p.presence.n), color: clamp(num(p.presence.c) | 0, 0, COLORS.length - 1), kit: clamp(num(p.presence.k) | 0, 0, VEHICLES.length - 1), host: !!p.presence.h })).sort((a, b) => a.id < b.id ? -1 : 1) : [];
const netMe = () => netPeers().find(p => p.me);
const netHost = () => netPeers().find(p => p.host);
const quiet = p => p?.catch?.(() => {});

async function netJoin(code, name, color, host, cfg, kit = 0) {
  await netLeave();
  const room = await NET.api.join('race-' + code.toLowerCase());
  Object.assign(NET, { room, code, raceId: '', joinedAt: Date.now(), hosting: host });
  quiet(room.presence({ n: name, c: color, k: kit, h: host || null, cfg: host ? cfg : null }));
  quiet(NET.api.presence({ n: name, rc: code }));
  room.onPeers(netUpdate, () => { if (NET.room === room) { NET.room = null; NET.onLost(); } });
  NET.timer = setInterval(netUpdate, 1000);
}
async function netLeave() {
  clearInterval(NET.timer); const r = NET.room; NET.room = null; NET.hosting = false;
  if (r) { quiet(r.leave()); quiet(NET.api?.presence({ rc: null })); }
}
function netUpdate() {
  if (!NET.room) return;
  const ps = netPeers(), me = ps.find(p => p.me), hosts = ps.filter(p => p.host);
  if (me) {
    if (!hosts.length && Date.now() - NET.joinedAt > 2500 && ps[0] === me) { NET.hosting = true; quiet(NET.room.presence({ h: true, cfg: NET.lastCfg || { t: 0, l: 3, b: 1, d: 1 } })); }
    else if (me.host && hosts[0] !== me) { NET.hosting = false; quiet(NET.room.presence({ h: null, cfg: null, race: null })); }
  }
  const h = hosts[0];
  if (h) {
    if (h.p.cfg) NET.lastCfg = cleanCfg(h.p.cfg);
    const r = h.p.race;
    if (me && r && typeof r.id === 'string' && r.id !== NET.raceId && Array.isArray(r.grid)) {
      NET.raceId = r.id;
      const grid = [...new Set(r.grid.filter(x => typeof x === 'string'))].slice(0, 8);
      if (grid.includes(me.id)) NET.onRace({ id: r.id, grid, bots: clamp(num(r.bots) | 0, 0, 8 - grid.length), cfg: cleanCfg(r.cfg), host: h.id });
    }
  }
  NET.onLobby(ps);
}
function netStart() {
  const cfg = NET.lastCfg, grid = netPeers().slice(0, 8).map(p => p.id);
  quiet(NET.room.presence({ race: { id: Math.random().toString(36).slice(2, 9), grid, bots: cfg.b ? 8 - grid.length : 0, cfg } }));
  setTimeout(netUpdate, 0);
}
const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
const pack = c => [r2(c.x), r2(c.z), r3(c.yaw), r2(c.vx), r2(c.vz), r2(c.prog), r2(c.st), (c.drift ? 1 : 0) | (c.boost ? 2 : 0) | (c.braking ? 4 : 0) | (c.air ? 8 : 0) | (c.crash ? 16 : 0) | (c.nm === 2 ? 32 : 0), r3(c.finish), r2(c.y), r3(c.pitch), r3(c.roll), r2(c.vy)];
function unpack(c, a, t) {
  if (!Array.isArray(a)) return;
  c.net = { x: num(a[0]), z: num(a[1]), yaw: num(a[2], 0, 10), vx: num(a[3], 0, 120), vz: num(a[4], 0, 120), y: num(a[9], c.y, 500), pitch: num(a[10], 0, 60), roll: num(a[11], 0, 60), vy: num(a[12], 0, 80), at: performance.now() };
  c.st = num(a[6], 0, 1); const f = num(a[7]) | 0; c.drift = !!(f & 1); c.boost = !!(f & 2); c.nm = f & 32 ? 2 : c.boost ? 1 : 0; c.braking = !!(f & 4); c.finish = Math.max(0, num(a[8])); c.air = !!(f & 8); c.crash = f & 16 ? 1 : 0;
  const prog = num(a[5]); if (Math.abs(prog - c.prog) > 20) { c.prog = prog; c.idx = mod(Math.floor(prog), t.n); c.x = c.net.x; c.z = c.net.z; c.yaw = c.net.yaw; }
}
function stepRemote(c, dt, t) { // glide toward where the sender should be by now
  const n = c.net; if (!n) return;
  const age = Math.min(.4, (performance.now() - n.at) / 1000 + .04), px = n.x + n.vx * age, pz = n.z + n.vz * age, k = Math.min(1, dt * 10);
  c.vx = n.vx; c.vz = n.vz; c.f = n.vx * Math.sin(n.yaw) + n.vz * Math.cos(n.yaw); c.l = -n.vx * Math.cos(n.yaw) + n.vz * Math.sin(n.yaw);
  if (Math.hypot(px - c.x, pz - c.z) > 25) { c.x = px; c.z = pz; }
  c.x += c.vx * dt; c.z += c.vz * dt; c.x += (px - c.x) * k; c.z += (pz - c.z) * k; c.yaw = wrapAngle(c.yaw + wrapAngle(n.yaw - c.yaw) * k);
  updateProgress(c, t); const y = n.y + n.vy * age - (c.air ? GRAVITY / 2 * age * age : 0); c.vy = n.vy; c.y = Math.abs(y - c.y) > 6 ? y : lerp(c.y, y, k); c.pitch += wrapAngle(n.pitch - c.pitch) * Math.min(1, dt * 16); c.roll += wrapAngle(n.roll - c.roll) * Math.min(1, dt * 16);
}
