'use strict';
{
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const fmt = s => s > 0 ? Math.floor(s / 60) + ':' + (s % 60).toFixed(2).padStart(5, '0') : '-:--.--';
const ord = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('riviera.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('riviera.' + k, JSON.stringify(v)); } catch {} if (!/^(cloud|kept|device|ghost|paced)/.test(k)) CLOUD?.soon(); } };
let CLOUD = null; // progress in the player's Google account, on our own site
const prefs = Object.assign({ name: 'Driver ' + (10 + Math.floor(Math.random() * 89)), color: Math.floor(Math.random() * 8), kit: 1, driver: 0, track: 0, laps: 2, bots: 5, level: 1, mute: false, music: 2, effects: 3, voice: 1, gfx: 0 }, store.get('prefs', {}));
const save = () => store.set('prefs', prefs);
const LEVELS = [{ name: 'Easy', pace: .84, corner: .68 }, { name: 'Medium', pace: .93, corner: .8 }, { name: 'Hard', pace: 1, corner: .92 }];
const BOT_NAMES = ['Marlow', 'Okoro', 'Bianchi', 'Sato', 'Lindqvist', 'Reyes', 'Dubois', 'Haddad'];
const touch = matchMedia('(pointer:coarse)').matches;

if (store.get('paced', 0) < 2) { prefs.gfx = 0; prefs.laps = 2; prefs.track = 0; save(); store.set('paced', 2); } if (store.get('paced', 0) < 3) { prefs.gfx = 0; save(); store.set('paced', 3); } if (store.get('paced', 0) < 4) { prefs.gfx = 3; save(); store.set('paced', 4); } if (store.get('paced', 0) < 5) { if (prefs.gfx === 3) prefs.gfx = 0; save(); store.set('paced', 5); } // graphics levels were reworked: start again from Auto
// ---- renderer
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); }
catch { $('panel').replaceChildren(el('h1', '', 'This game needs WebGL'), el('p', '', 'Turn on hardware acceleration in your browser settings, then reload the page.')); throw new Error('no WebGL'); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap; /* softened in cascades.js */ renderer.setScissorTest(true);
const scene = new THREE.Scene(), hemi = new THREE.HemisphereLight('#ffffff', '#b9a98a', .5), sun = new THREE.DirectionalLight('#fff', .9);
scene.add(hemi, sun, sun.target); const cascades = new Cascades(scene, sun, touch ? 1024 : 2048); hemi.color.set('#d6e4ff'); hemi.groundColor.set('#a8977c');
let garage = null; const film3 = new Film(renderer), ripples = new Ripples(renderer);
// Four levels of quality: 0 everything, 1 lighter effects, 2 the fast version of every surface,
// 3 also skips the film effects. On Auto the game times this machine while loading and picks the best
// level that is comfortably quick; if a race still runs late it lowers the resolution, then the level.
const pace = { sum: 0, n: 0, good: 0, stuck: 0, scale: 1, best: 3, cost: 0 };
let fastNow = false; const quicken = o => o.traverse(m => { const a = m.material; if (!a || !/^Mesh(Standard|Physical|Lambert)/.test(a.type) || !!a.defines?.FAST === fastNow) return; a.defines = { ...a.defines }; if (fastNow) a.defines.FAST = 1; else delete a.defines.FAST; a.needsUpdate = true; });
function graphics() { const g = prefs.gfx; tier(g === 1 ? 0 : g === 3 ? 2 : g === 2 ? 3 : pace.best); }
// The picture is at least 1080 lines on its short side on every device and setting
function sharpness() { const short = Math.min(TURN.w, TURN.h), lines = film3.tier || prefs.gfx === 2 ? 1080 : clamp(short * devicePixelRatio, 1080, 1440), pr = lines / short + 1e-4; if (Math.abs(renderer.getPixelRatio() - pr) > .001) { renderer.setPixelRatio(pr); return true; } }
// Below the lightest level there is one more, for entry-level phones and laptops: a 720-line picture,
// one soft shadow, and reflections and water that hardly ever refresh
function feather(on) { if (!!S.feather === on) return; S.feather = on; cascades.resize(on ? 512 : 1024); cascades.every = on ? [2, 9, 30] : [1, 4, 12]; if (sharpness()) layout(); }
function tier(t) {
  if (t < 3 && S.feather) feather(false);
  film3.tier = t; S.lite = t > 1; POM.on.value = t ? 0 : 1; POM.road.value = t > 1 ? 0 : t ? .6 : 1; film3.scale = pace.scale = prefs.gfx === 2 ? .47 : prefs.gfx === 0 && t === pace.best ? pace.first || 1 : 1; // Low draws the scene small and scales it up to the 1080-line picture
  pace.good = pace.stuck = pace.sum = pace.n = 0;
  cascades.resize(S.feather ? 512 : touch || t > 1 ? 1024 : 2048); cascades.every = S.feather ? [2, 9, 30] : [[1, 2, 5], [1, 2, 6], [1, 3, 8], [1, 4, 12]][t]; fastNow = t > 1; quicken(scene); if (ASSETS.scan) for (const n of ['t-road', 't-crack', 't-planks']) { const x = scanTex(n), k = t > 1 ? 2 : n === 't-crack' ? 4 : 8; if (x.anisotropy !== k) { x.anisotropy = k; x.needsUpdate = true; } } if (sharpness()) layout();
}
function keepPace(ms) { // running late: give up effects first, and resolution only when nothing else is left and it is really slow
  if (prefs.gfx === 1 || ms > 1000 || document.hidden) return; pace.sum += ms; pace.n++; if (pace.sum < 400) return; const avg = pace.sum / pace.n, t = film3.tier; pace.sum = pace.n = 0;
  const g = prefs.gfx, low = g === 2, floor = low ? S.feather ? .3 : .45 : g === 3 ? .75 : t > 2 ? .58 : .7, most = low ? S.feather ? .6 : .47 : 1; // Medium and Auto keep a sharp picture; only Low may go soft
  if (avg > 19.5) { pace.good = 0; if (g === 0 && t < 2) { if (avg > 45) return tier(2); if (++pace.stuck > 1) return tier(t + 1); } else if (pace.scale > floor) pace.scale = Math.max(floor, pace.scale - (avg > 28 ? .1 : .05)); else if (low && !S.feather && avg > 30) feather(true); else if (g === 0 && t === 2 && avg > 23 && ++pace.stuck > 2) { tier(3); pace.scale = .85; } else if (g === 0 && t === 3 && avg > 26 && ++pace.stuck > 3) pace.scale = Math.max(.42, pace.scale - .05); }
  else { pace.stuck = 0; if (avg < 17.4 && ++pace.good > 8) { pace.good = 4; pace.scale = Math.min(most, pace.scale + .03); } }
  film3.scale = pace.scale;
}
// Times whole pictures, waiting for the graphics card to finish each one
async function measure() {
  const gl = renderer.getContext(), px = new Uint8Array(4), one = () => { const a = performance.now(); paint(.0167, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - a; };
  for (let t = 3; t >= 0; t--) { tier(t); one(); await new Promise(f => setTimeout(f)); const v = []; for (let i = 0; i < 9 && !(i > 2 && v[0] > 60); i++) v.push(one()); v.sort((a, b) => a - b); const c = v[v.length >> 1]; if (t === 3) pace.cost = pace.spent = c; if (t < 3 && c > (t === 2 ? 19 : 8)) break; pace.best = t; pace.spent = c; if (c > (t === 3 ? 12 : 6)) break; } S.feather = false; graphics(); if (prefs.gfx === 2 && (DEVICE.rank < 1 || pace.cost > 13)) feather(true); if (prefs.gfx === 0) { const room = 11.5 / Math.max(1, pace.spent * 1.2); pace.first = pace.scale = film3.scale = clamp(Math.sqrt(room), pace.best > 2 ? .5 : .7, 1); } else if (prefs.gfx === 3) pace.scale = film3.scale = pace.cost > 16 ? .75 : 1;
  S.software = DEVICE.software; S.pace = pace;
}

// tyre smoke and skid marks, both ring buffers of instances
const D = new THREE.Object3D(), PUFFS = 90, SKIDS = 500, puffs = [], hide = new THREE.Matrix4().makeScale(0, 0, 0);
const puffMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.5, 1), new THREE.MeshLambertMaterial({ color: '#fff', transparent: true, opacity: .3, depthWrite: false }), PUFFS);
const skidMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(.34, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1b1f24', transparent: true, opacity: .32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), SKIDS);
let puffAt = 0, skidAt = 0; puffMesh.frustumCulled = skidMesh.frustumCulled = false; scene.add(puffMesh, skidMesh);
const clearFx = () => { film3.smoke.clear(); for (let i = 0; i < PUFFS; i++) { puffMesh.setMatrixAt(i, hide); puffs[i] = null; } for (let i = 0; i < SKIDS; i++) skidMesh.setMatrixAt(i, hide); skidMesh.instanceMatrix.needsUpdate = puffMesh.instanceMatrix.needsUpdate = true; };
const whiteC = new THREE.Color('#ffffff'); for (let i = 0; i < PUFFS; i++) puffMesh.setColorAt(i, whiteC);
const smokeAt = (c, side, back, o) => { const sx = Math.sin(c.yaw), cz = Math.cos(c.yaw); film3.smoke.add({ x: c.x - sx * back - cz * side, y: c.y + .28, z: c.z - cz * back + sx * side, ...o }); };
function effects(c, dt) {
  const near = S.views.some(v => (v.cam.position.x - c.x) ** 2 + (v.cam.position.z - c.z) ** 2 < 7000); if (c.dust) { c.dust = 0; if (near) for (let i = 0; i < 6; i++) { const a = i * 1.05; film3.smoke.add({ x: c.x + Math.sin(a), y: c.y + .3, z: c.z + Math.cos(a), vx: Math.sin(a) * 4 + c.vx * .3, vz: Math.cos(a) * 4 + c.vz * .3, r: .5, grow: 1.7, life: 1.1, a: .7, col: [.86, .82, .74] }); } }
  if (c.air || c.crash) { c.sk = null; return; }
  const v = Math.hypot(c.vx, c.vz), ang = v > 6 ? Math.abs(wrapAngle(c.yaw - Math.atan2(c.vx, c.vz))) : 0, slide = c.drift && ang > .1, off = c.grass && v > 12, water = !off && !c.br && v > 9 ? puddleAt(c.x, c.z) : 0;
  c.puff = (c.puff || 0) - dt;
  if (near && c.puff <= 0) {
    if (water > .3) { c.puff = .02; for (const s of [-1, 1]) smokeAt(c, s * 1, 1.1 + Math.random() * .8, { vx: c.vx * (.55 + Math.random() * .25) - Math.cos(c.yaw) * s * (2 + Math.random() * 4), vz: c.vz * (.55 + Math.random() * .25) + Math.sin(c.yaw) * s * (2 + Math.random() * 4), vy: 1.4 + Math.random() * 3, fall: 12, r: .22, grow: 1, life: .5, a: 1.5, col: [.8, .9, 1] }); }
    else if (off) { c.puff = .055; const g = DUST[TRACKS[S.track].id] || DUST[TRACKS[S.track].biome] || DUST.harbour; smokeAt(c, Math.random() < .5 ? -.9 : .9, 1.6, { vx: c.vx * .25, vz: c.vz * .25, r: .35, grow: 1.5, life: 1, a: .55, col: g }); }
    else if (slide) { const hard = smooth(.22, .62, ang) * smooth(16, 38, v); c.puff = lerp(.075, .022, hard); const s = (c.puffSide = -(c.puffSide || 1)); smokeAt(c, s * .85, 1.5, { vx: c.vx * (.5 + Math.random() * .22) - Math.cos(c.yaw) * s * 3.4, vz: c.vz * (.5 + Math.random() * .22) + Math.sin(c.yaw) * s * 3.4, vy: .5 + Math.random() * .7, r: .32 + hard * .2, grow: .95 + hard * 1.45, life: .9 + hard * 1.2, a: .5 + hard * .95 }); } // the harder the slide, the thicker the cloud
  }
  if (!slide || off) { c.sk = null; return; }
  const sx = Math.sin(c.yaw), cz = Math.cos(c.yaw), p = { x: c.x - sx * 1.3, z: c.z - cz * 1.3 }; if (!c.sk) { c.sk = p; return; }
  const dx = p.x - c.sk.x, dz = p.z - c.sk.z, d = Math.hypot(dx, dz); if (d < .8) return;
  if (d < 5) for (const s of [-1, 1]) { D.position.set((p.x + c.sk.x) / 2 - cz * s * .85, c.y + .035, (p.z + c.sk.z) / 2 + sx * s * .85); D.rotation.set(0, Math.atan2(dx, dz), 0); D.scale.set(1, 1, d * 1.08); D.updateMatrix(); skidMesh.setMatrixAt(skidAt, D.matrix); skidAt = (skidAt + 1) % SKIDS; }
  skidMesh.instanceMatrix.needsUpdate = true; c.sk = p;
}
const DUST = { harbour: [.72, .68, .5], port: [.78, .62, .48], dunes: [.86, .56, .36], canyon: [.82, .52, .42], alpine: [.95, .97, 1], glacier: [1, .95, .88] }; // the ground's own colour, by track or by kind of land
function stepPuffs(dt) { puffs.forEach((p, i) => { if (!p) return; p.t += dt; if (p.t > .9) { puffs[i] = null; puffMesh.setMatrixAt(i, hide); return; } D.position.set(p.x, p.y + p.t * 1.5, p.z); D.rotation.set(p.t, i, 0); D.scale.setScalar((.5 + p.t * 2.3) * (1 - p.t / .92)); D.updateMatrix(); puffMesh.setMatrixAt(i, D.matrix); }); puffMesh.instanceMatrix.needsUpdate = true; }

// ---- game state
const S = { mode: 'attract', cars: [], players: [], views: [], track: -1, laps: 3, clock: 0, go: 0, paused: false, over: false };
self.game = S;
let career = cleanSave(store.get('career', null)), event = null; const keepCareer = () => store.set('career', career);
let world, T, env, screen = 'home';
function loadTrack(i, gold = S.gold) {
  if (S.track === i && S.gold === gold && world) return; S.gold = gold; if (ASSETS.scan) timeOfDay(TRACKS[i].id, gold); S.bottles = []; if (S.bottleMesh) { scene.remove(S.bottleMesh); S.bottleMesh.children.forEach(m => m.material.dispose()); S.bottleMesh = null; } if (world) { scene.remove(world); disposeWorld(world); }
  S.track = i; cascades.lights.forEach(l => l.at.set(1e9, 0, 0)); const L = TRACKS[i].look; world = buildWorld(TRACKS[i]); T = TRACKS[i].t; S.T = T; scene.add(world); S.bottleMesh = bottleMesh(T.bottles.length); scene.add(S.bottleMesh); scene.fog = world.userData.fog; scene.background = new THREE.Color(L.fog); env?.dispose(); env = reflections(renderer, L); scene.environment = env.texture;
  sun.color.set(L.sun); sun.intensity = L.light; SUNLIGHT.value.set(L.sun); hemi.intensity = L.amb; hemi.color.set(gold ? '#a9bdf0' : '#d6e4ff'); hemi.groundColor.set(gold ? '#c08a5c' : '#a8977c'); renderer.setClearColor(L.fog); quicken(world); quicken(S.bottleMesh);
}
function clearCars() { relayEnd(); singleEnd(); for (const c of S.cars) { if (c.trail) { scene.remove(c.trail.mesh); c.trail.mesh.geometry.dispose(); c.trail.mesh.material.dispose(); } scene.remove(c.mesh); c.mesh.traverse(o => { if (o.isMesh) { if (o.material.map && !o.userData.keepMap) { o.material.map.dispose(); } o.material.dispose(); } }); } S.cars = []; if (S.ghost) { scene.remove(S.ghost.mesh); S.ghost = null; } }
function addCar(o, slot) { const c = newCar(o); placeOnGrid(c, T, slot); c.mesh = makeCar(c.color, c.num ?? slot + 1, false, c.kit ?? 0); scene.add(c.mesh); quicken(c.mesh); S.cars.push(c); if (M3D.has(c.kit ?? 0)) swapIn(c, slot); return c; }
// a rival's real model arrives after the start: put it on in place of the drawn body
function swapIn(c, slot) { const was = c.mesh, kit = c.kit ?? 0; M3D.need([kit]).then(() => { if (c.mesh !== was || !S.cars.includes(c) || !VEHICLES[kit].m3d) return; const m = makeCar(c.color, c.num ?? slot + 1, false, kit); m.position.copy(was.position); m.quaternion.copy(was.quaternion); m.visible = was.visible; scene.remove(was); scene.add(m); quicken(m); c.mesh = m; }); }
function botCar(i, slot, level, color) { const L = LEVELS[level], j = (i * 7919 % 13) / 13 - .5; return addCar({ kind: 'bot', id: 'b' + i, name: BOT_NAMES[i % 8], color, base: L.pace + j * .06, pace: L.pace, corner: L.corner + j * .05, lane: (i % 3 - 1) * 1.7, kit: (i * 5 + 3) % VEHICLES.length, daring: i % 2 === 0, showoff: i % 4 === 0 }, slot); }
const otherColors = used => { const free = COLORS.slice(0, 8).map((_, i) => i).filter(i => !used.includes(i)); return i => free[i % free.length]; };

const LEAD = 9.6; // seconds from the first picture to Go: a fade in and the name of the place, then the countdown
function opening(track) { // black, then the road appears with where you are and what you're racing for
  const o = $('opening'), b = $('place'), e = event, what = S.tut !== null && screen === 'home' && track === 0 && !e ? 'Driving school' : S.mode === 'trial' ? 'Time trial' : S.mode === 'online' ? 'Online race' : e && screen === 'gauntlet' ? 'Gauntlet, stage ' + e.season : e && (screen === 'event' || e.single) ? e.name : 'Race'; const word = el('strong'); [...TRACKS[track].name].forEach((ch, i) => { const q = el('em', '', ch === ' ' ? '\u00a0' : ch); q.style.setProperty('--i', i); word.append(q); }); word.setAttribute('aria-label', TRACKS[track].name); b.replaceChildren(el('small', '', TRACKS[track].note), word, el('span', '', what), el('u')); document.body.classList.add('opens');
  o.classList.remove('on'); o.hidden = false; void o.offsetWidth; requestAnimationFrame(() => requestAnimationFrame(() => o.classList.add('on'))); // starts once the first picture is really there
}
function countShow(k) { const o = $('big'); o.replaceChildren(el('b', '', k ? String(k) : 'GO'), el('i'), el('i')); o.className = k ? 'n' + k : 'go'; o.hidden = false; void o.offsetWidth; o.classList.add('on'); clearTimeout(countShow.t); countShow.t = setTimeout(() => { o.hidden = true; }, 950); }
// Shot 0 sweeps round the place's landmark, 1 runs low along the grid, 2 circles your car, 3 swings in behind
// for the countdown. A tap, Space or Enter jumps to the countdown.
const CUTS = [3.7, 5.2, 6.9], TALL = { eiffel: 150, tokyoTower: 140, bigben: 100, pyramids: 84, colosseum: 44, burj: 220, sail: 108, empire: 165, liberty: 84, christ: 112, theatre: 46, pagoda: 55 };
function openShot(v) { // true while the opening owns the camera
  const t = S.clock + LEAD, shot = t < CUTS[0] ? 0 : t < CUTS[1] ? 1 : t < CUTS[2] ? 2 : 3, o = $('opening'), c = v.car, cam = v.cam; if (S.clock > -1) return false;
  if (v.cut !== shot) { v.cut = shot; o.dataset.shot = shot; if (shot) { P(shot === 3 ? 'riser' : 'whoosh', shot === 3 ? .5 : .55); if (shot === 2) P('start', .6); if (shot === 3) SOUND.say('v_ready', 4, .3); } if (shot === 2) { const V = VEHICLES[c.kit], b = $('who'), l = el('canvas'); l.width = l.height = 256; BADGE[V.id](l.getContext('2d')); b.replaceChildren(l, el('small', '', c.name), el('b', '', V.name)); } }
  if (shot === 3) return false; const u = shot ? (t - CUTS[shot - 1]) / (CUTS[shot] - CUTS[shot - 1]) : t / CUTS[0], e = u * u * (3 - 2 * u); let fov = 50;
  if (shot === 0) { const m = world.userData.marks?.[0], B = T.bridge;
    if (m) { const h = TALL[m.kind] || 80, r = LAND[m.kind].r + Math.max(70, h * .95), a = Math.atan2(T.x[0] - m.x, T.z[0] - m.z) - .55 + e * .75; cam.position.set(m.x + Math.sin(a) * r, m.y + h * (.95 - e * .3) + 14, m.z + Math.cos(a) * r); cam.lookAt(m.x, m.y + h * .42, m.z); }
    else if (B) { const p = trackPoint(T, B.a + 10 + e * 40, 62 - e * 14), q = trackPoint(T, B.a + 78, 0); cam.position.set(p.x, p.y + 34 - e * 12, p.z); cam.lookAt(q.x, q.y + 16, q.z); }
    else { const p = trackPoint(T, 95 - e * 45, 26 - e * 14), q = trackPoint(T, -6, 0); cam.position.set(p.x, p.y + 46 - e * 30, p.z); cam.lookAt(q.x, q.y + 2, q.z); } }
  else if (shot === 1) { const far = Math.max(...S.cars.map(o => (o.prog - c.prog) * T.step), 8), p = trackPoint(T, c.prog + (far + 7 - e * (far + 1)) / T.step, 7.6), q = trackPoint(T, c.prog + (far + 7 - e * (far + 1) - 9) / T.step, -1); cam.position.set(p.x, p.y + .75, p.z); cam.lookAt(q.x, q.y + .8, q.z); fov = 46; }
  else { const a = c.yaw + .95 - e * 1.5; cam.position.set(c.x + Math.sin(a) * 5.6, c.y + .72 + e * .35, c.z + Math.cos(a) * 5.6); cam.lookAt(c.x, c.y + .62, c.z); fov = 40; }
  cam.fov = fov * (cam.aspect < .9 ? 1.3 : 1); cam.updateProjectionMatrix(); return true;
}
function skipOpening() { if (racing() && S.mode !== 'online' && S.clock < -3.7 && S.clock > -LEAD + .6) S.clock = -3.65; }
addEventListener('pointerdown', skipOpening); addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'Enter') skipOpening(); });
function openingEnds() { if (document.body.classList.contains('opens') && (S.clock > -2.2 || !racing())) document.body.classList.remove('opens'); const o = $('opening'); if (!o.hidden && (S.clock > -1.9 || !racing())) o.hidden = true; }
// which races run at golden hour: every fourth level and each rival's in Career, every other Gauntlet stage, and Time trial by choice
const goldenEvent = e => !!e && (e.gaunt ? e.n % 2 === 1 || e.season % 2 === 0 : e.boss || e.n % 4 === 3 || /[bd]$/.test(e.id));
const goldenNow = mode => mode === 'online' || screen === 'lobby' ? [...String(NET.code || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 3 === 0 : event && (mode === 'race' || screen === 'event') ? goldenEvent(event) : mode === 'trial' || screen === 'trial' ? !!prefs.gold : mode === 'attract' ? S.gold ?? true : !!prefs.gold;
function begin(mode, track, laps) {
  if (mode !== 'attract') event && (event.at = 0); setTimeout(tidyCars, 1500); // cars nobody is driving hand back their memory
  loadTrack(track, goldenNow(mode)); S.bottles = newBottles(T); poseBottles(S.bottleMesh, S.bottles); clearCars(); if (S.propMesh) { scene.remove(S.propMesh); S.propMesh.children.forEach(m => m.material.dispose()); } S.props = newProps(T); S.propMesh = propMeshes(S.props); poseProps(S.propMesh); scene.add(S.propMesh); quicken(S.propMesh); clearFx(); Object.assign(S, { mode, laps, clock: -LEAD, paused: false, over: false, beep: 4, rec: [], online: null, menu: false, career: null, tut: null });
  $('results').hidden = $('pause').hidden = true; document.body.classList.toggle('racing', mode !== 'attract'); document.body.classList.toggle('clean', !prefs.full); document.body.classList.toggle('onelap', laps < 2 || laps > 50); document.body.classList.toggle('timed', mode === 'trial' || event?.kind === 'time' && mode === 'race'); if (mode !== 'attract') { document.activeElement?.blur?.(); final = false; SOUND.stop(.3); P('reveal', .8, { wait: .15 }); opening(track); SOUND.ahead(nextSong(mode)); SOUND.pace(1); }
}
const SHOW = ['arms', 'vr', 'event', 'gauntlet', 'trial', 'online', 'lobby'];
// A race on land that has not finished downloading waits for it, with a word on screen; only the last thing asked for runs
let held = 0; function hold(track, then, need = true) { const id = ASSETS.scan ? TRACKS[track]?.biome : null, mine = [prefs.kit, career.car], cars = !need || !ASSETS.scan || M3D.ready && !mine.some(M3D.has); if ((!id || landReady(id)) && cars) return false; const me = ++held, b = $('fetch'); b.hidden = false; const go = () => { if (me !== held) return; b.hidden = true; then(); }; Promise.all([id && !landReady(id) ? ASSETS.land(id).catch(() => ASSETS.land(id)) : 0, need ? M3D.need(mine) : 0]).then(go, go); return true; } // also waits for the real car models
function startAttract(track = prefs.track) { if (hold(track, () => startAttract(track), false)) return; S.showroom = SHOW.includes(screen); if (S.showroom) return showroom(track); begin('attract', track, 99); for (let i = 0; i < 6; i++) botCar(i, i, 1, i); S.clock = 0; S.players = []; setViews([S.cars[2]]); drawMenu(); }
function showroom(track = S.track) { // your car on the start line, camera circling
  if (hold(track, () => showroom(track), false)) return;
  begin('attract', track, 99); S.clock = 0; S.players = []; const c = addCar({ kind: 'show', id: 'show', name: '', color: prefs.color, kit: screen === 'online' || screen === 'lobby' ? prefs.kit : career.car }, 0), p = trackPoint(T, 5, 0); Object.assign(c, { x: p.x, y: p.y, gy: p.y, z: p.z, yaw: p.yaw + .5, st: .55, idx: 5, prog: 5 });
  setViews([c]); drawMenu();
}
function startRace() { // a plain race against bots: no menu leads here, the tests drive with it
  if (hold(prefs.track, startRace)) return;
  begin('race', prefs.track, prefs.laps); const pick = otherColors([prefs.color]), n = Math.min(prefs.bots, 7); for (let i = 0; i < n; i++) botCar(i, i, prefs.level, pick(i));
  S.players = [addCar({ kind: 'human', id: 'p1', name: prefs.name, color: prefs.color, kit: prefs.kit }, n)]; setViews(S.players);
}
function startEvent() { // a career race: this season's bots, your career car, and a tally of what the event counts
  if (hold(event.track, startEvent)) return;
  const e = event, q = e.q || SEASONS[e.season], solo = e.kind === 'time', foe = e.need?.length > 1 ? e.need.find(i => i !== career.car) : null, team = e.gaunt ? lineup(career) : null; if (team) career.car = team[0]; const n = solo ? 0 : e.bots; begin('race', e.track, e.laps); S.career = { e, goals: eventGoals(e), drift: 0, ko: 0, next: 46, left: n + 1, lead: 0 };
  const pool = VEHICLES.map((_, i) => i).filter(i => RANK[CLASS(VEHICLES[i])] >= RANK[e.cls] && RANK[CLASS(VEHICLES[i])] <= RANK[e.cls] + 1), pick = otherColors([prefs.color]);
  for (let i = 0; i < n; i++) { const boss = e.boss && i === n - 1, j = (i * 7919 % 13) / 13 - .5; addCar({ kind: 'bot', id: 'b' + i, name: boss || n === 1 ? q.rival : BOT_NAMES.filter(b => b !== q.rival)[i % 7], color: pick(i), base: q.pace + j * .05 + (boss ? .025 : 0), pace: q.pace, corner: q.corner + j * .05 + (boss ? .03 : 0), lane: (i % 3 - 1) * 1.7, kit: foe !== null && n === 1 ? foe : boss ? pool.reduce((a, b) => RATING(VEHICLES[a]) > RATING(VEHICLES[b]) ? a : b) : pool[(i * 5 + e.season * 3) % pool.length], daring: i % 2 === 0, showoff: i % 4 === 0 }, i); }
  S.players = [addCar({ kind: 'human', id: 'p1', name: prefs.name, color: prefs.color, kit: career.car, spec: ASSETS.car ? tuned(career.car, upOf(career, career.car)) : null }, n)]; if (e.gaunt) { career.run.live = true; rest(career, career.car); keepCareer(); relayReady(S.players[0], team); } if (e.kind === 'knock' || e.over) S.players[0].nitro = 1; for (const c of S.cars) if (c.kind === 'bot') c.chase = 1; setViews(S.players); S.views[0].hud?.classList.toggle('noplace', solo);
}
// the relay: every car in the line-up is built before the start, then swapped in on the move
function relayReady(c, team) { const m = team.map((i, k) => k ? makeCar(c.color, 1, false, i) : c.mesh); m.forEach((q, k) => { if (k) { q.visible = false; scene.add(q); quicken(q); } }); S.relay = { team, m, at: 0, next: RELAY }; try { m.forEach(q => { q.visible = true; }); renderer.compile(scene, S.views[0]?.cam || new THREE.PerspectiveCamera()); } catch {} m.forEach((q, k) => { q.visible = !k; }); }
function relayTick() {
  const R = S.relay, c = S.players[0]; if (!R || !c || S.over || c.finish) return; const gone = c.prog * T.step, left = R.next - gone, box = $('relay'), nx = (R.at + 1) % R.team.length; box.hidden = S.clock < 0; if (frames % 6 === 0) { box.firstChild.textContent = VEHICLES[R.team[nx]].name; box.lastChild.textContent = Math.max(0, Math.round(left / 10) * 10) + ' m'; }
  if (left > 0 || c.crash) return; R.next += RELAY; R.at = nx; const i = R.team[nx], was = c.mesh; c.mesh = R.m[nx]; c.mesh.position.copy(was.position); c.mesh.quaternion.copy(was.quaternion); was.visible = false; c.mesh.visible = true; c.kit = i; c.spec = ASSETS.car ? tuned(i, upOf(career, i)) : null; c.safe = Math.max(c.safe || 0, 1.2); c.nitro = Math.min(1, c.nitro + .35); rest(career, i);
  flash(0, VEHICLES[i].name, 1.5); P('reveal', .7); P('hit', .8); const f = $('swap'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
}
function relayEnd() { const R = S.relay; if (!R) return; $('relay').hidden = true; for (const m of R.m) if (!S.cars.some(c => c.mesh === m)) { scene.remove(m); m.traverse(o => { if (o.isMesh) o.material.dispose(); }); } S.relay = null; }
// ---- weapon mode and virtual reality: single races outside the career
function armsHear(what, c, x, n) { // sound and score for shots, hits and wrecks
  const me = S.players[0], d = Math.hypot(c.x - me.x, c.z - me.z), v = clamp(1 - d / 130, 0, 1); if (what === 'fire') { if (v > .05) P(x.snd[0], x.snd[1] * v * v, { rate: x.snd[2] * (.95 + Math.random() * .1), gap: .05 }); return; }
  if (what === 'hit') { if (v > .05) P('plate', .7 * v, { gap: .06 }); if (x === me) { S.arms.points += n; hitMark(n); } if (c === me) { const h = $('hurt'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); } return; }
  P('boom', .9 * Math.max(.25, v)); if (x === me) { S.arms.points += 50; S.arms.kills++; flash(0, c.name + ' destroyed  +50', 1.4); SOUND.say('v_down', 3); } else if (c === me) flash(0, x.name + ' got you', 1.4);
}
function hitMark(n) { const m = $('mark'); m.classList.remove('on'); void m.offsetWidth; m.classList.add('on'); }
function armsHud() { const c = S.players[0], box = $('arms'); box.hidden = !S.arms || S.clock < 0 || S.over; if (box.hidden || frames % 4) return; const w = c.arm, t = ARMS.target(c, S.cars), q = box.children; q[0].firstChild.style.width = Math.max(0, c.hp) + '%'; q[1].textContent = w.name; q[2].textContent = c.clip >= 1 ? '▮'.repeat(Math.min(c.clip, 12)) : 'Reloading'; q[3].textContent = Math.round(S.arms.points).toLocaleString();
  const f = $('foe'); f.hidden = !t; if (t) { f.firstChild.textContent = t.name; f.lastChild.firstChild.style.width = t.hp + '%'; } }
function startSingle(kind) { // kind: 'arms' or 'vr'
  const cls = CLASS(VEHICLES[career.car]), lvl = RANK[cls]; event = { id: kind, single: kind, kind: 'race', name: kind === 'arms' ? 'Weapon mode' : 'Virtual reality', track: prefs.track, laps: 1, bots: kind === 'arms' ? 6 : 5, cls, season: 0, stars: 1, goals: [1], q: { pace: .97 + lvl * .025, corner: .84 + lvl * .03, rival: 'Okoro' } }; startEvent(); S.tilt = kind === 'vr'; document.body.classList.toggle('tilt', S.tilt); document.body.classList.toggle('armed', kind === 'arms'); TILT.zero = clamp(TILT.raw, -.3, .3);
  if (kind === 'arms') { const mine = WEAPONS.findIndex(w => w.id === career.gun); S.arms = { points: 0, kills: 0 }; S.cars.forEach((c, i) => { c.arm = c.kind === 'human' ? WEAPONS[mine] : WEAPONS[Math.max(0, mine - (i % 3))]; c.chase = 1; }); ARMS.start(scene, S.cars); quicken(scene); }
}
function singleEnd() { if (S.arms) ARMS.stop(); S.arms = null; S.tilt = false; document.body.classList.remove('tilt', 'armed'); $('arms').hidden = $('foe').hidden = true; }
function singleResults() {
  const c = S.players[0], k = S.career.e.single, card = el('div', 'card prize'), rows = el('div', 'rows'), line = (a, b) => { const x = el('div'); x.append(el('span', '', a), b); rows.append(x); }, pay = Math.round((400 + RANK[S.career.e.cls] * 450) * [1.6, 1.1, .8, .5, .35, .25, .2][Math.min(6, c.place - 1)] / 10) * 10, gears = Math.round(pay * .35 / 10) * 10; career.coins += pay; career.gears += gears;
  card.append(el('h2', '', c.place === 1 ? 'You won' : 'You finished ' + ord(c.place))); if (k === 'arms') { const pts = Math.round(S.arms.points) + [150, 100, 60, 30, 20, 10, 0][Math.min(6, c.place - 1)]; career.bolts += pts; card.append(el('p', 'did', S.arms.kills + (S.arms.kills === 1 ? ' car' : ' cars') + ' destroyed')); line('Weapon points', coinTag(pts, 'bolt')); const nx = WEAPONS.find(w => !career.guns.includes(w.id)); if (nx) card.append(el('p', 'note', career.bolts >= nx.cost ? 'You can afford the ' + nx.name.toLowerCase() + '.' : (nx.cost - career.bolts).toLocaleString() + ' more points for the ' + nx.name.toLowerCase() + '.')); }
  line('Car coins', coinTag(pay)); line('Upgrade coins', coinTag(gears, 'gear')); keepCareer(); card.append(rows, btn('Race again', () => { S.over = false; startSingle(k); }, 'main'), btn(k === 'arms' ? 'Weapons' : 'Back', () => { S.over = false; screen = k; startAttract(); })); card.tabIndex = -1; $('results').replaceChildren(card); fanfare(c.place === 1 ? 3 : c.place < 4 ? 1 : 0); P('coins', .8, { wait: .6 });
}
function armsScreen() {
  const out = [head('Weapon mode', () => go('home'))], list = el('div', 'guns'), pay = el('div', 'pay'); pay.append(coinTag(career.bolts, 'bolt'), el('span', '', 'weapon points')); out.push(el('p', 'hint', 'Race with a gun on the roof. Every hit earns weapon points, and points buy bigger guns. Super nitro shields you from most damage.'), pay);
  for (const w of WEAPONS) { const own = career.guns.includes(w.id), b = btn('', () => { if (!own) { if (career.bolts < w.cost) return P('deny', .6); career.bolts -= w.cost; career.guns.push(w.id); P('coins', .8); } career.gun = w.id; keepCareer(); P(w.snd[0], w.snd[1], { rate: w.snd[2], wait: own ? 0 : .5 }); drawMenu(); }, (career.gun === w.id ? 'on' : '') + (own ? '' : career.bolts < w.cost ? ' locked' : '')), t = el('span'), bar = el('i'), u = el('u'); u.style.width = Math.round(Math.min(1, w.hurt * (w.spread || 1) / 85) * 100) + '%'; u.style.background = w.tint; bar.append(u); t.append(el('b', '', w.name), el('small', '', w.note), bar); b.append(t, own ? el('em', '', career.gun === w.id ? 'On your car' : 'Yours') : coinTag(w.cost, 'bolt')); b.setAttribute('aria-pressed', career.gun === w.id); list.append(b); }
  out.push(field('Your weapons. The bar shows damage', list), field('Your car', carCard('arms')), trackPick(prefs.track, setTrack), btn('Start', () => startSingle('arms'), 'main')); return out;
}
function vrScreen() {
  const note = el('p', 'note'); note.textContent = touch ? 'Hold the phone sideways like a steering wheel. How you hold it at the start counts as straight ahead.' : 'This mode is made for phones: open the game on one to steer by tilting. Here, the arrow keys still steer.';
  return [head('Virtual reality', () => go('home')), el('p', 'hint', 'Your phone is the steering wheel. Tilt left and right to steer; nitro, drift and brake sit in the middle.'), note, field('Your car', carCard('vr')), trackPick(prefs.track, setTrack), btn('Start', async () => { const ok = await askTilt(); if (touch && !ok) { note.textContent = 'Your phone didn’t allow motion access. Turn it on in the browser’s settings for this site, then press Start again.'; return; } startSingle('vr'); setTimeout(() => { if (S.tilt && touch && !TILT.live) { S.tilt = false; document.body.classList.remove('tilt'); flash(0, 'No tilt sensor found. Use the arrows', 3); } else TILT.zero = clamp(TILT.raw, -.3, .3); }, 2600); }, 'main')];
}
const scoreOf = (C, c) => ({ duel: c.finish && c.place === 1 ? Math.max(1, Math.round(C.lead)) : 0, race: c.finish ? c.place : 0, out: c.place || 0, drift: C.drift, stunt: c.points, knock: C.ko, time: c.finish })[C.e.kind];
function careerTick(dt) { // counts, and in an elimination sends the last car home
  const C = S.career, c = S.players[0]; if (!C || S.over) return; relayTick(); if (S.clock < 0) return; if (C.e.kind === 'duel' && !c.finish) { const o = S.cars.find(q => q !== c); C.lead = (c.prog - o.prog) * T.step; } if (c.drift && Math.abs(c.ang) > .15 && !c.finish) C.drift += Math.abs(c.f) * dt; C.ko = c.ko || 0; if ((C.e.kind === 'knock' || C.e.over) && !c.nm) c.nitro = Math.min(1, c.nitro + dt * .13);
  if (C.e.kind === 'out' && S.clock > C.next) { C.next += 16; const o = order().filter(q => !q.finish), l = o[o.length - 1]; C.left--; if (l === c) { c.place = C.left + 1; c.finish = S.clock; flash(0, 'Eliminated', 3); P('deny', .9); P('punch', .8); endEvent(); return; } l.gone = true; flash(0, l.name + ' is out', 1.6); P('cam', .6); P('swish', .6); if (C.left === 1) { c.place = 1; c.finish = S.clock; flash(0, 'Last one standing', 3); endEvent(); } }
}
function endEvent() { S.over = true; setTimeout(() => { if (S.over) showResults(); }, 1500); }
function goalText() { const C = S.career, c = S.players[0], k = C.e.kind, g = C.goals, live = { drift: C.drift, stunt: c.points, knock: C.ko }[k]; if (C.e.gaunt && !S.over && (k === 'race' || S.clock < 0)) return C.e.name + ': ' + stageGoal(C.e); if (C.e.single) return ''; if (k === 'race') return ''; if (k === 'duel') return S.over || S.clock < 0 ? '' : (C.lead >= 0 ? '+' : '') + Math.round(C.lead) + ' m'; if (k === 'time') { const n = g.filter(v => S.clock <= v).length; return n ? '★'.repeat(n) + '  under ' + fmt(g[n - 1]).slice(0, -3) : 'Out of time for stars'; } if (k === 'out') return S.over ? '' : 'Last car out in ' + Math.max(0, Math.ceil(C.next - Math.max(0, S.clock))) + ' s'; const n = starsFor(C.e, live), to = g[Math.min(n, 2)]; return '★'.repeat(n) + '☆'.repeat(3 - n) + '  ' + Math.floor(live).toLocaleString() + ' / ' + to.toLocaleString() + { drift: ' m', stunt: '', knock: ' knocked out' }[k]; }
// ---- driving school: every new driver starts here
const KEY = (a, b) => touch ? b : a, LESSONS = [
  { t: 'Steer', d: KEY('Press the left and right arrows, or A and D', 'Hold the arrows under your left thumb'), k: KEY(['←', '→'], ['◀', '▶']), go: (c, q, dt) => { q.v += Math.abs(c.st) > .35 ? dt : 0; return q.v / 2.2; } },
  { t: 'Drift', d: KEY('While steering, tap Shift. Keep steering into the bend', 'While steering, tap Drift. Keep steering into the bend'), k: KEY(['← →', 'Shift'], ['▶', 'Drift']), go: (c, q, dt) => { if (c.drift) q.v += Math.abs(c.f) * dt; return q.v / 45; } },
  { t: 'Grab nitro', d: 'Drive through a glowing blue bottle to fill your tank', k: [], go: (c, q) => { q.p ??= c.picked || 0; return (c.picked || 0) > q.p ? 1 : 0; } },
  { t: 'Nitro', d: KEY('Press Space once and let it burn', 'Tap Nitro once and let it burn'), k: KEY(['Space'], ['Nitro']), before: c => { c.nitro = 1; }, go: (c, q, dt) => { if (c.nitro < .1 && !c.nm) c.nitro = 1; if (c.nm) q.v += dt; return q.v / .9; } },
  { t: 'Super nitro', d: KEY('Press Space, then Space again while it burns. Nothing can wreck you', 'Tap Nitro, then tap it again while it burns. Nothing can wreck you'), k: KEY(['Space', 'Space'], ['Nitro', 'Nitro']), before: c => { c.nitro = 1; c.nm = 0; }, go: (c, q, dt) => { if (c.nitro < .1 && !c.nm) c.nitro = 1; if (c.nm === 2) q.v += dt; return q.v / .7; } },
  { t: 'Fly', d: KEY('Hit a ramp. In the air, press S for a backflip', 'Hit a ramp. In the air, tap Brake for a backflip'), k: KEY(['S'], ['Brake']), go: c => c.air && c.airT > .35 ? 1 : 0 } ];
function startTutorial() {
  if (hold(0, startTutorial)) return;
  event = null; begin('race', 0, 99); S.tut = { i: 0, v: 0, done: 0 }; S.players = [addCar({ kind: 'human', id: 'p1', name: prefs.name, color: prefs.color, kit: career.car }, 0)]; setViews(S.players); S.views[0].hud?.classList.add('noplace'); store.set('taught', 1);
}
function lessonCard() { const Q = S.tut, l = LESSONS[Q.i], b = S.views[0]?.q?.('lesson'); if (!b) return; const keysRow = el('div', 'lk'); l.k.forEach(k => keysRow.append(el('kbd', '', k))); const bar = el('i'); bar.append(el('u')); b.replaceChildren(el('small', '', 'Lesson ' + (Q.i + 1) + ' of ' + LESSONS.length), el('b', '', l.t), el('p', '', l.d), keysRow, bar, btn('Skip lesson', () => nextLesson(true)), btn('Skip all', () => { S.tut.i = LESSONS.length - 1; nextLesson(true); })); }
function nextLesson(skipped) { const Q = S.tut; if (!Q || S.over) return; if (!skipped) { P('cheer', .5); flash(0, ['Nice', 'Smooth', 'Got it', 'Fast', 'Unstoppable', 'Perfect'][Q.i], 1.2); } Object.assign(Q, { i: Q.i + 1, v: 0, p: undefined, wait: skipped ? 0 : 1.1 }); if (Q.i >= LESSONS.length) { S.over = true; S.views[0].q('lesson').hidden = true; setTimeout(() => { if (S.tut) lessonsDone(); }, skipped ? 100 : 1300); return; } LESSONS[Q.i].before?.(S.players[0]); lessonCard(); }
function lessonTick(dt) { const Q = S.tut, c = S.players[0]; if (!Q || S.over || S.clock < 1) return; if (!Q.shown) { Q.shown = 1; S.views[0].q('lesson').hidden = false; lessonCard(); } if (Q.wait > 0) { Q.wait -= dt; return; } const f = clamp(LESSONS[Q.i].go(c, Q, dt), 0, 1), u = S.views[0]?.q?.('lesson')?.querySelector('u'); if (u) u.style.transform = `scaleX(${f})`; if (f >= 1) nextLesson(); }
function lessonsDone() { const first = !store.get('school', 0), card = el('div', 'card prize'); if (first) { store.set('school', 1); career.coins += 1000; keepCareer(); } card.append(el('h2', '', 'You’re ready to race'), el('p', 'did', first ? '1,000 coins to get you started' : 'Lessons finished'), el('p', 'hint', 'Win stars in Career to earn coins, buy cars from class D up to class S, and take your whole garage into the Gauntlet once you own four.')); const leave = s => { S.over = false; S.tut = null; screen = s; startAttract(); }; card.append(btn('Start your career', () => leave('career'), 'main'), btn('Main menu', () => leave('home'))); card.tabIndex = -1; $('results').replaceChildren(card); $('results').hidden = false; card.focus(); fanfare(3); if (first) P('coins', .8, { wait: .6 }); }
const newcomer = () => !store.get('taught', 0) && !career.runs && career.owned.length < 2 && !store.get('ghost4.harbour', null);
function startTrial() {
  if (hold(prefs.track, startTrial)) return;
  begin('trial', prefs.track, 1e6); S.players = [addCar({ kind: 'human', id: 'p1', name: prefs.name, color: prefs.color, kit: career.car }, 0)]; S.players[0].nitro = 0;
  const g = store.get('ghost4.' + TRACKS[S.track].id, null); S.best = g?.t || 0; if (g?.p) { S.ghost = { ...g, mesh: makeCar(3, 0, true, career.car) }; scene.add(S.ghost.mesh); }
  setViews(S.players);
}
function startOnline(r) {
  if (hold(r.cfg.t, () => startOnline(r))) return;
  begin('online', r.cfg.t, r.cfg.l); S.online = { id: r.id, host: r.host, start: performance.now(), sent: 0, seen: {} };
  const ps = Object.fromEntries(netPeers().map(p => [p.id, p])), used = r.grid.map(id => ps[id]?.color ?? 0), pick = otherColors(used), mine = r.host === netMe().id; S.players = [];
  r.grid.forEach((id, i) => { const p = ps[id], me = p?.me, c = addCar({ kind: me ? 'human' : 'remote', id, name: p?.name || 'Driver', color: p?.color ?? 0, kit: p?.kit ?? 0 }, r.bots + i); if (!p) c.gone = true; if (me) S.players = [c]; });
  for (let i = 0; i < r.bots; i++) { const c = botCar(i, i, r.cfg.d, pick(i)); if (!mine) c.kind = 'remote'; }
  setViews(S.players);
}
function netFrame() {
  const o = S.online, now = performance.now(); if (!NET.room) return;
  const ps = NET.room.peers(), left = new Map(ps.map(p => [p.peer, p.presence]));
  for (const c of S.cars) if (c.kind === 'remote' && !/^b\d$/.test(c.id)) {
    const p = left.get(c.id);
    if (!p) { if (!c.finish) c.gone = true; continue; }
    if (p.s && p.s !== o.seen[c.id] && p.s.id === o.id) { o.seen[c.id] = p.s; unpack(c, p.s.a, T); }
  }
  const h = left.get(o.host), hostIsMe = S.players[0].id === o.host;
  if (!hostIsMe) for (const c of S.cars) if (/^b\d$/.test(c.id)) { if (!h) { if (!c.finish) c.gone = true; } }
  if (!hostIsMe && h?.b && h.b !== o.seen.b && h.b.id === o.id && Array.isArray(h.b.a)) { o.seen.b = h.b; S.cars.filter(c => /^b\d$/.test(c.id)).forEach((c, i) => unpack(c, h.b.a[i], T)); }
  if (now - o.sent > 55) { o.sent = now; const patch = { s: { id: o.id, a: pack(S.players[0]) } }; if (hostIsMe) { const b = S.cars.filter(c => c.kind === 'bot'); if (b.length) patch.b = { id: o.id, a: b.map(pack) }; } quiet(NET.room.presence(patch)); }
}

// ---- input
const keys = {}, KEYSETS = { solo: { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], drift: ['ShiftLeft', 'ShiftRight'], nitro: ['Space', 'KeyN'], fire: ['KeyF', 'ControlLeft', 'KeyE'] } };
const racing = () => S.mode !== 'attract';
addEventListener('keydown', e => {
  if (e.target.matches?.('input')) return;
  if (racing() && !e.metaKey && !e.ctrlKey) {
    if (!S.over && !S.paused && /^(Arrow|Space|Slash|Shift|Key[WASDN]|Period|Enter)/.test(e.code)) e.preventDefault();
    if (!e.repeat) { if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); if (e.code === 'KeyR' && S.clock > 0 && !S.paused) S.players.forEach(c => !c.finish && respawn(c, T)); if (e.code === 'KeyC') { S.far = !S.far; P('cam', .5); } if (e.code === 'KeyM') toggleMute(); }
  }
  if (e.code === 'KeyM' && !e.repeat) toggleMute();
  keys[e.code] = true; audioStart();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (racing() && !S.over && S.mode !== 'online' && !S.paused && S.clock > 0) togglePause(); });
const tp = { left: 0, right: 0, brake: 0, drift: 0, nitro: 0, fire: 0 };
document.querySelectorAll('#touch button').forEach(b => { const k = b.dataset.k, set = v => e => { e.preventDefault(); tp[k] = v; b.classList.toggle('on', !!v); if (v) audioStart(); }; b.addEventListener('pointerdown', set(1)); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, set(0)); b.addEventListener('contextmenu', e => e.preventDefault()); });
// Virtual reality mode: the phone is the steering wheel. Gravity's direction across the screen gives the angle,
// and reads the same whichever way round the phone is held.
const TILT = { live: false, steer: 0, zero: 0, raw: 0, seen: 0 };
addEventListener('devicemotion', e => { const a = e.accelerationIncludingGravity; if (!a || a.x === null) return; if (Math.hypot(a.x, a.y) < 2.5 || Math.abs(a.x) < .4) return; TILT.seen = performance.now(); TILT.live = true; const q = Math.atan(a.y / a.x); TILT.raw = lerp(TILT.raw, q, .35); const d = TILT.raw - TILT.zero, m = Math.max(0, Math.abs(d) - .035) / .42; TILT.steer = clamp(Math.sign(d) * m, -1, 1); });
// the phone's back button in the Android app: pause a race, step back a page, or say there is nowhere left to go
self.driftBack = () => { if (racing() && !S.over) { togglePause(); return true; } if (!$('results').hidden) return true; const b = panel.querySelector('.back'); if (b && !intro.isConnected) { b.click(); return true; } return false; };
async function askTilt() { if (self.DriftApp) return true; try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) return await DeviceMotionEvent.requestPermission() === 'granted'; } catch { return false; } return typeof DeviceMotionEvent !== 'undefined'; }
function pads() { try { return [...navigator.getGamepads()].filter(p => p && p.connected); } catch { return []; } }
function humanInput(i) {
  const K = KEYSETS.solo, on = k => K[k].some(c => keys[c]) ? 1 : 0;
  const r = { gas: on('up'), brake: on('down'), steer: on('right') - on('left'), drift: on('drift'), nitro: on('nitro'), fire: on('fire') };
  const g = pads(), p = g[0];
  if (p) { const b = k => p.buttons[k]?.value || 0, x = p.axes[0] || 0; r.gas = Math.max(r.gas, b(7)); r.brake = Math.max(r.brake, b(6)); if (Math.abs(x) > .12) r.steer = x; r.steer += (b(15) > .5) - (b(14) > .5); r.drift ||= b(5) > .5 || b(1) > .5; r.nitro ||= b(0) > .5 || b(2) > .5; r.fire ||= b(3) > .5 || b(4) > .5; }
  r.fire ||= tp.fire; if (S.tilt && TILT.live) r.steer += TILT.steer;
  if (touch) { r.steer += tp.right - tp.left; r.brake = Math.max(r.brake, tp.brake); if (!r.brake && !tp.brake) r.gas = 1; r.drift ||= tp.drift; r.nitro ||= tp.nitro; }
  r.gas = r.brake > .3 ? 0 : 1; r.steer = clamp(r.steer, -1, 1); return r; // the gas is always on
}

