// Car model, driving physics, collisions and the bot driver.
'use strict';
const COLORS = ['#e8442e', '#ffc93c', '#1fa5a8', '#ffffff', '#2c4fa3', '#f28a2e', '#5b2a86', '#22313a', '#c9a227', '#b9c4d0', '#e0408f', '#19c37d', '#0b4bff', '#7a0c1e'];
const COLOR_NAMES = ['Red', 'Yellow', 'Teal', 'White', 'Blue', 'Orange', 'Purple', 'Black', 'Gold', 'Chrome silver', 'Hot pink', 'Emerald', 'Electric blue', 'Candy red'];
const TOP = 62, BOOST_TOP = 78, SUPER_TOP = 108; // m/s: plain, nitro, super nitro

const shape = pts => new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
function slab(pts, width, bevel) { // side profile (length, height) pushed out to a width
  const g = new THREE.ExtrudeGeometry(shape(pts), { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
  return g.translate(0, 0, -(width - bevel * 2) / 2).rotateY(-Math.PI / 2);
}
let parts;
function carParts() {
  return parts ||= {
    body: slab([[-2.05, .42], [-1.95, .95], [-1.2, 1.02], [.75, .92], [1.85, .76], [2.05, .45]], 1.9, .09),
    glass: slab([[-1.35, .98], [-.85, 1.42], [.15, 1.44], [.85, .92]], 1.55, .06),
    roof: slab([[-.92, 1.46], [-.8, 1.52], [.1, 1.54], [.22, 1.46]], 1.5, .04),
    wheel: new THREE.CylinderGeometry(.39, .39, .32, 14).rotateZ(Math.PI / 2), hub: new THREE.CylinderGeometry(.2, .2, .34, 8).rotateZ(Math.PI / 2),
    box: new THREE.BoxGeometry(1, 1, 1), lamp: new THREE.CylinderGeometry(.17, .17, .1, 10).rotateX(Math.PI / 2), flame: new THREE.ConeGeometry(.2, 1.5, 7).rotateX(-Math.PI / 2).translate(0, 0, -.75),
  };
}
// Car paint in two layers: a metallic base full of tiny tilted flakes, under a smooth clearcoat.
// Flakes live in 3D cells fixed to the body. The cell size follows the pixel size in powers of
// two (blending between them), so they stay pin-sharp close up and don't turn to noise far away.
const FLAKE_GLSL = `
varying vec3 vBody;
vec3 hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
vec4 flake(vec3 p, float size) { // tilt in xyz, coverage in w
  vec3 q = p / size, c = floor(q), h = hash3(c + 217.), j = .5 + (hash3(c + 91.) - .5) * .62;
  return vec4(h * 2. - 1., (1. - smoothstep(.14, .32, length(fract(q) - j))) * step(.3, h.z));
}`;
const KITS = ['Street', 'GT', 'Hyper'], ACCENTS = ['#f4f4f4', '#15181c', '#f4f4f4', '#e8442e', '#ffc93c', '#15181c', '#35e0c8', '#ff5a2a'];
function flakePaint(color, kit = 0) {
  const c = new THREE.Color(COLORS[color] || color).multiplyScalar(.86), m = new THREE.MeshPhysicalMaterial({ color: c, metalness: .5, roughness: .36, envMapIntensity: .5, clearcoat: 1, clearcoatRoughness: .03 });
  const tint = { value: c.clone().lerp(new THREE.Color('#ffffff'), .6) }, accent = { value: new THREE.Color(ACCENTS[color] || "#ffffff") };
  m.onBeforeCompile = s => {
    s.uniforms.flakeTint = tint; s.uniforms.accent = accent;
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vBody;\nvoid main() {\n vBody = position;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', FLAKE_GLSL + '\nuniform vec3 flakeTint, accent;\nvoid main() {')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 b = vBody; float x = abs(b.x), e = fwidth(b.x) + .002, g = 0.; // racing graphics, painted under the clearcoat
          ${kit === 1 ? 'g = smoothstep(.09 - e, .09 + e, x) * (1. - smoothstep(.33 - e, .33 + e, x)); g = max(g, smoothstep(.375 - e, .375 + e, x) * (1. - smoothstep(.405 - e, .405 + e, x)));'
          : kit === 2 ? 'float d = b.z * .5 + b.y * 1.5, w = fwidth(d) + .002, side = smoothstep(.62, .7, x); g = side * max(smoothstep(.52 - w, .52 + w, d) * (1. - smoothstep(.86 - w, .86 + w, d)), max(smoothstep(.95 - w, .95 + w, d) * (1. - smoothstep(1.03 - w, 1.03 + w, d)), smoothstep(1.1 - w, 1.1 + w, d) * (1. - smoothstep(1.14 - w, 1.14 + w, d)))); float n = b.z - 1.05 - x * .9; g = max(g, (1. - side) * smoothstep(-e, e, n) * (1. - smoothstep(.34 - e, .34 + e, n)));'
          : ''}
          diffuseColor.rgb = mix(diffuseColor.rgb, accent, g); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float px = max(length(dFdx(vBody)), length(dFdy(vBody))), oct = max(log2(px * 1.9 / .003), 0.), o0 = floor(oct);
        vec4 fa = flake(vBody, .003 * exp2(o0)), fb = flake(vBody + 7.3, .003 * exp2(o0 + 1.));
        float fm = smoothstep(.2, .8, oct - o0), near = 1. - smoothstep(4.2, 6., oct);
        fa.w *= (1. - fm) * near; fb.w *= fm * near;
        vec3 smoothN = normal;
        normal = normalize(smoothN + (fa.xyz * fa.w + fb.xyz * fb.w) * .19);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          vec3 hv = normalize(directionalLights[0].direction + geometry.viewDir);
          float lit = smoothstep(0., .25, dot(smoothN, directionalLights[0].direction));
          float ga = pow(max(dot(normalize(smoothN + fa.xyz * .7), hv), 0.), 110.) * fa.w, gb = pow(max(dot(normalize(smoothN + fb.xyz * .7), hv), 0.), 110.) * fb.w;
          reflectedLight.directSpecular += flakeTint * directionalLights[0].color * (ga + gb) * lit * 4.5;
        #endif`);
  };
  m.userData.key = 'flake' + kit; return m;
}

// ---- wheels: truly round tyres (the old ones had flat sides, which made them look shaky)
const HEAD = { get(g, n, i, k) { const a = g.attributes[n], d = a.isInterleavedBufferAttribute, r = d ? a.data.array : a.array, v = r[d ? i * a.data.stride + a.offset + k : i * a.itemSize + k]; return a.normalized ? v / (r instanceof Int8Array ? 127 : r instanceof Uint8Array ? 255 : r instanceof Uint16Array ? 65535 : 32767) : v; } };
function merge(list) { // [geometry, matrix, colour] -> one mesh with colours baked in
  const P = [], N = [], C = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(), col = new THREE.Color();
  for (const [g, m = new THREE.Matrix4(), c] of list) {
    nm.getNormalMatrix(m); if (c) col.set(c); const idx = g.index ? g.index.array : null, n = idx ? idx.length : g.attributes.position.count, own = !c && g.attributes.color;
    for (let q = 0; q < n; q++) { const i = idx ? idx[q] : q; v.set(HEAD.get(g, 'position', i, 0), HEAD.get(g, 'position', i, 1), HEAD.get(g, 'position', i, 2)).applyMatrix4(m); P.push(v.x, v.y, v.z); v.set(HEAD.get(g, 'normal', i, 0), HEAD.get(g, 'normal', i, 1), HEAD.get(g, 'normal', i, 2)).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); own ? C.push(HEAD.get(g, 'color', i, 0), HEAD.get(g, 'color', i, 1), HEAD.get(g, 'color', i, 2)) : C.push(col.r, col.g, col.b); }
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return o;
}
function lathe(profile, seg, paint) { // spun round the axle (x); paint(k, j) gives the colour of segment j, strip k
  const g = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(p[0], p[1])), seg).rotateZ(-Math.PI / 2).toNonIndexed(), n = g.attributes.position.count, C = [], c = new THREE.Color(), rows = profile.length - 1;
  for (let i = 0; i < n; i++) { const quad = Math.floor(i / 6); c.set(paint(quad % rows, Math.floor(quad / rows))); C.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
let wheelParts;
function getWheels() {
  if (wheelParts) return wheelParts; const W = ASSETS.car.wheel;
  const profile = [[.3, -.235], [.318, -.262], [.352, -.268], [.376, -.24], [.386, -.2], [.386, -.07], [.386, .07], [.386, .2], [.376, .24], [.352, .268], [.318, .262], [.3, .235]];
  const tread = (k, j) => k >= 3 && k <= 7 ? (k === 5 ? (j % 2 ? '#0c0d0e' : '#1d1f21') : (j + (k > 5 ? 1 : 0)) % 3 === 0 ? '#121416' : '#1b1d1f') : (k === 1 || k === 9) && j % 24 < 5 ? '#6b6f73' : '#17191b'; // blocks on the tread and lettering on the wall show the roll
  const lip = lathe([[.316, .22], [.314, .266], [.3, .262], [.284, .19]], 72, () => '#1b1d20'), drum = n => lathe([[.305, .22], [.3, -.1], [.001, -.1]], n, () => '#0b0c0d'); // dark well behind the spokes
  const round = lathe(profile, 72, tread), rough = lathe(profile, 28, tread);
  // the spokes sat small and deep inside: bring them out to the lip, and stop anything poking through the tyre
  const seat = g => { const o = merge([[g]]), p = o.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), r = Math.hypot(y, z), k = r > .001 ? Math.min(r * GROW, .3) / r : 1; p.setXYZ(i, p.getX(i) * .55 + .085, y * k, z * k); } o.computeVertexNormals(); return o; }, GROW = 1.24, out = new THREE.Matrix4().makeTranslation(.05, 0, 0);
  const disc = new THREE.CircleGeometry(.3, 40), uv = disc.attributes.uv, f = .3 / (.3296 * GROW); for (let i = 0; i < uv.count; i++) uv.setXY(i, .5 + (uv.getX(i) - .5) * f, .5 + (uv.getY(i) - .5) * f); disc.rotateY(Math.PI / 2);
  return wheelParts = { tyre: merge([[round], [lip], [drum(48)]]), rim: seat(W.rim), caliper: merge([[W.caliper, out]]), far: merge([[rough], [drum(20)], [seat(W['rim-far'])]]), disc };
}

// ---- body kits
const kitParts = {};
function kitGeometry(kit) {
  if (kitParts[kit]) return kitParts[kit]; const L = [], D = new THREE.Object3D(), B = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 18).rotateX(Math.PI / 2), K = '#17191c', G = '#2a2d31', S = '#b9bec5';
  const add = (w, h, d, x, y, z, c = K, rx = 0, rz = 0, ry = 0, g = B) => { D.position.set(x, y, z); D.rotation.set(rx, ry, rz); D.scale.set(w, h, d); D.updateMatrix(); L.push([g, D.matrix.clone(), c]); };
  const mir = f => { f(1); f(-1); };
  add(1.86, .03, .36, 0, .105, 2.2); mir(s => add(.13, .06, 2.05, s * 1.07, .15, .1)); add(1.5, .03, .42, 0, .17, -1.86, K, .32); for (const x of [-.56, -.28, 0, .28, .56]) add(.025, .15, .36, x, .17, -1.88, G, .2);
  for (const x of kit === 2 ? [-.17, .17] : [.36, .52, -.36, -.52]) { const r = kit === 2 ? .095 : .062; add(r, r, .2, x, .34, -1.93, S, 0, 0, 0, cyl); add(r * .78, r * .78, .21, x, .34, -1.935, '#050506', 0, 0, 0, cyl); }
  if (kit) { mir(s => { add(.04, .3, .16, s * .56, 1, -1.62, K, -.25); add(.03, kit === 2 ? .34 : .24, .5, s * 1.0, 1.17, -1.74, K); add(.3, .022, .2, s * .98, .36, 2.0, K, -.25, s * .16); add(.24, .022, .17, s * 1.02, .5, 1.9, K, -.25, s * .16); add(.05, .3, .5, s * 1.12, .34, -.62, G, 0, 0, s * -.22); }); add(2.0, .035, .36, 0, 1.17, -1.72, K, -.14); add(1.98, .02, .12, 0, 1.24, -1.93, G, -.5); }
  if (kit === 2) { add(1.9, .028, .2, 0, 1.33, -1.8, K, -.3); add(.34, .1, .62, 0, 1.17, -.05, G, .06); add(.28, .07, .02, 0, 1.18, .265, '#050506'); add(.022, .3, .8, 0, 1.05, -1.15, K, .28); mir(s => add(.3, .018, .5, s * .42, .79, 1.35, '#0a0b0c', .16)); add(2.02, .03, .2, 0, .14, 2.34, G); }
  return kitParts[kit] = merge(L);
}
let glowTex; function underglow() { if (glowTex) return glowTex; const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const x = cv.getContext('2d'); x.filter = 'blur(9px)'; x.fillStyle = '#fff'; x.fillRect(12, 14, 40, 100); return glowTex = new THREE.CanvasTexture(cv); }

function makeCar(color, number, ghost, kit = 0) { return ASSETS.car ? makeVehicle(color, kit % VEHICLES.length, ghost) : makeToyCar(color, number, ghost); }
function makeToyCar(color, number, ghost) { // built-in model, used when the real one can't load
  const P = carParts(), g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const M = (c, o = {}) => ghost ? new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .22, depthWrite: false }) : lam({ color: c, ...o });
  const add = (geo, mat, x = 0, y = 0, z = 0, s, to = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (s) m.scale.set(...s); m.castShadow = !ghost; to.add(m); return m; };
  const col = COLORS[color], trim = color === 3 ? '#e8442e' : '#ffffff', paint = M(col, { emissive: col, emissiveIntensity: .12 }), t = M(trim), dark = M('#1b252b'), tyre = M('#20262a');
  add(P.body, paint); add(P.glass, M('#1d3a45')); add(P.roof, t);
  add(P.box, t, 0, .92, 1.25, [.5, .05, 1.3]).rotation.x = .13; add(P.box, dark, 0, .4, 0, [1.8, .2, 3.9]);
  add(P.box, dark, 0, .5, 2.08, [1.5, .22, .12]);
  add(P.box, paint, 0, 1.42, -1.95, [1.8, .07, .45]); for (const s of [-1, 1]) add(P.box, dark, s * .65, 1.2, -1.9, [.08, .42, .2]);
  const lampM = ghost ? M() : new THREE.MeshBasicMaterial({ color: '#fff6cf' }), brake = ghost ? M() : new THREE.MeshBasicMaterial({ color: '#8d1712' });
  for (const s of [-1, 1]) { add(P.lamp, lampM, s * .66, .72, 2.06); add(P.box, brake, s * .62, .78, -2.08, [.42, .16, .08]); }
  if (!ghost) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.beginPath(); c.arc(32, 32, 31, 0, 7); c.fill(); c.fillStyle = '#1b252b'; c.font = '700 42px "Barlow Condensed",Arial Narrow,sans-serif'; c.textAlign = 'center'; c.fillText(number, 32, 47);
    const nm = lam({ map: new THREE.CanvasTexture(cv), transparent: true }), pg = new THREE.PlaneGeometry(.62, .62); for (const s of [-1, 1]) { const m = new THREE.Mesh(pg, nm); m.position.set(s * .965, .72, -.1); m.rotation.y = s * Math.PI / 2; body.add(m); } }
  const wheels = []; for (const z of [1.25, -1.3]) for (const s of [-1, 1]) { const steer = new THREE.Group(), w = new THREE.Group(); steer.position.set(s * .88, .39, z); add(P.wheel, tyre, 0, 0, 0, null, w); add(P.hub, t, 0, 0, 0, null, w); steer.add(w); g.add(steer); wheels.push({ steer, spin: [w], dir: 1 }); }
  const flames = [-1, 1].map(s => { const f = new THREE.Mesh(P.flame, new THREE.MeshBasicMaterial({ color: '#ffb02e', transparent: true, opacity: .9 })); f.position.set(s * .4, .45, -2.05); f.visible = false; body.add(f); return f; });
  Object.assign(g.userData, { body, wheels, flames, brake, roll: 0, spin: 0 });
  return g;
}

