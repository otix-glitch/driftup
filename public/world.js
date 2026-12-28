// Tracks and scenery. Every track is a closed spline sampled every ~2 m.
// Side offsets are metres from the centre line, positive = right of travel.
'use strict';
const ROAD = 10, WALL = 17; // half the asphalt, and out to the walls
const mod = (a, n) => ((a % n) + n) % n;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapAngle = a => mod(a + Math.PI, Math.PI * 2) - Math.PI;
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

// points are [x, z, height]; the start line is at the first one
// `biome` picks the land, plants and buildings; `id` the sky, the light and where records are kept
const TRACKS = [
  { id: 'harbour', biome: 'harbour', name: 'Harbour', note: 'Fast seafront, tight old town', seed: 7,
    pts: [[0,0,2],[0,140,2],[189,210,3],[158,407,4],[312,441,7],[406,522,11],[539,523,15],[507,201,15],[591,106,12],[697,-129,11],[581,-218,13],[489,-380,15],[383,-337,12],[297,-290,8],[149,-478,4],[34,-412,3],[0,-150,2]],
    look: { sky: ['#2f9fd0', '#d5f0ee'], ground: ['#a9b45c', '#8a9d4e'], far: '#c9a271', verge: '#b7b865', road: '#5a5f66', kerb: ['#e8442e', '#ffffff'], wall: ['#ffffff', '#e8442e'], fog: '#cfeaea', sun: '#fff3d6', light: 0.85, amb: 0.52, tree: 'cypress' } },
  { id: 'port', biome: 'harbour', name: 'Sunset coast', note: 'Sea on one side, cliffs on the other', seed: 11,
    pts: [[0,0,2],[0,140,2],[-15,390,3],[193,351,4],[288,463,4],[371,675,5],[499,607,7],[609,565,11],[603,299,13],[707,215,13],[595,26,11],[587,-49,8],[652,-251,8],[575,-420,9],[467,-605,10],[361,-556,8],[197,-635,6],[117,-384,4],[31,-367,3],[0,-150,2]],
    look: { sky: ['#2f9fd0', '#d5f0ee'], ground: ['#a9b45c', '#8a9d4e'], far: '#c9a271', verge: '#b7b865', road: '#5a5f66', kerb: ['#e8442e', '#ffffff'], wall: ['#ffffff', '#e8442e'], fog: '#cfeaea', sun: '#fff3d6', light: 0.85, amb: 0.52, tree: 'cypress' } },
  { id: 'dunes', biome: 'dunes', name: 'Red mesa', note: 'Long sweepers through the rock', seed: 21,
    pts: [[0,0,2],[0,140,2],[200,190,3],[231,291,6],[309,374,10],[428,571,11],[619,567,10],[544,297,11],[789,271,14],[733,-9,19],[601,-87,20],[689,-401,15],[540,-503,10],[390,-485,8],[342,-265,7],[236,-247,6],[174,-197,4],[0,-150,2]],
    look: { sky: ['#e9844a', '#ffe1a8'], ground: ['#d98a4e', '#c9743d'], far: '#b4532f', verge: '#e2a062', road: '#6b5a56', kerb: ['#ffffff', '#1f7f86'], wall: ['#f6e3c0', '#1f7f86'], fog: '#fbd39b', sun: '#ffd9a0', light: 0.85, amb: 0.55, tree: 'cactus' } },
  { id: 'canyon', biome: 'dunes', name: 'Dusk canyon', note: 'The big climb and the fast way down', seed: 29,
    pts: [[0,0,2],[0,140,2],[88,378,5],[234,561,9],[336,485,11],[541,621,11],[694,633,15],[627,241,23],[751,125,29],[635,-50,25],[842,-374,17],[650,-471,13],[514,-570,14],[381,-456,13],[192,-616,9],[28,-490,5],[0,-150,2]],
    look: { sky: ['#e9844a', '#ffe1a8'], ground: ['#d98a4e', '#c9743d'], far: '#b4532f', verge: '#e2a062', road: '#6b5a56', kerb: ['#ffffff', '#1f7f86'], wall: ['#f6e3c0', '#1f7f86'], fog: '#fbd39b', sun: '#ffd9a0', light: 0.85, amb: 0.55, tree: 'cactus' } },
  { id: 'alpine', biome: 'alpine', name: 'Snow pass', note: 'Climbs, esses, no room to breathe', seed: 43,
    pts: [[0,0,2],[0,140,2],[159,232,4],[230,250,8],[234,459,13],[328,526,17],[429,387,16],[552,467,16],[757,421,19],[629,139,27],[684,33,34],[648,-107,34],[678,-281,26],[644,-483,18],[499,-503,13],[360,-346,12],[261,-412,12],[169,-389,9],[163,-160,5],[0,-150,2]],
    look: { sky: ['#5b8fc4', '#f3e7ea'], ground: ['#f4f7fb', '#dfe9f3'], far: '#b9cadb', verge: '#e9f0f7', road: '#59616e', kerb: ['#d8302f', '#ffffff'], wall: ['#25406b', '#ffc93c'], fog: '#e6e8f0', sun: '#fff0e4', light: 0.62, amb: 0.55, tree: 'pine' } },
  { id: 'glacier', biome: 'alpine', name: 'Golden glacier', note: 'The longest road, high and wide open', seed: 51,
    pts: [[0,0,2],[0,140,2],[132,195,4],[108,448,7],[174,482,13],[387,805,19],[466,710,20],[493,229,17],[596,183,17],[872,181,22],[915,-81,28],[757,-291,27],[677,-639,20],[450,-500,12],[347,-539,8],[205,-524,7],[235,-199,5],[0,-150,2]],
    look: { sky: ['#5b8fc4', '#f3e7ea'], ground: ['#f4f7fb', '#dfe9f3'], far: '#b9cadb', verge: '#e9f0f7', road: '#59616e', kerb: ['#d8302f', '#ffffff'], wall: ['#25406b', '#ffc93c'], fog: '#e6e8f0', sun: '#fff0e4', light: 0.62, amb: 0.55, tree: 'pine' } },
  // places of the world
  { id: 'lagos', biome: 'harbour', sky: 'harbour', name: 'Lagos', note: 'Over the Lekki-Ikoyi bridge to the National Theatre', seed: 61, bridge: 'cable', place: { marks: ['theatre'], towers: 90, glass: .4, city: .3 }, pts: [[0,0,2],[0,140,2],[155,243,4],[167,539,6],[264,860,9],[423,747,10],[544,609,9],[761,673,11],[781,453,15],[693,159,21],[730,28,23],[883,-222,20],[712,-367,14],[560,-281,10],[492,-326,10],[382,-459,10],[197,-720,9],[96,-696,6],[147,-228,4],[0,-150,2]] },
  { id: 'paris', biome: 'harbour', sky: 'port', name: 'Paris', note: 'Through the arch, straight at the Eiffel Tower', seed: 62, place: { marks: ['eiffel'], gates: [['arc', 1]], towers: 120, glass: 0, city: .25 }, pts: [[0,0,2],[0,140,2],[37,267,4],[65,630,6],[273,592,7],[465,601,7],[586,397,9],[877,469,13],[842,119,16],[881,-73,15],[657,-221,10],[666,-585,8],[429,-563,8],[280,-705,8],[107,-484,6],[162,-159,4],[0,-150,2]] },
  { id: 'newyork', biome: 'harbour', sky: 'harbour', name: 'New York', note: 'Brooklyn Bridge, Liberty and the skyline', seed: 63, bridge: 'brooklyn', place: { marks: ['empire', 'liberty'], towers: 230, glass: .45, city: .12 }, pts: [[0,0,2],[0,140,2],[229,242,4],[56,709,5],[312,775,6],[424,574,10],[598,555,15],[668,439,20],[877,346,20],[898,77,17],[765,-43,14],[892,-369,15],[778,-557,18],[587,-784,19],[510,-904,17],[280,-774,11],[237,-459,7],[111,-328,4],[131,-186,3],[0,-150,2]] },
  { id: 'london', biome: 'harbour', sky: 'port', name: 'London', note: 'Tower Bridge, then past Big Ben', seed: 64, bridge: 'tower', place: { marks: ['bigben'], towers: 110, glass: .2, city: .3 }, pts: [[0,0,2],[0,140,2],[219,164,5],[131,556,6],[315,642,7],[443,670,9],[516,348,14],[856,419,19],[891,217,17],[979,-111,12],[607,-171,10],[667,-497,11],[468,-504,10],[270,-597,7],[170,-422,4],[0,-150,2]] },
  { id: 'cairo', biome: 'dunes', sky: 'dunes', name: 'Cairo', note: 'Flat out beside the pyramids', seed: 65, place: { marks: ['pyramids'], gates: [['obelisks', 3]], towers: 8, glass: 0 }, pts: [[0,0,2],[0,140,2],[-55,437,3],[184,415,4],[310,529,7],[413,505,10],[541,812,11],[709,690,10],[690,342,10],[892,225,12],[645,1,15],[703,-149,18],[827,-460,16],[632,-516,12],[593,-862,8],[364,-853,6],[333,-511,6],[212,-357,5],[224,-218,4],[0,-150,2]] },
  { id: 'rome', biome: 'harbour', sky: 'port', name: 'Rome', note: 'Arches, columns and the Colosseum', seed: 66, place: { marks: ['colosseum'], gates: [['roman', 2]], towers: 12, glass: 0 }, pts: [[0,0,2],[0,140,2],[162,195,5],[129,462,8],[338,753,9],[523,691,9],[521,249,12],[733,263,18],[971,-17,20],[765,-296,16],[712,-623,11],[442,-538,9],[320,-571,9],[220,-354,8],[179,-160,4],[0,-150,2]] },
  { id: 'dubai', biome: 'dunes', sky: 'canyon', name: 'Dubai', note: 'Glass towers rising out of the sand', seed: 67, place: { marks: ['burj', 'sail'], towers: 150, glass: 1, city: .3 }, pts: [[0,0,2],[0,140,2],[195,181,3],[69,518,4],[261,788,5],[452,860,6],[502,346,9],[609,348,13],[883,207,13],[872,-62,11],[647,-146,8],[843,-547,8],[581,-757,9],[401,-419,9],[266,-504,7],[56,-542,4],[31,-301,3],[0,-150,2]] },
  { id: 'tokyo', biome: 'harbour', sky: 'port', name: 'Tokyo', note: 'Red gates, the pagoda and the tower', seed: 68, place: { marks: ['tokyoTower', 'pagoda'], gates: [['torii', 3]], towers: 190, glass: .55, city: .2 }, pts: [[0,0,2],[0,140,2],[116,158,4],[181,276,8],[263,480,11],[406,589,12],[618,639,11],[613,277,13],[872,274,19],[795,42,22],[650,-103,19],[603,-317,13],[607,-698,9],[342,-867,8],[344,-282,7],[51,-426,5],[0,-150,2]] },
  { id: 'sanfran', biome: 'harbour', sky: 'harbour', name: 'San Francisco', note: 'Across the Golden Gate and over the hills', seed: 69, bridge: 'golden', place: { towers: 90, glass: .35, city: .5 }, pts: [[0,0,2],[0,140,2],[137,203,4],[126,419,7],[128,756,14],[348,751,20],[460,462,22],[704,507,19],[697,308,17],[661,48,22],[869,-66,29],[822,-300,29],[763,-596,22],[560,-604,13],[382,-626,9],[292,-384,7],[7,-533,5],[0,-150,2]] },
  { id: 'rio', biome: 'harbour', sky: 'harbour', name: 'Rio de Janeiro', note: 'Coast road under Christ the Redeemer', seed: 70, place: { marks: ['christ'], towers: 90, glass: .3, city: .6 }, pts: [[0,0,2],[0,140,2],[191,154,4],[49,739,7],[245,733,13],[441,501,21],[714,729,25],[878,462,21],[845,152,18],[862,-43,21],[697,-243,27],[599,-396,27],[407,-287,19],[209,-631,10],[52,-633,6],[115,-225,5],[0,-150,2]] },
];
for (const t of TRACKS) t.look ||= { ...TRACKS.find(o => o.id === t.sky).look };
const SPREAD = 1.95; // how far the drawn shape of a road is stretched: a lap is 6 to 9 km

