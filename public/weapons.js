// Weapon mode: a gun on the roof, health for everyone, and weapon points for every hit. Points buy better
// guns. You start with the mini cannon, which does the least damage. Rounds are simulated here; main.js
// only says when to fire and draws the panel.
'use strict';
const WEAPONS = [ // hurt per round, seconds between rounds, speed over the car's own, points to buy; ammo refills by itself
  { id: 'mini', name: 'Mini cannon', note: 'Small, steady and free', cost: 0, hurt: 9, gap: .42, speed: 95, clip: 12, load: 1.6, size: .16, snd: ['cannon', .55, 1.25], tint: '#ffd23f' },
  { id: 'twin', name: 'Twin guns', note: 'Two barrels, fast fire', cost: 600, hurt: 6, gap: .13, speed: 130, clip: 36, load: 1.8, size: .1, snd: ['gun', .5, 1.1], twin: 1, tint: '#ffe58a' },
  { id: 'shot', name: 'Scatter gun', note: 'Five rounds at once, best up close', cost: 1500, hurt: 9, gap: .85, speed: 95, clip: 6, load: 2, size: .13, snd: ['cannon', .8, .9], spread: 5, tint: '#ff9d2e' },
  { id: 'rocket', name: 'Seeker rockets', note: 'Lock on and follow', cost: 3500, hurt: 38, gap: 1.3, speed: 60, clip: 3, load: 3, size: .22, snd: ['rocket', .8, 1], seek: 1, blast: 5, tint: '#ff5a36' },
  { id: 'big', name: 'Siege cannon', note: 'One shell, one very big bang', cost: 7000, hurt: 70, gap: 1.8, speed: 110, clip: 2, load: 3.2, size: .34, snd: ['bigcannon', .9, 1], blast: 7, tint: '#ff3d2e' },
  { id: 'rail', name: 'Rail gun', note: 'Hits the moment you fire', cost: 12000, hurt: 85, gap: 1.5, speed: 900, clip: 3, load: 3, size: .14, snd: ['bigcannon', .7, 1.6], tint: '#63d3ff' },
];
const HEALTH = 100;
const ARMS = (() => {
  let shots = [], group = null, bodies = {}, flares = [];
  const geo = {}, mat = c => bodies[c] ||= new THREE.MeshBasicMaterial({ color: c });
  function gun(w) { // the model on the roof, pointing forwards (+z)
    const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: '#2c3138', metalness: .8, roughness: .38 }), hot = new THREE.MeshStandardMaterial({ color: w.tint, metalness: .3, roughness: .45, emissive: w.tint, emissiveIntensity: .35 }), put = (geo, m, x, y, z, rx = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.x = rx; q.castShadow = true; g.add(q); };
    const k = { mini: .8, twin: .9, shot: 1, rocket: 1.1, big: 1.35, rail: 1.2 }[w.id], L = { mini: .75, twin: 1.1, shot: .9, rocket: .9, big: 1.7, rail: 2 }[w.id], r = { mini: .07, twin: .05, shot: .1, rocket: .11, big: .16, rail: .07 }[w.id];
    put(new THREE.CylinderGeometry(.3, .36, .14, 16), dark, 0, .07, 0); put(new THREE.BoxGeometry(.34 * k, .26 * k, .6 * k), dark, 0, .28, 0); put(new THREE.BoxGeometry(.36 * k, .05, .4 * k), hot, 0, .28 + .14 * k, 0);
    const xs = w.id === 'twin' ? [-.12, .12] : w.id === 'rocket' ? [-.3, -.1, .1, .3] : w.id === 'shot' ? [-.08, .08] : [0]; for (const x of xs) { put(new THREE.CylinderGeometry(r, r, L, 14), dark, x, .3, .3 + L / 2, Math.PI / 2); put(new THREE.CylinderGeometry(r * 1.25, r * 1.25, .1, 14), hot, x, .3, .3 + L, Math.PI / 2); }
    if (w.id === 'rail') for (const x of [-.13, .13]) put(new THREE.BoxGeometry(.06, .1, L * .9), hot, x, .3, .4 + L / 2); return g;
  }
  function start(scene, cars) { stop(); group = new THREE.Group(); scene.add(group); for (const c of cars) { c.hp = HEALTH; c.wait = 1 + Math.random(); c.clip = (c.arm ||= WEAPONS[0]).clip; c.dealt = 0; const V = VEHICLES[c.kit], g = gun(c.arm), box = new THREE.Box3().setFromObject(c.mesh), top = box.max.y - c.mesh.position.y; g.position.set(0, clamp(top, .9, 2.1) - .06, V?.id === 'keke' ? 0 : -.35); (c.mesh.userData.body || c.mesh).add(g); c.gun = g; } }
  function stop() { if (group) { group.parent?.remove(group); group.traverse(o => { if (o.isMesh && o.userData.own) o.geometry.dispose(); }); } group = null; shots = []; flares = []; }
  // who a car would hit: the nearest one ahead, inside a narrow cone
  function target(c, cars, far = 140) { let best = null, d0 = far; for (const o of cars) { if (o === c || o.gone || o.finish || o.crash) continue; const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz), a = Math.abs(wrapAngle(Math.atan2(dx, dz) - c.yaw)); if (d < d0 && a < Math.min(.5, .12 + 3 / d)) { d0 = d; best = o; } } return best; }
  function fire(c, cars, hear) {
    const w = c.arm; if (!group || c.wait > 0 || c.crash || c.gone || c.clip < 1) return false; c.clip--; c.wait = c.clip ? w.gap : w.load; const aim = target(c, cars), n = w.spread || 1;
    for (let i = 0; i < n; i++) { let yaw = c.yaw, y = c.y + 1.7, vy = 0; if (aim) { const d = Math.hypot(aim.x - c.x, aim.z - c.z), t = d / w.speed, x = aim.x + (aim.vx - c.vx) * t, z = aim.z + (aim.vz - c.vz) * t; yaw = c.yaw + clamp(wrapAngle(Math.atan2(x - c.x, z - c.z) - c.yaw), -.42, .42); vy = clamp((aim.y + .7 - y) / Math.max(.08, t), -30, 30); } yaw += (i - (n - 1) / 2) * .035;
      const side = w.twin ? (c.clip % 2 ? .13 : -.13) : 0, sx = Math.sin(yaw), cz = Math.cos(yaw), m = new THREE.Mesh(geo[w.id] ||= new THREE.CylinderGeometry(w.size, w.size * .5, w.id === 'rail' ? 9 : w.id === 'rocket' ? 1.1 : 1.5, 8).rotateX(Math.PI / 2), mat(w.tint)); m.position.set(c.x + sx * 2 + cz * side, y, c.z + cz * 2 - sx * side); m.rotation.y = yaw; group.add(m); shots.push({ c, w, m, vx: c.vx + sx * w.speed, vz: c.vz + cz * w.speed, vy, t: 1.7, aim: w.seek ? aim : null, trail: 0 }); }
    if (hear) hear('fire', c, w); return true;
  }
  function harm(o, by, n, hear) { if (o.hp <= 0 || o.crash || o.gone || (o.safe > 0 && o.kind !== 'bot')) return; if (mighty(o)) n *= .25; n = Math.min(n, o.hp); o.hp -= n; by.dealt += n; o.bump = Math.max(o.bump || 0, .4); if (hear) hear('hit', o, by, n); if (o.hp <= 0) { crash(o, 16); by.kills = (by.kills || 0) + 1; o.downs = (o.downs || 0) + 1; if (hear) hear('kill', o, by); } }
  function boom(x, y, z, r, tint) { const m = new THREE.Mesh(geo.ball ||= new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: .9, depthWrite: false })); m.position.set(x, y, z); group.add(m); flares.push({ m, t: 0, r }); }
  function step(dt, cars, t, hear) {
    if (!group) return; for (const c of cars) { if (c.wait > 0) c.wait -= dt; if (c.clip < 1 && c.wait <= 0) c.clip = c.arm.clip; if (c.hp <= 0 && !c.crash) c.hp = HEALTH; else if (c.hp > 0 && c.hp < HEALTH) c.hp = Math.min(HEALTH, c.hp + dt * 1.2); }
    for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i], p = s.m.position; s.t -= dt; let dead = s.t <= 0;
      if (s.aim && !s.aim.crash) { const want = Math.atan2(s.aim.x - p.x, s.aim.z - p.z), now = Math.atan2(s.vx, s.vz), v = Math.max(s.w.speed + 45, Math.hypot(s.vx, s.vz)), a = now + clamp(wrapAngle(want - now), -3.4 * dt, 3.4 * dt); s.vx = Math.sin(a) * v; s.vz = Math.cos(a) * v; s.vy = (s.aim.y + .7 - p.y) * 6; s.m.rotation.y = a; }
      const x0 = p.x, z0 = p.z; p.x += s.vx * dt; p.z += s.vz * dt; p.y += s.vy * dt; const len = Math.hypot(p.x - x0, p.z - z0) || 1, ux = (p.x - x0) / len, uz = (p.z - z0) / len;
      for (const o of cars) { if (o === s.c || o.gone || o.crash || dead) continue; const k = clamp((o.x - x0) * ux + (o.z - z0) * uz, 0, len), d = Math.hypot(x0 + ux * k - o.x, z0 + uz * k - o.z); if (d < 1.55 && Math.abs(p.y - o.y - .8) < 2.2) { dead = true; p.x = x0 + ux * k; p.z = z0 + uz * k; harm(o, s.c, s.w.hurt, hear); if (s.w.blast) for (const q of cars) if (q !== o && q !== s.c && !q.gone && Math.hypot(q.x - p.x, q.z - p.z) < s.w.blast) harm(q, s.c, s.w.hurt * .4, hear); boom(p.x, p.y, p.z, s.w.blast || .6, s.w.tint); } }
      if (dead) { group.remove(s.m); shots.splice(i, 1); } }
    for (let i = flares.length - 1; i >= 0; i--) { const f = flares[i]; f.t += dt * 3.2; if (f.t >= 1) { group.remove(f.m); f.m.material.dispose(); flares.splice(i, 1); } else { f.m.scale.setScalar(f.r * (.25 + f.t * .75)); f.m.material.opacity = .9 * (1 - f.t); } }
  }
  function think(c, cars, dt, hear) { // bots shoot when someone is in front of them, with pauses a player can use
    if (c.crash || c.gone) return; c.mood = (c.mood ?? Math.random() * 4) - dt; if (c.mood < -2.2) c.mood = 2.5 + Math.random() * 3.5; if (c.mood < 0 && target(c, cars, 75)) fire(c, cars, hear); }
  return { start, stop, fire, step, think, target, gun, get on() { return !!group; }, get count() { return shots.length; } };
})();