function newCar(o) {
  return { x: 0, z: 0, y: 0, yaw: 0, vx: 0, vz: 0, f: 0, l: 0, st: 0, idx: 0, off: 0, prog: 0, o: 0, half: WALL, br: 0, laps: 0, lapStart: 0, lapTimes: [], nitro: .35, drift: false, boost: false, y: 0, gy: 0, vy: 0, pitch: 0, roll: 0, air: false, airT: 0, crash: 0, squash: 0, points: 0, slip: 0, braking: false, bump: 0, finish: 0, kind: 'bot', pace: 1, corner: .85, lane: 0, wrong: 0, ...o };
}
function placeOnGrid(c, t, slot) {
  const back = 9 + slot * 6.5, i = -back / t.step, p = trackPoint(t, i, slot % 2 ? 4.6 : -4.6);
  Object.assign(c, { x: p.x, z: p.z, y: p.y, gy: p.y, yaw: p.yaw, prog: i, idx: mod(Math.floor(i), t.n) });
}
function respawn(c, t) {
  const q = t.ramps.find(q => { const s = (mod(c.prog, t.n) - q.i) * t.step; return s > -3 && s < q.len + 3; }), under = c.br && t.unders[c.br - 1], fork = t.forks.find(f => mod(c.prog - f.a + 8, t.n) < f.b - f.a + 14), p = under ? underPoint(t, under, mod(c.prog, t.n) - under.a) : trackPoint(t, c.prog, q ? -q.off : fork ? fork.side * 6 : 0); // never inside a ramp or a ridge
  Object.assign(c, { x: p.x, z: p.z, y: p.y, gy: p.y, yaw: p.yaw, vx: 0, vz: 0, vy: 0, pitch: 0, roll: 0, air: false, crash: 0, over: 0, drift: false, spin: 0, ang: 0 }); c.idx = mod(Math.floor(c.prog), t.n); updateProgress(c, t); c.y = c.gy; }

