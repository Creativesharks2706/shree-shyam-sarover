// Everything indoors above the ground: a flat of any type, the corridor of a floor, and the lift with its doors and buttons.
// Each of these is a "space": a model with its own light, drawn in its own metres and set down where it belongs in the tower.
import * as THREE from 'three';
import {interiorMaterial, glassMaterial, shared, WHITE} from './light.js?v=9';
import {TOWER, floorY, ZC, CW} from './towers.js?v=9';

// light playing on the water
function ripples() { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n), P = Array.from({length: 26}, (_, i) => [(i * 97.3) % n, (i * 57.7 + i * i * 3.1) % n]); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let a = 1e9, b = 1e9; for (const [p, q] of P) { let u = Math.abs(i - p), v = Math.abs(j - q); u = Math.min(u, n - u); v = Math.min(v, n - v); const e = Math.hypot(u, v); if (e < a) { b = a; a = e; } else if (e < b) b = e; } const k = Math.max(0, 1 - (b - a) / 13) ** 2 * .34, o = (j * n + i) * 4; d.data[o] = 42 + 150 * k; d.data[o + 1] = 160 + 90 * k; d.data[o + 2] = 190 + 62 * k; d.data[o + 3] = 255; } x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
const wait = ms => new Promise(r => setTimeout(r, ms)), ease = t => t * t * (3 - 2 * t);
export const WALLS = [['Warm white', '#efe9dd'], ['Sand', '#dcc7a6'], ['Sage', '#b3bfa4'], ['Dusty blue', '#a3b5c4'], ['Terracotta', '#c98d6e'], ['Stone grey', '#bdbab4']];
export const FLOOR_SETS = [['Marble and wood', null, null], ['All marble', 'marble', 'marble'], ['All wood', 'oak', 'oak'], ['Grey stone', 'grey', 'grey']];
// furniture styles: what each fabric turns into
export const STYLES = {Modern: null, Warm: {sofa: 0xb98559, velvet: 0xa5694a, velvet_b: 0xb07a52, drape: 0xe2cba6, drape_b: 0xcf9a6b, drape_g: 0xd9b98c, paint_teal: 0x9c5836, chair: 0xe6d2b4}, Bold: {sofa: 0x0f6b57, velvet: 0x7c1f3c, velvet_b: 0x1d4f8c, drape: 0xd9a12f, drape_b: 0x1d6f73, drape_g: 0xb9432f, paint_teal: 0xe0a526, chair: 0xd9a33b}};

