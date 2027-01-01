// Real car models (Sketchfab, see CREDITS.md), slimmed and fitted to the game's wheels by tools/conv.mjs. They load in
// the background once the game is up; a race waits for them. Until then a car keeps its drawn shape.
'use strict';
/* per-car corrections: which of the artist's materials is the body paint */
const M3DFLIP = new Set(['raptor']);
const PAINTFIX = {"fiat500": {"CAR_Livrea": "paint", "CAR_Sottoscocca": "other"}, "corolla": {"colored": "paint"}, "polo": {"M_2023_Volkswagen_Polo_GTI_12125659012": "paint"}, "duster": {"UV_body": "paint", "UV_int": "other"}, "jimny": {"Carro_Pintura": "paint", "Carro_Metal_Preto": "other"}, "stinger": {"mat_0006_body": "paint", "mat_0004_inter": "other"}, "s60": {"body": "paint", "leather": "other"}, "defender": {"2021_Land_Rover_Defender_110_Land_Rover_Defender_110_2020body_1": "paint"}, "elise": {"skin_0.001": "paint", "misc": "other"}, "rs3": {"MAT_RS3_2018_Base.004": "paint", "MAT_Details_MAT.003": "other"}, "gt500": {"2020_ford_shelby_gt500_ext_performance_blue.etc": "paint", "car_chassis.etc": "other"}, "chiron": {"Meshpart228Mtl": "paint"}, "huracan": {"forged": "other"}, "db12": {"Material_35": "paint", "Material_37": "other"}, "venom": {"venomf5r_Coloured": "paint", "venomf5r_CaliperAZonePaint": "other"}, "fiesta": {"carpet_001": "other"}, "ghibli": {"chrome": "paint"}, "brz": {"Vehicle": "other"}, "swift": {"New_Material": "paint"}};
// Rebuilds a body's shading: corners on one smooth panel share a direction, but where two faces meet at more
// than `deg` degrees (a body line, a lamp edge, a vent) each side keeps its own, so the edge stays crisp.
function crease(geo, deg) {
  const P = geo.attributes.position, ON = geo.attributes.normal, n = P.count, I = geo.index ? geo.index.array : Array.from({ length: n }, (_, i) => i), T = I.length / 3, cos = Math.cos(deg * Math.PI / 180);
  const fn = new Float32Array(T * 3), fu = new Float32Array(T * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const pid = new Uint32Array(n), seen = new Map(); for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 1e4) + ',' + Math.round(P.getY(i) * 1e4) + ',' + Math.round(P.getZ(i) * 1e4); if (!seen.has(k)) seen.set(k, seen.size); pid[i] = seen.get(k); }
  const at = Array.from({ length: seen.size }, () => []);
  for (let t = 0; t < T; t++) { a.fromBufferAttribute(P, I[t * 3]); b.fromBufferAttribute(P, I[t * 3 + 1]); c.fromBufferAttribute(P, I[t * 3 + 2]); const f = c.sub(b).cross(a.sub(b)); if (ON) { let d = 0; for (let k = 0; k < 3; k++) { const v = I[t * 3 + k]; d += ON.getX(v) * f.x + ON.getY(v) * f.y + ON.getZ(v) * f.z; } if (d < 0) f.negate(); } /* mirrored halves wind the other way: follow the model's own normals */ fn[t * 3] = f.x; fn[t * 3 + 1] = f.y; fn[t * 3 + 2] = f.z; f.normalize(); fu[t * 3] = f.x; fu[t * 3 + 1] = f.y; fu[t * 3 + 2] = f.z; for (let k = 0; k < 3; k++) at[pid[I[t * 3 + k]]].push(t); }
  const names = Object.keys(geo.attributes).filter(k => k !== 'normal'), out = {}, idx = [], made = new Map(), nrm = []; names.forEach(k => out[k] = []);
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) {
    const v = I[t * 3 + k]; let x = 0, y = 0, z = 0; for (const u of at[pid[v]]) if (fu[u * 3] * fu[t * 3] + fu[u * 3 + 1] * fu[t * 3 + 1] + fu[u * 3 + 2] * fu[t * 3 + 2] >= cos) { x += fn[u * 3]; y += fn[u * 3 + 1]; z += fn[u * 3 + 2]; }
    const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const key = v + ':' + Math.round(x * 20) + ',' + Math.round(y * 20) + ',' + Math.round(z * 20);
    let w = made.get(key); if (w === undefined) { w = made.size; made.set(key, w); nrm.push(x, y, z); for (const nm of names) { const A = geo.attributes[nm]; for (let q = 0; q < A.itemSize; q++) out[nm].push(A.getComponent ? A.getComponent(v, q) : A.array[v * A.itemSize + q]); } }
    idx.push(w);
  }
  for (const nm of names) { const A = geo.attributes[nm]; geo.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(out[nm]), A.itemSize)); }
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); geo.setIndex(idx); geo.computeBoundingBox(); geo.computeBoundingSphere(); return geo;
}
const M3D = { list: {}, got: {}, ready: false }, M3DGL = new THREE.GLTFLoader();
const v = new THREE.Vector3(), N = new THREE.Matrix3();
  const plainGeo = (m) => { const g = m.geometry, M = m.matrixWorld, o = new THREE.BufferGeometry(); N.getNormalMatrix(M); if (g.index) o.setIndex(new THREE.BufferAttribute(Uint32Array.from(g.index.array), 1));
    for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k]; if (!a) continue; const n = a.count, w = a.itemSize, F = new Float32Array(n * w); for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) F[i * w + j] = HEAD.get(g, k, i, j); if (k !== 'uv') for (let i = 0; i < n; i++) { v.fromArray(F, i * 3); k === 'position' ? v.applyMatrix4(M) : v.applyMatrix3(N).normalize(); v.toArray(F, i * 3); } o.setAttribute(k, new THREE.BufferAttribute(F, w)); }
    if (!o.attributes.normal) o.computeVertexNormals(); return o; };
  const geoOf = (g0, root) => { const out = []; root.updateMatrixWorld(true); root.traverse(m => { if (!m.isMesh) return; const geo = plainGeo(m); for (const mat of Array.isArray(m.material) ? m.material : [m.material]) out.push({ geo, mat }); }); return out; };