function updateProgress(c, t) {
  const q = locate(t, c.x, c.z, c.idx);
  const was = mod(c.prog, t.n); let d = q.i + q.along - was; if (d > t.n / 2) d -= t.n; if (d < -t.n / 2) d += t.n;
  c.prog += d; c.idx = q.i; c.off = q.off; c.gy = findLane(c, t, q.y);
}
const turnRate = f => Math.min(1, Math.abs(f) / 9) * (1.95 - 1.2 * Math.min(1, Math.abs(f) / TOP));

function stepCar(c, inp, dt, t) {
  if (c.safe > 0) c.safe -= dt; const person = c.kind === 'human' && !c.finish, V = c.spec || ASSETS.car && VEHICLES[c.kit] || { speed: 1, push: 1, grip: 1 };
  // nitro: one press lights it and it burns by itself; a second press while it burns is super nitro. Brake or drift puts it out
  if (person) { const press = inp.nitro && !c.nHeld; c.nHeld = !!inp.nitro; if (press && c.nitro > .05 && !c.crash) c.nm = Math.min(2, (c.nm || 0) + 1); if (c.nitro <= 0 || c.crash || (inp.brake > .3 && !c.air)) c.nm = 0; if (c.nm === 2) c.might = .8; else if (c.might > 0) c.might -= dt; } else c.nm = inp.nitro && c.nitro > 0 ? 1 : 0;
  if (c.air || c.crash) { // no grip up here: see stunts.js
    c.f = c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw); c.l = 0; c.boost = c.braking = c.drift = false; c.st += ((c.crash ? 0 : inp.steer) - c.st) * Math.min(1, dt * 8);
    c.x += c.vx * dt; c.z += c.vz * dt; updateProgress(c, t); hitBarrier(c, t); hitRamps(c, t); hitSolids(c, t); stepHeight(c, inp, dt, t); return;
  }
  const grass = c.grass, sx = Math.sin(c.yaw), cz = Math.cos(c.yaw), f0 = c.vx * sx + c.vz * cz;
  c.st += (inp.steer - c.st) * Math.min(1, dt * (Math.abs(inp.steer) > Math.abs(c.st) ? 8 : 11));
  c.boost = c.nm > 0 && c.nitro > 0 && f0 > 4; const sup = c.boost && c.nm === 2; if (c.boost) c.nitro = Math.max(0, c.nitro - dt * (V.sip || 1) * (sup ? .4 : .27)); if (c.kick > 0) c.kick -= dt; if (c.slip) c.nitro = Math.min(1, c.nitro + dt * .1 * c.slip);
  const hot = c.boost || c.kick > 0, vmax = V.speed * (sup ? SUPER_TOP : c.boost ? BOOST_TOP : c.kick > 0 ? TOP + 8 : TOP + c.slip * 5) * c.pace, speedUp = v => { if ((inp.gas > 0 || hot) && v < vmax) v += V.push * (sup ? 95 : c.boost ? 42 : c.kick > 0 ? 38 : 25 * inp.gas) * (1 - (Math.max(v, 0) / vmax) ** 2) * dt; if (v > vmax) v -= (v - vmax) * 1.3 * dt; if (grass && !hot) v -= Math.max(0, v - 22) * 1.5 * dt; return v; };
  if (f0 > 6) {
    // Rolling: speed and course are one thing, and the body's angle to the course another, on its own
    // damped spring. That is what makes a slide smooth: nothing fights over the direction of travel.
    let v = Math.hypot(c.vx, c.vz), course = Math.atan2(c.vx, c.vz), ang = wrapAngle(c.yaw - course), want, turn;
    const hand = c.kind === 'human' && !c.finish, rel = wrapAngle(course - Math.atan2(t.tx[c.idx], t.tz[c.idx]) - (c.turnBy || 0)), bend = (t.k[c.idx] + (c.bendBy || 0)) * v * Math.cos(c.turnBy || 0) / Math.max(.4, 1 + t.k[c.idx] * c.off), // further out in a bend, the road goes by more slowly
      along = hand && Math.abs(rel) < 1.35, reach = Math.min(1, 62 / v) * V.grip, edge = along && inp.steer * c.o < .1 ? Math.sign(c.o) * smooth(c.half - 6.5, c.half - 2, Math.abs(c.o)) * (c.turnBy ? .26 : .17) : 0; // rel: heading against the road's. bend: how fast the road itself is turning
    const tap = hand && inp.brake > .3, bite = (inp.drift || tap) && Math.abs(inp.steer) > .3 && v > 17 && (hand || !inp.nitro);
    if (bite && !c.drift) { if (hand) { c.nm = 0; c.boost = false; } c.drift = true; c.dd = Math.sign(inp.steer); c.dtime = 0; c.let = 0; } // tap the brake while turning and it lets go
    if (c.drift) {
      c.dtime += dt; const into = c.st * c.dd, held = inp.drift || tap; if (Math.sign(inp.steer) === -c.dd && into < -.55 && (held || bend * -c.dd < -.12)) { c.dd = -c.dd; c.let = 0; } // steer the other way and the slide swings over
      const bent = bend * -c.dd > .22; c.let = !held && inp.steer * c.dd < -.4 ? c.let + dt * 2.6 : !held && !bent && inp.steer * c.dd < .3 ? c.let + dt * 2 : Math.max(0, c.let - dt * 3); // one tap lasts the whole bend; it ends as the road straightens, or when steered against
      if (c.let > .55 || c.boost || v < 12 || c.bump > .55) { if (c.dtime > 1 && c.bump < .5) { c.kick = Math.min(1.1, .25 + c.dtime * .3); c.kicked = c.dtime; } c.drift = false; }
    }
    if (c.drift) {
      const into = c.st * c.dd, open = clamp(.46 + .32 * into, .12, .8), ease = Math.min(1, c.dtime * 3); want = -c.dd * open;
      if (along) turn = clamp(bend * lerp(.45, bend * c.st < 0 ? 1.04 : .93, ease) + 3.6 * (edge - c.st * lerp(.36, .21, clamp(v / 55, 0, 1)) * reach + (inp.steer * c.o < .1 ? Math.sign(c.o) * smooth(c.half - 9, c.half - 4, Math.abs(c.o)) * .06 : 0) - rel), -turnRate(v) * 2.7 * V.grip, turnRate(v) * 2.7 * V.grip); // slides round with the road; the arrows always push the way they point
      else turn = -c.dd * turnRate(v) * lerp(1, 1.02 + .72 * into, ease);
      v = speedUp(v) - Math.abs(ang) * 3.4 * dt; if (!grass) c.nitro = Math.min(1, c.nitro + dt * (.08 + .32 * Math.abs(ang)) * Math.min(1, v / 40));
    } else {
      want = -c.st * .06 * Math.min(1, v / 35); turn = -c.st * turnRate(v); if (along) turn = clamp(bend * lerp(c.br || c.turnBy ? 1 : .72, bend * c.st < 0 ? 1 : c.br || c.turnBy ? 1 : .72, Math.min(1, Math.abs(c.st) * 1.5)) + lerp(2.4, 4.6, Math.min(1, Math.abs(c.st) * 1.5)) * (edge - c.st * lerp(.5, .25, clamp(v / 50, 0, 1)) * reach - rel), -turnRate(v) * 2 * V.grip, turnRate(v) * 2 * V.grip); v = speedUp(v); // let go and the car straightens up along the road
     
      if (inp.brake > 0) { c.bt = (c.bt || 0) + dt; const hard = inp.brake > .6 && v > 26; c.lock = hard && c.bt < .4; /* a hard stop at speed locks the tyres for a moment, then the ABS lets them turn */ v -= Math.min(v, inp.brake * (30 + 14 * V.grip) * (grass ? .6 : 1) * (c.lock ? .86 : 1) * dt); } else { c.bt = 0; c.lock = false; } if (!inp.gas && !hot) v -= v * .28 * dt;
    }
    c.braking = inp.brake > .3; const w = c.drift ? 5.6 : 6.4; c.spin = (c.spin || 0) + (w * w * (want - ang) - 2 * w * (c.spin || 0)) * dt; ang = clamp(ang + c.spin * dt, -1.35, 1.35); // critically damped: quick, never overshoots
    course += turn * dt; c.yaw = wrapAngle(course + ang); c.ang = ang; c.vx = Math.sin(course) * v; c.vz = Math.cos(course) * v; c.f = v * Math.cos(ang); c.l = v * Math.sin(ang);
  } else { // pulling away, stopping, reversing
    let f = f0, l = -c.vx * cz + c.vz * sx; c.drift = false; c.ang = c.spin = 0; f = speedUp(f); c.braking = inp.brake > 0 && f > .5;
    if (inp.brake > 0) f += f > .5 ? -Math.min(f, 40 * inp.brake * dt) : (f > -12 ? -16 * inp.brake * dt : 0); if (!inp.gas && !hot) f -= f * .28 * dt; l -= l * Math.min(1, 9 * dt);
    c.f = f; c.l = l; c.vx = sx * f - cz * l; c.vz = cz * f + sx * l; c.yaw = wrapAngle(c.yaw - c.st * turnRate(f) * Math.sign(f) * dt);
  }
  c.x += c.vx * dt; c.z += c.vz * dt;
  updateProgress(c, t); hitBarrier(c, t); hitRamps(c, t); hitSolids(c, t); stepHeight(c, inp, dt, t);
}
// Super nitro makes a person's car unbreakable (and for a moment after, so it never ends inside a hit).
// Solid things stay solid: the car is turned along the road and round them, keeping its speed.
const mighty = c => c.might > 0 && c.kind === 'human' && !c.finish;
function shrug(c, t, side) { const i = c.idx, a = c.turnBy || 0, cs = Math.cos(a), sn = Math.sin(a), tx = t.tx[i] * cs + t.tz[i] * sn, tz = t.tz[i] * cs - t.tx[i] * sn, v = Math.max(20, Math.hypot(c.vx, c.vz) * .995), w = side ? Math.min(16, v * .3) : 0, f = Math.sqrt(v * v - w * w); c.vx = tx * f - tz * side * w; c.vz = tz * f + tx * side * w; c.bump = Math.max(c.bump, .45); c.shrugs = (c.shrugs || 0) + 1; }
const wreckable = c => !mighty(c) && !c.crash && !c.finish && !(c.safe > 0) && c.kind !== 'remote' && c.kind !== 'show';
function hitBarrier(c, t) { // the whole car stays inside, whichever way it points; tyre stacks on tight bends stand further in
  if (c.crash && c.over && Math.sign(c.off) === c.over) { if (Math.abs(c.off) > WALL + 13) { c.vx *= .9; c.vz *= .9; } return; } // thrown clear over the wall
  const i = c.idx, turn = c.turnBy || 0, cs = Math.cos(turn), sn = Math.sin(turn), tx = t.tx[i] * cs + t.tz[i] * sn, tz = t.tz[i] * cs - t.tx[i] * sn, hx = Math.sin(c.yaw), hz = Math.cos(c.yaw), nose = Math.abs(-hx * tz + hz * tx), flank = Math.abs(hz * tz + hx * tx); // along the lane the car is in
  const own = wallsAt(c, t), side = Math.sign(c.o), stack = !own && Math.abs(t.k[i]) > .017 && Math.sign(t.k[i]) === Math.sign(c.off) ? .72 : 0, room = .02 + stack + nose * 1.98 + flank * .98, lo = (own ? own[0] : -WALL) + room, hi = (own ? own[1] : WALL) - room;
  if (c.off > hi || c.off < lo) { // barrier
    const s = c.off > hi ? 1 : -1, nx = -tz * s, nz = tx * s, push = (s > 0 ? c.off - hi : lo - c.off) * cs, vn = c.vx * nx + c.vz * nz;
    if (vn > (c.kind === 'human' ? c.br ? 4 : 2 : 13) && Math.hypot(c.vx, c.vz) > 14 && wreckable(c)) { // into the wall: over it if there is open ground behind, or back off the rock
      const open = !own && t.cliff[s < 0 ? 0 : 1][i] < 2.5 && !(t.tunnel && i > t.tunnel.a - 4 && i < t.tunnel.b + 4); crash(c, 8 + vn); c.over = open ? s : 0; const f = c.vx * tx + c.vz * tz, o = open ? Math.max(6, vn * .7) : -vn * .4; c.vx = tx * f * .6 + nx * o; c.vz = tz * f * .6 + nz * o; if (open) { c.vy = Math.max(c.vy, 6.5); return; } }
    c.x -= nx * push; c.z -= nz * push; c.off = s > 0 ? hi : lo;
    if (vn > 0 && mighty(c)) { const d = wrapAngle(Math.atan2(tx, tz) - c.yaw); shrug(c, t, vn > 2 ? -s * .4 : 0); if (Math.abs(d) < 1.3) c.yaw += d * .3; return; }
    if (vn > 0) { c.vx -= nx * vn * 1.3; c.vz -= nz * vn * 1.3; const k = 1 - Math.min(.35, vn * .012); c.vx *= k; c.vz *= k; if (vn > 4) c.bump = Math.max(c.bump, Math.min(1, vn / 22));
      const d = wrapAngle(Math.atan2(tx, tz) - c.yaw); if (Math.abs(d) < 1.3) c.yaw += d * Math.min(1, vn * .02); }
  }
}

