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
  for (const o of L) { let d = 1e9; for (const v of views) d = Math.min(d, v.cam.position.distanceTo(o.s.center)); d -= o.s.radius; o.mesh.geometry = d < o.near * k ? o.a : o.b; o.mesh.visible = d < o.far * f; }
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
