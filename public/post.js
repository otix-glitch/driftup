// The picture. The scene is drawn once with its depth kept, and everything in the air is worked out
// from that: sunbeams marched through the shadow maps, volumes of tyre smoke, heat haze, and motion
// blur from each thing's own movement. Then bloom, colour grading and edge smoothing.
// Resolution changes only move a viewport inside fixed buffers, so adjusting it never stalls.
'use strict';
const DEPTH_GLSL = `
uniform sampler2D dep; uniform mat4 invVP; uniform vec2 sub;
vec3 worldAt(vec2 p, float d) { vec4 w = invVP * vec4(p * 2. - 1., d * 2. - 1., 1.); return w.xyz / w.w; }`;
function noise3D() { // a small tile of cloudy noise
  const N = 32, d = new Uint8Array(N * N * N), r = rng(99), P = [4, 8, 16].map(k => ({ k, g: Float32Array.from({ length: k * k * k }, () => r()) })), at = ({ k, g }, x, y, z) => { const s = N / k, X = x / s, Y = y / s, Z = z / s, i = X | 0, j = Y | 0, l = Z | 0, h = t => t * t * (3 - 2 * t), a = h(X - i), b = h(Y - j), c = h(Z - l), q = (i, j, l) => g[(l % k) * k * k + (j % k) * k + i % k]; return lerp(lerp(lerp(q(i, j, l), q(i + 1, j, l), a), lerp(q(i, j + 1, l), q(i + 1, j + 1, l), a), b), lerp(lerp(q(i, j, l + 1), q(i + 1, j, l + 1), a), lerp(q(i, j + 1, l + 1), q(i + 1, j + 1, l + 1), a), b), c); };
  for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d[o++] = 255 * (at(P[0], x, y, z) * .55 + at(P[1], x, y, z) * .3 + at(P[2], x, y, z) * .15);
  const t = new THREE.DataTexture3D(d, N, N, N); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

// ---- volumetric smoke: each puff is a ball of gas, marched through with noise and lit by the sun
class Smoke {
  constructor(noise, max = 72) {
    this.max = max; this.list = Array.from({ length: max }, () => ({ life: 0 })); this.next = 0;
    const q = new THREE.PlaneGeometry(2, 2), g = this.geo = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('aPos', this.a); g.setAttribute('aCol', this.b); g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      uniforms: { dep: { value: null }, sub: { value: new THREE.Vector2(1, 1) }, invVP: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() }, n3: { value: noise }, sun: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, time: { value: 0 }, steps: { value: 6 } },
      vertexShader: `attribute vec4 aPos, aCol; varying vec3 vC, vW; varying float vR; varying vec4 vCol; void main() { vC = aPos.xyz; vR = aPos.w; vCol = aCol;
        vec3 to = normalize(cameraPosition - aPos.xyz), r = normalize(cross(vec3(0., 1., 0.), to)), up = cross(to, r); float near = min(aPos.w, distance(cameraPosition, aPos.xyz) - .6); vW = aPos.xyz + (r * position.x + up * position.y) * aPos.w * 1.25 + to * max(near, 0.) * .5; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: `precision highp sampler3D; uniform sampler3D n3; uniform vec2 res; uniform vec3 sun, sunCol; uniform float time; uniform int steps; varying vec3 vC, vW; varying float vR; varying vec4 vCol; ${DEPTH_GLSL}
        void main() {
          vec3 rd = normalize(vW - cameraPosition), oc = cameraPosition - vC; float b = dot(oc, rd), h = b * b - dot(oc, oc) + vR * vR; if (h <= 0.) discard; h = sqrt(h);
          vec2 p = gl_FragCoord.xy / res; float reach = distance(worldAt(p, texture2D(dep, p * sub).r), cameraPosition), t0 = max(-b - h, .1), t1 = min(-b + h, reach); if (t1 <= t0) discard;
          float n = float(steps), dt = (t1 - t0) / n, j = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5), a = 0.; if (steps < 3) j = .5; vec3 c = vec3(0.);
          for (int i = 0; i < 8; i++) { if (i >= steps) break; vec3 w = cameraPosition + rd * (t0 + dt * (float(i) + j)), q = (w - vC) / vR; float r2 = dot(q, q); if (r2 > 1.) continue;
            vec3 s = w * .16 * clamp(1.1 / vR, 1., 4.) + vec3(0., -time * .12, 0.) + vC.zxy * .013; float d = texture(n3, s).r * .65 + texture(n3, s * 2.7 + .4).r * .35, den = max(0., (1. - r2) * 1.5 - (1. - d) * mix(1.35, 2.1, smoothstep(1., .3, vR))) * vCol.a * 2.6;
            float toward = texture(n3, s + sun * .09).r, lit = clamp(.62 + (d - toward) * 2.2 + dot(q, sun) * .42, .12, 1.25); // thinner toward the sun means brighter
            float k = 1. - exp(-den * dt * 1.6); c += (1. - a) * k * vCol.rgb * (vec3(.36, .42, .5) + sunCol * lit * .62); a += (1. - a) * k; }
          float soft = smoothstep(0., .5, reach - t0) * smoothstep(.6, 4.6, t0 + h * .5); a *= soft; c *= soft; /* clears in front of the camera, so the car stays in view */ if (a < .004) discard; gl_FragColor = vec4(c, a); }` });
    const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(m);
  }
  add(o) { const p = this.list[this.next]; this.next = (this.next + 1) % this.max; Object.assign(p, { x: 0, y: 0, z: 0, vx: 0, vy: .5, vz: 0, r: .5, grow: 1.6, age: 0, life: 1.6, a: 1, col: [.93, .94, .96], fall: 0 }, o); }
  clear() { this.list.forEach(p => { p.life = 0; }); }
  step(dt) { this.mat.uniforms.time.value += dt; for (const p of this.list) { if (p.life <= 0) continue; p.age += dt; if (p.age >= p.life) { p.life = 0; continue; } const k = Math.exp(-1.15 * dt); p.vx *= k; p.vz *= k; p.vy = p.fall ? p.vy - p.fall * dt : p.vy * k + .55 * (1 - k); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.now = p.r + p.grow * Math.sqrt(p.age); } }
  fill(cam) { const L = this.live = this.list.filter(p => p.life > 0 && p.now); for (const p of L) p.d = (p.x - cam.position.x) ** 2 + (p.y - cam.position.y) ** 2 + (p.z - cam.position.z) ** 2; L.sort((a, b) => b.d - a.d); L.forEach((p, i) => { const u = p.age / p.life; this.a.setXYZW(i, p.x, p.y, p.z, p.now); this.b.setXYZW(i, ...p.col, p.a * Math.min(1, u * 9) * (1 - u) ** 1.3); }); this.geo.instanceCount = L.length; this.a.needsUpdate = this.b.needsUpdate = true; return L.length; }
}

// ---- how each car moves on screen, so blur can follow it, and which one must stay sharp
class CarMotion {
  constructor() {
    this.max = 10; this.sets = new Map(); this.scene = new THREE.Scene();
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { dep: { value: null }, sub: { value: new THREE.Vector2(1, 1) }, res: { value: new THREE.Vector2() }, vp: { value: new THREE.Matrix4() }, vp0: { value: new THREE.Matrix4() }, invVP: { value: new THREE.Matrix4() } },
      vertexShader: `uniform mat4 vp, vp0; attribute vec4 n0, n1, n2, n3v, w0, w1, w2, w3; attribute float own; varying vec4 a, b; varying float vOwn; varying vec3 vW; void main() { vec4 p = vec4(position, 1.), w = mat4(n0, n1, n2, n3v) * p; vW = w.xyz; a = vp * w; b = vp0 * mat4(w0, w1, w2, w3) * p; vOwn = own; gl_Position = a; }`,
      fragmentShader: `varying vec4 a, b; varying float vOwn; varying vec3 vW; uniform vec2 res; ${DEPTH_GLSL} void main() { vec2 p = gl_FragCoord.xy / res; float d = distance(worldAt(p, texture2D(dep, p * sub).r), cameraPosition); if (distance(vW, cameraPosition) > d + .55) discard; vec2 v = (a.xy / a.w - b.xy / b.w) * .5; gl_FragColor = vec4(clamp(v * 6. + .5, 0., 1.), vOwn, 1.); }` });
  }
  build() { return !!ASSETS.car; }
  set(id) { let q = this.sets.get(id); if (q) return q; const at = (n, w) => Array.from({ length: n }, () => new THREE.InstancedBufferAttribute(new Float32Array(10 * w), w)), V = VEHICLES[id], s = vehicleShape(id), W = getWheels(), L = [s.body, s.cab, s.trim].filter(Boolean).map(g => [g, new THREE.Matrix4(), '#fff']), D = new THREE.Object3D();
    for (const [x, y, z, r] of V.bike ? [[0, .33, .74, .33], [0, .33, -.72, .33]] : V.id === 'keke' ? [[0, .29, 1.2, .29], [.66, .3, -.95, .3], [-.66, .3, -.95, .3]] : [FW, RW].flatMap(z => [-1, 1].map(k => [k * (V.kit ? V.W * .98 - .17 : curve(V.w)(z) - .205), V.wr || WR, z, V.wr || WR]))) { D.position.set(x, y, z); D.scale.set((V.bike ? .45 : 1) * r / .386, r / .386, r / .386); D.updateMatrix(); L.push([W.far, D.matrix.clone(), '#fff']); }
    q = { now: at(4, 4), was: at(4, 4), own: at(1, 1)[0], k: 0, geo: new THREE.InstancedBufferGeometry() }; const m = merge(L); q.geo.setAttribute('position', m.attributes.position); q.now.forEach((a, i) => q.geo.setAttribute(i === 3 ? 'n3v' : 'n' + i, a)); q.was.forEach((a, i) => q.geo.setAttribute('w' + i, a)); q.geo.setAttribute('own', q.own); const o = new THREE.Mesh(q.geo, this.mat); o.frustumCulled = false; q.mesh = o; this.scene.add(o); this.sets.set(id, q); return q; }
  forget(id) { const q = this.sets.get(id); if (!q) return; this.scene.remove(q.mesh); q.geo.dispose(); this.sets.delete(id); }
  fill(cars, mine, mem) {
    this.sets.forEach(q => { q.k = 0; });
    for (const c of cars) { if (c.gone || !c.mesh.visible) continue; const q = this.set((c.kit ?? 0) % VEHICLES.length), k = q.k++; if (k >= this.max) { q.k--; continue; } const M = c.mesh.userData.body.matrixWorld.elements, P = mem.get(c) || M; for (let i = 0; i < 4; i++) { q.now[i].setXYZW(k, M[i * 4], M[i * 4 + 1], M[i * 4 + 2], M[i * 4 + 3]); q.was[i].setXYZW(k, P[i * 4], P[i * 4 + 1], P[i * 4 + 2], P[i * 4 + 3]); } q.own.setX(k, c === mine ? 1 : 0); mem.set(c, M.slice()); }
    this.sets.forEach(q => { q.geo.instanceCount = q.k; if (q.k) [...q.now, ...q.was, q.own].forEach(a => { a.needsUpdate = true; }); }); }
}

class Film {
  constructor(renderer) {
    this.r = renderer; this.scale = 1; this.tier = 0; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.size = ''; this.time = 0; this.ax = new THREE.Vector3(); this.ay = new THREE.Vector3();
    this.deep = renderer.capabilities.isWebGL2 && !!renderer.extensions.has('EXT_color_buffer_float'); const n3 = this.noise = noise3D(); this.smoke = new Smoke(n3); this.motion = new CarMotion();
    const vs = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }', V2 = () => ({ value: new THREE.Vector2(1, 1) }), T = () => ({ value: null }), mat = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 u;\n' + fs, uniforms, depthTest: false, depthWrite: false });
    this.bright = mat(`uniform sampler2D t; uniform vec2 px, sub; void main() { vec3 c = vec3(0.); for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) c += min(texture2D(t, u * sub + (vec2(x, y) * 2. - 1.) * px).rgb, vec3(1.)); c *= .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.8, 1.02, l), 1.); }`, { t: T(), px: V2(), sub: V2() });
    this.blur = mat(`uniform sampler2D t; uniform vec2 d, sub; void main() { vec2 p = u * sub; vec4 c = texture2D(t, p) * .227; c += (texture2D(t, min(p + d * 1.385, sub)) + texture2D(t, p - d * 1.385)) * .316; c += (texture2D(t, min(p + d * 3.231, sub)) + texture2D(t, p - d * 3.231)) * .0703; gl_FragColor = c; }`, { t: T(), d: V2(), sub: V2() });
    // sunbeams: step along the line of sight asking the shadow maps, at each point, whether the sun gets there
    this.rays = mat(`#include <packing>
      precision highp sampler3D; uniform sampler3D n3; uniform vec3 ax, ay;
      ${DEPTH_GLSL} uniform sampler2D m1, m2; uniform mat4 s1, s2; uniform vec3 eye, sun, sunCol; uniform float power, flood; uniform int steps;
      float reaches(vec3 w) { vec4 c = s1 * vec4(w, 1.); vec3 p = c.xyz / c.w; if (all(lessThan(abs(p.xy - .5), vec2(.48))) && p.z < 1.) return step(p.z - .002, unpackRGBAToDepth(texture2D(m1, p.xy))); c = s2 * vec4(w, 1.); p = c.xyz / c.w; if (all(lessThan(abs(p.xy - .5), vec2(.49))) && p.z < 1.) return step(p.z - .003, unpackRGBAToDepth(texture2D(m2, p.xy))); return 1.; }
      void main() { vec3 w = worldAt(u, texture2D(dep, u * sub).r), rd = w - eye; float L = min(length(rd), 130.); rd = normalize(rd); float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))), n = float(steps), sum = 0., last = 0.;
        for (int i = 0; i < 20; i++) { if (i >= steps) break; float t = L * pow((float(i) + j + .2) / n, 1.5); vec3 q = eye + rd * t; float air = (t - last) * exp(-max(q.y - eye.y, 0.) * .02), gap = texture(n3, vec3(dot(q, ax), dot(q, ay), 9.) / 62.).r * .7 + texture(n3, vec3(dot(q, ay), dot(q, ax), 3.) / 23.).r * .3; // the sun comes through gaps in the cloud
          sum += reaches(q) * air * (.12 + 1.9 * smoothstep(.47, .6, gap)); last = t; }
        float c = dot(rd, sun), g = .55, hg = min((1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5) * .14 + .1 + flood, .62); gl_FragColor = vec4(sunCol * vec3(1., .95, .84) * sum * .0145 * hg * power, 0.); }`, { dep: T(), sub: V2(), invVP: { value: new THREE.Matrix4() }, m1: T(), m2: T(), s1: { value: new THREE.Matrix4() }, s2: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, sun: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, power: { value: 1 }, flood: { value: 0 }, steps: { value: 14 }, n3: { value: n3 }, ax: { value: new THREE.Vector3(1, 0, 0) }, ay: { value: new THREE.Vector3(0, 1, 0) } });
    this.grade = mat(`precision highp sampler3D; uniform sampler3D n3; uniform sampler2D t, vel, fx, b1, b2; uniform mat4 vp0; uniform vec4 hot[6]; uniform float shutter, boost, time, aspect, smear; uniform vec3 beamCol; uniform vec2 beamAt; vec3 beams(vec2 u, float asp, float tm) { vec2 d = (u - beamAt) * vec2(asp, 1.); float a = atan(d.x, -d.y), r = length(d), s = (.5 + .5 * sin(a * 17. + tm * .8)) * (.5 + .5 * sin(a * 31. - tm * 1.3 + 1.7)); s = s * s * 1.6 + .5 * pow(.5 + .5 * sin(a * 9. + tm * .5), 4.); return beamCol * s * smoothstep(1.7, .05, r) * .6 * smoothstep(.2, .62, length((u - vec2(.5, .42)) * vec2(1., 1.1))); } // coloured shafts of light while nitro burns
       uniform int taps; ${DEPTH_GLSL}
      void main() {
        vec2 rm = vec2(.011, .011 * aspect); float own = texture2D(vel, u * sub).b, close = max(own, max(max(texture2D(vel, (u + vec2(rm.x, 0.)) * sub).b, texture2D(vel, (u - vec2(rm.x, 0.)) * sub).b), max(texture2D(vel, (u + vec2(0., rm.y)) * sub).b, texture2D(vel, (u - vec2(0., rm.y)) * sub).b))); vec2 p = u; // the player's car and a rim round it are never bent or smeared
        vec2 off = vec2(0.); for (int i = 0; i < 6; i++) { if (hot[i].w <= 0.) continue; vec2 d = (u - hot[i].xy) * vec2(aspect, 1.); float k = exp(-dot(d, d) / (hot[i].z * hot[i].z)) * hot[i].w; if (k < .01) continue; vec3 s = vec3(u.x * aspect * .55, u.y * .55 - time * .55, time * .33) / max(hot[i].z, .02) * .75; off += (vec2(texture(n3, s).r, texture(n3, s.yzx + .37).r) - .5) * k; } // hot air bends light
        p = clamp(u + off * .075 * (1. - step(.5, close)), vec2(.001), vec2(.999)); if (texture2D(vel, p * sub).b > .5) p = u;
        vec4 vv = texture2D(vel, p * sub); own = vv.b; vec2 v; if (vv.a > .5) v = (vv.rg - .5) / 6.; else { vec4 q = vp0 * vec4(worldAt(p, texture2D(dep, p * sub).r), 1.); v = p - (q.xy / q.w * .5 + .5); }
        v *= shutter * step(own, .5); float len = length(v * vec2(aspect, 1.)); v *= min(1., smear / max(len, 1e-5)); vec3 col;
        if (len > .0012) { float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5, n = float(taps), w = 0.; col = vec3(0.); for (int i = 0; i < 16; i++) { if (i >= taps) break; vec2 q = clamp(p + v * ((float(i) + .5 + j) / n - .5), vec2(.001), vec2(.999)) * sub; float k = 1.001 - step(.5, texture2D(vel, q).b); col += texture2D(t, q).rgb * k; w += k; } col /= w; } else col = texture2D(t, p * sub).rgb; // the player's own car is left out of the smear
        vec4 air = texture2D(fx, p * sub); col = col * (1. - air.a) + air.rgb;
        col += beams(u, aspect, time) * (1. - own * .75); col += (texture2D(b1, p * sub).rgb * .5 + texture2D(b2, p * sub).rgb * .75) * vec3(1.02, 1., .97);
        float l = dot(col, vec3(.3, .59, .11)); col = mix(vec3(l), col, 1.16); col = mix(col, col * col * (3. - 2. * min(col, vec3(1.))), .36);
        float lo = 1. - smoothstep(0., .5, l), hi = smoothstep(.45, 1., l); col = col / (1. + max(vec3(0.), col - .72) * .55); col += lo * vec3(.004, .022, .046); col *= mix(vec3(1.), vec3(1.07, 1.02, .9), hi);
        float e = smoothstep(.42, 1.02, length((u - .5) * vec2(1.18, 1.05)) * 1.35); col = mix(col, col * vec3(.32, .39, .48), e * (.6 + boost * .12)); gl_FragColor = vec4(max(col, 0.), 1.);
      }`, { t: T(), dep: T(), vel: T(), fx: T(), b1: T(), b2: T(), n3: { value: n3 }, sub: V2(), invVP: { value: new THREE.Matrix4() }, vp0: { value: new THREE.Matrix4() }, hot: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, shutter: { value: 0 }, smear: { value: .075 }, beamCol: { value: new THREE.Color(0, 0, 0) }, beamAt: { value: new THREE.Vector2(.5, 1.1) }, boost: { value: 0 }, time: { value: 0 }, aspect: { value: 1.6 }, taps: { value: 9 } });
    // smooth the edges and scale up to the screen, with a touch of sharpening
    this.edge = mat(`uniform sampler2D t; uniform vec2 px, sub; float L(vec3 c) { return dot(c, vec3(.3, .59, .11)); } vec3 S(vec2 p) { return texture2D(t, clamp(p, px, sub - px)).rgb; }
      void main() { vec2 p = u * sub; vec3 m = S(p); float a = L(S(p + vec2(-1., -1.) * px)), b = L(S(p + vec2(1., -1.) * px)), c = L(S(p + vec2(-1., 1.) * px)), d = L(S(p + px)), l = L(m), lo = min(l, min(min(a, b), min(c, d))), hi = max(l, max(max(a, b), max(c, d)));
        if (hi - lo < max(.035, hi * .11)) { vec3 n = (S(p + vec2(px.x, 0.)) + S(p - vec2(px.x, 0.)) + S(p + vec2(0., px.y)) + S(p - vec2(0., px.y))) * .25; gl_FragColor = vec4(clamp(m + (m - n) * .45, 0., 1.), 1.); return; }
        vec2 dir = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); dir *= 1. / (min(abs(dir.x), abs(dir.y)) + max((a + b + c + d) * .03125, .0078)); dir = clamp(dir, -8., 8.) * px;
        vec3 r1a = .5 * (S(p + dir * -.1667) + S(p + dir * .1667)), r2a = r1a * .5 + .25 * (S(p - dir * .5) + S(p + dir * .5)); float q = L(r2a); gl_FragColor = vec4(q < lo || q > hi ? r1a : r2a, 1.); }`, { t: T(), px: V2(), sub: V2() });
  }
  // the fast finish: colours, smoke and scaling up in one go
  quick(rect, sub, smoke, o) {
    const r = this.r, m = this.fast ||= new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, fx: { value: null }, sub: { value: new THREE.Vector2() }, k: { value: 0 }, px: { value: new THREE.Vector2() }, rush: { value: 0 }, asp: { value: 1 }, tm: { value: 0 }, beamCol: { value: new THREE.Color(0, 0, 0) }, beamAt: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 u; uniform sampler2D t, fx; uniform vec2 sub, px; uniform float k, rush, asp, tm; uniform vec3 beamCol; uniform vec2 beamAt; vec3 beams(vec2 u, float asp, float tm) { vec2 d = (u - beamAt) * vec2(asp, 1.); float a = atan(d.x, -d.y), r = length(d), s = (.5 + .5 * sin(a * 17. + tm * .8)) * (.5 + .5 * sin(a * 31. - tm * 1.3 + 1.7)); s = s * s * 1.6 + .5 * pow(.5 + .5 * sin(a * 9. + tm * .5), 4.); return beamCol * s * smoothstep(1.7, .05, r) * .6 * smoothstep(.2, .62, length((u - vec2(.5, .42)) * vec2(1., 1.1))); } // coloured shafts of light while nitro burns
 float L(vec2 p) { return dot(texture2D(t, p).rgb, vec3(.3, .59, .11)); } void main() { vec2 p = u * sub; vec3 col = texture2D(t, p).rgb;
        float a = L(p - px), b = L(p + vec2(px.x, -px.y)), c = L(p + vec2(-px.x, px.y)), d = L(p + px), hi = max(max(a, b), max(c, d)), lo = min(min(a, b), min(c, d));
        if (hi - lo > .06) { vec2 v = vec2(c + d - a - b, a + c - b - d); v *= 1. / (min(abs(v.x), abs(v.y)) + .03); v = clamp(v, -4., 4.) * px; col = (texture2D(t, p + v * .25).rgb + texture2D(t, p - v * .25).rgb) * .5; } // smooth jagged edges
        if (rush > .01) { vec2 d = u - vec2(.5, .5); float far = smoothstep(.13, .55, length(d * vec2(1., 1.15))) * rush * smoothstep(.75, 1.25, length((u - vec2(.5, .34)) / vec2(.15, .24))); if (far > .01) { vec3 s = col; for (int i = 1; i < 7; i++) s += texture2D(t, (u - d * far * .24 * float(i) / 6.) * sub).rgb; col = s / 7.; } } col += beams(u, asp, tm); if (k > 0.) { vec4 a = texture2D(fx, u * sub); col = col * (1. - a.a) + a.rgb; }
        float l = dot(col, vec3(.3, .59, .11)); col = mix(vec3(l), col, 1.16); col = mix(col, col * col * (3. - 2. * min(col, vec3(1.))), .36); col += (1. - smoothstep(0., .5, l)) * vec3(.004, .022, .046); vec2 q = u - .5; gl_FragColor = vec4(col * (1. - dot(q, q) * .55), 1.); }` });
    m.uniforms.t.value = this.main.texture; m.uniforms.fx.value = this.fx.texture; m.uniforms.sub.value.copy(sub); m.uniforms.px.value.set(1 / this.W, 1 / this.H); m.uniforms.k.value = smoke ? 1 : 0; m.uniforms.rush.value = o.boost * .3 + o.sup * .7; m.uniforms.asp.value = rect[2] / rect[3]; m.uniforms.tm.value = this.time; m.uniforms.beamCol.value.copy(o.beam).multiplyScalar(o.boost * (.4 + o.sup * .25)); m.uniforms.beamAt.value.copy(this.at); r.setRenderTarget(null); r.setViewport(...rect); r.setScissor(...rect); this.quad.material = m; r.render(this.scene, this.cam);
  }
  fit(w, h) {
    const W = Math.max(64, Math.ceil(w / 16) * 16), H = Math.max(64, Math.ceil(h / 16) * 16), key = W + 'x' + H; if (key === this.size) return; this.size = key; (this.all || []).forEach(t => t.dispose()); this.W = W; this.H = H;
    const rt = (k, o = {}) => new THREE.WebGLRenderTarget(W / k, H / k, { depthBuffer: false, format: THREE.RGBAFormat, ...o });
    this.main = rt(1, { depthBuffer: true, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); this.ldr = rt(1); const air = { type: this.deep ? THREE.HalfFloatType : THREE.UnsignedByteType };
    this.vel = rt(2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.fx = rt(2, air); this.fy = rt(2, air); this.a = rt(4); this.b = rt(4); this.c = rt(16); this.d = rt(16); this.all = [this.main, this.main.depthTexture, this.ldr, this.vel, this.fx, this.fy, this.a, this.b, this.c, this.d];
  }
  pass(m, to, k) { this.quad.material = m; to.viewport.set(0, 0, this.w / k, this.h / k); this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  draw(scene, cam, rect, o) {
    const r = this.r, pr = r.getPixelRatio(), auto = r.shadowMap.autoUpdate, lite = o.lite; this.fit(rect[2] * pr, rect[3] * pr); this.time += o.dt;
    const w = this.w = Math.max(64, Math.round(this.W * this.scale / 16) * 16), h = this.h = Math.max(64, Math.round(this.H * this.scale / 16) * 16), sub = this.sub ||= new THREE.Vector2(); sub.set(w / this.W, h / this.H);
    this.main.viewport.set(0, 0, w, h); r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); r.shadowMap.autoUpdate = false; r.autoClear = false;
    const V = o.view, M = V.mb ||= { vp0: new THREE.Matrix4(), cars: new Map(), at: new THREE.Vector3(1e9, 0, 0) }, vp = this.vp ||= new THREE.Matrix4(), inv = this.inv ||= new THREE.Matrix4(); vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); inv.copy(vp).invert(); if (M.at.distanceTo(cam.position) > 14) { M.vp0.copy(vp); M.cars.clear(); }
    { const q = (this.sp ||= new THREE.Vector3()).copy(o.sun).multiplyScalar(500).add(cam.position).project(cam), at = this.at ||= new THREE.Vector2(); if (q.z < 1) at.set(clamp(q.x * .5 + .5, -.15, 1.15), clamp(q.y * .5 + .5, .75, 1.25)); else at.set(.5, 1.15); } // where the shafts come from
    const dep = this.main.depthTexture, half = [w / 2, h / 2], set = (m, v) => { for (const k in v) { const u = m.uniforms[k]; if (u.value && u.value.copy && v[k]?.isVector2 | v[k]?.isVector3 | v[k]?.isMatrix4 | v[k]?.isColor) u.value.copy(v[k]); else u.value = v[k]; } };
    if (this.tier > 2) {
      const n = this.smoke.fill(cam); if (n) { const m = this.smoke.mat; r.setClearColor(0, 0); set(m, { dep, sub, invVP: inv, sun: o.sun, sunCol: o.sunCol, steps: 2 }); m.uniforms.res.value.set(...half); this.fx.viewport.set(0, 0, ...half); r.setRenderTarget(this.fx); r.clear(); r.render(this.smoke.scene, cam); }
      this.quick(rect, sub, n, o); M.vp0.copy(vp); M.at.copy(cam.position); r.autoClear = true; r.setClearColor(o.clear); r.shadowMap.autoUpdate = auto; return;
    }
    // movement of the cars
    r.setClearColor(0, 0); this.vel.viewport.set(0, 0, ...half); r.setRenderTarget(this.vel); r.clear(); if (!lite && this.motion.build()) { this.motion.fill(o.cars, o.own, M.cars); const m = this.motion.mat; set(m, { dep, sub, invVP: inv, vp, vp0: M.vp0 }); m.uniforms.res.value.set(...half); r.render(this.motion.scene, cam); }
    // air: beams, softened, then smoke in front
    let air = this.fx; this.fx.viewport.set(0, 0, ...half); r.setRenderTarget(this.fx); r.clear();
    const L = o.lights; if (!lite && L[1].shadow.map && L[2].shadow.map && o.rays > 0) { set(this.rays, { dep, sub, invVP: inv, m1: L[1].shadow.map.texture, m2: L[2].shadow.map.texture, s1: L[1].shadow.matrix, s2: L[2].shadow.matrix, eye: cam.position, sun: o.sun, sunCol: (this.rc ||= new THREE.Color()).copy(o.sunCol).lerp(o.beam, o.boost * .92), flood: o.boost * .24, ax: this.ax.set(0, 1, 0).cross(o.sun).normalize(), ay: this.ay.copy(o.sun).cross(this.ax), power: o.rays * (1 + o.boost * .7 + o.sup * .9), steps: this.tier > 1 ? 7 : this.tier ? 10 : 15 }); this.pass(this.rays, this.fx, 2);
      const B = this.blur.uniforms; B.sub.value.copy(sub); B.t.value = this.fx.texture; B.d.value.set(1 / this.fx.width, 0); this.pass(this.blur, this.fy, 2); B.t.value = this.fy.texture; B.d.value.set(0, 1 / this.fx.height); this.pass(this.blur, this.fx, 2); }
    if (this.smoke.fill(cam)) { const m = this.smoke.mat; set(m, { dep, sub, invVP: inv, sun: o.sun, sunCol: o.sunCol, steps: lite ? 3 : this.tier ? 4 : 6 }); m.uniforms.res.value.set(...half); this.fx.viewport.set(0, 0, ...half); r.setRenderTarget(this.fx); r.render(this.smoke.scene, cam); }
    // bloom
    const { a, b, c, d } = this, bl = (from, to, x, y, k) => { const B = this.blur.uniforms; B.sub.value.copy(sub); B.t.value = from.texture; B.d.value.set(x / from.width, y / from.height); this.pass(this.blur, to, k); };
    set(this.bright, { t: this.main.texture, sub }); this.bright.uniforms.px.value.set(1 / this.W, 1 / this.H); this.pass(this.bright, a, 4); if (!lite) { bl(a, b, 1, 0, 4); bl(b, a, 0, 1, 4); } bl(a, c, 1, 0, 16); bl(c, d, 0, 1, 16); if (!lite) { bl(d, c, 1.6, 0, 16); bl(c, d, 0, 1.6, 16); }
    // put it together
    const G = this.grade; set(G, { t: this.main.texture, dep, vel: this.vel.texture, fx: air.texture, b1: a.texture, b2: d.texture, sub, invVP: inv, vp0: M.vp0, shutter: lite ? 0 : o.shutter / 60 / Math.max(o.dt, .004), boost: o.boost, time: this.time, aspect: rect[2] / rect[3], taps: Math.round((this.tier > 1 ? 5 : this.tier ? 7 : 10) * (1 + o.sup * .55)), smear: .075 + o.sup * .12 }); G.uniforms.beamCol.value.copy(o.beam).multiplyScalar(o.boost * (.42 + o.sup * .3)); G.uniforms.beamAt.value.copy(this.at);
    const H = G.uniforms.hot.value, p = this.p ||= new THREE.Vector3(); let n = 0; if (!lite) for (const q of o.heat) { if (n >= 6) break; p.set(q.x, q.y, q.z); const far = p.distanceTo(cam.position); p.project(cam); if (p.z > 1 || far < 1 || Math.abs(p.x) > 1.4) continue; H[n++].set(p.x * .5 + .5, p.y * .5 + .5, Math.min(.42, q.r / far * cam.projectionMatrix.elements[5] * .5), q.s); } for (; n < 6; n++) H[n].w = 0;
    this.pass(G, this.ldr, 1);
    set(this.edge, { t: this.ldr.texture, sub }); this.edge.uniforms.px.value.set(1 / this.W, 1 / this.H); r.setRenderTarget(null); r.setViewport(...rect); r.setScissor(...rect); this.quad.material = this.edge; r.render(this.scene, this.cam);
    M.vp0.copy(vp); M.at.copy(cam.position); r.autoClear = true; r.setClearColor(o.clear); r.shadowMap.autoUpdate = auto;
  }
}