export function makeInside({scene, parse, bytes, tex, prep, rooms, units, touch, tv}) {
  const cache = new Map(), busy = new Map(), fl = {}; let order = [];
  const lit = async n => { const t = await tex(n); t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; t.needsUpdate = true; return t; };
  async function load(key) {
    if (cache.has(key)) { order = [...order.filter(k => k !== key), key]; return cache.get(key); }
    if (!busy.has(key)) busy.set(key, (async () => {
      const plan = units[key], [buf, d, n] = await Promise.all([bytes(`assets/u_${key}.glb`, false), lit(`u_${key}_d.webp`), lit(`u_${key}_n.webp`)]), root = (await parse(buf)).scene;
      const S = {key, plan, g: new THREE.Group(), doors: [], pick: [], lamps: [], curtains: [], soft: [], paint: [], floors: [], roof: [], cloth: [], tvs: [], people: [], set: {D: {value: d}, N: {value: n}}, full: [d, n], bare: null, furnished: true, drawn: false};
      for (const k of [...Object.keys(plan.rooms), 'ext']) { const b = plan.rooms[k] || [0, plan.w, 0, 10]; rooms[key + k] = {mats: [], rt: null, box: [0, 1, 0, 1, 0, 1], own: b}; }
      root.updateMatrixWorld(true); const all = []; root.traverse(o => o.isMesh && all.push(o));
      for (const m of all) {
        let kind = 'I', room = 'ext', name = ''; for (let o = m; o; o = o.parent) { const t = o.name || ''; if (t.startsWith('door_')) { kind = 'D'; name = t.slice(5).split('_')[0].replace(/\.\d+$/, ''); break; } const q = t.match(/^([SFCGTVIM])_([a-zA-Z0-9]+)_(.+)$/); if (q) { [, kind, room, name] = q; break; } }
        prep(m.geometry); const g = m.geometry, src = m.material, mk = key === 'cab' && /^mirror/.test(src.name) ? 'steel' : src.name.replace(/\.\d+$/, '').replace(/_\d$/, s => kind === 'I' ? '' : s); g.applyMatrix4(m.matrixWorld);
        const d = kind === 'D' && plan.doors.find(q => q.name === name); if (d) room = d.room; if (kind === 'S' && mk === 'ceil') { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) if (p.getY(i) > 3.095) p.setY(i, 3.085); }
        let mat; if (kind === 'G') mat = glassMaterial(mk, key + room, false); else if (kind === 'T') { mat = new THREE.MeshBasicMaterial({color: 0x050608}); S.tvs.push(mat); } else mat = interiorMaterial(src, mk, key + room, g.getAttribute('aLM') ? 'lm' : g.getAttribute('aLD') ? 'vl' : 'env', S.set);
        if (mk === 'water') { const b = g.boundingBox || (g.computeBoundingBox(), g.boundingBox), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()); m.geometry = new THREE.PlaneGeometry(z.x, z.z).rotateX(-Math.PI / 2).translate(c.x, c.y, c.z); const t = S.water = ripples(); t.repeat.set(z.x / 1.9, z.z / 1.9); mat = new THREE.MeshBasicMaterial({map: t, transparent: true, opacity: .84, depthWrite: false}); S.wet = mat; }
        const o = new THREE.Mesh(m.geometry, mat); o.userData = {kind, room, mk, name}; if (kind === 'G' || mk === 'sheer') o.renderOrder = 2;
        if (d) { let e = S.doors.find(q => q.p === d); if (!e) { const pv = new THREE.Group(), h = d.hinge === 'a' ? d.a + .035 : d.b - .035; pv.position.set(d.ax === 'x' ? h : d.c, 0, d.ax === 'x' ? d.c : h); S.g.add(pv); e = {name, p: d, pv, open: !d.closed, base: d.closed ? 0 : d.ang, now: d.closed ? 0 : d.ang}; S.doors.push(e); } g.translate(-e.pv.position.x, 0, -e.pv.position.z); e.pv.add(o); o.userData.door = e; S.pick.push(o); continue; }
        const c = kind === 'C' && /-c(\d+)([ab])/.exec(name) ; if (c) { const q = plan.curtains[c[1]], pv = new THREE.Group(), x = c[2] === 'a' ? q.a : q.b; pv.position.x = x; g.translate(-x, 0, 0); pv.add(o); S.g.add(pv); S.curtains.push({pv, k: (q.b - q.a) / 2 / q.w * 1.02, now: 1}); S.cloth.push([o, mk]); S.pick.push(o); o.userData.curtain = true; continue; }
        S.g.add(o); if (kind !== 'G') S.pick.push(o); if (kind === 'I' || kind === 'M') S.soft.push(o); if (/^paint/.test(mk) && kind !== 'M') S.paint.push([o, mat.color.clone()]); if (kind === 'S' && /^floor_(marble|oak)/.test(mk)) S.floors.push([o, mat.map, /oak/.test(mk) ? 1 : 0]); if (/^(ceil|led|led_strip|panel)$/.test(mk) || /^B07(B4SC6SS|HKCRWJH|376VCCS)/.test(mk) && kind === 'I' || mk === 'trim' && kind === 'V') S.roof.push(o);
        const cl = /^B073ZRNDP4/.test(mk) ? 'sofa' : /^B07(QCQ1J7M|J2Z2DT6)/.test(mk) ? 'chair' : /^(velvet|velvet_b|drape|drape_b|drape_g|paint_teal)$/.test(mk) ? mk : null; if (cl) S.cloth.push([o, cl]);
      }
      for (const [o] of S.cloth) o.userData.own = [o.material.map, o.material.color.clone()];
      S.grid = null; S.g.visible = false; scene.add(S.g); S.g.add(S.ring = new THREE.Mesh(new THREE.RingGeometry(.13, .17, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xd9b26a, transparent: true, opacity: .95, polygonOffset: true, polygonOffsetFactor: -4}))); S.ring.visible = false; if (tv.map) for (const m of S.tvs) { m.map = tv.map; m.color.set(0xffffff); }
      cache.set(key, S); order.push(key); busy.delete(key);
      // phones keep only a few flats in memory
      while (touch && order.filter(k => k.length === 1).length > 2) { const old = order.find(k => k.length === 1 && !cache.get(k).g.visible); if (!old) break; drop(old); }
      return S;
    })().catch(e => { busy.delete(key); throw e; }));
    return busy.get(key);
  }
  function drop(key) { const S = cache.get(key); scene.remove(S.g); S.g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); const m = o.material; if (m.map && m.map !== WHITE && m.map !== tv.map && !Object.values(fl).includes(m.map)) m.map.dispose(); m.dispose(); } }); for (const t of [...S.full, ...(S.bare || [])]) t.dispose(); cache.delete(key); order = order.filter(k => k !== key); }
  // set a space down in the world; turned flats face north
  function place(S, x, y, z, turn) {
    S.g.position.set(x, y, z); S.g.rotation.y = turn ? Math.PI : 0; S.turn = turn ? 1 : 0; S.g.updateMatrixWorld(true);
    for (const k of [...Object.keys(S.plan.rooms), 'ext']) { const r = rooms[S.key + k], b = r.own, X = turn ? [x - b[1], x - b[0]] : [x + b[0], x + b[1]], Z = turn ? [z - b[3], z - b[2]] : [z + b[2], z + b[3]]; r.box[0] = X[0]; r.box[1] = X[1]; r.box[2] = Z[0]; r.box[3] = Z[1]; r.box[4] = y; r.box[5] = y + 3; } shared.boxes.forEach(f => f());
  }
  const out = (S, x, z) => S.turn ? [S.g.position.x - x, S.g.position.z - z] : [S.g.position.x + x, S.g.position.z + z], into = (S, x, z) => S.turn ? [S.g.position.x - x, S.g.position.z - z] : [x - S.g.position.x, z - S.g.position.z];
  // where one can walk: 5 cm squares, a hand's breadth away from walls and furniture
  function walkable(S) {
    const P = S.plan, R = Object.values(P.rooms), x0 = Math.min(...R.map(r => r[0])) - .5, x1 = Math.max(...R.map(r => r[1])) + .5, z0 = Math.min(...R.map(r => r[2])) - .5, z1 = Math.max(...R.map(r => r[3])) + .5, g = .05, nx = Math.ceil((x1 - x0) / g), nz = Math.ceil((z1 - z0) / g), b = new Uint8Array(nx * nz), pad = .17;
    const mark = ([a, c, d, e], p) => { for (let j = Math.max(0, Math.floor((d - p - z0) / g)); j < Math.min(nz, Math.ceil((e + p - z0) / g)); j++) for (let i = Math.max(0, Math.floor((a - p - x0) / g)); i < Math.min(nx, Math.ceil((c + p - x0) / g)); i++) b[j * nx + i] = 1; };
    for (const s of P.solid) mark(s, Math.min(s[1] - s[0], s[3] - s[2]) < .03 ? .1 : pad); if (S.furnished) for (const s of P.soft) mark(s, .12); S.grid = {x0, z0, g, nx, nz, b};
  }
  async function look(S, {wall, floor, style, furnished}) { // colours, floors and furniture
    for (const [o, c] of S.paint) o.material.color.copy(c).lerp(new THREE.Color(wall ? WALLS[wall - 1][1] : 0), wall ? 1 : 0);
    const F = FLOOR_SETS[floor || 0]; for (const [o, own, wood] of S.floors) { const n = F[1 + wood]; if (!n) { o.material.map = own; continue; } const k = n + wood; if (!fl[k]) { const t = (await tex('fl_' + n + '.webp')); const had = wood ? 2.4 : 3.6, size = {marble: 3.6, oak: 2.4, grey: 2.4}[n]; t.repeat.set(had / size, had / size); t.needsUpdate = true; fl[k] = t; } o.material.map = fl[k]; }
    const C = STYLES[style]; for (const [o, k] of S.cloth) { const q = k.replace(/-.*/, ''), [map, col] = o.userData.own; if (C && C[q] !== undefined) { o.material.map = /sofa|chair/.test(q) ? WHITE : map; o.material.color.set(C[q]); } else { o.material.map = map; o.material.color.copy(col); } }
    if (S.key.length === 1 && S.furnished !== furnished) { S.furnished = furnished; for (const o of S.soft) o.visible = furnished; for (const p of S.people) p.visible = furnished; walkable(S); if (!furnished && !S.bare) S.bare = await Promise.all([lit(`u_${S.key}_ed.webp`), lit(`u_${S.key}_en.webp`)]); const t = furnished ? S.full : S.bare; S.set.D.value = t[0]; S.set.N.value = t[1]; }
  }
  return {load, place, out, into, walkable, look, cache};
}