M3D.base = () => M3D.b ||= (async () => {
  if (self.MeshoptDecoder) { await MeshoptDecoder.ready; M3DGL.setMeshoptDecoder(MeshoptDecoder); } const gl = M3DGL;
  try { const r = await fetch('assets/m3d/index.json'); if (r.ok) M3D.list = await r.json(); } catch {}
  try { const r = await fetch('assets/m3d/wheel.json'); if (r.ok) { const j = await r.json(), bin = Uint8Array.from(atob(j.glb), c => c.charCodeAt(0)), g = await new Promise((ok, no) => gl.parse(bin.buffer, '', ok, no)), w = .54 / j.meta.width; // a Sketchfab wheel for every car that brings none of its own
    M3D.wheel = geoOf(null, g.scene).map(p => { if (/tire|tyre/i.test(p.mat.name)) p.mat = M3D.rubber ||= new THREE.MeshStandardMaterial({ color: 0x151617, roughness: .9, metalness: 0, name: 'W_rubber' }); p.geo.scale(w, 1, 1); p.geo.computeBoundingSphere(); if (p.mat.map) p.mat.map.anisotropy = 8; return { ...p, low: rough(p.geo, 9) }; }); } } catch (e) { console.warn('Wheel model skipped:', e?.message || e); }
  M3D.ready = true;
})();
// one car's model, fetched the first time it is wanted (about half a megabyte each)
M3D.get = id => M3D.got[id] ||= (async () => { await M3D.base(); if (!M3D.list[id]) return false; const gl = M3DGL; try {
    const V = VEHICLES.find(q => q.id === id); if (!V) return false; const r = await fetch('assets/m3d/' + id + '.json'); if (!r.ok) return false; const j = await r.json(), bin = Uint8Array.from(atob(j.glb), c => c.charCodeAt(0)), g = await new Promise((ok, no) => gl.parse(bin.buffer, '', ok, no)); g.scene.updateMatrixWorld(true);
    const parts = [], lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = new THREE.Vector3(-1e9, -1e9, -1e9); g.scene.traverse(m => { if (!m.isMesh) return; const geo = plainGeo(m); if (M3DFLIP.has(id)) geo.rotateY(Math.PI); /* model built facing backwards */ const mats = Array.isArray(m.material) ? m.material : [m.material]; geo.computeBoundingBox(); lo.min(geo.boundingBox.min); hi.max(geo.boundingBox.max);
      for (const mat of mats) { let cat = (PAINTFIX[id]?.[mat.name]) || j.meta.cats[mat.name] || 'other'; if (cat === 'cutout') { cat = 'other'; mat.transparent = false; mat.alphaTest = .5; mat.depthWrite = true; } if (cat === 'glass' && /red|amber|orange|light|lamp|tail|indicator/i.test(mat.name)) cat = "other"; if (cat === 'lamp' && !/head|lamp|light|drl|(^|[^c])led/i.test(mat.name)) cat = 'other'; /* "Recycled" is not an LED */ /* lamp lenses keep their colour; only windows go black */ if (mat.map) { mat.map.anisotropy = 8; } mat.envMapIntensity = .8; if (cat === 'paint' && !geo.userData.creased) { crease(geo, 33); geo.userData.creased = 1; } /* smooth panels, sharp body lines */
        parts.push({ geo, cat, mat }); } });
    const wp = parts.filter(p => /^W_/.test(p.mat.name)); let body = parts.filter(p => !/^W_/.test(p.mat.name));
 let wheel = null;
    const tris = wp.reduce((n, p) => n + (p.geo.index ? p.geo.index.count : p.geo.attributes.position.count) / 3, 0);
    if (wp.length && tris > 300 && (() => { const b = new THREE.Box3(); for (const p of wp) { p.geo.computeBoundingBox(); b.union(p.geo.boundingBox); } const z = b.getSize(new THREE.Vector3()); return Math.max(z.y, z.z) / (hi.z - lo.z) > .08; })()) { const b = new THREE.Box3(); for (const p of wp) { p.geo.computeBoundingBox(); b.union(p.geo.boundingBox); } const c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3()), R = Math.max(sz.y, sz.z) / 2, out = c.x < 0 ? -1 : 1; // into the game's wheel space: axle on x, outer face toward +x, radius .386
      /* the tyre is the outer ring of the wheel: it is made black rubber whatever colour the model gave it; bare rims get the game's own tyre */
      const ratio = 2 * R / (hi.z - lo.z), has = ratio >= .135, k = (has ? .386 : .3) / R, cut = R * .8, rub = M3D.rubber ||= new THREE.MeshStandardMaterial({ color: 0x151617, roughness: .9, metalness: 0, name: 'W_rubber' });
      const split = []; for (const p of wp) { const P = p.geo.attributes.position, I = p.geo.index ? p.geo.index.array : Array.from({ length: P.count }, (_, q) => q), inn = [], ou = []; for (let t = 0; t < I.length; t += 3) { let y = 0, z = 0; for (let q = 0; q < 3; q++) { y += P.getY(I[t + q]) - c.y; z += P.getZ(I[t + q]) - c.z; } (has && Math.hypot(y / 3, z / 3) > cut ? ou : inn).push(I[t], I[t + 1], I[t + 2]); }
        const sub = ix => { const g = new THREE.BufferGeometry(); for (const n in p.geo.attributes) g.setAttribute(n, p.geo.attributes[n]); g.setIndex(ix); return g; }; if (inn.length) split.push({ geo: sub(inn), mat: p.mat }); if (ou.length) split.push({ geo: sub(ou), mat: rub }); }
      wheel = split.map(p => { const g = p.geo.clone(); g.translate(-c.x, -c.y, -c.z); g.scale(k, k, k); if (out < 0) g.rotateY(Math.PI); g.computeBoundingSphere(); return { geo: g, mat: p.mat, low: rough(g, 9) }; }); wheel.wide = has ? sz.x * k / .536 : 1; wheel.addTyre = !has; }
    V.m3d = { parts: body, wheel, wr: j.meta.wr, track: j.meta.track, z: [lo.z, hi.z], top: hi.y }; V.z = [lo.z, hi.z]; V.wr = j.meta.wr; V.geo = V.fineGeo = null; V.skinTex = null; V.draw = () => {}; // the drawn shape steps aside
    return true; } catch (e) { console.warn('Car model skipped:', id, e?.message || e); return false; } })();
M3D.has = kit => !!M3D.list[VEHICLES[kit]?.id] && !VEHICLES[kit].m3d; // a model exists that has not arrived yet
M3D.need = kits => Promise.all([M3D.base(), ...kits.map(k => VEHICLES[k] ? M3D.get(VEHICLES[k].id) : 0)]);
M3D.load = () => M3D.base().then(() => Promise.all(Object.keys(M3D.list).map(M3D.get))); // every model at once (tests and tools)
