// Ramps, flight, tricks, crashes, and the nitro bottles standing in the road.
'use strict';
const GRAVITY = 22, FLIP = 6.6; // m/s^2, rad/s: a full flip fits in a good jump

// ---- layout: worked out from the track shape, so every online player gets the same one
function layStunts(t, seed) {
  const r = rng(seed * 31 + 5), score = i => { let s = 0; for (let j = -18; j < 62; j++) s += Math.abs(t.k[mod(i + j, t.n)]) * (j < 10 ? 3 : 1); return s; } /* a straight run-up matters most */, all = [];
  // forks first: a ridge of rock splits the road in two for about 110 m
  t.forks = []; { const c = []; for (let i = 70; i < t.n - 140; i += 3) { let k = 0, m = 0; for (let j = -8; j <= 62; j += 2) { const v = Math.abs(t.k[mod(i + j, t.n)]); k = Math.max(k, v); m += v; } if (k < .021 && !t.busy(i) && !t.busy(i + 58)) c.push([k + Math.abs(m / 36 - .006) * .5, i]); } c.sort((a, b) => a[0] - b[0]); // a gentle bend is best: you can't see round it
    for (const [, a] of c) { if (t.forks.length === Math.round(t.len / 1500)) break; if (t.forks.every(f => Math.min(mod(a - f.a, t.n), mod(f.a - a, t.n)) > t.n / 5)) t.forks.push({ a, b: a + 55, side: r() < .5 ? -1 : 1 }); } }
  for (let i = 42; i < t.n - 80; i += 3) if (t.forks.every(f => mod(i - f.a + 80, t.n) > 144) && !t.busy(i) && !t.busy(i + 60)) all.push([score(i), i]);
  all.sort((a, b) => a[0] - b[0]); t.ramps = []; const most = Math.round(t.len / 400), rows = Math.round(t.len / 215); // a ramp every 400 m or so
  for (const [s, i] of all) { if (t.ramps.length === most || (t.ramps.length > 4 && s > 1.7)) break; if (t.ramps.every(q => Math.min(mod(i - q.i, t.n), mod(q.i - i, t.n)) > 88)) t.ramps.push({ i }); }
  const drop = q => t.y[q.i] - t.y[mod(q.i + 42, t.n)], tw = t.ramps.slice(1).sort((a, b) => drop(b) - drop(a)).slice(0, Math.max(1, most >> 2)); // the roll needs the most air
  t.ramps.forEach((q, k) => Object.assign(q, { off: k % 2 ? -5 : 5, w: 3.7, len: k % 4 ? 15 : 18, h: k % 4 ? 2.5 : 3.3, twist: tw.includes(q) ? 1 : 0 }));
  t.bottles = [];
  for (let c = 0; c < rows; c++) {
    let i = Math.round((c + .55) * t.n / rows); const q = t.ramps.find(q => mod(i - q.i + 24, t.n) < 40); if (q) i = q.i + 22;
    const off = (r() - .5) * 13; for (let k = 0; k < 3; k++) t.bottles.push({ i: mod(i + k * 4, t.n), off: clamp(off + (k - 1) * (r() - .5) * 5, -8.4, 8.4) });
  }
}
// Height of any ramp at a spot, and how steep it is along (ds) and across (dn) the road
const NO_RAMP = { h: 0, ds: 0, dn: 0, ramp: null };
function rampAt(t, prog, off) {
  for (const q of t.ramps) {
    const s = (mod(prog, t.n) - q.i) * t.step; if (s < 0 || s > q.len || Math.abs(off - q.off) > q.w + .12) continue;
    const u = s / q.len, p = u ** 1.5, dp = 1.5 * Math.sqrt(u) / q.len, e = clamp((off - q.off) / q.w, -1, 1), k = q.twist ? 1 - .42 * e : 1; // a twist ramp is higher on its left
    return { h: q.h * p * k, ds: q.h * dp * k, dn: q.twist ? -q.h * p * .42 / q.w : 0, ramp: q };
  }
  return NO_RAMP;
}
const trackSlope = (t, i) => (t.y[(i + 1) % t.n] - t.y[mod(i - 1, t.n)]) / (2 * t.step);

