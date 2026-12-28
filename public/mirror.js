// Live reflections. The world around the car being followed is filmed into a cube map a few
// faces at a time, and paint and glass mirror it. Each mirror has two cubes: one on show while
// the other is being filmed, so half-finished pictures never appear and a cube never reads itself.
'use strict';
const MIRROR = { value: null }; // the cube currently on show, shared by every car material
class Mirror {
  constructor(size) {
    this.rt = [0, 1].map(() => new THREE.WebGLCubeRenderTarget(size, { format: THREE.RGBFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
    this.show = 0; this.face = 0; this.car = null;
    this.cams = [[1, 0, 0, -1, 0], [-1, 0, 0, -1, 0], [0, 1, 0, 0, 1], [0, -1, 0, 0, -1], [0, 0, 1, -1, 0], [0, 0, -1, -1, 0]].map(([x, y, z, uy, uz]) => {
      const c = new THREE.PerspectiveCamera(90, 1, .3, 1500); c.up.set(0, uy, uz); c.lookAt(x, y, z); c.updateProjectionMatrix(); c.updateMatrixWorld(); return c; });
  }
  get texture() { return this.rt[this.show].texture; }
  film(renderer, scene, car, faces, hide) {
    if (this.car !== car) { this.car = car; this.face = 0; faces = 6; } // a cut: refilm everything at once
    const rt = this.rt[1 - this.show], was = hide.map(o => o.visible), own = car.mesh.visible, auto = renderer.shadowMap.autoUpdate;
    hide.forEach(o => { o.visible = false; }); car.mesh.visible = false; renderer.shadowMap.autoUpdate = false; MIRROR.value = this.texture; const deep = POM.on.value, road = POM.road.value; POM.on.value = POM.road.value = 0;
    for (; faces > 0; faces--) {
      const cam = this.cams[this.face]; cam.position.set(car.x, car.y + .85, car.z); cam.updateMatrixWorld();
      rt.texture.generateMipmaps = this.face === 5; renderer.setRenderTarget(rt, this.face); renderer.clear(); renderer.render(scene, cam);
      if (++this.face === 6) { this.face = 0; this.show = 1 - this.show; break; }
    }
    renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = auto; POM.on.value = deep; POM.road.value = road; car.mesh.visible = own; hide.forEach((o, i) => { o.visible = was[i]; });
  }
}
const CALM = { value: 1 }; // turned down in super nitro, so the racing world doesn't swim over the paint
// Adds the mirror to a car material: `base` is how much it reflects face on; edges always reflect more
function mirrored(mat, base, edge, flakes = false) {
  const before = mat.onBeforeCompile;
  mat.onBeforeCompile = s => {
    before.call(mat, s); s.uniforms.mirrorMap = MIRROR; s.uniforms.mirrorBase = { value: base }; s.uniforms.mirrorEdge = { value: edge }; s.uniforms.mirrorCalm = CALM;
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform samplerCube mirrorMap; uniform float mirrorBase; uniform float mirrorEdge; uniform float mirrorCalm;\nvoid main() {')
      .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `
        float facing = saturate(dot(geometryNormal, geometry.viewDir)), amount = (mirrorBase + (mirrorEdge - mirrorBase) * pow(1. - facing, 4.)) * mirrorCalm;
        vec3 ray = inverseTransformDirection(reflect(-geometry.viewDir, geometryNormal), viewMatrix);
        vec3 seen = textureCube(mirrorMap, ray).rgb; float hot = dot(seen, vec3(.33)); seen *= 1. + smoothstep(.72, 1., hot) * .9; // the picture cannot store sun and bright cloud: put the punch back
        outgoingLight = mix(outgoingLight, seen, amount);
        ${flakes ? `{
          vec3 n1 = normalize(smoothN + 0.8 * fa.xyz); vec3 n2 = normalize(smoothN + 0.8 * fb.xyz);
          vec3 ray1 = inverseTransformDirection(reflect(-geometry.viewDir, n1), viewMatrix); vec3 ray2 = inverseTransformDirection(reflect(-geometry.viewDir, n2), viewMatrix);
          float l1 = dot(textureCube(mirrorMap, ray1).rgb, vec3(.33)), l2 = dot(textureCube(mirrorMap, ray2).rgb, vec3(.33));
          outgoingLight += flakeTint * (pow(l1, 5.) * fa.w * smoothstep(-.2, .7, fa.x) + pow(l2, 5.) * fb.w * smoothstep(-.2, .7, fb.x)) * .42 * mirrorCalm; }` : ''}
        gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
  };
  mat.customProgramCacheKey = () => 'mirror' + (mat.userData.key || '') + base + !!mat.vertexColors; // its own program, apart from plain materials
  return mat;
}
