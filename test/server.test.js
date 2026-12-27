import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import { once } from 'node:events'; import crypto from 'node:crypto'; import WebSocket from 'ws';
import { certs, idToken, CLIENT } from './helpers.js';
process.env.GOOGLE_CLIENT_ID = CLIENT; process.env.SESSION_SECRET = 'x'.repeat(40); process.env.GOOGLE_CERTS_URL = 'http://localhost:4599/';
const { newSession, verifyGoogle } = await import('../lib/session.js'), { attach } = await import('../lib/live.js'), { MemoryBus, PostgresBus } = await import('../lib/bus.js'), { Hub } = await import('../lib/hub.js'), me = (await import('../api/me.js')).default, login = (await import('../api/login.js')).default;
const wait = ms => new Promise(r => setTimeout(r, ms)), up = async f => { const s = http.createServer(f); s.listen(0); await once(s, 'listening'); return s; }, cookieFor = id => newSession({ id, name: 'T' }).split(';')[0];
const stops = []; const cs = await certs(4599); stops.push(() => cs.close());
test.after(() => { for (const f of stops) f(); setTimeout(() => process.exit(), 50).unref(); });

test('Google tokens: only a genuine, current one for this app and this visit gets in', async () => {
  const ok = await verifyGoogle(idToken({ nonce: 'n' }), 'n'); assert.equal(ok.name, 'Ada'); assert.ok(!JSON.stringify(ok).includes('example.com'));
  const other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey, now = Date.now() / 1000;
  for (const [t, n] of [[idToken({ nonce: 'n' }, { k: other }), 'n'], [idToken({ nonce: 'n', aud: 'someone-else' }), 'n'], [idToken({ nonce: 'n', iss: 'https://evil.example' }), 'n'], [idToken({ nonce: 'n', exp: now - 600 }), 'n'], [idToken({ nonce: 'x' }), 'n'], [idToken({}), undefined], [idToken({ nonce: 'n' }, { head: { alg: 'none' } }), 'n'], ['a.b.c', 'n'], ['', 'n']]) assert.equal(await verifyGoogle(t, n), null);
});
test('sign-in over HTTP sets a session, and a foreign page cannot do it', async () => {
  const s = await up((q, r) => q.url === '/api/me' ? me(q, r) : login(q, r)), base = 'http://localhost:' + s.address().port; stops.push(() => s.close());
  const a = await fetch(base + '/api/me'), { nonce, clientId, user } = await a.json(), nc = a.headers.get('set-cookie').split(';')[0]; assert.equal(user, null); assert.equal(clientId, CLIENT);
  const post = (origin, token) => fetch(base + '/api/login', { method: 'POST', headers: { origin, cookie: nc, 'content-type': 'application/json' }, body: JSON.stringify({ credential: token }) });
  assert.equal((await post('https://evil.example', idToken({ nonce }))).status, 403); assert.equal((await post(base, idToken({ nonce: 'old' }))).status, 401);
  const r = await post(base, idToken({ nonce })); assert.equal(r.status, 200); const c = r.headers.getSetCookie()[0]; assert.match(c, /HttpOnly; SameSite=Lax/);
  assert.equal((await (await fetch(base + '/api/me', { headers: { cookie: c.split(';')[0] } })).json()).user.name, 'Ada'); assert.equal((await (await fetch(base + '/api/me', { headers: { cookie: c.split(';')[0].slice(0, -2) + 'zz' } })).json()).user, null);
});
class Driver { // a bare player
  constructor(port, user, resume) { this.rooms = {}; this.log = []; this.ws = new WebSocket(`ws://localhost:${port}/api/ws${resume ? '?resume=' + resume : ''}`, { headers: { cookie: cookieFor(user), origin: 'http://localhost:' + port } }); this.ws.on('error', () => {}); this.ws.on('message', d => { const m = JSON.parse(d); this.log.push(m); if (m.t === 'hi') { this.id = m.id; this.resume = m.resume; } if (m.t === 'room') this.rooms[m.r] = Object.fromEntries(m.peers.map(([i, p]) => [i, p])); if (m.t === 'set') { const r = this.rooms[m.r] ||= {}, x = m.full ? r[m.i] = {} : r[m.i] ||= {}; for (const k in m.p) if (m.p[k] === null) delete x[k]; else x[k] = m.p[k]; } if (m.t === 'bye') delete this.rooms[m.r][m.i]; }); }
  async hi() { for (let i = 0; i < 100 && !this.id; i++) await wait(10); return this; } say(m) { this.ws.send(JSON.stringify(m)); }
}
async function copy(bus, opt) { const s = await up(); const { WebSocketServer } = await import('ws'), { session } = await import('../lib/session.js'), h = new Hub(bus, { grace: 300, beat: 400, ...opt }), w = new WebSocketServer({ server: s }); w.on('connection', (x, q) => h.open(x, session(q), new URL(q.url, 'http://x').searchParams.get('resume'))); stops.push(() => { h.stop(); for (const c of w.clients) c.terminate(); s.close(); }); return { port: s.address().port, h }; }
const buses = { memory: async () => { const shared = { subs: new Map(), hash: new Map() }; return [new MemoryBus(shared), new MemoryBus(shared)]; } };
if (process.env.TEST_DATABASE_URL) buses.postgres = async () => { const b = [await PostgresBus.open(process.env.TEST_DATABASE_URL), await PostgresBus.open(process.env.TEST_DATABASE_URL)]; stops.push(() => b.forEach(x => x.close())); return b; };
for (const [kind, make] of Object.entries(buses)) test('two copies of the server act as one, ' + kind, async () => {
  const [b1, b2] = await make(), A = await copy(b1), B = await copy(b2), L = 'lobby', R = 'race-' + (kind === 'postgres' ? 'abcd' : 'wxyz');
  const a = await new Driver(A.port, 'u1').hi(), b = await new Driver(B.port, 'u2').hi(); a.say({ t: 'join', r: L, p: { n: 'Ada', c: 1 } }); await wait(80); b.say({ t: 'join', r: L, p: { n: 'Bo<b>', c: 2 } }); await wait(120);
  assert.equal(a.rooms[L][b.id].n, 'Bob', 'names are cleaned, and seen across copies'); assert.equal(b.rooms[L][a.id].n, 'Ada');
  a.say({ t: 'join', r: R, p: { n: 'Ada', h: true, cfg: { t: 2 } } }); await wait(80); b.say({ t: 'join', r: R, p: { n: 'Bo', h: true, cfg: { t: 5 }, race: { id: 'cheat' } } }); await wait(120);
  assert.deepEqual(a.rooms[R][b.id], { n: 'Bo' }, 'a second host is refused'); assert.equal(b.rooms[R][a.id].cfg.t, 2); b.say({ t: 'set', r: R, p: { race: { id: 'cheat' }, s: { id: 'q', a: [1] } } }); a.say({ t: 'set', r: R, p: { s: { id: 'q', a: [7] } } }); await wait(120);
  assert.equal(a.rooms[R][b.id].race, undefined); assert.deepEqual(a.rooms[R][b.id].s.a, [1]); assert.deepEqual(b.rooms[R][a.id].s.a, [7]);
  const a2 = await new Driver(B.port, 'u1', a.resume).hi(); assert.equal(a2.id, a.id, 'same driver after a swap to the other copy'); a2.say({ t: 'join', r: L, p: { n: 'Ada' } }); a2.say({ t: 'join', r: R, p: { n: 'Ada', h: true, cfg: { t: 3 } } }); await wait(600);
  assert.equal(a.ws.readyState, 3, 'the old connection is dropped'); assert.ok(!b.log.some(m => m.t === 'bye'), 'nobody saw them leave'); assert.equal(b.rooms[R][a.id].cfg.t, 3);
  const thief = await new Driver(A.port, 'u9', a2.resume).hi(); assert.notEqual(thief.id, a.id, 'another account cannot take over a seat');
  a2.ws.terminate(); await wait(150); assert.ok(b.rooms[L][a.id], 'a short drop is forgiven'); await wait(500); assert.equal(b.rooms[L][a.id], undefined); assert.equal(b.rooms[R][a.id], undefined);
  await wait(1300); assert.equal(Object.keys(b.rooms[L]).includes(b.id), true, 'heartbeats keep people listed'); b.say({ t: 'set', r: R, p: { h: true, cfg: { t: 1 } } }); await wait(60); assert.equal(B.h.rooms.get(R).peers.get(b.id).p.h, true, 'someone else can host now');
});
test('positions are bundled between servers', async () => {
  const shared = { subs: new Map(), hash: new Map() }, b1 = new MemoryBus(shared); let sent = 0; const pub = b1.publish.bind(b1); b1.publish = (c, m) => { if (m.includes('"many"')) sent++; return pub(c, m); };
  const A = await copy(b1), B = await copy(new MemoryBus(shared)), ps = [await new Driver(A.port, 'm1').hi(), await new Driver(A.port, 'm2').hi(), await new Driver(A.port, 'm3').hi()], far = await new Driver(B.port, 'm4').hi(), R = 'race-mmmm'; for (const p of [...ps, far]) { p.say({ t: 'join', r: R, p: { n: 'x' } }); await wait(40); }
  for (let i = 1; i <= 20; i++) { for (const p of ps) p.say({ t: 'set', r: R, p: { s: { a: [i] } } }); await wait(50); } await wait(200);
  for (const p of ps) assert.deepEqual(far.rooms[R][p.id].s.a, [20]); assert.ok(sent <= 13, sent + ' messages for 60 updates');
});
test('everyone who joins at the same moment is seen, on any copy', async () => {
  for (let k = 0; k < 6; k++) { const shared = { subs: new Map(), hash: new Map() }, slow = () => { const b = new MemoryBus(shared); for (const f of ['put', 'publish', 'subscribe', 'all']) { const g = b[f].bind(b); b[f] = async (...x) => { await wait(Math.random() * 60); const v = await g(...x); await wait(Math.random() * 60); return v; }; } return b; }, cs = await Promise.all([0, 1, 2, 3].map(() => copy(slow(), { beat: 60000 }))), ps = await Promise.all(cs.map((c, i) => new Driver(c.port, 's' + i).hi()));
    for (const p of ps) p.say({ t: 'join', r: 'lobby', p: { n: 'x' } }); await wait(700); for (const p of ps) assert.equal(Object.keys(p.rooms.lobby).length, 4); }
});
if (process.env.TEST_DATABASE_URL) test('a lost database connection heals', async () => {
  const b1 = await PostgresBus.open(process.env.TEST_DATABASE_URL), b2 = await PostgresBus.open(process.env.TEST_DATABASE_URL), A = await copy(b1, { beat: 2000 }), B = await copy(b2, { beat: 2000 }), R = 'race-heal'; stops.push(() => { b1.close(); b2.close(); });
  const a = await new Driver(A.port, 'h1').hi(); a.say({ t: 'join', r: R, p: { n: 'Ada' } }); await wait(200); const cut = await b1.pool.query("select pg_terminate_backend(pid) from pg_stat_activity where query ilike 'listen%' and pid <> pg_backend_pid()"); assert.ok(cut.rowCount >= 1);
  const b = await new Driver(B.port, 'h2').hi(); b.say({ t: 'join', r: R, p: { n: 'Bo' } }); await wait(1500); assert.equal(a.rooms[R][b.id]?.n, 'Bo', 'the join during the gap is found'); b.say({ t: 'set', r: R, p: { s: { a: [9] } } }); await wait(300); assert.deepEqual(a.rooms[R][b.id].s.a, [9]);
});
test('the live connection needs a session and our own page', async () => {
  const s = await up(); const { ready } = attach(s); stops.push(async () => { (await ready()).stop(); s.close(); }); const p = s.address().port, tryIt = headers => new Promise(ok => { const w = new WebSocket(`ws://localhost:${p}/api/ws`, { headers }); w.on('open', () => { ok(101); w.terminate(); }); w.on('unexpected-response', (q, r) => ok(r.statusCode)); w.on('error', () => {}); });
  assert.equal(await tryIt({ origin: 'http://localhost:' + p }), 401); assert.equal(await tryIt({ origin: 'https://evil.example', cookie: cookieFor('u') }), 403); assert.equal(await tryIt({ origin: 'http://localhost:' + p, cookie: cookieFor('u') }), 101);
});
test('floods and junk are shrugged off', async () => {
  const A = await copy(new MemoryBus()), a = await new Driver(A.port, 'f1').hi(), b = await new Driver(A.port, 'f2').hi(); for (const d of [a, b]) d.say({ t: 'join', r: 'lobby', p: { n: 'x' } }); await wait(60); for (const j of ['{', 'null', '[]', '{"t":"join","r":"../etc"}', '{"t":"set","r":"lobby","p":{"__proto__":{"z":1},"evil":1}}']) a.ws.send(j);
  const n = b.log.length; for (let i = 0; i < 250; i++) a.say({ t: 'set', r: 'lobby', p: { c: i } }); await wait(200); assert.ok(b.log.length - n < 130, 'rate limited'); assert.equal(a.ws.readyState, 1); assert.equal(b.rooms.lobby[a.id].evil, undefined); assert.equal({}.z, undefined);
});