// ---- ramps are solid: no part of the car may enter their sides or back
const OUTLINE = [[0, 0]]; for (const f of [-2, -1, 0, 1, 2]) for (const r of [-.98, .98]) OUTLINE.push([f, r]); OUTLINE.push([2, 0], [-2, 0]);
function hitRamps(c, t) {
  if (c.crash || c.br) return;
  for (const q of t.ramps) {
    let s = mod(c.prog, t.n) - q.i; if (s > t.n / 2) s -= t.n; s *= t.step; if (s < -3 || s > q.len + 3 || Math.abs(c.off - q.off) > q.w + 3) continue;
    const here = rampAt(t, c.prog, c.off); if (here.ramp === q && c.y - c.gy > here.h - .6) continue; // riding on top
    const tx = t.tx[c.idx], tz = t.tz[c.idx], hx = Math.sin(c.yaw), hz = Math.cos(c.yaw), a = hx * tx + hz * tz, b = -hx * tz + hz * tx; let side = 0, back = 0, sgn = 0;
    for (const [f, r] of OUTLINE) { // along: a f + b r, across: b f - a r ... the car's own right is (-hz, hx)
      const sp = s + a * f + (-hz * tx + hx * tz) * r, o = c.off + b * f + (hz * tz + hx * tx) * r - q.off; if (sp <= 0 || sp >= q.len || Math.abs(o) >= q.w) continue;
      const k = q.twist ? 1 - .42 * o / q.w : 1; if (q.h * (sp / q.len) ** 1.5 * k - (c.y - c.gy) < .4) continue;
      const ds = q.w - Math.abs(o), db = q.len - sp; if (db < ds && Math.abs(c.off - q.off) < q.w + .4 && s > q.len - .8) back = Math.max(back, db); else if (ds > side) { side = ds; sgn = Math.sign(c.off - q.off) || 1; }
    }
    const push = (nx, nz, d) => { c.x += nx * d; c.z += nz * d; const v = c.vx * nx + c.vz * nz; if (v < 0 && mighty(c)) { shrug(c, t, back ? Math.sign(c.off - q.off) || 1 : sgn * .5); return; } if (v < 0) { c.vx -= nx * v * 1.25; c.vz -= nz * v * 1.25; if (v < -3) c.bump = Math.max(c.bump, Math.min(1, -v / 20)); if (v < (c.kind === 'human' ? -8 : -24) && wreckable(c)) { crash(c, 10); c.vx = nx * 5 + c.vx * .4; c.vz = nz * 5 + c.vz * .4; } } };
    if (back) push(tx, tz, back + .01); else if (side) push(-tz * sgn, tx * sgn, Math.min(side, 1.2) + .01); if (back || side) updateProgress(c, t);
  }
}
// ---- vertical motion, after the car has moved sideways
function stepHeight(c, inp, dt, t) {
  let q = c.br ? NO_RAMP : rampAt(t, c.prog, c.off); if (c.gy + q.h - c.y > .6) q = NO_RAMP; // under or beside it, not on it
  const g = c.gy + q.h;
  const tx = t.tx[c.idx], tz = t.tz[c.idx], along = trackSlope(t, c.idx) + q.ds + (c.climb || 0), climb = (c.vx * tx + c.vz * tz) * along + (-c.vx * tz + c.vz * tx) * q.dn;
  if (!c.air && !c.crash) {
    if (c.y + (c.vy - GRAVITY * dt) * dt > g + .05 && c.vy > 1) { // the road fell away: airborne
      c.vy = Math.min(c.vy, 14.5); Object.assign(c, { launch: c.vy, air: true, airT: 0, sp: 0, sr: 0, sy: 0, wp: 0, wr: 0, wy: 0, drift: false });
      c.spinT = 0; if (c.onTwist) { const T = (c.vy + Math.sqrt(c.vy * c.vy + 2 * GRAVITY * Math.max(0, c.y - g))) / GRAVITY; if (T > .55) { c.spinT = T * .8; c.wr = 5.75 / c.spinT; } } // a twist ramp rolls you exactly once
    } else {
      c.y = g; c.vy = climb; c.onTwist = q.ramp?.twist && (mod(c.prog, t.n) - q.ramp.i) * t.step > q.ramp.len * .8; const hx = Math.sin(c.yaw), hz = Math.cos(c.yaw), a = hx * tx + hz * tz, b = -hx * tz + hz * tx, k = Math.min(1, dt * 16);
      c.pitch += (-Math.atan(a * along + b * q.dn) - c.pitch) * k; c.roll += (-Math.atan(-b * along + a * q.dn) - c.roll) * k; return;
    }
  }
  c.vy -= GRAVITY * dt; c.y += c.vy * dt;
  if (c.crash) { stepWreck(c, dt, t, g); return; }
  c.airT += dt;
  // in the air: brake = backflip, drift + gas = front flip, steer = flat spin, drift + steer = barrel roll
  // For a person each stunt needs a fresh press, so keys still held from the road can't start one by accident
  const hand = c.kind === 'human'; if (c.airT < .03) c.armB = c.armD = !hand; if (!inp.brake) c.armB = true; if (!inp.drift) c.armD = true; const dk = inp.drift && c.armD, bk = inp.brake > .3 && c.armB, side = Math.abs(inp.steer) > .2;
  c.drift = false; const roll = dk && side, wantP = bk && !(hand && side) ? -FLIP : dk && !roll && inp.gas > .3 ? FLIP : null, wantR = roll ? inp.steer * FLIP * 1.05 : null, wantY = !roll && side && (hand ? bk : true) ? -inp.steer * 5.6 : null;
  const flown = Math.atan2(c.vx, c.vz), k = Math.min(1, dt * 11), home = Math.min(1, dt * 7), near = (a, to) => wrapAngle(a - to);
  c.wp += ((wantP ?? -near(c.pitch, clamp(-c.vy * .012, -.2, .2)) * 5.5) - c.wp) * (wantP === null ? home : k);
  const free = c.airT < c.spinT; if (!free) c.wr += ((wantR ?? -near(c.roll, 0) * 5.5) - c.wr) * (wantR === null ? home : k);
  c.wy += ((wantY ?? -near(c.yaw, flown) * 5) - c.wy) * (wantY === null ? home : k);
  c.pitch += c.wp * dt; c.roll += c.wr * dt; c.yaw = wrapAngle(c.yaw + c.wy * dt); c.sp += c.wp * dt; c.sr += c.wr * dt; c.sy += c.wy * dt;
  const turn = clamp(wrapAngle(Math.atan2(tx, tz) + (c.turnBy || 0) - flown - (hand && !roll && !bk ? inp.steer * .13 : 0)), -.9 * dt, .9 * dt), cs = Math.cos(turn), sn = Math.sin(turn), vx = c.vx * cs + c.vz * sn; c.vz = c.vz * cs - c.vx * sn; c.vx = vx; // a little help following the road
  if (c.y <= g && c.vy <= climb + .01) land(c, g, climb, flown);
}
const times = n => ['', '', 'Double ', 'Triple ', 'Quad '][Math.min(4, n)];
function land(c, g, climb, flown) {
  c.pitch = wrapAngle(c.pitch); c.roll = wrapAngle(c.roll); if (Math.abs(c.pitch) > Math.PI / 2) { c.pitch = wrapAngle(c.pitch - Math.PI); c.roll = wrapAngle(c.roll - Math.PI); c.yaw = wrapAngle(c.yaw + Math.PI); }
  const up = Math.cos(c.pitch) * Math.cos(c.roll), hit = climb - c.vy; c.y = g; c.air = false; c.bump = Math.max(c.bump, Math.min(.8, hit / 26)); c.squash = Math.min(.16, hit * .011); c.dust = 1; c.landed = { v: hit, tilt: c.pitch, bad: up < .35 };
  if (up < .35) { if (mighty(c)) { c.pitch = c.roll = 0; c.vy = climb; return; } crash(c, hit); return; }
  c.vy = climb; const flips = Math.round(Math.abs(c.sp) / 6.283 - .08), rolls = Math.round(Math.abs(c.sr) / 6.283 - .08), spins = Math.round(Math.abs(c.sy) / 6.283 - .1), names = [];
  if (up < .78) { const k = .7; c.vx *= k; c.vz *= k; c.event = { text: 'Rough landing' }; return; }
  const face = wrapAngle(c.yaw - flown); if (Math.abs(face) > .9) { c.yaw = wrapAngle(c.yaw - face * .75); c.vx *= .8; c.vz *= .8; }
  if (flips) names.push(times(flips) + (c.sp < 0 ? 'backflip' : 'front flip')); if (rolls) names.push(times(rolls) + 'barrel roll'); if (spins) names.push(spins * 360 + ' spin');
  let pts = flips * 500 + rolls * 400 + spins * 300; if (names.length > 1) pts *= 1.5; if (c.airT > .85) pts += Math.round(c.airT * 10) * 10;
  if (!pts) return; pts = Math.round(pts); c.points += pts; c.nitro = Math.min(1, c.nitro + .06 + .28 * (flips + rolls + spins));
  const text = names.join(' + ') || 'Big air'; c.event = { text: text[0].toUpperCase() + text.slice(1).toLowerCase() + '  +' + pts, good: true };
}
function crash(c, hit) {
  const v = Math.hypot(c.vx, c.vz); Object.assign(c, { crash: 2.2, over: 0, wrecks: (c.wrecks || 0) + 1, air: false, boost: false, drift: false, vy: Math.min(9, 3 + hit * .22), wp: (c.wp || 2) + v * .09, wr: (c.wr || 0) + (Math.random() - .5) * v * .22, wy: (Math.random() - .5) * 5, bump: 1, event: { text: 'Wrecked', wreck: true } });
}
function stepWreck(c, dt, t, g) { // tumbling: bounce, scrape, slow down, then back on the road
  c.pitch += c.wp * dt; c.roll += c.wr * dt; c.yaw = wrapAngle(c.yaw + c.wy * dt);
  if (c.y < g) { c.y = g; if (c.vy < -3) { c.bump = Math.max(c.bump, Math.min(1, -c.vy / 14)); c.dust = 1; } c.vy = c.vy < -2 ? -c.vy * .38 : 0; const k = 1 - 2.6 * dt; c.vx *= k; c.vz *= k; c.wp *= 1 - 2 * dt; c.wr *= 1 - 2 * dt; c.wy *= 1 - 2 * dt; if (Math.random() < dt * 20) c.dust = 1; }
  if ((c.crash -= dt) <= 0) { respawn(c, t); c.safe = 2; const s = 24; c.vx = Math.sin(c.yaw) * s; c.vz = Math.cos(c.yaw) * s; }
}

