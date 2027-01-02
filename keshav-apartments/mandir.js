// The mandir in the pooja room: a carved niche with Om, lamps that burn, bells and marigold garlands.
import * as THREE from 'three';
import {interiorMaterial} from './light.js?v=11';
let parts; // shared by every flat
export async function mandir(S, tex) {
  const r = S.plan.rooms.pooja; if (!r) return; const c = (r[0] + r[1]) / 2, w = Math.min(1.5, r[1] - r[0] - .2), q = .06, G = new THREE.Group(), room = S.key + 'pooja';
  parts ??= {t: await tex('mandir.webp'), flame: new THREE.MeshBasicMaterial({color: 0xffc061}), core: new THREE.MeshBasicMaterial({color: 0xfff3cf})};
  const mat = (o, mk = 'person') => interiorMaterial(new THREE.MeshStandardMaterial({roughness: .8, ...o}), mk, room, 'env'), brass = mat({color: 0xc99a45}), add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); G.add(o); return o; };
  const pw = w - .18, back = mat({map: parts.t}); add(new THREE.PlaneGeometry(pw, 1.34), back, c, 1.275, q + .075);
  const P = (...a) => a.map(v => new THREE.Vector2(...v)), bowl = new THREE.LatheGeometry(P([0, 0], [.035, 0], [.03, .012], [.014, .03], [.014, .05], [.05, .072], [.056, .082], [.046, .078], [0, .066]), 20), fl = new THREE.LatheGeometry(P([0, 0], [.009, .01], [.012, .022], [.007, .042], [0, .062]), 10), co = fl.clone().scale(.5, .55, .5);
  const fire = []; for (const x of [-.34, 0, .34]) if (Math.abs(x) < w / 2 - .16) { add(bowl, brass, c + x, .6, q + .37); const f = add(fl, parts.flame, c + x, .675, q + .37); add(co, parts.core, c + x, .68, q + .372); fire.push(f); } S.fire = fire;
  const bell = new THREE.LatheGeometry(P([0, .1], [.014, .1], [.03, .085], [.04, .04], [.052, .008], [.056, 0], [.046, 0]), 18), rod = new THREE.CylinderGeometry(.003, .003, .17, 6); for (const s of [-1, 1]) { const x = c + s * (w / 2 - .24); add(bell, brass, x, 1.68, q + .3); add(rod, brass, x, 1.865, q + .3); add(new THREE.SphereGeometry(.012, 10, 8), brass, x, 1.677, q + .3); }
  // marigolds: two swags across the front and a string down each pillar
  const pts = []; const X0 = c - w / 2 + .08, X1 = c + w / 2 - .08; for (let i = 0; i <= 44; i++) { const t = i / 22, u = t % 1; pts.push([X0 + (X1 - X0) * i / 44, 1.9 - .15 * 4 * u * (1 - u), q + .43, i % 5 === 0]); } for (const x of [X0, X1]) for (let i = 0; i < 15; i++) pts.push([x, 1.86 - i * .034, q + .435, i % 4 === 3]);
  const fl2 = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.021, 1), mat({color: 0xffffff}), pts.length), M = new THREE.Matrix4(), col = new THREE.Color(); pts.forEach((p, i) => { fl2.setMatrixAt(i, M.makeTranslation(p[0], p[1], p[2])); fl2.setColorAt(i, col.set(p[3] ? 0xfff1d6 : i % 2 ? 0xf58a12 : 0xffb21f)); }); G.add(fl2);
  const plate = new THREE.LatheGeometry(P([0, .004], [.1, .004], [.118, .018], [.122, .016], [.104, 0], [0, 0]), 28); add(plate, brass, c + (w > 1.2 ? .17 : .14), .602, q + .4); for (let i = 0; i < 5; i++) add(new THREE.IcosahedronGeometry(.02, 1), mat({color: [0xf58a12, 0xd8363f, 0xffb21f, 0xffffff, 0xd8363f][i]}), c + (w > 1.2 ? .17 : .14) + Math.cos(i * 1.256) * .05, .622, q + .4 + Math.sin(i * 1.256) * .05);
  S.g.add(G); return G;
}
