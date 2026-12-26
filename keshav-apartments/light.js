// Interior materials: light comes from a path-traced bake (lightmap or per vertex),
// split into daylight and lamps so both can be switched live. Reflections come from room probes.
import * as THREE from 'three';
export const shared = {sun: {value: 1}, lamp: {value: 1}, lmD: {value: null}, lmN: {value: null}, rng: {value: new THREE.Vector2(4, 2.5)}, y: {value: 0}, sky: {value: 1}, probes: null, skyEnv: null, boxes: []};

const C = THREE.ShaderChunk;
const noDirect = C.lights_fragment_begin.replace(/#if \( NUM_(POINT|SPOT|DIR|RECT_AREA|HEMI)_LIGHTS > 0 \)/g, '#if ( 0 > 0 )');
const envPars = C.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );', `reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
  { vec3 a = ( uBoxA - vWP ) / reflectVec, b = ( uBoxB - vWP ) / reflectVec; vec3 m = max( a, b ); float d = min( min( m.x, m.y ), m.z ); reflectVec = normalize( vWP + reflectVec * max( d, 0. ) - uBoxC ); }`);
const maps = C.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '');

import {PALETTE} from './facade.js?v=3';
export function interiorMaterial(src, mk, room, light, set = {D: shared.lmD, N: shared.lmN}) {
  const m = new THREE.MeshStandardMaterial();
  for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap']) m[k] = src[k] || null;
  m.color.copy(src.color); m.roughness = src.roughness; m.metalness = src.metalness; if (src.normalScale) m.normalScale.copy(src.normalScale);
  m.side = src.side; m.opacity = src.opacity; m.transparent = src.transparent; m.alphaTest = src.alphaTest; m.name = mk; m.dithering = true;
  for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8;
  if (PALETTE[mk]) m.color.set(PALETTE[mk]); if (mk === 'panel') { m.color.set(0xffffff); }
  const plant = /plant/.test(mk); if (plant) { m.alphaTest = .4; m.transparent = false; m.side = THREE.DoubleSide; }
  if (mk === 'sheer') { m.transparent = true; m.opacity = .55; m.depthWrite = false; m.side = THREE.DoubleSide; }
  if (mk === 'steel') { m.roughness = .32; m.color.set(0x9a9a9c); }
  if (/^floor_(marble|foyer)/.test(mk)) m.roughness = .11;
  const glow = mk === 'led' ? 5 : mk === 'led_strip' ? 3 : mk === 'panel' ? 3.4 : /B07376VCCS/.test(mk) ? 1.1 : /B07HKCRWJH|B07B4SC6SS/.test(mk) ? .5 : /B07374|B073772|B07QHJZLR9|B075X2FW6F|B0824FBQF3|B07MF1RQV5/.test(mk) ? .55 : 0;
  const box = shared.probes[room]?.box;
  const A = {value: new THREE.Vector3(-1e4, -1e4, -1e4)}, B = {value: new THREE.Vector3(1e4, 1e4, 1e4)}, Q = {value: new THREE.Vector3()};
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {uSun: shared.sun, uLamp: shared.lamp, uLD: set.D, uLN: set.N, uRng: shared.rng, uBoxA: A, uBoxB: B, uBoxC: Q});
    const vin = light === 'lm' ? 'attribute vec2 aLM; varying vec2 vLM;' : light === 'vl' ? 'attribute vec4 aLD; attribute vec4 aLN; varying vec3 vLD; varying vec3 vLN;' : '';
    s.vertexShader = vin + 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wpA = vec4( transformed, 1. );
      #ifdef USE_INSTANCING
        wpA = instanceMatrix * wpA;
      #endif
      vWP = ( modelMatrix * wpA ).xyz;` + (light === 'lm' ? 'vLM = aLM;' : light === 'vl' ? 'vLD = aLD.rgb; vLN = aLN.rgb;' : ''));
    const read = light === 'lm' ? 'vec3 D = texture2D( uLD, vLM ).rgb * uRng.x, N = texture2D( uLN, vLM ).rgb * uRng.y;'
      : light === 'vl' ? 'vec3 D = vLD * vLD * uRng.x, N = vLN * vLN * uRng.y;' : '';
    let f = 'uniform float uSun, uLamp; uniform sampler2D uLD, uLN; uniform vec2 uRng; uniform vec3 uBoxA, uBoxB, uBoxC; varying vec3 vWP;'
      + (light === 'lm' ? 'varying vec2 vLM;' : light === 'vl' ? 'varying vec3 vLD; varying vec3 vLN;' : '') + '\n' + s.fragmentShader;
    f = f.replace('#include <envmap_physical_pars_fragment>', envPars).replace('#include <lights_fragment_begin>', noDirect);
    f = f.replace('#include <lights_fragment_maps>', light === 'env' ? C.lights_fragment_maps : maps + `
      ${read}
      vec3 GI = max( D - N, 0. ) * uSun + N * uLamp;
      irradiance += GI * PI;
      ${/^(gold|chrome|steel|mirror2)$/.test(mk) ? 'radiance *= .25 + .75 * max( uSun, uLamp );' : 'radiance *= smoothstep( 0., .22, dot( GI, vec3( .333 ) ) ) * .8 + .2 * smoothstep( 0., .05, dot( GI, vec3( .333 ) ) );'}`);
    if (glow) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += ${/^led/.test(mk) ? 'vec3( 1., .84, .62 )' : mk === 'panel' ? 'vec3( 1., .96, .90 )' : 'smoothstep( .55, .9, min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) * 1.12 ) ) * vec3( 1., .80, .56 )'} * uLamp * ${glow.toFixed(2)};`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => light + '|' + (glow || /^(gold|chrome|steel|mirror2)$/.test(mk) ? mk : '');
  if (box) shared.boxes.push(() => { const fixed = box.length > 4, y = fixed ? box[4] : shared.y.value; A.value.set(box[0], y, box[2]); B.value.set(box[1], fixed ? box[5] : y + 3.0, box[3]); Q.value.set((box[0] + box[1]) / 2, y + 1.55, (box[2] + box[3]) / 2); });
  if (room === 'ext') { m.envMap = shared.skyEnv; m.envMapIntensity = /^(floor|counter|onyx)/.test(mk) ? .1 : .35; } else shared.probes[room]?.mats.push(m);
  return m;
}

export function glassMaterial(mk, room, outside) {
  if (mk === 'water') return new THREE.MeshStandardMaterial({color: 0x9fd0d2, transparent: true, opacity: .45, roughness: .05, envMap: shared.skyEnv, envMapIntensity: .3, depthWrite: false});
  const m = new THREE.MeshStandardMaterial({color: 0x10201f, roughness: .03, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, envMap: shared.skyEnv, envMapIntensity: outside ? 1 : .55});
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', noDirect).replace('#include <opaque_fragment>', `
      float fr = pow( 1. - abs( dot( normalize( vViewPosition ), normal ) ), 3.5 );
      diffuseColor.a = ${outside ? '.10 + .62 * fr' : '.035 + .42 * fr'};
      outgoingLight = reflectedLight.indirectSpecular * ${outside ? '7. / ( 1. + 9. * fr )' : '5. / ( 1. + 7. * fr )'} + vec3( .01, .02, .02 );
      #include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'glass' + outside;
  return m;
}
