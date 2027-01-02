import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildSite} from './site.js?v=8';
import {buildCars, CAR} from './cars.js?v=8';
import {buildAmenities, PLACES, Y0, areaAt, areaName} from './amenities.js?v=8';
import {shopWalls, clearGround, openLawn, lawnBare, TRACK} from './shops.js?v=8';
import {loadSales, STATUS, crore, lakh} from './sales.js?v=8';
import {buildLawn} from './lawn.js?v=8';
import {buildLife} from './life.js?v=8';
import {interiorMaterial, shared, glassMaterial, outdoor} from './light.js?v=8';

/* ---------- basics ---------- */
const $ = id => document.getElementById(id);
export const FLOORS = 15, BASE = 4.6, STOREY = 3.5;
const floorY = n => BASE + (n - 1) * STOREY;
const ORD = Array.from({length: 16}, (_, n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'));
const ROOM = {bed3: 'Bedroom 3', bed4: 'Bedroom 4', master: 'Master bedroom', bed2: 'Bedroom 2', bath3: 'Bathroom', bath4: 'Bathroom', bathM: 'Master bathroom', bath2: 'Bathroom', powder: 'Guest toilet', kitchen: 'Kitchen', dining: 'Dining', foyer: 'Entrance and mandir', hall: 'Hall', drawing: 'Drawing room', balcony: 'Balcony', lobby: 'Lift lobby', passW: 'Passage', passE: 'Passage'};
const touch = matchMedia('(pointer:coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const canvas = $('view');
const strain = touch ? +(sessionStorage.getItem('ks-lost') || 0) : 0; // how often this phone ran out of graphics memory just now
const PR = strain ? 1 : touch ? 1.5 : 1.75;
// a touch more colour and contrast, done inside the picture itself: a CSS filter would cost phones a whole extra pass
THREE.ShaderChunk.colorspace_fragment += `
if ( linearToOutputTexel( vec4( .5 ) ).r > .6 ) { vec3 g = gl_FragColor.rgb; g = mix( vec3( dot( g, vec3( .213, .715, .072 ) ) ), g, 1.22 ); gl_FragColor.rgb = clamp( ( g - .5 ) * 1.07 + .5, 0., 1. ); }`;
const renderer = new THREE.WebGLRenderer({canvas, antialias: !strain, powerPreference: 'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, PR));
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = touch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(50, 1, .08, 4000);
const maxAniso = Math.min(touch ? 4 : 8, renderer.capabilities.getMaxAnisotropy());

/* ---------- loading with real progress ---------- */
const FILES = {shell: 0, furn: 0, people: 0}; // byte sizes come from assets/sizes.json
let got = 0, need = 1;
const LIGHT = true, GZ = 'DecompressionStream' in window; // one light set of models for every screen, from assets/p/
async function bytes(url, count = true) {
  const light = LIGHT && url.endsWith('.glb'); if (light) url = url.replace(/^assets\/(.+)\.glb$/, GZ ? 'assets/p/$1.bin' : 'assets/p/$1.glb');
  const open = b => light && GZ ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b;
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!count || !r.body) return open(await r.arrayBuffer());
  const parts = [], rd = r.body.getReader(); let n = 0;
  for (;;) {
    const {done, value} = await rd.read();
    if (done) break;
    parts.push(value); n += value.length; got += value.length;
    $('lbar').style.width = Math.min(100, got / need * 100) + '%';
    $('lnum').textContent = (got / 1e6).toFixed(1) + ' MB / ' + (need / 1e6).toFixed(1) + ' MB';
  }
  const out = new Uint8Array(n); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return open(out.buffer);
}
const texLoader = new THREE.TextureLoader();
const SMALL = new Set(['sky.jpg', 'sky_env.jpg', 'light_day.webp', 'light_night.webp', 'grass.jpg', 'paver.jpg']);
export const tex = (name, srgb = true) => new Promise((ok, no) => texLoader.load('assets/' + ((touch && SMALL.has(name)) || name === 'sky_env.jpg' ? 'p/' : '') + name, t => {
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; ok(t);
}, undefined, no));
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
gltf.register(p => { p.textureLoader = new THREE.TextureLoader(); return {name: 'plain-images'}; });
const parse = buf => new Promise((ok, no) => gltf.parse(buf, '', ok, no));

/* ---------- state ---------- */
let plan, grid, mode = 'out', floor = 0, night = false, lamps = true, ready = false;
const flat = new THREE.Group(); flat.visible = false; scene.add(flat);
const others = []; // instanced shells
const isWalk = () => mode === 'in' || mode === 'ground';
const rooms = {}, doors = [], mirrors = [], mixers = [], pick = [], floorPick = [];
let tvMats = [], site, cars = null, watch = false, am = null, ground = null, lawn = null, face = null; const outside = [], indoor = [];
shared.probes = rooms;

function roomAt(x, z) {
  for (const k in plan.rooms) { const r = plan.rooms[k]; if (x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3]) return k; }
  return null;
}

/* ---------- build the flat from the baked GLB ---------- */
const kindOf = m => { // glTF splits names; walk up until one of ours is found
  for (let o = m; o; o = o.parent) {
    const n = o.name || '';
    if (n.startsWith('door_')) return ['D', null, n.slice(5).split('_')[0]];
    const q = n.match(/^([SFCGTVI])_([a-zA-Z0-9]+)_(.+)$/);
    if (q) return [q[1], q[2], q[3]];
  }
  return ['?', null, ''];
};
function prepGeometry(g) {
  const move = (a, b) => { const x = g.getAttribute(a); if (x) { g.setAttribute(b, x); g.deleteAttribute(a); } };
  for (const a of ['position', 'normal']) if (g.getAttribute(a)) g.setAttribute(a, floatAttr(g.getAttribute(a), a));
  move('uv1', 'aLM'); move('_ld', 'aLD'); move('_ln', 'aLN');
}
function addShell(root) {
  root.updateMatrixWorld(true);
  const inst = {};
  const list = []; root.traverse(o => o.isMesh && list.push(o));
  for (const m of list) {
    const [kind, rm, name] = kindOf(m);
    prepGeometry(m.geometry);
    const src = m.material, mk = src.name.replace(/\.\d+$/, '');
    const g = m.geometry; g.applyMatrix4(m.matrixWorld);
    if (kind === 'S' && mk === 'ceil') { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) if (p.getY(i) > 3.095) p.setY(i, 3.085); } // clear of the slab above
    const room = rm || plan.doors.find(d => d.name === name)?.room || 'ext';
    let mat;
    if (kind === 'G') mat = glassMaterial(mk, room, false);
    else if (kind === 'T') { mat = new THREE.MeshBasicMaterial({color: 0x050608}); mat.userData.tv = room; tvMats.push(mat); }
    else mat = interiorMaterial(src, mk, room, g.getAttribute('aLM') ? 'lm' : g.getAttribute('aLD') ? 'vl' : 'env');
    const mesh = new THREE.Mesh(g, mat);
    mesh.userData = {kind, room, mk, name};
    if (kind === 'G' || mk === 'sheer') mesh.renderOrder = 2;
    if (kind === 'D') {
      let d = doors.find(d => d.name === name);
      if (!d) {
        const p = plan.doors.find(d => d.name === name), pv = new THREE.Group();
        const hx = p.hinge === 'a' ? p.a + .035 : p.b - .035;
        pv.position.set(hx, 0, p.c); flat.add(pv);
        d = {name, p, pv, open: !p.closed, base: p.closed ? 0 : p.ang, now: p.closed ? 0 : p.ang}; doors.push(d);
      }
      g.translate(-d.pv.position.x, 0, -d.pv.position.z);
      d.pv.add(mesh); mesh.userData.door = d; pick.push(mesh);
    } else {
      flat.add(mesh);
      if (kind === 'S' && /^(floor|deck)/.test(mk)) floorPick.push(mesh);
      if (kind !== 'G') pick.push(mesh);
      if ('SFCG'.includes(kind) && kind !== 'C') (inst[kind === 'G' ? 'G' : mk + (g.getAttribute('aLM') ? '' : '~')] ??= {mk, kind, src, l: []}).l.push(g);
    }
  }
  // the same shell repeated on every other floor
  for (const k in inst) {
    const {mk, kind, src, l} = inst[k];
    const keep = kind === 'G' ? ['position', 'normal'] : ['position', 'normal', 'uv', 'aLM', 'aLD', 'aLN'];
    const gs = l.map(g => { const c = new THREE.BufferGeometry(); for (const a of keep) if (g.getAttribute(a)) c.setAttribute(a, floatAttr(g.getAttribute(a), a)); c.setIndex(g.index); return c; });
    const g = gs.length > 1 ? mergeGeometries(gs) : gs[0];
    if (!g) continue;
    const mat = kind === 'G' ? glassMaterial(mk, 'ext', true) : interiorMaterial(src, mk, 'ext', g.getAttribute('aLM') ? 'lm' : 'vl');
    const im = new THREE.InstancedMesh(g, mat, FLOORS); im.frustumCulled = false;
    if (kind === 'G' || mk === 'sheer') im.renderOrder = 1;
    im.userData.soft = kind === 'C'; others.push(im); scene.add(im);
  }
  placeFloors();
}
function floatAttr(a, name) { // merge needs one array type per attribute
  if (name === 'aLD' || name === 'aLN') return a.isInterleavedBufferAttribute ? a.clone() : a;
  const n = a.count, s = a.itemSize, o = new Float32Array(n * s);
  for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) o[i * s + c] = a.getComponent(i, c);
  return new THREE.BufferAttribute(o, s);
}
function placeFloors() {
  const m = new THREE.Matrix4();
  for (const im of others) {
    let k = 0;
    for (let i = 1; i <= FLOORS; i++) if (i !== floor && (mode !== 'in' || Math.abs(i - floor) < 2) && !(mode === 'ground' && im.userData.soft && i > 4)) im.setMatrixAt(k++, m.makeTranslation(0, floorY(i), 0));
    im.count = k; im.instanceMatrix.needsUpdate = true;
  }
  if (am) { am.g.visible = mode !== 'in'; for (const o of am.g.children) if (o.userData.kind === 'I' || o.isGroup) o.visible = mode === 'ground'; } flat.visible = floor > 0; flat.position.y = floor ? floorY(floor) : 0; shared.y.value = flat.position.y; shared.boxes.forEach(f => f());
  flat.updateMatrixWorld(true); nearFirst();
}
// phones: draw what is close first, so that walls hide the grounds and the sky before those cost anything
function nearFirst() { const put = (r, n) => r.traverse(o => { if (o.isMesh && !o.renderOrder && !o.material.transparent && !o.isReflector) o.renderOrder = n; }); put(flat, -6); for (const o of others) if (!o.renderOrder) o.renderOrder = -5; if (am) put(am.g, -4); }
function addFurniture(root) {
  root.updateMatrixWorld(true);
  const list = []; root.traverse(o => o.isMesh && list.push(o));
  for (const m of list) {
    const [, room, name] = kindOf(m); prepGeometry(m.geometry); m.geometry.applyMatrix4(m.matrixWorld);
    const mesh = new THREE.Mesh(m.geometry, interiorMaterial(m.material, m.material.name, room, 'vl'));
    mesh.userData = {kind: 'I', room, mk: name, name}; flat.add(mesh); pick.push(mesh);
  }
}

/* ---------- people ---------- */
const CAST = [ // file, x, y, z, heading (0 = faces south)
  ['chef', 7.62, 0, 1.93, 0], ['sofa_m', 9.9, -.06, 9.78, 0], ['desk_w', 4.02, -.05, 2.1, 90],
  ['balcony_w', 10.0, 0, 15.75, 75], ['reader', 11.35, 0, 15.6, -80], ['phone_m', 15.15, 0, 13.05, -150]];
function addPerson(g, [name, x, y, z, a]) {
  const p = g.scene, room = roomAt(x, z);
  p.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    const cut = o.material.name.includes('opacity');
    o.material = interiorMaterial(o.material, 'person', room, 'env');
    if (cut) { o.material.alphaTest = .35; o.material.transparent = false; o.material.side = THREE.DoubleSide; }
    o.userData = {kind: 'P', room, name};
    pick.push(o);
  });
  const w = new THREE.Group(); w.add(p); w.position.set(x, y, z); w.rotation.y = a * Math.PI / 180; flat.add(w);
  if (g.animations[0]) {
    const mx = new THREE.AnimationMixer(p), ac = mx.clipAction(g.animations[0]);
    ac.setLoop(THREE.LoopPingPong); ac.play(); mx.update(Math.random() * 6); mixers.push({mx, w});
  }
  const sh = new THREE.Mesh(blobG, blobM); sh.position.set(0, .012 - y, .02); sh.rotation.x = -Math.PI / 2; w.add(sh);
}
function addIndoor(g, [name, x, y, z, a, room]) {
  g.scene.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; const cut = o.material.name.includes('opacity'); o.material = interiorMaterial(o.material, 'person', room, 'env'); if (cut) { o.material.alphaTest = .35; o.material.transparent = false; o.material.side = THREE.DoubleSide; } o.userData = {kind: 'P', room, name}; });
  const w = new THREE.Group(); w.add(g.scene); w.position.set(x, y - Y0, z); w.rotation.y = a * Math.PI / 180; am.g.add(w); const sh = new THREE.Mesh(blobG, blobM); sh.position.set(0, .012, .02); sh.rotation.x = -Math.PI / 2; w.add(sh);
  const mx = new THREE.AnimationMixer(g.scene), ac = mx.clipAction(g.animations[0]); if (name !== 'runner') ac.setLoop(THREE.LoopPingPong); ac.play(); indoor.push(mx);
}
const blobC = document.createElement('canvas'); blobC.width = blobC.height = 64;
{ const c = blobC.getContext('2d'), g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(10,6,2,.55)'); g.addColorStop(1, 'rgba(10,6,2,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
const blobM = new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(blobC), transparent: true, depthWrite: false}), blobG = new THREE.PlaneGeometry(.95, .75);

