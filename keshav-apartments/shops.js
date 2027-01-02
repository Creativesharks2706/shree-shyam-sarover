// Ground plan of the newer places: the row of shops, the clubhouse, the party lawn and the jogging track.
// The buildings themselves are in assets/ext.glb (made and lit in Blender); this file holds paving, walking limits and names.
const X0 = -48, W = 6, ZB = -21, ZF = -13, a = i => X0 + i * W;
export const NAMES = {sa: 'Daily Basket, grocery', sb: 'Green Cart, fruits and vegetables', sc: 'Oven & Cup, bakery café', sd: 'Care Plus, pharmacy', se: 'Home Needs', club: 'Clubhouse lounge', hall: 'Party hall'};
export const extraArea = (x, z) => z > ZB && z < ZF && x > X0 && x < a(5) ? ['sa', 'sb', 'sc', 'sd', 'se'][Math.floor((x - X0) / W)] : z > -44 && z < -30 && x > 41 && x < 65 ? (x < 53 ? 'club' : 'hall') : null;

/* jogging track: one loop behind the buildings, corners rounded */
export const TRACK = (() => {
  const P = [[-49.5, -24.2], [-49.5, -62], [67.6, -62], [67.6, -23.2], [37.3, -23.2], [37.3, -49.6], [-15.4, -49.6], [-15.4, -24.2]], R = 4, o = [];
  P.forEach((p, i) => { const q = P[(i + 7) % 8], n = P[(i + 1) % 8], u = [Math.sign(q[0] - p[0]), Math.sign(q[1] - p[1])], v = [Math.sign(n[0] - p[0]), Math.sign(n[1] - p[1])], A = [p[0] + u[0] * R, p[1] + u[1] * R], B = [p[0] + v[0] * R, p[1] + v[1] * R], L = o[o.length - 1]; if (L) { const d = Math.hypot(A[0] - L[0], A[1] - L[1]), m = Math.round(d / 2); for (let k = 1; k < m; k++) o.push([L[0] + (A[0] - L[0]) * k / m, L[1] + (A[1] - L[1]) * k / m]); } for (let k = 0; k <= 8; k++) { const t = k / 8, s = 1 - t; o.push([A[0] * s * s + 2 * p[0] * s * t + B[0] * t * t, A[1] * s * s + 2 * p[1] * s * t + B[1] * t * t]); } });
  const L = o[o.length - 1], F = o[0], m = Math.round(Math.hypot(F[0] - L[0], F[1] - L[1]) / 2); for (let k = 1; k < m; k++) o.push([L[0] + (F[0] - L[0]) * k / m, L[1] + (F[1] - L[1]) * k / m]); return o;
})();
export const LAP = Math.round(TRACK.reduce((s, p, i) => { const q = TRACK[(i + 1) % TRACK.length]; return s + Math.hypot(p[0] - q[0], p[1] - q[1]); }, 0) / 10) * 10;
export const LAWN = [-46.6, -18.4, -58.6, -27.6];
export const onTrack = (x, z, r = 2.6) => TRACK.some(p => Math.hypot(p[0] - x, p[1] - z) < r + .6);
export const extraKeep = (x, z) => (x > LAWN[0] - .5 && x < LAWN[1] + .5 && z > LAWN[2] && z < LAWN[3] + .5) || (x > 37 && x < 68 && z > -47.5 && z < -20) || (x > -50 && x < -13 && z > -23.5 && z < -3) || onTrack(x, z);

