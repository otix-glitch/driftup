// Things in the way. Boulders and concrete blocks are solid and will wreck you; drums, kegs and
// crates smash and tumble. Also decides where the canyon walls and the tunnel go.
'use strict';
const OB = { drum: { r: .3, h: .88 }, keg: { r: .33, h: .93 }, crate: { r: .42, h: .46 } };
const BIG = 1.9; // how much larger than life the smashable things are
function layObstacles(t, seed, biome) {
  const sea = biome === 'harbour', long = t.len / 1800;
  const r = rng(seed * 57 + 11), n = t.n, free = (i, pad = 0) => { const j = mod(i, n); return j > 24 + pad && j < n - 48 - pad && !t.busy(j, pad) && t.ramps.every(q => { const d = mod(j - q.i, n); return d > 68 + pad && d < n - 20 - pad; }); };
  // tunnel: 44 samples (about 90 m) clear of ramps and their landings, on the gentlest stretch left
  t.tunnel = null; let best = 1e9; for (let i = 30; i < n - 100; i += 4) { let ok = t.forks.every(f => mod(i - f.a + 64, n) > 140), k = 0; for (let j = -8; j <= 52; j += 4) { ok &&= free(i + j); k += Math.abs(t.k[mod(i + j, n)]); } if (ok && k < best) { best = k; t.tunnel = { a: i, b: i + 44 }; } }
  const inTunnel = i => t.tunnel && mod(i, n) > t.tunnel.a - 6 && mod(i, n) < t.tunnel.b + 6;
  // canyon wall height, for each side and sample
  t.cliff = [-1, 1].map((s, w) => { const h = []; for (let i = 0; i < n; i++) { const p = trackPoint(t, i, s * 30), j = i, wave = Math.sin(j / n * 6.283 * Math.round(5 * long) + w * 2.6 + seed) + .55 * Math.sin(j / n * 6.283 * Math.round(11 * long) + w * 4.1); let H = smooth(-.15, .7, wave) * (19 + 9 * Math.sin(j * .11 + w));
      const start = Math.min(smooth(26, 44, j), smooth(26, 46, n - j)); H *= start * (t.calm ?? 1); if (sea && p.x < 12) H = 0; // keep the harbour's sea view
      if (Math.sign(t.k[i]) !== s && Math.abs(t.k[i]) > .001) H *= smooth(24, 46, .8 / Math.abs(t.k[i])); // no room inside tight bends
      if (t.tunnel) { const d = Math.max(t.tunnel.a - i, i - t.tunnel.b, 0); H = Math.max(H, 27 * (1 - smooth(4, 20, d))); } h.push(H); }
    return h.map((_, i) => { let v = 0; for (let j = -5; j <= 5; j++) v += h[mod(i + j, n)]; return t.busy(i, 14) ? 0 : v / 11; }); });
  // forks: one side has nitro, the other a run of things to smash
  const forkAt = i => t.forks.some(f => mod(i - f.a + 16, n) < 88);
  t.bottles = t.bottles.filter(o => !forkAt(o.i)); for (const f of t.forks) for (let q = 0; q < 5; q++) t.bottles.push({ i: f.a + 10 + q * 8, off: f.side * (5.6 + (q % 2) * 1.6) });
  t.solids = []; t.smash = []; const clearOf = (i, off, d) => t.solids.every(o => Math.min(mod(i - o.i, n), mod(o.i - i, n)) * t.step > d || Math.abs(o.off - off) > 5) && t.bottles.every(o => Math.min(mod(i - o.i, n), mod(o.i - i, n)) * t.step > 9 || Math.abs(o.off - off) > 2.4);
  const nS = Math.round(7 * long), nP = Math.round(13 * long); for (let q = 0; q < nS; q++) for (let tries = 0; tries < 30; tries++) { const i = Math.floor((q + .15 + r() * .7) * n / nS), ln = t.line[mod(i, n)], off = (Math.abs(ln) > .5 ? -Math.sign(ln) : r() < .5 ? -1 : 1) * (5.6 + r() * 2.6); /* off the racing line */ if (!free(i, 24) || inTunnel(i) || forkAt(i) || Math.abs(t.k[i]) > .016 || !clearOf(i, off, 60)) continue; t.solids.push({ i, off, kind: sea ? 'block' : q % 2 ? 'block' : 'boulder', r: 2.25, turn: r() * 6 }); break; }
  for (let q = 0; q < nP; q++) for (let tries = 0; tries < 30; tries++) { const i = Math.floor((q + r()) * n / nP), off = (r() - .5) * 15, m = 3 + Math.floor(r() * 3), kind = ['drum', 'crate', 'keg'][Math.floor(r() * 3)]; if (!free(i) || forkAt(i) || !clearOf(i, off, 24)) continue; for (let k = 0; k < m; k++) t.smash.push({ i: i + (k % 2) * .8 + r() * .3, off: clamp(off + (k - m / 2) * 1.75, -9.2, 9.2), kind, turn: r() * 6 }); break; }
  for (const f of t.forks) for (let q = 0; q < 4; q++) for (let k = 0; k < 2; k++) t.smash.push({ i: f.a + 12 + q * 10 + k * .8, off: -f.side * (5 + k * 1.9), kind: ['crate', 'keg', 'drum', 'crate'][q], turn: r() * 6 });
  // the main road above an under road gets things to smash; the under road gets nitro, and a reason to take it
  for (const u of t.unders) { for (let q = 0; q < 5; q++) for (let k = 0; k < 4; k++) t.smash.push({ i: u.a + 62 + q * 38 + k % 2, off: (q % 2 ? 1 : -1) * (1.5 + k * 1.9), kind: ['crate', 'drum', 'keg'][(q + k) % 3], turn: r() * 6 }); for (const j of [32, 78, 98, 116, 134, 152, 170, 214]) t.bottles.push({ i: u.a + j, off: underD(u, j) + (j % 3 - 1) * 2, h: underH(u, j) }); }
  for (const o of t.solids) for (const k of [-1, 1]) t.smash.push({ i: o.i - 6, off: o.off + k * 1.6, kind: 'drum', turn: r() * 6 }); // drums warn of what is behind them
}
const newProps = t => t.smash.map(o => { const p = trackPoint(t, o.i, o.off), y = p.y + OB[o.kind].h / 2 * BIG; return { kind: o.kind, i: mod(Math.floor(o.i), t.n), home: [p.x, y, p.z, o.turn], x: p.x, y, z: p.z, vx: 0, vy: 0, vz: 0, q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.turn), w: new THREE.Vector3(), up: true, t: 0, size: 1 }; });

