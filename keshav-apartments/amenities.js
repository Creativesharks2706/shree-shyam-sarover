// Entrance lobby, gym, games room and covered parking: baked light, room reflections, places to visit.
import * as THREE from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
export const Y0 = .13;
// name, walk-in spot, what to face, footprint for clicking on it from outside
export const PLACES = [
  {id: 'gate', name: 'Entrance gate', at: [13.4, 44.6], look: [9, 60], box: [2, 20, 56, 62, 9]},
  {id: 'lobby', name: 'Entrance lobby', at: [11, 10.8], look: [11.4, 2], box: [3, 19, 11.5, 21.5, 4]},
  {id: 'parking', name: 'Car parking', at: [31.4, -20.4], look: [6, -36], box: [-12.4, 34.4, -46.4, -17.6, 3.8]},
  {id: 'garden', name: 'Garden', at: [-9.6, 41], look: [-29, 41], box: [-52, -6, 26, 57, 2.2]},
  {id: 'pool', name: 'Swimming pool', at: [47.6, 30.4], look: [48, 10], box: [37, 59, 8, 32, 1]},
  {id: 'gym', name: 'Gym', at: [44, -6], look: [43.4, -18], box: [36.6, 51, -20.4, -1.4, 4.2]},
  {id: 'games', name: 'Table tennis and games', at: [58.5, -6], look: [55.6, -14], box: [51, 66.4, -20.4, -1.4, 4.2]},
  {id: 'shops', name: 'Shops', at: [-22.5, -5.5], look: [-34, -15], pitch: .1, box: [-48.4, -17.6, -21.4, -6.2, 4.8]},
  {id: 'kids', name: 'Kids play area', at: [-17.6, 14.6], look: [-34, 5], box: [-51, -16, -5, 21, 3.4]},
  {id: 'court', name: 'Basketball court', at: [41.5, 50.4], look: [60, 42.5], box: [38, 66, 38, 53, 3]}];
export const areaAt = (x, z) => x > 3 && x < 19 && z > 1.6 && z < 11.6 ? 'lob' : x > 37 && x < 51 && z > -20 && z < -5 ? 'gym' : x > 51 && x < 66 && z > -20 && z < -5 ? 'games' : x > -12.2 && x < 34.2 && z > -46.2 && z < -17.8 ? 'park' : null;
const IN = {lob: 'Entrance lobby', gym: 'Gym', games: 'Games room', park: 'Car parking'};
export function areaName(x, z) { const a = areaAt(x, z); if (a) return IN[a]; for (const p of PLACES) { const [a0, a1, b0, b1] = p.box; if (x > a0 - 1 && x < a1 + 1 && z > b0 - 1 && z < b1 + 1) return p.name; } return z > 25 && x > -4 && x < 26 ? 'Driveway' : 'Keshav Apartments'; }

export async function buildAmenities({scene, parse, bytes, tex, plan, rooms, shared, interiorMaterial, glassMaterial, prepGeometry, touch, tvMats, board}) {
  const am = await (await fetch('assets/plan_am.json')).json(), g = new THREE.Group(); g.position.y = Y0; scene.add(g);
  for (const [k, b] of Object.entries(am.rooms)) rooms[k] = {mats: [], rt: null, box: [...b, Y0, Y0 + (k === 'park' ? 3.35 : k === 'lob' ? 3.9 : 3.66)]};
  const set = {D: {value: null}, N: {value: null}}, [d, n, buf] = await Promise.all([tex('am_day.webp'), tex('am_night.webp'), bytes('assets/amen.glb', false)]);
  for (const [t, u] of [[d, set.D], [n, set.N]]) { t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; t.needsUpdate = true; u.value = t; }
  const root = (await parse(buf)).scene; root.updateMatrixWorld(true); const list = [], pick = []; root.traverse(o => o.isMesh && list.push(o));
  for (const m of list) {
    let kind = 'I', room = 'ext', mk = m.material.name; for (let o = m; o; o = o.parent) { const q = (o.name || '').match(/^([SFVGTI])_([a-zA-Z0-9]+)_(.+)$/); if (q) { [, kind, room] = q; if (kind !== 'I') mk = q[3]; break; } }
    prepGeometry(m.geometry); m.geometry.applyMatrix4(m.matrixWorld);
    let mat; const src = m.material;
    if (kind === 'G') mat = glassMaterial(mk, room, room === 'lob' ? false : false);
    else if (kind === 'T') { mat = new THREE.MeshBasicMaterial({color: 0x050608}); mat.userData.tv = room; tvMats.push(mat); }
    else mat = interiorMaterial(src, mk, room === 'ver' ? 'ext' : room, m.geometry.getAttribute('aLM') ? 'lm' : m.geometry.getAttribute('aLD') ? 'vl' : 'env', set);
    const o = new THREE.Mesh(m.geometry, mat); o.userData = {kind, room, mk, name: mk}; if (kind === 'G') o.renderOrder = 2; g.add(o); if (kind !== 'G') pick.push(o);
  }
  // shadow only blocks for the sun
  const cast = new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false}); for (const [x0, x1, y0, y1, z0, z1] of [[-12.4, 34.4, 3.4, 3.7, -46.4, -17.6], [36.6, 66.4, 3.75, 4.1, -20.4, -1.4], [37, 66, 0, 3.7, -20.2, -19.8]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), cast); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = true; g.add(m); }
  const mirror = new Reflector(new THREE.PlaneGeometry(11.76, 2.38), {textureWidth: touch ? 512 : 1280, textureHeight: touch ? 128 : 384, clipBias: .002, color: 0xeeeeee, multisample: touch ? 0 : 4}); mirror.position.set(44.1, 1.55, -19.862); mirror.visible = false; mirror.userData = {kind: 'M', room: 'gym'}; g.add(mirror);
  return {g, pick, mirror, set};
}
