// Luxury cars: parked by the tower, on the road, and one arriving through the gate.
import * as THREE from 'three';

export const CAR = {bmw_m4: 'BMW M4', audi_a7: 'Audi A7', audi_rs5: 'Audi RS5', mercedes_s: 'Mercedes S-Class', mercedes_e: 'Mercedes E-Class', mercedes_eqe: 'Mercedes EQE', mercedes_g: 'Mercedes G-Class', range_rover: 'Range Rover Sport', rolls_ghost: 'Rolls-Royce Ghost'};
export async function buildCars({scene, parse, bytes, touch, gate}) {
  const info = await (await fetch('assets/cars/cars.json')).json(), drive = await (await fetch('assets/drive.json')).json();
  const swap = touch ? {audi_a7: 'audi_rs5', mercedes_e: 'mercedes_s'} : {}, sw = k => swap[k] || k; // phones carry seven light models instead of eighteen
  const all = Object.keys(info), names = all.filter(k => !swap[k]), P = drive.p, FPS = drive.fps;
  const mat = touch ? new THREE.MeshStandardMaterial({roughness: 1, metalness: 1, envMapIntensity: 1.3}) : new THREE.MeshPhysicalMaterial({roughness: 1, metalness: 1, clearcoat: .8, clearcoatRoughness: .05, envMapIntensity: 1.15});
  mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 wq = vec4( transformed, 1. );\n #ifdef USE_INSTANCING\n wq = instanceMatrix * wq;\n #endif\n vW = ( modelMatrix * wq ).xyz;'); // colour, roughness and metal travel per vertex, so each car is a single draw
    s.vertexShader = 'varying vec3 vW; attribute vec4 _col; varying vec3 vC; varying vec2 vRM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vC = _col.rgb * _col.rgb; vRM = uv;');
    s.fragmentShader = 'varying vec3 vW; varying vec3 vC; varying vec2 vRM;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vC;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max( vRM.x, .05 );').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n float roof = smoothstep( -17., -21., vW.z ) * step( -12.4, vW.x ) * step( vW.x, 34.4 ) * step( -46.4, vW.z ); reflectedLight.indirectDiffuse *= 1. - roof * .62; reflectedLight.indirectSpecular *= 1. - roof * .5;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y * .85;');
  };
  // where each one stands: [model, x, z, heading]; heading 0 points along +x
  const plaza = [['rolls_ghost', -6.3, .8, Math.PI], ['range_rover', -6.3, 4, Math.PI], ['audi_a7', 28.2, .8, 0], ['mercedes_g', 28.2, 4, 0], ['bmw_m4', -110.5, 3, Math.PI], ['mercedes_e', -110.5, 6.4, Math.PI], ['range_rover', -78, 3, 0], ['mercedes_s', -78, 6.4, 0]];
  const parked = [...plaza.map(p => [...p, .06]), ...(await (await fetch('assets/cars/parked.json')).json()).map(p => [...p, .14])].map(p => [sw(p[0]), ...p.slice(1)]);
  const traffic = Array.from({length: touch ? 6 : 12}, (_, i) => ({k: sw(all[(i * 4 + 1) % 9]), x: -420 + i * 73 % 860, z: i % 2 ? 73.4 : 76.4, v: -(8 + i * 37 % 40 / 10), dir: Math.PI}));
  const guests = ['bmw_m4', 'mercedes_s', 'audi_a7', 'rolls_ghost', 'mercedes_eqe', 'audi_rs5', 'range_rover'].map(sw);
  const cars = {}, root = new THREE.Group(); scene.add(root);
  // two weights of every car: the light one stands in beyond a few metres
  await Promise.all(names.flatMap(k => touch ? [[k, 'low/']] : [[k, ''], [k + '~', /^(audi_a7|mercedes_e)$/.test(k) ? '' : 'low/']]).map(async ([key, dir]) => {
    const k = key.replace('~', ''), g = await parse(await bytes(`assets/cars/${dir}${k}.glb`, false)), geo = {}; g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (!o.isMesh) return; const s = o.geometry, n = s.attributes.position.count, q = new THREE.BufferGeometry(); for (const [a, z] of [['position', 3], ['normal', 3], ['uv', 2]]) { const f = new Float32Array(n * z); for (let i = 0; i < n; i++) for (let c = 0; c < z; c++) f[i * z + c] = s.attributes[a].getComponent(i, c); q.setAttribute(a, new THREE.BufferAttribute(f, z)); } q.setAttribute('_col', s.attributes._col); q.setIndex(s.index); q.applyMatrix4(o.matrixWorld); geo[/wheel/.test(o.name + (o.parent?.name || '')) ? 'w' : 'b'] = q; });
    const n = parked.filter(p => p[0] === k).length + traffic.filter(t => t.k === k).length + 1, body = new THREE.InstancedMesh(geo.b, mat, n), wheel = new THREE.InstancedMesh(geo.w, mat, n * 4);
    body.castShadow = wheel.castShadow = true; body.frustumCulled = wheel.frustumCulled = false; root.add(body, wheel); cars[key] = {body, wheel, w: info[k].w, r: info[k].r, n};
  }));
  const M = new THREE.Matrix4(), W = new THREE.Matrix4(), L = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), NONE = new THREE.Vector3(1e-4, 1e-4, 1e-4), slot = {}, eye = new THREE.Vector3();
  function place(k, x, z, yaw, dist, y = .1, show = true) {
    if (Math.hypot(x - eye.x, z - eye.z) > 15 || eye.y > 12) k += touch ? '' : '~'; const c = cars[k], i = slot[k]++; M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, yaw, 0)), show ? ONE : NONE); c.body.setMatrixAt(i, M);
    c.w.forEach((p, j) => { E.set(0, p[1] < 0 ? Math.PI : 0, 0); L.compose(V.set(p[0], p[2], -p[1]), Q.setFromEuler(E), ONE); const s = dist / c.r * (p[1] < 0 ? 1 : -1); W.makeRotationZ(s); W.premultiply(L).premultiply(M); c.wheel.setMatrixAt(i * 4 + j, W); });
  }
  let t = Math.max(0, drive.gate - 7), who = 0, roll = 0;
  const cross = P.map((p, i) => i && (P[i - 1][1] - 60) * (p[1] - 60) <= 0 ? p[3] : 0).filter(Boolean), sIn = cross[0], sOut = cross[1];
  const api = {
    gateCall: false, parked,
    at: new THREE.Vector3(), get guest() { return guests[who]; }, set time(v) { t = v; }, get time() { return t; }, drive,
    list: [], // what can be clicked right now: [model, x, z, heading, moving]
    tick(dt, cam, near) {
      for (const k in cars) slot[k] = 0; api.list.length = 0; eye.copy(cam.position);
      const cx = cam.position.x, cz = cam.position.z, low = cam.position.y < 26;
      parked.forEach(([k, x, z, a, y], i) => { const under = i >= plaza.length, d = Math.hypot(x - cx, z - cz); if (touch && near && (eye.y > 12 ? under || d > 75 : d > 48)) return; if (near ? d > 75 : under && !(low && d < 90)) return; place(k, x, z, a, 0, y); api.list.push([k, x, z, a, false]); });
      roll += dt;
      for (const c of traffic) { c.x += c.v * dt; if (c.x < -440) c.x += 880; if (Math.abs(c.x - cx) < 260) { place(c.k, c.x, c.z, c.dir, Math.abs(c.v) * roll); api.list.push([c.k, c.x, c.z, c.dir, true]); } }
      t += dt; if (t >= (P.length - 2) / FPS) { t = 0; who = (who + 1) % guests.length; }
      const f = t * FPS, i = Math.floor(f), u = f - i, a = P[i], b = P[i + 1], s = q => a[q] + (b[q] - a[q]) * u;
      const guest = guests[who]; place(guest, s(0), s(1), s(2), s(3), .13); api.at.set(s(0), 1, s(1)); api.list.push([guest, s(0), s(1), s(2), true, 'guest']);
      api.gateCall = (s(3) > sIn - 26 && s(3) < sIn + 10) || (s(3) > sOut - 17 && s(3) < sOut + 9);
      for (const k in cars) { cars[k].body.count = slot[k]; cars[k].wheel.count = slot[k] * 4; cars[k].body.instanceMatrix.needsUpdate = cars[k].wheel.instanceMatrix.needsUpdate = true; }
    }
  };
  return api;
}