function collide(cars) { // each car is two discs; only cars simulated here are moved
  const R = 1.98;
  for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
    const A = cars[a], B = cars[b]; if (A.gone || B.gone || (A.kind === 'remote' && B.kind === 'remote')) continue;
    if (Math.abs(A.y - B.y) > 1.2) continue;
    if ((A.x - B.x) ** 2 + (A.z - B.z) ** 2 > 20) continue; const strong = mighty(A) ? A : mighty(B) ? B : null, weak = strong === A ? B : A; if (strong && weak.crash) continue;
    hits: for (const i of [-1.1, 0, 1.1]) for (const j of [-1.1, 0, 1.1]) {
      let dx = B.x + Math.sin(B.yaw) * j - A.x - Math.sin(A.yaw) * i, dz = B.z + Math.cos(B.yaw) * j - A.z - Math.cos(A.yaw) * i, d = Math.hypot(dx, dz);
      if (d >= R || d < 1e-4) continue; dx /= d; dz /= d;
      if (strong && !mighty(weak) && weak.kind === 'bot' && wreckable(weak)) { const k = strong === A ? 1 : -1, vx = strong.vx, vz = strong.vz; crash(weak, 14); weak.vx = vx * .8 + dx * k * 13; weak.vz = vz * .8 + dz * k * 13; strong.knocks = (strong.knocks || 0) + 1; strong.ko = (strong.ko || 0) + 1; strong.points += 250; strong.bump = Math.max(strong.bump, .5); break hits; }
      const wa = A.kind === 'remote' ? 0 : B.kind === 'remote' ? 1 : .5, wb = A.kind === 'remote' ? 1 : 1 - wa, p = R - d;
      A.x -= dx * p * wa; A.z -= dz * p * wa; B.x += dx * p * wb; B.z += dz * p * wb;
      const v = (A.vx - B.vx) * dx + (A.vz - B.vz) * dz; if (v <= 0) continue;
      A.vx -= dx * v * 1.1 * wa; A.vz -= dz * v * 1.1 * wa; if (strong === A) { A.vx += dx * v * 1.1 * wa; A.vz += dz * v * 1.1 * wa; } B.vx += dx * v * 1.1 * wb; B.vz += dz * v * 1.1 * wb; if (strong === B) { B.vx -= dx * v * 1.1 * wb; B.vz -= dz * v * 1.1 * wb; }
      if (v > 2) { const s = Math.min(1, v / 16); A.bump = Math.max(A.bump, s); B.bump = Math.max(B.bump, s); }
    }
  }
}
function slipstream(c, cars, t) {
  let s = 0; if (c.f > 25) for (const o of cars) if (o !== c && !o.gone) { const d = (o.prog - c.prog) * t.step; if (d > 4 && d < 24 && Math.abs(o.off - c.off) < 2) s = 1; }
  c.slip = lerp(c.slip, s, .03); if (c.slip < .02) c.slip = 0;
}

