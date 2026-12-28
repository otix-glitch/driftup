// Scanned and realistic assets. Anything that fails to load is simply left out,
// and the game falls back to its built-in simple models. See CREDITS.md.
'use strict';
const ASSETS = { car: null, rocks: null, trees: {}, leaves: {}, scan: null };
// how much light each kind of leaf lets through, and the colour it turns
const LEAF_LIGHT = { 'island-a': [1, '#cfe85a'], 'island-b': [1, '#d8ea5c'], 'fir-a': [.62, '#b7e05a'], 'fir-b': [.62, '#b7e05a'], 'quiver-a': [.75, '#f0e25a'], 'quiver-b': [.55, '#f0e25a'] };
const SUNLIGHT = { value: new THREE.Color(1, 1, 1) };
// width of one view / its height, as baked: eight views, 45 degrees apart, in a 4 x 2 sheet
const TREE_SHEETS = { 'island-a': 1.051, 'island-b': 1.48, 'quiver-a': .475, 'quiver-b': .617, 'fir-a': .653, 'fir-b': .597, ship: .966 };
const SCAN_TEX = ['t-road', 't-crack', 't-crack-h', 't-grass-h', 't-desert-h', 't-snow-h', 't-rock-a-h', 't-rock-b-h', 't-rock-c-h', 't-concrete-h', 't-planks-h', 'f-apart-h', 'f-brick-h', 't-grass', 't-sand', 't-desert', 't-snow', 't-rock-a', 't-rock-b', 't-rock-c', 't-concrete', 't-planks', 't-plate', 't-steel', 't-roof', 't-ripple', 'f-apart', 'f-brick', 'sky-harbour', 'sky-dunes', 'sky-alpine', 'sky-port', 'sky-canyon', 'sky-glacier', 'p-barrier', 'p-cliff', 'p-bottle', 'p-tyre', 'p-fort-wall', 'p-fort-trim', 'o-drum', 'o-keg', 'o-crate', 'c-one', 'c-two'];
const ROCK_SKINS = ['boulder', 'karoo-a', 'karoo-b', 'karoo-c', 'moss'];

