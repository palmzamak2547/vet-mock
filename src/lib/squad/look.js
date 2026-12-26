// How the buddies look: one material that reads its colours from the figure, a small room of soft lights,
// and a shadow drawn close enough to have a soft, clean edge.
import * as THREE from 'three';

// The room the figures stand in: a pale wall, lighter above, and three lamps: a warm window in front, a cool one at
// the side, a strip behind. It is worked out for each point from these few numbers. A picture of the same room made
// for reflections (PMREMGenerator) differs by 1 step in 255 on average, and takes a second where the processor draws.
const GLOW = 0.62;
const wall = (y) => 0.62 + 0.37 * y + 0.13 * Math.abs(y);
const lamp = (at, wide, high, bright, tint) => {
  const away = new THREE.Vector3(...at), facing = away.clone().sub(new THREE.Vector3(0, 0.3, 0)).normalize();
  const to = away.clone().normalize();
  // How much of the view the lamp fills, seen from the figure.
  const angle = (wide * high * facing.dot(to)) / away.lengthSq();
  return { to, angle, light: new THREE.Vector3(...tint).multiplyScalar(bright) };
};
const LAMPS = [
  lamp([2.4, 3.4, 3.2], 2.6, 2.6, 7, [1, 0.98, 0.95]),
  lamp([-4.2, 1.6, 1.4], 1.6, 3.2, 2.6, [0.88, 0.95, 1]),
  lamp([0.4, 2.8, -4.2], 3.4, 1.2, 5, [1, 0.99, 0.97]),
];

/** The light the room throws on a matt surface, from every side at once. */
function roomLight() {
  const sh = new THREE.SphericalHarmonics3(), basis = new Array(9).fill(0), d = new THREE.Vector3();
  const add = (to, light, angle) => { THREE.SphericalHarmonics3.getBasisAt(to, basis); sh.coefficients.forEach((c, k) => c.addScaledVector(light, basis[k] * angle)); };
  const n = 1200, white = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963;
    add(d.set(Math.cos(a) * r, y, Math.sin(a) * r), v.copy(white).multiplyScalar(wall(y)), (4 * Math.PI) / n);
  }
  for (const l of LAMPS) add(l.to, l.light, l.angle);
  return new THREE.LightProbe(sh, GLOW);
}

// What a surface mirrors: each lamp a soft round light, wider and paler the rougher the surface.
const num = (v) => v.toFixed(5);
const vec = (v) => `vec3(${v.toArray().map(num).join(', ')})`;
const ROOM_F = `
vec3 toyRoom(vec3 d, float rough) {
  float soft = 2.0 * rough * rough * rough * rough;
  vec3 seen = vec3(0.62 + 0.37 * d.y + 0.13 * sqrt(d.y * d.y + soft * 0.25));
${LAMPS.map(({ to, angle, light }) => `  seen += ${vec(light)} * ${num(angle / (2 * Math.PI))} / (${num(angle / (2 * Math.PI))} + soft) * exp((dot(d, ${vec(to)}) - 1.0) / (${num(angle / (2 * Math.PI))} + soft));`).join('\n')}
  return seen * ${num(GLOW)};
}`;
const MIRROR_F = `
  vec3 toyBack = reflect(-geometryViewDir, geometryNormal);
  toyBack = inverseTransformDirection(normalize(mix(toyBack, geometryNormal, material.roughness * material.roughness)), viewMatrix);
  radiance += toyRoom(toyBack, material.roughness);`;

const HEAD_V = `
attribute vec4 _base; attribute vec4 _paint; attribute vec4 _finish;
varying vec4 vBase; varying vec4 vPaint; varying vec4 vFinish;`;
const MAIN_V = `
  vBase = vec4(pow(_base.rgb, vec3(2.2)), _base.a);
  vPaint = vec4(pow(_paint.rgb, vec3(2.2)), _paint.a);
  vFinish = _finish;`;
const HEAD_F = `
varying vec4 vBase; varying vec4 vPaint; varying vec4 vFinish;
float toyInk; float toyGlow;${ROOM_F}`;
// The edge of a painted shape is a distance kept in the points, so it stays sharp at any size.
const COLOUR_F = `
  float toyEdge = max(fwidth(vPaint.a) * 0.75, 1e-4);
  toyInk = 1.0 - smoothstep(0.5 - toyEdge, 0.5 + toyEdge, vPaint.a);
  diffuseColor.rgb = mix(vBase.rgb, vPaint.rgb, toyInk);
  toyGlow = vFinish.a;`;