const pmrem = new THREE.PMREMGenerator(renderer);

/* ---------- mirrors: a true reflection for the room you are in ---------- */
function addMirrors() {
  for (const m of plan.mirrors) {
    const g = new THREE.PlaneGeometry(m.w, m.h);
    const r = new Reflector(g, {textureWidth: touch ? 384 : 768, textureHeight: touch ? 384 : 768, clipBias: .002, color: 0xf2f2f2, multisample: touch ? 0 : 4});
    r.position.set(m.p[0] + m.n[0] * .004, m.p[1], m.p[2] + m.n[1] * .004); r.rotation.y = Math.atan2(m.n[0], m.n[1]); r.visible = false;
    r.userData = {kind: 'M', room: m.room}; easy(r, false); mirrors.push(r); flat.add(r);
  }
}

// a mirror draws the room a second time: do that on every third picture only, and leave out what stands far outside
function easy(r, far) {
  const draw = r.onBeforeRender; let n = 2;
  r.onBeforeRender = (...q) => { if (r.userData.now) n = 2; if (++n % 3) return; const hid = [...others, lawn?.mesh, ...(far ? scene.children.filter(o => o.isInstancedMesh) : [site.all, am?.g])].filter(o => o?.visible); hid.forEach(o => o.visible = false); draw(...q); hid.forEach(o => o.visible = true); };
}

/* ---------- TV ---------- */
const tvOn = {};
let tvTex;
function setTV(room, on) {
  tvOn[room] = on;
  for (const m of tvMats) if (m.userData.tv === room) { m.map = on ? tvTex : null; m.color.set(on ? 0xffffff : 0x050608); m.needsUpdate = true; }
}

/* ---------- walking ---------- */
const eye = 1.62, pos = new THREE.Vector3(12.8, 0, 6.6); let yaw = 0, pitch = 0, here = null, path = null, bob = 0, vel = 0, turn = 0;
const keys = {};
const cell = (x, z) => { const i = Math.floor((x - plan.grid.x0) / plan.grid.g), j = Math.floor((z - plan.grid.z0) / plan.grid.g); return i < 0 || j < 0 || i >= plan.grid.nx || j >= plan.grid.nz ? -1 : j * plan.grid.nx + i; };
const solid = c => c < 0 || (grid[c >> 3] >> (7 - (c & 7)) & 1);
function doorBlocks(x, z) {
  for (const d of doors) if (!d.open && x > d.p.a - .1 && x < d.p.b + .1 && Math.abs(z - d.p.c) < .24) return true;
  return false;
}
const gCell = (x, z) => { const i = Math.floor((x + 56) / .2), j = Math.floor((z + 70) / .2); return i < 0 || j < 0 || i >= 650 || j >= 680 ? -1 : j * 650 + i; };
const gSolid = (x, z) => { const c = gCell(x, z); return c < 0 || (ground[c >> 3] >> (7 - (c & 7)) & 1) === 1 || (Math.abs(z - 59.9) < .4 && x > 4 && x < 18 && site.gate.k < .8); };
// mark boxes on the walking grid (from byte 0) or the grass grid (from byte 55250), 20 cm cells
function paint(b, from, boxes, on) { for (const [x0, x1, z0, z1] of boxes) for (let j = Math.max(0, Math.floor((z0 + 70) / .2)); j <= Math.min(679, Math.floor((z1 + 70) / .2)); j++) for (let i = Math.max(0, Math.floor((x0 + 56) / .2)); i <= Math.min(649, Math.floor((x1 + 56) / .2)); i++) { const c = j * 650 + i, m = 1 << (7 - (c & 7)); if (on) b[from + (c >> 3)] |= m; else b[from + (c >> 3)] &= ~m; } }
const free = (x, z) => mode === 'ground' ? !gSolid(x, z) : !solid(cell(x, z)) && !doorBlocks(x, z);
function step(dx, dz) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .04)); let moved = false;
  for (let i = 0; i < n; i++) {
    if (free(pos.x + dx / n, pos.z + dz / n)) { pos.x += dx / n; pos.z += dz / n; moved = true; }
    else if (free(pos.x + dx / n, pos.z)) { pos.x += dx / n; moved = true; }
    else if (free(pos.x, pos.z + dz / n)) { pos.z += dz / n; moved = true; }
  }
  return moved;
}
function route(tx, tz) { // A* on a 10 cm lattice
  const G_ = mode === 'ground', S = G_ ? .3 : .1, w = G_ ? 434 : 232, h = G_ ? 453 : 172, X = G_ ? -56 : plan.grid.x0, Z = G_ ? -70 : plan.grid.z0, id = (i, j) => j * w + i;
  const ok = (i, j) => i >= 0 && j >= 0 && i < w && j < h && free(X + i * S, Z + j * S);
  const near = (x, z) => { const a = Math.round((x - X) / S), b = Math.round((z - Z) / S); for (let r = 0; r < 16; r++) { let best = null, bd = 1e9; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && ok(a + i, b + j)) { const d = i * i + j * j; if (d < bd) { bd = d; best = [a + i, b + j]; } } if (best) return best; } return null; };
  const a = near(pos.x, pos.z), b = near(tx, tz); if (!a || !b) return null;
  const G = new Float32Array(w * h).fill(1e9), P = new Int32Array(w * h).fill(-1), heap = [];
  const push = (f, n) => { heap.push([f, n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return t; };
  const H = (i, j) => Math.hypot(i - b[0], j - b[1]); G[id(...a)] = 0; push(H(...a), id(...a)); const goal = id(...b);
  while (heap.length) {
    const n = pop()[1]; if (n === goal) break; const i = n % w, j = (n / w) | 0;
    for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) if (u || v) {
      if (!ok(i + u, j + v) || !ok(i + u, j) || !ok(i, j + v)) continue;
      const m = id(i + u, j + v), g = G[n] + Math.hypot(u, v); if (g < G[m] - 1e-4) { G[m] = g; P[m] = n; push(g + H(i + u, j + v), m); }
    }
  }
  if (P[goal] < 0) return null;
  let pts = []; for (let n = goal; n >= 0; n = P[n]) pts.push([X + (n % w) * S, Z + ((n / w) | 0) * S]); pts.reverse();
  const see = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.ceil(d / .05); for (let t = 1; t < k; t++) if (!free(p[0] + (q[0] - p[0]) * t / k, p[1] + (q[1] - p[1]) * t / k)) return false; return true; };
  const out = [pts[0]]; let i = 0; while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !see(pts[i], pts[j])) j = Math.max(i + 1, j - 3); out.push(pts[j]); i = j; }
  return out.slice(1);
}

/* ---------- outside camera ---------- */
const orbit = {a: -.38, e: .17, d: 116, ta: -.38, te: .17, td: 116, tgt: new THREE.Vector3(9, 23, 14)};
function placeOrbit(dt) {
  const k = 1 - Math.exp(-dt * 5); orbit.a += (orbit.ta - orbit.a) * k; orbit.e += (orbit.te - orbit.e) * k; orbit.d += (orbit.td - orbit.d) * k;
  const t = orbit.tgt, c = Math.cos(orbit.e);
  cam.position.set(t.x + Math.sin(orbit.a) * c * orbit.d, Math.max(1.7, t.y + Math.sin(orbit.e) * orbit.d), t.z + Math.cos(orbit.a) * c * orbit.d);
  cam.lookAt(t);
}
const hl = new THREE.Mesh(new THREE.BoxGeometry(22.9, STOREY - .12, 17.2), new THREE.MeshBasicMaterial({color: 0xffd98a, transparent: true, opacity: .26, depthWrite: false}));
hl.visible = false; scene.add(hl);
const hitBox = new THREE.Mesh(new THREE.BoxGeometry(22.8, FLOORS * STOREY, 17.2)); hitBox.position.set(11, BASE + FLOORS * STOREY / 2 - .2, 8.1); hitBox.updateMatrixWorld();
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function floorUnder(e) {
  aim(e); const h = ray.intersectObject(hitBox)[0]; if (!h) return 0;
  return THREE.MathUtils.clamp(Math.floor((h.point.y - BASE + .4) / STOREY) + 1, 1, FLOORS);
}
function aim(e) { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, cam); }
function hover(n, e) {
  if (!n && dealN && mode === 'out') { hl.visible = true; hl.position.set(11, floorY(dealN) + 1.35, 8.15); $('tag').hidden = true; canvas.classList.remove('hot'); return; }
  hl.visible = n > 0; $('tag').hidden = !n; canvas.classList.toggle('hot', n > 0);
  if (n) { hl.position.set(11, floorY(n) + 1.35, 8.15); $('tag').textContent = ORD[n] + ' floor' + (sales ? ', ' + STATUS[sales.of(n).status][0].toLowerCase() : ''); if (e) $('tag').style.transform = `translate(${Math.min(innerWidth - 170, e.clientX + 18)}px,${Math.max(8, e.clientY - 46)}px)`; }
}

