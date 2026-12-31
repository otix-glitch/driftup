// Real car models (Sketchfab, see CREDITS.md), slimmed and fitted to the game's wheels by tools/conv.mjs. They load in
// the background once the game is up; a race waits for them. Until then a car keeps its drawn shape.
'use strict';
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
    M3D.wheel = geoOf(null, g.scene).map(p => { p.geo.scale(w, 1, 1); p.geo.computeBoundingSphere(); if (p.mat.map) p.mat.map.anisotropy = 4; return { ...p, low: rough(p.geo, 9) }; }); } } catch (e) { console.warn('Wheel model skipped:', e?.message || e); }
  M3D.ready = true;
})();
// one car's model, fetched the first time it is wanted (about half a megabyte each)
M3D.get = id => M3D.got[id] ||= (async () => { await M3D.base(); if (!M3D.list[id]) return false; const gl = M3DGL; try {
    const V = VEHICLES.find(q => q.id === id); if (!V) return false; const r = await fetch('assets/m3d/' + id + '.json'); if (!r.ok) return false; const j = await r.json(), bin = Uint8Array.from(atob(j.glb), c => c.charCodeAt(0)), g = await new Promise((ok, no) => gl.parse(bin.buffer, '', ok, no)); g.scene.updateMatrixWorld(true);
    const parts = [], lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = new THREE.Vector3(-1e9, -1e9, -1e9); g.scene.traverse(m => { if (!m.isMesh) return; const geo = plainGeo(m), mats = Array.isArray(m.material) ? m.material : [m.material]; geo.computeBoundingBox(); lo.min(geo.boundingBox.min); hi.max(geo.boundingBox.max);
      for (const mat of mats) { let cat = j.meta.cats[mat.name] || 'other'; if (cat === 'glass' && /red|amber|orange|light|lamp|tail|indicator/i.test(mat.name)) cat = "other"; if (cat === 'lamp' && !/head|lamp|light|drl|(^|[^c])led/i.test(mat.name)) cat = 'other'; /* "Recycled" is not an LED */ /* lamp lenses keep their colour; only windows go black */ if (mat.map) { mat.map.anisotropy = 4; } mat.envMapIntensity = .8; parts.push({ geo, cat, mat }); } });
    const wp = parts.filter(p => /^W_/.test(p.mat.name)); let body = parts.filter(p => !/^W_/.test(p.mat.name));
    { const pp = body.filter(p => p.cat === 'paint'); if (pp.length) { const B = new THREE.Box3(); for (const p of pp) { p.geo.computeBoundingBox(); B.union(p.geo.boundingBox); } B.expandByScalar(.45); body = body.filter(p => { p.geo.computeBoundingBox(); return B.containsPoint(p.geo.boundingBox.getCenter(new THREE.Vector3())); }); } } /* drop props the artist left floating off the car */ let wheel = null;
    const tyre = wp.some(p => p.mat.map || /tyre|tire|rubber|pneu|reifen/i.test(p.mat.name) || p.mat.color.r + p.mat.color.g + p.mat.color.b < .9); /* a wheel with no tyre (bare rims) gives way to the shared wheel */
    if (wp.length && tyre) { const b = new THREE.Box3(); for (const p of wp) { p.geo.computeBoundingBox(); b.union(p.geo.boundingBox); } const c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3()), k = .386 / (Math.max(sz.y, sz.z) / 2), out = c.x < 0 ? -1 : 1; // into the game's wheel space: axle on x, outer face toward +x, radius .386
      wheel = wp.map(p => { const g = p.geo.clone(); g.translate(-c.x, -c.y, -c.z); g.scale(k, k, k); if (out < 0) g.rotateY(Math.PI); g.computeBoundingSphere(); return { geo: g, mat: p.mat, low: rough(g, 9) }; }); wheel.wide = sz.x * k / .536; }
    V.m3d = { parts: body, wheel, wr: j.meta.wr, track: j.meta.track, z: [lo.z, hi.z], top: hi.y }; V.z = [lo.z, hi.z]; V.wr = j.meta.wr; V.geo = V.fineGeo = null; V.skinTex = null; V.draw = () => {}; // the drawn shape steps aside
    return true; } catch (e) { console.warn('Car model skipped:', id, e?.message || e); return false; } })();
M3D.has = kit => !!M3D.list[VEHICLES[kit]?.id] && !VEHICLES[kit].m3d; // a model exists that has not arrived yet
M3D.need = kits => Promise.all([M3D.base(), ...kits.map(k => VEHICLES[k] ? M3D.get(VEHICLES[k].id) : 0)]);
M3D.load = () => M3D.base().then(() => Promise.all(Object.keys(M3D.list).map(M3D.get))); // every model at once (tests and tools)