function sampleTrack(def) {
  if (def.t) return def.t;
  const curve = new THREE.CatmullRomCurve3(def.pts.map(p => new THREE.Vector3(p[0] * SPREAD, p[2] * 1.45, p[1] * SPREAD)), true, 'centripetal');
  curve.arcLengthDivisions = 4000;
  const len = curve.getLength(), n = Math.round(len / 2), P = curve.getSpacedPoints(n);
  const t = { n, len, step: len / n, x: [], y: [], z: [], tx: [], tz: [], k: [], line: [] };
  for (let i = 0; i < n; i++) { t.x.push(P[i].x); t.y.push(P[i].y); t.z.push(P[i].z); }
  const h = [];
  for (let i = 0; i < n; i++) {
    const a = mod(i - 1, n), b = (i + 1) % n, dx = t.x[b] - t.x[a], dz = t.z[b] - t.z[a], l = Math.hypot(dx, dz);
    t.tx.push(dx / l); t.tz.push(dz / l); h.push(Math.atan2(dx, dz));
  }
  for (let i = 0; i < n; i++) t.k.push(wrapAngle(h[(i + 3) % n] - h[mod(i - 3, n)]) / (6 * t.step)); // negative = right-hander
  for (let i = 0; i < n; i++) { let s = 0; for (let j = -12; j <= 12; j++) s += t.k[mod(i + j, n)]; t.line.push(clamp(-s / 25 * 320, -6.6, 6.6)); }
  layUnder(t); layBridge(t, def); layStunts(t, def.seed); layObstacles(t, def.seed, def.biome);
  return def.t = t;
}

