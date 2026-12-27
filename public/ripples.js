// Water on the road. Puddles mirror the world, and a small wave simulation follows the player:
// each wheel pushes the surface down, and the waves spread, bounce and die away by the wave equation.
'use strict';
const RIPPLE = { tex: { value: null }, at: { value: new THREE.Vector2() }, size: 48, time: { value: 0 }, wet: { value: 1.2 }, on: { value: 1 } };
const PUDDLE_GLSL = `uniform float wetLine; float puddle(vec2 p, float rough) { float f = sin(p.x * .11 + 1.7 * sin(p.y * .07)) + sin(p.y * .13 + 1.1 * sin(p.x * .09)) + .5 * sin((p.x + p.y) * .31) + rough; return smoothstep(wetLine, wetLine + .2, f); }`;
const puddleAt = (x, z) => smooth(RIPPLE.wet.value, RIPPLE.wet.value + .2, Math.sin(x * .11 + 1.7 * Math.sin(z * .07)) + Math.sin(z * .13 + 1.1 * Math.sin(x * .09)) + .5 * Math.sin((x + z) * .31)); // the same shape, for the tyres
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