const ROUGH_F = `
  roughnessFactor = mix(vFinish.r, vFinish.b, toyInk);`;
// Shade in the folds takes the colour of what is around it, as it does in soft vinyl; a little light goes
// through at the edge of the lit side; short fur catches light at a grazing angle.
const LIGHT_F = `
  vec3 toyAlbedo = diffuseColor.rgb;
  float toyOpen = vBase.a;
  vec3 toyShade = max(vec3(toyOpen), ((toyOpen * (2.0404 * toyAlbedo - 0.3324) + (-4.7951 * toyAlbedo + 0.6417)) * toyOpen + (2.7552 * toyAlbedo + 0.6903)) * toyOpen);
  reflectedLight.indirectDiffuse *= toyShade;
  reflectedLight.indirectSpecular *= toyOpen;
  reflectedLight.directDiffuse *= mix(vec3(1.0), toyShade, 0.45);
  float toyFresnel = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.6);
  reflectedLight.indirectDiffuse += toyAlbedo * toyFresnel * vFinish.g * (1.0 - toyInk * 0.4) * toyOpen * 0.42;
  #if NUM_DIR_LIGHTS > 0
    float toyLit = dot(normal, directionalLights[0].direction);
    float toyWrap = saturate((toyLit + 0.45) / 1.45) - saturate(toyLit);
    reflectedLight.directDiffuse += toyAlbedo * toyAlbedo * directionalLights[0].color * toyWrap * toyOpen * 0.16;
  #endif
  // A shaded side turns warmer instead of greyer, so yellow does not go olive nor cream go dirty.
  vec3 toySum = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
  float toyBright = dot(toySum, vec3(0.2126, 0.7152, 0.0722)) / max(dot(toyAlbedo, vec3(0.2126, 0.7152, 0.0722)), 0.004);
  vec3 toyWarm = mix(vec3(1.12, 0.96, 0.92), vec3(1.0), smoothstep(0.3, 1.0, toyBright));
  reflectedLight.directDiffuse *= toyWarm;
  reflectedLight.indirectDiffuse *= toyWarm;
  totalEmissiveRadiance += toyAlbedo * toyGlow;`;

export function toyMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${HEAD_V}`).replace('#include <begin_vertex>', `#include <begin_vertex>${MAIN_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${HEAD_F}`)
      .replace('#include <color_fragment>', COLOUR_F)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>${ROUGH_F}`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>${MIRROR_F}`)
      .replace('#include <aomap_fragment>', LIGHT_F);
  };
  m.customProgramCacheKey = () => 'vetmock-toy';
  return m;
}

export function lights(scene, { shadow = 1024 } = {}) {
  const key = new THREE.DirectionalLight(0xfff9f0, 1.9);
  key.position.set(1.25, 2.3, 1.7);
  key.target.position.set(0, 0.35, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(shadow, shadow);
  // The box of the shadow is the figure's own size: at five metres a side one texel was wider than an eye.
  Object.assign(key.shadow.camera, { left: -0.85, right: 0.85, top: 0.85, bottom: -0.85, near: 0.5, far: 6 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.012;
  key.shadow.radius = 5;
  const back = new THREE.DirectionalLight(0xffffff, 1.5);
  back.position.set(-1.1, 1.7, -2);
  scene.add(key, key.target, back, roomLight());
  return { key, back };
}

/** The soft dark under the stand: without it the stand hangs in the air. Darkest at the rim, gone a little outside it. */
export function groundShade(radius, y) {
  const rings = [[0, 0.3], [radius * 0.94, 0.3], [radius * 1.03, 0.14], [radius * 1.14, 0.04], [radius * 1.3, 0]];
  const around = 48, position = [], colour = [], index = [];
  rings.forEach(([r, a], i) => {
    for (let k = 0; k <= around; k++) {
      const t = (k / around) * Math.PI * 2;
      position.push(Math.sin(t) * r, 0, Math.cos(t) * r); colour.push(0, 0, 0, a);
      if (i && k) { const at = i * (around + 1) + k, up = at - around - 1; index.push(up - 1, at - 1, at, up - 1, at, up); }
    }
  });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colour, 4));
  shape.setIndex(index);
  const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
  mesh.name = 'GroundShade';
  mesh.position.y = y;
  return mesh;
}

export function finishRenderer(renderer) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
}
