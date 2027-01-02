// Entrance lobby, gym, games room and covered parking: baked light, room reflections, places to visit.
import * as THREE from 'three';
import {extraArea, NAMES, LAP} from './shops.js?v=10';
import {WEST_PLACES, CX} from './west.js?v=10';
import {TOWER} from './towers.js?v=10';
import {Reflector} from 'three/addons/objects/Reflector.js';
export const Y0 = .13;
// name, walk-in spot, what to face, footprint for clicking on it from outside
export const PLACES = [
  {id: 'gate', name: 'Entrance gate', at: [11, 43.6], look: [11, 60], box: [2, 20, 56, 62, 9]},
  {id: 'lobby', name: 'Tower A lobby', at: [11, 10.8], look: [11.4, 2], box: [3, 19, 11.5, 21.5, 4]},
  WEST_PLACES[0],
  {id: 'parking', name: 'Car parking', at: [31.4, -20.4], look: [6, -36], box: [-12.4, 34.4, -46.4, -17.6, 3.8]},
  {id: 'garden', name: 'Garden', at: [-9.6, 41], look: [-29, 41], box: [-52, -6, 26, 57, 2.2]},
  {id: 'pool', name: 'Swimming pool', at: [47.6, 30.4], look: [48, 10], box: [37, 59, 8, 32, 1]},
  {id: 'gym', name: 'Gym', at: [44, -6], look: [43.4, -18], box: [36.6, 51, -20.4, -1.4, 4.2]},
  {id: 'games', name: 'Table tennis and games', at: [58.5, -6], look: [55.6, -14], box: [51, 66.4, -20.4, -1.4, 4.2]},
  {id: 'shops', name: 'Shops', at: [-22.5, -5.5], look: [-34, -15], pitch: .1, box: [-48.4, -17.6, -21.4, -6.2, 4.8]},
  {id: 'clubhouse', name: 'Clubhouse', at: [49.4, -31.4], look: [45.2, -41], box: [40.3, 53, -44.6, -25.9, 5.3]},
  {id: 'hall', name: 'Party hall', at: [55.0, -31.3], look: [60.4, -42], box: [53, 65.7, -44.6, -25.9, 5.3]},
  {id: 'lawn', name: 'Party lawn', at: [-19.6, -29.6], look: [-35, -50], box: [-46.6, -18.4, -58.6, -27.6, 3.6]},
  {id: 'track', name: 'Jogging track', at: [-15.4, -28.5], look: [-15.7, -60], box: [-49.5, 67.6, -63.2, -60.8, .6]},
  {id: 'ev', name: 'EV charging', at: [-6.3, -36.8], look: [-6.0, -46], box: [-11.3, -.8, -46, -40.8, 1.2]},
  {id: 'kids', name: 'Kids play area', at: [-17.6, 14.6], look: [-34, 5], box: [-51, -16, -5, 21, 3.4]},
  {id: 'court', name: 'Basketball court', at: [41.5, 50.4], look: [60, 42.5], box: [38, 66, 38, 53, 3]}, ...WEST_PLACES.slice(1)];
export const areaAt = (x, z) => extraArea(x, z) || (x > 3 && x < 19 && z > 1.6 && z < 11.6 ? 'lob' : x > CX - 8 && x < CX + 8 && z > 1.6 && z < 11.6 ? 'lobB' : x > 37 && x < 51 && z > -20 && z < -5 ? 'gym' : x > 51 && x < 66 && z > -20 && z < -5 ? 'games' : x > -12.2 && x < 34.2 && z > -46.2 && z < -17.8 ? 'park' : null);
const IN = {lob: 'Tower A lobby', lobB: 'Tower B lobby', gym: 'Gym', games: 'Games room', park: 'Car parking', ...NAMES};
export function areaName(x, z) { const a = areaAt(x, z); if (a === 'park' && x < -.8 && z < -35) return 'EV charging'; if (a) return IN[a]; for (const p of PLACES) { const [a0, a1, b0, b1] = p.box; if (x > a0 - 1 && x < a1 + 1 && z > b0 - 1 && z < b1 + 1) return p.name; } return z > 25 && x > -4 && x < 26 ? 'Driveway' : 'Keshav Apartments'; }