/* ---------- moving between views ---------- */
const keep = h => history.replaceState(null, '', location.pathname + location.search + h); // the address always opens the place you are in
let fly = null; const look = new THREE.Vector3(9, 1.5, 62);
function stopWatch() { if (!watch) return; watch = false; shiftView(); cam.fov = innerWidth < innerHeight ? 62 : 46; cam.updateProjectionMatrix(); ui(); }
function watchCar() { if (watch) return stopWatch(); if (!cars) return; watch = true; hover(0); $('lift').hidden = $('help').hidden = $('places').hidden = true; label(null); cars.time = cars.drive.gate - 6; look.set(4, 1.5, 68); cam.clearViewOffset(); cam.fov = innerWidth < innerHeight ? 78 : 58; cam.updateProjectionMatrix(); ui(); }
function say(t, ms = 3800) { const n = $('note'); n.textContent = t; n.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => n.hidden = true, ms); }
function ui() {
  const inn = mode === 'in', gnd = mode === 'ground', walk_ = inn || gnd;
  $('intro').hidden = mode !== 'out' || watch; $('b-car').hidden = walk_ || !cars; $('b-car').textContent = watch ? L('Stop following', 'Stop') : L('Watch a car arrive', 'See a car'); $('b-car').setAttribute('aria-pressed', watch); $('where').hidden = !walk_; $('b-out').hidden = false; $('b-out').classList.toggle('on', !walk_ && !tourOn); $('b-lift').classList.toggle('on', inn && !tourOn); $('b-places').classList.toggle('on', gnd && !tourOn); $('b-tour').classList.toggle('on', tourOn); $('b-tour').textContent = tourOn ? 'Stop tour' : 'Tour'; $('stick').hidden = !touch || !walk_ || tourOn; document.body.classList.toggle('touring', tourOn); $('b-lamp').hidden = !inn; $('b-map').hidden = !walk_;
  $('map').hidden = !(walk_ && mapOn); blocks.visible = statOn && mode === 'out'; $('legend').hidden = !blocks.visible; $('b-stat').hidden = walk_ || !sales; $('b-loc').hidden = walk_; $('b-stat').setAttribute('aria-pressed', statOn); $('b-deal').hidden = !(inn && sales); if (inn && sales) { const f = sales.of(floor); $('b-deal').textContent = f.status === 'sold' ? 'Sold. See details' : crore(f.price) + ', ' + STATUS[f.status][0].toLowerCase(); }
  $('wfloor').textContent = gnd ? 'Ground level' : floor ? ORD[floor] + ' floor' : ''; document.body.classList.toggle('walking', walk_);
  $('b-lift').textContent = L(inn ? 'Lift' : 'Choose floor', 'Floors');
  [...$('keys').children].forEach(b => b.setAttribute('aria-current', gnd ? b.dataset.n === '0' : +b.dataset.n === floor && inn));
}
const wait = ms => new Promise(r => setTimeout(r, ms));
// changing place: the picture you were looking at stays up and melts into the new one
const snap = $('snap'), sx = snap.getContext('2d'); let cutT = 0;
function cutFrom() { renderer.render(scene, cam); snap.width = canvas.width; snap.height = canvas.height; sx.drawImage(canvas, 0, 0); snap.style.transition = 'none'; snap.style.opacity = 1; snap.hidden = false; clearTimeout(cutT); }
function cutTo() { requestAnimationFrame(() => requestAnimationFrame(() => { snap.style.transition = calm ? 'none' : 'opacity .32s ease-out'; snap.style.opacity = 0; cutT = setTimeout(() => snap.hidden = true, 380); })); }
async function warm(part) { // everything goes to the graphics chip while the building is seen from outside, a little in each picture
  const seen = new Set(), list = []; part.traverse(o => { for (const m of [o.material].flat()) if (m) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap']) { const t = m[k]; if (t?.isTexture && t.image && !seen.has(t.source)) { seen.add(t.source); list.push(t); } } });
  for (const t of list) { const s = performance.now(); try { renderer.initTexture(t); } catch { } if (performance.now() - s > 3) await new Promise(r => requestAnimationFrame(r)); }
}
// draw every part once into a single dot, a few in each picture, so that no shader or shape is left to prepare later
const LAY = 7, dotCam = new THREE.PerspectiveCamera(); let mirrorsReady = false;
async function rehearse(part) {
  const all = part === scene, kinds = [mirrors[0], all && am && am.mirror].filter(Boolean).map(m => m.getRenderTarget()); // the gym mirror is made differently from the ones in the flat
  const list = []; part.traverse(o => { if (o.isMesh && !o.isReflector && !o.userData.met) list.push(o); });
  scene.traverse(o => { if (o.isLight) o.layers.enable(LAY); }); // without the lights the parts would be prepared in a form that is never used
  dotCam.layers.set(LAY); dotCam.far = 9000; dotCam.updateProjectionMatrix();
  while (list.length) {
    const t0 = performance.now();
    while (list.length && performance.now() - t0 < 7) {
      const few = list.splice(0, 6), back = []; for (const o of few) { o.userData.met = true; back.push([o, o.visible, o.frustumCulled]); o.layers.enable(LAY); o.frustumCulled = false; o.visible = true; for (let q = o.parent; q; q = q.parent) if (!q.visible) { back.push([q, false, q.frustumCulled]); q.visible = true; } }
      dotCam.position.copy(cam.position); dotCam.updateMatrixWorld(); renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); renderer.autoClear = false; renderer.render(scene, dotCam); renderer.setScissorTest(false);
      const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; for (const t of kinds) { renderer.setRenderTarget(t); renderer.render(scene, dotCam); } renderer.setRenderTarget(null); renderer.toneMapping = tm; renderer.autoClear = true; // the same once more the way mirrors draw it
      for (const [o, v, c] of back.reverse()) { o.visible = v; o.frustumCulled = c; } for (const o of few) o.layers.disable(LAY);
    }
    await new Promise(r => requestAnimationFrame(r));
  }
  if (all && !mirrorsReady) for (const m of [am?.mirror, ...mirrors]) if (m) { // and each mirror by itself, seen as one dot, with what it shows added bit by bit
    const see = [], eyeM = m.camera; (m === am?.mirror ? am.g : m === mirrors[0] ? flat : m).traverse(o => { if (o.isMesh && !o.isReflector) see.push(o); }); scene.traverse(o => { if (o.isLight) o.layers.enable(LAY - 1); });
    while (see.length || eyeM.layers.mask !== 1) {
      const few = see.splice(0, 60); if (few.length) { eyeM.layers.set(LAY - 1); few.forEach(o => o.layers.enable(LAY - 1)); } else eyeM.layers.set(0);
      const v = m.visible, pv = []; for (let q = m.parent; q; q = q.parent) { pv.push([q, q.visible]); q.visible = true; }
      m.layers.enable(LAY); m.visible = true; m.userData.now = true; m.updateWorldMatrix(true, false); dotCam.position.set(0, 0, 3).applyMatrix4(m.matrixWorld); dotCam.lookAt(m.getWorldPosition(new THREE.Vector3())); dotCam.updateMatrixWorld();
      renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); renderer.autoClear = false; renderer.render(scene, dotCam); renderer.autoClear = true; renderer.setScissorTest(false);
      m.layers.disable(LAY); m.visible = v; m.userData.now = false; pv.forEach(([q, w]) => q.visible = w); few.forEach(o => o.layers.disable(LAY - 1)); await new Promise(r => requestAnimationFrame(r));
    }
  }
}
// every change of place is a flight seen from outside: nothing ever goes dark
const outFov = () => innerWidth < innerHeight ? 62 : 50;
function takeOff() { // where the flight starts: in front of the balcony, above the spot on the ground, or where the camera is
  const was = mode, n = floor; if (was === 'out') return; cutFrom();
  const p = was === 'in' ? new THREE.Vector3(8.6, floorY(n) + 2.4, 27) : new THREE.Vector3(pos.x + Math.sin(yaw) * 9, 15, pos.z + Math.cos(yaw) * 9), t = was === 'in' ? new THREE.Vector3(8.6, floorY(n) + 1.2, 8) : new THREE.Vector3(pos.x, 1, pos.z);
  mode = 'out'; path = null; face = null; ring.visible = false; lawn?.show(false); if (am) am.mirror.visible = false; mirrors.forEach(m => m.visible = false); floor = 0; placeFloors(); cam.clearViewOffset(); cam.fov = outFov(); cam.near = .4; cam.position.copy(p); cam.lookAt(t); cam.updateProjectionMatrix(); cutTo();
}
async function flyTo(b, qb) { // up, across and down again, like a drone
  const a = cam.position.clone(), qa = cam.quaternion.clone(), d = a.distanceTo(b), lift = Math.min(26, d * .2), f0 = cam.fov, f1 = outFov();
  await tween(Math.min(1700, 850 + d * 7), t => { const s = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; cam.position.lerpVectors(a, b, s); cam.position.y += Math.sin(Math.PI * s) * lift; cam.quaternion.slerpQuaternions(qa, qb, Math.min(1, s * 1.1)); cam.fov = f0 + (f1 - f0) * s; cam.updateProjectionMatrix(); });
}
async function prepare(part) { // shaders are built side by side in the background where the device allows it
  await warm(part); const a = renderer.compileAsync(part, cam, scene), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(mirrors[0].getRenderTarget());
  const b = renderer.compileAsync(part, cam, scene); renderer.setRenderTarget(null); renderer.toneMapping = tm; await Promise.race([Promise.all([a, b]).catch(() => {}), wait(6000)]); await rehearse(part);
}
/* ---------- prices, sold and available floors, location ---------- */
let sales = null, dealN = 0, statOn = false; const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(22.9, STOREY - .22, 17.2), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: .5, depthWrite: false}), FLOORS); blocks.visible = false; blocks.frustumCulled = false; blocks.renderOrder = 4; scene.add(blocks);
function closeDeal() { dealN = 0; $('deal').hidden = true; hover(0); }
function openDeal(n) { // the flat on one floor: price, status, and a ready WhatsApp message
  if (!sales) return goFloor(n); if (fly) return; for (const k of ['lift', 'help', 'places']) $(k).hidden = true; $('note').hidden = true; label(null); stopWatch(); const f = sales.of(n), D = sales.D, [s, k] = STATUS[f.status], sold = f.status === 'sold'; dealN = n; if (mode === 'out') hover(n); $('tag').hidden = true;
  $('d-n').textContent = ORD[n] + ' floor'; $('d-s').textContent = s; $('deal').style.setProperty('--k', k); $('d-p').textContent = crore(f.price); $('d-p').hidden = $('d-e').hidden = sold; $('d-e').textContent = `Loan instalment about ${lakh(sales.monthly(n))} a month`; $('d-f').textContent = D.flat + ', whole floor'; $('d-a').textContent = `About ${D.area.toLocaleString('en-IN')} sq ft`; $('d-b').textContent = `About ${D.balcony} sq ft`;
  $('d-wa').href = sales.whatsapp(n); $('d-wa').textContent = sold ? 'Ask for a similar flat' : 'I like this, send on WhatsApp'; $('d-go').hidden = mode === 'in' && floor === n; $('d-m').textContent = (sold ? '' : `Instalment for a ${D.loan.share}% loan over ${D.loan.years} years at ${D.loan.rate}%. `) + (D.sample ? 'Sample prices and availability.' : ''); $('deal').hidden = false; $('deal').scrollTop = 0;
}
function paintFloors() { const c = new THREE.Color(), m = new THREE.Matrix4(); for (let n = 1; n <= FLOORS; n++) { blocks.setMatrixAt(n - 1, m.makeTranslation(11, floorY(n) + 1.35, 8.15)); blocks.setColorAt(n - 1, c.set(STATUS[sales.of(n).status][1])); } blocks.instanceMatrix.needsUpdate = blocks.instanceColor.needsUpdate = true; }
async function setStat(on) { if (!sales) return; if (on && isWalk()) await goOut(); statOn = on; if (on) { paintFloors(); closeDeal(); say((matchMedia('(pointer:coarse)').matches ? 'Tap' : 'Click') + ' a floor to see its price', 4000); } ui(); }
loadSales().then(s => { sales = s; for (const b of $('keys').children) { const f = s.of(b.dataset.n); if (f) { b.dataset.s = f.status; b.style.setProperty('--k', STATUS[f.status][1]); b.setAttribute('aria-label', `${ORD[b.dataset.n]} floor, ${STATUS[f.status][0]}`); } } $('legend').replaceChildren(...['available', 'hold', 'sold'].map(k => { const e = document.createElement('span'); e.style.setProperty('--k', STATUS[k][1]); e.textContent = s.count(k) + ' ' + STATUS[k][0].toLowerCase(); return e; })); if (location.hash === '#availability') setStat(true); ui(); }).catch(e => { console.warn('prices', e); $('b-stat').hidden = true; });
let where = null; function showLoc(on) { if (on === !$('loc').hidden) return; if (on) { stopTour(); closeDeal(); for (const k in keys) keys[k] = false; } $('loc').hidden = !on; if (on) where ||= import('./loc.js?v=7').then(m => m.mountLocation($('loc-in'))).catch(() => { where = null; showLoc(false); say('The map could not load. Check your connection and try again'); }); }
$('deal-x').onclick = closeDeal; $('d-go').onclick = () => { const n = dealN; closeDeal(); goFloor(n); }; $('b-deal').onclick = () => openDeal(floor); $('b-stat').onclick = () => setStat(!statOn); $('b-loc').onclick = () => showLoc(true); $('loc-x').onclick = () => showLoc(false); addEventListener('keydown', e => { if (e.key === 'Escape') { showLoc(false); closeDeal(); } });
let mapOn = true, tourOn = false; const L = (a, b) => b; // short labels beside the icons
// where to stand for a good look at each room: x, z, then the point to look at
const SPOTS = {hall: [10.7, 8.9, 5.4, 12.0], drawing: [12.1, 9.0, 15.8, 12.4], dining: [10.9, 5.9, 6.4, 7.3], kitchen: [7.7, 4.7, 7.2, 1], master: [4.7, 9.0, 1.0, 12.6], bed2: [17.3, 9.0, 21, 12.6], bed3: [4.7, 4.1, 1, .6], bed4: [17.3, 4.1, 21, .6], bathM: [3.3, 7.9, .4, 7], balcony: [6.4, 15.6, 16, 14.6]};
async function goFloor(n, room) {
  if (n === 0) return goPlace(PLACES[1]);
  if (fly) return; stopWatch(); closeDeal(); $('lift').hidden = true; hover(0);
  if (!ready) { pending = n; say('Bringing in the furniture, one moment', 60000); return; }
  if (mode !== 'in' && !calm && !tourOn) { // fly to the balcony of that floor
    fly = true; $('intro').hidden = true; takeOff(); floor = n; placeFloors(); cam.clearViewOffset();
    const b = new THREE.Vector3(8.0, floorY(n) + 1.65, 17.4); await flyTo(b, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(b, new THREE.Vector3(8.3, floorY(n) + 1.4, 8), cam.up)));
  }
  cutFrom(); floor = n; mode = 'in'; fly = null; face = null; lawn?.show(false); if (am) am.mirror.visible = false; shiftView(); placeFloors();
  pos.set(12.8, 0, 6.35); yaw = Math.PI + .62; pitch = -.03; path = null; here = null; const at = SPOTS[room]; if (at) { const q = free(at[0], at[1]) ? at : nearFree(at[0], at[1]); pos.set(q[0], 0, q[1]); yaw = Math.atan2(-(at[2] - pos.x), -(at[3] - pos.z)); pitch = -.12; for (const d of doors) if (d.name !== 'main') setDoor(d, true, true); } // entry, looking across dining and hall to the balcony
  setDoor(doors.find(d => d.name === 'main'), false, true);
  cam.fov = innerWidth < innerHeight ? 78 : 64; cam.updateProjectionMatrix(); ui();
  keep('#floor-' + n + (at ? '/' + room : ''));
  cutTo(); canvas.focus({preventScroll: true});
  if (!goFloor.told && !tourOn) { goFloor.told = true; say(touch ? 'Move the round stick to walk, drag to look around' : 'Walk with the arrow keys. You can also click doors, the TV and lamps', 6500); }
}
async function goOut() {
  if (!isWalk() || fly) return; cutFrom();
  mode = 'out'; floor = 0; here = null; face = null; path = null; lawn?.show(false); if (am) am.mirror.visible = false; placeFloors(); shiftView(); cam.fov = innerWidth < innerHeight ? 62 : 46; cam.updateProjectionMatrix(); orbit.d = orbit.td * .7; mirrors.forEach(m => m.visible = false); ui();
  keep(''); cutTo();
}
/* ---------- places on the ground ---------- */
async function goPlace(p) {
  if (fly) return; stopWatch(); closeDeal(); $('lift').hidden = $('places').hidden = $('help').hidden = true; label(null);
  if (!am || !ground || !am.set_ || (/^(shops|clubhouse|hall)$/.test(p.id) && !am.more)) { pendingPlace = p; say('Opening the grounds, one moment', 60000); return; }
  const [x, z] = p.at, ang = Math.atan2(-(p.look[0] - x), -(p.look[1] - z));
  if (!calm && !tourOn && !(mode === 'ground' && Math.hypot(pos.x - x, pos.z - z) < 16)) { fly = true; $('intro').hidden = true; takeOff(); cam.clearViewOffset(); for (const o of am.g.children) if (o.userData.kind === 'I' || o.isGroup) o.visible = true;
    await flyTo(new THREE.Vector3(x + Math.sin(ang) * 9, 3, z + Math.cos(ang) * 9), new THREE.Quaternion().setFromEuler(new THREE.Euler(-.06, ang, 0, 'YXZ'))); }
  cutFrom(); mode = 'ground'; fly = null; floor = 0; placeFloors(); shiftView(); mirrors.forEach(m => m.visible = false);
  pos.set(x, 0, z); if (!free(x, z)) { const q = nearFree(x, z); pos.set(q[0], 0, q[1]); } yaw = ang; pitch = p.pitch ?? -.03; path = null; here = null; face = null; vel = 0;
  cam.fov = innerWidth < innerHeight ? 78 : 66; cam.updateProjectionMatrix(); ui(); if (p.id) keep('#' + p.id);
  cutTo(); canvas.focus({preventScroll: true});
  if (!goPlace.told && !tourOn) { goPlace.told = true; say(touch ? 'Move the round stick to walk, drag to look around' : 'Walk with the arrow keys or the buttons. Click a car, a floor or the ground to go there', 6500); }
}
function nearFree(x, z) { for (let r = .2; r < 9; r += .2) for (let a = 0; a < 6.28; a += .3) if (free(x + Math.cos(a) * r, z + Math.sin(a) * r)) return [x + Math.cos(a) * r, z + Math.sin(a) * r]; return [x, z]; }
function goCar(c) { // stand beside the front wing and look at it
  if (c[5]) return watchCar(); if (c[4]) return say(`This one is passing by. ${touch ? 'Tap' : 'Click'} a parked car to walk up to it`);
  const [k, x, z, a] = c, tries = [[3.9, 2.0], [3.9, -2.0], [4.6, 0], [0, 2.6], [0, -2.6], [-3.9, 2], [-3.9, -2]].map(([f, s]) => [x + Math.cos(a) * f + Math.sin(a) * s, z - Math.sin(a) * f + Math.cos(a) * s]);
  const was = mode; mode = 'ground'; const at = tries.find(q => !gSolid(...q)) || nearFree(...tries[0]); mode = was; const target = {x, z};
  if (mode === 'ground' && Math.hypot(pos.x - x, pos.z - z) < 40) { path = route(at[0], at[1]); if (path) { face = target; label(CAR[k]); return; } }
  goPlace({at, look: [x, z], pitch: -.2}); setTimeout(() => say(CAR[k]), 900);
}
let pendingPlace = null, extra = null; // the shops and the clubhouse are made ready last, one thing at a time
async function openMore() { await extra; try { await prepare(am.g); } catch (e) { console.warn('shops', e); } am.more = true; placeFloors(); if (pendingPlace) { const p = pendingPlace; pendingPlace = null; $('note').hidden = true; goPlace(p); } }
function label(t, e) { const g = $('tag'); g.hidden = !t; if (t) { g.textContent = t; if (e) g.style.transform = `translate(${Math.min(innerWidth - 210, e.clientX + 18)}px,${Math.max(8, e.clientY - 46)}px)`; else g.style.transform = `translate(${innerWidth / 2 - 60}px,${innerHeight * .3}px)`; clearTimeout(label.t); if (!e) label.t = setTimeout(() => g.hidden = true, 3500); } }
const bx = new THREE.Box3(), im = new THREE.Matrix4(), lr = new THREE.Ray(), hp = new THREE.Vector3();
const place3 = () => PLACES.map(p => [p, new THREE.Box3(new THREE.Vector3(p.box[0], 0, p.box[2]), new THREE.Vector3(p.box[1], p.box[4], p.box[3]))]); const zones = place3();
function outsideHit(e) { // nearest of: a floor, a car, a place
  aim(e); let best = null, bd = 1e9; const take = (d, v) => { if (d < bd) { bd = d; best = v; } };
  const h = ray.intersectObject(hitBox)[0]; if (h) take(h.distance, ['floor', THREE.MathUtils.clamp(Math.floor((h.point.y - BASE + .4) / STOREY) + 1, 1, FLOORS)]);
  if (cars) for (const c of cars.list) { im.makeRotationY(c[3]).setPosition(c[1], .1, c[2]).invert(); lr.copy(ray.ray).applyMatrix4(im); bx.min.set(-2.5, 0, -1); bx.max.set(2.5, 1.6, 1); if (lr.intersectBox(bx, hp)) take(hp.distanceTo(lr.origin) - (mode === 'out' ? 4 : 0), ['car', c]); }
  if (mode === 'out') for (const [p, b] of zones) if (ray.ray.intersectBox(b, hp)) take(hp.distanceTo(ray.ray.origin), ['place', p]);
  return best && [...best, bd];
}
const nameOf = w => !w ? '' : w[0] === 'floor' ? ORD[w[1]] + ' floor' : w[0] === 'car' ? CAR[w[1][0]] : w[1].name;
function doOutside(w) { if (w[0] === 'floor') openDeal(w[1]); else if (w[0] === 'car') goCar(w[1]); else goPlace(w[1]); }
function groundClick(e) {
  aim(e); const area = areaAt(pos.x, pos.z); ray.far = 60; const near = am.pick.length ? ray.intersectObjects(am.pick, false).find(h => h.object.visible) : null; ray.far = Infinity;
  const w = area && area !== 'park' ? null : outsideHit(e); if (w && (!near || w[2] < near.distance)) return doOutside(w);
  if (near) { const u = near.object.userData, q = near.point; if (u.room === 'lob' && q.z < 2.3 && q.x > 7.9 && q.x < 14.1 && q.y < 2.7) { $('lift').hidden = false; return; } if (u.kind === 'T') return setTV(u.room, !tvOn[u.room]); if (/^(led|panel|B07374|B07376|B07HKCRWJH|B07B4SC6SS)/.test(u.mk) && area) return setLamps(!lamps); }
  const t = near && near.point.y > .6 ? near.distance : -(ray.ray.origin.y - Y0) / ray.ray.direction.y; let x, z; if (near && near.point.y > .6) { x = near.point.x; z = near.point.z; } else { if (!(t > 0) || t > 90) return; x = ray.ray.origin.x + ray.ray.direction.x * t; z = ray.ray.origin.z + ray.ray.direction.z * t; }
  path = route(x, z); if (path && path.length === 1 && Math.hypot(path[0][0] - pos.x, path[0][1] - pos.z) < .4) path = null; face = !path || near && near.point.y > .6 ? {x, z} : null;
}
function tween(ms, f) { return new Promise(ok => { const t0 = performance.now(); (function go() { const t = Math.min(1, (performance.now() - t0) / ms); f(t); t < 1 ? requestAnimationFrame(go) : ok(); })(); }); }
function setDoor(d, open, now) { if (!d) return; d.open = open; if (now) d.now = open ? d.p.ang : 0; }
function setNight(on) {
  night = on; if (on) lamps = true; document.body.classList.toggle('night', on); site.night(on); lightTarget();
  $('b-night').textContent = on ? 'Day' : 'Night'; $('b-night').setAttribute('aria-pressed', on); lampLabel();
}
function setLamps(on) { lamps = on; lightTarget(); lampLabel(); }
function lampLabel() { $('b-lamp').textContent = L(lamps ? 'Lights off' : 'Lights on', 'Lights'); $('b-lamp').setAttribute('aria-pressed', lamps); }
const lt = {sun: 1, lamp: 1}; 
function lightTarget() { lt.sun = night ? 0.012 : 1; lt.lamp = lamps ? 1 : 0; }