const forkWidth = (f, u) => 2.6 * smooth(-3, 4, u - f.a) * smooth(-3, 4, f.b - u); // half-width of the ridge
function hitForks(c, t) {
  for (const f of t.forks) {
    let u = mod(c.prog, t.n); if (u < f.a - 4 || u > f.b + 4 || c.y - c.gy > 3.6) continue; const w = forkWidth(f, u); if (w < .02) continue;
    const i = c.idx, hx = Math.sin(c.yaw), hz = Math.cos(c.yaw), lim = (w + Math.abs(-hx * t.tz[i] + hz * t.tx[i]) * 1.98 + Math.abs(hz * t.tz[i] + hx * t.tx[i]) * .98) * Math.min(1, w); if (Math.abs(c.off) >= lim) continue;
    const s = Math.sign(c.off) || f.side, nx = -t.tz[i] * s, nz = t.tx[i] * s, d = lim - Math.abs(c.off); c.x += nx * d; c.z += nz * d; c.off = s * lim; const v = c.vx * nx + c.vz * nz;
    if (v < 0 && mighty(c)) { shrug(c, t, s * .5); continue; }
    if (v < 0) { c.vx -= nx * v * 1.3; c.vz -= nz * v * 1.3; const k = 1 - Math.min(.3, -v * .012); c.vx *= k; c.vz *= k; if (v < -4) c.bump = Math.max(c.bump, Math.min(1, -v / 22)); if (v < (c.kind === 'human' ? -5 : -20) && wreckable(c)) crash(c, 11); }
  }
}
function hitSolids(c, t) { hitForks(c, t); // three discs down the car against each solid thing
  for (const o of t.solids) {
    const d = Math.min(mod(o.i - c.prog, t.n), mod(c.prog - o.i, t.n)) * t.step; if (d > 7 || c.br || c.y - c.gy > 2.2) continue; const p = o.at ||= trackPoint(t, o.i, o.off), sx = Math.sin(c.yaw), cz = Math.cos(c.yaw);
    for (const f of [1.1, 0, -1.1]) { let dx = c.x + sx * f - p.x, dz = c.z + cz * f - p.z, l = Math.hypot(dx, dz); const R = o.r + .98; if (l >= R) continue; if (l < .01) { dx = -sx; dz = -cz; l = 1; } dx /= l; dz /= l;
      c.x += dx * (R - l); c.z += dz * (R - l); const v = c.vx * dx + c.vz * dz; if (v < 0 && mighty(c)) { shrug(c, t, Math.sign(c.off - o.off) || -Math.sign(o.off) || 1); continue; } if (v < 0) { c.vx -= dx * v * 1.35; c.vz -= dz * v * 1.35; c.bump = Math.max(c.bump, Math.min(1, -v / 16)); if (v < (c.kind === 'human' ? -6 : -22) && wreckable(c)) { crash(c, 12); c.hitWall = 1; } } }
  }
}
const _pq = new THREE.Quaternion(), _pv = new THREE.Vector3(), _pu = new THREE.Vector3();
function stepProps(list, cars, dt, t) {
  for (const b of list) {
    const O = OB[b.kind], R = O.r * BIG;
    for (const c of cars) {
      if (c.gone || c.kind === 'show') continue; const dx = b.x - c.x, dz = b.z - c.z; if (dx * dx + dz * dz > 16 || Math.abs(b.y - .4 - c.y) > 1.3) continue;
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), f = dx * s + dz * k, r = -dx * k + dz * s; if (Math.abs(f) > 2 + R || Math.abs(r) > .98 + R || b.cool > 0) continue;
      const v = Math.hypot(c.vx, c.vz); if (v < .5 && b.up) continue; const side = Math.sign(r) || 1, push = Math.max(v, 2);
      if (b.up) { b.up = false; b.t = 0; if (c.kind !== 'remote') { c.vx *= .965; c.vz *= .965; c.nitro = Math.min(1, c.nitro + .03); c.smashed = (c.smashed || 0) + 1; c.points += c.finish ? 0 : 50; } c.bump = Math.max(c.bump, .3); b.crack = Math.min(1, v / 30); }
      b.vx = c.vx * 1.08 - k * side * (1.5 + push * .12 * Math.random()); b.vz = c.vz * 1.08 + s * side * (1.5 + push * .12 * Math.random()); b.vy = 2.5 + push * (.1 + Math.random() * .12); b.cool = .22; b.w.set((Math.random() - .5) * push * .6 + c.vz * .2, (Math.random() - .5) * 9, (Math.random() - .5) * push * .6 - c.vx * .2);
    }
    if (b.up) { if (b.size < 1) b.size = Math.min(1, b.size + dt * 2.5); continue; }
    b.t += dt; b.cool -= dt; b.vy -= GRAVITY * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const a = b.w.length(); if (a > .01) b.q.premultiply(_pq.setFromAxisAngle(_pv.copy(b.w).divideScalar(a), a * dt)).normalize();
    const q = locate(t, b.x, b.z, b.i); b.i = q.i; const g = q.y + rampAt(t, q.i + q.along, q.off).h; _pu.set(0, 1, 0).applyQuaternion(b.q); const rest = Math.abs(_pu.y) * O.h * BIG / 2 + Math.sqrt(1 - _pu.y * _pu.y) * R;
    if (b.y - rest < g) { b.y = g + rest; b.vy = b.vy < -1.6 ? -b.vy * .38 : 0; const k = 1 - Math.min(1, 1.5 * dt); b.vx *= k; b.vz *= k; b.w.x += (b.vz / R - b.w.x) * Math.min(1, 5 * dt); b.w.z += (-b.vx / R - b.w.z) * Math.min(1, 5 * dt); b.w.y *= k; _pv.set(_pu.x, 0, _pu.z); if (_pv.lengthSq() > 1e-4) b.w.addScaledVector(_pu.clone().cross(_pv.normalize()), 12 * Math.abs(_pu.y) * dt); }
    const lim = WALL - .4; if (Math.abs(q.off) > lim && b.y - g < 1.6) { const s = Math.sign(q.off), nx = -t.tz[q.i] * s, nz = t.tx[q.i] * s, p = Math.abs(q.off) - lim, vn = b.vx * nx + b.vz * nz; b.x -= nx * p; b.z -= nz * p; if (vn > 0) { b.vx -= nx * vn * 1.5; b.vz -= nz * vn * 1.5; } }
    if (b.t > 9) { Object.assign(b, { x: b.home[0], y: b.home[1], z: b.home[2], vx: 0, vy: 0, vz: 0, up: true, t: 0, size: 0 }); b.q.setFromAxisAngle(_pv.set(0, 1, 0), b.home[3]); b.w.set(0, 0, 0); }
  }
}
function propMeshes(list) {
  const g = new THREE.Group(), A = ASSETS.scan; g.userData.sets = {};
  for (const kind in OB) { const own = list.filter(b => b.kind === kind); if (!own.length) continue; const geo = A ? A.obstacles[kind] : kind === 'crate' ? new THREE.BoxGeometry(.53, .46, 1.15) : new THREE.CylinderGeometry(.3, .3, .9, 14);
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial(A ? { map: A.tex['o-' + kind], roughness: .6, metalness: .15, envMapIntensity: .5 } : { color: kind === 'crate' ? '#9a7444' : '#c8402c' }), own.length); own.forEach((b, i) => m.setColorAt(i, new THREE.Color(kind === 'drum' ? (i % 2 ? '#ffffff' : '#ffb4a0') : '#ffffff'))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); g.userData.sets[kind] = [m, own]; }
  return g;
}
const _pm = new THREE.Matrix4(), _ps = new THREE.Vector3(), _pp = new THREE.Vector3();
function poseProps(g, eyes) { for (const [m, own] of Object.values(g.userData.sets)) { let k = 0; own.forEach((b, i) => { if (eyes && !eyes.some(e => (e.x - b.x) ** 2 + (e.z - b.z) ** 2 < 52900)) return; m.setMatrixAt(k, _pm.compose(_pp.set(b.x, b.y, b.z), b.q, _ps.setScalar(BIG * b.size + 1e-5))); m.setColorAt(k, _pc.set(b.kind === 'drum' && i % 2 === 0 ? '#ffb4a0' : '#ffffff')); k++; }); m.count = k; m.visible = k > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } } // nothing past 230 m
const _pc = new THREE.Color();