// ---- simulation
const IDLE = { gas: 0, brake: 1, steer: 0, drift: 0, nitro: 0 };
function step(dt) {
  const go = S.clock >= 0, humans = S.players.filter(c => !c.finish), lead = S.mode === 'attract' || !humans.length || S.mode === 'online' ? undefined : Math.max(...humans.map(c => c.prog));
  for (const c of S.cars) {
    if (c.gone || c.kind === 'show') continue;
    if (c.kind === 'remote') { if (go) stepRemote(c, dt, T); continue; }
    if (!go) { c.f = 0; continue; }
    if (c.finish && !c.cool) { c.cool = 1; c.base = .6; c.corner = .6; c.lane = 3; }
    slipstream(c, S.cars, T);
    const inp = c.kind === 'human' && !c.finish ? humanInput(S.players.indexOf(c)) : botInput(c, S.cars, T, c.finish ? undefined : lead);
    if (c.finish) { c.pace = .6; inp.nitro = 0; }
    if (S.arms) { if (c.kind === 'human' && !c.finish) { if (inp.fire) ARMS.fire(c, S.cars, armsHear); } else if (c.kind === 'bot' && !c.finish) ARMS.think(c, S.cars, dt, armsHear); }
    stepCar(c, inp, dt, T);
    if (c.prog >= (c.laps + 1) * T.n) lapDone(c);
    const fwd = c.vx * T.tx[c.idx] + c.vz * T.tz[c.idx]; c.wrong = fwd < -4 ? c.wrong + dt : 0;
  }
  if (S.arms && go) ARMS.step(dt, S.cars, T, armsHear); collide(S.cars); if (go) { stepBottles(S.bottles, S.cars, dt); stepProps(S.props, S.cars, dt, T); }
}
function lapDone(c) {
  const t = S.clock - c.lapStart; c.laps++; c.lapStart = S.clock; if (c.finish) return; c.lapTimes.push(t); // already home: don't touch the result
  if (c.kind !== 'human') { if (c.laps >= S.laps) c.finish = S.clock; return; }
  const id = TRACKS[S.track].id, i = S.players.indexOf(c), rec = store.get('best4.' + id, 0);
  if (!rec || t < rec) { store.set('best4.' + id, r2(t)); }
  if (S.mode === 'trial') {
    if (!S.best || t < S.best) { S.best = t; const g = { t: r2(t), p: S.rec }; store.set('ghost4.' + id, g); if (S.ghost) scene.remove(S.ghost.mesh); S.ghost = { ...g, mesh: makeCar(3, 0, true, career.car) }; scene.add(S.ghost.mesh); flash(i, 'New best lap'); P('got', .6); }
    else flash(i, '+' + (t - S.best).toFixed(2)); S.rec = []; return;
  }
  if (c.laps >= S.laps) { c.finish = S.clock; c.place = order().indexOf(c) + 1; { const near = S.cars.filter(o => o !== c && !o.gone).map(o => Math.abs((o.finish || S.clock + (S.laps * T.n - o.prog) * T.step / Math.max(20, o.f)) - c.finish)).sort((a, b) => a - b)[0]; flash(i, near < .35 ? 'Photo finish! ' + ord(c.place) : 'Finished ' + ord(c.place), 3); } if (S.career) SOUND.stop(.6); else if (S.players.every(p => p.finish)) fanfare(S.players.length > 1 || c.place === 1 ? 3 : c.place < 4 ? 1 : 0); else P('cheer', .8); if (S.players.every(p => p.finish)) { S.over = true; setTimeout(() => { if (S.over) showResults(); }, 1400); } }
  else { flash(i, c.laps === S.laps - 1 ? 'Final lap' : 'Lap ' + (c.laps + 1)); P('whoosh', .5); }
}
const order = () => S.cars.filter(c => !c.gone || c.finish).sort((a, b) => a.finish && b.finish ? a.finish - b.finish : a.finish ? -1 : b.finish ? 1 : b.prog - a.prog);