function botInput(c, cars, t, lead) {
  const look = 7 + c.f * .42, ti = c.prog + look / t.step, line = t.line[mod(Math.round(ti), t.n)];
  let want = clamp(line * .8 + c.lane * 1.5, -7.6, 7.6), slow = 0;
  for (const o of cars) { if (o === c || o.gone) continue; const d = (o.prog - c.prog) * t.step; if (d > 0 && d < 16 && c.f > o.f - 3 && Math.abs(o.off - c.off) < 2.7) { want = o.off > 0 ? o.off - 3.6 : o.off + 3.6; if (d < 6.5) slow = 1; } }
  for (const q of t.ramps) { const d = mod(q.i - c.prog, t.n) * t.step; if (d < 75 || d > (t.n * t.step - q.len)) want = c.daring ? q.off : -q.off; } // some bots jump, some go round
  for (const o of t.solids) { const d = mod(o.i - c.prog, t.n) * t.step; if (d < 85 && Math.abs(want - o.off) < 5.4) want = o.off - Math.sign(o.off) * 6.6; }
  for (const f of t.forks) { const d = mod(f.a - c.prog, t.n) * t.step; if (d < 95 || mod(c.prog - f.a, t.n) < f.b - f.a + 3) want = (c.daring ? 1 : -1) * 6.2 + clamp(c.lane * .3, -.5, .5); }
  c.aim = lerp(c.aim ?? c.off, clamp(want, -8.6, 8.6), .025);
  for (const u of t.unders) { const j = mod(ti, t.n) - u.a, take = (c.daring ? 1 : 0) + (c.showoff ? 1 : 0) + u.id & 1; if (j < -30 || j > U.n + 4) continue; if (c.br === u.id || (take && !c.sep && j < U.sepA + 14)) c.aim = j < 0 ? u.s * 7 : underD(u, Math.min(j, U.n)); else if (!take && j < U.sepA + 6) c.aim = -u.s * 3.5; else c.aim = clamp(c.aim, -8, 8); }
  const p = trackPoint(t, ti, c.aim), e = wrapAngle(Math.atan2(p.x - c.x, p.z - c.z) - c.yaw);
  let vmax = 200; const s = c.corner;
  for (let d = 2; d < 75; d += 4) { const k = Math.abs(t.k[mod(Math.round(c.prog + d / t.step), t.n)]), v = 1.95 * s / (k + 1.2 / TOP * s); vmax = Math.min(vmax, Math.sqrt(v * v + 2 * 24 * d)); }
  if (lead !== undefined) { const gap = (lead - c.prog) * t.step; c.pace = c.base * (1 + (c.chase ? clamp(gap / 700, -.09, .1) : clamp(gap / 900, -.06, .05))); }
  const duel = c.chase && lead !== undefined && Math.abs(lead - c.prog) * t.step < 70; c.nitro = Math.min(1, c.nitro + (duel ? .0011 : .0004));
  if (c.nitro > (duel ? .45 : .8) && vmax > 95 && !slow) c.useN = true; if (c.nitro < .1 || vmax < 70) c.useN = false;
  if (c.air) { const flip = c.showoff && c.launch > 11.5 && !c.onTwist && c.sp > -4.9 && (c.airT > .12 && c.airT < .95); return { gas: 0, brake: flip ? 1 : 0, steer: 0, drift: 0, nitro: false }; }
  if (!c.crash && Math.abs(c.f) < 3) c.stuck = (c.stuck || 0) + 1; else c.stuck = 0;
  if (c.stuck > 240) { respawn(c, t); c.stuck = 0; }
  return { gas: c.f < vmax && !slow ? 1 : 0, brake: c.f > vmax + 2 ? 1 : slow ? .25 : 0, steer: clamp(-e * 3.2, -1, 1), drift: 0, nitro: c.useN };
}

