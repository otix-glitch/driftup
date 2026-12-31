// The scanned world: measured hills, photographed skies, scanned ground, rock, buildings,
// barriers and props. world.js falls back to its simple version if any of this can't load.
'use strict';
const SCAN_LOOKS = {
  harbour: { ground: 'grass', relief: .17, wet: 1.12, rays: 1, rock: 'rock-a', tint: '#c3cbb0', avg: [.6, .58, .35], steep: [.09, .3], fog: '#d3dee6', near: 170, far: 1250, light: 1.14, amb: .5, sun3: [78, 82, 66], sunU: .593, road: '#cfd1d6', kerb: ['#d8452f', '#f4f1ea'], wall: ['#ffffff', '#ff8a70'], rise: [30, 330] },
  dunes: { ground: 'desert', relief: .2, wet: 1.5, rays: 1.25, rock: 'rock-b', tint: '#ffffff', avg: [.83, .52, .31], steep: [.1, .3], fog: '#ecd0b0', near: 170, far: 1350, light: 1.2, amb: .5, sun3: [82, 52, 92], sunU: .607, road: '#d6c6ba', kerb: ['#f2ead9', '#2f7f86'], wall: ['#fff0da', '#8fd0d2'], rise: [46, 150] },
  alpine: { ground: 'snow', relief: .14, wet: 1.2, rays: .9, rock: 'rock-c', tint: '#ffffff', avg: [.78, .79, .79], steep: [.085, .24], fog: '#d9e2ee', near: 170, far: 1200, light: .84, amb: .53, sun3: [74, 70, 70], sunU: .637, road: '#b9c1cd', kerb: ['#cf3a34', '#f6f6f6'], wall: ['#8fa9d6', '#ffd66e'], rise: [40, 420] },
};
// the second track of each kind of land, at another time of day
Object.assign(SCAN_LOOKS, {
  port: { ...SCAN_LOOKS.harbour, fog: '#c9a9ae', near: 150, far: 1300, light: 1.16, amb: .46, sun3: [86, 44, 60], sunU: .633, sunCol: '#ffc48a', rays: .8, wet: .95, tint: '#cdc3ac' },
  canyon: { ...SCAN_LOOKS.dunes, fog: '#d3a9b0', near: 150, far: 1300, light: 1.1, amb: .54, sun3: [80, 46, 78], sunU: .598, sunCol: '#ffbfa6', rays: .7, tint: '#ffe6e0' },
  glacier: { ...SCAN_LOOKS.alpine, fog: '#d8cbb6', near: 170, far: 1300, light: .95, amb: .48, sun3: [82, 48, 66], sunU: .596, sunCol: '#ffd9a0', rays: .65, wet: 1.05 },
});
for (const [id, sky, o] of [['lagos', 'harbour', { fog: '#dcdccf', sunCol: '#fff0d0', land: .35 }], ['paris', 'port', { land: .3 }], ['newyork', 'harbour', { fog: '#cfd8e2', land: .3, tint: '#a5a59f' }], ['london', 'port', { fog: '#c3c2cc', light: 1.02, amb: .54, land: .3 }], ['cairo', 'dunes', { land: .3 }], ['rome', 'port', { land: .45 }], ['dubai', 'canyon', { land: .25, tint: '#f0d2b4' }], ['tokyo', 'port', { fog: '#ccaeb8', land: .4, tint: '#a39c98' }], ['sanfran', 'harbour', { fog: '#d9e0e4', land: .8 }], ['rio', 'harbour', { land: 1 }]]) SCAN_LOOKS[id] = { ...SCAN_LOOKS[sky], ...o, sky };
// Golden hour: the last light of the day on any track. The sun sits low and warm, shadows run long, the shade
// turns blue and the haze glows. Same road, same race.
const DAYLIGHT = { ...SCAN_LOOKS }, TINT = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
function timeOfDay(id, gold) { const D = DAYLIGHT[id]; SCAN_LOOKS[id] = !gold ? D : { ...D, sky: 'gold', sunU: .613, sun3: [86, 33, 62], sunCol: '#ffa552', light: D.light * 1.32, amb: D.amb * .86, fog: TINT(D.fog, '#e2ae7c', .72), near: 120, far: Math.min(D.far, 1200), rays: 1.05, gold: true }; }
const scanTex = n => ASSETS.scan.tex[n];
const keep = m => { m.userData.keepMap = true; return m; };

function skyDome(id, radius) { // the photo covers from straight up to just under the horizon
  const L = SCAN_LOOKS[id], m = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24, 0, Math.PI * 2, 0, Math.PI * .53), new THREE.MeshBasicMaterial({ map: scanTex('sky-' + (L.sky || id)), color: L.gold ? '#dcd6d0' : '#ffffff', side: THREE.BackSide, fog: false, depthWrite: false }));
  const a = L.sunU * Math.PI * 2; m.rotation.y = Math.atan2(L.sun3[0], L.sun3[2]) - Math.atan2(-Math.cos(a), Math.sin(a)); m.renderOrder = 3; return keep(m); // photo's sun lines up with the light
}

