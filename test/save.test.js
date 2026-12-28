import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm'; import http from 'node:http';
process.env.SESSION_SECRET ||= 'x'.repeat(40); delete process.env.DATABASE_URL;
const { default: api } = await import('../api/save.js'), { newSession } = await import('../lib/session.js'), { MemorySaves, PostgresSaves } = await import('../lib/saves.js');
const box = { module: {}, setTimeout, clearTimeout, console }; vm.runInNewContext(fs.readFileSync(new URL('../public/cloud.js', import.meta.url), 'utf8'), box); const { cloudSaves } = box.module.exports;
const server = http.createServer(api); await new Promise(r => server.listen(0, r)); const base = 'http://localhost:' + server.address().port; test.after(() => server.close());
const career = o => ({ v: 1, era: 0, coins: 0, gears: 600, globes: 0, bolts: 0, runs: 0, best: 0, open: 0, owned: [11], paints: [], guns: ['mini'], gun: 'mini', car: 11, stars: {}, up: {}, run: null, ...o }), clone = v => JSON.parse(JSON.stringify(v));
let line = {}; // what goes wrong on the way
function device(who, start = {}) { // one phone, signed in as someone
  const mem = {}, store = { get: (k, d) => mem[k] === undefined ? d : clone(mem[k]), set: (k, v) => { mem[k] = clone(v); } }, D = { mem, who, save: { career: career(start), laps: {}, me: { name: 'A' }, taught: 0, school: 0, chain: 0 }, busy: false, lost: 0 };
  D.C = cloudSaves({ read: () => clone(D.save), write: v => { D.save = clone(v); delete D.save.dev; }, fresh: () => ({ career: career({}), laps: {}, me: { name: 'new' }, taught: 0, school: 0, chain: 0 }), busy: () => D.busy, told() {}, gone() { D.lost++; } }, store,
    async o => { if (D.offline) throw new Error('offline'); const r = await fetch(base + '/api/save', { ...o, headers: { ...o.headers, origin: base, cookie: newSession({ id: D.who, name: 'N' }).split(';')[0] } }); if (D.deaf) throw new Error('answer lost'); return r; });
  D.on = async () => { await D.C.start(); return D; }; D.off = () => D.C.stop(); return D; }
const c = d => d.save.career;
test('a new phone gets the garage back, and a guest’s progress is kept when they sign in', async () => {
  const a = await device('p1', { coins: 500, owned: [11, 3], stars: { s0a: 2 } }).on(); assert.equal(a.C.state, 'saved'); const b = await device('p1').on(); assert.equal(c(b).coins, 500); assert.deepEqual([...c(b).owned], [11, 3]);
  const g = await device('p1', { coins: 900, owned: [11, 7], stars: { s0a: 1, s0b: 3 } }).on(); assert.equal(c(g).coins, 900); assert.deepEqual([...c(g).owned].sort(), [11, 3, 7].sort()); assert.deepEqual({ ...c(g).stars }, { s0a: 2, s0b: 3 }); [a, b, g].forEach(d => d.off()); });
test('two phones used apart: what each earned and spent adds up once', async () => {
  const a = await device('p2', { coins: 1000 }).on(), b = await device('p2').on(); c(a).coins += 300; c(b).coins -= 400; c(b).owned.push(5); await a.C.flush(); await b.C.flush(); await a.C.start(); await b.C.start();
  for (const d of [a, b]) { assert.equal(c(d).coins, 900); assert.ok(c(d).owned.includes(5)); d.off(); } });
test('lost answers never double the coins', async () => {
  const a = await device('p3', { coins: 100 }).on(), b = await device('p3').on(); c(a).coins = 150; a.deaf = true; await a.C.flush(); a.deaf = false; c(a).coins = 180; await b.C.start(); assert.equal(c(b).coins, 150); c(b).coins += 20; await b.C.flush(); await a.C.flush(); await a.C.start(); assert.equal(c(a).coins, 200); await b.C.start(); assert.equal(c(b).coins, 200); a.off(); b.off(); });
test('two accounts on one phone never mix', async () => {
  const d = await device('p4', { coins: 700, owned: [11, 9] }).on(); c(d).coins = 750; d.off(); d.who = 'p5'; await d.C.start(); assert.equal(c(d).coins, 0); assert.deepEqual([...c(d).owned], [11]); c(d).coins = 40; await d.C.flush(); d.off(); d.who = 'p4'; await d.C.start(); assert.equal(c(d).coins, 750); const e = await device('p5').on(); assert.equal(c(e).coins, 40); d.off(); e.off(); });
test('start over wins over an older phone, and deleting is final everywhere', async () => {
  const a = await device('p6', { coins: 800, owned: [11, 2] }).on(), b = await device('p6').on(); a.save.career = career({ era: 1 }); await a.C.flush(); c(b).coins += 50; await b.C.flush(); await b.C.start(); assert.equal(c(b).coins, 0); assert.deepEqual([...c(b).owned], [11]);
  await a.C.erase(); await b.C.start(); assert.equal(b.lost, 1); assert.equal(b.C.on, false); const n = await device('p6').on(); assert.equal(c(n).coins, 0); [a, b, n].forEach(d => d.off()); });
test('the server refuses strangers, foreign pages, junk and huge saves', async () => {
  const k = newSession({ id: 'p7', name: 'N' }).split(';')[0], go = (method, h, b) => fetch(base + '/api/save', { method, headers: { 'content-type': 'application/json', ...h }, body: b }).then(r => r.status), ok = { cookie: k, origin: base };
  assert.equal(await go('GET', {}), 401); assert.equal(await go('PUT', { cookie: k, origin: 'https://evil.example' }, '{}'), 403); assert.equal(await go('DELETE', { cookie: k }), 403); assert.equal(await go('PUT', ok, 'nope'), 400); assert.equal(await go('PUT', ok, '{"base":0,"data":[]}'), 400); assert.equal(await go('PUT', ok, 'null'), 400); assert.equal(await go('POST', ok, '{}'), 405);
  assert.equal(await go('PUT', ok, JSON.stringify({ base: 0, data: { career: {}, x: 'y'.repeat(70000) } })), 400); });
for (const [name, make] of [['memory', async () => new MemorySaves()], ['postgres', async () => PostgresSaves.open(process.env.TEST_DATABASE_URL)]]) test('versions, ' + name, { skip: name === 'postgres' && !process.env.TEST_DATABASE_URL }, async () => {
  const s = await make(), id = 't' + Date.now(); assert.equal(await s.get(id), null); assert.equal(await s.put(id, 0, '{"a":1}'), 1); assert.equal(await s.put(id, 0, '{}'), null); assert.deepEqual((await Promise.all([1, 2, 3].map(i => s.put(id, 1, `{"a":${i}}`)))).filter(Boolean), [2]); assert.equal((await s.get(id)).n, 2); await s.drop(id); assert.equal(await s.get(id), null); await s.close?.(); });