async function loadAssets(progress) {
  const gl = new THREE.GLTFLoader(), tl = new THREE.TextureLoader(), jobs = []; let done = 0;
  const job = p => jobs.push(p.catch(e => console.warn('Asset skipped:', e?.message || e)).then(() => progress(++done / jobs.length)));
  // models travel as base64 inside JSON, because the host only hands .glb files to some visitors
  const glb = async f => {
    const r = await fetch('assets/' + f); if (!r.ok) throw new Error(f + ' ' + r.status);
    const bin = Uint8Array.from(atob((await r.json()).glb), c => c.charCodeAt(0)), g = await new Promise((ok, no) => gl.parse(bin.buffer, '', ok, no)), o = {};
    g.scene.traverse(m => { if (m.isMesh) o[m.name] = m.geometry; }); return o;
  };
  const tex = f => new Promise((ok, no) => tl.load('assets/' + f, t => { t.anisotropy = DEVICE.few ? 1 : 4; if (DEVICE.half && t.image.width >= 512) { const c = document.createElement('canvas'); c.width = t.image.width >> 1; c.height = t.image.height >> 1; c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height); t.image = c; } ok(t); }, undefined, () => no(new Error(f))));
  job(new Promise((ok, no) => { const i = new Image(); i.onload = () => { ASSETS.cards = i; ok(); }; i.onerror = () => no(new Error('cards')); i.src = 'assets/cards.webp'; })); // small pictures of every car
  job(Promise.all([glb('wheel.json'), tex('p-rimblur.webp')]).then(([wheel, blur]) => { ASSETS.car = { wheel, blur }; }));
  job((async () => {
    const [geo, ...t] = await Promise.all([glb('rocks.json'), ...ROCK_SKINS.flatMap(n => [tex(n + '.jpg'), tex(n + '-n.jpg')])]);
    ASSETS.rocks = { geo, skin: Object.fromEntries(ROCK_SKINS.map((n, i) => { t[i * 2].wrapS = t[i * 2].wrapT = t[i * 2 + 1].wrapS = t[i * 2 + 1].wrapT = THREE.RepeatWrapping; t[i * 2].flipY = t[i * 2 + 1].flipY = false; return [n, [t[i * 2], t[i * 2 + 1]]]; })) };
  })());
  const hills = async id => { const r = await fetch(`assets/hills-${id}.json`); if (!r.ok) throw new Error('hills ' + r.status); const j = await r.json(); return { ...j, h: new Int16Array(Uint8Array.from(atob(j.h), c => c.charCodeAt(0)).buffer) }; };
  const scan = { tex: {}, hills: {}, props: null }; let whole = true; const part = p => job(p.catch(e => { whole = false; throw e; })); // the scanned world needs all of its parts
  for (const n of SCAN_TEX) part(tex(n + '.jpg').then(t => { if (!/^sky/.test(n)) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (/^[po]-/.test(n)) t.flipY = false; t.anisotropy = /^t-(road|planks)/.test(n) ? 8 : 2; scan.tex[n] = t; }));
  for (const id of ['harbour', 'dunes', 'alpine']) part(hills(id).then(h => { scan.hills[id] = h; }));
  part(glb('obstacles.json').then(p => { scan.obstacles = p; }));
  part(glb('props.json').then(p => { scan.props = p; }));
  for (const n in LEAF_LIGHT) job(tex('leaf-' + n + '.jpg').then(t => { ASSETS.leaves[n] = t; }));
  for (const n in TREE_SHEETS) job(tex('tree-' + n + '.webp').then(t => { ASSETS.trees[n] = t; }));
  job(fetch('assets/drivers.json').then(r => { if (!r.ok) throw new Error('drivers ' + r.status); return r.json(); }).then(j => { const u = (s, T) => new T(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer); ASSETS.drivers = {}; for (const k in j) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(u(j[k].p, Int16Array), v => v / 12000), 3)); g.setAttribute('rest', new THREE.Float32BufferAttribute(Float32Array.from(u(j[k].q, Int16Array), v => v / 12000), 3)); g.setIndex(new THREE.BufferAttribute(u(j[k].i, Uint16Array), 1)); g.computeVertexNormals(); ASSETS.drivers[k] = { geo: g, head: j[k].head }; } }));
  await Promise.all(jobs);
  if (whole) { ASSETS.scan = scan; if (ASSETS.rocks) for (const n of ['cliff']) { ASSETS.rocks.geo[n] = scan.props[n]; ASSETS.rocks.skin[n] = [scan.tex['p-' + n], null]; } }
}