export async function buildAmenities({scene, parse, bytes, tex, plan, rooms, shared, interiorMaterial, glassMaterial, prepGeometry, touch, tvMats, board}) {
  const am = await (await fetch('assets/plan_am.json')).json(), ex = await (await fetch('assets/plan_ext.json')).json(), g = new THREE.Group(); g.position.y = Y0; scene.add(g);
  for (const [k, b] of Object.entries(am.rooms)) rooms[k] = {mats: [], rt: null, box: [...b, Y0, Y0 + (k === 'park' ? 3.35 : k === 'lob' ? 3.9 : 3.66)]};
  { const b = am.rooms.lob, d = TOWER.B.dx; rooms.lobB = {mats: [], rt: null, box: [b[0] + d, b[1] + d, b[2], b[3], Y0, Y0 + 3.9]}; }
  for (const [k, b] of Object.entries(ex.rooms)) rooms[k] = {mats: [], rt: null, box: [...b, Y0, Y0 + (/^[sc][a-e]$/.test(k) ? 3.44 : 4.16)]};
  const pick = [], far = [];
  const load = async (day, dark, file, rng) => {
    const set = {D: {value: null}, N: {value: null}}, [d, n, buf] = await Promise.all([tex(day), tex(dark), bytes('assets/' + file, false)]);
    for (const [t, u] of [[d, set.D], [n, set.N]]) { t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; t.needsUpdate = true; u.value = t; }
    const root = (await parse(buf)).scene; root.updateMatrixWorld(true); const list = []; root.traverse(o => o.isMesh && list.push(o));
    for (const m of list) {
      let kind = 'I', room = 'ext', mk = m.material.name; for (let o = m; o; o = o.parent) { const q = (o.name || '').match(/^([SFVGTI])_([a-zA-Z0-9]+)_(.+)$/); if (q) { [, kind, room] = q; if (kind !== 'I') mk = q[3]; break; } }
      prepGeometry(m.geometry); m.geometry.applyMatrix4(m.matrixWorld);
      let mat; const src = m.material;
      if (kind === 'G') mat = glassMaterial(mk, room, false);
      else if (kind === 'T') { mat = new THREE.MeshBasicMaterial({color: 0x050608}); mat.userData.tv = room; tvMats.push(mat); }
      else mat = interiorMaterial(src, mk, /^(ver|sv|cv)$/.test(room) ? 'ext' : room, m.geometry.getAttribute('aLM') ? 'lm' : m.geometry.getAttribute('aLD') ? 'vl' : 'env', set);
      if (/^products/.test(mk)) { mat.alphaTest = .5; mat.transparent = false; mat.side = THREE.DoubleSide; mat.map.anisotropy = touch ? 2 : 8; }
      if (room === 'lob' && mk === 'ceil') mat.color.setRGB(1.1, 1.1, 1.12);
      const o = new THREE.Mesh(m.geometry, mat); o.userData = {kind, room, mk, name: mk}; if (kind === 'G') o.renderOrder = 2; g.add(o); if (kind !== 'G') pick.push(o);
      if (room === 'lob') { const c = new THREE.Mesh(m.geometry, kind === 'G' ? mat : interiorMaterial(src, mk, 'lobB', m.geometry.getAttribute('aLM') ? 'lm' : m.geometry.getAttribute('aLD') ? 'vl' : 'env', set)); c.position.x = TOWER.B.dx; if (mk === 'ceil') c.material.color.copy(mat.color); c.userData = {kind, room: 'lobB', mk, name: mk}; c.renderOrder = o.renderOrder; g.add(c); if (kind !== 'G') pick.push(c); } // the second tower has the same lobby
      if (file === 'ext.glb' && room !== 'ext' && kind !== 'S' && kind !== 'G') { m.geometry.computeBoundingBox(); const c = m.geometry.boundingBox.getCenter(new THREE.Vector3()); far.push([o, c.x < 0 ? -33 : 53, c.x < 0 ? -15 : -35]); }
    }
    return set;
  };
  const set = await load('am_day.webp', 'am_night.webp', 'amen.glb');
  // what stands inside the shops and the clubhouse is only drawn from nearby
  const near = (p, ground) => { for (const [o, x, z] of far) o.visible = ground && p.y < 12 && Math.hypot(p.x - x, p.z - z) < 48; };
  // shadow only blocks for the sun
  const cast = new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false}); for (const [x0, x1, y0, y1, z0, z1] of [[-12.4, 34.4, 3.4, 3.7, -46.4, -17.6], [36.6, 66.4, 3.75, 4.1, -20.4, -1.4], [37, 66, 0, 3.7, -20.2, -19.8], [-48.3, -17.7, 3.5, 4.3, -21.3, -10.6], [40.3, 65.7, 4.2, 4.7, -44.6, -25.9], [-48, -18, 0, 3.5, -21.2, -20.8], [41, 65, 0, 4.2, -44.1, -43.9]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), cast); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = true; g.add(m); }
  const mirror = new Reflector(new THREE.PlaneGeometry(11.76, 2.38), {textureWidth: touch ? 512 : 1280, textureHeight: touch ? 128 : 384, clipBias: .002, color: 0xeeeeee, multisample: touch ? 0 : 4}); mirror.position.set(44.1, 1.55, -19.862); mirror.visible = false; mirror.userData = {kind: 'M', room: 'gym'}; g.add(mirror);
  return {g, pick, mirror, set, near, more: false, loadMore: () => load('ext_day.webp', 'ext_night.webp', 'ext.glb')}; // shops and clubhouse follow once the rest is open
}