// ---- nitro: floating pickups with no body. Drive through one and it vanishes into the tank.
const BOTTLE = 2.3, BACK_AFTER = 6, _q = new THREE.Quaternion(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const newBottles = t => t.bottles.map((b, k) => { const p = trackPoint(t, b.i, b.off); return { x: p.x, y: p.y + .35 + (b.h || 0), z: p.z, wait: 0, size: 1, turn: k }; });
function stepBottles(list, cars, dt) {
  for (const b of list) {
    if (b.wait > 0) { b.wait -= dt; continue; }
    for (const c of cars) {
      if (c.gone) continue; const dx = b.x - c.x, dz = b.z - c.z; if (dx * dx + dz * dz > 9) continue;
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw); if (Math.abs(dx * s + dz * k) > 2.5 || Math.abs(-dx * k + dz * s) > 1.6 || Math.abs(b.y - c.y) > 2) continue;
      b.wait = BACK_AFTER; b.size = 0; b.pop = true; if (c.kind !== 'remote' && !c.finish) { c.nitro = Math.min(1, c.nitro + .4); c.got = 1; } break;
    }
  }
}
function bottleMesh(n) {
  const A = ASSETS.scan, geo = A ? rough(A.props.bottle, 9) : new THREE.CylinderGeometry(.18, .18, .6, 12).translate(0, .3, 0), g = new THREE.Group();
  const body = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial(A ? { map: A.tex['p-bottle'], emissiveMap: A.tex['p-bottle'], emissive: '#6cc4ff', emissiveIntensity: 1, metalness: .3, roughness: .3 } : { color: '#1f8bff', emissive: '#0a4aa0' }), n);
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), r = x.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(120,205,255,.75)'); r.addColorStop(.45, 'rgba(50,140,255,.28)'); r.addColorStop(1, 'rgba(20,80,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128);
  const glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.1, 3.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), n);
  body.frustumCulled = glow.frustumCulled = false; g.add(body, glow); return g;
}
function poseBottles(mesh, list, dt = 0, cam, eyes) { // spin, hover, and swell back into view when they return
  const [body, glow] = mesh.children;
  let i = 0; list.forEach(b => { b.turn += dt * 2.2; b.size = b.wait > 0 ? 0 : Math.min(1, b.size + dt * 3); const y = b.y + Math.sin(b.turn * 1.3) * .12, k = b.size; if (k <= 0 || eyes && !eyes.some(e => (e.x - b.x) ** 2 + (e.z - b.z) ** 2 < 90000)) return; // nothing past 300 m
    body.setMatrixAt(i, _m.compose(_w.set(b.x, y, b.z), _q.setFromAxisAngle(_up, b.turn), _s.setScalar(BOTTLE * k + 1e-5))); glow.setMatrixAt(i, _m.compose(_w.set(b.x, y + .7, b.z), cam ? cam.quaternion : _q, _s.setScalar((.9 + .1 * Math.sin(b.turn * 3)) * k + 1e-5))); i++; }); body.count = glow.count = i; body.visible = glow.visible = i > 0;
  body.instanceMatrix.needsUpdate = glow.instanceMatrix.needsUpdate = true;
}