// One buffer on the graphics card, many bounding spheres: lets each group be skipped when out of view
function sharedGeometry(geo) { const g = new THREE.BufferGeometry(); g.index = geo.index; Object.assign(g.attributes, geo.attributes); return g; }
function cullable(m, list, pad) { const b = new THREE.Box3(), v = new THREE.Vector3(); list.forEach(o => b.expandByPoint(v.set(o.x, o.y, o.z))); m.geometry.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); m.geometry.boundingSphere.radius += pad; m.frustumCulled = true; }
function byRegion(list, size = 330) { const c = {}; for (const o of list) (c[Math.floor(o.x / size) + ',' + Math.floor(o.z / size)] ||= []).push(o); return Object.values(c); }
// Trees are drawn from photographs of the full scan taken from eight sides: each one is a
// single quad that turns to the camera and blends the two nearest views.
// Leaves are translucent: with the sun behind a tree, light soaks through them. A second sheet, baked
// from the scan, says where the leaves are (red) and how many the light must cross (green, 6 a leaf).
function treeShader(mat, depth, leaf) {
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aYaw, aLit; varying float vLit; varying vec3 vTo; varying vec2 vA; varying vec2 vB; varying float vMix;\nvec2 sheet(float i, vec2 p) { i = mod(i, 8.); float r = floor(i / 4.); return vec2((i - r * 4. + p.x) * .25, (1. - r + p.y) * .5); }\nvoid main() {')
      .replace('#include <project_vertex>', `
        vec3 base = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
        vec3 eye = -(transpose(mat3(viewMatrix)) * viewMatrix[3].xyz);
        vec2 d = ${depth ? 'normalize(vec2(viewMatrix[0][2], viewMatrix[2][2]))' : 'normalize(eye.xz - base.xz)'}; // in a shadow map, face along the light
        float turn = (atan(d.x, d.y) - aYaw) / .7853982, i0 = floor(turn);
        vec2 q = clamp(uv, .004, .996); vA = sheet(i0, q); vB = sheet(i0 + 1., q); vMix = smoothstep(.3, .7, turn - i0);
        vec3 wp = base + vec3(d.y, 0., -d.x) * position.x * length(instanceMatrix[0].xyz) + vec3(0., position.y * length(instanceMatrix[1].xyz), 0.);
        vLit = aLit; vTo = wp - eye; vec4 mvPosition = viewMatrix * vec4(wp, 1.); gl_Position = projectionMatrix * mvPosition;`);
    if (leaf) Object.assign(s.uniforms, { tLeaf: { value: leaf.map }, leafTint: { value: new THREE.Color(leaf.tint) }, leafGain: { value: leaf.gain }, sunDir: POM.sun, sunlight: SUNLIGHT });
    s.fragmentShader = s.fragmentShader.replace('void main() {', (leaf ? 'uniform sampler2D tLeaf; uniform vec3 leafTint, sunDir, sunlight; uniform float leafGain; varying float vLit; varying vec3 vTo;\n' : '') + 'varying vec2 vA; varying vec2 vB; varying float vMix;\nvoid main() {')
      .replace('#include <map_fragment>', `
        vec4 t = mix(texture2D(map, vA), texture2D(map, vB), vMix);
        vec2 px = max(abs(dFdx(vA)), abs(dFdy(vA))) * 2048.; t.a *= 1. + max(0., log2(max(px.x, px.y))) * .3; // keep thin leaves at a distance
        ${leaf ? `
        vec2 lf = mix(texture2D(tLeaf, vA).rg, texture2D(tLeaf, vB).rg, vMix); float solid = clamp(t.a, .12, 1.), cover = smoothstep(.2, .7, lf.r / solid), deep = lf.g / solid * 42.5; // per leaf, not per blurred pixel: holds up at a distance
        vec3 to = normalize(vTo); float toward = dot(normalize(to.xz), normalize(sunDir.xz)), direct = max(dot(to, sunDir), 0.); // 1: looking straight at the sun through the tree
        float through = cover * exp(-deep * .3) * vLit, back = smoothstep(-.15, .95, toward);
        t.rgb *= mix(1., .74, back * vLit) * mix(.8, 1., vLit);                                    // the side we see is in its own shade...
        vec3 leafy = mix(t.rgb, vec3(dot(t.rgb, vec3(.33))), .12) * leafTint * 2.15;
        t.rgb += leafy * sunlight * through * leafGain * (back * 1.25 + pow(direct, 10.) * 1.3 + .06);   // ...but the leaves light up` : ''}
        diffuseColor *= t;`)
      .replace('#include <alphatest_fragment>', depth ? 'if (diffuseColor.a < .4) discard;' : 'diffuseColor.a = clamp((diffuseColor.a - .42) / max(fwidth(diffuseColor.a), .001) + .5, 0., 1.); if (diffuseColor.a < .5) discard; diffuseColor.a = 1.;');
  };
  return mat;
}
function treeField(name, list, tint, lit) { // list of { x, y, z, r, h }; lit(o): does the sun reach it, 0 to 1
  const map = ASSETS.trees[name], g = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), D = new THREE.Object3D();
  g.setAttribute('aYaw', new THREE.InstancedBufferAttribute(new Float32Array(list.map(o => o.r)), 1));
  g.setAttribute('aLit', new THREE.InstancedBufferAttribute(new Float32Array(list.map(o => lit ? lit(o) : 1)), 1));
  const L = LEAF_LIGHT[name], leaf = L && ASSETS.leaves[name] ? { map: ASSETS.leaves[name], gain: L[0], tint: L[1] } : null, mat = treeShader(new THREE.MeshBasicMaterial({ map, color: tint, side: THREE.DoubleSide, alphaToCoverage: false }), false, leaf);
  mat.customProgramCacheKey = () => 'tree' + !!leaf; const m = new THREE.InstancedMesh(g, mat, list.length);
  m.customDepthMaterial = treeShader(new THREE.MeshDepthMaterial({ map, depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), true);
  list.forEach((o, i) => { D.position.set(o.x, o.y, o.z); D.scale.set(o.h * TREE_SHEETS[name], o.h, 1); D.updateMatrix(); m.setMatrixAt(i, D.matrix); });
  m.castShadow = true; cullable(m, list, 12); m.userData.keepMap = true; return m;
}
function rockField(name, list, look) { // list of { x, y, z, r, s }
  const [map, normalMap] = ASSETS.rocks.skin[name.replace(/^moss.*/, 'moss')], D = new THREE.Object3D();
  const mat = new THREE.MeshStandardMaterial({ map, normalMap, roughness: .95, metalness: 0, envMapIntensity: .35, color: look.tint });
  if (look.snow) mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .95, .98), smoothstep(.45, .7, (vec4(normal, 0.) * viewMatrix).y));'); };
  plainLit(mat, .15);
  const m = new THREE.InstancedMesh(sharedGeometry(ASSETS.rocks.geo[name]), mat, list.length);
  list.forEach((o, i) => { D.position.set(o.x, o.y - .32 * o.s, o.z); D.rotation.y = o.r; D.scale.setScalar(o.s); D.updateMatrix(); m.setMatrixAt(i, D.matrix); });
  m.castShadow = m.receiveShadow = true; cullable(m, list, Math.max(...list.map(o => o.s)) * 1.8); m.userData.keepMap = true; return m;
}

// A tiny sky-and-ground scene, blurred into reflections for paint and glass
function reflections(renderer, look) {
  const s = new THREE.Scene(), geo = new THREE.SphereGeometry(50, 32, 24), p = geo.attributes.position, c = [], k = new THREE.Color(), grey = new THREE.Color('#cfd3d6'), hi = new THREE.Color(look.sky[0]).lerp(grey, .6), lo = new THREE.Color(look.sky[1]).lerp(grey, .5) /* muted, so the sky doesn't recolour the paint */, gr = new THREE.Color(look.road).lerp(new THREE.Color(look.ground[0]), .4).multiplyScalar(.6);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; if (y > 0) k.copy(lo).lerp(hi, Math.min(1, y * 1.6)); else k.copy(gr); c.push(k.r, k.g, k.b); }
  const id = Object.keys(ASSETS.scan?.hills || {}).find(k => TRACKS.find(t => t.id === k).look === look); if (id) s.add(skyDome(id, 45));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(6, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.6, 7.6) })); sun.position.set(22, 34, 26); s.add(sun);
  for (let i = 0; i < (id ? 0 : 7); i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(4, 10, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 2, 2) })); m.scale.set(2.6, .6, 1.3); m.position.set(Math.cos(i * 2.3) * 32, 14 + i * 2.5, Math.sin(i * 2.3) * 32); m.lookAt(0, 0, 0); s.add(m); }
  const g = new THREE.PMREMGenerator(renderer), rt = g.fromScene(s, .012); g.dispose(); s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); return rt;
}