// ---- canyon walls and tunnel, swept along the road
function canyon(t, L, sea) {
  const g = new THREE.Group(), n = t.n, wob = (i, k) => Math.sin(i * .37 + k * 2.1) * .5 + Math.sin(i * .13 + k * 1.3) * .8 + Math.sin(i * .83 + k * 3.7) * .3, rock = groundMaterial(L, sea, true), mixed = groundMaterial(L, sea);
  const sweep = (rows, mat, skip, loop = true) => { const P = [], I = [], w = rows[0].length, m = rows.length; rows.forEach(r => r.forEach(p => P.push(...p))); for (let i = 0; i < (loop ? m : m - 1); i++) { if (skip(i)) continue; const j = (i + 1) % m; for (let k = 0; k < w - 1; k++) I.push(i * w + k, j * w + k, i * w + k + 1, i * w + k + 1, j * w + k, j * w + k + 1); }
    if (!I.length) return null; const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); e.setIndex(I); e.computeVertexNormals(); const o = new THREE.Mesh(e, mat); o.castShadow = o.receiveShadow = true; o.userData.keepMap = true; o.renderOrder = 1; g.add(o); return o; };
  const PROFILE = [[13.9, -.06], [14.3, .1], [14.9, .24], [15.2, .4], [16.4, .55], [16.8, .72], [18.6, .86], [21.5, .97], [26, 1.03], [32, .92], [39, .5], [46, -.05]].map(([o, y]) => [o + WALL - 13, y]);
  [-1, 1].forEach((s, w) => { const H = t.cliff[w], rows = []; for (let i = 0; i < n; i++) { const inner = Math.sign(t.k[i]) !== s && Math.abs(t.k[i]) > .001 ? .78 / Math.abs(t.k[i]) : 99, h = H[i], big = Math.min(1, h / 12); rows.push(PROFILE.map(([o, y], k) => { const off = Math.min(inner, o + (k ? Math.abs(wob(i, k + w * 9)) * 1.25 * big : 0)), p = trackPoint(t, i, s * off); return [p.x, p.y - 4.4 * (1 - big) + y * h + (k > 1 ? wob(i + 3, k) * .9 * big : 0), p.z]; })); }
    for (let a = 0; a < n; a += 60) sweepPart(rows, a, Math.min(n, a + 60), mixed, i => H[i] < 1.2 && H[(i + 1) % n] < 1.2); });
  function sweepPart(rows, a, b, mat, skip) { const part = []; for (let i = a; i <= b; i++) part.push(rows[i % n]); sweep(part, mat, i => skip((a + i) % n), false); }
  for (const f of t.forks) { const R = []; for (let i = f.a - 3; i <= f.b + 3; i++) { const w = Math.max(.02, forkWidth(f, i)), h = Math.min(1, w / 2.5) * 1.35; R.push([[-1, -.3], [-.96, .7], [-.8, 2], [-.42, 3.5], [.05, 4.1], [.5, 3.3], [.82, 1.8], [.96, .6], [1, -.3]].map(([o, y], k) => { const p = trackPoint(t, i, o * w * (1 - Math.abs(wob(i, k)) * .05)); return [p.x, p.y + y * h * (1 + wob(i * 1.7, k) * .13), p.z]; })); } sweep(R, rock, () => false, false); }
  const T = t.tunnel; if (!T) return g;
  const ARCH = [[-14.5, -.6], [-14.7, 3], [-14, 6.2], [-11.6, 9], [-7, 11], [0, 11.7], [7, 11], [11.6, 9], [14, 6.2], [14.7, 3], [14.5, -.6]].map(([o, y]) => [o * WALL / 13, y * 1.12]), pt = (i, o, y) => { const p = trackPoint(t, i, o); return [p.x, p.y + y, p.z]; }, inside = [], cap = [];
  for (let i = T.a; i <= T.b; i++) { inside.push(ARCH.map(([o, y], k) => pt(i, o * (1 + wob(i, k) * .018), y + wob(i + 9, k) * .28))); cap.push([[-30, 24], [-19, 27.5], [-8, 29], [8, 29], [19, 27.5], [30, 24]].map(([o, y], k) => pt(i, o, y + wob(i, k) * 1.1))); }
  sweep(inside, rock, () => false, false); sweep(cap, mixed, () => false, false);
  for (const i of [T.a, T.b]) { const face = [ARCH.map(([o, y]) => pt(i, o, y)), ARCH.map(([o, y], k) => pt(i + (i === T.a ? -.6 : .6), o * 1.35, k === 0 || k === 10 ? -2 : y * 1.4 + 5 + wob(i, k))), ARCH.map(([o, y], k) => pt(i, o * 1.72, k === 0 || k === 10 ? -2 : y * 1.7 + 9))]; sweep(face, rock, () => false, false);
    const ring = [0, 1].map(q => ARCH.map(([o, y]) => pt(i + (i === T.a ? -.75 : .75) * (q ? 1 : -.2), o * .985, y - .1))), lip = ARCH.map(([o, y]) => pt(i + (i === T.a ? -.75 : .75), o * 1.07, y * 1.05 + .5)); sweep([...ring, lip], new THREE.MeshLambertMaterial({ map: null, color: '#a9a59a', side: THREE.DoubleSide }), () => false, false); }
  const lamps = [], D = new THREE.Object3D(); for (let i = T.a + 3; i < T.b - 1; i += 5) for (const s of [-1, 1]) { const p = trackPoint(t, i, s * 10.6); lamps.push([p.x, p.y + 11.2, p.z, p.yaw]); }
  const lm = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, .16, 2.6), new THREE.MeshBasicMaterial({ color: '#fff1c9' }), lamps.length); lamps.forEach((l, i) => { D.position.set(l[0], l[1], l[2]); D.rotation.y = l[3]; D.updateMatrix(); lm.setMatrixAt(i, D.matrix); }); lm.frustumCulled = false; g.add(lm);
  return g;
}
function solidMeshes(t, many, lamb) { // concrete chicanes with a warning board, and fallen boulders
  const A = ASSETS.scan, blocks = [], boards = [], arrows = [], rocks = [];
  for (const o of t.solids) { const p = trackPoint(t, o.i, o.off);
    if (o.kind === 'boulder') rocks.push({ x: p.x, y: p.y, z: p.z, r: o.turn, s: 2.45 });
    else { for (const [u, v, r] of [[0, -1.1, 0], [0, 1.1, 0], [1.05, 0, Math.PI / 2]]) { const q = trackPoint(t, o.i + u, o.off + v); blocks.push({ x: q.x, y: q.y - .05, z: q.z, r: p.yaw + r, s: 1.6, c: '#ffd76a' }); } const b = trackPoint(t, o.i - .35, o.off); boards.push({ x: b.x, y: b.y + 2.3, z: b.z, r: b.yaw, s: 1.35 }); for (const k of [-.85, 0, .85]) { const e = trackPoint(t, o.i - .42, o.off + k); arrows.push({ x: e.x, y: e.y + 2.3, z: e.z, r: b.yaw + Math.PI, sx: o.off > 0 ? -1 : 1, sy: 1, sz: 1 }); } } }
  for (const f of t.forks) { const y = trackPoint(t, f.a - 2.2, 0), p = trackPoint(t, f.a - 1.4, 0); boards.push({ x: p.x, y: p.y + 1.7, z: p.z, r: p.yaw }); for (const k of [-.62, .62]) { const e = trackPoint(t, f.a - 1.5, k); arrows.push({ x: e.x, y: e.y + 1.7, z: e.z, r: y.yaw + Math.PI + (k > 0 ? 0 : Math.PI), s: 1.15 }); } }
  if (blocks.length || boards.length) { many(A.props.barrier, lamb('p-barrier', { color: new THREE.Color(1.2, 1.15, 1) }), blocks); many(new THREE.BoxGeometry(2, .85, .08), lamb('t-plate', { color: '#e9a91c', emissive: '#a87208' }), boards); const s = new THREE.Shape([[-.22, -.3], [0, -.3], [.24, 0], [0, .3], [-.22, .3], [.02, 0]].map(p => new THREE.Vector2(...p))); many(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#14181b', side: THREE.DoubleSide }), arrows, { shadow: false }); }
  return rocks;
}
