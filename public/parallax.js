// Parallax occlusion mapping: walk the eye's ray through a scanned height map, so stones, planks
// and window recesses have real depth and hide what is behind them. Fades out with distance.
'use strict';
const POM = { on: { value: 1 }, road: { value: 1 }, sun: { value: new THREE.Vector3(.4, .8, .45) }, steps: matchMedia('(pointer:coarse)').matches ? 9 : 16 };
const POM_GLSL = `
uniform float pomOn; uniform vec3 pomSun;
float pomLod(vec2 dx, vec2 dy) { return max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)) * 262144.)); } // which mip level of a 512 px map
vec2 pomShift(sampler2D h, vec2 uv, vec2 slide, float lod, float near) { // slide: how far uv moves between the surface and full depth
  float n = floor(mix(6., ${POM.steps}., near)), st = 1. / n, layer = 0., ht = 1. - textureLod(h, uv, lod).r, last = ht; vec2 d = slide * st;
  for (int i = 0; i < ${POM.steps}; i++) { if (layer >= ht) break; uv += d; layer += st; last = ht; ht = 1. - textureLod(h, uv, lod).r; }
  float a = ht - layer, b = last - layer + st; return uv - d * clamp(a / min(a - b, -1e-4), 0., 1.);
}
vec4 pomLight(sampler2D h, vec2 uv, float steep, vec2 toSun, float lod) { // tilt of the surface (across, up, along), and shadow from higher bits toward the sun
  const float e = 1.6 / 512.; float h0 = textureLod(h, uv, lod).r, c = steep / e, o = max(textureLod(h, uv + toSun * (1. - h0) * .35, lod).r - mix(h0, 1., .35), textureLod(h, uv + toSun * (1. - h0) * .75, lod).r - mix(h0, 1., .75));
  return vec4(normalize(vec3((h0 - textureLod(h, uv + vec2(e, 0.), lod).r) * c, 1., (h0 - textureLod(h, uv + vec2(0., e), lod).r) * c)), 1. - clamp(o * 4., 0., 1.) * .5);
}
vec3 eyeAt() { return -(transpose(mat3(viewMatrix)) * viewMatrix[3].xyz); }`;
const pomUniforms = s => Object.assign(s.uniforms, { pomOn: POM.on, pomSun: POM.sun });

