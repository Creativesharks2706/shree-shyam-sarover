// Around Silver County: builder-floor homes like the ones already standing on site, empty plots, towers further off.
// Representational: the neighbours are not surveyed. The homes follow the photographs in the project brochure.
import * as T from 'three';
const { sin, cos, PI, atan2, hypot, max, min, floor, round, abs } = Math, V3 = (x, y, z) => new T.Vector3(x, y, z);
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

import { Kit, villa, PALS } from './villa.js?v=6';

export function around({ scene, D, lite, uNight, wall, put }) {
  const root = new T.Group(); root.name = 'around'; scene.add(root); const q = new T.Quaternion(), m = new T.Matrix4(), UP = V3(0, 1, 0), c = new T.Color();
  const inst = (k, list, sh = true) => { const g = k.geo(), cells = {}; for (const a of list) (cells[floor(a[0] / 170) + '|' + floor(a[1] / 170)] ||= []).push(a); for (const L of Object.values(cells)) { const o = new T.InstancedMesh(g, wall, L.length); L.forEach(([x, z, a, s = 1, t = 1], i) => { o.setMatrixAt(i, m.compose(V3(x, -.1, z), q.setFromAxisAngle(UP, a), V3(s, s, s))); o.setColorAt(i, c.setScalar(t)); }); o.castShadow = sh; o.receiveShadow = sh; o.computeBoundingSphere(); root.add(o); } };
  // rows of homes beyond the wall: clear of the society, the roads and the land left open beside it
  const segs = [...D.wall].flatMap(w => w.slice(1).map((b, i) => [w[i], b])), dS = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return hypot(x - a[0] - dx * t, z - a[1] - dz * t); }, clear = (x, z) => { let d = 1e9; for (const [a, b] of segs) d = min(d, dS(x, z, a, b)); return d; }, rd = (n, x, z) => dS(x, z, D.cl[n][0], D.cl[n][1]);
  const types = [[8, 12, 2, 1, 0], [9.5, 13, 3, 4, 1], [7.5, 11, 1, 5, 0], [9, 12, 2, 6, 0], [8.5, 12, 3, 0, 0]], L = types.map(() => []), trees = []; const noise = (x, z) => sin(x * .017 + 1.3) * cos(z * .021 - .4) + sin(x * .041 + z * .033);
  for (let r = 0, z = -560; z < 78; z += r++ % 2 ? 34 : 29) for (let x = -560; x < 560; x += 10.6) { const d = clear(x, z), inb = x > -96 && x < 98 && z > -128 && z < 74, n = noise(x, z); if (d < 26 || inb || rd('C20', x, z) < 24 || rd('SV', x, z) < 24 || n < -.75 + (hypot(x, z) < 190 ? .65 : 0) || rnd() < .5 || hypot(x, z) > 430) { if (d > 9 && !inb && rd('C20', x, z) > 9 && rd('SV', x, z) > 11 && rnd() < .8) trees.push([x + rnd() * 6, z + rnd() * 9, rnd() < .85 ? 0 : 2, .75 + rnd() * .5, rnd() * 6]); continue; } const t = floor(rnd() * 5); L[t].push([x, z, r % 2 ? 0 : PI, .95 + rnd() * .1, .86 + rnd() * .16]); }
  // trees and scrub on the open land next to the society
  const own = [...D.site, ...D.com, ...D.outer, ...D.drive, ...D.sco, ...D.inner], within = (x, z) => own.some(({ o }) => { let c = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) if (o[i][1] > z !== o[j][1] > z && x < (o[j][0] - o[i][0]) * (z - o[i][1]) / (o[j][1] - o[i][1]) + o[i][0]) c = !c; return c; }) || D.plots.some(p => hypot(x - p.c[0], z - p.c[1]) < 13);
  for (let z = -150; z < 82; z += 9) for (let x = -130; x < 130; x += 9) { const a = x + rnd() * 7, b = z + rnd() * 7, d = clear(a, b), q = noise(a * 1.6, b * 1.6), w = rnd(); if (d < 7 || within(a, b) || rd('C20', a, b) < 14 || rd('SV', a, b) < 12 || rd('EN', a, b) < 16) continue; if (w < .17 + q * .12 && d > 9) trees.push([a, b, w < .02 ? 2 : 0, .6 + rnd() * .5, rnd() * 6]); else if (w < .62 + q * .2) trees.push([a, b, 0, .16 + rnd() * .2, rnd() * 6]); }
  for (let x = -600; x < 600; x += 12) for (const z of [205, 262, 300, 352]) { const n = noise(x + 90, z * 1.7); if (n < .25 || rnd() < .45) { if (rnd() < .75) trees.push([x, z + rnd() * 20, 0, .8 + rnd() * .5, rnd() * 6]); continue; } L[floor(rnd() * 5)].push([x, z, z % 2 ? PI : 0, 1.05, .86 + rnd() * .16]); }
  types.forEach(([W, Dp, n, p, st], i) => { const k = new Kit(); villa(k, W, Dp, n, PALS[p], st, p, true); inst(k, L[i], !lite); });
  const ok = t => D.trees.every(q => hypot(q[0] - t[0], q[1] - t[1]) > 5) && ![...L.flat()].some(q => hypot(q[0] - t[0], q[1] - t[1]) < 9) && (t[1] < 76 || t[1] > 190); put(trees.filter(ok));
  return { root, wall, homes: L.flat().length, update() { } };
}