// Nearest point on the centre line, searched outward from the last known index.
function locate(t, x, z, i) {
  const d = j => { j = mod(j, t.n); return (x - t.x[j]) ** 2 + (z - t.z[j]) ** 2; };
  let b = d(i);
  for (let s = 0; s < 30; s++) {
    const f = d(i + 1), r = d(i - 1);
    if (f < b && f <= r) { i++; b = f; } else if (r < b) { i--; b = r; } else break;
  }
  const j = mod(i, t.n), dx = x - t.x[j], dz = z - t.z[j];
  const along = clamp((dx * t.tx[j] + dz * t.tz[j]) / t.step, -1, 1);
  const o = mod(j + (along < 0 ? -1 : 1), t.n);
  return { i: j, along, off: -dx * t.tz[j] + dz * t.tx[j], y: lerp(t.y[j], t.y[o], Math.abs(along)) };
}
function trackPoint(t, i, off) {
  const f = Math.floor(i), a = mod(f, t.n), b = (a + 1) % t.n, u = i - f;
  return { x: lerp(t.x[a], t.x[b], u) - t.tz[a] * off, z: lerp(t.z[a], t.z[b], u) + t.tx[a] * off, y: lerp(t.y[a], t.y[b], u), yaw: Math.atan2(t.tx[a], t.tz[a]) };
}
function trackPath(t) { // SVG path and viewBox for a map
  let d = '', x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < t.n; i += 8) { const x = -t.x[i], z = -t.z[i]; d += (i ? 'L' : 'M') + x.toFixed(0) + ' ' + z.toFixed(0); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { d: d + 'Z', box: [x0 - 50, z0 - 50, x1 - x0 + 100, z1 - z0 + 100] };
}