// ---- cameras and HUD
function ready() { if (!S.views[0]) return; const all = []; scene.traverse(o => { if (o.isLOD) o.children.forEach(k => { all.push([k, k.visible]); k.visible = true; }); }); renderer.compile(scene, S.views[0].cam); all.forEach(([k, v]) => { k.visible = v; }); } // build every program before the lights go out, not during the race
function setViews(cars) {
  $('huds').replaceChildren();
  S.views = cars.map((car, i) => {
    const cam = new THREE.PerspectiveCamera(62, 1, .4, 2100); cam.layers.enable(1); const v = { car, cam, yaw: car.yaw, fov: 62, shake: 0, t: i * 9 };
    if (racing()) { const h = $('hud').content.firstElementChild.cloneNode(true); $('huds').append(h); v.hud = h; v.q = k => h.querySelector('.' + k); v.q('ltotal').textContent = S.mode === 'trial' || S.laps > 50 ? '' : '/' + S.laps; h.classList.toggle('trial', S.mode === 'trial'); v.map = v.q('map'); }
    return v;
  });
  $('huds').dataset.n = S.views.length; layout(); mapInit();
  if (racing()) ready();
}
function flash(i, text, secs = 1.6) { const v = S.views[i]; if (!v?.hud) return; const f = v.q('flash'); f.textContent = text; f.classList.add('on'); clearTimeout(v.ft); v.ft = setTimeout(() => f.classList.remove('on'), secs * 1000); }
function layout() {
  sharpness(); const W = TURN.w, H = TURN.h, key = [W, H, renderer.getPixelRatio()].join(); if (key !== S.size) { S.size = key; renderer.setSize(W, H, false); } /* resizing wipes the picture, so only when needed */ const n = S.views.length, side = W > H * 1.25; $('huds').classList.toggle('side', side);
  S.views.forEach((v, i) => { v.r = n < 2 ? [0, 0, W, H] : side ? [i * W / 2, 0, W / 2, H] : [0, i ? 0 : H / 2, W, H / 2];
    const p = { width: $('panel').offsetWidth, height: $('panel').offsetHeight }; v.cam.clearViewOffset(); v.cam.aspect = v.r[2] / v.r[3];
    if (!racing()) { if (panel.dataset.screen === 'home' || panel.dataset.screen === 'career') v.cam.setViewOffset(W, H, W > 800 ? -W * .1 : 0, W > 800 ? H * .04 : H * .2, W, H); else if (W > 800) v.cam.setViewOffset(W, H, -p.width / 2, 0, W, H); else v.cam.setViewOffset(W, H, 0, p.height / 2, W, H); } });
}
addEventListener('resize', layout);
let mapInfo; function mapInit() { const p = trackPath(T); mapInfo = { path: new Path2D(p.d), box: p.box }; }
function drawMap(v) {
  const c = v.map, x = c.getContext('2d'), [bx, by, bw, bh] = mapInfo.box, K = Math.max(bw, bh) / 560, s = Math.min(c.width / bw, c.height / bh); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
  x.setTransform(s, 0, 0, s, (c.width - bw * s) / 2 - bx * s, (c.height - bh * s) / 2 - by * s); x.lineJoin = 'round'; x.strokeStyle = 'rgba(8,38,44,.75)'; x.lineWidth = 30 * K; x.stroke(mapInfo.path); if (T.unders.length) { x.strokeStyle = '#ffd23c'; x.lineWidth = 9 * K; for (const u of T.unders) { x.beginPath(); for (let j = 0; j <= U.n; j += 6) { const p = trackPoint(T, u.a + j, underD(u, j) * 1.5); j ? x.lineTo(-p.x, -p.z) : x.moveTo(-p.x, -p.z); } x.stroke(); } } x.strokeStyle = '#fff'; x.lineWidth = 13 * K; x.stroke(mapInfo.path);
  x.fillStyle = '#5cc0ff'; for (const b of S.bottles) if (b.wait <= 0) { x.beginPath(); x.arc(-b.x, -b.z, 7 * K, 0, 7); x.fill(); }
  for (const o of [...S.cars].sort((a, b) => (a === v.car) - (b === v.car))) { if (o.gone) continue; const me = o === v.car; x.beginPath(); x.arc(-o.x, -o.z, (me ? 21 : 14) * K, 0, 7); x.fillStyle = COLORS[o.color]; x.fill(); x.lineWidth = (me ? 7 : 4) * K; x.strokeStyle = me ? '#08262c' : 'rgba(8,38,44,.8)'; x.stroke(); }
}
// the running tally down the right: how far, how long, how many
// Risky driving pays. Near misses, overtakes, slipstreams, long drifts, big air and knockdowns link into
// a chain; each link refills some nitro and raises the multiplier. Wreck, and the chain is lost.
const LINK = { near: ['Near miss', 120], pass: ['Overtake', 150], slip: ['Slipstream', 90], drift: ['Long drift', 130], air: ['Big air', 160], ko: ['Knockdown', 250], brush: ['Close shave', 100] };
function link(v, k) { const c = v.car, Q = v.chain ||= { n: 0, till: 0, sum: 0 }; Q.n++; Q.till = 5; const x = Math.min(5, 1 + Math.floor(Q.n / 2)); if (x > (Q.x || 1)) P('got', .5, { rate: .8 + x * .14 }); Q.x = x; Q.sum += LINK[k][1] * x; Q.text = LINK[k][0]; c.nitro = Math.min(1, c.nitro + .035 + .012 * x); const b = v.q('combo'); b.hidden = !prefs.full && x < 2; b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); put(v.q('cx'), '×' + x); put(v.q('ct'), Q.text + '  ' + Q.sum.toLocaleString()); P('swish', .35, { rate: 1.2, gap: .1 }); }
function thrills(v, dt) {
  const c = v.car, Q = v.chain; if (!v.hud || S.clock < 1 || S.tut || c.kind !== 'human') return; if (c.finish) { if (Q?.n) endChain(v); return; } const m = v.saw ||= { cars: new Map(), solid: new Map(), pos: 0, slip: 0, drift: 0, air: 0, ko: 0 }, now = S.clock, sx = Math.sin(c.yaw), cz = Math.cos(c.yaw);
  if (c.crash) { if (Q?.n) { Q.n = Q.sum = 0; Q.x = 1; Q.till = 0; v.q('combo').hidden = true; } m.drift = m.air = 0; return; } const fast = Math.abs(c.f) > 32;
  if (fast && !c.air) { for (const o of S.cars) { if (o === c || o.gone || o.crash) continue; const dx = o.x - c.x, dz = o.z - c.z; if (dx * dx + dz * dz > 40) continue; const along = dx * sx + dz * cz, side = Math.abs(dx * cz - dz * sx), rel = Math.hypot(c.vx - o.vx, c.vz - o.vz); if (Math.abs(along) < 2.6 && side > 1.9 && side < 3.3 && rel > 7 && c.bump < .15 && now - (m.cars.get(o) ?? -9) > 3) { m.cars.set(o, now); link(v, 'near'); } }
    for (const o of T.solids) { const p = o.at; if (!p) continue; const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz); if (d < o.r + 2.5 && d > o.r + .9 && Math.abs(dx * sx + dz * cz) < 1.4 && c.bump < .15 && now - (m.solid.get(o) ?? -9) > 5) { m.solid.set(o, now); link(v, 'brush'); } } }
  const pos = (S.ord ||= order()).indexOf(c) + 1; if (S.mode !== 'trial' && now > 4) { if (m.pos && pos < m.pos && fast) link(v, 'pass'); if (m.pos && pos > m.pos && now - (m.told || -9) > 6) { const by = S.ord[pos - 2]; if (by && !by.finish) { m.told = now; if (prefs.full) flash(S.players.indexOf(c), by.name + ' passed you', 1.2); } } } m.pos = pos;
  m.slip = c.slip > .5 ? m.slip + dt : 0; if (m.slip > 1.1) { m.slip = -2; link(v, 'slip'); } if (c.drift && Math.abs(c.ang) > .15) { m.drift += Math.abs(c.f) * dt; if (m.drift > 90) { m.drift = 0; link(v, 'drift'); } } else m.drift = 0; if (c.air) { m.air += dt; if (m.air > 1.1 && !m.flew) { m.flew = 1; link(v, 'air'); } } else m.air = m.flew = 0; if ((c.ko || 0) > m.ko) { m.ko = c.ko; link(v, 'ko'); }
  if (Q?.n) { Q.till -= dt; v.q('combo').lastChild.firstChild.style.transform = `scaleX(${Math.max(0, Q.till / 5)})`; if (Q.till <= 0) endChain(v); }
  if (frames % 6 === 0) { const L = S.ord, i = L.indexOf(c), say = (o, k) => o && !o.finish && !o.gone && S.mode !== 'trial' ? o.name + '  ' + (Math.abs(o.prog - c.prog) * T.step / Math.max(18, Math.abs(c.f))).toFixed(1) + ' s' : ''; put(v.q('ga'), i > 0 ? say(L[i - 1]) : ''); put(v.q('gb'), say(L[i + 1])); }
}
function endChain(v) { const Q = v.chain, c = v.car; if (Q.sum > 400 && prefs.full) flash(S.players.indexOf(c), 'Chain  +' + Q.sum.toLocaleString(), 1.3); c.style = (c.style || 0) + Q.sum; if (Q.sum > (store.get('chain', 0))) store.set('chain', Q.sum); Object.assign(Q, { n: 0, sum: 0, x: 1, till: 0 }); v.q('combo').hidden = true; if (c.style) P('coins', .35); }
function feed(v, dt) {
  const c = v.car, F = v.feed ||= {}, now = S.clock; if (!v.hud || c.finish) return;
  const run = (k, on, add, text) => { const e = F[k] ||= { n: 0, till: -9 }; if (on) { if (now > e.till) e.n = 0; e.n += add; e.till = now + 1.7; e.text = text(e.n); } };
  if (c.kicked) { run('Drift boost', true, c.kicked, n => n.toFixed(1) + ' s'); c.kicked = 0; } run('Drift', c.drift && Math.abs(c.ang) > .15, Math.abs(c.f) * dt, n => n.toFixed(0) + ' m'); run('Super nitro', c.boost && c.nm === 2, Math.abs(c.f) * dt, n => n.toFixed(0) + ' m'); run('Nitro', c.boost && c.nm !== 2, Math.abs(c.f) * dt, n => n.toFixed(0) + ' m'); run('Air time', c.air, dt, n => n.toFixed(2) + ' s');
  if ((c.smashed || 0) > (v.sm || 0)) { run('Smashed', true, c.smashed - (v.sm || 0), n => 'x' + n); v.sm = c.smashed; } if ((c.picked || 0) > (v.pk || 0)) { run('Nitro pick-up', true, c.picked - (v.pk || 0), n => 'x' + n); v.pk = c.picked; }
  const rows = Object.entries(F).filter(([, e]) => now < e.till && e.n > .05).slice(0, 4), box = v.q('feed'); while (box.children.length < rows.length) { const d = el('div'); d.append(el('span'), el('b')); box.append(d); } while (box.children.length > rows.length) box.lastChild.remove();
  rows.forEach(([k, e], i) => { put(box.children[i].firstChild, k); put(box.children[i].lastChild, e.text); });
}
function tags(v, list) { // place numbers floating over the cars ahead
  const box = v.q('tags'), me = v.car; let k = 0; const w = v.r[2], h = v.r[3];
  const used = []; if (S.mode !== 'trial') list.map((c, i) => [Math.hypot(c.x - me.x, c.z - me.z), c, i]).sort((a, b) => a[0] - b[0]).forEach(([d, c, i]) => { if (c === me || c.gone) return; if (d > 150 || d < 7 || !prefs.full && (k || d > 90 || c.prog < me.prog)) return; V.set(c.x, c.y + 1.9, c.z).project(v.cam); if (V.z > 1 || Math.abs(V.x) > .95 || Math.abs(V.y) > .9) return; const px = (V.x * .5 + .5) * w; if (used.some(u => Math.abs(u - px) < 34)) return; used.push(px); /* nearest first, never on top of each other */ const n = box.children[k] || box.appendChild(el('span')); k++; put(n, String(i + 1)); n.style.transform = `translate(${((V.x * .5 + .5) * w).toFixed(1)}px,${((.5 - V.y * .5) * h).toFixed(1)}px) translate(-50%,-100%) scale(${clamp(26 / d, .45, 1.1).toFixed(2)})`; });
  while (box.children.length > k) box.lastChild.remove();
}
// Wrecked: the word in big red letters over a cracked screen, until the car is back on the road
function wreckScreen(i) {
  const v = S.views[i]; if (!v?.hud) return; const box = v.q('wreck'), cv = box.querySelector('canvas'), [, , w, h] = v.r, k = Math.min(1.5, devicePixelRatio), x = cv.getContext('2d'), R = Math.random; cv.width = w * k; cv.height = h * k; x.scale(k, k); x.lineCap = x.lineJoin = 'round';
  const cx = w * (.3 + R() * .4), cy = h * (.34 + R() * .3), far = Math.hypot(w, h), n = 17, rays = Array.from({ length: n }, (_, q) => { const a = (q + R() * .75) / n * 6.283, pts = [[cx, cy]]; let d = 0, b = a; while (d < far) { d += (14 + d * .22) * (.6 + R() * .8); b += (R() - .5) * .2; pts.push([cx + Math.cos(b) * d, cy + Math.sin(b) * d, d]); } return pts; });
  const line = (p, wd, c) => { x.strokeStyle = c; x.lineWidth = wd; x.beginPath(); p.forEach((q, j) => j ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); }, both = (p, wd) => { x.save(); x.translate(1.6, 2); line(p, wd * 1.5, 'rgba(0,0,0,.6)'); x.restore(); line(p, wd, 'rgba(255,255,255,.9)'); };
  rays.forEach((p, q) => { const o = rays[(q + 1) % n]; for (let j = 1; j < 8; j++) if (p[j + 1] && o[j + 1] && R() < .16 + .45 / j) { const s = [p[j], [(p[j][0] + o[j][0]) / 2 + (cx - p[j][0]) * .07, (p[j][1] + o[j][1]) / 2 + (cy - p[j][1]) * .07], o[j]]; if (R() < .5) { x.fillStyle = `rgba(255,255,255,${.04 + R() * .1})`; x.beginPath(); [...s, o[j + 1], p[j + 1]].forEach((u, m) => m ? x.lineTo(u[0], u[1]) : x.moveTo(u[0], u[1])); x.fill(); } both(s, 1.1); } both(p.slice(0, 5), 2.2); both(p, 1.2); if (R() < .6 && p[4]) { const a = Math.atan2(p[4][1] - cy, p[4][0] - cx) + (R() - .5) * 1.4, d = far * .22 * R() + 40; both([p[3], [p[3][0] + Math.cos(a) * d, p[3][1] + Math.sin(a) * d]], 1); } });
  x.fillStyle = 'rgba(255,255,255,.75)'; for (let q = 0; q < 26; q++) { const a = R() * 6.283, d = R() ** 2 * 34; x.beginPath(); x.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); x.lineTo(cx + Math.cos(a + .5) * (d + 9), cy + Math.sin(a + .5) * (d + 9)); x.lineTo(cx + Math.cos(a + .2) * (d + 14), cy + Math.sin(a + .2) * (d + 14)); x.fill(); }
  v.q('flash').classList.remove('on'); box.classList.remove('on'); void box.offsetWidth; box.classList.add('on'); smash();
}
function smash() { P('crash', 1); P('boom', .9); P('crunch', .7, { wait: .05 }); P('glass', .75, { wait: .1 }); P('shards', .5, { wait: .42, rate: .9 }); if (Math.random() < .35) SOUND.say('v_hurt', 14, .7); }
function ignite(n) { P('whoosh', n > 1 ? 1 : .8, { rate: n > 1 ? .75 : 1 }); P('power', n > 1 ? .9 : .6, { rate: n > 1 ? .8 : 1.2 }); if (n > 1) { P('punch', 1); SOUND.say('v_nitro', 12, .1); S.views.forEach(v => { if (v.car.nm === 2) v.shake = .16; }); } }
const put = (n, t) => { if (n.textContent !== t) n.textContent = t; };
function updateHud(v) {
  if (!v.hud) return; const c = v.car, ord_ = S.ord ||= order(), pos = c.finish ? c.place : ord_.indexOf(c) + 1, sp = ord(pos);
  if (!c.crash) v.q('wreck').classList.remove('on'); put(v.q('pos'), sp.slice(0, -2)); put(v.q('suf'), sp.slice(-2)); put(v.q('lap'), String(S.mode === 'trial' ? c.laps + 1 : Math.min(c.laps + 1, S.laps)));
  { const g = v.q('goal'), t = S.career ? goalText() : ''; if (g.hidden !== !t) g.hidden = !t; put(g, t); }
  put(v.q('spd'), String(Math.round(Math.abs(c.f) * 3.6))); put(v.q('time'), fmt(c.finish || Math.max(0, S.clock - (S.mode === 'trial' ? c.lapStart : 0)) || 1e-9));
  put(v.q('best'), S.mode === 'trial' ? 'Best ' + fmt(S.best) : c.lapTimes.length ? 'Last ' + fmt(c.lapTimes[c.lapTimes.length - 1]) : '');
  v.q('fill').style.strokeDasharray = (c.nitro * 100).toFixed(1) + ' 200'; tags(v, ord_); v.q('nitro').classList.toggle('hot', c.boost && c.nm !== 2); v.q('nitro').classList.toggle('super', c.boost && c.nm === 2); v.q('nitro').classList.toggle('charge', c.drift || c.slip > .3);
  v.q('wrong').hidden = c.wrong < 1.2 || !!c.finish; if (frames % 3 === 0) drawMap(v);
  const cd = v.q('count'), k = S.clock < 0 ? Math.ceil(-S.clock) : 0; put(cd, k > 3 || k < 1 ? S.clock >= 0 && S.clock < .9 ? 'Go' : '' : String(k)); cd.classList.toggle('go', S.clock >= 0);
}
const V = new THREE.Vector3(), SUN = new THREE.Vector3();
function camera(v, dt) {
  if (S.photo) { const [p, q, f] = S.photo; v.cam.position.set(...p); v.cam.fov = f; v.cam.lookAt(...q); v.cam.updateProjectionMatrix(); return; } // used to take the pictures on the career cards
  const c = v.car, sp = Math.max(0, c.f) / TOP; v.t += dt;
  if (S.showroom && !racing()) { const a = c.yaw + .62 + v.t * .3, wide = v.cam.aspect > 1; v.cam.position.set(c.x + Math.sin(a) * 6.4, c.y + 1.75 + Math.sin(v.t * .3) * .5, c.z + Math.cos(a) * 6.4); v.cam.fov = wide ? 42 : 58; v.cam.lookAt(c.x, c.y + .55, c.z); v.cam.updateProjectionMatrix(); return; }
  if (!racing()) { // menu backdrop: cut between trackside and chase shots
    const shot = Math.floor(v.t / 7) % 4; if (shot !== v.shot) { v.shot = shot; v.car = S.cars[(v.shot * 2 + 1) % S.cars.length]; const p = trackPoint(T, v.car.prog + 75, shot % 2 ? 11 : -11); v.spot = [p.x, p.y + 3.2, p.z]; }
    if (shot % 2 === 0) { const a = c.yaw + 2.55 + v.t * .05; v.cam.position.set(c.x + Math.sin(a) * 9.5, c.y + 3.7, c.z + Math.cos(a) * 9.5); } else v.cam.position.set(...v.spot);
    v.cam.fov = shot % 2 ? 34 : 50; v.cam.lookAt(c.x, c.y + .8, c.z); v.cam.updateProjectionMatrix(); return;
  }
  if (S.clock < 0 && openShot(v)) return;
  const going = Math.hypot(c.vx, c.vz) > 6 && c.f > 4, course = Math.atan2(c.vx, c.vz), lean = going ? wrapAngle(c.yaw - course) : 0, fly = c.air || c.crash, target = fly ? (Math.hypot(c.vx, c.vz) > 4 ? Math.atan2(c.vx, c.vz) : v.yaw) : going ? course + lean * .42 : c.yaw, intro = smooth(0, 1, clamp(-S.clock - .7, 0, 2) / 2);
  v.yaw = wrapAngle(v.yaw + wrapAngle(target - v.yaw) * Math.min(1, dt * 7.5)); v.tilt = lerp(v.tilt || 0, fly ? 0 : lean * .085, Math.min(1, dt * 5)); if (c.bump > .15) v.shake = Math.max(v.shake, c.bump);
  v.shake = Math.max(v.shake * Math.exp(-dt * 7), 0); const a = v.yaw + intro * 2.2, lift = v.lift = lerp(v.lift || 0, fly ? 1 : 0, Math.min(1, dt * 4)), d = (S.far ? 9.6 : 6.5) + Math.min(1.25, sp) * 1.1 + intro * 2 + lift * 2.2, h = (S.far ? 3.9 : 2.45) - intro * 1.2 + lift * .5, base = 63 + Math.min(1.25, sp) * 13, hold = Math.min(1, Math.tan(base * .00873) / Math.tan(Math.max(base, v.fov) * .00873)), /* as the view widens the camera moves in, so the car keeps its size and only the world stretches */ j = () => (Math.random() - .5) * v.shake * .7;
  v.h = v.h === undefined ? c.y : lerp(v.h, c.y, Math.min(1, dt * 9));
  v.cam.position.set(c.x - Math.sin(a) * d * hold + j(), v.h + h * (.35 + .65 * hold) + j(), c.z - Math.cos(a) * d * hold + j()); v.cam.lookAt(V.set(c.x + Math.sin(a) * 5 * (1 - intro), c.y + 1.2, c.z + Math.cos(a) * 5 * (1 - intro)));
  v.cam.rotateZ(v.tilt); v.fov = lerp(v.fov, base + (c.boost ? 9 : 0) + (v.sup || 0) * 14, Math.min(1, dt * 5)); v.cam.fov = v.fov * (v.cam.aspect < .9 ? 1.2 : 1); v.cam.updateProjectionMatrix();
}