/* ---------- the lift ---------- */
const canvasTex = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return [c.getContext('2d'), t]; };
const show = (g, w, h, s, up) => { g.fillStyle = '#0a0d0e'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffb648'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${h * .78}px "DejaVu Sans Mono",Menlo,Consolas,monospace`; g.fillText(s, w * (up ? .6 : .5), h * .54); if (up) { g.beginPath(); const x = w * .25, y = h * .5, k = h * .2 * up; g.moveTo(x, y - k); g.lineTo(x + h * .2, y + k); g.lineTo(x - h * .2, y + k); g.fill(); } };
export const KEYS = [[14, 15], [12, 13], [10, 11], [8, 9], [6, 7], [4, 5], [2, 3], ['G', 1], ['<>', '><'], ['*', '#']]; // what is on the panel, top to bottom
export function makeLift({scene, inside, units, Y0}) {
  const steel = new THREE.MeshStandardMaterial({color: 0xb9bbbd, metalness: .75, roughness: .34, envMapIntensity: .7}), edge = new THREE.MeshBasicMaterial({color: 0x1a1c1d}), G = new THREE.BoxGeometry(.5, 2.1, .03).translate(0, 1.05, 0);
  const L = {open: 0, want: 0, floor: 'G', up: 0, lit: new Set(), halls: {}, at: null};
  // two sliding panels for an opening 1 m wide
  const pair = (g, x, z) => [-1, 1].map(s => { const p = new THREE.Group(), m = new THREE.Mesh(G, steel), e = new THREE.Mesh(new THREE.BoxGeometry(.006, 2.1, .034).translate(-s * .249, 1.05, 0), edge); p.add(m, e); p.position.set(x + s * .25, 0, z); p.userData = {s, x, lift: true}; m.userData.lift = true; g.add(p); return p; });
  const slide = (ps, k) => ps.forEach(p => p.position.x = p.userData.x + p.userData.s * (.25 + k * .47));
  // a lift hall: doors and the small display over each of the two lifts. z is the front of the wall
  function hall(key, g, lifts, z) { const h = {g, lifts, z, doors: lifts.map(x => pair(g, x, z - .07)), k: [0, 0], disp: lifts.map(x => { const [c, t] = canvasTex(256, 110), m = new THREE.Mesh(new THREE.PlaneGeometry(.42, .18), new THREE.MeshBasicMaterial({map: t})); m.position.set(x, 2.37, z + .0225); g.add(m); return [c, t]; })};
    const [c, t] = canvasTex(96, 240); h.call = [c, t]; const m = new THREE.Mesh(new THREE.PlaneGeometry(.12, .3), new THREE.MeshBasicMaterial({map: t})); m.position.set((lifts[0] + lifts[1]) / 2, 1.15, z + .0165); m.userData.lift = true; g.add(m); h.callMesh = m; L.halls[key] = h; paintCall(h, false); h.disp.forEach(d => { show(d[0], 256, 110, 'G', 0); d[1].needsUpdate = true; }); return h; }
  function paintCall(h, on) { const [g, t] = h.call; g.fillStyle = '#8f9294'; g.fillRect(0, 0, 96, 240); for (const [y, s] of [[72, 1], [168, -1]]) { g.beginPath(); g.arc(48, y, 32, 0, 7); g.fillStyle = on && s > 0 ? '#ffd27a' : '#e8e8e4'; g.fill(); g.lineWidth = 4; g.strokeStyle = on && s > 0 ? '#ff9d1e' : '#5c6062'; g.stroke(); g.fillStyle = '#222'; g.beginPath(); g.moveTo(48, y - 15 * s); g.lineTo(62, y + 10 * s); g.lineTo(34, y + 10 * s); g.fill(); } t.needsUpdate = true; }
  const say = () => { const s = String(L.floor); for (const h of Object.values(L.halls)) for (const [c, t] of h.disp) { show(c, 256, 110, s, L.up); t.needsUpdate = true; } if (L.dc) { show(L.dc, 360, 140, s, L.up); L.dt.needsUpdate = true; } };
  const W = 270, H = 1160; function panel() { const g = L.pc; if (!g) return; g.fillStyle = '#17191b'; g.fillRect(0, 0, W, H); g.fillStyle = '#d9b26a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '34px Marcellus,Georgia,serif'; g.fillText('KESHAV', W / 2, 34);
    KEYS.forEach((r, j) => r.forEach((k, i) => { const x = 76 + i * 118, y = 116 + j * 109, on = L.lit.has(k); g.beginPath(); g.arc(x, y, 45, 0, 7); const s = g.createRadialGradient(x - 14, y - 16, 4, x, y, 46); s.addColorStop(0, on ? '#fff6dc' : '#fbfbf8'); s.addColorStop(1, on ? '#ffc45a' : '#a9abab'); g.fillStyle = s; g.fill(); g.lineWidth = 7; g.strokeStyle = on ? '#ff9d1e' : '#55595b'; g.stroke(); g.fillStyle = '#16191a'; const t = k === '*' ? '\u{1F514}\uFE0E' : k === '#' ? '☎' : k === '<>' ? '◂▸' : k === '><' ? '▸◂' : k; g.font = `700 ${typeof k === 'number' || k === 'G' ? 44 : 32}px Mukta,system-ui,sans-serif`; g.fillText(t, x, y + 3); })); L.pt.needsUpdate = true; }
  L.ready = (async () => { const S = await inside.load('cab'); L.cab = S; L.cd = pair(S.g, 0, -.028); const [pc, pt] = canvasTex(W, H), [dc, dt] = canvasTex(360, 140); Object.assign(L, {pc, pt, dc, dt}); for (const q of S.plan.labels) { const m = new THREE.Mesh(new THREE.PlaneGeometry(q.w, q.h), new THREE.MeshBasicMaterial({map: q.k === 'panel' ? pt : dt})); m.position.set(q.x, q.y, q.z); m.rotation.y = Math.PI; if (q.k === 'panel') { m.userData.panel = true; L.panelMesh = m; } S.g.add(m); } panel(); say(); })();
  return Object.assign(L, {
    hall, panel, say, call: (h, on) => paintCall(h, on), key(uv) { const x = uv.x * W, y = (1 - uv.y) * H; for (let j = 0; j < KEYS.length; j++) for (let i = 0; i < 2; i++) if (Math.hypot(x - 76 - i * 118, y - 116 - j * 109) < 56) return KEYS[j][i]; return null; },
    park(h, i) { L.at = {h, i}; const p = new THREE.Vector3(h.lifts[i], 0, h.z); h.g.localToWorld(p); inside.place(L.cab, p.x, p.y, p.z, false); L.cab.g.visible = true; }, // bring the cabin behind a pair of doors
    async doors(to, ms = 1150) { const h = L.at.h, i = L.at.i, a = L.open, t0 = performance.now(); for (;;) { const t = Math.min(1, (performance.now() - t0) / ms); L.open = a + (to - a) * ease(t); slide(L.cd, L.open); slide(h.doors[i], L.open); if (t >= 1) break; await new Promise(requestAnimationFrame); } },
    async travel(to, live) { const n = v => v === 'G' ? 0 : v, a = n(L.floor), b = n(to); if (a === b) return; L.up = b > a ? 1 : -1; const d = Math.abs(b - a), step = Math.max(190, Math.min(520, 3600 / d)); for (let k = 1; k <= d; k++) { say(); await wait(k === 1 || k === d ? step * 1.5 : step); if (!live()) break; L.floor = a + k * L.up || 'G'; } L.floor = to; say(); await wait(260); L.up = 0; say(); }
  });
}
// the brass number beside every front door of a corridor
export function numbers(S) { const lab = S.plan.labels.filter(q => q.k === 'no'); S.no = lab.map(q => { const [c, t] = canvasTex(200, 220), m = new THREE.Mesh(new THREE.PlaneGeometry(q.w, q.h), new THREE.MeshBasicMaterial({map: t})); m.position.set(q.x, q.y, q.z); if (q.s < 0) m.rotation.y = Math.PI; S.g.add(m); return {c, t, q}; });
  const [c, t] = canvasTex(1024, 560), m = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.258), new THREE.MeshBasicMaterial({map: t})); m.position.set((S.plan.core[0] + S.plan.core[1]) / 2, 1.62, CW - .135); m.rotation.y = Math.PI; S.g.add(m); S.big = [c, t]; } // the floor board facing the lifts