// The road: worn asphalt, broken up by cracks deep enough to see into. Laid out in world metres.
// Smooth and broken stretches come and go; painted lines use the same surface, so cracks run through them.
function roadMaterial(color, { paint = false, dry = false, size = 5.2, depth = .1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .9, metalness: 0, envMapIntensity: .3, ...(paint ? { vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } : {}) }), D = (depth / size).toFixed(5);
  m.onBeforeCompile = s => {
    pomUniforms(s); Object.assign(s.uniforms, { mirrorMap: MIRROR, rip: RIPPLE.tex, ripAt: RIPPLE.at, ripTime: RIPPLE.time, wetLine: RIPPLE.wet, pudMap: PUDDLE.tex, tW: { value: scanTex('t-ripple') }, pomRoad: POM.road, tG: { value: scanTex('t-road') }, tC: { value: scanTex('t-crack') }, tH: { value: scanTex('t-crack-h') } });
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vW; varying vec2 vR;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n vR = uv; vW = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', POM_GLSL + PUDDLE_GLSL + '\nuniform samplerCube mirrorMap; uniform sampler2D rip, tW; uniform vec2 ripAt; uniform float ripTime; varying vec2 vR; uniform float pomRoad; uniform sampler2D tG, tC, tH; varying vec3 vW;\nvoid main() {')
      .replace('#include <map_fragment>', `
        vec3 toEye = eyeAt() - vW; float dist = length(toEye), k3 = min(1., pomRoad * 1.5) * (1. - smoothstep(18. * pomRoad, 42. * pomRoad + .1, dist)); toEye /= dist;
        vec2 ruv = vW.xz / ${size.toFixed(2)}, rdx = dFdx(ruv), rdy = dFdy(ruv); vec3 rn = vec3(0., 1., 0.); float shade = 1.;
        float wide = texture2D(tG, vW.zx / 37.).r, worn = smoothstep(.55, 1.5, sin(vW.x * .043 + 1.7 * sin(vW.z * .031)) + sin(vW.z * .057 + vW.x * .019) + (wide - .47) * 5.); // where the road is broken
        
        #ifdef FAST
        float rough = (wide - .47) * 1.6;
        #else
        float rough = (texture2D(tG, vW.xz / 9.).r - .47) * 1.6;
        #endif
float low = basin(vW.xz) + rough * .022, wet = smoothstep(wetLine, wetLine + .035, low) * ${dry ? '0.' : '1.'}, deep = smoothstep(wetLine + .02, 1., low), damp = smoothstep(wetLine - .11, wetLine + .005, low + rough * .05) * ${dry ? '0.' : '1.'}; k3 *= 1. - wet;
        #ifndef FAST
        if (k3 > .01) {
          float lod = pomLod(rdx, rdy) + 1., d = ${D} * k3 * mix(.12, 1., worn);
          ruv = pomShift(tH, ruv, -toEye.xz / max(toEye.y, .13) * d, lod, .35 + .65 * k3);
          vec4 q = pomLight(tH, ruv, d, pomSun.xz / max(pomSun.y, .3) * d * 1.5, lod); rn = q.xyz; shade = mix(1., q.w, k3);
        }
        #endif
        vec3 plain = textureGrad(tG, ruv * ${(size / 3.4).toFixed(4)}, rdx * ${(size / 3.4).toFixed(4)}, rdy * ${(size / 3.4).toFixed(4)}).rgb, broken = textureGrad(tC, ruv, rdx, rdy).rgb;
        diffuseColor.rgb *= mix(plain, broken * 1.12, mix(0., .85, worn)) * (.6 + .85 * wide) * shade * mix(1., .48, damp);
        ${paint ? '' : 'float lane = abs(vR.x), rub = exp(-pow((abs(mod(lane + 1.67, 6.67) - 3.33) - .85) * 2.4, 2.)); \n#ifdef FAST\nfloat streak = wide;\n#else\nfloat streak = texture2D(tG, vec2(vR.x * .6, vR.y * .011)).r;\n#endif\n diffuseColor.rgb *= 1. - rub * (.16 + .5 * smoothstep(.42, .56, streak)) - .1 * smoothstep(' + (ROAD - 1.6).toFixed(1) + ', ' + ROAD.toFixed(1) + ', lane); // rubber laid down where cars run'}`)
      .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `
        if (wet > .01) { // standing water: wind on it, waves from the simulation, and the world mirrored in it
          vec2 g = (texture2D(tW, vW.xz * .23 + ripTime * vec2(.035, .021)).rg + texture2D(tW, vW.zx * .31 - ripTime * vec2(.027, .04)).rg - 1.) * .06, ru = (vW.xz - ripAt) / ${RIPPLE.size.toFixed(1)} + .5; vec2 inside = smoothstep(vec2(0.), vec2(.05), ru) * smoothstep(vec2(0.), vec2(.05), 1. - ru); float e = 1. / 256.;
          if (inside.x * inside.y > 0.) g += vec2(texture2D(rip, ru - vec2(e, 0.)).r - texture2D(rip, ru + vec2(e, 0.)).r, texture2D(rip, ru - vec2(0., e)).r - texture2D(rip, ru + vec2(0., e)).r) * 1.35 * inside.x * inside.y;
          vec3 wn = normalize(vec3(g.x, 1., g.y)), ray = reflect(-toEye, wn); ray.y = abs(ray.y); vec3 seen = textureCube(mirrorMap, ray).rgb; float fres = mix(.2, .96, pow(1. - max(dot(toEye, wn), 0.), 3.));
          outgoingLight = mix(outgoingLight, mix(outgoingLight * mix(.85, .32, deep), seen, fres * mix(.72, 1., deep)) + pow(max(dot(ray, pomSun), 0.), 240.) * 1.6, wet); }
        gl_FragColor = vec4( outgoingLight, diffuseColor.a );`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(mix(normal, normalize((viewMatrix * vec4(rn, 0.)).xyz), .85));');
  };
  m.customProgramCacheKey = () => 'road' + paint + dry; return plainLit(m, .2);
}

// Anything with ordinary texture coordinates: works out which way the texture runs from the screen
function parallax(mat, name, depth, reach = 60) {
  mat.onBeforeCompile = s => {
    pomUniforms(s); s.uniforms.tH = { value: scanTex(name) };
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vP;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\n vP = mvPosition.xyz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', POM_GLSL + '\nuniform sampler2D tH; varying vec3 vP;\nvoid main() {').replace('#include <map_fragment>', `
      vec2 q = vUv, dx = dFdx(vUv), dy = dFdy(vUv); float k3 = pomOn * (1. - smoothstep(${(reach * .5).toFixed(1)}, ${reach.toFixed(1)}, -vP.z)), deep = 1.;
      #ifndef FAST
      if (k3 > .01) {
        vec3 px = dFdx(vP), py = dFdy(vP), n = normalize(cross(px, py)), v = normalize(-vP); if (dot(n, v) < 0.) n = -n;
        vec3 a = cross(py, n), b = cross(n, px); float det = dot(px, a);
        if (abs(det) > 1e-9) { vec3 D = -(v / max(dot(v, n), .22) - n) * ${depth.toFixed(3)} * k3; float lod = pomLod(dx, dy); q = pomShift(tH, vUv, vec2(dot(a * dx.x + b * dy.x, D), dot(a * dx.y + b * dy.y, D)) / det, lod, k3); deep = mix(1., .5 + .5 * smoothstep(0., .5, textureLod(tH, q, lod).r), k3); }
      }
      #endif
      diffuseColor *= vec4(textureGrad(map, q, dx, dy).rgb * deep, 1.);`);
  };
  mat.customProgramCacheKey = () => 'pom' + name + depth + reach; return mat;
}
