// The driver: a real human figure (MakeHuman, public domain) in a race suit. The suit is painted in the
// figure's rest pose, so seams, cuffs and stripes stay in place whatever the pose.
'use strict';
const DRIVERS = [
  { name: 'Tunde', body: 'male', suit: '#d8261c', two: '#f4f4f4', helmet: '#f4f4f4', visor: '#2b1208' }, { name: 'Amara', body: 'female', suit: '#14181f', two: '#ffc93c', helmet: '#ffc93c', visor: '#0b1a2a' },
  { name: 'Kai', body: 'male', suit: '#1552b8', two: '#38c6ff', helmet: '#10213f', visor: '#3a2a08' }, { name: 'Luna', body: 'female', suit: '#f2f2f2', two: '#8a2be2', helmet: '#8a2be2', visor: '#1b0a2a' },
];
function makeDriver(i, pose = 'stand') {
  const D = DRIVERS[i % DRIVERS.length], A = ASSETS.drivers?.[D.body + '-' + pose], g = new THREE.Group(); if (!A) return g; const f = D.body === 'female', k = f ? .915 : 1;
  const m = new THREE.MeshStandardMaterial({ color: D.suit, roughness: .72, metalness: 0, envMapIntensity: .7 }), U = { two: { value: new THREE.Color(D.two) }, sz: { value: k }, logo: { value: suitLogo(D) } };
  if (ASSETS.scan) { U.cOne = { value: scanTex('c-one') }; U.cTwo = { value: scanTex('c-two') }; }
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec3 rest; varying vec3 vR;\nvoid main() {\n vR = rest;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vR; uniform vec3 two; uniform float sz; uniform sampler2D logo; ${ASSETS.scan ? 'uniform sampler2D cOne, cTwo;' : ''}\nvoid main() {`).replace('#include <color_fragment>', `
      vec3 r = vR / sz; float ax = abs(r.x), leather = 0., e = .004; vec3 c = diffuseColor.rgb;
      float arm = smoothstep(.2 - e, .2 + e, ax) * step(.86, r.y), along = dot(vec2(ax - .19, 1.4 - r.y), normalize(vec2(.3, .32))), acro = dot(vec2(ax - .19, r.y - 1.4), normalize(vec2(.32, .3)));
      c = mix(c, two, arm * smoothstep(-.012 - e, -.012 + e, acro) * smoothstep(.052 + e, .052 - e, acro));               // stripe down the sleeve
      c = mix(c, two, (1. - arm) * smoothstep(1.375 - e, 1.375 + e, r.y) * smoothstep(.075, .085, ax));                       // yoke
      float leg = step(r.y, .93); c = mix(c, two, leg * smoothstep(.155 - e, .155 + e, ax + (r.y - .5) * .035) );             // stripe down the leg
      c = mix(c, vec3(.045), smoothstep(.028, .024, abs(r.y - 1.0)) * step(ax, .24)); c = mix(c, vec3(.75), smoothstep(.02, .016, abs(r.y - 1.0)) * step(abs(r.x), .035) * step(0., r.z)); // belt and buckle
      c = mix(c, vec3(.02), smoothstep(.0035, .002, ax) * step(1.03, r.y) * step(0., r.z));                                   // zip
      vec2 q = vec2(r.x / .29 + .5, (r.y - 1.175) / .145); if (r.z > 0. && all(greaterThan(q, vec2(0.))) && all(lessThan(q, vec2(1.))) && ax < .145) { vec4 l = texture2D(logo, q); c = mix(c, l.rgb, l.a); }
      vec2 b = vec2(.5 - r.x / .26, (r.y - 1.18) / .13); if (r.z < 0. && all(greaterThan(b, vec2(0.))) && all(lessThan(b, vec2(1.)))) { vec4 l = texture2D(logo, b); c = mix(c, l.rgb, l.a); }
      float glove = arm * smoothstep(.375 - e, .375 + e, along), boot = smoothstep(.215 + e, .215 - e, r.y); leather = max(glove, boot);
      c = mix(c, mix(vec3(.035), two, glove * smoothstep(.40, .392, along)), leather); c = mix(c, vec3(.6), 0. * boot); c = mix(c, vec3(.02), smoothstep(1.5, 1.51, r.y));
      float weave = .5; ${ASSETS.scan ? 'vec3 rn = r; weave = mix(texture2D(cTwo, rn.xy / .22).r * .5 + texture2D(cTwo, rn.zy / .22).r * .5, texture2D(cOne, rn.xy / .16).b * .5 + texture2D(cOne, rn.zy / .16).b * .5, leather);' : ''}
      diffuseColor.rgb = c * (.62 + weave * .76);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .38, leather);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), a1 = cross(py, normal), b1 = cross(normal, px); float det = dot(px, a1); float fold = sin(r.y * 95. + sin(r.x * 34.) * 2.2 + r.z * 22.) * smoothstep(.0, .5, sin(r.y * 9. + ax * 14.)) * (1. - leather); float hgt = weave * .0022 + fold * .0016; normal = normalize(abs(det) * normal - sign(det) * (dFdx(hgt) * a1 + dFdy(hgt) * b1)); }`); };
  m.customProgramCacheKey = () => 'driver' + !!ASSETS.scan; const body = new THREE.Mesh(A.geo, m); body.castShadow = true; g.add(body);
  // helmet: shell, chin, visor and a stripe
  const h = new THREE.Group(), shellM = new THREE.MeshPhysicalMaterial({ color: D.helmet, metalness: .1, roughness: .3, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: .9 }), dark = new THREE.MeshStandardMaterial({ color: '#0b0c0e', roughness: .5 }), vis = new THREE.MeshPhysicalMaterial({ color: D.visor, metalness: .9, roughness: .08, clearcoat: 1, envMapIntensity: 1.5 }), fine = pose === 'stand' ? 40 : 18;
  const ball = new THREE.SphereGeometry(.146, fine, fine * .75 | 0), P = ball.attributes.position; for (let j = 0; j < P.count; j++) { let [x, y, z] = [P.getX(j), P.getY(j), P.getZ(j)]; const u = y / .146; x *= .88 - .05 * Math.max(0, -u); z *= 1.08; if (u < -.1) { z *= 1 + .1 * smooth(-.1, -.7, u) * (z > 0 ? 1 : -.2); y = Math.max(y, -.128); } P.setXYZ(j, x, y, z); } ball.computeVertexNormals(); const add = (geo, mat) => { const o = new THREE.Mesh(geo, mat); o.castShadow = true; h.add(o); return o; }; add(ball, shellM);
  const v = new THREE.SphereGeometry(.1505, fine, 12, Math.PI * .5 - 1.12, 2.24, 1.2, .56); v.scale(.9, 1, 1.09); add(v, vis); const st = new THREE.SphereGeometry(.1475, 10, fine, Math.PI * .5 - .16, .32, 0, 1.18); st.scale(.88, 1, 1.08); add(st, new THREE.MeshStandardMaterial({ color: D.two, roughness: .35 })); const sb = new THREE.SphereGeometry(.1475, 10, fine, Math.PI * 1.5 - .16, .32, 0, 2); sb.scale(.88, 1, 1.08); add(sb, new THREE.MeshStandardMaterial({ color: D.two, roughness: .35 }));
  const neck = new THREE.CylinderGeometry(.068, .082, .13, 20); neck.translate(0, -.12, -.015); add(neck, dark); h.position.set(A.head[0], A.head[1] + .035, A.head[2] + .012); if (pose === 'ride') { h.position.y += .03; h.position.z += .03; h.rotation.x = -.12; } if (f) h.scale.setScalar(.95); g.add(h); g.userData.head = h; return g;
}
function suitLogo(D) { return D.logo ||= (() => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const x = cv.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 700 130px "Barlow Condensed",Arial Narrow,sans-serif'; x.fillStyle = D.two; x.fillText('DRIFT UP', 256, 96); x.font = '700 60px "Barlow Condensed",Arial Narrow,sans-serif'; x.fillText('OTIX GAMES', 256, 196); return new THREE.CanvasTexture(cv); })(); }