/* ---------- clicks on things ---------- */
const LAMP = /led|B07374|B073772|B07B4SC6SS|B07376|B07HKCRWJH|B07QHJZLR9|B075X2FW6F|B0824FBQF3|B07MF1RQV5/;
function whatIs(h) {
  const u = h.object.userData;
  if (u.door) return ['door', u.door];
  if (u.kind === 'T') return ['tv', u.room];
  if (h.point.z < 2.3 && h.point.x > 10.8 && h.point.x < 14.2 && h.point.y - flat.position.y < 2.3 && here === 'lobby') return ['lift'];
  if (LAMP.test(u.mk)) return ['lamp'];
  if (u.kind === 'S' && /^(floor|deck)/.test(u.mk) || /^B07B4Z7W5W|^B0719STM6D|^B07QB8KFWH|^B0725Z73ZP|^B075Z8GYS8|^B07QHL2CWB/.test(u.mk)) return ['walk', h.point];
  return ['walk', h.point]; // a wall, a sofa, a table: walk up to it
}
function hitInside(e) { aim(e); ray.far = 30; const h = ray.intersectObjects(pick, false).find(h => h.object.visible); ray.far = Infinity; return h && whatIs(h); }
function act(w) {
  if (!w) return; const [k, v] = w;
  if (k === 'door') { if (Math.hypot(pos.x - (v.p.a + v.p.b) / 2, pos.z - v.p.c) < .45) return say('Step away from the door first'); setDoor(v, !v.open); }
  else if (k === 'tv') setTV(v, !tvOn[v]);
  else if (k === 'lamp') setLamps(!lamps);
  else if (k === 'lift') $('lift').hidden = false;
  else if (k === 'walk') { path = route(v.x, v.z); if (path && path.length === 1 && Math.hypot(path[0][0] - pos.x, path[0][1] - pos.z) < .25) path = null; face = !path || v.y - flat.position.y > .5 ? {x: v.x, z: v.z} : null; if (path) { ring.position.set(v.x, .02, v.z); ring.visible = true; } }
}
const ring = new THREE.Mesh(new THREE.RingGeometry(.13, .17, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xd9b26a, transparent: true, opacity: .95, depthTest: true, polygonOffset: true, polygonOffsetFactor: -4}));
ring.visible = false; flat.add(ring);