// ---- sound: what plays when (sound.js makes it)
const P = SOUND.play, audioStart = () => SOUND.start(); Object.assign(SOUND.set, { mute: !!prefs.mute, music: prefs.music, effects: prefs.effects, voice: prefs.voice }); let pauseKept = false;
addEventListener('pointerdown', audioStart);
addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && e.target.closest?.('button:not(:disabled)') && !e.target.closest('button').contains(e.relatedTarget)) P('hover', .3, { gap: .05 }); });
addEventListener('click', e => { const b = e.target.closest?.('button'); if (!b || b.id === 'start') return; const c = b.classList; if (c.contains('back')) P('back', .6); else if (c.contains('main') || c.contains('go')) P('go', .55); else P(b.parentElement?.matches('.strip, .swatches, .seg') ? 'pick' : 'click', .5); }, true);
let final = false;
function sound(dt = 0) {
  const live = racing() && !S.paused && S.clock > -.6; SOUND.drive({ live, players: S.players, cars: S.cars, cam: S.views[0]?.cam, over: S.over, dt }); const c = S.players[0]; SOUND.duck(racing() && (S.paused || S.players.some(p => p.crash > 0)), S.paused);
  { const near = c && live ? S.cars.reduce((n, o) => { if (o === c || o.gone || o.crash) return n; const d = Math.hypot(o.x - c.x, o.z - c.z); return n + (d < 14 ? 1 : d < 34 ? .4 : 0); }, 0) : 0, place = c && live && S.cars.length > 1 ? order().indexOf(c) : 9; SOUND.score({ live: live && !S.over, dt, speed: c ? Math.min(1.2, Math.hypot(c.vx, c.vz) / TOP) : 0, close: near, boost: c?.boost ? c.nm : 0, slide: !!c?.drift, flying: !!c?.air && (c.airT || 0) > .28, last: final, fight: place < 3 ? 1 - place * .3 : 0, down: !!c?.crash }); }
  if (!racing()) { SOUND.music('menu', { fade: .8 }); return; } if (S.over) return;
  if (S.clock < -.3) return; const lap = Math.max(...S.players.map(p => p.finish ? 0 : p.laps)); if (S.players.every(p => p.finish)) return;
  const last = S.mode !== 'trial' && S.laps > 1 && S.laps < 50 && lap >= S.laps - 1 || S.career?.e.kind === 'out' && S.career.left <= 3; if (last && !final) { final = true; P('final', .75); SOUND.pace(1.06); } else if (!SOUND.on(song)) { SOUND.music(song, { fade: .3 }); songCard(); }
}
const SONGS = { lagos: ['Lagos Hustle', 'John Bartmann'], night: ['One Night In Africa', 'John Bartmann'], skyline: ['Bright Tenement Skyline', 'John Bartmann'], coral: ['Coral Flyby', 'John Bartmann'], kunming: ['Long Way To Kunming', 'John Bartmann'], dub: ['Hardcore Orchestral Dubstep', 'John Bartmann'], birds: ['Birds', 'HoliznaCC0'], shimmer: ['Shimmer', 'HoliznaCC0'], kasi: ['Kasi Rapiano', 'Tiga Maine ft. Mshizil SA', 1], madido: ['Madido', 'Tiga Maine & Mizzer ZA ft. Dlaka Dlaka', 1], henny: ['Henny', 'Tiga Maine ft. Dj Gizo', 1], delela: ['Delela', 'Tiga Maine x Mizzer ZA & Kutlwano', 1] }; // 1: the artist marks it explicit
let song = 'lagos', played = [];
function nextSong(mode) { const all = Object.keys(SONGS).filter(k => prefs.explicit || !SONGS[k][2]), calm = ['birds', 'shimmer', 'skyline'], pool = mode === 'trial' ? calm : all.filter(k => !['birds', 'shimmer'].includes(k)); let free = pool.filter(k => !played.includes(k)); if (!free.length) { played = played.slice(-1); free = pool.filter(k => !played.includes(k)); } song = free[Math.floor(Math.random() * free.length)]; played.push(song); return song; }
function songCard() { const o = $('song'); if (!prefs.music || prefs.mute) return; o.replaceChildren(el('small', '', 'Now playing'), el('b', '', SONGS[song][0]), el('span', '', SONGS[song][1])); o.classList.remove('on'); void o.offsetWidth; o.classList.add('on'); }
function fanfare(n) { const k = n > 2 ? 'best' : n ? 'good' : 'bad'; SOUND.stop(.2); P('j' + k, .85); SOUND.music(k, { wait: k === 'bad' ? 5.4 : k === 'good' ? 3.4 : 4.6, fade: .2 }); if (n > 2) SOUND.say('v_win', 2, .5); }
function toggleMute() { prefs.mute = !prefs.mute; save(); SOUND.start(); SOUND.change('mute', prefs.mute); document.querySelectorAll('.mute').forEach(b => b.textContent = prefs.mute ? 'Sound off' : 'Sound on'); }

