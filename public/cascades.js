// Cascaded shadow maps: three maps follow the camera, each covering more ground less finely, so
// shadows are crisp beside the car and still there far down the road. The first light is the sun;
// the other two give no light and exist to draw the wider maps. Every material picks the finest
// map that covers a point, and blends into the next near its edge.
'use strict';
const CASCADES = [{ r: 12, ahead: 8 }, { r: 42, ahead: 32 }, { r: 150, ahead: 125 }]; // half-width, and how far in front of the camera it is centred, in metres
{
  const C = THREE.ShaderChunk, patch = (name, from, to) => { if (!C[name].includes(from)) throw new Error('Shadow patch does not fit: ' + name); C[name] = C[name].replace(from, to); };
  const end = C.shadowmap_pars_fragment.lastIndexOf('#endif');
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.slice(0, end) + `
  #if NUM_DIR_LIGHT_SHADOWS > 2
    float csmEdge(vec4 c) { vec3 p = c.xyz / c.w; vec2 q = abs(p.xy - .5) * 2.; return p.z < 1. ? max(q.x, q.y) : 2.; } // 0 in the middle of a map, 1 at its border
    float csmTap(sampler2D m, vec2 size, float bias, vec4 c) { // 3 x 3, weighted so edges glide between texels
      vec3 p = c.xyz / c.w; p.z += bias; vec2 t = p.xy * size - 1., b = floor(t), f = t - b, o = 1. / size; b = (b + .5) * o; vec3 wx = vec3(1. - f.x, 1., f.x), wy = vec3(1. - f.y, 1., f.y); float s = 0.;
      for (int y = 0; y < 3; y++) { vec3 r = vec3(step(p.z, unpackRGBAToDepth(texture2D(m, b + vec2(0., float(y)) * o))), step(p.z, unpackRGBAToDepth(texture2D(m, b + vec2(1., float(y)) * o))), step(p.z, unpackRGBAToDepth(texture2D(m, b + vec2(2., float(y)) * o)))); s += dot(r, wx) * (y == 0 ? wy.x : y == 1 ? wy.y : wy.z); }
      return s * .25;
    }
    #define CSM_TAP(i) csmTap(directionalShadowMap[i], directionalLightShadows[i].shadowMapSize, directionalLightShadows[i].shadowBias, vDirectionalShadowCoord[i])
    #ifdef FAST
    float csmOne(sampler2D m, float bias, vec4 c) { vec3 p = c.xyz / c.w; return step(p.z + bias, unpackRGBAToDepth(texture2D(m, p.xy))); }
    float csmFour(sampler2D m, vec2 size, float bias, vec4 c) { vec3 p = c.xyz / c.w; p.z += bias; vec2 t = p.xy * size - .5, b = floor(t), f = t - b, o = 1. / size; b = (b + .5) * o;
      return mix(mix(step(p.z, unpackRGBAToDepth(texture2D(m, b))), step(p.z, unpackRGBAToDepth(texture2D(m, b + vec2(o.x, 0.)))), f.x), mix(step(p.z, unpackRGBAToDepth(texture2D(m, b + vec2(0., o.y)))), step(p.z, unpackRGBAToDepth(texture2D(m, b + o))), f.x), f.y); }
    float csmShadow() {
      if (csmEdge(vDirectionalShadowCoord[0]) < .97) return csmFour(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowBias, vDirectionalShadowCoord[0]);
      if (csmEdge(vDirectionalShadowCoord[1]) < .97) return csmFour(directionalShadowMap[1], directionalLightShadows[1].shadowMapSize, directionalLightShadows[1].shadowBias, vDirectionalShadowCoord[1]);
      return csmEdge(vDirectionalShadowCoord[2]) < .98 ? csmOne(directionalShadowMap[2], directionalLightShadows[2].shadowBias, vDirectionalShadowCoord[2]) : 1.;
    }
    #else
    float csmShadow() {
      float e = csmEdge(vDirectionalShadowCoord[0]); if (e < .97) { float s = CSM_TAP(0), k = smoothstep(.8, .97, e); if (k > 0.) s = mix(s, CSM_TAP(1), k); return s; }
      e = csmEdge(vDirectionalShadowCoord[1]); if (e < .97) { float s = CSM_TAP(1), k = smoothstep(.84, .97, e); if (k > 0.) s = mix(s, CSM_TAP(2), k); return s; }
      e = csmEdge(vDirectionalShadowCoord[2]); return e < 1. ? mix(CSM_TAP(2), 1., smoothstep(.8, 1., e)) : 1.;
    }
    #endif
  #endif
` + C.shadowmap_pars_fragment.slice(end);
  // materials lit per vertex (ground, walls, buildings)
  patch('shadowmask_pars_fragment', '#if NUM_DIR_LIGHT_SHADOWS > 0', '#if NUM_DIR_LIGHT_SHADOWS > 2\n\n\tshadow *= receiveShadow ? csmShadow() : 1.0;\n\n\t#elif NUM_DIR_LIGHT_SHADOWS > 0');
  // materials lit per pixel (road, paint, rocks): light once, by the sun, with the cascades' shadow
  patch('lights_fragment_begin', '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', `#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 2

	DirectionalLight directionalLight = directionalLights[ 0 ];
	getDirectionalDirectLightIrradiance( directionalLight, geometry, directLight );
	directLight.color *= all( bvec2( directLight.visible, receiveShadow ) ) ? csmShadow() : 1.0;
	RE_Direct( directLight, geometry, material, reflectedLight );

#elif ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )`);
}
{ // the fast version of every shiny material: sky light from a formula instead of the blurred sky picture
  { const k = 'lights_physical_pars_fragment', line = 'reflectedLight.directSpecular += ( 1.0 - clearcoatDHR ) * irradiance * BRDF_Specular_GGX( directLight, geometry.viewDir, geometry.normal, material.specularColor, material.specularRoughness);', C = THREE.ShaderChunk; if (C[k].includes(line)) C[k] = C[k].replace(line, `#ifdef FAST\n\t\tif ( material.specularRoughness < .55 )\n\t\t#endif\n\t\t${line}`); else console.warn('fast shine patch does not fit'); } // matte things have no visible shine
  const C = THREE.ShaderChunk, sky = 'vec3 fastSky(vec3 d) { return mix(vec3(.3, .28, .25), vec3(.62, .7, .8), smoothstep(-.35, .45, d.y)); }\n';
  C.envmap_physical_pars_fragment = `#if defined( USE_ENVMAP ) && defined( FAST )
	${sky}	vec3 getLightProbeIndirectIrradiance( const in GeometricContext geometry, const in int maxMIPLevel ) { return PI * fastSky(inverseTransformDirection(geometry.normal, viewMatrix)) * envMapIntensity; }
	vec3 getLightProbeIndirectRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in int maxMIPLevel ) { return fastSky(inverseTransformDirection(reflect(-viewDir, normal), viewMatrix)) * envMapIntensity; }
#else
${C.envmap_physical_pars_fragment}
#endif`;
}
class Cascades {
  constructor(scene, sun, size) {
    this.every = [1, 2, 5]; this.lights = CASCADES.map((c, i) => {
      const l = i ? new THREE.DirectionalLight('#000', 0) : sun, s = l.shadow, texel = c.r * 2 / size, depth = c.r + 115; l.castShadow = true; s.mapSize.set(size, size);
      Object.assign(s.camera, { left: -c.r, right: c.r, top: c.r, bottom: -c.r, near: 1, far: depth + c.r + 70 }); s.camera.updateProjectionMatrix(); s.bias = -(.012 + texel * .9) / s.camera.far; s.normalBias = .012 + texel * 1.1; // looser for coarser maps
      if (i === 2) s.camera.layers.set(2); // shadow caching: the far map holds only the world that never moves, so it is redrawn only when it has to move
      if (i) scene.add(l, l.target); return Object.assign(l, { texel, depth, at: new THREE.Vector3(1e9, 0, 0) });
    });
    this.f = new THREE.Vector3(); this.x = new THREE.Vector3(); this.y = new THREE.Vector3(); this.p = new THREE.Vector3(); this.n = 0;
  }
  resize(size) { this.lights.forEach((l, i) => { const s = l.shadow, r = CASCADES[i].r; if (s.mapSize.x === size) return; s.mapSize.set(size, size); s.map?.dispose(); s.map = null; l.texel = r * 2 / size; s.bias = -(.012 + l.texel * .9) / s.camera.far; s.normalBias = .012 + l.texel * 1.1; }); }
  // dir: unit vector toward the sun. The wider maps are redrawn every second and fifth picture unless `all`
  follow(cam, dir, all) {
    const { f, x, y, p } = this; cam.getWorldDirection(f); f.y = 0; f.normalize(); x.set(0, 1, 0).cross(dir).normalize(); y.copy(dir).cross(x); this.n++;
    this.lights.forEach((l, i) => {
      p.copy(cam.position).addScaledVector(f, CASCADES[i].ahead); p.y -= 2; const u = p.dot(x), v = p.dot(y), t = l.texel; p.addScaledVector(x, Math.round(u / t) * t - u).addScaledVector(y, Math.round(v / t) * t - v); // move in whole texels, or edges crawl
      const s = l.shadow; if (i) { s.autoUpdate = all || !s.map || (i === 1 ? this.n % this.every[1] === 0 || p.distanceTo(l.at) > 9 : p.distanceTo(l.at) > 24); if (!s.autoUpdate) return; }
      l.at.copy(p); l.target.position.copy(p); l.position.copy(p).addScaledVector(dir, l.depth);
    });
  }
}
