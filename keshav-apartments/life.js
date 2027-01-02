import {TRACK} from './shops.js?v=11';
// People out and about: walking in the garden, playing on the court, running in the play area, and moving through the flat.
// The models and walk cycles are the ones the Vigyan Nagar tour already uses, so nothing is stored twice.
import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
const DIR = '../vigyan-nagar/3d/assets/people/', {sin, cos, PI, min, max, hypot, floor, atan2} = Math, wrap = a => atan2(sin(a), cos(a));
const SPEED = {m_walk_neutral_01: 1.012, m_walk_stroll_01: .693, f_walk_neutral_01: 1.214, f_walk_stroll_01: .926, m_run_slow_01: 2.41, f_run_slow_01: 2.27}; // metres a second at normal playing speed
const TALL = {kid_b: 1.32, kid_g: 1.26, reader: 1.76, balcony_w: 1.64, runner: 1.75, bench_w: 1.62, phone_m: 1.74, tt_m: 1.76};
const ring = (x, z, r, back) => Array.from({length: 64}, (_, i) => { const a = (back ? -1 : 1) * i / 64 * 2 * PI; return [x + cos(a) * r, z + sin(a) * r]; });
// who, walk cycle, pace, way, start along the way (0..1); a closed way loops, an open one turns back at its ends
const OUT = [
  ['kid_b', 'm_run_slow_01', .8, ring(-26, 13, 3.3), 0], ['kid_g', 'f_run_slow_01', .8, ring(-26, 13, 3.3), .2],
  ['runner', 'm_run_slow_01', .95, ring(52, 45.5, 5.4), .1], ['tt_m', 'm_run_slow_01', .95, ring(52, 45.5, 4.6), .32],
  ['reader', 'm_walk_neutral_01', 1.05, ring(-29, 41, 13.4), .97], ['bench_w', 'f_walk_neutral_01', .95, ring(-29, 41, 13.4, 1), .22],
  ['phone_m', 'm_walk_stroll_01', 1.1, [[35.4, 8], [35.4, 32]], .7], ['balcony_w', 'f_walk_stroll_01', 1.1, [[-14.5, 15.6], [-2, 15.6]], .4],
  ['phone_m', 'm_walk_stroll_01', 1.1, [[-16.5, -7.3], [-47.5, -7.3]], .25], ['kid_g', 'f_walk_stroll_01', .9, [[-33, -4.4], [-33, -6.9], [-26, -6.9], [-20, -6.9]], .5],
  ['runner', 'm_run_slow_01', .95, [...TRACK, TRACK[0]], .1], ['bench_w', 'f_walk_neutral_01', 1, [...TRACK, TRACK[0]], .62],
  ['bench_w', 'f_walk_stroll_01', 1.1, [[23, 16], [23, 48]], .6], ['reader', 'm_walk_neutral_01', 1, [[23.9, 46], [23.9, 14]], .3], ['runner', 'm_run_slow_01', .95, [[-9, 21.6], [-46, 21.6]], .2],
  // in the big pool, and around the second tower
  ['kid_b', 'm_run_slow_01', .45, ring(46, 17, 1.5), 0, -.62, .22], ['kid_g', 'f_run_slow_01', .45, ring(46, 17, 1.5), .5, -.6, .2], ['tt_m', 'm_walk_stroll_01', .8, [[43.5, 24], [53, 23]], .3, -1.0], ['balcony_w', 'f_walk_stroll_01', .7, ring(51, 16, 1.6), .2, -.98],
  ['reader', 'm_walk_neutral_01', 1, [[-90.6, 56], [-90.6, 27], [-90.6, 18]], .4], ['bench_w', 'f_walk_stroll_01', 1, [[-60, 29], [-60, -27]], .6], ['runner', 'm_run_slow_01', .9, [[-121, 40], [-119, 45], [-122, 39], [-117.5, 41]], .1], ['tt_m', 'm_run_slow_01', .9, [[-110, 41], [-108, 45], [-111, 43], [-107, 39]], .7], ['phone_m', 'm_walk_stroll_01', 1, [[-87.5, -45.5], [-87.5, -38], [-88, -31]], .2], ['kid_b', 'm_run_slow_01', .85, ring(-112, -41, 3.2), .1]];
const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(8,8,6,.55)'); g.addColorStop(1, 'rgba(8,8,6,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.MeshBasicMaterial({map: new T.CanvasTexture(c), transparent: true, depthWrite: false}); })(), blobG = new T.PlaneGeometry(.95, .75).rotateX(-PI / 2);