// ---- live reflections: with two views the budget is shared by taking turns
const mirrors = []; let turn = 0;
function film() {
  if (!ASSETS.car || S.paused && S.mode !== 'online') return; turn++; if (turn % (S.feather ? 90 : [1, 2, 5, 12][film3.tier]) && S.views.every((v, i) => mirrors[i]?.car === v.car)) return;
  S.views.forEach((v, i) => { const m = mirrors[i] ||= new Mirror(touch ? 128 : 256); if (m.car !== v.car || turn % S.views.length === i) m.film(renderer, scene, v.car, prefs.gfx === 1 ? 3 : 1, [puffMesh, skidMesh, S.bottleMesh.children[1], S.propMesh]); });
}
// ---- loop
let last = performance.now(), frames = 0, drawnAt = 0; const HEAT = [], GOLD = new THREE.Color('#ffc21a'), VIOLET = new THREE.Color('#a23cff'), BEAM = new THREE.Color();
function frame(now) {
  requestAnimationFrame(frame); if (DEVICE.hz > 75 && film3.tier && now - drawnAt < 1000 / DEVICE.hz * (Math.round(DEVICE.hz / 60) - .5)) return; drawnAt = now; // fast screens: a steady 60 rather than an uneven 120
  if ((screen === 'garage' || screen === 'cars') && !racing()) return garageFrame(now); let real = clamp((now - last) / 1000, 0, .25); last = now;
  frames++; if (!S.paused) keepPace(real * 1000); const down = S.mode === 'race' || S.mode === 'trial' ? S.players[0]?.crash || 0 : 0; if (down > 1.75) real *= .32; // the moment of a wreck plays slowly
  const run = !S.paused || S.mode === 'online';
  if (run) {
    S.clock = S.mode === 'online' ? (now - S.online.start) / 1000 - LEAD : S.clock + Math.min(real, .1);
    armsHud(); if (racing()) { const k = Math.ceil(-S.clock); if (k !== S.beep && k <= 3 && k >= 0) { S.beep = k; countShow(k); if (k) { P('hit', .8, { rate: 1.25 - k * .08 }); P('got', .5, { rate: .75 }); } else { P('slam', .9); P('got', .9, { rate: 1.5 }); } } }
    { const t = Math.min(real, .1), n = Math.max(1, Math.ceil(t * 120)); if (t > 0) for (let i = 0; i < n; i++) step(t / n); } // whole steps per picture: nothing judders
    if (S.career) careerTick(Math.min(real, .1)); if (S.tut) lessonTick(Math.min(real, .1)); if (S.online) netFrame();
    for (const c of S.cars) { poseCar(c, real, T); if (!c.gone && S.clock > 0) effects(c, real); }
    if (S.mode === 'trial' && S.clock >= 0) ghost();
    poseBottles(S.bottleMesh, S.bottles, real, S.views[0]?.cam, S.views.map(v => v.cam.position)); poseProps(S.propMesh, S.views.map(v => v.cam.position)); for (const c of S.cars) stepTrail(c, scene, real); events(); if (racing()) for (const v of S.views) { feed(v, real); thrills(v, real); } if (world.userData.tick) world.userData.tick(real);
    stepPuffs(real); film3.smoke.step(real); S.views.forEach(v => camera(v, real)); sound(real); for (const c of S.cars) c.bump *= Math.exp(-real * 9);
  }
  openingEnds(); paint(real, run);
  if (S.over && !S.career && !S.tut && !$('results').hidden && now - (S.rt || 0) > 400) { S.rt = now; fillResults(); }
}
function paint(real, run) {
  const sky = world.userData.sky, eye = S.views[0]?.cam.position; if (sky && eye) { sky.position.x = eye.x; sky.position.z = eye.z; } levels(world, S.views, film3.tier); film(); const L = TRACKS[S.track].look, sd = L.sun3 || [60, 95, 70], live = racing() && !S.paused && S.clock > -.6; SUN.set(...sd).normalize();
  if (S.views[0] && !(S.feather && frames % 3)) ripples.step(S.views[0].car.x, S.views[0].car.z, S.cars, run ? Math.min(real, .05) : 0);
  HEAT.length = 0; for (const c of S.cars) { c.burn = lerp(c.burn || 0, c.boost && !c.gone ? 1 : 0, Math.min(1, real * 7)); if (c.burn < .04 || HEAT.length > 5) continue; const s = Math.sin(c.yaw), k = Math.cos(c.yaw); for (const [b, r, a] of [[2.6, 1.5, 1], [5, 2.1, .7]]) HEAT.push({ x: c.x - s * b, y: c.y + .75, z: c.z - k * b, r, s: a * c.burn }); }
  S.ord = null; for (const [i, v] of S.views.entries()) { if (mirrors[i]) MIRROR.value = mirrors[i].texture; cascades.follow(v.cam, SUN, S.views.length > 1); v.hot = lerp(v.hot || 0, live && v.car.boost ? 1 : 0, Math.min(1, real * 8)); v.sup = lerp(v.sup || 0, live && v.car.boost && v.car.nm === 2 ? 1 : 0, Math.min(1, real * 9)); CALM.value = 1 - .6 * v.sup; BEAM.copy(GOLD).lerp(VIOLET, clamp(v.sup / Math.max(v.hot, .05), 0, 1));
    if (sky) sky.position.set(v.cam.position.x, -20, v.cam.position.z);
    const near = racing() ? S.cars.filter(c => c !== v.car && c.mesh.visible && Math.hypot(c.x - v.cam.position.x, c.z - v.cam.position.z) < 6.4) : []; near.forEach(c => { c.mesh.visible = false; }); // a car right against the lens would hide the road
    film3.draw(scene, v.cam, v.r, { view: v, dt: real, sun: SUN, sunCol: sun.color, rays: (L.rays ?? .8) * 1, lights: cascades.lights, cars: S.cars, own: racing() ? v.car : null, heat: HEAT, boost: v.hot, shutter: live ? .32 + v.hot * .95 + v.sup * 2.3 : 0, sup: v.sup, beam: BEAM, lite: film3.tier > 2, clear: L.fog }); near.forEach(c => { c.mesh.visible = true; }); if (racing()) updateHud(v); }
}
function events() { // tricks, crashes and pick-ups, for the players on this screen
  S.players.forEach((c, i) => { if (c.bump > .2 && !c.hit) { P(c.bump > .5 ? 'bump2' : 'bump', Math.min(1, .35 + c.bump * .8), { rate: .85 + Math.random() * .25 }); c.hit = 1; } if (c.bump < .1) c.hit = 0; if (c.air) c.flew = (c.flew || 0) + 1; else c.flew = 0; if (c.landed) { const L = c.landed; c.landed = null; if (!S.tut || L.v > 2) SOUND.land({ ...L, kit: c.kit, soft: Math.abs(c.off) > ROAD + .5 }); } const n = c.boost ? c.nm : 0; if (n > (c.nWas || 0)) { ignite(n); if (n === 2) flash(i, 'Invincible', 1.1); } c.nWas = n; if (c.shrugs) { c.shrugs = 0; if (S.clock - (c.clang || 0) > .25) { c.clang = S.clock; P('plate', .8, { rate: .9 }); P('bump2', .8); } } if (c.knocks) { flash(i, 'Knockdown  +' + c.knocks * 250, 1.4); c.knocks = 0; P('crash', .9, { rate: 1.1 }); P('punch', .8); P('crunch', .5); SOUND.say('v_ko', 5, .15); } if (c.event?.wreck) { wreckScreen(i); c.event = null; } if (c.event) { flash(i, c.event.text, 1.9); if (c.event.good) P('cheer', .5, { gap: 1 }); else P('deny', .7); c.event = null; } if (c.hitWall) c.hitWall = 0; if (c.got) { c.got = 0; c.picked = (c.picked || 0) + 1; P('got', .7, { rate: 1.2 }); P('swish', .5); } });
  for (const b of S.props) if (b.crack) { const v = S.views[0]?.car, d = v ? Math.hypot(b.x - v.x, b.z - v.z) : 99; if (racing() && d < 45) { const w = b.kind === 'crate', side = -((b.x - v.x) * Math.cos(v.yaw) - (b.z - v.z) * Math.sin(v.yaw)) / Math.max(4, d); P((w ? 'wood' : 'plate') + (Math.random() < .5 ? '2' : ''), Math.min(1, b.crack * 1.2) * (1 - d / 45), { rate: .85 + Math.random() * .3, pan: side * .8 }); } b.crack = 0; for (let i = 0; i < 4; i++) film3.smoke.add({ x: b.x + Math.random() - .5, y: b.y + .2, z: b.z + Math.random() - .5, vx: b.vx * .3 + Math.random() * 3 - 1.5, vz: b.vz * .3 + Math.random() * 3 - 1.5, r: .3, grow: 1.2, life: .7, a: .7, col: b.kind === 'crate' ? [.8, .68, .5] : [.8, .79, .77] }); }
  for (const b of S.bottles) if (b.pop) { b.pop = false; for (let i = 0; i < 5; i++) { const a = i * 1.26; film3.smoke.add({ x: b.x + Math.sin(a) * .5, y: b.y + .4 + (i % 3) * .4, z: b.z + Math.cos(a) * .5, vx: Math.sin(a) * 3, vz: Math.cos(a) * 3, r: .2, grow: .9, life: .5, a: .7, col: [.4, .75, 1.2] }); } }
}
function ghost() {
  const c = S.players[0], t = S.clock - c.lapStart, k = Math.floor(t / .05); if (S.rec.length <= k && S.rec.length < 4000) S.rec.push([r2(c.x), r2(c.y), r2(c.z), r2(c.yaw), r2(c.pitch), r2(c.roll)]);
  const g = S.ghost; if (!g) return; const a = g.p[k], b = g.p[k + 1]; g.mesh.visible = !!b; if (!b) return; const u = t / .05 - k;
  g.mesh.position.set(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)); g.mesh.rotation.order = 'YXZ'; g.mesh.rotation.set(a[4] || 0, a[3] + wrapAngle(b[3] - a[3]) * u, a[5] || 0);
}

// ---- menus
const panel = $('panel'); let opens = {}, busy = '';
const btn = (text, fn, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
const go = s => { const was = screen; screen = s; busy = ''; document.body.classList.toggle('in-garage', s === 'garage' || s === 'cars'); if (s === 'cars') { drawMenu(); panel.scrollTop = Math.max(0, (panel.querySelector('.lot .on')?.offsetTop || 0) - 200); return; } if (s === 'garage') { drawMenu(); return; } if (was === 'garage' || was === 'cars') { last = performance.now(); renderer.setClearColor(TRACKS[S.track].look.fog); S.size = ''; if (SHOW.includes(s) || !SHOW.includes(was)) { startAttract(s === 'lobby' && NET.lastCfg ? NET.lastCfg.t : prefs.track); return; } } if (SHOW.includes(s) !== !!S.showroom ) startAttract(s === 'lobby' && NET.lastCfg ? NET.lastCfg.t : prefs.track); else drawMenu(); };
function field(label, ...kids) { const d = el('div', 'field'); d.append(el('span', 'label', label), ...kids); return d; }
function choice(label, opts, cur, fn, off) { const r = el('div', 'seg'); r.setAttribute('role', 'group'); r.setAttribute('aria-label', label); opts.forEach(([v, t]) => { const b = btn(t, () => fn(v), v === cur ? 'on' : ''); b.setAttribute('aria-pressed', v === cur); b.disabled = !!off; r.append(b); }); return field(label, r); }
function colorPick(label, key, after) { // eight free paints, then the ones bought with online coins
  const r = el('div', 'swatches'), set = c => { prefs[key] = c; save(); after?.(); screen === 'garage' ? drawMenu() : showroom(); };
  COLORS.forEach((c, i) => { const own = i < 8 || career.paints.includes(i), b = btn('', () => { if (own) return set(i); if (career.globes < PAINT_COST) return P('deny', .6); career.globes -= PAINT_COST; career.paints.push(i); keepCareer(); P('coins', .8); set(i); }, (prefs[key] === i ? 'on' : '') + (own ? '' : ' shut')); b.style.background = c; b.setAttribute('aria-label', COLOR_NAMES[i] + (own ? '' : ', ' + PAINT_COST + ' online coins')); b.title = COLOR_NAMES[i] + (own ? '' : ': ' + PAINT_COST + ' online coins'); b.setAttribute('aria-pressed', prefs[key] === i); r.append(b); }); return field(label, r); }
function carPick(label, key) { // what you are driving, and the way into the garage
  const V = VEHICLES[prefs[key]] || VEHICLES[0], b = btn('', () => openGarage(key, screen, 'back')), c = el('canvas'); b.className = 'ride'; c.width = 300; c.height = 160; try { c.getContext('2d').drawImage(garageOf().thumb(prefs[key]), 0, 0, 300, 160); } catch {} const t = el('span'); t.append(el('b', '', V.name), el('small', '', 'Class ' + CLASS(V) + ', rated ' + RATING(V)), el('small', 'swap', 'Change car')); b.append(c, t); b.setAttribute('aria-label', label + ': ' + V.name + '. Change car'); return field(label, b); }
const tidyCars = () => { const gone = tidyVehicles(new Set([...S.cars.map(c => c.kit ?? 0), career.car, prefs.kit, ...(screen === 'garage' ? [viewing()] : [])]), DEVICE.few ? 9 : 14); for (const i of gone) film3.motion.forget(i); };
const garageOf = () => garage ||= S.garage = new Garage(renderer);
let shop = { key: 'kit', from: 'home', next: 'back' };
function openGarage(key, from, next) { if (!ASSETS.car) return go(next === 'back' ? from : next); /* no models, no garage */ shop = { key, from, next, career: key === 'career', at: career.car }; shop.cls = CLASS(VEHICLES[viewing()]); garageOf(); go('garage'); }
const flip = d => choose(GARAGE[mod(GARAGE.indexOf(viewing()) + d, GARAGE.length)]), ownedIn = c => inClass(c).filter(owns).length;
function showClass(c) { shop.cls = c; const l = inClass(c); choose(shop.career ? l.includes(career.car) ? career.car : l.find(owns) ?? l[0] : l.includes(prefs.kit) ? prefs.kit : l[0], true); }
const paintKey = () => 'color', viewing = () => shop.career ? shop.at : prefs[shop.key], price = i => PRICE[VEHICLES[i].id], owns = i => career.owned.includes(i);
function choose(i) { i = mod(i, VEHICLES.length); shop.cls = CLASS(VEHICLES[i]); tidyCars(); if (shop.career) { shop.at = i; if (owns(i)) { career.car = i; keepCareer(); } } else { prefs[shop.key] = i; save(); if (NET.room) quiet(NET.room.presence({ k: prefs.kit })); } drawMenu(); }
function buy(i) { if (owns(i) || career.coins < price(i)) return; career.coins -= price(i); career.owned.push(i); career.car = i; keepCareer(); audioStart(); P('coins', .9); P('cheer', .7); P('start', .8, { wait: .7 }); SOUND.say('v_car', 0, 1.6); shop.fresh = true; if (garage) garage.arrive = 1; drawMenu(); shop.fresh = false; }
function upgrade(i, k) { const u = [...upOf(career, i)], cost = upCost(i, u[k]); if (!owns(i) || u[k] >= MAXUP || career.gears < cost) return; career.gears -= cost; u[k]++; career.up[i] = u; keepCareer(); P('coins', .6); P('bump2', .5, { rate: 1.3, wait: .12 }); P('got', .6, { wait: .25, rate: .8 + u[k] * .1 }); if (garage) garage.arrive = Math.max(garage.arrive || 0, .4); drawMenu(); }
function garageFrame(now) { const dt = clamp((now - last) / 1000, 0, .1); last = now; const G = garageOf(), W = TURN.w, H = TURN.h, wide = W > 800; G.set(viewing(), prefs[paintKey()], prefs.driver || 0); G.frame(dt, W, H, Math.min(renderer.getPixelRatio(), film3.tier > 2 ? 1.25 : 2), film3, wide ? [-W * .01, H * .05] : [0, H * .02]);
  if (shop.todo?.length) { const [i, c] = shop.todo.shift(); if (c.isConnected) { c.getContext('2d').drawImage(G.thumb(i), 0, 0, c.width, c.height); MIRROR.value = G.cube.texture; } } }
{ const at = new Map(), cv = $('view'); let gap = 0; cv.style.touchAction = 'none'; cv.addEventListener('pointerdown', e => { if (screen !== 'garage' || racing()) return; at.set(e.pointerId, [TURN.x(e), TURN.y(e)]); gap = 0; cv.setPointerCapture(e.pointerId); cv.classList.add('held'); });
  cv.addEventListener('pointermove', e => { const p = at.get(e.pointerId); if (!p || !garage) return; if (at.size === 1) garage.drag(TURN.x(e) - p[0], TURN.y(e) - p[1]); at.set(e.pointerId, [TURN.x(e), TURN.y(e)]); if (at.size === 2) { const [a, b] = [...at.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) garage.zoom(gap / g); gap = g; } });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { at.delete(e.pointerId); gap = 0; if (!at.size) cv.classList.remove('held'); }); addEventListener('wheel', e => { if (screen === 'garage' && !racing() && garage && !e.target.closest?.('.strip')) garage.zoom(1 + clamp(e.deltaY, -60, 60) * .0022); }, { passive: true });
  addEventListener('keydown', e => { if (screen !== 'garage' || racing() || !$('intro') === false) return; const d = e.code === 'ArrowRight' ? 1 : e.code === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); flip(d); } else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { e.preventDefault(); garage?.drag(0, e.code === 'ArrowUp' ? 22 : -22); } }); }
