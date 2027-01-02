// The list of flats: two towers, fifteen floors, which type stands where. No drawing here, so the page and the brochure can use it too.
export const FLOORS = 15, BASE = 4.6, STOREY = 3.5, TYPES = ['s', '1', '2', '3', '4', 'p'];
export const TYPE = {s: 'Studio', 1: '1 BHK', 2: '2 BHK', 3: '3 BHK', 4: '4 BHK', p: '3 BHK with pool'};
export const POOL_FLOORS = [4, 6, 8, 10, 12, 14];
// where each tower stands: west end, corridor line, and how far its entrance lobby is from the first one
export const TOWER = {A: {x: -18, core: 'ca', dx: 0, name: 'Tower A'}, B: {x: -121, core: 'cb', dx: -105, name: 'Tower B'}};
export const ZC = 1.8, CW = 2.2; // north wall of the corridor and its width
export const floorY = n => BASE + (n - 1) * STOREY;
export const nearest = (n, list) => list.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a);

// every flat there is: where its corner stands and which way it looks
export function allFlats(U) {
  const out = [];
  for (const k of ['A', 'B']) { const T = TOWER[k], C = U[T.core]; T.w = C.w; T.coreX = C.core; T.lifts = C.lifts;
    for (let f = 1; f <= FLOORS; f++) for (const q of C.flats) { const t = q.t === 'p' ? (POOL_FLOORS.includes(f) ? 'p' : '3') : q.t, w = U[t].w, back = q.r === 1, x = T.x + q.x, x0 = back ? x - w : x, row = C.flats.filter(o => o.r === q.r), end = row[0] === q || row[row.length - 1] === q;
      out.push({id: `${k}-${f * 100 + q.n}`, tower: k, floor: f, n: q.n, t, back, x, z: back ? ZC : ZC + CW, w, x0, x1: x0 + w, corner: end, west: x0 <= T.x + .1, door: T.x + q.door}); } }
  return out;
}
