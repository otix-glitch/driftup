// Real car models (Sketchfab, see CREDITS.md), slimmed and fitted to the game's wheels by tools/conv.mjs. They load in
// the background once the game is up; a race waits for them. Until then a car keeps its drawn shape.
'use strict';
const M3D = { ids: ['camry', 'clio', 'i10', 'polo', 'corolla'], ready: false, all: null };
M3D.load = () => M3D.all ||= (async () => {
  const gl = new THREE.GLTFLoader(); if (self.MeshoptDecoder) { await MeshoptDecoder.ready; gl.setMeshoptDecoder(MeshoptDecoder); }
  const v = new THREE.Vector3(), N = new THREE.Matrix3();
  const plainGeo = (m) => { const g = m.geometry, M = m.matrixWorld, o = new THREE.BufferGeometry(); N.getNormalMatrix(M); if (g.index) o.setIndex(new THREE.BufferAttribute(Uint32Array.from(g.index.array), 1));
    for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k]; if (!a) continue; const n = a.count, w = a.itemSize, F = new Float32Array(n * w); for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) F[i * w + j] = HEAD.get(g, k, i, j); if (k !== 'uv') for (let i = 0; i < n; i++) { v.fromArray(F, i * 3); k === 'position' ? v.applyMatrix4(M) : v.applyMatrix3(N).normalize(); v.toArray(F, i * 3); } o.setAttribute(k, new THREE.BufferAttribute(F, w)); }
    if (!o.attributes.normal) o.computeVertexNormals(); return o; };
  await Promise.all(M3D.ids.map(async id => { try {
    const V = VEHICLES.find(q => q.id === id); if (!V) return; const r = await fetch('assets/m3d/' + id + '.json'); if (!r.ok) return; const j = await r.json(), bin = Uint8Array.from(atob(j.glb), c => c.charCodeAt(0)), g = await new Promise((ok, no) => gl.parse(bin.buffer, '', ok, no)); g.scene.updateMatrixWorld(true);
    const parts = [], lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = new THREE.Vector3(-1e9, -1e9, -1e9); g.scene.traverse(m => { if (!m.isMesh) return; const geo = plainGeo(m), mats = Array.isArray(m.material) ? m.material : [m.material]; geo.computeBoundingBox(); lo.min(geo.boundingBox.min); hi.max(geo.boundingBox.max);
      for (const mat of mats) { const cat = j.meta.cats[mat.name] || 'other'; if (mat.map) { mat.map.anisotropy = 4; } mat.envMapIntensity = .8; parts.push({ geo, cat, mat }); } });
    V.m3d = { parts, wr: j.meta.wr, track: j.meta.track, z: [lo.z, hi.z], top: hi.y }; V.z = [lo.z, hi.z]; V.wr = j.meta.wr; V.geo = V.fineGeo = null; V.skinTex = null; V.draw = () => {}; // the drawn shape steps aside
  } catch (e) { console.warn('Car model skipped:', id, e?.message || e); } }));
  M3D.ready = true;
})();