const lam = (o) => new THREE.MeshLambertMaterial(o);

class Ribbon { // quads that follow the track, coloured per quad
  constructor(t) { this.t = t; this.p = []; this.c = []; this.u = []; this.col = new THREE.Color(); }
  strip(o1, o2, y1, y2, color, from = 0, to = this.t.n) {
    const t = this.t, v = (i, o, y) => { i = mod(i, t.n); return [t.x[i] - t.tz[i] * o, t.y[i] + y, t.z[i] + t.tx[i] * o]; };
    for (let i = from; i < to; i++) {
      const c = color(mod(i, t.n)); if (!c) continue;
      const a = v(i, o1, y1), b = v(i, o2, y2), d = v(i + 1, o1, y1), e = v(i + 1, o2, y2);
      this.p.push(...a, ...b, ...d, ...b, ...e, ...d); this.col.set(c);
      const m = t.step, ua = o1 + y1 * (o1 === o2), ub = o2 + y2 * (o1 === o2); this.u.push(ua, i * m, ub, i * m, ua, i * m + m, ub, i * m, ub, i * m + m, ua, i * m + m);
      for (let q = 0; q < 6; q++) this.c.push(this.col.r, this.col.g, this.col.b);
    }
  }
  mesh(opt = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, lam({ vertexColors: true, side: THREE.DoubleSide, ...opt }));
    m.receiveShadow = true; return m;
  }
}