export function writeNumbers(S, tower, floor, kind) { { const [c, t] = S.big, mid = (S.plan.core[0] + S.plan.core[1]) / 2, L = S.plan.flats.map(f => [f.n, f.door]), two = v => String(floor * 100 + v), side = s => L.filter(q => (q[1] < mid) === s).map(q => q[0]), txt = a => { const r = []; a.sort((p, q) => p - q).forEach(n => { const l = r[r.length - 1]; l && l[1] === n - 1 ? l[1] = n : r.push([n, n]); }); return r.map(([p, q]) => p === q ? two(p) : `${two(p)} to ${two(q)}`).join(', '); };
    c.fillStyle = '#0e3234'; c.fillRect(0, 0, 1024, 560); c.strokeStyle = '#d9b26a'; c.lineWidth = 8; c.strokeRect(16, 16, 992, 528); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#d9b26a'; c.font = '250px Marcellus,Georgia,serif'; c.fillText(floor, 512, 190); c.font = '44px Marcellus,Georgia,serif'; c.fillStyle = '#f6f1e7'; c.fillText(`Floor, Tower ${tower}`, 512, 335); c.fillRect(60, 388, 904, 2); c.font = '600 44px Mukta,system-ui,sans-serif'; c.textAlign = 'left'; c.fillText('← ' + txt(side(false)), 60, 434); c.textAlign = 'right'; c.fillText(txt(side(true)) + ' →', 964, 496); t.needsUpdate = true; } for (const {c, t, q} of S.no) { c.fillStyle = '#10201f'; c.fillRect(0, 0, 200, 220); c.strokeStyle = '#d9b26a'; c.lineWidth = 6; c.strokeRect(8, 8, 184, 204); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f6e3b5'; c.font = '700 74px Mukta,system-ui,sans-serif'; c.fillText(floor * 100 + q.n, 100, 104); c.font = '600 30px Mukta,system-ui,sans-serif'; c.fillText('Tower ' + tower, 100, 44); c.fillText(kind(q.n), 100, 172); t.needsUpdate = true; } }
