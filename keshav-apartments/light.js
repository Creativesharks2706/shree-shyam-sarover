// Interior materials: light comes from a path-traced bake (lightmap or per vertex),
// split into daylight and lamps so both can be switched live. Everything indoors is drawn by one small
// family of shaders that do no lighting sums of their own, so rooms open without a stall on any phone.
import * as THREE from 'three';
export const shared = {sun: {value: 1}, lamp: {value: 1}, glow: {value: 1}, lmD: {value: null}, lmN: {value: null}, rng: {value: new THREE.Vector2(4, 2.5)}, y: {value: 0}, sky: {value: 1}, probes: null, skyEnv: null, boxes: [], env: {value: null}, skyTex: {value: null}, skyGain: {value: 1}, skyTurn: {value: 0}};

const PALETTE = {ext: 0xcdb592, ext_dark: 0x3a2c22, ext_stone: 0xf0dcb8, club_ext: 0xcdb592, club_dark: 0x35281f};
const dot1 = () => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
export const WHITE = dot1();

const VERT = `varying vec3 vWP, vNW;
#include <common>`;
const normalsAlways = v => v.replace('#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )', '#if 1')
  .replace('#include <project_vertex>', `#include <project_vertex>
  vNW = ( vec4( transformedNormal, 0. ) * viewMatrix ).xyz;
  vec4 wpA = vec4( transformed, 1. );
  #ifdef USE_INSTANCING
    wpA = instanceMatrix * wpA;
  #endif
  vWP = ( modelMatrix * wpA ).xyz;`);
const ROOM = `uniform sampler2D uEnv; uniform vec3 uBoxA, uBoxB, uBoxC;
vec3 roomLook( vec3 R, float lod ) { // the picture of a furnished room, bent to the walls of this one
  vec3 a = ( uBoxA - vWP ) / R, b = ( uBoxB - vWP ) / R, m = max( a, b ); float d = clamp( min( min( m.x, m.y ), m.z ), 0., 60. );
  vec3 q = normalize( vWP + R * d - uBoxC ); vec3 c = textureLod( uEnv, vec2( atan( q.z, q.x ) * .15915494 + .5, asin( clamp( q.y, -1., 1. ) ) * .31830989 + .5 ), lod ).rgb; return c * 2.;
}`;