export async function buildLife({scene, parse, inside, pause = async () => {}}) {
  const clips = await (await fetch(DIR + 'clips.json')).json(), folk = [], models = {};
  const clip = (name, m) => { const c = clips[name], tr = [], even = n => Float32Array.from({length: n}, (_, i) => i / max(1, n - 1) * c.d);
    for (const b in c.b) { if (b === 'root' && c.own) continue; const n = c.b[b].length / 4; tr.push(new T.QuaternionKeyframeTrack((b === 'root' ? m.pre : m.pre + '_' + b.replace(/ /g, '_')) + '.quaternion', even(n), Float32Array.from(c.b[b], v => v / 32767))); }
    if (c.t) { const k = m.hip / c.t[1], y = []; for (let i = 0; i < c.n; i++) y.push(0, c.t[i * 3 + 1] * k, 0); tr.push(new T.VectorKeyframeTrack(m.pre + '.position', even(c.n), y)); } return new T.AnimationClip(name, c.d, tr); };
  const load = n => models[n] ??= (async () => { const g = await parse(await (await fetch(DIR + n + '.glb')).arrayBuffer()); let root; g.scene.traverse(o => { if (/^Bip0\d$/.test(o.name)) root = o; }); const b = new T.Box3().setFromObject(g.scene); return {s: g.scene, pre: root.name, hip: root.position.y || .9, h: b.max.y - b.min.y}; })();
  async function add([n, c, pace, way, at, y, hop], home) { // home: the group of a flat; y and hop: standing in water and jumping about
    const m = await load(n), s = clone(m.s), k = TALL[n] / m.h, g = new T.Group(), P = way.map(p => p.slice()), shut = P.length > 20, L = [0]; if (shut) P.push(P[0]);
    for (let i = 1; i < P.length; i++) L.push(L[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    s.scale.setScalar(k); s.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; const src = o.material, cut = /opacity/.test(src.name); o.material = home ? inside(src) : new T.MeshLambertMaterial({map: src.map}); if (cut) { o.material.alphaTest = .4; o.material.transparent = false; o.material.side = T.DoubleSide; } });
    const sh = new T.Mesh(blobG, blob); sh.position.y = .02; g.add(s, sh); (home || scene).add(g);
    const mx = new T.AnimationMixer(s), a = mx.clipAction(clip(c, m)); a.play(); a.time = Math.random() * a.getClip().duration;
    folk.push({g, mx, a, P, L, shut, home, s: at * L[L.length - 1], dir: 1, y: y ?? (home ? 0 : .1), hop: hop || 0, t: at * 9, q: 1, pace, v: SPEED[c] * pace * k, yaw: null});
  }
  for (const w of OUT) { await pause(); await add(w, false).catch(e => console.warn(w[0], e)); }
  async function visitor(n = 'tt_m') { const m = await load(n), s = clone(m.s), g = new T.Group(); s.scale.setScalar(1.74 / m.h); s.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; const src = o.material, cut = /opacity/.test(src.name); o.material = inside(src); if (cut) { o.material.alphaTest = .4; o.material.transparent = false; o.material.side = T.DoubleSide; } }); g.add(s); g.visible = false; scene.add(g); const mx = new T.AnimationMixer(s), a = mx.clipAction(clip('m_walk_stroll_01', m)); a.play(); a.time = .28 * a.getClip().duration; mx.update(0); return {g, mx, a}; }
  return {folk, visitor, add, clear(home) { for (let i = folk.length; i--;) if (folk[i].home === home) folk.splice(i, 1); }, step(u, dt, eye) { // walk on; wait while the visitor stands in the way
    const end = u.L[u.L.length - 1], p = u.g.position, y = u.y + (u.hop ? Math.abs(sin((u.t += dt) * 4.4)) * u.hop : 0), d = hypot(eye.x - p.x, eye.z - p.z), near = Math.abs(eye.y - 1.7) < 2;
    const ahead = near && d < 1.5 && (eye.x - p.x) * sin(u.yaw || 0) + (eye.z - p.z) * cos(u.yaw || 0) > 0; u.q += ((ahead ? 0 : 1) - u.q) * min(1, dt * 5); u.g.visible = !(near && d < .75);
    u.s += u.v * u.dir * u.q * dt; if (u.shut) u.s = (u.s % end + end) % end; else if (u.s > end || u.s < 0) { u.s = max(0, min(end, u.s)); u.dir *= -1; }
    let i = 1; while (i < u.L.length - 1 && u.L[i] < u.s) i++; const a = u.P[i - 1], b = u.P[i], t = (u.s - u.L[i - 1]) / (u.L[i] - u.L[i - 1]), want = atan2((b[0] - a[0]) * u.dir, (b[1] - a[1]) * u.dir);
    p.set(a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t); u.yaw = u.yaw === null ? want : u.yaw + wrap(want - u.yaw) * min(1, dt * 5); u.g.rotation.y = u.yaw; u.a.timeScale = u.pace * u.q; } };
}