function poseCar(c, dt, t) { // put the mesh where the car is
  const g = c.mesh, u = g.userData, M = .5; g.visible = !c.gone; if (c.gone) return;
  g.rotation.order = 'YXZ'; g.rotation.set(c.pitch, c.yaw, c.roll); g.position.set(0, -M, 0).applyEuler(g.rotation); g.position.x += c.x; g.position.y += c.y + M; g.position.z += c.z; // turn about the middle, not the wheels
  const down = !c.air && !c.crash; c.squash = (c.squash || 0) * Math.exp(-dt * 7);
  u.roll = lerp(u.roll, down ? c.st * Math.min(1, Math.abs(c.f) / 40) * (c.drift ? .12 : .07) : 0, Math.min(1, dt * 8));
  // suspension: the body rides on springs. It dives under braking, squats under power and rolls with how hard the car is really turning;
  // drifting, the springs go soft: it leans further, sits down on its rear, and swings across when the slide changes sides
  const h = Math.min(dt, 1 / 30), aF = down ? clamp((c.f - (u.pf ?? c.f)) / Math.max(dt, 1 / 240), -60, 60) : 0, yr = down ? wrapAngle(c.yaw - (u.py ?? c.yaw)) / Math.max(dt, 1 / 240) : 0; u.pf = c.f; u.py = c.yaw;
  u.af = lerp(u.af || 0, aF, Math.min(1, dt * 12)); u.al = lerp(u.al || 0, clamp(yr * Math.abs(c.f), -45, 45), Math.min(1, dt * 10));
  const soft = c.drift ? 1.6 : 1, spring = (k, tgt, K, Z) => { u[k + 'v'] = (u[k + 'v'] || 0) + (K * (tgt - (u[k] || 0)) - 2 * Z * Math.sqrt(K) * (u[k + 'v'] || 0)) * h; u[k] = (u[k] || 0) + u[k + 'v'] * h; return u[k]; };
  u.pitch = spring('sp', down ? clamp(-u.af * .0017, -.06, .08) + (c.drift ? -.02 : 0) : 0, 70, .5);
  u.sroll = spring('sr', down ? clamp(-u.al * .0024 * soft, -.11 * soft, .11 * soft) + (c.drift ? (c.dd || 0) * .06 * Math.min(1, Math.abs(c.ang || 0) * 2) : 0) : 0, c.drift ? 36 : 58, c.drift ? .42 : .6);
  u.heave = spring('sh', down ? (c.drift ? -.03 : 0) + (c.f > 8 && !c.grass ? Math.sin(u.shake * 17 + c.x) * Math.sin(u.shake * 5.3) * .004 : 0) : .05, 90, .45);
  u.shake = (u.shake || 0) + dt; const rough = down && c.grass ? Math.sin(u.shake * 23) * .012 * Math.min(1, Math.abs(c.f) / 20) : 0;
  u.body.rotation.set(u.pitch * (u.bike ? 1.6 : 1), 0, u.bike ? -u.roll * (c.drift ? 5 : 8) : u.sroll); /* a bike leans into the bend */ u.body.position.y = rough - c.squash + (u.bike ? (c.air ? .06 : 0) : u.heave);
  // wheels roll at road speed up to the point where a screen can't show it; past that the spokes blur into a disc
  const v = Math.abs(c.f), blur = smooth(9, 17, v); u.spin = (u.spin + Math.sign(c.f) * Math.min(v / .355, 24) * dt) % (Math.PI * 200);
  for (const [k, w] of u.wheels.entries()) { w.steer.rotation.y = (w.front ?? k < 2) ? (c.drift && !u.bike && down ? clamp(-(c.ang || 0) * .9, -.6, .6) : -c.st * (u.bike ? .15 : .42)) : 0; /* drifting, the front wheels countersteer along the way the car is really going */ for (const s of w.spin) s.rotation.x = u.spin * w.dir; if (w.disc) { w.disc.visible = blur > .02; w.rim.visible = blur < .98; } }
  if (u.blur) u.blur.opacity = blur; if (u.glow) u.glow.visible = down;
  u.brake.color.set(c.braking ? '#ff3a2a' : '#8d1712');
  u.flames.forEach(f => { f.visible = c.boost; const k = (f.userData.k || 1) * (c.nm === 2 ? 1.7 : 1); if (c.boost) f.scale.set(k, k, k * (.55 + Math.random() * .3)); });
}
