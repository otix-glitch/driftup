// Water on the road. Puddles mirror the world, and a small wave simulation follows the player:
// each wheel pushes the surface down, and the waves spread, bounce and die away by the wave equation.
'use strict';
const RIPPLE = { tex: { value: null }, at: { value: new THREE.Vector2() }, size: 48, time: { value: 0 }, wet: { value: .89 }, on: { value: 1 } };
// The puddle mask: a map of how low the ground lies, painted once and repeated every 72 m. Water fills the
// hollows up to a line; just above it the road is only damp. The tyres read the very same map.
const PUDDLE = { n: 512, span: 72, d: null, tex: { value: null } };
{ const n = PUDDLE.n, f = new Float32Array(n * n), R = rng(4471), table = c => Float32Array.from({ length: c * c }, R), T = [[6, .1], [6, .1], [7, 1], [14, .62], [29, .3], [61, .13], [127, .05]].map(([c, a]) => ({ c, a, t: table(c) }));
  const val = (o, x, y) => { const u = x * o.c, v = y * o.c, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), c = o.c, i0 = mod(i, c), i1 = mod(i + 1, c), j0 = mod(j, c) * c, j1 = mod(j + 1, c) * c; return lerp(lerp(o.t[j0 + i0], o.t[j0 + i1], p), lerp(o.t[j1 + i0], o.t[j1 + i1], p), q); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, a = u + (val(T[0], u, v) - .5) * T[0].a, b = v + (val(T[1], u, v) - .5) * T[1].a; let h = 0; for (let k = 2; k < 7; k++) h += val(T[k], a, b) * T[k].a; f[y * n + x] = h; }
  const S = Float32Array.from(f).sort(), at = h => { let a = 0, b = S.length - 1; while (a < b) { const m = a + b >> 1; if (S[m] < h) a = m + 1; else b = m; } return a / S.length; }, step = 256, L = new Float32Array(step + 1), lo = S[0], hi = S[S.length - 1]; for (let i = 0; i <= step; i++) L[i] = at(lerp(lo, hi, i / step)); // spread evenly, so a water line of .9 always floods a tenth of the road
  PUDDLE.d = new Uint8Array(n * n); for (let i = 0; i < f.length; i++) { const q = (f[i] - lo) / (hi - lo) * step, k = Math.min(step - 1, q | 0); PUDDLE.d[i] = lerp(L[k], L[k + 1], q - k) * 255; }
  const t = PUDDLE.tex.value = new THREE.DataTexture(PUDDLE.d, n, n, THREE.LuminanceFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; }
const waterLine = wet => clamp(.83 + (wet - .95) * .24, .8, .97); // from each place's dampness to how high the water stands
const PUDDLE_GLSL = `uniform float wetLine; uniform sampler2D pudMap; float basin(vec2 p) { return texture2D(pudMap, p / ${PUDDLE.span.toFixed(1)}).r; }`;
const puddleAt = (x, z) => { const n = PUDDLE.n, u = mod(Math.floor(x / PUDDLE.span * n), n), v = mod(Math.floor(z / PUDDLE.span * n), n); return smooth(RIPPLE.wet.value, RIPPLE.wet.value + .035, PUDDLE.d[v * n + u] / 255); };
class Ripples {
  constructor(renderer, size = 256) {
    this.r = renderer; this.n = size; this.ok = renderer.capabilities.isWebGL2 && !!renderer.extensions.has('EXT_color_buffer_float'); if (!this.ok) return;
    this.rt = [0, 1].map(() => new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false })); this.i = 0; this.c = new THREE.Vector2(1e9, 0);
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, shift: { value: new THREE.Vector2() }, px: { value: 1 / size }, src: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, keep: { value: 1 } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 u; uniform sampler2D t; uniform vec2 shift; uniform float px, keep; uniform vec4 src[16]; void main() { vec2 p = u + shift; vec2 h = texture2D(t, p).rg; float s = texture2D(t, p + vec2(px, 0.)).r + texture2D(t, p - vec2(px, 0.)).r + texture2D(t, p + vec2(0., px)).r + texture2D(t, p - vec2(0., px)).r;
        float n = (s * .5 - h.g) * .982; vec2 e = smoothstep(0., .04, u) * smoothstep(0., .04, 1. - u); n *= e.x * e.y; for (int i = 0; i < 16; i++) { if (src[i].w == 0.) continue; vec2 d = (u - src[i].xy) / src[i].z; n -= src[i].w * exp(-dot(d, d)); } gl_FragColor = vec4(clamp(n, -1.5, 1.5) * keep, h.r * keep, 0., 1.); }` });
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); q.frustumCulled = false; this.scene.add(q);
  }
  step(x, z, cars, dt) {
    RIPPLE.time.value += dt; if (!this.ok) return; const S = RIPPLE.size, tx = S / this.n, U = this.mat.uniforms, nx = Math.round(x / tx) * tx, nz = Math.round(z / tx) * tx, jump = Math.abs(nx - this.c.x) + Math.abs(nz - this.c.y) > S; U.shift.value.set(jump ? 0 : (nx - this.c.x) / S, jump ? 0 : (nz - this.c.y) / S); U.keep.value = jump ? 0 : 1; this.c.set(nx, nz); let k = 0; const src = U.src.value;
    for (const c of cars) { if (c.gone || c.air || c.br || k > 14) continue; const v = Math.hypot(c.vx, c.vz); if (v < 1.5) continue; const s = Math.sin(c.yaw), q = Math.cos(c.yaw); for (const f of [1.2, -1.4]) { const px = c.x + s * f, pz = c.z + q * f, a = (px - nx) / S + .5, b = (pz - nz) / S + .5; if (a < .03 || b < .03 || a > .97 || b > .97 || puddleAt(px, pz) < .2) continue; src[k++].set(a, b, .019, Math.min(.7, .16 + v * .012)); } }
    if (Math.random() < dt * 9 && k < 16) src[k++].set(Math.random(), Math.random(), .006, .16); // drips
    for (; k < 16; k++) src[k].w = 0; U.t.value = this.rt[this.i].texture; this.i = 1 - this.i; this.r.setRenderTarget(this.rt[this.i]); this.r.render(this.scene, this.cam); this.r.setRenderTarget(null); RIPPLE.tex.value = this.rt[this.i].texture; RIPPLE.at.value.set(nx, nz);
  }
}
