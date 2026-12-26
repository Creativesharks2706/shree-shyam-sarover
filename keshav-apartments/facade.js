// Tower dressing: champagne and bronze palette, wall lights on every floor, LED lines.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const PALETTE = {ext: 0xcdb592, ext_dark: 0x3a2c22, ext_stone: 0xf0dcb8, club_ext: 0xcdb592, club_dark: 0x35281f};

export function buildFacade({scene, BASE, STOREY, FLOORS, TOP}) {
  const g = new THREE.Group(); scene.add(g);
  const bronze = new THREE.MeshStandardMaterial({color: 0x8a5f35, metalness: .85, roughness: .34, envMapIntensity: 1.2}), black = new THREE.MeshStandardMaterial({color: 0x17130f, roughness: .5, metalness: .4});
  const led = new THREE.MeshStandardMaterial({color: 0xf3dcb4, emissive: 0xffb866, emissiveIntensity: .25}), bulb = new THREE.MeshStandardMaterial({color: 0xfff1d6, emissive: 0xffc47c, emissiveIntensity: .6});
  const B = [], L = [], box = (a, x0, x1, y0, y1, z0, z1) => a.push(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  // slim bronze fins up both side walls, front corners and the crown
  for (const [x0, x1] of [[-.42, -.1], [22.1, 22.42]]) for (const z of [.9, 4.45, 9.2, 13.4]) box(B, x0, x1, 4.2, TOP + 1.9, z, z + .16);
  for (const x of [-.36, 22.22]) box(B, x, x + .14, 4.2, TOP + 1.9, 14.5, 14.62);
  for (const x of [4.74, 17.0]) box(B, x, x + .26, 4.2, TOP + .5, 15.32, 15.4);
  box(B, -.45, 22.45, TOP + 1.62, TOP + 1.9, 14.1, 14.5); box(B, -.45, 22.45, TOP + 1.62, TOP + 1.9, -.45, -.1); for (const x of [-.45, 22.1]) box(B, x, x + .35, TOP + 1.62, TOP + 1.9, -.45, 14.5);
  for (const [a, b, c, d] of [[-.3, 22.3, -.3, -.1], [-.3, 22.3, 14.1, 14.4], [-.3, -.1, -.3, 14.4], [22.1, 22.3, -.3, 14.4]]) box(B, a, b, 4.0, 4.24, c, d);
  for (let f = 0; f < FLOORS; f++) { const y = BASE + f * STOREY - .06; box(L, 5.1, 16.9, y, y + .035, 16.47, 16.49); for (const [a, b] of [[.5, 4.8], [17.2, 21.5]]) box(L, a, b, y - .3, y - .27, 14.76, 14.78); }
  box(L, -.4, 22.4, TOP + 1.56, TOP + 1.6, 14.5, 14.54); for (const x of [-.47, 22.43]) box(L, x, x + .04, TOP + 1.56, TOP + 1.6, -.4, 14.5);
  g.add(new THREE.Mesh(mergeGeometries(B), bronze), new THREE.Mesh(mergeGeometries(L), led));
  // up and down wall lights: [x, z, heading]
  const spots = [[.02, 14.52, 0], [21.98, 14.52, 0], [4.9, 15.42, 0], [17.1, 15.42, 0]]; for (const [x, a] of [[-.12, -Math.PI / 2], [22.12, Math.PI / 2]]) for (const z of [2.75, 11.4]) spots.push([x, z, a]);
  const n = spots.length * FLOORS + 4, body = new THREE.InstancedMesh(new THREE.BoxGeometry(.13, .34, .13).translate(0, 0, .07), black, n), glow = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(.1, .012, .1).translate(0, .176, .07), new THREE.BoxGeometry(.1, .012, .1).translate(0, -.176, .07)]), bulb, n);
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; { const x = c.getContext('2d'), im = x.createImageData(128, 256); for (let j = 0; j < 256; j++) for (let i = 0; i < 128; i++) { const v = (j - 127.5) / 128, d = Math.max(.02, Math.abs(v)), w = .10 + d * .78, u = Math.abs(i - 63.5) / 64 / w, e = Math.max(0, 1 - u * u) ** 1.6 * Math.exp(-d * 2.6) * Math.min(1, d * 14) * (1 - d) ** .5, k = (j * 128 + i) * 4; im.data[k] = 255 * e; im.data[k + 1] = 196 * e; im.data[k + 2] = 118 * e; im.data[k + 3] = 255; } x.putImageData(im, 0, 0); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const beamM = new THREE.MeshBasicMaterial({map: t, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .16, fog: false, polygonOffset: true, polygonOffsetFactor: -2}), beam = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.7, 3.3).translate(0, 0, .015), beamM, n);
  const M = new THREE.Matrix4(); let i = 0; const put = (x, y, z, a) => { M.makeRotationY(a).setPosition(x, y, z); body.setMatrixAt(i, M); glow.setMatrixAt(i, M); beam.setMatrixAt(i++, M); };
  for (let f = 0; f < FLOORS; f++) for (const [x, z, a] of spots) put(x, BASE + f * STOREY + 1.55, z, a);
  for (const x of [.77, 5.27, 16.77, 21.27]) put(x, 2.2, 13.96, 0);
  for (const m of [body, glow, beam]) { m.frustumCulled = false; g.add(m); } beam.renderOrder = 3; beam.name = 'wallbeam'; glow.name = 'wallbulb';
  return {night(on) { led.emissiveIntensity = on ? 3.2 : .25; bulb.emissiveIntensity = on ? 6 : .6; beamM.opacity = on ? 1 : .16; }};
}
