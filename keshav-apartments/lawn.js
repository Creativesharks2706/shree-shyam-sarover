// Real blades of grass around the visitor. Tufts sit on a fixed world lattice, so they stay put while you walk.
import * as THREE from 'three';
export function buildLawn({scene, mask, touch}) {
  const pos = [], col = [], nor = [], c0 = new THREE.Color(0x2c4a16), c1 = new THREE.Color(0x86ad45); let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * .23, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .05 + r() * .065, b = r() * 6.283, w = .0055, lx = Math.cos(b) * h * .45, lz = Math.sin(b) * h * .45, px = -Math.sin(b) * w, pz = Math.cos(b) * w;
    const A = [x - px, 0, z - pz], B = [x + px, 0, z + pz], C = [x + lx * .4 - px * .7, h * .62, z + lz * .4 - pz * .7], D = [x + lx * .4 + px * .7, h * .62, z + lz * .4 + pz * .7], T = [x + lx, h, z + lz];
    for (const [p, k] of [[A, 0], [B, 0], [D, .6], [A, 0], [D, .6], [C, .6], [C, .6], [D, .6], [T, 1]]) { pos.push(...p); const q = c0.clone().lerp(c1, k * (.75 + r() * .25)); col.push(q.r, q.g, q.b); nor.push(lx * .8, 1, lz * .8); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.MeshStandardMaterial({vertexColors: true, side: THREE.DoubleSide, roughness: .8, envMapIntensity: .7}); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')); };
  const N = touch ? 3200 : 9000, STEP = touch ? .36 : .27, RAD = touch ? 10 : 13.5, im = new THREE.InstancedMesh(g, m, N); im.count = 0; im.frustumCulled = false; im.receiveShadow = true; im.visible = false; scene.add(im);
  const M = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), hash = (i, j) => { const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return h - Math.floor(h); }; let lx = 1e9, lz = 1e9;
  const grass = (x, z) => { const i = Math.floor((x + 56) / .2), j = Math.floor((z + 70) / .2); if (i < 0 || j < 0 || i >= 650 || j >= 680) return false; const c = j * 650 + i; return (mask[c >> 3] >> (7 - (c & 7)) & 1) === 1; };
  return {show(v) { im.visible = v; lx = 1e9; }, tick(cam, on) {
    if (!on) { im.visible = false; return; } im.visible = true; const x = cam.position.x, z = cam.position.z; if (Math.hypot(x - lx, z - lz) < 1.2) return; lx = x; lz = z; let k = 0; const n = Math.ceil(RAD / STEP), ci = Math.round(x / STEP), cj = Math.round(z / STEP);
    for (let i = -n; i <= n && k < N; i++) for (let j = -n; j <= n && k < N; j++) { const d = Math.hypot(i, j) * STEP; if (d > RAD) continue; const a = ci + i, b = cj + j, h = hash(a, b), h2 = hash(b + 17, a - 9); const gx = (a + h - .5) * STEP, gz = (b + h2 - .5) * STEP; if (!grass(gx, gz)) continue; const f = (.8 + h * .5) * Math.min(1, (RAD - d) / 3); im.setMatrixAt(k++, M.compose(V.set(gx, 0, gz), Q.setFromAxisAngle(Y, h2 * 6.283), S.set(.9 + h2 * .4, f, .9 + h * .4))); }
    im.count = k; im.instanceMatrix.needsUpdate = true;
  }};
}