function buildWorld(def) {
  if (ASSETS.scan) return buildScannedWorld(def);
  const t = sampleTrack(def), L = def.look, R = rng(def.seed * 97), g = new THREE.Group();
  g.userData.fog = new THREE.Fog(L.fog, 160, 780);
  let cx = 0, cz = 0; for (let i = 0; i < t.n; i++) { cx += t.x[i] / t.n; cz += t.z[i] / t.n; }
  const near = (x, z) => { let b = 1e9, k = 0; for (let i = 0; i < t.n; i += 3) { const d = (x - t.x[i]) ** 2 + (z - t.z[i]) ** 2; if (d < b) { b = d; k = i; } } return [Math.sqrt(b), k]; };
  const sea = def.biome === 'harbour';

  // sky dome
  { const s = new THREE.SphereGeometry(950, 24, 12), a = new THREE.Color(L.sky[0]), b = new THREE.Color(L.sky[1]), c = [], p = s.attributes.position, q = new THREE.Color();
    for (let i = 0; i < p.count; i++) { q.copy(b).lerp(a, clamp(p.getY(i) / 950 * 1.9, 0, 1)); c.push(q.r, q.g, q.b); }
    s.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const m = new THREE.Mesh(s, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); m.position.set(cx, 0, cz); g.add(m);
    const sun = new THREE.Mesh(new THREE.CircleGeometry(48, 32), new THREE.MeshBasicMaterial({ color: '#fffbe6', fog: false })); sun.position.set(cx + 430, 420, cz + 620); sun.lookAt(cx, 0, cz); g.add(sun); }

  // terrain
  const hill = (x, z) => {
    const w = Math.sin(x * .013 + def.seed) * Math.cos(z * .011) + .5 * Math.sin(x * .031 - z * .023);
    const edge = Math.hypot(x - cx, z - cz);
    let h = 6 + w * 7 + smooth(260, 560, edge) * (def.biome === 'alpine' ? 130 : def.biome === 'dunes' ? 26 : 70) * (1 + .5 * Math.sin(x * .02) * Math.cos(z * .017));
    if (sea) h = lerp(-14, h, smooth(-75, 30, x));
    return h;
  };
  const height = (x, z) => { const [d, i] = near(x, z); return [lerp(t.y[i] - 2.2, hill(x, z), smooth(21, 95, d)), d]; };
  { const S = 1300, N = 110, geo = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2), p = geo.attributes.position, hs = [];
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz, h = height(x, z)[0]; p.setXYZ(i, x, h, z); }
    const f = geo.toNonIndexed(), q = f.attributes.position, c = [], a = new THREE.Color(L.ground[0]), b = new THREE.Color(L.ground[1]), e = new THREE.Color(L.far), sand = new THREE.Color('#ecd9a4'), k = new THREE.Color();
    for (let i = 0; i < q.count; i += 3) {
      const h = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3;
      k.copy(a).lerp(b, R()).lerp(e, smooth(22, 75, h)); if (sea && h < -1.2) k.copy(sand);
      for (let j = 0; j < 3; j++) c.push(k.r, k.g, k.b);
    }
    f.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); f.computeVertexNormals();
    const m = new THREE.Mesh(f, lam({ vertexColors: true })); m.receiveShadow = true; g.add(m); }
  if (sea) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2200, 2200).rotateX(-Math.PI / 2), lam({ color: '#1fa5a8', emissive: '#0a4a55', emissiveIntensity: .5 })); w.position.set(cx, -4, cz); g.add(w); }

  // road
  const curvy = i => Math.abs(t.k[i]) > .009;
  const base = new Ribbon(t), band = (i, a, b, w) => Math.floor(i / w) % 2 ? a : b, road2 = '#' + new THREE.Color(L.road).offsetHSL(0, 0, -.018).getHexString();
  base.strip(-WALL - 9, -WALL, -3.5, 0, () => L.verge); base.strip(-WALL, -ROAD - .9, 0, 0, () => L.verge);
  base.strip(-ROAD - .9, -ROAD, .06, 0, i => curvy(i) ? band(i, ...L.kerb, 1) : L.verge);
  base.strip(-ROAD, ROAD, 0, 0, i => band(i, L.road, road2, 9));
  base.strip(ROAD, ROAD + .9, 0, .06, i => curvy(i) ? band(i, ...L.kerb, 1) : L.verge);
  base.strip(ROAD + .9, WALL, 0, 0, () => L.verge); base.strip(WALL, WALL + 9, 0, -3.5, () => L.verge);
  const wall = i => band(i, L.wall[0], L.wall[1], 4);
  for (const s of [-1, 1]) { base.strip(s * (WALL + .1), s * (WALL + .1), 0, 1, wall); base.strip(s * (WALL + .5), s * (WALL + .1), 1, 1, wall); base.strip(s * (WALL + .5), s * (WALL + .5), -1, 1, wall); }
  g.add(base.mesh());
  const paint = new Ribbon(t), white = () => '#f4f4ef';
  paint.strip(-ROAD + .2, -ROAD + .45, .02, .02, white); paint.strip(ROAD - .45, ROAD - .2, .02, .02, white);
  paint.strip(-.12, .12, .02, .02, i => i % 6 < 3 && i > 4 ? '#f4f4ef' : null);
  for (let r = 0; r < 2; r++) for (let c = 0; c < ROAD * 2; c++) { // chequered line, two half-rows inside one sample
    const A = trackPoint(t, r * .5, -ROAD + c), v = (i, o) => { const q = trackPoint(t, i, o); return [q.x, q.y + .03, q.z]; };
    const a = v(r * .5, c - ROAD), b = v(r * .5, c + 1 - ROAD), d = v(r * .5 + .5, c - ROAD), e = v(r * .5 + .5, c + 1 - ROAD), w = (r + c) % 2 ? .97 : .08;
    paint.p.push(...a, ...b, ...d, ...b, ...e, ...d); for (let q = 0; q < 18; q++) paint.c.push(w);
  }
  g.add(paint.mesh({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));

  // instanced props
  const D = new THREE.Object3D();
  const inst = (geo, mat, list, shadow = true) => { if (!list.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => { D.position.set(o.x, o.y, o.z); D.rotation.set(o.rx || 0, o.r || 0, 0); D.scale.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1); D.updateMatrix(); m.setMatrixAt(i, D.matrix); if (o.c) m.setColorAt(i, new THREE.Color(o.c)); });
    m.frustumCulled = false; m.castShadow = shadow; g.add(m); return m; };
  const spots = (count, dmin, dmax, ok = () => true) => { const out = []; for (let q = 0; q < count * 12 && out.length < count; q++) { const i = Math.floor(R() * t.n), o = (R() < .5 ? -1 : 1) * lerp(dmin, dmax, R() ** 1.6), p = trackPoint(t, i, o), [h, d] = height(p.x, p.z); if (d >= dmin && ok(h, p)) out.push({ x: p.x, y: h, z: p.z, r: R() * 6.3, s: .8 + R() * .7 }); } return out; };
  const flat = c => lam({ color: c });
  const up = (l, f) => l.map(o => ({ ...o, y: o.y + f * o.s }));
  const dry = h => !sea || h > 0;
  const T3 = ASSETS.trees, R3 = ASSETS.rocks;
  const plant = (name, n, d0, d1, h0, h1, tint, ok) => { const l = spots(n, d0, d1, ok).map(o => ({ ...o, y: o.y - .15, h: lerp(h0, h1, R()) })); if (l.length) g.add(treeField(name, l, tint)); };
  const rocks = (name, n, d0, d1, s0, s1, look, ok) => { const l = spots(n, d0, d1, ok).map(o => ({ ...o, s: lerp(s0, s1, R() ** 2.2) })); if (l.length) g.add(rockField(name, l, look)); };
  if (L.tree === 'cypress') {
    if (T3['island-a'] && T3['island-b']) { plant('island-a', 150, 27, 170, 6.5, 10, '#ffffff', dry); plant('island-b', 110, 27, 150, 4.5, 7, '#fffbe8', dry); plant('island-b', 120, 24, 110, 1.4, 2.6, '#f2ffd8', dry); }
    else { const a = spots(170, 25, 170, dry); inst(new THREE.CylinderGeometry(.25, .35, 2, 5), flat('#7a5636'), up(a, .8)); inst(new THREE.SphereGeometry(1.35, 7, 6).scale(1, 3.4, 1), flat('#3f6b3a'), up(a, 5.6));
    const b = spots(120, 24, 130, dry); inst(new THREE.IcosahedronGeometry(1.9, 0), flat('#7d9a4a'), up(b, 1.2)); }
    if (R3) { rocks('boulder', 45, 26, 120, .8, 3.4, { tint: '#fff4e2' }, dry); rocks('moss-a', 40, 25, 110, .7, 2.4, { tint: '#ffffff' }, dry); rocks('boulder', 50, 40, 110, 1.4, 4.5, { tint: '#f3e6d2' }, (h, p) => h < 0 && h > -7); }
    const cols = ['#f6d9a8', '#f3b28b', '#fff1da', '#e98f6d', '#f7e3b4'];
    const h = spots(60, 34, 120, (y, p) => y > 1 && p.x > 30).map(o => ({ x: o.x, y: o.y, z: o.z, r: Math.round(o.r) * .4, sx: 7 + R() * 5, sy: 6 + R() * 6, sz: 7 + R() * 4, c: cols[Math.floor(R() * 5)] }));
    inst(new THREE.BoxGeometry(1, 1, 1).translate(0, .4, 0), lam({ color: '#fff' }), h);
    inst(new THREE.ConeGeometry(.78, .34, 4, 1).rotateY(Math.PI / 4).translate(0, 1.07, 0), flat('#c9573a'), h.map(o => ({ ...o, c: null })));
    const win = []; h.forEach(o => { for (let f = 0; f < 2; f++) for (const u of [-.25, .25]) for (const s of [-1, 1]) { const lx = u * o.sx, lz = s * (o.sz / 2 + .03), c = Math.cos(o.r), n = Math.sin(o.r); win.push({ x: o.x + lx * c + lz * n, y: o.y + o.sy * (.25 + f * .35), z: o.z - lx * n + lz * c, r: o.r, s: 1 }); } });
    inst(new THREE.BoxGeometry(1.1, 1.5, .1), lam({ color: '#2f6f78' }), win, false);
    const boats = []; for (let i = 0; i < 16; i++) boats.push({ x: -85 - R() * 190, y: -3.6, z: -330 + i * 45, r: R() * 6, s: 1 + R() });
    inst(new THREE.BoxGeometry(2, 1.1, 6), flat('#ffffff'), boats, false);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2.2, 0, 1, -2.2, 0, 9, -1.2], 3)); sg.computeVertexNormals();
    inst(sg, new THREE.MeshBasicMaterial({ color: '#fff7ea', side: THREE.DoubleSide }), boats, false);
  } else if (L.tree === 'cactus') {
    if (T3['quiver-a'] && T3['quiver-b']) { plant('quiver-a', 105, 25, 160, 5, 8, '#fff0dc'); plant('quiver-b', 85, 24, 130, 1.8, 3.4, '#fff0dc'); }
    else { const a = spots(130, 24, 150); inst(new THREE.CylinderGeometry(.45, .5, 5, 7), flat('#4f8a5b'), up(a, 2.2));
    inst(new THREE.CylinderGeometry(.3, .3, 2, 6).translate(1.2, 0, 0), flat('#4f8a5b'), up(a, 3.4)); inst(new THREE.CylinderGeometry(.28, .28, 1.4, 6).rotateZ(Math.PI / 2).translate(.7, 0, 0), flat('#4f8a5b'), up(a, 2.5));
    }
    if (R3) { rocks('karoo-a', 55, 26, 150, .8, 4, { tint: '#ffc9a0' }); rocks('karoo-b', 50, 26, 150, .8, 4.2, { tint: '#ffc9a0' }); rocks('karoo-c', 50, 26, 150, .8, 4.4, { tint: '#ffcfa8' }); }
    else inst(new THREE.DodecahedronGeometry(1.6, 0), flat('#b65f38'), up(spots(130, 24, 170), .4));
    const m = []; for (let i = 0; i < 26; i++) { const an = i / 26 * 6.28 + R() * .15, d = 370 + R() * 190; m.push({ x: cx + Math.cos(an) * d, y: -4, z: cz + Math.sin(an) * d, r: R() * 6, sx: 26 + R() * 34, sy: 45 + R() * 75, sz: 26 + R() * 30 }); }
    const ok = m.filter(o => near(o.x, o.z)[0] > o.sx + 34);
    inst(new THREE.CylinderGeometry(.8, 1.05, .55, 9).translate(0, .27, 0), flat('#b4512f'), ok, false); inst(new THREE.CylinderGeometry(.74, .8, .2, 9).translate(0, .64, 0), flat('#e08a55'), ok, false); inst(new THREE.CylinderGeometry(.7, .74, .28, 9).translate(0, .87, 0), flat('#a8462b'), ok, false);
  } else {
    if (T3['fir-a'] && T3['fir-b']) { plant('fir-a', 240, 25, 190, 9, 16, '#eef4ff'); plant('fir-b', 240, 24, 190, 6, 12, '#eef4ff'); }
    else { const a = spots(420, 23, 190); inst(new THREE.CylinderGeometry(.3, .4, 2, 5), flat('#5d4636'), up(a, .7));
    [[2.5, 3.6, 3], [2, 3.2, 4.9], [1.35, 2.8, 6.6]].forEach(([r, h, y], i) => inst(new THREE.ConeGeometry(r, h, 7), flat(['#2f5d50', '#3b6f5e', '#f7fafd'][i]), up(a, y)));
    }
    if (R3) { const l = { tint: '#e6ecf5', snow: true }; rocks('boulder', 60, 26, 150, .9, 4.4, l); rocks('moss-a', 45, 25, 130, .8, 3, l); rocks('moss-b', 45, 25, 130, .8, 3, l); }
    else inst(new THREE.DodecahedronGeometry(1.7, 0), flat('#8d9aab'), up(spots(80, 23, 150), .3));
  }
  { const c = []; for (let i = 0; i < 26; i++) { const a = R() * 6.3, d = 300 + R() * 400, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, y = 170 + R() * 110; for (let k = 0; k < 4; k++) c.push({ x: x + k * 19 - 30, y: y + R() * 6, z: z + R() * 14, sx: 17 + R() * 10, sy: 6 + R() * 5, sz: 13 }); }
    inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .82, fog: false }), c, false); }

  // corner arrows on the outside of tight bends
  { const arrows = [], ar = new THREE.Shape([[-.9, -.6], [0, -.6], [.7, 0], [0, .6], [-.9, .6], [-.2, 0]].map(p => new THREE.Vector2(...p)));
    for (let i = 0; i < t.n; i += 6) if (Math.abs(t.k[i]) > .021) { const s = Math.sign(t.k[i]), p = trackPoint(t, i, s * (WALL + .9)); arrows.push({ x: p.x, y: p.y + 1.9, z: p.z, r: Math.atan2(t.x[i] - p.x, t.z[i] - p.z), s: 1, f: s }); }
    inst(new THREE.BoxGeometry(2.4, 1.7, .15), lam({ color: '#1c2b33' }), arrows);
    const geo = new THREE.ShapeGeometry(ar);
    inst(geo, new THREE.MeshBasicMaterial({ color: '#ffc93c', side: THREE.DoubleSide }), arrows.map(o => ({ ...o, x: o.x + Math.sin(o.r) * .12, z: o.z + Math.cos(o.r) * .12, sx: -o.f, sy: 1, sz: 1 })), false); }

  // gantry and grandstand at the line
  { const p = trackPoint(t, 0, 0), G = new THREE.Group(); G.position.set(p.x, p.y, p.z); G.rotation.y = p.yaw;
    const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam({ color: c })); m.position.set(x, y, z); m.castShadow = true; G.add(m); return m; };
    for (const s of [-1, 1]) box(.7, 8, .7, '#ffffff', s * 12, 4, 0);
    box(25, 2.2, .9, '#e8442e', 0, 8, 0);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 88; const c = cv.getContext('2d'); c.fillStyle = '#e8442e'; c.fillRect(0, 0, 1024, 88); c.fillStyle = '#fff'; c.font = '700 66px "Barlow Condensed",Arial Narrow,sans-serif'; c.textAlign = 'center'; c.fillText('DRIFT UP by OTIX GAMES', 512, 66);
    for (let i = 0; i < 24; i++) { c.fillStyle = (i + (i / 12 | 0)) % 2 ? '#fff' : '#1c2b33'; const k = i % 12; c.fillRect((k < 6 ? k * 22 : 1024 - (12 - k) * 22), (i / 12 | 0) * 44, 22, 44); }
    const b = new THREE.Mesh(new THREE.PlaneGeometry(25, 2.15), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); b.rotation.y = Math.PI; b.position.set(0, 8, -.47); G.add(b); const b2 = b.clone(); b2.rotation.y = 0; b2.position.z = .47; G.add(b2);
    for (let r = 0; r < 5; r++) box(1.6, 1.2 + r, 44, r % 2 ? '#dfe5e6' : '#f3f5f4', -17 - r * 1.6, (1.2 + r) / 2 - .5, -28);
    box(9.5, .3, 46, '#e8442e', -20.5, 9.2, -28).rotation.z = -.12; for (const z of [-48, -28, -8]) box(.3, 10, .3, '#ffffff', -24.5, 4.5, z);
    const fans = [], fc = ['#e8442e', '#ffc93c', '#1fa5a8', '#ffffff', '#25406b', '#f08c5a'], v = new THREE.Vector3(); G.updateMatrixWorld();
    for (let r = 0; r < 5; r++) for (let i = 0; i < 38; i++) if (R() < .82) { v.set(-17 - r * 1.6, 1.25 + r, -49 + i * 1.12).applyMatrix4(G.matrixWorld); fans.push({ x: v.x, y: v.y, z: v.z, r: p.yaw, s: 1, c: fc[Math.floor(R() * 6)] }); }
    inst(new THREE.BoxGeometry(.55, 1.2, .55), lam({ color: '#fff' }), fans, false); g.add(G); }
  inst(new THREE.BoxGeometry(2.4, 1.3, 1.4).translate(0, .65, 0), lam({ color: '#d9a83a' }), t.solids.map(o => { const p = trackPoint(t, o.i, o.off); return { x: p.x, y: p.y, z: p.z, r: p.yaw, s: 1 }; }));
  g.add(rampMeshes(t)); return g;
}
function disposeWorld(g) { (g.userData.extra || []).forEach(t => t.dispose()); g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map && !o.userData.keepMap) o.material.map.dispose(); o.customDepthMaterial?.dispose(); o.material.dispose(); } }); }