/* ---------- input ---------- */
const ptr = new Map(); let drag = 0, pinch = 0, hoverT = 0;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, {x: e.clientX, y: e.clientY}); drag = 0; canvas.focus({preventScroll: true}); });
canvas.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId);
  if (!p) { if (performance.now() - hoverT < 60 || e.pointerType === 'touch' || fly) return; hoverT = performance.now(); if (mode === 'out') { if (!watch) { const w = outsideHit(e); hover(w && w[0] === 'floor' ? w[1] : 0, e); if (w && w[0] !== 'floor') label(nameOf(w), e); canvas.classList.toggle('hot', !!w); } }
    else if (mode === 'ground') { const a = areaAt(pos.x, pos.z), w = a && a !== 'park' ? null : outsideHit(e); label(w && w[2] < 70 ? nameOf(w) : null, e); canvas.classList.toggle('hot', !!w); } else { const w = hitInside(e); canvas.classList.toggle('hot', !!w && w[0] !== 'walk'); } return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; drag += Math.abs(dx) + Math.abs(dy);
  if (fly || drag < 5) return;
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch && mode === 'out') zoom(pinch / d); pinch = d; return; }
  if (mode === 'out') { if (!dealN) hover(0); orbit.ta -= dx * .005; orbit.te = THREE.MathUtils.clamp(orbit.te + dy * .004, -.28, 1.1); }
  else { const s = touch ? .0052 : .0034; yaw += dx * s; pitch = THREE.MathUtils.clamp(pitch + dy * s, -1.25, 1.25); }
});
const up = e => { if (!ptr.delete(e.pointerId)) return; pinch = 0; if (e.type !== 'pointerup' || drag > 7 || fly || !plan) return; if (mode === 'out') { const w = !watch && outsideHit(e); if (w) { label(null); doOutside(w); } else if (!watch && ground) { aim(e); const t = -ray.ray.origin.y / ray.ray.direction.y, x = ray.ray.origin.x + ray.ray.direction.x * t, z = ray.ray.origin.z + ray.ray.direction.z * t; if (t > 0 && x > -54 && x < 72 && z > -68 && z < 64) goPlace({at: [x, z], look: [x - Math.sin(orbit.a) * 20, z - Math.cos(orbit.a) * 20]}); } } else if (mode === 'ground') groundClick(e); else act(hitInside(e)); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
const zoom = k => orbit.td = THREE.MathUtils.clamp(orbit.td * k, 34, 190);
canvas.addEventListener('wheel', e => { e.preventDefault(); if (mode === 'out') zoom(1 + e.deltaY * .001); else { cam.fov = THREE.MathUtils.clamp(cam.fov + e.deltaY * .02, 35, 80); cam.updateProjectionMatrix(); } }, {passive: false});
const MOVE = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
addEventListener('keydown', e => {
  if (e.key === 'Escape') { $('lift').hidden = $('help').hidden = $('places').hidden = true; return; }
  if (e.target.closest?.('#lift,#help,#places,#pad,#zoom') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (MOVE.includes(e.code)) { e.preventDefault(); keys[e.code] = true; path = null; ring.visible = false; if (mode === 'out') {  } }
  keys.shift = e.shiftKey;
});
addEventListener('keyup', e => { keys[e.code] = false; keys.shift = e.shiftKey; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const PAD = {up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight'};
for (const b of document.querySelectorAll('#pad button')) {
  const on = e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); path = null; ring.visible = false; keys[PAD[b.dataset.k]] = true; }, off = () => keys[PAD[b.dataset.k]] = false;
  b.addEventListener('pointerdown', on); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, off);
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); keys[PAD[b.dataset.k]] = true; } }); b.addEventListener('keyup', off); b.addEventListener('blur', off);
}
let zt = 0; const zoomBy = d => { if (mode === 'out' && !watch) zoom(d > 0 ? .82 : 1.22); else { cam.fov = THREE.MathUtils.clamp(cam.fov - d * 8, 22, 84); cam.updateProjectionMatrix(); } };
for (const [id, d] of [['z-in', 1], ['z-out', -1]]) { const b = $(id); b.addEventListener('pointerdown', () => { zoomBy(d); zt = setInterval(() => zoomBy(d * .5), 180); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => clearInterval(zt)); b.addEventListener('keydown', e => e.key === 'Enter' && zoomBy(d)); }
$('plist').innerHTML = PLACES.map((p, i) => `<button type="button" data-i="${i}">${p.name}</button>`).join('');
$('plist').addEventListener('click', e => { const b = e.target.closest('button'); if (b) goPlace(PLACES[b.dataset.i]); });
$('keys').innerHTML = Array.from({length: FLOORS + 1}, (_, i) => FLOORS - i).map(n => `<button type="button" data-n="${n}" aria-label="${n ? ORD[n] + ' floor' : 'Ground floor lobby'}">${n || 'G'}</button>`).join('');
$('keys').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { const n = +b.dataset.n; if (mode === 'in' && n === floor) $('lift').hidden = true; else if (mode === 'in' || !n) goFloor(n); else openDeal(n); } });
$('keys').addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b && mode === 'out') hover(+b.dataset.n); $('tag').hidden = true; });
$('keys').addEventListener('pointerleave', () => mode === 'out' && hover(0));
const toggle = id => { closeDeal(); for (const k of ['lift', 'help', 'places']) $(k).hidden = k === id ? !$(k).hidden : true; };
$('b-lift').onclick = () => toggle('lift'); $('b-help').onclick = () => toggle('help'); $('lift-x').onclick = () => $('lift').hidden = true; $('help-x').onclick = () => $('help').hidden = true;
$('b-out').onclick = goOut; $('b-places').onclick = () => toggle('places'); $('places-x').onclick = () => $('places').hidden = true; $('b-car').onclick = watchCar; $('b-night').onclick = () => site && setNight(!night); $('b-lamp').onclick = () => setLamps(!lamps);
$('b-map').onclick = () => { mapOn = !mapOn; $('b-map').textContent = L(mapOn ? 'Hide plan' : 'Show plan', 'Plan'); $('b-map').setAttribute('aria-pressed', mapOn); ui(); };
$('b-map').textContent = L(mapOn ? 'Hide plan' : 'Show plan', 'Plan');