export const shopWalls = () => {
  const o = [[X0 - .3, a(5) + .3, ZB - .4, ZB + .5]];
  for (let i = 0; i <= 5; i++) o.push([a(i) - .2, a(i) + .2, ZB, ZF + .12], [a(i) - .2, a(i) + .2, -11.05, -10.6]);
  for (let i = 0; i < 5; i++) o.push([a(i), a(i) + 1.45, ZF - .1, ZF + .1], [a(i) + 4.55, a(i) + 6, ZF - .1, ZF + .1]);
  o.push([a(0), a(0) + .55, ZB, ZF - 1.8], [a(0) + 5.5, a(0) + 6, ZB + .9, ZF - 2.3], [a(0) + 3.7, a(0) + 6, ZB, ZB + .9], [a(0) + 1.8, a(0) + 4.1, ZB + 2.9, ZB + 3.8], [a(0) + 2.9, a(0) + 4.6, ZF - 1.85, ZF - 1.05]);
  o.push([a(1) + .5, a(1) + 2.6, ZF - 2.7, ZF - .9], [a(1) + 2.95, a(1) + 5.05, ZF - 2.7, ZF - .9], [a(1), a(1) + 5.4, ZB, ZB + .95], [a(1), a(1) + .6, ZB, ZB + 4.7], [a(1) + 4.2, a(1) + 5.7, ZB + 2.3, ZB + 3.05]);
  o.push([a(2) + .4, a(2) + 4.3, ZF - 3.1, ZF - 2.1], [a(2), a(2) + 6, ZB, ZB + .85], [a(2) + 4.7, a(2) + 5.5, ZF - 2.2, ZF - .4]);
  o.push([a(3), a(3) + .55, ZB, ZF - 1.9], [a(4) - .55, a(4), ZB, ZF - 1.9], [a(3) + 1, a(4) - 1, ZF - 3.2, ZF - 2.4], [a(3) + .8, a(3) + 1.5, ZF - 1.5, ZF - .4]);
  o.push([a(4), a(4) + .6, ZB, ZF - 1.9], [a(5) - .6, a(5), ZF - 4.7, ZF - 1.8], [a(4) + 3.6, a(5), ZB, ZB + .9], [a(4) + 1.9, a(4) + 3.6, ZF - 3.1, ZF - 2.3], [a(4) + 4.1, a(5), ZF - 1.9, ZF - .5]);
  for (const x of [a(2) + 1.3, a(2) + 4.7]) o.push([x - .95, x + .95, -9.6, -8.2]);
  // clubhouse: walls, glass fronts with a door each, furniture
  o.push([40.8, 65.2, -44.3, -43.3], [40.8, 41.2, -44, -29.9], [64.8, 65.2, -44, -29.9], [52.9, 53.1, -44, -36], [52.9, 53.1, -33.4, -29.9]);
  for (const x of [41, 53]) o.push([x, x + 5.1, -30.1, -29.9], [x + 6.9, x + 12, -30.1, -29.9]);
  for (const x of [40.7, 45.45, 50.2, 55.5, 60.3, 65]) o.push([x - .1, x + .42, -26.7, -26.2]);
  o.push([44.8, 47.2, -36.5, -35.3], [44.8, 47.2, -33, -31.8], [45.4, 46.6, -34.7, -33.6], [42.9, 43.9, -35.5, -32.9], [48, 49, -35.5, -32.9], [50.4, 52, -41.9, -37.3], [42, 43.5, -41.7, -37.8]);
  o.push([55.8, 62.2, -44, -41.5]); for (const [x, z] of [[55.3, -38.9], [59, -38.3], [62.7, -38.9], [55.3, -34.6], [59, -34], [62.7, -34.6]]) o.push([x - 1.05, x + 1.05, z - 1.05, z + 1.05]);
  // party lawn: stage, tables, buffet
  o.push([-37.2, -27.8, -58.6, -54.3], [-45.8, -44.2, -50, -36]); for (const [x, z] of TABLES) o.push([x - 1.1, x + 1.1, z - 1.1, z + 1.1]); return o;
};
export const TABLES = [[-41, -49.5], [-41, -44.3], [-41, -39.1], [-41, -33.9], [-24, -49.5], [-24, -44.3], [-24, -39.1], [-24, -33.9]];
export const PAVE = [[X0 - 1.5, a(5) + 3.6, -10.5, -6.6], [-34.2, -31.8, -6.6, -3.4], [a(5) + 3.6, -8.6, -10.6, -7.8], [-11.6, -8.6, -7.8, -6.4], [-17, -14.2, -22.6, -10.5], [40.4, 65.6, -26, -24.2], [34.8, 36.3, -22, -5.5]];
// where no grass and no tree may stand
export const clearGround = () => [[X0 - 1.5, a(5) + 3.6, ZB - .6, -6.4], [40, 66, -44.8, -24], ...PAVE.map(p => [p[0] - .2, p[1] + .2, p[2] - .2, p[3] + .2]), ...TRACK.map(p => [p[0] - 1.5, p[0] + 1.5, p[1] - 1.5, p[1] + 1.5])];
export const openLawn = [[LAWN[0], LAWN[1], LAWN[2], LAWN[3]]];
export const lawnBare = () => [[-37.4, -27.6, -58.8, -54.2], [-36.2, -28.8, -50.6, -43.2], [-33.4, -31.6, -43.4, -27.4], [-17.4, -15, -31.4, -28.4], [-31.6, -16.4, -30.6, -28.6]];