// Ground: scanned turf, sand or snow on the flat, scanned rock on steep faces, beach by the sea
function groundMaterial(L, sea, bare = false) { // bare: rock all over, for the tunnel
  const m = new THREE.MeshLambertMaterial({ color: L.tint, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    pomUniforms(s); Object.assign(s.uniforms, { hG: { value: scanTex('t-' + L.ground + '-h') }, hR: { value: scanTex('t-' + L.rock + '-h') }, tG: { value: scanTex('t-' + L.ground) }, tR: { value: scanTex('t-' + L.rock) }, tS: { value: scanTex('t-sand') }, gAvg: { value: new THREE.Vector3(...L.avg) }, steep: { value: new THREE.Vector2(...L.steep) } });
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vW; varying vec3 vN;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xyz; vN = normal;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', POM_GLSL + '\nuniform sampler2D tG, tR, tS, hG, hR; uniform vec3 gAvg; uniform vec2 steep; varying vec3 vW; varying vec3 vN;\nvoid main() {').replace('#include <map_fragment>', `
      vec3 n = abs(normalize(vN)), dX = dFdx(vW), dY = dFdy(vW); vec2 p = vW.xz; vec3 toEye = eyeAt() - vW; float dist = length(toEye), away = smoothstep(70., 420., dist) * .85, light = 1.; toEye /= dist;
      vec3 big = texture2D(tG, p.yx / 61. + .37).rgb / gAvg;                       // a second, larger copy hides the repeats
      vec3 col = gAvg * big;
      vec2 g = p / 6.5, gx = dX.xz / 6.5, gy = dY.xz / 6.5; float kg = pomOn * (1. - smoothstep(9., 22., dist)) * step(.8, n.y)${bare ? ' * 0.' : ''};
      #ifndef FAST
      if (kg > .01) { const float dp = GROUND_DEPTH / 6.5; float lod = pomLod(gx, gy); g = pomShift(hG, g, -toEye.xz / max(toEye.y, .18) * dp * kg, lod, kg); vec4 q = pomLight(hG, g, dp, pomSun.xz / max(pomSun.y, .3) * dp, lod); light = mix(1., (.4 + .6 * max(dot(q.xyz, pomSun), 0.) / max(pomSun.y, .25)) * q.w, kg); }
      #endif
      if (away < .84) col = mix(textureGrad(tG, g, gx, gy).rgb * mix(vec3(1.), big, .75), col, away); // far off, only the broad patches read
      float k = ${bare ? '1.' : 'smoothstep(steep.x, steep.y, 1. - n.y + (big.g - 1.) * .1)'};
      if (k > .01) { // rock, seen from whichever side it faces most
        vec2 q = vW.zy, qx = dX.zy, qy = dY.zy; if (n.y > .86) { q = p; qx = dX.xz; qy = dY.xz; } else if (n.z > n.x) { q = vW.xy; qx = dX.xy; qy = dY.xy; }
        float kr = pomOn * (1. - smoothstep(26., 52., dist)); vec2 r = q / 15., rx = qx / 15., ry = qy / 15.;
        #ifndef FAST
        if (kr > .01) { vec3 e = n.y > .86 ? toEye.xzy : n.z > n.x ? toEye : toEye.zyx; float lod = pomLod(rx, ry); r = pomShift(hR, r, -e.xy / max(abs(e.z), .25) * .05 * kr, lod, kr * .5); light = mix(light, .55 + .55 * textureLod(hR, r, lod).r, k * kr); }
        #endif
        vec3 rock = textureGrad(tR, q / 88., qx / 88., qy / 88.).rgb; float l = dot(rock, vec3(.33));
        rock = mix(textureGrad(tR, r, rx, ry).rgb * (.45 + l / (l * .35 + .4) * .75), rock, away); col = mix(col, rock, k);
      }
      ${sea ? 'float dryK = smoothstep(-3.5, -2.1, vW.y + (big.r - 1.) * 2.); if (dryK < .99) col = mix(textureGrad(tS, p / 5., dX.xz / 5., dY.xz / 5.).rgb * vec3(1.18, 1.14, 1.05), col, dryK);' : ''}
      diffuseColor.rgb *= col * light;`).replace(/GROUND_DEPTH/g, L.relief.toFixed(3));
  };
  m.customProgramCacheKey = () => 'ground' + sea + L.relief + bare; return m;
}

function buildScannedWorld(def) {
  const t = sampleTrack(def), L = SCAN_LOOKS[def.id], R = rng(def.seed * 97), g = new THREE.Group(), A = ASSETS.scan, sea = def.biome === 'harbour', H0 = A.hills[def.biome], WIDE = SPREAD / 1.22, H = { ...H0, size: H0.size * WIDE, cx: H0.cx * WIDE, cz: H0.cz * WIDE }, long = clamp(t.len / 1800, 1, 3), flip = def.id !== def.biome && !sea;
  Object.assign(def.look, { fog: L.fog, light: L.light, amb: L.amb, sun3: L.sun3, rays: L.rays, sun: L.sunCol || (def.biome === 'dunes' ? '#ffdcb4' : '#fff4e2') });
  g.userData.fog = new THREE.Fog(L.fog, L.near, L.far); POM.sun.value.set(...L.sun3).normalize(); RIPPLE.wet.value = waterLine(L.wet);
  let cx = 0, cz = 0; for (let i = 0; i < t.n; i++) { cx += t.x[i] / t.n; cz += t.z[i] / t.n; }
  const X = Float32Array.from(t.x), Z = Float32Array.from(t.z), near = (x, z) => { let b = 1e9, k = 0; for (let i = 0; i < t.n; i += 9) { const d = (x - X[i]) ** 2 + (z - Z[i]) ** 2; if (d < b) { b = d; k = i; } } const c = k; for (let j = c - 8; j <= c + 8; j += 2) { const i = mod(j, t.n), d = (x - X[i]) ** 2 + (z - Z[i]) ** 2; if (d < b) { b = d; k = i; } } return [Math.sqrt(b), k]; };
  const raw = (x, z) => { if (flip) [x, z] = [H.cx + (z - H.cz), H.cz + (x - H.cx)]; const s = H.size / (H.n - 1), u = clamp((x - H.cx + H.size / 2) / s, 0, H.n - 1.001), v = clamp((z - H.cz + H.size / 2) / s, 0, H.n - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (i, j) => H.h[j * H.n + i] / H.k; return lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); }, real = (x, z) => { const h = raw(x, z); return h > 0 ? h * (L.land ?? 1) : h; };
  const dug = (x, z) => { const [, i] = near(x, z); return t.unders.some(u => { const j = i - u.a; if (j < 48 || j > 232 || (j > 98 && j < 182)) return false; return Math.abs(-(x - t.x[i]) * t.tz[i] + (z - t.z[i]) * t.tx[i] - underD(u, j)) < 24; }); }; // the land is left out here: the cuttings bring their own banks
  const shape = (x, z) => { const [d, i] = near(x, z), h = real(x, z), base = lerp(t.y[i] - 2.4, -13, smooth(0, 1, bridgeK(t, i))); return [h < 0 && sea ? lerp(base, h, smooth(22, 60, d)) : lerp(base, base + h, smooth(L.rise[0] + 6, L.rise[1] + 20, d)), d]; };
  const add = m => { g.add(m); return m; };

  g.userData.sky = add(skyDome(def.id, 1900)); g.userData.sky.position.set(cx, -20, cz);
  const ground = groundMaterial(L, sea);
  const N = 260, grid = new Float32Array((N + 1) ** 2), hole = new Uint8Array((N + 1) ** 2);
  const height = (x, z) => { // read back from the finished mesh, so nothing floats or sinks
    const s = H.size / N, u = clamp((x - H.cx + H.size / 2) / s, 0, N - .001), v = clamp((z - H.cz + H.size / 2) / s, 0, N - .001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (i, j) => grid[j * (N + 1) + i];
    return [a + b < 1 ? q(i, j) + a * (q(i + 1, j) - q(i, j)) + b * (q(i, j + 1) - q(i, j)) : q(i + 1, j + 1) + (1 - a) * (q(i, j + 1) - q(i + 1, j + 1)) + (1 - b) * (q(i + 1, j) - q(i + 1, j + 1)), near(x, z)[0]]; };
  { const geo = new THREE.PlaneGeometry(H.size, H.size, N, N).rotateX(-Math.PI / 2), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + H.cx, z = p.getZ(i) + H.cz; p.setXYZ(i, x, grid[i] = shape(x, z)[0], z); hole[i] = dug(x, z) ? 1 : 0; }
    geo.computeVertexNormals(); const K = 10, W = N / K, idx = geo.index.array;
    for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) { // 25 tiles over one set of vertices
      const tile = sharedGeometry(geo), I = [], box = new THREE.Box3(), v = new THREE.Vector3(); for (let r = 0; r < W; r++) { const s = ((a * W + r) * N + b * W) * 6; for (let k = s; k < s + W * 6; k += 3) { if (hole[idx[k]] || hole[idx[k + 1]] || hole[idx[k + 2]]) continue; for (let e = 0; e < 3; e++) { I.push(idx[k + e]); box.expandByPoint(v.fromBufferAttribute(p, idx[k + e])); } } }
      tile.setIndex(I); tile.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const m = add(keep(new THREE.Mesh(tile, ground))); m.receiveShadow = true; m.renderOrder = 2; } }
  if (sea) { const rip = scanTex('t-ripple').clone(); rip.needsUpdate = true; rip.repeat.set(410, 410);
    const w = add(new THREE.Mesh(new THREE.PlaneGeometry(6600, 6600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#0d5566', roughness: .16, metalness: .25, normalMap: rip, normalScale: new THREE.Vector2(.5, .5), envMapIntensity: .55 }))); w.position.set(cx, -4, cz); g.userData.sea = w; g.userData.tick = dt => { rip.offset.x += dt * .05; rip.offset.y += dt * .035; }; g.userData.extra = [rip]; }

  // road, verges, kerbs and painted lines
  const curvy = i => Math.abs(t.k[i]) > .009, band = (i, a, b, w) => Math.floor(i / w) % 2 ? a : b, W = () => '#ffffff';
  const ribbon = (fill, mat, uv = 1) => { const r = new Ribbon(t); fill(r); const m = r.mesh(); m.material.dispose(); m.material = mat; m.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(r.u.map(v => v / uv), 2)); return add(keep(m)); };
  ribbon(r => { { const sk = [-1, 1].map(s => i => onBridge(t, i, -3) ? null : t.unders.some(u => { const j = i - u.a; return j >= -1 && j <= U.n && (s === u.s ? j < 106 : j > 174); }) ? null : '#fff'); r.strip(-WALL - 11, -WALL, -4.2, 0, sk[0]); r.strip(WALL, WALL + 11, 0, -4.2, sk[1]); } r.strip(-WALL, -ROAD - .9, 0, 0, W); r.strip(ROAD + .9, WALL, 0, 0, W); for (const s of [-1, 1]) r.strip(Math.min(s * ROAD, s * (ROAD + .9)), Math.max(s * ROAD, s * (ROAD + .9)), 0, 0, i => curvy(i) ? null : '#fff'); }, ground);
  ribbon(r => r.strip(-ROAD, ROAD, 0, 0, W), roadMaterial(L.road)).renderOrder = 1;
  const chip = o => new THREE.MeshLambertMaterial({ map: scanTex('t-concrete'), vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color(1.35, 1.38, 1.45), ...o });
  ribbon(r => { r.strip(-ROAD - .9, -ROAD, .1, .01, i => curvy(i) ? band(i, ...L.kerb, 1) : null); r.strip(ROAD, ROAD + .9, .01, .1, i => curvy(i) ? band(i, ...L.kerb, 1) : null); for (const s of [-1, 1]) r.strip(s * (ROAD + .9), s * (ROAD + .9), 0, .1, i => curvy(i) ? band(i, ...L.kerb, 1) : null); }, parallax(chip(), 't-concrete-h', .05, 45), 2);
  ribbon(r => { for (const a of [-ROAD + .2, ROAD - .42]) r.strip(a, a + .22, .02, .02, () => '#f0b32a'); for (const a of [-ROAD / 3, ROAD / 3]) r.strip(a - .1, a + .1, .02, .02, i => i % 7 < 3 && i > 4 ? '#fff' : null);
    for (let a = 0; a < 2; a++) for (let c = 0; c < ROAD * 2; c++) { const v = (i, o) => { const q = trackPoint(t, i, o); return [q.x, q.y + .03, q.z]; }, p = v(a * .5, c - ROAD), q = v(a * .5, c + 1 - ROAD), d = v(a * .5 + .5, c - ROAD), e = v(a * .5 + .5, c + 1 - ROAD), w = (a + c) % 2 ? .95 : .1; r.p.push(...p, ...q, ...d, ...q, ...e, ...d); for (let k = 0; k < 18; k++) r.c.push(w); r.u.push(c, a, c + 1, a, c, a + 1, c + 1, a, c + 1, a + 1, c, a + 1); }
  }, roadMaterial(new THREE.Color(1.75, 1.75, 1.7), { paint: true }), 3).renderOrder = 1;

  // things placed many times. Each list is cut into chunks along its order so off-screen ones are skipped
  const D = new THREE.Object3D(), C = new THREE.Color();
  const lod = g.userData.lod = [], many = (geo, mat, list, { shadow = true, chunk = 0, lodAs = null } = {}) => {
    for (let at = 0; at < list.length; at += chunk || list.length) {
      const part = list.slice(at, at + (chunk || list.length)); let G = geo;
      if (chunk) { G = sharedGeometry(geo); const b = new THREE.Box3(); part.forEach(o => b.expandByPoint(D.position.set(o.x, o.y, o.z))); G.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); G.boundingSphere.radius += 4; }
      const m = new THREE.InstancedMesh(G, mat, part.length); part.forEach((o, i) => { D.position.set(o.x, o.y, o.z); D.rotation.set(o.rx || 0, o.r || 0, 0, 'YXZ'); D.scale.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1); D.updateMatrix(); m.setMatrixAt(i, D.matrix); if (o.c) m.setColorAt(i, C.set(o.c)); });
      if (!chunk) cullable(m, part, 6); m.frustumCulled = true; m.castShadow = shadow; m.receiveShadow = true; add(keep(m)); if (chunk && lodAs) watched(lod, m, geo, lodAs);
    }
  };
  const RELIEF = { 't-concrete': .05, 't-planks': .03, 'f-apart': .42, 'f-brick': .42 }; // metres of depth
  const lamb = (n, o) => { const m = new THREE.MeshLambertMaterial({ map: scanTex(n), ...o }); return RELIEF[n] ? parallax(m, n + '-h', RELIEF[n], n[0] === 'f' ? 190 : 45) : m; };

  // scanned concrete barriers, end to end down both sides
  const open = (i, s) => t.unders.some(u => { const j = i - u.a, d = underD(u, clamp(j, 0, U.n)); return Math.sign(d) === s && ((j >= 0 && j < U.sepA) || (j > U.sepB && j <= U.n)) && Math.abs(d) + U.wall > WALL - .4; }); // gaps where the under road leaves and joins
  for (const s of [-1, 1]) { const l = []; for (let i = 0; i < t.n; i++) { if (open(i, s)) continue; const a = trackPoint(t, i, s * (WALL + .3)), b = trackPoint(t, i + 1, s * (WALL + .3)), yaw = Math.atan2(b.x - a.x, b.z - a.z); l.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - .06, z: (a.z + b.z) / 2, r: yaw - Math.PI / 2 + (s > 0 ? Math.PI : 0), sx: Math.hypot(b.x - a.x, b.z - a.z) / 1.52, sy: .98, sz: 1, c: band(i, ...L.wall, 5) }); } many(A.props.barrier, lamb('p-barrier', { color: new THREE.Color(1.15, 1.15, 1.18) }), l, { chunk: 40, lodAs: { near: 45, far: 620, parts: 3 } }); }

  // scattering helpers: `solid` keeps trees and rocks out of buildings
  const solid = [], clear = (x, z, r) => solid.every(o => Math.hypot(o.x - x, o.z - z) > o.rad + r);
  const spots = (count, d0, d1, ok = () => true, r = 1.5, claim = 0) => { count = Math.round(count * long); const out = []; for (let q = 0; q < count * 14 && out.length < count; q++) { const i = Math.floor(R() * t.n), side = R() < .5 ? -1 : 1, p = trackPoint(t, i, side * lerp(d0, d1, R() ** 1.6)), [h, d] = height(p.x, p.z); if (d < d0 || !clear(p.x, p.z, r) || !ok(h, p)) continue; const [, j] = near(p.x, p.z), hi = t.cliff[(p.x - t.x[j]) * -t.tz[j] + (p.z - t.z[j]) * t.tx[j] < 0 ? 0 : 1][j]; if (d < 50 && hi > 1.2) continue; const o = { x: p.x, y: h, z: p.z, r: R() * 6.3, s: .8 + R() * .7, face: Math.atan2(t.x[j] - p.x, t.z[j] - p.z) }; if (claim) solid.push({ ...o, rad: claim }); out.push(o); } return out; };
  const slope = p => { const a = height(p.x + 8, p.z)[0], b = height(p.x - 8, p.z)[0], c = height(p.x, p.z + 8)[0], d = height(p.x, p.z - 8)[0]; return Math.max(Math.abs(a - b), Math.abs(c - d)) / 16; };
  const dry = h => !sea || h > -1.9;
  // follow the sun's ray back from a tree top: does a canyon wall stand in the way?
  const sunLen = Math.hypot(L.sun3[0], L.sun3[2]), rise = L.sun3[1] / sunLen, lit = o => { let v = 1; for (let d = 6; d < 62; d += 7) { const x = o.x + L.sun3[0] / sunLen * d, z = o.z + L.sun3[2] / sunLen * d, [far, j] = near(x, z); if (far < 13 || far > 50) continue; const w = (x - t.x[j]) * -t.tz[j] + (z - t.z[j]) * t.tx[j] < 0 ? 0 : 1, top = t.y[j] + t.cliff[w][j] * (far < 17 ? .5 : 1); v = Math.min(v, 1 - smooth(-3, 3, top - (o.y + o.h * .65 + rise * d))); } return v; };
  const plant = (n, count, d0, d1, h0, h1, tint, ok = dry) => { if (!ASSETS.trees[n]) return; const l = spots(count, d0, d1, ok).map(o => ({ ...o, y: o.y - .2, h: lerp(h0, h1, R()) })); for (const q of byRegion(l)) add(treeField(n, q, tint, lit)); };
  const rocks = (n, count, d0, d1, s0, s1, look, ok = dry, face) => { if (!ASSETS.rocks?.geo[n]) return; const l = spots(count, d0, d1, ok, s0, face ? s1 * .8 : 0).map(o => ({ ...o, r: face ? o.face + (R() - .5) * .5 : o.r, s: lerp(s0, s1, R() ** 2.2) })); for (const q of byRegion(l)) { const m = add(rockField(n, q, look)); watched(lod, m, ASSETS.rocks.geo[n], { near: 55, far: n === 'cliff' ? 1e9 : 420, parts: n === 'cliff' ? 9 : 5 }); } };

  // buildings: fronts photographed from scanned-material facade kits, clay or snow roofs
  const street = (n, d0, d1, front, tints, snow) => {
    const l = spots(n, d0, d1, (h, p) => dry(h) && slope(p) < .42, 8, 9).map((o, i) => ({ ...o, r: o.face + Math.round(R() * 3 - 1.5) * .1, y: o.y - .3, sx: .85 + R() * .3, sy: .72 + R() * .38, sz: .8 + R() * .25, c: new THREE.Color(...tints[i % tints.length]) })); if (!l.length) return;
    const walls = new THREE.BoxGeometry(12, 12, 11), uv = walls.attributes.uv; walls.translate(0, 6, 0); for (let f = 8; f < 16; f++) uv.setXY(f, .01, .3); many(walls, lamb('f-' + front), l);
    const foot = new THREE.BoxGeometry(12.3, 7, 11.3).translate(0, -3.3, 0); const fu = foot.attributes.uv; for (let i = 0; i < fu.count; i++) fu.setXY(i, fu.getX(i) * 4, fu.getY(i) * 2.4); many(foot, lamb('t-concrete'), l.map(o => ({ ...o, c: null })));
    const e = 6.7, f = 6.2, y = 12, k = 15.4, P = [], U = [], tri = (a, b, c, u) => { P.push(...a, ...b, ...c); U.push(...u); }, a = [-e, y, f], b = [e, y, f], c = [e, y, -f], d = [-e, y, -f], m = [-2.4, k, 0], n2 = [2.4, k, 0], w = 3.6;
    tri(a, b, n2, [0, 0, w, 0, w * .68, 2]); tri(a, n2, m, [0, 0, w * .68, 2, w * .32, 2]); tri(c, d, m, [0, 0, w, 0, w * .68, 2]); tri(c, m, n2, [0, 0, w * .68, 2, w * .32, 2]); tri(b, c, n2, [0, 0, w, 0, w / 2, 1.6]); tri(d, a, m, [0, 0, w, 0, w / 2, 1.6]); tri(b, a, d, [0, 0, w, 0, w, w]); tri(b, d, c, [0, 0, w, w, 0, w]);
    const roof = new THREE.BufferGeometry(); roof.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); roof.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); roof.computeVertexNormals();
    many(roof, lamb(snow ? 't-snow' : 't-roof', { color: snow ? '#ffffff' : new THREE.Color(1.35, 1.3, 1.3) }), l.map(o => ({ ...o, c: null })));
  };
  const forts = (n, d0, d1, tint) => { const l = spots(n, d0, d1, (h, p) => dry(h) && slope(p) < .5, 10, 12).map(o => ({ ...o, y: o.y - 1.2, s: .9 + R() * .35 })); if (!l.length) return; many(A.props['fort-wall'], lamb('p-fort-wall', { color: tint, side: THREE.DoubleSide }), l); many(A.props['fort-trim'], lamb('p-fort-trim', { color: tint, side: THREE.DoubleSide }), l); };

  // grandstand first, so nothing grows through it
  { const p = trackPoint(t, -14, -WALL - 8); solid.push({ x: p.x, z: p.z, rad: 26 }); }
  for (const u of t.unders) for (let j = 0; j <= U.n; j += 7) { const p = underPoint(t, u, j); solid.push({ x: p.x, z: p.z, rad: 20 }); }
  underMeshes(t, L, ground, lamb, many, o => add(o)); roadside(t, lamb, many, o => add(o), open);
  placeLandmarks(t, def, g, solid, height, near, lamb);
  if (sea && t.unders.length) { // no sea inside the tunnel
    const holes = []; for (const u of t.unders) for (let j = 56; j <= 224; j += 12) { const p = underPoint(t, u, j); holes.push(new THREE.Vector2(p.x, p.z)); } const m = g.userData.sea.material; m.onBeforeCompile = s => { s.uniforms.holes = { value: holes }; s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vSea;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSea = (modelMatrix * vec4(position, 1.)).xz;'); s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec2 vSea; uniform vec2 holes[${holes.length}];\nvoid main() { for (int i = 0; i < ${holes.length}; i++) { vec2 d = vSea - holes[i]; if (dot(d, d) < 289.) discard; }`); }; m.customProgramCacheKey = () => 'sea' + holes.length; }
  if (sea) {
    forts(3, 40, 190, '#fff6e6');
    street(46, 42, 170, 'apart', [[1, 1, 1], [1.08, 1.4, 1.75], [1.1, 1.2, 1.05], [.95, .8, .85], [1.1, 1.5, 2]]); street(12, 40, 170, 'brick', [[1, 1, 1], [1.1, 1.1, 1.05]]);
    rocks('cliff', 12, 48, 260, 7, 15, { tint: '#fff6e8' }, dry, true);
    plant('island-a', 170, 32, 230, 6.5, 10, '#ffffff'); plant('island-a', 420, 120, 700, 7, 12, '#eef6e6'); plant('island-b', 120, 32, 190, 4.5, 7, '#fffbe8'); plant('island-b', 150, 30, 130, 1.4, 2.6, '#f2ffd8');
    rocks('boulder', 45, 31, 140, .8, 3.4, { tint: '#fff4e2' }); rocks('moss-a', 40, 30, 120, .7, 2.4, { tint: '#ffffff' }); rocks('boulder', 28, 35, 120, 1.4, 4.8, { tint: '#f3e6d2' }, h => h < 0 && h > -9);
    if (ASSETS.trees.ship) { const l = []; for (let q = 0; q < 200 && l.length < 9; q++) { const x = -130 - R() * 420, z = -520 + R() * 1100; if (height(x, z)[0] < -7 && l.every(o => Math.hypot(o.x - x, o.z - z) > 75)) l.push({ x, y: -6, z, r: R() * 6.3, h: 24 + R() * 7 }); } if (l.length) add(treeField('ship', l, '#ffffff')); }
  } else if (def.biome === 'dunes') {
    forts(4, 45, 200, '#ffd9b4');
    rocks('cliff', 20, 48, 260, 8, 18, { tint: '#ffb98c' }, dry, true);
    plant('quiver-a', 110, 30, 180, 5, 8, '#fff0dc'); plant('quiver-b', 90, 29, 140, 1.8, 3.4, '#fff0dc');
    rocks('karoo-a', 55, 31, 170, .8, 4, { tint: '#ffc9a0' }); rocks('karoo-b', 50, 31, 170, .8, 4.2, { tint: '#ffc9a0' }); rocks('karoo-c', 50, 31, 170, .8, 4.4, { tint: '#ffcfa8' });
  } else {
    street(15, 40, 160, 'brick', [[1, 1, 1], [1.05, 1.1, 1.15]], true); const l = { tint: '#e6ecf5', snow: true };
    rocks('cliff', 16, 48, 260, 8, 17, l, dry, true);
    plant('fir-a', 270, 31, 240, 9, 16, '#eef4ff'); plant('fir-a', 480, 130, 620, 10, 18, '#e4ecf8', (h, p) => slope(p) < .7); plant('fir-b', 270, 30, 240, 6, 12, '#eef4ff');
    rocks('boulder', 60, 31, 150, .9, 4.4, l); rocks('moss-a', 45, 30, 130, .8, 3, l); rocks('moss-b', 45, 30, 130, .8, 3, l);
  }

  // rock walls close in on the road, and a tunnel goes through them; trees stand along the top and right behind the barriers
  g.add(canyon(t, L, sea));
  { const top = [], low = [], kinds = sea ? ['island-a', 'island-b'] : def.biome === 'dunes' ? ['quiver-a', 'quiver-b'] : ['fir-a', 'fir-b'], tall = sea ? [6, 9] : def.biome === 'dunes' ? [4, 6.5] : [8, 13];
    for (let i = 0; i < t.n; i++) [-1, 1].forEach((s, w) => { const H = t.cliff[w][i], tight = Math.sign(t.k[i]) !== s && Math.abs(t.k[i]) > .02; if (tight) return; if (H > 9 && R() < .34) { const p = trackPoint(t, i, s * (WALL + 10 + R() * 7)); top.push({ x: p.x, y: p.y + H * .97 - .6, z: p.z, r: R() * 6.3, h: lerp(...tall, R()) }); } else if (H < .6 && R() < .15 && !t.busy(i, 6)) { const o = WALL + 4 + R() * 6, p = trackPoint(t, i, s * o); if (clear(p.x, p.z, 4)) low.push({ x: p.x, y: p.y - (o - WALL) * .38 - .3, z: p.z, r: R() * 6.3, h: lerp(...tall, R()) }); } });
    [top, low].forEach(l => kinds.forEach((k, j) => { if (ASSETS.trees[k]) for (const q of byRegion(l.filter((_, i) => i % 2 === j), 200)) add(treeField(k, q, sea ? '#f4f6e4' : def.biome === 'dunes' ? '#ffeedd' : '#e6eefb', lit)); })); }
  { const l = solidMeshes(t, many, lamb); if (l.length && ASSETS.rocks) add(rockField(sea ? 'boulder' : def.biome === 'dunes' ? 'karoo-c' : 'boulder', l, { tint: def.biome === 'dunes' ? '#ffc9a0' : '#ffffff', snow: def.biome === 'alpine' })); }

  // corner boards, with stacks of scanned tyres in front
  { const boards = [], tyres = [], arrow = new THREE.Shape([[-.9, -.6], [0, -.6], [.7, 0], [0, .6], [-.9, .6], [-.2, 0]].map(p => new THREE.Vector2(...p)));
    for (let i = 0; i < t.n; i += 6) if (Math.abs(t.k[i]) > .021) { const s = Math.sign(t.k[i]), p = trackPoint(t, i, s * (WALL + 1)); boards.push({ x: p.x, y: p.y + 2, z: p.z, r: Math.atan2(t.x[i] - p.x, t.z[i] - p.z), f: s }); }
    for (let i = 0; i < t.n; i++) if (Math.abs(t.k[i]) > .019) for (const u of [0, .5]) { const p = trackPoint(t, i + u, Math.sign(t.k[i]) * (WALL - .3)); for (let k = 0; k < 4; k++) tyres.push({ x: p.x, y: p.y + .12 + k * .22, z: p.z, rx: Math.PI / 2, r: R() * 6, s: 1.25, c: k === 2 ? '#ffffff' : '#c8c8c8' }); }
    const board = new THREE.BoxGeometry(2.4, 1.7, .12); many(board, lamb('t-plate', { color: '#3a464e' }), boards);
    many(new THREE.ShapeGeometry(arrow), new THREE.MeshBasicMaterial({ color: '#ffc93c', side: THREE.DoubleSide }), boards.map(o => ({ ...o, x: o.x + Math.sin(o.r) * .1, z: o.z + Math.cos(o.r) * .1, sx: -o.f, sy: 1, sz: 1 })), { shadow: false });
    if (tyres.length) many(A.props.tyre.clone().translate(0, -.3, 0), lamb('p-tyre', { color: new THREE.Color(1.5, 1.5, 1.5) }), tyres, { chunk: 48, lodAs: { near: 30, far: 330, parts: 3 } }); }

  // start gantry and grandstand in scanned concrete, steel and timber
  { const p = trackPoint(t, 0, 0), G = new THREE.Group(); G.position.set(p.x, p.y, p.z); G.rotation.y = p.yaw;
    const box = (w, h, d, n, x, y, z, o = {}, k = 2) => { const e = new THREE.BoxGeometry(w, h, d), u = e.attributes.uv, S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let i = 0; i < 24; i++) { const q = S[i >> 2]; u.setXY(i, u.getX(i) * q[0] / k, u.getY(i) * q[1] / k); } const m = keep(new THREE.Mesh(e, lamb(n, o))); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; G.add(m); return m; };
    for (const s of [-1, 1]) { box(.8, 8.4, .8, 't-plate', s * (WALL + 1.2), 4, 0, { color: new THREE.Color(1.3, 1.3, 1.35) }); box(1.6, 1, 1.6, 't-concrete', s * (WALL + 1.2), .3, 0); }
    box(WALL * 2 + 3.2, 2.2, .9, 't-steel', 0, 8.2, 0);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 88; const c = cv.getContext('2d'); c.fillStyle = '#c93d2a'; c.fillRect(0, 0, 1024, 88); c.fillStyle = '#fff'; c.font = '700 66px "Barlow Condensed",Arial Narrow,sans-serif'; c.textAlign = 'center'; c.fillText('DRIFT UP by OTIX GAMES', 512, 66);
    for (let i = 0; i < 24; i++) { c.fillStyle = (i + (i / 12 | 0)) % 2 ? '#fff' : '#1c2b33'; const k = i % 12; c.fillRect((k < 6 ? k * 22 : 1024 - (12 - k) * 22), (i / 12 | 0) * 44, 22, 44); }
    const b = new THREE.Mesh(new THREE.PlaneGeometry(25, 2), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cv) })); b.rotation.y = Math.PI; b.position.set(0, 8.2, -.47); G.add(b); const b2 = b.clone(); b2.rotation.y = 0; b2.position.z = .47; G.add(b2);
    for (let r = 0; r < 6; r++) { box(1.6, 2.4 + r, 44, 't-concrete', -WALL - 4.4 - r * 1.6, (2.4 + r) / 2 - 1.8, -28, {}, 4); for (let k = 0; k < 7; k++) box(.5, .12, 5.4, 't-planks', -WALL - 4.4 - r * 1.6, 1.05 + r, -46.3 + k * 6.1, { color: r % 2 ? '#ffffff' : '#dbe9ff' }); }
    box(11.6, .16, 46, 't-steel', -WALL - 8.6, 10.4, -28, {}, 1.6).rotation.z = -.12; for (const z of [-48, -34.7, -21.3, -8]) box(.32, 12.4, .32, 't-plate', -WALL - 13.7, 4.8, z); g.add(G); }

  g.add(rampMeshes(t)); g.traverse(o => { if (o.isInstancedMesh && o.material.map && (o.material.isMeshStandardMaterial || o.material.map === scanTex('p-tyre'))) o.layers.set(1); }); g.traverse(o => { if (o.userData.farMat) lod.push({ mesh: o, s: o.geometry.boundingSphere, near: 150, far: 1150, mats: [o.material, o.userData.farMat] }); }); return lighten(settle(g)); // layer 1: too small to matter in a reflection
}