/* ---------- phone layout: round stick, icon menu ---------- */
const sv = {x: 0, y: 0, id: null};
document.body.classList.add('ph', touch ? 'hand' : 'lap'); $('tog').append(...['b-night', 'b-lamp', 'b-car', 'b-map', 'b-stat', 'b-loc', 'b-help'].map($)); $('b-places').textContent = 'Places'; $('b-out').textContent = 'Outside'; $('b-help').textContent = 'Help'; $('b-stat').textContent = 'Sold or free'; $('b-lamp').textContent = 'Lights'; $('bar').append($('b-out'));
if (touch) {
  const st = $('stick'), kn = st.firstElementChild, mv = e => { const b = st.getBoundingClientRect(); let x = (e.clientX - b.left) / b.width * 2 - 1, y = (e.clientY - b.top) / b.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } sv.x = x; sv.y = y; kn.style.transform = `translate(${x * 36}px,${y * 36}px)`; }, off = () => { sv.x = sv.y = 0; sv.id = null; kn.style.transform = ''; };
  st.addEventListener('pointerdown', e => { e.preventDefault(); sv.id = e.pointerId; st.setPointerCapture(e.pointerId); path = null; face = null; ring.visible = false; mv(e); }); st.addEventListener('pointermove', e => e.pointerId === sv.id && mv(e));
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) st.addEventListener(t, off); addEventListener('blur', off); st.addEventListener('contextmenu', e => e.preventDefault());
}
/* ---------- guided tour ---------- */
let tourId = 0, glide = null, cine = null;
const cap = t => { $('cap').textContent = t || ''; $('cap').hidden = !t; }, ease = t => t * t * (3 - 2 * t), turnTo = a => Math.atan2(Math.sin(a), Math.cos(a));
function stopTour() { if (!tourOn) return; tourOn = false; tourId++; path = null; glide = null; if (cine) { cine = null; if (mode === 'out') { orbit.a = Math.atan2(cam.position.x - orbit.tgt.x, cam.position.z - orbit.tgt.z); orbit.ta = orbit.a; } } cap(''); ui(); }
// a walk through several stops at an even pace: rounded corners, soft starts and stops, the head turning like a person's
function planWalk(stops, pace) {
  const legs = [], x0 = pos.x, z0 = pos.z; let at = [x0, z0];
  for (const st of stops) {
    pos.x = at[0]; pos.z = at[1]; let p = [at, ...(route(...st.to) || [st.to])];
    for (let k = 0; k < 3; k++) p = p.flatMap((q, i) => i === p.length - 1 ? [q] : i === 0 ? [q, [q[0] * .25 + p[1][0] * .75, q[1] * .25 + p[1][1] * .75]] : [[q[0] * .75 + p[i + 1][0] * .25, q[1] * .75 + p[i + 1][1] * .25], [q[0] * .25 + p[i + 1][0] * .75, q[1] * .25 + p[i + 1][1] * .75]]);
    const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); legs.push({...st, p, L}); at = p[p.length - 1];
  }
  pos.x = x0; pos.z = z0; return new Promise(done => glide = {legs, i: 0, s: 0, v: 0, w: 0, pace, hold: legs[0].stay ?? 1, done});
}
const along = (g, s) => { let i = 1; while (i < g.L.length - 1 && g.L[i] < s) i++; const a = g.p[i - 1], b = g.p[i] || a, t = Math.min(1, Math.max(0, (s - g.L[i - 1]) / Math.max(1e-6, g.L[i] - g.L[i - 1]))); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
function stepGlide(dt) {
  const G_ = glide, g = G_.legs[G_.i], end = g.L[g.L.length - 1], left = end - G_.s, big = G_.pace > 3; if (!G_.said && (G_.i === 0 || G_.s > end * .4)) { G_.said = true; if (g.say) cap(g.say); }
  G_.v += (Math.min(G_.pace, Math.sqrt(2 * (big ? 2.6 : 1.3) * left) + .02) - G_.v) * (1 - Math.exp(-(big ? 2.2 : 3.2) * dt)); G_.s = Math.min(end, G_.s + G_.v * dt); const q = along(g, G_.s); pos.x = q[0]; pos.z = q[1];
  const see = g.look && left < (g.from ?? (big ? 9 : 2.2)), f = see ? g.look : along(g, Math.min(end, G_.s + (big ? 4 : 1.5))), far = Math.hypot(f[0] - pos.x, f[1] - pos.z), err = far > .15 ? turnTo(Math.atan2(-(f[0] - pos.x), -(f[1] - pos.z)) - yaw) : 0;
  for (let k = 0; k < 3; k++) { const h = dt / 3; G_.w += (7 * turnTo(err) - 5.2 * G_.w) * h; G_.w = THREE.MathUtils.clamp(G_.w, -1.5, 1.5); } yaw += G_.w * dt; pitch = damp(pitch, see ? g.tilt ?? -.06 : -.03, 2, dt);
  if (left < .06 && (G_.hold -= dt) <= 0) { G_.i++; G_.s = 0; G_.said = false; if (G_.i >= G_.legs.length) { glide = null; G_.done(); } else G_.hold = G_.legs[G_.i].stay ?? 1; }
}
function stepCine(dt) { // one slow camera move
  cine.t = Math.min(1, cine.t + dt / cine.s); const u = cine.t * .75 + ease(cine.t) * .25, m = (a, b) => a.map((v, i) => v + (b[i] - v) * u), p = m(...cine.p), l = m(...cine.l); if (mode === 'ground') { pos.x = p[0]; pos.z = p[2]; yaw = Math.atan2(-(l[0] - p[0]), -(l[2] - p[2])); }
  cam.position.set(...p); cam.lookAt(...l); if (cine.t >= 1) { const d = cine.done; cine.done = null; d?.(); }
}
async function startTour() {
  if (tourOn) return stopTour(); if (fly) return; if (!ready || !am || !ground) { say('Getting the tour ready, one moment', 3000); return; }
  stopWatch(); closeDeal(); statOn = false; for (const k of ['lift', 'help', 'places']) $(k).hidden = true; $('note').hidden = true; const me = ++tourId, was = night, tall = innerWidth < innerHeight; tourOn = true; ui();
  const live = () => tourOn && me === tourId, until = p => Promise.race([p, (async () => { while (live()) await wait(80); })()]);
  const move = (s, p, l) => until(new Promise(done => cine = {t: 0, s, p, l, done})), walkOn = (stops, pace) => until(planWalk(stops, pace)), dark = async () => cutFrom(), light = cutTo;
  const shot = async (text, s, p, l) => { if (!live()) return; await dark(); if (!live()) return light(); cap(text); const m = move(s, p, l); await wait(60); light(); await m; };
  if (isWalk()) await goOut(); if (was) setNight(false); if (!live()) return;
  const k = tall ? 1.34 : 1, far = p => [11 + (p[0] - 11) * k, p[1] * k, 8 + (p[2] - 8) * k]; cam.clearViewOffset();
  cap('Keshav Apartments: 15 floors, one 4 BHK flat on each'); await shot('Keshav Apartments: 15 floors, one 4 BHK flat on each', 5.5, [far([-62, 52, 112]), far([-26, 26, 84])], [[11, 23, 8], [11, 26, 8]]); if (!live()) return;
  cine = null; await dark(); if (cars) cars.time = cars.drive.gate + 1.6; await goPlace({at: [12.6, 57], look: [10, 20]}); if (!live()) return;
  await walkOn([{to: [16.6, 38], say: 'Entrance gate and driveway', look: [12, 14], stay: 0}, {to: [11, 14.4], look: [11, 6], stay: 0}, {to: [11, 7.6], say: 'Entrance lobby', look: [11.3, 1], stay: .9}], 5.6); if (!live()) return;
  for (const d of doors) if (d.name !== 'main') setDoor(d, true, true);
  await goFloor(9); if (!live()) return;
  await walkOn([{to: [10.6, 6.1], say: '9th floor: dining', look: [7, 7], from: 9, tilt: -.16, stay: .8}, {to: [7.7, 4.6], say: 'Kitchen', look: [7.2, 1], tilt: -.14, stay: 1.2}, {to: [4.5, 9.2], say: 'Master bedroom', look: [1.2, 12], tilt: -.12, stay: 1.2}, {to: [7.6, 9.5], say: 'Hall', look: [5.4, 11.6], tilt: -.05, stay: 1.1}, {to: [12.7, 9.2], say: 'Drawing room', look: [15.4, 11.6], tilt: -.12, stay: 1.2}, {to: [12.75, 14.75], say: 'Balcony view from the 9th floor', look: [10.2, 40], from: 1.4, tilt: -.1, stay: 2}], 1.95); if (!live()) return;
  await dark(); await goPlace({at: [35, 34], look: [48, 18]}); if (!live()) return;
  await shot('Swimming pool', 3.8, [[33, 3.4, 33], [38, 2.4, 34.5]], [[48, .6, 18], [49, .8, 17]]); await shot('Gym', 3.8, [[46.8, 1.7, -6.4], [44.6, 1.65, -9.2]], [[42, 1.1, -18], [41.6, 1.1, -17]]);
  if (am.more) { await shot('Shops inside the gate', 4, [[-20, 2.3, -4.2], [-25, 1.8, -5.4]], [[-36, 1.6, -15], [-37, 1.6, -15]]); await shot('Grocery', 3.4, [[-44.9, 1.7, -13.4], [-43.6, 1.6, -15]], [[-46.4, 1.2, -20.6], [-46, 1.2, -20.6]]); await shot('Clubhouse', 3.8, [[50.6, 1.8, -30.9], [48.6, 1.7, -32.2]], [[44.8, 1.3, -41.5], [45.4, 1.3, -42]]); await shot('Party lawn', 3.8, [[-18.6, 3, -29], [-21.5, 2.2, -31]], [[-35, 1, -49], [-34, 1.1, -50]]); }
  await shot('Basketball court', 3.8, [[37, 3.2, 41], [40.5, 2.1, 42.5]], [[53, 1, 46], [53, 1, 46]]); await shot('Kids play area', 3.8, [[-12, 3.6, 17], [-17, 2.2, 16.5]], [[-28, .8, 11], [-28, .9, 11]]); await shot('Garden', 3.8, [[-4, 3.2, 52], [-9, 2.2, 47]], [[-28, 1.2, 40], [-29, 1.4, 41]]); if (!live()) return;
  cine = null; await goOut(); if (!live()) return; setNight(true); await shot('Keshav Apartments in the evening', 6.5, [far([60, 22, 88]), far([30, 38, 100])], [[11, 24, 8], [11, 26, 8]]); if (!live()) { setNight(was); return; }
  await dark(); setNight(was); orbit.a = orbit.ta = .19; stopTour(); placeOrbit(1); shiftView(); light(); say(touch ? 'Tap a floor or a place to look around yourself' : 'Click a floor or a place to look around yourself', 5000);
}
$('b-tour').onclick = startTour;
canvas.addEventListener('pointerdown', stopTour); for (const k of ['bar', 'tog']) $(k).addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.id !== 'b-tour' && b.id !== 'b-map') stopTour(); }, true);
addEventListener('keydown', e => { if (MOVE.includes(e.code) || e.key === 'Escape') stopTour(); });