const purses = () => { const p = el('div', 'purses'); p.append(coinTag(career.coins, 'purse'), coinTag(career.gears, 'purse gear'), coinTag(career.globes, 'purse globe')); return p; };
function carTile(i, act) { // one car's card: picture, class, and what it costs or that it's yours
  const v = VEHICLES[i], b = btn('', act, i === viewing() ? 'on' : ''), c = el('canvas'), mine = !shop.career || owns(i); if (!mine) b.classList.add('locked'); c.width = 240; c.height = 128; if (ASSETS.cards || garage?.thumbs[i]) c.getContext('2d').drawImage(garageOf().thumb(i), 0, 0, 240, 128); else shop.todo.push([i, c]);
  b.append(el('em', 'c' + CLASS(v), CLASS(v)), c, el('i', '', v.brand), el('span', '', v.model)); if (shop.career) b.append(mine ? el('small', '', career.car === i ? 'Driving' : 'Owned') : coinTag(price(i))); b.setAttribute('aria-pressed', i === viewing()); return b;
}
function carsScreen() { // the whole showroom: class D at the top, S at the bottom
  const out = [], topRow = el('div', 'c-top'); topRow.append(btn('Back', () => go('garage'), 'back'), el('h1', '', shop.career ? 'Showroom' : 'Every car')); if (shop.career) { const p = el('div', 'c-purse'); p.append(el('span', '', career.owned.length + ' of ' + VEHICLES.length + ' yours'), coinTag(career.coins, 'purse')); topRow.append(p); } out.push(topRow); shop.todo = [];
  const about = { D: 'City cars and classics. Cheap, friendly and quick to buy.', C: 'Hot hatches, muscle cars and off-roaders.', B: 'Sports saloons and coupes.', A: 'Supercars and grand tourers.', S: 'The fastest cars on earth.' };
  for (const c of CLS) { const h = el('div', 'cls-head'), grid = el('div', 'strip lot'); h.append(el('b', 'c' + c, c), el('h2', '', 'Class ' + c), el('span', '', about[c]), el('small', '', shop.career ? ownedIn(c) + ' of ' + inClass(c).length + ' owned' : inClass(c).length + ' cars')); inClass(c).forEach(i => grid.append(carTile(i, () => { choose(i); go('garage'); }))); out.push(h, grid); } return out;
}
function garageScreen() {
  const V = VEHICLES[viewing()] || VEHICLES[0], logo = el('canvas'), info = el('div', 'g-info'), side = el('div', 'g-side'), strip = el('div', 'strip'), out = []; logo.width = logo.height = 256; BADGE[V.id](logo.getContext('2d')); logo.className = 'g-logo'; logo.setAttribute('aria-hidden', 'true');
  const topRow = el('div', 'g-top'); topRow.append(btn('Back', () => go(shop.from), 'back'), el('h1', '', shop.career ? 'Garage' : 'Online garage')); topRow.append(btn('All ' + VEHICLES.length + ' cars', () => go('cars'), 'g-all')); topRow.append(purses());
  const name = el('div', 'g-name'); name.append(logo, el('div')); name.lastChild.append(el('small', '', V.id === 'keke' ? 'Three wheels, no fear' : V.brand), el('h2', '', V.model)); const rank = el('div', 'g-rank'); rank.append(el('b', 'c' + CLASS(V), CLASS(V)), el('span', '', String(RATING(V)))); info.append(name, rank);
  const kmh = v => Math.round(v * 3.6), mine = shop.career && owns(viewing()), u = shop.career ? upOf(career, viewing()) : [0, 0, 0, 0], X = tuned(viewing(), u); rank.lastChild.textContent = upRating(viewing(), u);
  const bar = (n, q, t) => { const m = el('div', 'stat'), i = el('i'); i.append(el('u')); i.firstChild.style.width = Math.min(100, q * 10) + '%'; m.append(el('span', '', n), el('b', '', t), i); return m; };
  if (!mine) for (const [n, q, t] of [['Top speed', V.stats[0], kmh(TOP * V.speed) + ' km/h'], ['Super nitro', V.stats[0], kmh(SUPER_TOP * V.speed) + ' km/h'], ['Launch', V.stats[1], V.stats[1] + ' / 10'], ['Handling', V.stats[2], V.stats[2] + ' / 10']]) info.append(bar(n, q, t));
  else { const box = el('div', 'parts'); PARTS.forEach((p, k) => { const lv = u[k], cost = lv < MAXUP ? upCost(viewing(), lv) : 0, x = btn('', () => upgrade(viewing(), k), 'part'), pips = el('span', 'pips'), now = [kmh(TOP * X.speed) + ' km/h', '+' + u[1] * 4 + '%', '+' + Math.round(u[2] * 2.5) + '%', '+' + Math.round((1 / X.sip - 1) * 100) + '%'][k]; for (let i = 0; i < MAXUP; i++) pips.append(el('i', i < lv ? 'on' : '')); const t = el('span', 'pn', p.name); t.append(el('small', '', now)); x.append(t, pips, lv < MAXUP ? coinTag(cost, 'gear') : el('span', 'full', 'Max')); x.disabled = lv >= MAXUP || career.gears < cost; x.setAttribute('aria-label', p.name + ', level ' + lv + ' of ' + MAXUP + (lv < MAXUP ? ', next level ' + cost + ' upgrade coins' : '')); box.append(x); }); info.append(box); }
  side.append(colorPick('Paint', paintKey(), () => { if (NET.room) quiet(NET.room.presence({ c: prefs.color })); })); const dr = el('div', 'drivers-pick'); DRIVERS.forEach((d, i) => { const b = btn('', () => { prefs.driver = i; save(); drawMenu(); }, (prefs.driver || 0) === i ? 'on' : ''), s = el('i'); s.style.background = `linear-gradient(135deg, ${d.suit} 55%, ${d.two} 55%)`; b.append(s, el('span', '', d.name)); b.setAttribute('aria-pressed', (prefs.driver || 0) === i); dr.append(b); }); side.append(field('Driver', dr));
  shop.todo = []; inClass(shop.cls).forEach(i => strip.append(carTile(i, () => choose(i))));
  const tabs = el('div', 'classes'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Class'); CLS.forEach(c => { const b = btn('', () => showClass(c), c === shop.cls ? 'on' : ''); b.append(el('b', 'c' + c, c), el('span', '', shop.career ? ownedIn(c) + '/' + inClass(c).length : inClass(c).length + ' cars')); b.setAttribute('aria-pressed', c === shop.cls); b.setAttribute('aria-label', 'Class ' + c); tabs.append(b); });
  const L = btn('', () => flip(-1), 'g-arrow l'), R = btn("", () => flip(1), "g-arrow r"); L.innerHTML = '<svg viewBox="0 0 24 24"><path d="M16 3 6 12l10 9"/></svg>'; R.innerHTML = '<svg viewBox="0 0 24 24"><path d="m8 3 10 9-10 9"/></svg>'; L.setAttribute('aria-label', 'Previous car'); R.setAttribute('aria-label', 'Next car');
  const at = viewing(), short = price(at) - career.coins, done = shop.career && !owns(at) ? btn('', () => buy(at), 'main g-go' + (short > 0 ? ' poor' : '')) : btn(shop.fresh ? 'It’s yours. Drive it' : shop.next === 'back' ? 'Drive this' : 'Choose track', () => go(shop.next === 'back' ? shop.from : shop.next), 'main g-go'); if (shop.career && !owns(at)) { done.append(short > 0 ? 'Need ' : 'Buy for ', coinTag(short > 0 ? short : price(at)), short > 0 ? ' more' : ''); done.disabled = short > 0; }
  const low = el('div', 'g-low'); low.append(strip, done); setTimeout(() => { const o = strip.querySelector('.on'); if (o) strip.scrollLeft = o.offsetLeft - strip.clientWidth / 2 + o.clientWidth / 2; }, 0);
  return [topRow, tabs, info, side, L, R, el('p', 'g-tip', touch ? 'Drag to turn, pinch to zoom' : 'Drag to look around, scroll to zoom'), low];
}
function trackPick(cur, fn, off) {
  const r = el('div', 'tracks'); TRACKS.forEach((t, i) => { const b = btn('', () => fn(i), i === cur ? 'on' : ''), p = trackPath(sampleTrack(t)), rec = store.get('best4.' + t.id, 0); b.disabled = !!off; b.setAttribute('aria-pressed', i === cur);
    b.innerHTML = `<svg viewBox="${p.box.join(' ')}" aria-hidden="true"><path d="${p.d}"/></svg>`; const d = el('span'); d.append(el('b', '', t.name), el('small', '', t.note), el('small', 'rec', rec ? 'Your best lap ' + fmt(rec) : (t.t.len / 1000).toFixed(1) + ' km')); b.append(d); r.append(b); }); return field('Track', r);
}
function nameField() { const i = el('input'); i.id = 'name'; i.maxLength = 14; i.value = prefs.name; i.autocomplete = 'off'; i.oninput = () => { prefs.name = cleanName(i.value); save(); }; const l = el('label', 'field'); l.append(el('span', 'label', 'Driver name'), i); return l; }
const setTrack = i => { prefs.track = i; save(); startAttract(i); };
const head = (title, back) => { const h = el('div', 'head'); if (back) h.append(btn('Back', back, 'back')); h.append(el('h1', '', title)); return h; };
const set = (k, v) => { prefs[k] = v; save(); drawMenu(); };

function deviceCard() { const k = el('div', 'keys'), lv = S.feather ? 'Light' : ['Everything on', 'High', 'Medium', 'Low'][film3.tier]; [['Graphics', DEVICE.gpu], ['Rated', DEVICE.label], ['Processor', DEVICE.cores + ' cores' + (DEVICE.mem ? ', ' + (DEVICE.mem >= 8 ? '8 GB memory or more' : DEVICE.mem + ' GB memory') : '')], ['Screen', DEVICE.screen + ', ' + DEVICE.hz + ' Hz'], ['Matched to', lv + ', drawing ' + (film3.w || 0) + ' × ' + (film3.h || 0)]].forEach(([a, b]) => { const r = el('div'); r.append(el('span', '', a), el('b', '', b)); k.append(r); }); return k; }
function credits() { const p = el('p', 'hint credits'), a = (t, u) => { const n = el('a', '', t); n.href = u; return n; };
  const ml = Object.values(M3D.list); p.append('Vehicles: ' + (ml.length ? 'real car models from Sketchfab, slimmed down, fitted to the game and recoloured: ' : ''), ...ml.flatMap((m, i) => [i ? ', ' : '', a(m.name, 'https://sketchfab.com/3d-models/' + m.uid), ' by ' + m.user + ' (' + m.license + ')']), ml.length ? '. Wheel: ' : '', ...(ml.length ? [a('BBS RS16 Tuner Car Wheel', 'https://sketchfab.com/3d-models/4e50d45e5ff04d00927a50c150e088c1'), ' by Martin Trafas (CC Attribution)'] : []), '. Other cars are shapes of our own, drawn after the real cars. The makers’ names and emblems belong to them, and this game has no link to them. Driver: MakeHuman, CC0. Wheels: from ', a('Car Concept', 'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept'), ' by Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, ', a('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'), ', simplified and recoloured. Scenery: ', a('Poly Haven', 'https://polyhaven.com'), ' and ', a('ambientCG', 'https://ambientcg.com'), ', CC0. Music: John Bartmann and HoliznaCC0, CC0; Tiga Maine, ', a('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'), ', shortened and looped, from the ', a('Free Music Archive', 'https://freemusicarchive.org'), '; menu music by MintoDog, CC0. Badge shapes: simple-icons, CC0. Landmark photos, cropped and used as textures, from Wikimedia Commons: ', a('Clock Tower - Palace of Westminster, London - May 2007', 'https://commons.wikimedia.org/wiki/File:Clock_Tower_-_Palace_of_Westminster,_London_-_May_2007.jpg'), ' (Diliff, CC BY-SA 3.0), ', a('Empire State Building (aerial view)', 'https://commons.wikimedia.org/wiki/File:Empire_State_Building_(aerial_view).jpg'), ' (Sam Valadi, CC BY 2.0), ', a('Colosseo 2020', 'https://commons.wikimedia.org/wiki/File:Colosseo_2020.jpg'), ' (FeaturedPics, CC BY-SA 4.0), ', a('Kheops-Pyramid', 'https://commons.wikimedia.org/wiki/File:Kheops-Pyramid.jpg'), ' (Nina at the Norwegian bokmål language Wikipedia, CC BY-SA 3.0), ', a('Brooklyn Bridge Manhattan', 'https://commons.wikimedia.org/wiki/File:Brooklyn_Bridge_Manhattan.jpg'), ' (Suiseiseki, CC BY-SA 3.0), ', a('Arc de Triomphe, Paris 21 October 2010', 'https://commons.wikimedia.org/wiki/File:Arc_de_Triomphe,_Paris_21_October_2010.jpg'), ' (Jiuguang Wang, CC BY-SA 2.0), ', a('Tower Bridge London Feb 2006', 'https://commons.wikimedia.org/wiki/File:Tower_Bridge_London_Feb_2006.jpg'), ' (Diliff, CC BY-SA 3.0), ', a('Statue of Liberty 7', 'https://commons.wikimedia.org/wiki/File:Statue_of_Liberty_7.jpg'), ' (Elcobbola, CC BY-SA 3.0), ', a('Christ the Redeemer - Cristo Redentor', 'https://commons.wikimedia.org/wiki/File:Christ_the_Redeemer_-_Cristo_Redentor.jpg'), ' (Arne Müseler / www.arne-mueseler.com, CC BY-SA 3.0 DE). Engine, tyre, crash and weapon recordings: ', a('Freesound', 'https://freesound.org'), ', CC0. Some crash and chime recordings: ', a('Oculus Audio Pack', 'https://github.com/facebookincubator/Meta-open-sound'), ' by Meta, ', a('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'), ', trimmed and looped. Other sounds: Kenney, qubodup, Tim Rockk, Wyzowl and other OpenGameArt authors, CC0. Hills: ', a('Terrain Tiles', 'https://registry.opendata.aws/terrain-tiles/'), ', including USGS 3DEP and SRTM data, and EU-DEM data produced using Copernicus data and information funded by the European Union.'); return p; }
const SLOW = 'Your browser is drawing without the graphics card, so the game will be slow. Turn on hardware acceleration in the browser settings, then restart the browser.';
function brand(tag = 'div') { const e = el(tag, 'brand'), i = el('img'); i.src = 'assets/logo-drift-up.webp'; i.alt = 'Drift Up: Real 3D Racing'; i.width = 1114; i.height = 361; e.append(i); return e; }
const COIN = { // car coins are gold, upgrade coins a steel gear, online coins a blue globe
  car: ['coins', '<circle cx="12" cy="12" r="11" fill="#ffc93c"/><circle cx="12" cy="12" r="8.4" fill="none" stroke="#a86f00" stroke-width="1.4"/><path d="M5.8 14.200l1.300-3.200c.3-.7.800-1 1.500-1h6.800c.7 0 1.200.3 1.500 1l1.300 3.200v2.600h-2v-1.200H7.800v1.200h-2z" fill="#a86f00"/>'],
  gear: ['upgrade coins', '<path d="M10.300 1h3.400l.6 2.900 2 .8 2.500-1.600 2.400 2.400-1.600 2.500.8 2 2.900.6v3.400l-2.900.6-.8 2 1.600 2.500-2.400 2.400-2.500-1.600-2 .8-.6 2.900h-3.400l-.6-2.900-2-.8-2.500 1.600-2.400-2.400 1.600-2.500-.8-2L.7 13.700v-3.400l2.900-.6.8-2-1.600-2.500 2.400-2.400 2.500 1.600 2-.8z" fill="#ff8a3c"/><circle cx="12" cy="12" r="4.200" fill="#7a2f06"/>'],
  globe: ['online coins', '<circle cx="12" cy="12" r="11" fill="#3fa7ff"/><path d="M1.500 12h21M12 1c-7 6.500-7 15.500 0 22M12 1c7 6.500 7 15.500 0 22" fill="none" stroke="#053a6e" stroke-width="1.700"/>'],
  bolt: ['weapon points', '<circle cx="12" cy="12" r="11" fill="#ff3d5a"/><circle cx="12" cy="12" r="5" fill="none" stroke="#fff" stroke-width="1.800"/><path d="M12 3.500v5M12 15.500v5M3.500 12h5M15.500 12h5" stroke="#fff" stroke-width="1.800"/>'] };
const coinTag = (n, cls = '') => { const k = ['gear', 'globe', 'bolt'].find(q => cls.includes(q)) || 'car', t = el('span', 'coins ' + cls); t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + COIN[k][1] + '</svg>'; t.append(n.toLocaleString()); t.title = COIN[k][0]; t.setAttribute('aria-label', n.toLocaleString() + ' ' + COIN[k][0]); return t; };
const starRow = (n, of = 3) => { const t = el('span', 'stars'); for (let i = 0; i < of; i++) t.append(el('i', i < n ? 'on' : '', '★')); t.setAttribute('aria-label', n + ' of ' + of + ' stars'); return t; };
let season = 0, wipe = 0;
const ICON = { duel: '<path d="M8 8l26 26M40 8 14 34M30 38l8-8M18 38l-8-8M36 36l5 5M12 36l-5 5"/>', race: '<path d="M10 42V6M10 8h26l-6 8 6 8H10"/>', drift: '<path d="M6 38c10 0 8-14 18-14s8-14 18-14"/><path d="M6 28c6 0 6-8 12-10"/>', stunt: '<path d="M6 40h36L30 20z"/><path d="M8 20C14 6 32 4 40 14m0 0V5m0 9h-9"/>', knock: '<path d="m24 5 5 11 12-3-6 11 9 8-12 1 1 12-9-8-9 8 1-12-12-1 9-8-6-11 12 3z"/>', time: '<circle cx="24" cy="27" r="16"/><path d="M24 27V17M19 5h10M24 5v6"/>', out: '<path d="M24 6a16 16 0 0 0-9 29v7h18v-7a16 16 0 0 0-9-29z"/><path d="M18 23h1M29 23h1M22 42v-5M26 42v-5"/>' };
// Every career card is a picture card: the place across the top half, the words below
function pic(track, v = 0) { const i = el('img'); i.loading = 'lazy'; i.decoding = 'async'; i.alt = ''; i.src = 'assets/pl-' + TRACKS[track].id + '-' + v % 3 + '.webp'; i.onerror = () => i.remove(); return i; }
function thumbOf(i) { const c = el('canvas'); c.width = 240; c.height = 128; try { c.getContext('2d').drawImage(garageOf().thumb(i), 0, 0, 240, 128); } catch {} return c; }
function scene2(e) { // the picture for one level: its place, with the cars it asks for standing in it
  const p = el('div', 'pic'); p.append(pic(e.track, e.n)); if (e.need) { const r = el('div', 'vs' + (e.need.length > 1 ? '' : ' one')); e.need.forEach((i, k) => { if (k) r.append(el('b', '', 'or')); r.append(thumbOf(i)); }); p.append(r); } return p;
}
function careerTop(title, back, all) { const topRow = el('div', 'c-top'), purse = el('div', 'c-purse'), st = el('span', 'c-stars'); topRow.append(btn('Back', back, 'back'), el('h1', '', title)); st.append(el('i', 'on', '★'), all); purse.append(st, coinTag(career.coins, 'purse')); topRow.append(purse); return topRow; }
function careerScreen() { // the eight main levels
  const grid = el('div', 'p-cards tours'), foot = el('div', 'bar'), all = starsOf(career);
  SEASONS.forEach((q, i) => { const open = seasonOpen(career, i), n = cleared(career, i), b = btn('', () => { season = i; event = null; go('tour'); }, open ? '' : 'locked'), p = el('div', 'pic'), bar = el('i', 'fillbar'), u = el('u'); b.disabled = !open; p.append(pic(q.track), el('em', 'num', String(i + 1)), el('em', 'cls c' + q.cls, q.cls)); u.style.width = n / PER_TOUR * 100 + '%'; bar.append(u); const w = el('div', 'words'); w.append(el('b', '', q.name), el('span', '', open ? n + ' of ' + PER_TOUR + ' levels cleared' : 'Opens at ★ ' + q.need + '. You have ' + all), bar); b.append(p, w); grid.append(b); });
  foot.append(btn('Career garage', () => openGarage('career', 'career', 'back')), btn(wipe ? 'Tap again to erase your career' : 'Start over', () => { if (!wipe) { wipe = 1; drawMenu(); setTimeout(() => { wipe = 0; if (screen === 'career' && !racing()) drawMenu(); }, 4000); return; } wipe = 0; career = { ...blankCareer(), era: career.era + 1 }; keepCareer(); season = 0; drawMenu(); }));
  return [careerTop('Career', () => go('home'), all + ' / ' + ALLSTARS), grid, foot];
}
function tourScreen() { // the forty levels inside one of them
  const q = SEASONS[season], L = tourOf(season), grid = el('div', 'p-cards'), at = event && L.includes(event) ? event : L.find(e => !career.stars[e.id]) || L[0];
  for (const e of L) { const open = levelOpen(career, e), had = career.stars[e.id] || 0, b = btn('', () => { event = e; go('event'); }, (open ? '' : 'locked') + (e.boss ? ' boss' : '') + (had === e.stars ? ' aced' : '')), p = scene2(e), w = el('div', 'words'), k = el('i', 'kind'); b.disabled = !open; k.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true">' + ICON[e.kind] + '</svg>'; k.append(KINDS[e.kind].name); p.append(el('em', 'num', String(e.n)), k); const line = el('div', 'low'); line.append(starRow(had, e.stars), coinTag(payOf(e))); w.append(el('small', '', TRACKS[e.track].name + (goldenEvent(e) ? ', golden hour' : '') + (e.laps > 1 && e.laps < 50 ? ', ' + e.laps + ' laps' : '')), el('b', '', e.name), line); b.append(p, w); b.setAttribute('aria-label', 'Level ' + e.n + ', ' + e.name + ', ' + KINDS[e.kind].name + ' in ' + TRACKS[e.track].name + (open ? '' : ', locked')); if (e === at) setTimeout(() => { if (b.isConnected) panel.scrollTop = Math.max(0, b.offsetTop - panel.clientHeight * .3); }, 0); grid.append(b); }
  const need = L.length - cleared(career, season); return [careerTop(q.name, () => go('career'), starsOf(career, season) + ' / ' + L.reduce((n, e) => n + e.stars, 0)), el('p', 'hint', (q.cls === 'D' ? 'Any car can enter unless a level asks for one.' : 'You need a class ' + q.cls + (q.cls === 'S' ? '' : ' or better') + ' car unless a level asks for one.') + (need ? ' Clear a level to unlock another.' : ' Every level cleared.')), grid];
}
function eventScreen() {
  const e = event; if (e.need && !e.need.includes(career.car)) { const mine = e.need.find(owns); if (mine !== undefined) { career.car = mine; keepCareer(); } } const g = eventGoals(e), K = KINDS[e.kind], had = career.stars[e.id] || 0, V = VEHICLES[career.car], ok = fits(e, career.car), goals = el('div', 'goals'), p = payout(career, e, e.stars, { points: 0, drift: 0, ko: 0 }), out = [head(e.name, () => { season = e.season; go('tour'); }), scene2(e), el('p', 'hint', 'Level ' + e.n + '. ' + K.name + ' on ' + TRACKS[e.track].name + (goldenEvent(e) ? ' at golden hour' : '') + '. ' + K.what + '.')];
  { const box = el('div', 'reqs'); if (e.need) { e.need.forEach((i, k) => { if (k) box.append(el('b', 'or', 'or')); const v = VEHICLES[i], b = btn('', () => { if (owns(i)) { career.car = i; keepCareer(); showroom(e.track); } else { openGarage('career', 'event', 'back'); choose(i); } }, owns(i) ? career.car === i ? 'on' : '' : 'locked'), c = el('canvas'); c.width = 240; c.height = 128; try { c.getContext('2d').drawImage(garageOf().thumb(i), 0, 0, 240, 128); } catch {} b.append(el('em', 'c' + CLASS(v), CLASS(v)), c, el('span', '', v.name), owns(i) ? el('small', '', career.car === i ? 'You drive this' : 'Yours') : e.need.length > 1 && e.need.some(owns) ? el('small', '', 'Your rival drives this') : coinTag(price(i))); box.append(b); }); } else { const t = el('div', 'req'); t.append(el('b', 'c' + e.cls, e.cls), el('span', '', e.cls === 'D' ? 'Any car can enter' : 'Class ' + e.cls + (e.cls === 'S' ? '' : ' or better'))); box.append(t); } out.push(field(e.need ? 'Required car' : 'Requirement', box)); }
  g.forEach((v, i) => { const r = el('div', had > i ? 'got' : ''); r.append(starRow(i + 1, e.stars), el('b', '', K.ask(v))); goals.append(r); }); out.push(field('Goals', goals)); const pay = el('div', 'pay'); pay.append(coinTag(p.total), el('span', '', 'for all ' + e.stars + ' stars' + (had ? '' : ' the first time') + ', plus style coins')); out.push(field('Prize', pay));
  const b = btn('', () => openGarage('career', 'event', 'back')), c = el('canvas'), t = el('span'); b.className = 'ride'; c.width = 300; c.height = 160; try { c.getContext('2d').drawImage(garageOf().thumb(career.car), 0, 0, 300, 160); } catch {} t.append(el('b', '', V.name), el('small', '', 'Class ' + CLASS(V) + ', rated ' + upRating(career.car, upOf(career, career.car))), el('small', 'swap', 'Change car')); b.append(c, t); out.push(field('Your car', b));
  const best = VEHICLES.map((_, i) => i).filter(i => fits(e, i)).sort((a, b) => price(a) - price(b))[0]; if (!ok) out.push(el('p', 'note', (e.need ? 'You need ' + e.need.map(i => 'the ' + VEHICLES[i].name).join(' or ') + ' for this one. ' : 'This event needs a class ' + e.cls + (e.cls === 'S' ? '' : ' or better') + ' car. ') + (career.owned.some(i => fits(e, i)) ? 'You own one: change car to use it.' : 'The cheapest is the ' + VEHICLES[best].name + ' at ' + price(best).toLocaleString() + ' coins.')));
  out.push(ok ? btn('Start', startEvent, 'main') : btn('Go to the garage', () => openGarage('career', 'event', 'back'), 'main')); return out;
}
function loseLife() { const R = career.run; if (!R?.live) return; R.live = false; if (--R.lives < 1) { S.lastRun = R; career.run = null; } keepCareer(); }
const lifeRow = n => { const t = el('span', 'lives'); for (let i = 0; i < 3; i++) t.append(el('i', i < n ? 'on' : '')); t.setAttribute('aria-label', n + (n === 1 ? ' life left' : ' lives left')); return t; };
function carCard(from) { const V = VEHICLES[career.car], b = btn('', () => openGarage('career', from, 'back'), 'ride'), c = el('canvas'), t = el('span'); c.width = 300; c.height = 160; try { c.getContext('2d').drawImage(garageOf().thumb(career.car), 0, 0, 300, 160); } catch {} t.append(el('b', '', V.name), el('small', '', 'Class ' + CLASS(V) + ', rated ' + upRating(career.car, upOf(career, career.car))), el('small', 'swap', 'Change or upgrade')); b.append(c, t); return b; }
function gauntletScreen() { // every car you own is on the team; one that has raced rests until the others have
  const R = career.run, n = career.owned.length, out = [head('Gauntlet', () => go('home'))], purse = el('div', 'pay'); purse.append(coinTag(career.coins), el('span', '', career.best ? 'Best run: stage ' + career.best : 'to spend in the garage'));
  out.push(el('p', 'hint', 'Your cars take turns in one race. Every ' + RELAY.toLocaleString() + ' m the car changes under you at full speed, with a splash of nitro. Three lives, and every stage is faster than the last.'), purse);
  if (n < TEAM) { const p = el('div', 'stage'), k = el('div'); k.append(el('small', '', 'Your team'), el('b', '', n + ' of ' + TEAM + ' cars'), el('span', '', 'The Gauntlet needs at least four cars. Class D cars start at ' + Math.min(...inClass('D').filter(i => !owns(i)).map(price)).toLocaleString() + ' coins.')); p.append(k); out.push(p, btn('Buy more cars', () => openGarage('career', 'gauntlet', 'back'), 'main')); return out; }
  if (R) { const e = stageEvent(R, lineup(career)), g = el('div', 'stage'), k = el('div'); k.append(el('small', '', e.kind === 'out' ? 'Elimination' : e.over ? 'Overcharge race' : 'Race'), el('b', '', 'Stage ' + R.stage), el('span', '', TRACKS[e.track].name + '. ' + stageGoal(e) + '.' + (e.over ? ' Your nitro refills by itself.' : ''))); g.append(k, lifeRow(R.lives)); const pay = el('div', 'pay'); pay.append(coinTag(stagePay(R.stage)), el('span', '', R.won ? R.won.toLocaleString() + ' won so far in this run' : 'for clearing this stage')); out.push(g, field('Prize', pay)); }
  const team = el('div', 'team'), line = lineup(career), others = [...career.owned].filter(i => !line.includes(i)); [...line, ...others].forEach((i, k) => { const v = VEHICLES[i], on = k < line.length, b = btn('', () => { career.car = i; keepCareer(); showroom(); }, k ? '' : 'on'), c = el('canvas'); c.width = 240; c.height = 128; try { c.getContext('2d').drawImage(garageOf().thumb(i), 0, 0, 240, 128); } catch {} b.append(el('em', 'c' + CLASS(v), CLASS(v)), c, el('span', '', v.model), el('small', '', !k ? 'Starts' : on ? 'Car ' + (k + 1) : 'Next stages')); b.setAttribute('aria-pressed', !k); team.append(b); });
  out.push(field('Line-up. Tap a car to start with it', team), btn(R ? 'Start stage ' + R.stage : 'Start a run', () => { if (!career.run) { career.run = newRun(); keepCareer(); drawMenu(); return; } event = stageEvent(career.run, lineup(career)); startEvent(); }, 'main'));
  out.push(btn('Garage', () => openGarage('career', 'gauntlet', 'back'))); if (R) out.push(btn('End this run', () => { career.run = null; keepCareer(); drawMenu(); })); return out;
}
function gauntletResults() {
  const C = S.career, c = S.players[0], e = C.e, R = career.run, won = starsFor(e, scoreOf(C, c)) > 0, card = el('div', 'card prize'), rows = el('div', 'rows'), pay = won ? stagePay(R.stage) + Math.min(400, Math.round((c.points / 8 + (c.style || 0) / 10 + C.drift / 4 + C.ko * 50) / 10) * 10) : 0;
  if (won) { R.live = false; R.won += pay; career.coins += pay; career.gears += gearPay({ total: pay }); career.best = Math.max(career.best, R.stage); R.stage++; keepCareer(); } else loseLife(); const over = !career.run;
  card.append(el('h2', '', won ? e.name + ' cleared' : over ? 'Run over' : 'A life lost'), lifeRow(over ? 0 : R.lives), el('p', 'did', e.kind === 'out' && !won ? 'Eliminated in ' + ord(c.place) + ' place' : e.kind === 'out' && c.place === 1 ? 'Last one standing' : 'Finished ' + ord(c.place)));
  if (!won) card.append(el('p', 'hint', 'The target was: ' + stageGoal(e).toLowerCase() + '.')); const line = (a, b) => { const x = el('div'); x.append(el('span', '', a), typeof b === 'string' ? el('b', '', b) : b); rows.append(x); return x; };
  if (won) line('This stage', '+' + pay.toLocaleString()); line('This run', R.won.toLocaleString() + ' coins'); if (over) line('Stages cleared', String(R.stage - 1)); line('You have', coinTag(career.coins)).className = 'tot'; card.append(rows);
  const leave = () => { S.over = false; screen = 'gauntlet'; startAttract(e.track); }; card.append(btn(over ? 'Continue' : won ? 'Next stage' : 'Try again', leave, 'main')); card.append(btn('Career garage', () => { leave(); openGarage('career', 'gauntlet', 'back'); })); card.tabIndex = -1; $('results').replaceChildren(card); fanfare(won ? c.place === 1 ? 3 : 1 : 0); if (pay) P('coins', .8, { wait: .6 });
}
function careerResults() {
  const C = S.career, c = S.players[0], e = C.e, K = KINDS[e.kind], score = scoreOf(C, c), stars = starsFor(e, score), before = SEASONS.map((_, i) => seasonOpen(career, i)), had = career.stars[e.id] || 0, p = payout(career, e, stars, { points: c.points + (c.style || 0) * .5, drift: C.drift, ko: C.ko }), gears = gearPay(p); career.coins += p.total; career.gears += gears; career.runs++; if (stars > had) career.stars[e.id] = stars; keepCareer();
  const did = { duel: () => score ? 'Won by ' + score + ' m' : 'Lost the duel', race: () => 'Finished ' + ord(c.place), out: () => c.place === 1 ? 'Last one standing' : 'Out in ' + ord(c.place) + ' place', drift: () => 'Drifted ' + Math.floor(score).toLocaleString() + ' m', stunt: () => score.toLocaleString() + ' points', knock: () => score + ' knocked out', time: () => fmt(score) }[e.kind](), card = el('div', 'card prize'), rows = el('div', 'rows'), next = tourOf(e.season).slice(e.n).find(x => !career.stars[x.id] && levelOpen(career, x));
  card.append(el('h2', '', stars ? ['', 'One star', 'Two stars', 'Three stars', 'Four stars', 'Five stars'][stars] : 'No stars this time'), starRow(stars, e.stars), el('p', 'did', did)); if (stars < e.stars) card.append(el('p', 'hint', 'Next star: ' + K.ask(C.goals[stars]).toLowerCase() + '.'));
  for (const [n, v] of [['New stars', p.first], ['Repeat win', p.again], ['Style', p.style]]) if (v) { const r = el('div'); r.append(el('span', '', n), el('b', '', '+' + v.toLocaleString())); rows.append(r); } const tot = el('div', 'tot'); tot.append(el('span', '', 'You have'), purses()); if (gears) { const g = el('div'); g.append(el('span', '', 'Upgrade coins'), el('b', '', '+' + gears.toLocaleString())); rows.append(g); } rows.append(tot); card.append(rows);
  SEASONS.forEach((q, i) => { if (!before[i] && seasonOpen(career, i)) { card.append(el('p', 'note', 'New tour open: ' + q.name)); season = i; } }); const can = VEHICLES.map((_, i) => i).filter(i => !owns(i) && price(i) <= career.coins).sort((a, b) => price(b) - price(a))[0]; if (can !== undefined) card.append(el('p', 'note', 'You can afford the ' + VEHICLES[can].name + '.'));
  const leave = s => { S.over = false; screen = s; startAttract(e.track); }, more = stars && next && next.season === e.season; card.append(btn(more ? 'Next level' : 'Continue', () => { if (more) { event = next; leave('event'); } else leave('tour'); }, 'main'), btn('Try again', startEvent)); if (more) card.append(btn('Back to levels', () => leave('tour'))); if (can !== undefined) card.append(btn('Career garage', () => { S.over = false; screen = 'career'; startAttract(e.track); openGarage('career', 'career', 'back'); })); card.tabIndex = -1; $('results').replaceChildren(card); fanfare(stars === e.stars ? 3 : stars ? 1 : 0); if (p.total) P('coins', .8, { wait: .6 });
}
const SCREENS = {
  garage: garageScreen, cars: carsScreen, career: careerScreen, tour: tourScreen, event: eventScreen, gauntlet: gauntletScreen, arms: armsScreen, vr: vrScreen,
  home: () => {
    const m = el('div', 'modes'); [['Career', starsOf(career) ? '★ ' + starsOf(career) + '  and ' + career.coins.toLocaleString() + ' coins' : 'Win coins, unlock every car', 'career', '<path d="M16 8h22v12a11 11 0 0 1-22 0zM16 12H7c0 9 4 13 10 13M38 12h9c0 9-4 13-10 13M27 31v10M17 47h20M20 41h14"/>'], ['Time trial', 'Chase your own ghost', 'trial', '<circle cx="27" cy="31" r="19"/><path d="M27 31V20M21 5h12M27 5v7"/>'], ['Online', 'Up to eight drivers, live', 'online', '<circle cx="27" cy="27" r="21"/><path d="M6 27h42M27 6c-14 12-14 30 0 42M27 6c14 12 14 30 0 42"/>'], ['Gauntlet', career.run ? 'Stage ' + career.run.stage + ', ' + career.run.lives + (career.run.lives > 1 ? ' lives' : ' life') + ' left' : career.best ? 'Your best: stage ' + career.best : career.owned.length < TEAM ? 'Unlocks with 4 cars. You have ' + career.owned.length : 'Your whole garage, three lives', 'gauntlet', '<path d="M27 5 46 12v14c0 12-8 19-19 23C16 45 8 38 8 26V12z"/><path d="M29 14 20 28h13l-8 13"/>'], ['Weapon mode', career.bolts.toLocaleString() + ' weapon points', 'arms', '<circle cx="27" cy="27" r="18"/><circle cx="27" cy="27" r="6"/><path d="M27 3v12M27 39v12M3 27h12M39 27h12"/>'], ['Virtual reality', 'Tilt your phone to steer', 'vr', '<path d="M14 9h26a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V13a4 4 0 0 1 4-4z" transform="rotate(68 27 27)"/><path d="M6 14c3-5 8-8 13-9M48 40c-3 5-8 8-13 9"/>']].forEach(([a, b, f, d], q) => { const x = btn('', () => go(f), q ? '' : 'go'); x.innerHTML = '<svg viewBox="0 0 54 54" aria-hidden="true">' + d + '</svg>'; x.append(el('b', '', a), el('span', '', b)); m.append(x); });
    const b = el('div', 'bar'); b.append(btn('Garage', () => openGarage('career', 'home', 'back')), btn('Controls', () => go('controls')), btn('Settings', () => go('settings')), btn('Sound', () => go('sound')), el('span', 'by', 'Made by OTIX Games'));
    return [brand('h1'), ...(S.software ? [el('p', 'warn', SLOW)] : []), m, b];
  },
  controls: () => {
    const k = el('div', 'keys'); (touch ? [['Steer', 'Left thumb'], ['Gas', 'Always on'], ['Drift', 'Tap brake or drift while steering'], ['Nitro', 'Tap once'], ['Super nitro', 'Tap twice: invincible'], ['In the air', 'Brake: backflip. Drift: front flip. Drift + steer: roll']] : [['Steer', 'A, D or arrows'], ['Gas', 'Always on'], ['Brake', 'S or down'], ['Nitro', 'Space once'], ['Super nitro', 'Space twice: invincible'], ['Drift', 'Tap S or Shift while steering'], ['End a drift', 'Straighten up, or hit nitro'], ['In the air', 'S: backflip. S + A or D: spin'], ['Shift in the air', 'Front flip. With A or D: barrel roll'], ['Camera, reset', 'C, R'], ['Pause', 'Esc']]).forEach(([a, b]) => { const r = el('div'); r.append(el('span', '', a), el('b', '', b)); k.append(r); });
    return [head('Controls', () => go('home')), k, btn('Take the driving lessons', startTutorial, 'main')];
  },
  sound: () => { const lv = [[0, 'Off'], [1, 'Quiet'], [2, 'Medium'], [3, 'Loud']], pick = k => v => { prefs[k] = v; save(); SOUND.start(); SOUND.change(k, v); drawMenu(); if (k === 'effects') P('got', .7); if (k === 'voice' && v) SOUND.say('v_ready', 0); };
    return [head('Sound', () => go('home')), choice('Everything', [[0, 'On'], [1, 'Muted']], prefs.mute ? 1 : 0, v => { if (!!v !== !!prefs.mute) toggleMute(); drawMenu(); }), choice('Music', lv, prefs.music, pick('music')), choice('Engine and effects', lv, prefs.effects, pick('effects')), choice('Announcer', [[1, 'On'], [0, 'Off']], prefs.voice, pick('voice')), choice('Songs with strong language', [[0, 'Off'], [1, 'On']], prefs.explicit ? 1 : 0, v => { prefs.explicit = v; save(); drawMenu(); }), el('p', 'hint', touch ? 'A different song plays each race, and it speeds up on the final lap.' : 'Press M in a race to mute. A different song plays each race, and it speeds up on the final lap.')]; },
  settings: () => [head('Settings', () => go('home')), ...savedCard(), choice('Graphics', [[0, 'Auto'], [1, 'High'], [3, 'Medium'], [2, 'Low']], prefs.gfx, v => { prefs.gfx = v; save(); graphics(); drawMenu(); }),
    choice('Race screen', [[0, 'Clean'], [1, 'Full']], prefs.full ? 1 : 0, v => { prefs.full = v; save(); drawMenu(); }), field('Your device', deviceCard()), el('p', 'hint', 'Auto times your device while loading, gives it the best picture it can draw smoothly, and keeps adjusting as you race. Pick a level yourself to hold it there.'), ...(S.software ? [el('p', 'note', SLOW)] : []), field('Credits', credits())],
  trial: () => [head('Time trial', () => go('home')), field('Your car', carCard('trial')), colorPick('Paint', 'color'), choice('Time of day', [[0, 'Day'], [1, 'Golden hour']], prefs.gold ? 1 : 0, v => { prefs.gold = v; save(); startAttract(prefs.track); }), trackPick(prefs.track, setTrack), btn('Start driving', startTrial, 'main')],
  online: () => {
    const out = [head('Online', () => go('home'))];
    if (!NET.api) {
      if (!NET.ready) { out.push(el('p', 'note', 'Connecting…')); return out; } if (!SITE) { out.push(el('p', 'note', 'Online races aren’t available in this view. Open the game from its claude.ai link while signed in. Everything else works here.')); return out; }
      if (NET.why) out.push(el('p', 'note', NET.why)); if (NET.user) out.push(btn('Connect again', () => { NET.ready = false; drawMenu(); netInit(); }, 'main')); else if (NET.google) { const g = el('div', 'gsi'); out.push(el('p', 'hint', 'Sign in to see who’s online and race them, up to eight at a time. Other drivers see your driver name, never your email.'), g); setTimeout(() => googleButton(g).catch(() => { g.textContent = 'Google’s sign-in button didn’t load. Check your connection or ad blocker, then reload.'; }), 0); } else if (!NET.why) out.push(el('p', 'note', 'Google sign-in isn’t set up on this site yet, so online races are closed. Everything else works.')); return out;
    }
    const f = el('form', 'join'), i = el('input'); i.id = 'code'; i.maxLength = 4; i.placeholder = 'Code'; i.setAttribute('aria-label', 'Four-letter race code'); i.autocomplete = 'off'; i.spellcheck = false; const b = el('button', '', 'Join'); f.append(i, b); f.onsubmit = e => { e.preventDefault(); const c = i.value.toUpperCase().trim(); if (/^[A-Z]{4}$/.test(c)) enter(c, false); else { busy = 'A race code is four letters.'; drawMenu(); } };
    const list = el('div', 'opens'); Object.entries(opens).slice(0, 6).forEach(([c, n]) => { const x = btn('', () => enter(c, false)); x.append(el('b', '', c), el('span', '', n.slice(0, 4).join(', '))); list.append(x); });
    out.push(nameField(), colorPick('Paint', 'color'), carPick('Any car you like', 'kit'), btn('Create a race', () => enter(Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPRSTUVWXYZ'[Math.floor(Math.random() * 23)]).join(''), true), 'main'), field('Join with a code', f));
    out.push(field('Open races', Object.keys(opens).length ? list : el('p', 'hint', 'Nobody has a race open right now. Create one and it shows up here for everyone online.')));
    const on = NET.online, l = el('ul', 'drivers online'); on.slice(0, 60).forEach(p => { const r = el('li'), s = el('i'); s.style.background = COLORS[p.color]; const t = el('b', '', p.name + (p.me ? ' (you)' : '')); t.append(el('small', '', VEHICLES[p.kit].name)); r.append(s, t, p.code && !p.me ? btn('Join ' + p.code, () => enter(p.code, false)) : el('span', '', NOW[p.doing])); l.append(r); }); if (on.length > 60) l.append(el('li', 'hint', 'and ' + (on.length - 60) + ' more'));
    out.splice(1, 0, field('Online now: ' + on.length + (on.length === 1 ? ' driver' : ' drivers'), l)); if (SITE) { const b = el('p', 'hint signed', 'Signed in with Google. '); b.append(btn('Sign out', netSignOut)); out.push(b); }
    if (busy) out.push(el('p', 'note', busy)); return out;
  },
  lobby: () => {
    const ps = netPeers(), me = ps.find(p => p.me), host = ps.find(p => p.host), mine = host && host === me, cfg = NET.lastCfg || cleanCfg({}), out = [head('Race ' + NET.code, () => { netLeave(); go('online'); })];
    const push = o => { const c = { ...cfg, ...o }; NET.lastCfg = c; quiet(NET.room.presence({ cfg: c })); if ('t' in o) startAttract(o.t); drawMenu(); };
    const l = el('ol', 'drivers'); ps.forEach((p, i) => { const r = el('li'), s = el('i'); s.style.background = COLORS[p.color]; r.append(s, el('b', '', p.name + (p.me ? ' (you)' : '')), el('span', '', i > 7 ? 'Watching' : p.p.s ? 'On track' : p === host ? 'Host' : 'Ready')); l.append(r); });
    out.push(field(ps.length < 2 ? 'Drivers. Share the code ' + NET.code + ' to fill the grid' : ps.length + ' drivers', l));
    out.push(trackPick(cfg.t, t => push({ t }), !mine), choice('Laps', [1, 2, 3, 5].map(v => [v, v]), cfg.l, l => push({ l }), !mine), choice('Fill the grid with bots', [[1, 'Yes'], [0, 'No']], cfg.b, b => push({ b }), !mine), choice('Bot difficulty', LEVELS.map((x, i) => [i, x.name]), cfg.d, d => push({ d }), !mine), colorPick('Paint', 'color', () => quiet(NET.room.presence({ c: prefs.color }))), carPick('Any car you like', 'kit'));
    if (mine) { const n = ps.filter(p => p.p.s && !p.me).length; out.push(btn(n ? 'Start new race now' : 'Start race', netStart, 'main')); if (n) out.push(el('p', 'hint', n + (n > 1 ? ' drivers are' : ' driver is') + ' still in the last race. Starting pulls everyone into the new one.')); } else out.push(el('p', 'note', host ? 'Waiting for ' + host.name + ' to start the race.' : 'Finding the host…'));
    return out;
  },
};
let drawn = '';
function drawMenu() {
  if (racing()) return; const keep = drawn === screen ? panel.scrollTop : 0, a = document.activeElement, fid = panel.contains(a) ? (a.id || [...panel.querySelectorAll('button')].indexOf(a)) : null, val = a?.id === 'code' ? a.value : null;
  panel.dataset.screen = screen; panel.replaceChildren(...SCREENS[screen]()); drawn = screen; panel.scrollTop = keep;
  if (fid !== null) { const n = typeof fid === 'string' ? $(fid) : panel.querySelectorAll('button')[fid]; if (n) { if (val !== null) n.value = val; n.focus({ preventScroll: true }); } } layout();
}
async function enter(code, host) {
  if (enter.on) return; enter.on = true; busy = 'Joining ' + code + '…'; drawMenu(); NET.lastCfg = host ? { t: prefs.track, l: prefs.laps, b: 1, d: prefs.level } : null;
  try { await netJoin(code, prefs.name, prefs.color, host, NET.lastCfg, prefs.kit); go('lobby'); } catch (e) { busy = e?.code === 'limit_reached' ? 'No room for another race right now. Try again in a minute.' : 'Couldn’t join that race. Try again.'; drawMenu(); } enter.on = false;
}
let onlineKey = ''; NET.onOpen = o => { opens = o; if (screen !== 'online' || racing() || ['name', 'code'].includes(document.activeElement?.id)) return; const k = JSON.stringify([o, NET.online, NET.ready, !!NET.api, NET.user, NET.why]); if (k === onlineKey && NET.api) return; onlineKey = k; const y = panel.scrollTop; drawMenu(); panel.scrollTop = y; };
NET.onUser = () => { if (NET.user && /^Driver \d+$/.test(prefs.name)) { prefs.name = cleanName(NET.user.name); save(); } tellNet(); };
const tellNet = () => { const m = S.mode, k = prefs.kit; netStatus(!racing() ? 'menu' : m === 'online' ? 'online' : m === 'trial' ? 'trial' : S.career?.e.gaunt ? 'gaunt' : 'career', prefs.name, prefs.color, k); }; setInterval(tellNet, 1500);
let lobbyKey = '';
NET.onLobby = ps => { if (racing() || screen !== 'lobby') return; const c = NET.lastCfg, k = JSON.stringify([ps.map(p => [p.id, p.name, p.color, p.kit, p.host, !!p.p.s]), c]); if (k === lobbyKey) return; lobbyKey = k; if (c && c.t !== S.track) startAttract(c.t); else drawMenu(); };
NET.onRace = r => { screen = 'lobby'; startOnline(r); };
NET.onLost = () => { busy = 'The connection to that race was lost.'; screen = 'online'; if (racing()) startAttract(); else drawMenu(); };

function quit() { const net = S.mode === 'online' && NET.room; if (net) { quiet(NET.room.presence({ s: null, b: null })); screen = 'lobby'; } if (S.career?.e.gaunt && !S.over) loseLife(); S.over = false; lobbyKey = ''; startAttract(net && NET.lastCfg ? NET.lastCfg.t : prefs.track); }
function again() { if (S.mode === 'online') return quit(); S.tut ? startTutorial() : S.career?.e.single ? startSingle(S.career.e.single) : S.career ? startEvent() : S.mode === 'trial' ? startTrial() : startRace(); }
function togglePause() {
  if (S.over || !racing()) return; S.paused = !S.paused; last = performance.now(); const p = $('pause'); p.hidden = !S.paused; P(S.paused ? 'pause' : 'resume', .7); sound(); if (!S.paused) return; const net = S.mode === 'online', box = el('div', 'card');
  box.append(el('h2', '', net ? 'Race menu' : 'Paused')); if (net) box.append(el('p', 'hint', 'The race keeps running online.')); box.append(btn('Resume', togglePause, 'main')); if (S.career?.e.gaunt) box.append(el('p', 'hint', 'Quitting now costs you a life.')); else if (!net) box.append(btn('Restart', again)); box.append(btn(prefs.mute ? 'Sound off' : 'Sound on', toggleMute, 'mute'), btn(net ? 'Back to lobby' : 'Quit to menu', quit)); p.replaceChildren(box); box.querySelector('.main').focus();
}
$('menu').onclick = togglePause;
function showResults() { if (S.career?.e.single) singleResults(); else if (S.career?.e.gaunt) gauntletResults(); else if (S.career) careerResults(); else fillResults(true); $('results').hidden = false; $('results').firstChild.focus(); }
function fillResults(first) {
  const box = $('results'), tb = el('table'), o = order(), best = o[0]?.finish || 0;
  o.forEach((c, i) => { const r = el('tr', S.players.includes(c) ? 'me' : ''), s = el('i'); s.style.background = COLORS[c.color]; const n = el('td'); n.append(s, document.createTextNode(c.name)); r.append(el('td', 'n', i + 1), n, el('td', 't', c.finish ? i ? '+' + (c.finish - best).toFixed(2) : fmt(c.finish) : 'Racing')); tb.append(r); });
  if (!first) { box.querySelector('table').replaceWith(tb); return; }
  const P = S.players, w = P.length > 1 ? (P[0].finish < P[1].finish ? P[0] : P[1]) : null, pl = o.indexOf(P[0]) + 1, laps = P.flatMap(c => c.lapTimes), card = el('div', 'card');
  card.append(el('h2', '', w ? w.name + ' wins the duel' : pl === 1 ? 'You won' : 'You finished ' + ord(pl)), el('p', 'hint', TRACKS[S.track].name + ', best lap ' + fmt(Math.min(...laps)) + (P[0].points && !w ? ', stunts ' + P[0].points.toLocaleString() + ' points' : w ? ', stunts ' + P.map(p => p.points.toLocaleString()).join(' to ') : '')), tb, btn(S.mode === 'online' ? 'Back to lobby' : 'Race again', again, 'main')); if (S.mode !== 'online') card.append(btn('Main menu', quit)); if (S.mode === 'online' && P[0].finish) { const beat = o.length - pl, rivals = o.filter(c => c.kind === 'remote').length, won = 40 + beat * 15 + rivals * 40 + (pl === 1 ? 60 : 0); career.globes += won; keepCareer(); const g = el('p', 'note'); g.append('Online coins earned: ', coinTag(won, 'globe')); tb.before(g); SOUND.play('coins', .7, { wait: .6 }); }
  card.tabIndex = -1; box.replaceChildren(card);
}

document.body.classList.toggle('touch', touch);
// ---- the way in: studio card, title while things load, then any key
const intro = $('intro'); let pressed = false, gate = SITE ? 'wait' : 'done', loaded = false, shown = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0; 
let gateUp; const gateShown = new Promise(f => { gateUp = f; }); // the heavy graphics set-up waits for this, so sign-in is never stuck behind it
function openGate() { // on our own site: the studio logo, then sign-in, while the game goes on loading behind it
  if (gate === 'done' || !NET.ready || !intro.isConnected) return; if (NET.user || !NET.google) return passGate(gate === 'open'); if (!shown) return;
  const g = $('gate'), box = g.querySelector('.gsi'); g.querySelector('.note').textContent = NET.why || ''; g.querySelector('.note').hidden = !NET.why; intro.classList.add('gated'); g.hidden = false; intro.dataset.step = 'title';
  if (gate !== 'open' || box.dataset.n !== NET.google.nonce) { gate = 'open'; box.dataset.n = NET.google.nonce; box.replaceChildren(); // every check needs a fresh button
    googleButton(box).then(() => { let n = 0; const look = setInterval(() => { const f = box.querySelector('iframe'); if (f ? f.offsetHeight > 20 && getComputedStyle(f).visibility === 'visible' && f.getClientRects().length : ++n > 12) { clearInterval(look); setTimeout(gateUp, 250); } }, 80); }, () => { gateUp(); box.textContent = 'Google’s sign-in button didn’t load. Check your connection or ad blocker, or play as a guest.'; }); } // Google swaps its real button in a moment later
}
function passGate(seen) { // signed in, or playing as a guest: straight into the game, as soon as it has loaded
  gate = 'done'; gateUp(); $('gate').hidden = true; intro.classList.remove('gated'); pressed = seen; if (seen) audioStart(); stepIn();
}
$('guest').onclick = e => { e.stopPropagation(); passGate(true); };
const stepIn = () => { if (!shown) return; if (gate !== 'done') return openGate(); if (!loaded) { intro.dataset.step = 'title'; return; } if (pressed) return enterGame({ type: 'gate' }); if (intro.dataset.step === 'ready') return; intro.dataset.step = 'ready'; const b = $('start'); b.textContent = touch ? 'Tap to start' : 'Press any key to start'; b.hidden = false; b.focus({ preventScroll: true }); };
setTimeout(() => { shown = 1; stepIn(); }, 2900); stepIn();
function enterGame(e) {
  if (gate === 'open' && intro.isConnected) return; // the sign-in buttons take the clicks and keys
  if (!intro.isConnected || intro.classList.contains('gone')) return; if (e.type === 'keydown') { if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return; e.preventDefault(); e.stopImmediatePropagation(); }
  if (e.type !== 'gate' && intro.dataset.step !== 'ready') { shown = 1; stepIn(); return; } audioStart(); SOUND.music('menu'); intro.classList.add('gone'); document.body.classList.remove('arriving'); if (newcomer()) startTutorial(); setTimeout(() => { intro.remove(); if (!touch) panel.querySelector('button')?.focus({ preventScroll: true }); }, 420);
}
addEventListener('keydown', enterGame, true); intro.addEventListener('click', enterGame);
if (SITE) {
  const laps = () => Object.fromEntries(TRACKS.map(t => [t.id, store.get('best4.' + t.id, 0)]).filter(l => l[1] > 0));
  CLOUD = cloudSaves({
    read: () => ({ career, laps: laps(), me: { name: prefs.name, driver: prefs.driver, color: prefs.color }, taught: store.get('taught', 0) | 0, school: store.get('school', 0) | 0, chain: +store.get('chain', 0) || 0 }),
    write: v => { career = cleanSave(v.career); keepCareer(); event = null; for (const t of TRACKS) { const n = +v.laps?.[t.id]; store.set('best4.' + t.id, n > 0 ? n : 0); } const me = v.me || {}; if (typeof me.name === 'string' && me.name) prefs.name = cleanName(me.name); if (DRIVERS[me.driver]) prefs.driver = me.driver; if (COLORS[me.color]) prefs.color = me.color; save(); for (const k of ['taught', 'school', 'chain']) store.set(k, +v[k] || 0); if (S.ready && !racing() && !garage) { if (screen === 'event') screen = 'career'; drawMenu(); } },
    fresh: () => ({ career: blankCareer(), laps: {}, me: { name: cleanName(NET.user?.name || 'Driver'), driver: 0, color: prefs.color }, taught: 0, school: 0, chain: 0 }),
    busy: () => (racing() && !S.over) || !!garage, told: () => { if (S.ready && !racing() && screen === 'settings') drawMenu(); }, gone: () => { netSignOut().then(() => { NET.why = 'The progress saved to this account was deleted, so you were signed out. Sign in again to save what’s on this device.'; if (S.ready && !racing()) drawMenu(); }); } }, store);
  const heard = NET.onUser; NET.onUser = () => { heard(); if (!NET.user) { CLOUD.stop(); return openGate(); } // a returning driver's garage has to be here before we decide whether they need driving school
    const box = $('gate')?.querySelector('.gsi'); if (box && gate === 'open') box.textContent = 'Getting your progress'; Promise.race([CLOUD.start(), new Promise(f => setTimeout(f, store.get('cloud', null) ? 2500 : 7000))]).then(openGate); };
  NET.onSignOut = async () => { await Promise.race([CLOUD.flush(), new Promise(f => setTimeout(f, 4000))]); CLOUD.stop(); }; netInit();
  document.addEventListener('visibilitychange', () => { if (document.hidden) CLOUD.flush(true); }); addEventListener('online', () => CLOUD.soon(1000));
}
let wiping = 0;
function savedCard() { // where your progress is kept, in Settings
  if (!SITE) return []; const say = !NET.user && NET.why || { saved: 'Saved to your Google account.', waiting: 'Not saved to your account yet. It will be, as soon as the connection is back.' }[CLOUD.state] || (NET.user ? 'Saved on this device. Checking your account.' : 'Saved only on this device. Sign in with Google to keep it when you change phones.'), p = el('p', 'hint', say), box = [p];
  if (!NET.user) box.push(btn('Sign in', () => go('online'))); else box.push(btn(wiping === 1 ? 'Tap again to delete it for good' : wiping === 2 ? 'That didn’t work. Try again' : 'Delete saved progress', async () => { if (wiping !== 1) { wiping = 1; drawMenu(); setTimeout(() => { if (wiping === 1) { wiping = 0; if (screen === 'settings' && !racing()) drawMenu(); } }, 5000); return; } try { await CLOUD.erase(); wiping = 0; await netSignOut(); } catch { wiping = 2; } drawMenu(); }));
  return [field('Your progress', ...box)];
}
loadAssets(p => { $('bar').style.transform = `scaleX(${p * .92})`; $('loading').textContent = 'Loading ' + Math.round(p * 100) + '%'; }, TRACKS[clamp(prefs.track, 0, TRACKS.length - 1)].biome).then(async () => { if (SITE) await Promise.race([gateShown, new Promise(f => setTimeout(f, 9000))]); $('loading').textContent = 'Matching the graphics to your ' + (touch ? 'phone' : 'computer'); startAttract(clamp(prefs.track, 0, TRACKS.length - 1)); await new Promise(f => setTimeout(f, 30)); await measure(); graphics(); if (screen === 'home') drawMenu(); renderer.compile(scene, S.views[0].cam); renderer.compile(film3.smoke.scene, S.views[0].cam); if (!SITE) netInit(); last = performance.now(); requestAnimationFrame(frame); S.ready = true; loaded = true; stepIn(); setTimeout(async () => { await M3D.need([prefs.kit, career.car]).catch(() => {}); for (const id of Object.keys(LANDS)) await ASSETS.land?.(id).catch(() => {}); }, 1500); }); // the other lands, while you look at the menu
S.renderer = renderer; S.film = film3; S.api = { runEvent: (id, car) => { event = EVENTS.find(e => e.id === id); career.car = car ?? career.car; startEvent(); }, careerTick, careerNow: () => career, starsNow: () => starsFor(S.career.e, scoreOf(S.career, S.players[0])), keepPace, graphics, step, order, startRace, startTrial, humanInput, prefs, quit };
}
