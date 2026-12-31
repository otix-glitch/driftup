// Spending triangles only where they are seen. Anything solid has a rough twin, made by snapping its
// corners to a coarse grid; far groups are drawn with that, and farther still not at all.
'use strict';
const ROUGH = new Map();
function rough(geo, parts = 5) { // same corners, far fewer triangles: only a new index is made
  const id = geo.attributes.position.uuid || geo.uuid, key = (geo.index ? geo.index.uuid || geo.uuid : id) + parts; if (ROUGH.has(key)) return ROUGH.get(key);
  const n = geo.attributes.position.count, P = i => [0, 1, 2].map(k => HEAD.get(geo, 'position', i, k)), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) P(i).forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); });
  const cell = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / parts || 1, seen = new Map(), rep = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = P(i).map((v, q) => Math.round((v - (lo[q] + hi[q]) / 2) / cell)).join(); if (!seen.has(k)) seen.set(k, i); rep[i] = seen.get(k); }
  const idx = geo.index ? geo.index.array : null, m = idx ? idx.length : n, out = [], had = new Set(); for (let q = 0; q < m; q += 3) { const [a, b, c] = [0, 1, 2].map(k => rep[idx ? idx[q + k] : q + k]); if (a === b || b === c || a === c) continue; const t = [a, b, c].sort((x, y) => x - y).join(); if (had.has(t)) continue; had.add(t); out.push(a, b, c); }
  const g = new THREE.BufferGeometry(); Object.assign(g.attributes, geo.attributes); g.setIndex(out); ROUGH.set(key, g); return g;
}
// Watch a group of copies: full shape up close, rough in the distance, gone past `far` metres
function watched(list, mesh, full, { near = 60, far = 1e9, parts = 5 } = {}) {
  const s = mesh.geometry.boundingSphere, r = rough(full, parts), a = sharedGeometry(full), b = sharedGeometry(r); a.boundingSphere = b.boundingSphere = s; list.push({ mesh, a, b, s, near, far });
}
let lodTurn = 0; function levels(world, views, tier) {
  const L = world.userData.lod; if (!L || lodTurn++ % 6) return; const k = [1.6, 1.2, .6, .35][tier], f = [1.6, 1.3, 1, .75][tier];
  for (const o of L) { let d = 1e9; for (const v of views) d = Math.min(d, v.cam.position.distanceTo(o.s.center)); d -= o.s.radius; if (o.mats) o.mesh.material = o.mats[d < o.near * k ? 0 : 1]; else o.mesh.geometry = d < o.near * k ? o.a : o.b; o.mesh.visible = d < o.far * f; }
}
// Join small fixed pieces that look the same into one, then freeze everything that never moves
function settle(g) {
  g.updateMatrixWorld(true); const groups = {}, plain = THREE.Material.prototype.onBeforeCompile; g.traverse(o => { const m = o.material; if (!o.isMesh || o.isInstancedMesh || o.layers.mask !== 1 || !m || Array.isArray(m) || !m.isMeshLambertMaterial || m.vertexColors || m.transparent || !o.geometry.attributes.uv || o.geometry.attributes.position.count > 1500) return;
    const own = m.onBeforeCompile === plain ? '' : m.customProgramCacheKey(); if (own.startsWith('ground')) return; const k = [m.map?.uuid, m.color.getHex(), m.emissive.getHex(), m.emissiveIntensity, m.emissiveMap?.uuid, m.alphaTest, m.side, own, o.castShadow, o.receiveShadow, o.renderOrder, o.userData.keepMap].join(); (groups[k] ||= []).push(o); });
  for (const L of Object.values(groups)) { if (L.length < 2) continue; const P = [], N = [], T = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(); for (const o of L) { const e = o.geometry, idx = e.index?.array, c = idx ? idx.length : e.attributes.position.count; nm.getNormalMatrix(o.matrixWorld); for (let q = 0; q < c; q++) { const i = idx ? idx[q] : q; v.fromBufferAttribute(e.attributes.position, i).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); v.fromBufferAttribute(e.attributes.normal, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); T.push(e.attributes.uv.getX(i), e.attributes.uv.getY(i)); } }
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); e.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); const f = L[0], m = new THREE.Mesh(e, f.material); m.castShadow = f.castShadow; m.receiveShadow = f.receiveShadow; m.renderOrder = f.renderOrder; m.userData.keepMap = f.userData.keepMap; L.forEach((o, i) => { o.parent.remove(o); o.geometry.dispose(); if (i) o.material.dispose(); }); g.add(m); }
  g.updateMatrixWorld(true); g.traverse(o => { if (o !== g.userData.sky) o.matrixAutoUpdate = false; }); return g;
}
// On the light levels, matte things (road, rock, rubber, trim) are lit by sky plus sun and nothing else
function plainLit(m, sky = .2) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? () => before.toString() : m.customProgramCacheKey;
  m.onBeforeCompile = s => { before.call(m, s); for (const n of ['lights_physical_fragment', 'lights_fragment_begin', 'lights_fragment_maps', 'lights_fragment_end']) s.fragmentShader = s.fragmentShader.replace(`#include <${n}>`, `#ifndef FAST\n#include <${n}>\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;', `
      #if defined( FAST ) && NUM_DIR_LIGHTS > 0 && NUM_HEMI_LIGHTS > 0
        float litBy = 1.;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 2
          litBy = receiveShadow ? csmShadow() : 1.;
        #endif
        vec3 upV = hemisphereLights[0].direction; vec3 outgoingLight = diffuseColor.rgb * (mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, .5 + .5 * dot(normal, upV)) + directionalLights[0].color * max(dot(normal, directionalLights[0].direction), 0.) * litBy + vec3(${sky.toFixed(2)})) + totalEmissiveRadiance;
      #else
        vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
      #endif`); };
  m.customProgramCacheKey = () => key.call(m) + 'plain' + sky; return m;
}
// ---- making the finished world light to draw
// Vertex indexing: a corner shared by several triangles is stored once, and the triangles point at it.
function weld(geo, keepIndexed) {
  if (geo.index && !keepIndexed) return geo; const n = geo.attributes.position.count, step = { position: 1e4, normal: 1e3, uv: 1e4, color: 400 }, A = Object.entries(geo.attributes).map(([k, a]) => { const d = a.isInterleavedBufferAttribute, r = d ? a.data.array : a.array, top = a.normalized ? (r instanceof Int8Array ? 127 : r instanceof Uint8Array ? 255 : r instanceof Int16Array ? 32767 : 65535) : 1; return { k, w: a.itemSize, r, top, st: d ? a.data.stride : a.itemSize, o: d ? a.offset : 0, s: step[k] || 1e4 }; });
  const val = (q, i, j) => q.r[i * q.st + q.o + j] / q.top, seen = new Map(), map = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) { let key = ''; for (const q of A) for (let j = 0; j < q.w; j++) key += Math.round(val(q, i, j) * q.s) + ','; let at = seen.get(key); if (at === undefined) { at = m++; seen.set(key, at); } map[i] = at; }
  if (m > n * .9) return geo; // not worth it
  const o = new THREE.BufferGeometry(), first = new Int32Array(m).fill(-1); for (let i = 0; i < n; i++) if (first[map[i]] < 0) first[map[i]] = i;
  for (const q of A) { const F = new Float32Array(m * q.w); for (let v = 0; v < m; v++) for (let j = 0; j < q.w; j++) F[v * q.w + j] = val(q, first[v], j); o.setAttribute(q.k, new THREE.BufferAttribute(F, q.w)); }
  const src = geo.index ? geo.index.array : null, c = src ? src.length : n, I = m > 65535 ? new Uint32Array(c) : new Uint16Array(c); for (let q = 0; q < c; q++) I[q] = map[src ? src[q] : q]; o.setIndex(new THREE.BufferAttribute(I, 1)); o.groups = geo.groups; return o;
}
// Mesh quantization on the graphics card: directions and colours need far fewer digits than positions
function slim(geo) {
  const a = geo.attributes.normal; if (a && a.array instanceof Float32Array && !a.isInterleavedBufferAttribute) { const q = new Int8Array(a.array.length); for (let i = 0; i < q.length; i++) q[i] = Math.round(Math.max(-1, Math.min(1, a.array[i])) * 127); geo.setAttribute('normal', new THREE.BufferAttribute(q, 3, true)); }
  const c = geo.attributes.color; if (c && c.array instanceof Float32Array && !c.isInterleavedBufferAttribute && c.array.every(v => v >= 0 && v <= 1)) { const q = new Uint8Array(c.array.length); for (let i = 0; i < q.length; i++) q[i] = Math.round(c.array[i] * 255); geo.setAttribute('color', new THREE.BufferAttribute(q, c.itemSize, true)); }
  return geo;
}
// Frustum culling only works on pieces: a road that runs round the whole track is always partly in view, so
// long loose meshes are cut into squares, each of which can be skipped when the camera (or a shadow) can't see it
function cut(mesh, cell = 170) {
  const g = mesh.geometry, P = g.attributes.position, n = P.count; if (g.index || n < 6000) return [mesh]; g.computeBoundingSphere(); if (g.boundingSphere.radius < cell * 1.2) return [mesh];
  const bins = new Map(); for (let t = 0; t < n; t += 3) { const x = (P.getX(t) + P.getX(t + 1) + P.getX(t + 2)) / 3, z = (P.getZ(t) + P.getZ(t + 1) + P.getZ(t + 2)) / 3, k = Math.floor(x / cell) + ',' + Math.floor(z / cell); let b = bins.get(k); if (!b) bins.set(k, b = []); b.push(t); }
  if (bins.size < 2) return [mesh]; const out = [];
  for (const L of bins.values()) { const e = new THREE.BufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k], w = a.itemSize, F = new a.array.constructor(L.length * 3 * w); L.forEach((t, i) => { for (let v = 0; v < 3; v++) for (let j = 0; j < w; j++) F[(i * 3 + v) * w + j] = a.array[(t + v) * w + j]; }); e.setAttribute(k, new THREE.BufferAttribute(F, w, a.normalized)); }
    const m = mesh.clone(); m.geometry = e; out.push(m); }
  return out;
}
function lighten(g) { // after settle: cut, index, quantize, and say which pieces never move
  const L = []; g.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o !== g.userData.sky && o.geometry?.attributes?.position && o.parent) L.push(o); }); let before = 0, after = 0;
  for (const o of L) { before += o.geometry.attributes.position.count; const parts = [o], parent = o.parent; // cut(o) splits long pieces for culling; measured, it cost more draw calls than it saved here if (parts.length > 1) { parent.remove(o); o.geometry.dispose(); parts.forEach(p => parent.add(p)); }
    for (const p of parts) { const w = weld(p.geometry); if (w !== p.geometry) { p.geometry.dispose(); p.geometry = w; w.computeBoundingSphere(); } slim(p.geometry); after += p.geometry.attributes.position.count; } }
  g.traverse(o => { if (o.isMesh && o.layers.mask & 1 && o !== g.userData.sky) o.layers.enable(2); }); // layer 2: the still world, all the far shadow map ever draws
  g.updateMatrixWorld(true); g.traverse(o => { if (o !== g.userData.sky) o.matrixAutoUpdate = false; }); g.userData.corners = [before, after]; return g;
}