/* ---------- plan inset ---------- */
const mctx = $('map').getContext('2d');
function drawMap() {
  const s = 20, o = 10; mctx.clearRect(0, 0, 460, 352); mctx.fillStyle = '#0e3234ee'; mctx.fillRect(0, 0, 460, 352);
  mctx.lineWidth = 3; mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
  for (const k in plan.rooms) { if (k === 'shaft' || k === 'duct') continue; const [a, b, c, d] = plan.rooms[k];
    mctx.fillStyle = k === here ? '#d9b26a' : '#f6f1e7'; mctx.fillRect(o + a * s + 1.5, o + c * s + 1.5, (b - a) * s - 3, (d - c) * s - 3); }
  mctx.fillStyle = '#142223'; mctx.font = '600 21px Mukta,sans-serif';
  for (const [t, x, z] of [['Hall', 8.4, 11.2], ['Drawing', 14.2, 11.2], ['Dining', 8.2, 6.7], ['Kitchen', 7.6, 2.5], ['Master', 2.6, 11.2], ['Bed 2', 19.4, 11.2], ['Bed 3', 2.6, 2.3], ['Bed 4', 19.4, 2.3], ['Balcony', 11, 15.2], ['Lift', 12.5, 3.6]]) mctx.fillText(t, o + x * s, o + z * s);
  mctx.save(); mctx.translate(o + pos.x * s, o + pos.z * s); mctx.rotate(-yaw); mctx.fillStyle = '#b3261e'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 3; mctx.beginPath(); mctx.moveTo(0, -15); mctx.lineTo(10, 11); mctx.lineTo(0, 5); mctx.lineTo(-10, 11); mctx.closePath(); mctx.stroke(); mctx.fill(); mctx.restore();
}

function drawSite() {
  const c = mctx, k = 2.55, X = x => 62 + (x + 56) * k, Z = z => 4 + (z + 70) * k, box = (r, col) => { c.fillStyle = col; c.fillRect(X(r[0]), Z(r[2]), (r[1] - r[0]) * k, (r[3] - r[2]) * k); };
  c.clearRect(0, 0, 460, 352); c.fillStyle = '#0e3234ee'; c.fillRect(0, 0, 460, 352); box([-56, 74, -70, 60], '#56733f'); box([-56, 74, 64, 66], '#8b8f94');
  box([7.5, 14.5, 44, 66], '#d9c7ab'); box([-9, 31, -8, 26], '#d9c7ab'); box([1, 21, -18, -8], '#d9c7ab'); c.fillStyle = '#d9c7ab'; c.beginPath(); c.arc(X(11), Z(36), 13 * k, 0, 7); c.fill(); c.fillStyle = '#5b8f9b'; c.beginPath(); c.arc(X(11), Z(36), 3.4 * k, 0, 7); c.fill();
  c.strokeStyle = '#d9c7ab'; c.lineWidth = 5; c.beginPath(); c.ellipse(X(-29), Z(41), 19.5 * k, 13 * k, 0, 0, 7); c.stroke(); c.fillStyle = '#3f8f99'; c.beginPath(); c.ellipse(X(-33), Z(8), 16 * k, 11.6 * k, 0, 0, 7); c.fill();
  box([41, 55, 12, 28], '#4fc0d4'); c.strokeStyle = '#b5503a'; c.lineWidth = 6; c.beginPath(); TRACK.forEach(q => c.lineTo(X(q[0]), Z(q[1]))); c.closePath(); c.stroke(); box([-46, -19, -58, -28], '#7ba356'); box([40.3, 65.7, -44.6, -26], '#b88a4c'); box([-48, -18, -21, -13], '#a86f4a'); box([-49.5, -14.5, -13, -6.8], '#d9c7ab'); box([38, 66, 38, 53], '#c0603c'); box([-12, 34, -46, -18], '#6d7b84'); box([37, 66, -20, -2], '#a98d6a'); box([-.1, 22, -.1, 14], '#f6f1e7');
  c.fillStyle = '#fff'; c.font = '600 17px Mukta,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [t, x, z] of [['Parking', 11, -32], ['Gym', 41, -13], ['Games', 60, -9], ['Pool', 48, 20], ['Kids', -33, 8], ['Garden', -29, 41], ['Court', 52, 45.5], ['Shops', -33, -17], ['Party lawn', -32.5, -43], ['Clubhouse', 53, -35], ['Gate', 11, 55]]) c.fillText(t, X(x), Z(z)); c.fillStyle = '#142223'; c.fillText('Tower', X(11), Z(7));
  c.save(); c.translate(X(pos.x), Z(pos.z)); c.rotate(-yaw); c.fillStyle = '#e0301f'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 4); c.lineTo(-9, 10); c.closePath(); c.stroke(); c.fill(); c.restore();
}

/* ---------- frame ---------- */
const view = new THREE.Frustum(), vm = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.3), still = () => {}; let life = null;
function seen(w, reach) { // people out of sight cost nothing: no drawing, no moving
  ball.center.copy(w.position); ball.center.y += 1; if (w.parent && w.parent !== scene) ball.center.y += w.parent.position.y; const on = ball.center.distanceTo(cam.position) < reach && view.intersectsSphere(ball), s = w.children[0];
  if (s.visible !== on) { s.visible = on; if (on) { delete s.updateMatrixWorld; s.matrixWorldNeedsUpdate = true; } else s.updateMatrixWorld = still; } return on;
}
const clock = new THREE.Clock(); let exposure = 1.2, mapT = 0;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
function walk(dt) {
  let f = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0) , s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), t = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0);
  if (sv.id !== null) { const dz = v => Math.abs(v) < .12 ? 0 : (Math.abs(v) - .12) / .88 * Math.sign(v); f = -dz(sv.y) * 1.25; t = -dz(sv.x) * Math.abs(dz(sv.x)) ** .4 * .95; }
  turn = damp(turn, t * 1.75, 10, dt); yaw += turn * dt;
  const gnd = mode === 'ground', sp = (keys.shift ? 3.2 : 1.75) * (gnd ? 1.65 : 1); let moving = false;
  if (glide) stepGlide(Math.min(dt, .09)); else if (path) {
    const q = path[0], dx = q[0] - pos.x, dz = q[1] - pos.z, d = Math.hypot(dx, dz);
    if (d < .08) { path.shift(); if (!path.length) { path = null; ring.visible = false; } }
    else { const m = Math.min(d, (gnd ? 4.2 : 2.1) * dt), ty = Math.atan2(-dx, -dz); let a = ((ty - yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; if (!ptr.size && (path.length > 1 || d > .5)) yaw += a * (1 - Math.exp(-3.2 * dt)); pos.x += dx / d * m; pos.z += dz / d * m; moving = true; }
  } else {
    vel = damp(vel, f * sp, 9, dt); const sv = s * sp * .8;
    if (Math.abs(vel) > .02 || sv) moving = step((-Math.sin(yaw) * vel + Math.cos(yaw) * sv) * dt, (-Math.cos(yaw) * vel - Math.sin(yaw) * sv) * dt);
  }
  if (face && !path) { let a = Math.atan2(-(face.x - pos.x), -(face.z - pos.z)) - yaw; a = ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; yaw += a * (1 - Math.exp(-4 * dt)); pitch = damp(pitch, -.16, 3, dt); if (Math.abs(a) < .02 || ptr.size || f || t) face = null; }
  if (moving && !calm) bob += dt * 8.2;
  cam.position.set(pos.x, (gnd ? Y0 : flat.position.y) + eye + (calm ? 0 : Math.sin(bob) * .012), pos.z); cam.rotation.set(pitch, yaw, 0, 'YXZ');
  if (gnd) { const n = areaName(pos.x, pos.z); if (n !== here) { here = n; $('wroom').textContent = n; } am.mirror.visible = mirrorsReady && areaAt(pos.x, pos.z) === 'gym'; mapT += dt; if (mapOn && mapT > .08) { mapT = 0; drawSite(); } return; }
  const r = roomAt(pos.x, pos.z);
  if (r && r !== here) { here = r; $('wroom').textContent = ROOM[r] || ''; }
  for (const m of mirrors) m.visible = mirrorsReady && m.userData.room === here;
  mapT += dt; if (mapOn && mapT > .08) { mapT = 0; drawMap(); }
}
function frame() {
  const raw = Math.min(.25, clock.getDelta()); even = Math.abs(raw - even) > .03 ? raw : even + (raw - even) * .2; const dt = Math.min(.2, even); // real time, so a slow phone still walks at full speed
  shared.sun.value = damp(shared.sun.value, lt.sun, 4, dt); shared.lamp.value = damp(shared.lamp.value, lt.lamp, 6, dt);
  if (isWalk()) { walk(dt); if (cine) stepCine(Math.min(dt, .09)); } else if (cine) stepCine(Math.min(dt, .09)); else if (!fly) { if (keys.ArrowLeft) orbit.ta -= dt; if (keys.ArrowRight) orbit.ta += dt; if (keys.ArrowUp) orbit.te = Math.min(1.1, orbit.te + dt * .6); if (keys.ArrowDown) orbit.te = Math.max(-.28, orbit.te - dt * .6); if (!calm && !ptr.size && !hl.visible && $('lift').hidden && $('places').hidden && !Object.values(keys).some(Boolean)) orbit.ta += dt * .012; placeOrbit(dt); }
  if (am) am.near(cam.position, mode === 'ground' || !!fly);
  for (const d of doors) { const t = d.open ? d.p.ang : 0; d.now = damp(d.now, t, 5, dt); d.pv.rotation.y = (d.now - d.base) * Math.PI / 180; }
  view.setFromProjectionMatrix(vm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const reach = mode === 'in' ? 75 : 190;
  if (floor) for (const {mx, w} of mixers) if (seen(w, reach)) mx.update(dt * 1.15);
  for (const m of outside) if (seen(m.w, reach)) m.update(dt * 1.15);
  if (life) for (const u of life.folk) { if (u.home && !floor) continue; life.step(u, dt, cam.position); if (seen(u.g, reach) && u.g.visible) u.mx.update(dt); }
  const ga = mode === 'ground' && areaAt(pos.x, pos.z), openAir = mode === 'ground' ? !ga : mode !== 'in' || here === 'balcony';
  const want = night ? (openAir ? 2.4 : 1.55) : openAir ? 1.25 : ga === 'park' ? 1.55 : (lamps ? 1.7 : 2.5); exposure = damp(exposure, want, 2.2, dt); renderer.toneMappingExposure = exposure;
  site.tick(dt, cam, mode === 'in'); cars?.tick(dt, cam, isWalk()); site.gate.want = cars?.gateCall || (mode === 'ground' && Math.hypot(pos.x - 11, pos.z - 59.9) < 6.5) ? 1 : 0; lawn?.tick(cam, mode === 'ground'); if (floor || mode === 'ground') for (const m of indoor) m.update(dt);
  if (watch && mode === 'out' && !fly) { // camera beside the driveway, following the arriving car
    cam.position.set(14.9, 2.1, 46.5); look.lerp(cars.at, 1 - Math.exp(-dt * 4)); cam.lookAt(look.x, 1.6, look.z); if (cars.time > cars.drive.stop + 4) stopWatch(); }
  // keep it smooth on slower graphics: step the resolution down when frames run long
  slow = damp(slow, raw, 1.2, raw);
  if (frames > 60 && !settled && !fly && performance.now() - qAt > 1300) { // aim for 45 pictures a second; if fewer pixels do not help, something else is holding the device back, so go back to the sharp picture
    const set = q => { quality = q; qAt = performance.now(); renderer.setPixelRatio(Math.min(devicePixelRatio, PR) * quality); size(); };
    if (before && slow > before * .93) { settled = true; set(Math.min(1, quality + .16)); } else if (slow > 1 / 44 && quality > .55) { before = slow; set(Math.max(.52, quality - .16)); } else before = 0;
  }
  const nr = mode === 'out' && !fly ? .4 : .08; if (cam.near !== nr) { cam.near = nr; cam.updateProjectionMatrix(); }
  renderer.render(scene, cam);
  frames++;
}
let slow = 1 / 60, even = 1 / 60, quality = 1, qAt = 0, before = 0, settled = false;
let frames = 0;
function shiftView() { const w = innerWidth, h = innerHeight; if (mode === 'out' && !fly && !watch && w > 700 && w > h) cam.setViewOffset(w, h, -w * .13, 0, w, h); else cam.clearViewOffset(); }
function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; if (mode === 'out') { shiftView(); cam.fov = w < h ? 62 : 46; orbit.td = Math.max(orbit.td, w < h ? 138 : 116); } cam.updateProjectionMatrix(); }
addEventListener('resize', size);
if (touch) document.querySelector('.ck').textContent = 'Tap';
if (touch) { // keep the phone awake while the tour is open, and recover if the phone takes the graphics memory back
  const awake = () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); }; awake(); document.addEventListener('visibilitychange', awake); addEventListener('pointerup', awake, {once: true});
  let lost = false; const again = () => { if (strain > 1) { say('This phone is low on memory. Close other apps and tabs, then open the page again', 60000); return; } sessionStorage.setItem('ks-lost', strain + 1); location.reload(); }; // one or two lighter tries, never an endless reload
  $('view').addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; if (!document.hidden) again(); }); document.addEventListener('visibilitychange', () => { if (lost && !document.hidden) again(); }); setTimeout(() => { if (!lost) sessionStorage.removeItem('ks-lost'); }, 90000);
}