// Long glowing streaks behind each exhaust while the nitro burns
const TRAIL = 22, trailGeo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 2 * 2 * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL * 2 * 2 * 3), 3)); const I = []; for (let s = 0; s < 2; s++) for (let i = 0; i < TRAIL - 1; i++) { const a = (s * TRAIL + i) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(I); return g; };
function stepTrail(c, scene, dt) {
  if (!c.trail) { const m = new THREE.Mesh(trailGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, color: '#8c8c8c', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; m.raycast = () => {}; scene.add(m); c.trail = { mesh: m, pts: [], heat: 0, wait: 0 }; }
  const T = c.trail; T.sup = c.nm === 2 ? 1 : c.boost ? 0 : T.sup || 0; T.heat = clamp(T.heat + (c.boost ? 5 : -3.2) * dt, 0, 1); T.warm = (T.warm || 0) + 1; T.mesh.visible = (T.heat > .01 && !c.gone) || T.warm < 4; if (T.warm < 4) return; if (!T.mesh.visible) { T.pts.length = 0; return; }
  const s = Math.sin(c.yaw), k = Math.cos(c.yaw), back = -(c.mesh.userData.tail ?? -1.95), now = { x: c.x - s * back, y: c.y + .36, z: c.z - k * back, rx: -k, rz: s, h: T.heat };
  T.wait -= dt; if (T.wait <= 0 || !T.pts.length) { T.pts.unshift(now); T.wait = .011; if (T.pts.length > TRAIL) T.pts.pop(); } else T.pts[0] = now;
  const P = T.mesh.geometry.attributes.position, C = T.mesh.geometry.attributes.color;
  for (let e = 0; e < 2; e++) for (let i = 0; i < TRAIL; i++) { const p = T.pts[Math.min(i, T.pts.length - 1)], u = i / (TRAIL - 1), side = (e ? 1 : -1) * .42, w = .1 + u * .12, f = p.h * (1 - u) ** 1.4 * (i < T.pts.length ? 1 : 0), n = (e * TRAIL + i) * 2;
    P.setXYZ(n, p.x + p.rx * (side - w), p.y - u * .16, p.z + p.rz * (side - w)); P.setXYZ(n + 1, p.x + p.rx * (side + w), p.y - u * .16, p.z + p.rz * (side + w)); const core = Math.max(0, 1 - u * 3.2); for (const q of [n, n + 1]) T.sup > .5 ? C.setXYZ(q, f * (.5 + core * .4), f * (.14 + core * .6), f * (.95 + core * .1)) : C.setXYZ(q, f * (.95 + core * .1), f * (.58 + core * .35), f * (.08 + core * .7)); }
  P.needsUpdate = C.needsUpdate = true;
}