// ---- the ramps themselves: a curved deck of planks on solid sides
function rampMeshes(t) {
  const g = new THREE.Group(), A = ASSETS.scan;
  for (const q of t.ramps) {
    const N = 14, deck = { p: [], u: [] }, side = { p: [], u: [] }, edge = { p: [], u: [] }, at = (k, o, h) => { const p = trackPoint(t, q.i + k / N * q.len / t.step, q.off + o); return [p.x, p.y + h, p.z]; }, top = (k, o) => rampAt({ ...t, ramps: [q] }, q.i + Math.min(.9999, k / N) * q.len / t.step, q.off + o).h;
    const quad = (B, a, b, c, d, ua, ub, uc, ud) => { B.p.push(...a, ...b, ...c, ...b, ...d, ...c); B.u.push(...ua, ...ub, ...uc, ...ub, ...ud, ...uc); };
    for (let k = 0; k < N; k++) {
      const L = k / N * q.len / 3, M = (k + 1) / N * q.len / 3, w = q.w;
      quad(deck, at(k, -w, top(k, -w) + .02), at(k, w, top(k, w) + .02), at(k + 1, -w, top(k + 1, -w) + .02), at(k + 1, w, top(k + 1, w) + .02), [0, L], [w / 1.5, L], [0, M], [w / 1.5, M]);
      for (const s of [-1, 1]) { const o = s * w, i = s * (w - .35), a = at(k, o, -.2), b = at(k, o, top(k, o) + .02), c = at(k + 1, o, -.2), d = at(k + 1, o, top(k + 1, o) + .02), H = h => h / 2; s < 0 ? quad(side, a, b, c, d, [L * 1.5, 0], [L * 1.5, H(top(k, o))], [M * 1.5, 0], [M * 1.5, H(top(k + 1, o))]) : quad(side, b, a, d, c, [L * 1.5, H(top(k, o))], [L * 1.5, 0], [M * 1.5, H(top(k + 1, o))], [M * 1.5, 0]);
        const lo = Math.min(o, i), hi = Math.max(o, i); quad(edge, at(k, lo, top(k, lo) + .05), at(k, hi, top(k, hi) + .05), at(k + 1, lo, top(k + 1, lo) + .05), at(k + 1, hi, top(k + 1, hi) + .05), [0, L], [.2, L], [0, M], [.2, M]); }
    }
    { const w = q.w, a = at(N, -w, -.2), b = at(N, w, -.2), c = at(N, -w, top(N, -w)), d = at(N, w, top(N, w)); quad(side, b, a, d, c, [0, 0], [3, 0], [0, 1.5], [3, 1.5]); }
    const make = (B, o, deep) => { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); e.computeVertexNormals(); const m = new THREE.Mesh(e, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...o })); m.castShadow = m.receiveShadow = true; m.userData.keepMap = true; if (A && deep) parallax(m.material, 't-planks-h', .05, 45); g.add(m); };
    make(deck, { map: A?.tex['t-planks'] || null, color: A ? '#ffffff' : '#c8a064' }, 1); make(side, { map: A?.tex['t-plate'] || null, color: A ? '#d8dde0' : '#8a9297' }); make(edge, { map: A?.tex['t-plate'] || null, color: q.twist ? '#38a9ff' : '#ff5a36' });
  }
  return g;
}