/* ---------- start ---------- */
let tourSoon = false, pending = 0, pendingRoom = '';
(async () => {
  try {
    const sizes = await (await fetch('assets/sizes.json')).json();
    need = sizes.shell_p; plan = await (await fetch('assets/plan.json')).json();
    for (const k of [...Object.keys(plan.rooms), 'ext']) rooms[k] = {mats: [], rt: null, box: plan.rooms[k]};
    shared.rng.value.set(plan.rng, plan.rngn);
    const [gb, lmd, lmn, sh, env] = await Promise.all([bytes('assets/grid.bin', false), tex('light_day.webp'), tex('light_night.webp'), bytes('assets/shell.glb'), tex('room_env.jpg')]); env.anisotropy = 1; env.minFilter = THREE.LinearMipmapLinearFilter; shared.env.value = env;
    grid = new Uint8Array(gb);
    for (const [t, u] of [[lmd, shared.lmD], [lmn, shared.lmN]]) { t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; t.needsUpdate = true; u.value = t; }
    site = await buildSite({scene, renderer, tex, BASE, STOREY, FLOORS, touch: true, shared, rooms, pmrem});
    addShell((await parse(sh)).scene); addMirrors(); size(); lightTarget(); ui(); placeOrbit(1);
    tvTex = await tex('tv.jpg');
    renderer.compile(scene, cam);
    renderer.setAnimationLoop(frame);
    const pl = PLACES.find(p => '#' + p.id === location.hash); if (pl) pendingPlace = pl; if (location.hash === '#evening') setNight(true); if (location.hash === '#location') showLoc(true); if (location.hash === '#tour') tourSoon = true; const m = location.hash.match(/^#floor-(\d+)(?:\/(\w+))?$/); if (m && m[1] >= 1 && m[1] <= FLOORS) { pending = +m[1]; pendingRoom = m[2]; }
    await wait(60); $('load').style.opacity = 0; setTimeout(() => $('load').remove(), 650);
    const grounds = (async () => { am = await buildAmenities({scene, parse, bytes, tex, plan, rooms, shared, interiorMaterial, glassMaterial, prepGeometry, touch: true, tvMats}); easy(am.mirror, true); const gb2 = new Uint8Array(await bytes('assets/ground.bin', false)); { const c = clearGround(); paint(gb2, 55250, openLawn, 1); paint(gb2, 55250, c, 0); paint(gb2, 55250, lawnBare(), 0); paint(gb2, 0, c, 0); paint(gb2, 0, openLawn, 0); paint(gb2, 0, shopWalls(), 1); } ground = gb2.subarray(0, 55250); lawn = buildLawn({scene, mask: gb2.subarray(55250), touch: true}); placeFloors(); setTV('gym', true); setTV('games', true); await prepare(am.g); await prepare(site.all); am.set_ = true; try { const lg = (await parse(await bytes('assets/lounger.glb', false))).scene; lg.traverse(o => { if (o.isMesh) { o.castShadow = true; o.material = outdoor({map: o.material.map, color: o.material.color}); } }); for (const [x, z] of [[38.9, 10], [38.9, 13], [38.9, 15.6], [38.9, 18.6], [38.9, 21.2], [38.9, 24]]) { const c = lg.clone(); c.position.set(x, .13, z); c.rotation.y = Math.PI; scene.add(c); } } catch (e) { console.warn('loungers', e); } if (pendingPlace) { const p = pendingPlace; if (am.more || !/^(shops|clubhouse|hall)$/.test(p.id)) { pendingPlace = null; $('note').hidden = true; goPlace(p); } }
      extra = am.loadMore().then(() => { shared.boxes.forEach(f => f()); placeFloors(); }).catch(e => console.warn('shops', e));
      await Promise.all([['desk_f', 4.05, Y0, 5.2, 90, 'lob'], ['runner', 40.7, Y0 + .2, -7.55, 180, 'gym'], ['gym_m', 45.2, Y0, -14.6, -40, 'gym'], ['tt_m', 54.7, Y0, -11.5, 0, 'games'], ['reader', 54.4, Y0, -6.9, 180, 'games']].map(async c => { try { addIndoor(await parse(await bytes('assets/' + c[0] + '.glb', false)), c); } catch (e) { console.warn(c[0], e); } })); })().catch(e => console.warn('grounds', e));
    // furniture and people follow while the visitor looks at the building
    const fb = await bytes('assets/furn.glb', false); addFurniture((await parse(fb)).scene); setTV('hall', true); nearFirst(); await prepare(flat);
    { ready = true; if (pending) { const p = pending; pending = 0; $('note').hidden = true; goFloor(p, pendingRoom); } }
    await Promise.all(CAST.map(async c => { try { addPerson(await parse(await bytes('assets/' + c[0] + '.glb', false)), c); } catch (e) { console.warn(c[0], e); } }));
    await Promise.all(site.kids.map(async ([n, x, y, z, a]) => { try { // sunlit people on the grounds
      const g = await parse(await bytes('assets/' + n + '.glb', false)), w = new THREE.Group(); w.add(g.scene); w.position.set(x, y, z); w.rotation.y = a * Math.PI / 180;
      g.scene.traverse(o => { if (o.isMesh) { const q = o.material; o.material = outdoor({map: q.map, color: q.color, name: q.name}); o.castShadow = true; o.frustumCulled = false; if (/opacity/.test(o.material.name)) { o.material.alphaTest = .35; o.material.transparent = false; o.material.side = THREE.DoubleSide; } } });
      scene.add(w); const mx = new THREE.AnimationMixer(g.scene); mx.w = w; mx.clipAction(g.animations[0]).setLoop(THREE.LoopPingPong).play(); outside.push(mx);
    } catch (e) { console.warn(n, e); } }));
    const carsIn = buildCars({scene, parse, bytes, touch: true}).then(c => { cars = c; ui(); }).catch(e => console.warn('cars', e));
    ready = true; if (pending) { const p = pending; pending = 0; $('note').hidden = true; goFloor(p, pendingRoom); }
    const lifeIn = grounds.then(() => buildLife({scene, flat, parse, inside: m => { return interiorMaterial(m, 'person', 'hall', 'env'); }})).then(l => life = l).catch(e => console.warn('people', e));
    Promise.all([carsIn, grounds]).then(() => prepare(scene)).catch(e => console.warn('prepare', e)).then(() => { mirrorsReady = true; openMore(); if (tourSoon) { tourSoon = false; startTour(); } return lifeIn; }).then(() => prepare(scene)).catch(e => console.warn('prepare', e)); // mirrors draw everything a second way: they start once the building is ready, people who arrive later are prepared after that
  } catch (e) { console.error(e); $('ltext') && ($('ltext').textContent = 'The 3D view could not load. Check your connection and reload the page.'); }
})();
// small hook used by the automated checks
window.tour = {renderer, scene, cam, get life() { return life; }, get glide() { return glide; }, get cine() { return cine; }, startTour, stopTour, watchCar, goPlace, PLACES, goCar, outsideHit, get am() { return am; }, get site() { return site; }, THREE, free: (x, z) => free(x, z), get cars() { return cars; }, goFloor, setNight, setLamps, act, route, get state() { return {mode, floor, here, ready, x: pos.x, z: pos.z, yaw, frames, all: mirrorsReady, doors: doors.map(d => [d.name, d.open]), tv: tvOn, info: renderer.info.render}; }, look(x, z, y, p = 0) { pos.set(x, 0, z); yaw = y; pitch = p; path = null; }, orbit};