export function interiorMaterial(src, mk, room, light, set = {D: shared.lmD, N: shared.lmN}) {
  const metal = /^(gold|chrome|steel|mirror2?)$/.test(mk) || src.metalness > .7 && !src.metalnessMap, person = mk === 'person', rough = /^floor_(marble|foyer)/.test(mk) ? .1 : mk === 'steel' ? .32 : src.roughness;
  const shine = !person && (metal || rough < .42 && !src.roughnessMap || /^(floor_(marble|foyer|kitchen)|counter|onyx|blackglass|lacquer|blackmarble|wall_marble)/.test(mk));
  const m = new THREE.MeshBasicMaterial({map: src.map || WHITE}); m.color.copy(src.color); m.name = mk; m.dithering = false;
  m.side = src.side; m.opacity = src.opacity; m.transparent = src.transparent; m.alphaTest = src.alphaTest;
  if (m.map.anisotropy > 4) m.map.anisotropy = 4;
  if (PALETTE[mk]) m.color.set(PALETTE[mk]); if (mk === 'panel') m.color.set(0xffffff); if (mk === 'steel') m.color.set(0x9a9a9c);
  if (/plant/.test(mk)) { m.alphaTest = .4; m.transparent = false; m.side = THREE.DoubleSide; }
  if (mk === 'sheer') { m.transparent = true; m.opacity = .55; m.depthWrite = false; m.side = THREE.DoubleSide; m.forceSinglePass = true; }
  const glow = mk === 'led' ? 5 : mk === 'led_strip' ? 3 : mk === 'panel' ? 3.4 : /B07376VCCS/.test(mk) ? 1.1 : /B07HKCRWJH|B07B4SC6SS/.test(mk) ? .5 : /B07374|B073772|B07QHJZLR9|B075X2FW6F|B0824FBQF3|B07MF1RQV5/.test(mk) ? .55 : 0;
  const all = /^led|^panel/.test(mk), gc = /^led/.test(mk) ? [1, .84, .62] : mk === 'panel' ? [1, .96, .9] : [1, .8, .56];
  const box = shared.probes[room]?.box, A = {value: new THREE.Vector3(-30, -30, -30)}, B = {value: new THREE.Vector3(30, 30, 30)}, Q = {value: new THREE.Vector3()};
  const U = {uGlow: {value: new THREE.Vector4(gc[0] * glow, gc[1] * glow, gc[2] * glow, all ? 1 : 0)}, uSpec: {value: new THREE.Vector3(metal ? 1 : 0, Math.min(6, Math.max(metal ? 3.6 : 4.4, rough * 7.5)), 1 - rough)}};
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {uSun: shared.sun, uLamp: shared.lamp, uLit: shared.glow, uLD: set.D, uLN: set.N, uRng: shared.rng, uEnv: shared.env, uBoxA: A, uBoxB: B, uBoxC: Q}, U);
    const vin = light === 'lm' ? 'attribute vec2 aLM; varying vec2 vLM;\n' : light === 'vl' ? 'attribute vec4 aLD; attribute vec4 aLN; varying vec3 vLD, vLN;\n' : '';
    s.vertexShader = vin + normalsAlways(s.vertexShader.replace('#include <common>', VERT)).replace('#include <fog_vertex>', '#include <fog_vertex>\n' + (light === 'lm' ? 'vLM = aLM;' : light === 'vl' ? 'vLD = aLD.rgb; vLN = aLN.rgb;' : ''));
    const read = light === 'lm' ? 'vec3 D = texture2D( uLD, vLM ).rgb * uRng.x, N = texture2D( uLN, vLM ).rgb * uRng.y; vec3 GI = max( D - N, 0. ) * uSun + N * uLamp;'
      : light === 'vl' ? 'vec3 D = vLD * vLD * uRng.x, N = vLN * vLN * uRng.y; vec3 GI = max( D - N, 0. ) * uSun + N * uLamp;'
      : 'float up = nW.y * .5 + .5, side = max( 0., dot( nW, vec3( .25, .2, .94 ) ) ); vec3 GI = ( vec3( .30, .29, .28 ) + vec3( .34, .33, .31 ) * up + vec3( .52, .49, .44 ) * side ) * uSun + ( vec3( .17, .145, .11 ) + vec3( .26, .22, .165 ) * up ) * uLamp;';
    s.fragmentShader = 'uniform float uSun, uLamp, uLit; uniform sampler2D uLD, uLN; uniform vec2 uRng; uniform vec4 uGlow; uniform vec3 uSpec; varying vec3 vWP, vNW;\n' + (light === 'lm' ? 'varying vec2 vLM;\n' : light === 'vl' ? 'varying vec3 vLD, vLN;\n' : '') + (shine ? ROOM : '') + '\n'
      + s.fragmentShader.replace('reflectedLight.indirectDiffuse *= diffuseColor.rgb;', `vec3 eyeW = normalize( cameraPosition - vWP ), nW = normalize( vNW ); if ( dot( nW, eyeW ) < 0. ) nW = - nW;
      ${read}
      vec3 lit = diffuseColor.rgb * GI;
      ${shine ? `float nv = max( dot( nW, eyeW ), 0. ), lum = dot( GI, vec3( .333 ) ), fr = pow( 1. - nv, 5. ); vec3 F = mix( vec3( .04 + .8 * fr * uSpec.z ), diffuseColor.rgb, uSpec.x );
      lit = lit * ( 1. - uSpec.x ) + roomLook( reflect( - eyeW, nW ), uSpec.y ) * F * mix( smoothstep( 0., .22, lum ) * .8 + .2 * smoothstep( 0., .05, lum ), .25 + .75 * max( uSun, uLamp ), uSpec.x );` : ''}
      float hot = mix( smoothstep( .55, .9, min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) * 1.12 ) ), 1., uGlow.w );
      reflectedLight.indirectDiffuse = lit + uGlow.rgb * hot * uLit;`);
  };
  m.customProgramCacheKey = () => 'in' + light + (shine ? 1 : 0);
  if (box) shared.boxes.push(() => { const fixed = box.length > 4, y = fixed ? box[4] : shared.y.value; A.value.set(box[0], y, box[2]); B.value.set(box[1], fixed ? box[5] : y + 3.0, box[3]); Q.value.set((box[0] + box[1]) / 2, y + 1.55, (box[2] + box[3]) / 2); });
  return m;
}

export function glassMaterial(mk, room, outside) {
  if (mk === 'water') return new THREE.MeshBasicMaterial({color: 0xa9cfd2, map: WHITE, transparent: true, opacity: .32, depthWrite: false});
  const m = new THREE.MeshBasicMaterial({color: 0xffffff, map: WHITE, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true});
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {uSky: shared.skyTex, uSkyG: shared.skyGain, uSkyR: shared.skyTurn});
    s.vertexShader = normalsAlways(s.vertexShader.replace('#include <common>', VERT));
    s.fragmentShader = 'uniform sampler2D uSky; uniform float uSkyG, uSkyR; varying vec3 vWP, vNW;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 eyeW = normalize( cameraPosition - vWP ), nW = normalize( vNW ); if ( dot( nW, eyeW ) < 0. ) nW = - nW;
      float fr = pow( 1. - abs( dot( nW, eyeW ) ), 3.5 ); vec3 R = reflect( - eyeW, nW );
      vec3 sk = textureLod( uSky, vec2( atan( R.z, R.x ) * .15915494 + .5 + uSkyR, asin( clamp( R.y, -.1, 1. ) ) * .31830989 + .5 ), 2. ).rgb * uSkyG;
      diffuseColor.a = ${outside ? '.10 + .62 * fr' : '.035 + .42 * fr'}; outgoingLight = sk * ${outside ? '.42' : '.30'} + vec3( .01, .02, .02 );
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'glass' + outside;
  return m;
}

// sunlit things outdoors: one plain material, always with a picture so that they all share the same shader
export function outdoor(o = {}) {
  const {roughness, metalness, envMapIntensity, normalMap, roughnessMap, metalnessMap, ...k} = o; return new THREE.MeshLambertMaterial({...k, map: k.map || WHITE});
}
