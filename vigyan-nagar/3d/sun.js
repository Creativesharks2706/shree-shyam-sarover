// The sun over Vigyan Nagar: where it stands at any date and time (NOAA solar equations, 26.31 N 75.42 E,
// Indian time), its path drawn over a plot, and which hours each side of a plot faces it.
import * as T from 'three';
const LAT = 26.3124, LON = 75.4172, R = Math.PI / 180, { sin, cos, tan, asin, atan2, PI } = Math, V3 = (x, y, z) => new T.Vector3(x, y, z);
export const NAMES = ['North', 'East', 'South', 'West'], W16 = ['north', 'north-north-east', 'north-east', 'east-north-east', 'east', 'east-south-east', 'south-east', 'south-south-east', 'south', 'south-south-west', 'south-west', 'west-south-west', 'west', 'west-north-west', 'north-west', 'north-north-west'];
export const side4 = (x, z) => NAMES[Math.round(((atan2(x, -z) / R + 360) % 360) / 90) % 4], word = az => W16[Math.round(az / 22.5) % 16];
export const clock = m => { m = Math.round(m); const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
// date: [year, month, day]; min: minutes after midnight, Indian time
export function sunAt([y, mo, d], min) {
  const jd = Date.UTC(y, mo - 1, d) / 864e5 + 2440587.5 + (min / 60 - 5.5) / 24, t = (jd - 2451545) / 36525, L = (280.46646 + t * 36000.76983) % 360, M = (357.52911 + t * 35999.05029) * R, e = .016708634 - t * .000042037;
  const C = (1.914602 - t * .004817) * sin(M) + .019993 * sin(2 * M) + .000289 * sin(3 * M), lam = (L + C - .00569 - .00478 * sin((125.04 - 1934.136 * t) * R)) * R, ob = (23.43929 - t * .0130042) * R, dec = asin(sin(ob) * sin(lam)), u = tan(ob / 2) ** 2, l = L * R;
  const eq = 4 / R * (u * sin(2 * l) - 2 * e * sin(M) + 4 * e * u * sin(M) * cos(2 * l) - .5 * u * u * sin(4 * l) - 1.25 * e * e * sin(2 * M)), ha = ((min + eq + 4 * LON - 330) / 4 - 180) * R, a = LAT * R;
  const up = sin(a) * sin(dec) + cos(a) * cos(dec) * cos(ha), east = -cos(dec) * sin(ha), north = cos(a) * sin(dec) - sin(a) * cos(dec) * cos(ha);
  return { alt: asin(up) / R, az: (atan2(east, north) / R + 360) % 360, v: V3(east, up, -north) }; // the model has north at -z and east at +x
}
export function daySpan(d) { let a = 0, b = 0; for (let m = 240; m < 1260; m++) if (sunAt(d, m).alt > -.833) { a ||= m; b = m; } return [a, b]; }
export function sides(p, d) { // hours when the sun is in front of each side, with nothing in the way
  const [, , x, z] = p.f, [a, b] = daySpan(d); return [['Front', x, z], ['Back', -x, -z], ['Left', -z, x], ['Right', z, -x]].map(([n, nx, nz]) => { const run = []; let on = -1; for (let m = a; m <= b + 1; m++) { const v = m <= b && sunAt(d, m).v, k = v && v.x * nx + v.z * nz > 0; if (k && on < 0) on = m; if (!k && on >= 0) { if (m - on > 20) run.push([on, m - 1]); on = -1; } } return { n, dir: side4(nx, nz), run }; });
}
const label = (t, big) => { const c = document.createElement('canvas'), g = c.getContext('2d'), f = big ? '700 78px Sora,sans-serif' : '600 50px "Instrument Sans",sans-serif'; g.font = f; c.width = big ? 128 : Math.ceil(g.measureText(t).width) + 48; c.height = big ? 128 : 84; g.font = f; g.fillStyle = big ? t === 'N' ? '#d8342f' : '#161c29' : '#161c29e0'; g.beginPath(); g.roundRect(0, 0, c.width, c.height, big ? 64 : 26); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, c.width / 2, c.height / 2 + 4); const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: x, depthTest: false, fog: false, toneMapped: false })); s.r = c.width / c.height; s.renderOrder = 9; return s; };
export function sunPath(scene, glow) {
  const G = new T.Group(), flat = (c, o = 1) => new T.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, fog: false, toneMapped: false, side: T.DoubleSide, depthWrite: o === 1 });
  const ring = new T.Mesh(new T.RingGeometry(.985, 1, 96).rotateX(-PI / 2), flat(0xffffff, .85)), ball = new T.Mesh(new T.SphereGeometry(.052, 24, 16), flat(0xffd23f)), halo = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xffc247, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })), tm = flat(0xff9a3c), beam = new T.Mesh(new T.CylinderGeometry(.004, .004, 1, 6).translate(0, .5, 0), flat(0xffd23f, .75)); halo.scale.setScalar(.34);
  const abc = [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['W', -1, 0]].map(([t, x, z]) => { const s = label(t, true); s.position.set(x * 1.1, .02, z * 1.1); s.scale.setScalar(.13); return s; });
  let tube = null, tags = []; G.add(ring, ball, halo, beam, ...abc); G.visible = false; scene.add(G);
  return { G, day(d) { tube?.geometry.dispose(); tube?.removeFromParent(); for (const s of tags) { s.material.map.dispose(); s.material.dispose(); s.removeFromParent(); } const [a, b] = daySpan(d), P = []; for (let m = a; m <= b; m += 8) P.push(sunAt(d, m).v); tube = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(P), 90, .0085, 8), tm); G.add(tube); tags = [540, 720, 900].map(m => { const s = label(m === 720 ? '12 noon' : m < 720 ? '9 am' : '3 pm'); s.position.copy(sunAt(d, m).v).multiplyScalar(1.1); s.scale.set(.078 * s.r, .078, 1); G.add(s); return s; }); },
    set(v) { ball.position.copy(v); halo.position.copy(v); beam.quaternion.setFromUnitVectors(V3(0, 1, 0), v); beam.scale.y = .95; }, at(x, z, r) { G.position.set(x, .35, z); G.scale.setScalar(r); } };
}
