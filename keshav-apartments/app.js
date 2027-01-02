import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {buildSite} from './site.js?v=10';
import {buildCars, CAR} from './cars.js?v=10';
import {buildAmenities, PLACES, Y0, areaAt, areaName} from './amenities.js?v=10';
import {shopWalls, clearGround, openLawn, lawnBare, TRACK} from './shops.js?v=10';
import {loadSales, STATUS, KIND, ORDN, crore, lakh, rupees, emi, parkFacing} from './sales.js?v=10';
import {FLOORS, BASE, STOREY, TOWER, TYPE, POOL_FLOORS, allFlats, floorY, ZC, CW} from './towers.js?v=10';
import {makeInside, makeLift, numbers, writeNumbers, WALLS, FLOOR_SETS, STYLES, KEYS} from './inside.js?v=10';
import {westWalls, westGrass, westBare} from './west.js?v=10';
import {buildLawn} from './lawn.js?v=10';
import {buildLife} from './life.js?v=10';
import {interiorMaterial, shared, glassMaterial, outdoor} from './light.js?v=10';

/* ---------- basics ---------- */
const $ = id => document.getElementById(id);
const ROOM = {living: 'Living and dining', master: 'Master bedroom', bed2: 'Bedroom 2', bed3: 'Bedroom 3', bed4: 'Bedroom 4', bathM: 'Master bathroom', bath2: 'Bathroom 2', bath3: 'Bathroom 3', bath4: 'Bathroom 4', kitchen: 'Kitchen', pooja: 'Pooja room', pass: 'Passage', foyer: 'Entrance', balcony: 'Balcony', corr: 'Corridor', lift: 'Lift lobby', cab: 'Lift'};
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
let mode = 'out', floor = 0, tower = 'A', night = false, lamps = true, ready = false;
let S = null, corr = null, slot = null, units = null, flats = [], inside = null, lift = null, held = null; // the space you stand in, the corridor, the flat, and a fixed eye point while the lift or a door is moving
const look_ = {wall: 0, floor: 0, style: 'Modern', furnished: true}; let curtains = true;
const isWalk = () => mode === 'in' || mode === 'ground', rooms = {}, flat = new THREE.Group(); let tvMats = [], site, cars = null, watch = false, am = null, ground = null, turf = null, lawn = null, face = null; const outside = [], indoor = [];
shared.probes = rooms; scene.add(flat);
function roomAt(x, z) { if (!S) return null; for (const k in S.plan.rooms) { const r = S.plan.rooms[k]; if (x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3]) return k; } return null; }

function prepGeometry(g) {
  const move = (a, b) => { const x = g.getAttribute(a); if (x) { g.setAttribute(b, x); g.deleteAttribute(a); } };
  for (const a of ['position', 'normal']) if (g.getAttribute(a)) g.setAttribute(a, floatAttr(g.getAttribute(a), a));
  move('uv1', 'aLM'); move('_ld', 'aLD'); move('_ln', 'aLN');
}

function floatAttr(a, name) { // merge needs one array type per attribute
  if (name === 'aLD' || name === 'aLN') return a.isInterleavedBufferAttribute ? a.clone() : a;
  const n = a.count, s = a.itemSize, o = new Float32Array(n * s);
  for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) o[i * s + c] = a.getComponent(i, c);
  return new THREE.BufferAttribute(o, s);
}

// what is drawn: the grounds from outside and on foot, only the rooms you are in when you are upstairs
function dress() {
  if (am) { am.g.visible = mode !== 'in'; for (const o of am.g.children) if (o.userData.kind === 'I' || o.isGroup) o.visible = mode === 'ground'; }
  for (const k of ['lgA', 'lgB']) if (lift?.[k]) lift[k].visible = mode !== 'in';
  for (const c of inside ? inside.cache.values() : []) c.g.visible = mode === 'in' && (c === S || c === corr && !slot) || c === lift?.cab && c.g.visible;
  site?.towers.hide(mode === 'in' && slot ? slot : null); nearFirst();
}
// phones: draw what is close first, so that walls hide the grounds and the sky before those cost anything
function nearFirst() { const put = (r, n) => r.traverse(o => { if (o.isMesh && !o.renderOrder && !o.material.transparent && !o.isReflector) o.renderOrder = n; }); for (const c of inside ? inside.cache.values() : []) put(c.g, -6); if (site) for (const m of site.towers.meshes) if (!m.renderOrder) m.renderOrder = -5; if (am) put(am.g, -4); }

/* ---------- people ---------- */
const CAST = {s: [['phone_m', 2.9, 0, 6.6, 200]], 1: [['phone_m', 4.5, 0, 8.6, 150], ['balcony_w', 4.9, 0, 11, 30]], 2: [['chef', 1.75, 0, 1.28, 180], ['balcony_w', 6.2, 0, 11, 20]], 3: [['chef', 1.8, 0, 1.28, 180], ['phone_m', 5.0, 0, 5.6, 190], ['balcony_w', 6.6, 0, 11, 20]], 4: [['chef', 2, 0, 1.28, 180], ['phone_m', 5.3, 0, 5.2, 190], ['reader', 8.4, 0, 10.9, 10]], p: [['chef', 1.8, 0, 1.28, 180], ['reader', 5.4, 0, 11.6, 20]]};
const person = new Map();
async function fillFlat(c) { // people who live there come in after the rooms are up
  if (c.cast) return; c.cast = true;
  for (const [n, x, y, z, a] of CAST[c.key] || []) try {
    const g = await parse(await bytes('assets/' + n + '.glb', false)), p = g.scene; p.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; const cut = o.material.name.includes('opacity'); o.material = interiorMaterial(o.material, 'person', c.key + 'living', 'env'); if (cut) { o.material.alphaTest = .35; o.material.transparent = false; o.material.side = THREE.DoubleSide; } });
    const w = new THREE.Group(); w.add(p); w.position.set(x, y, z); w.rotation.y = a * Math.PI / 180; c.g.add(w); const sh = new THREE.Mesh(blobG, blobM); sh.position.set(0, .012, .02); sh.rotation.x = -Math.PI / 2; w.add(sh); w.visible = c.furnished; c.people.push(w);
    if (g.animations[0]) { const mx = new THREE.AnimationMixer(p), ac = mx.clipAction(g.animations[0]); ac.setLoop(THREE.LoopPingPong); ac.play(); (c.mix ??= []).push({mx, w}); }
  } catch (e) { console.warn(n, e); }
  if (c.key === 'p' && life) { // the family in the pool: two children jumping about, two grown-ups in the water, a ball
    const R = (x, z, r, b) => Array.from({length: 40}, (_, i) => { const a = (b ? -1 : 1) * i / 40 * 6.283; return [x + Math.cos(a) * r, z + Math.sin(a) * r * .75]; });
    for (const q of [['kid_b', 'm_run_slow_01', .42, R(4.3, 14.2, 1.15), 0, -.98, .26], ['kid_g', 'f_run_slow_01', .42, R(4.3, 14.2, 1.15), .5, -.94, .24], ['tt_m', 'm_walk_stroll_01', .7, [[6.6, 14.6], [10.8, 13.6]], .2, -1.13], ['balcony_w', 'f_walk_stroll_01', .6, R(9.6, 14.3, .8, 1), .4, -1.12]]) await life.add(q, c.g).catch(e => console.warn('pool', e));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.2, 20, 14), new THREE.MeshLambertMaterial({map: (() => { const k = document.createElement('canvas'); k.width = 96; k.height = 8; const x = k.getContext('2d'); ['#e8413a', '#fff', '#f2b92c', '#fff', '#2b7fd0', '#fff'].forEach((v, i) => { x.fillStyle = v; x.fillRect(i * 16, 0, 16, 8); }); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t; })()})); ball.position.set(5.7, .05, 13.5); c.g.add(ball); c.ball = ball;
    for (const [x, z, k] of [[7.6, 13.2, 0xf39ab4], [3.1, 15.1, 0xffd23f]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(.4, .13, 12, 28).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({color: k})); t.position.set(x, .0, z); c.g.add(t); (c.rings ??= []).push(t); }
  }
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


// a mirror draws the room a second time: do that on every third picture only, and leave out what stands far outside
function easy(r, far) {
  const draw = r.onBeforeRender; let n = 2;
  r.onBeforeRender = (...q) => { if (r.userData.now) n = 2; if (++n % 3) return; const hid = [lawn?.mesh, ...scene.children.filter(o => o.isInstancedMesh)].filter(o => o?.visible); hid.forEach(o => o.visible = false); draw(...q); hid.forEach(o => o.visible = true); };
}


/* ---------- TV ---------- */
const tvOn = {}, tv = {map: null}; let tvTex;
function setTV(room, on) { tvOn[room] = on; for (const m of room === 'flat' ? S.tvs : tvMats) if (room === 'flat' || m.userData.tv === room) { m.map = on ? tvTex : null; m.color.set(on ? 0xffffff : 0x050608); m.needsUpdate = true; } }

/* ---------- walking ---------- */
const eye = 1.62, pos = new THREE.Vector3(12.8, 0, 6.6); let yaw = 0, pitch = 0, here = null, path = null, bob = 0, vel = 0, turn = 0;
const keys = {}, GX = -136, GY = -70, GW = 1050, GH = 680;
const solid = (x, z) => { const g = S.grid, i = Math.floor((x - g.x0) / g.g), j = Math.floor((z - g.z0) / g.g); return i < 0 || j < 0 || i >= g.nx || j >= g.nz || g.b[j * g.nx + i] === 1; };
function doorBlocks(x, z) { for (const d of S.doors) if (!d.open) { const u = d.p.ax === 'x' ? x : z, v = d.p.ax === 'x' ? z : x; if (u > d.p.a - .1 && u < d.p.b + .1 && Math.abs(v - d.p.c) < .24) return true; } return false; }
const gCell = (x, z) => { const i = Math.floor((x - GX) / .2), j = Math.floor((z - GY) / .2); return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i; };
const gSolid = (x, z) => { const c = gCell(x, z); return c < 0 || ground[c] === 1 || (Math.abs(z - 59.9) < .4 && x > 4 && x < 18 && site.gate.k < .8); };
// mark boxes on a map of the grounds, 20 cm squares
function paint(b, boxes, on) { for (const [x0, x1, z0, z1] of boxes) for (let j = Math.max(0, Math.floor((z0 - GY) / .2)); j <= Math.min(GH - 1, Math.floor((z1 - GY) / .2)); j++) for (let i = Math.max(0, Math.floor((x0 - GX) / .2)); i <= Math.min(GW - 1, Math.floor((x1 - GX) / .2)); i++) b[j * GW + i] = on; }
const unpack = (b, from) => { const o = new Uint8Array(GW * GH); for (let j = 0; j < 680; j++) for (let i = 0; i < 650; i++) { const c = j * 650 + i; if (b[from + (c >> 3)] >> (7 - (c & 7)) & 1) o[j * GW + i + 400] = 1; } return o; }; // the first plot, as it was measured
const free = (x, z) => mode === 'ground' ? !gSolid(x, z) : !solid(x, z) && !doorBlocks(x, z);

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
  const G_ = mode === 'ground', S_ = G_ ? null : S.grid, E = G_ ? .3 : .1, w = G_ ? 700 : Math.ceil(S_.nx * S_.g / .1), h = G_ ? 453 : Math.ceil(S_.nz * S_.g / .1), X = G_ ? GX : S_.x0, Z = G_ ? GY : S_.z0, id = (i, j) => j * w + i;
  const ok = (i, j) => i >= 0 && j >= 0 && i < w && j < h && free(X + i * E, Z + j * E);
  const near = (x, z) => { const a = Math.round((x - X) / E), b = Math.round((z - Z) / E); for (let r = 0; r < 16; r++) { let best = null, bd = 1e9; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && ok(a + i, b + j)) { const d = i * i + j * j; if (d < bd) { bd = d; best = [a + i, b + j]; } } if (best) return best; } return null; };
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
  let pts = []; for (let n = goal; n >= 0; n = P[n]) pts.push([X + (n % w) * E, Z + ((n / w) | 0) * E]); pts.reverse();
  const see = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.ceil(d / .05); for (let t = 1; t < k; t++) if (!free(p[0] + (q[0] - p[0]) * t / k, p[1] + (q[1] - p[1]) * t / k)) return false; return true; };
  const out = [pts[0]]; let i = 0; while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !see(pts[i], pts[j])) j = Math.max(i + 1, j - 3); out.push(pts[j]); i = j; }
  return out.slice(1);
}


/* ---------- outside camera ---------- */
const AIM = {A: [9.6, 24, 6], B: [-92.5, 24, 6]}, orbit = {a: .62, e: .2, d: 128, ta: .62, te: .2, td: 128, tgt: new THREE.Vector3(...AIM.A), to: new THREE.Vector3(...AIM.A)};
function placeOrbit(dt) {
  const k = 1 - Math.exp(-dt * 5); orbit.a += (orbit.ta - orbit.a) * k; orbit.e += (orbit.te - orbit.e) * k; orbit.d += (orbit.td - orbit.d) * k; orbit.tgt.lerp(orbit.to, 1 - Math.exp(-dt * 2.6));
  const t = orbit.tgt, c = Math.cos(orbit.e);
  cam.position.set(t.x + Math.sin(orbit.a) * c * orbit.d, Math.max(1.7, t.y + Math.sin(orbit.e) * orbit.d), t.z + Math.cos(orbit.a) * c * orbit.d); cam.lookAt(t);
}
function setTower(k, move = true) { tower = k; if (move) orbit.to.set(...AIM[k]); for (const b of document.querySelectorAll('[data-tower]')) b.setAttribute('aria-pressed', b.dataset.tower === k); drawPlate(); }
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function aim(e) { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, cam); }
const name = f => f.id, nice = f => `${f.id}, ${KIND[f.t]}`;
function hover(f, e) { const q = f || (mode === 'out' ? deal : null); site?.towers.mark(mode === 'out' ? q : null); $('tag').hidden = !f; canvas.classList.toggle('hot', !!f); if (f) { $('tag').textContent = nice(f) + (sales ? ', ' + STATUS[sales.status(f)][0].toLowerCase() : ''); if (e) $('tag').style.transform = `translate(${Math.min(innerWidth - 250, e.clientX + 18)}px,${Math.max(8, e.clientY - 46)}px)`; } }


/* ---------- moving between views ---------- */
const keep = h => history.replaceState(null, '', location.pathname + location.search + h); // the address always opens the place you are in
let fly = null; const look = new THREE.Vector3(9, 1.5, 62);
function stopWatch() { if (!watch) return; watch = false; shiftView(); cam.fov = innerWidth < innerHeight ? 62 : 46; cam.updateProjectionMatrix(); ui(); }
function watchCar() { if (watch) return stopWatch(); if (!cars) return; watch = true; hover(0); $('lift').hidden = $('help').hidden = $('places').hidden = true; label(null); cars.time = cars.drive.gate - 6; look.set(4, 1.5, 68); cam.clearViewOffset(); cam.fov = innerWidth < innerHeight ? 78 : 58; cam.updateProjectionMatrix(); ui(); }
function say(t, ms = 3800) { const n = $('note'); n.textContent = t; n.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => n.hidden = true, ms); }

function ui() {
  const inn = mode === 'in', gnd = mode === 'ground', walk_ = inn || gnd, fl = inn && !!slot, c = (id, on) => $(id).classList.toggle('on', on);
  $('intro').hidden = mode !== 'out' || watch; $('twr').hidden = mode !== 'out' || watch || tourOn; $('b-car').hidden = walk_ || !cars; $('b-car').textContent = watch ? 'Stop' : 'See a car'; $('b-car').setAttribute('aria-pressed', watch); $('where').hidden = !walk_ || doll; c('b-out', !walk_ && !tourOn); c('b-lift', inn && !tourOn); c('b-places', gnd && !tourOn); c('b-tour', tourOn); $('b-tour').textContent = tourOn ? 'Stop' : 'Tour';
  $('stick').hidden = !touch || !walk_ || tourOn || doll || !!held; document.body.classList.toggle('touring', tourOn); $('b-lamp').hidden = !inn; $('b-map').hidden = !walk_; $('map').hidden = !(walk_ && mapOn) || doll; $('b-design').hidden = !fl; $('b-stat').hidden = walk_ || !sales; $('b-loc').hidden = walk_; $('b-stat').setAttribute('aria-pressed', statOn); $('b-snd').setAttribute('aria-pressed', !!music && !music.paused);
  site?.towers.veil(statOn && mode === 'out'); $('legend').hidden = !(statOn && mode === 'out'); $('b-deal').hidden = !(fl && sales) || doll; if (fl && sales) { const s = sales.status(slot); $('b-deal').textContent = s === 'sold' ? 'Sold' : crore(sales.price(slot).total); $('b-deal').style.setProperty('--k', STATUS[s][1]); $('b-deal').setAttribute('aria-label', `${STATUS[s][0]}. See price and details`); } document.body.classList.toggle('moving', !!held); menu(); $('ctl').hidden = !tourOn;
  $('wfloor').textContent = gnd ? 'Ground level' : slot ? `Flat ${slot.id}` : floor ? `${ORDN(floor)} floor, Tower ${tower}` : ''; document.body.classList.toggle('walking', walk_); document.body.classList.toggle('doll', doll); $('b-lift').textContent = 'Flats'; $('doll-x').hidden = !doll;
  const n = picks.length; $('cmp').hidden = !n || tourOn || mode !== 'out'; $('cmp').textContent = n === 1 ? 'Compare: 1 flat, add one more' : `Compare ${n} flats`;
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

let mirrorsReady = false; const outFov = () => innerWidth < innerHeight ? 62 : 50;
async function prepare(part) { // shaders are built side by side in the background where the device allows it
  await warm(part); await Promise.race([renderer.compileAsync(part, cam, scene).catch(() => {}), wait(5000)]);
}
// every change of place is a flight seen from outside: nothing ever goes dark
const S3 = new THREE.Vector3(), front = (f, d = 15.5, up = 2.4) => new THREE.Vector3((f.x0 + f.x1) / 2, floorY(f.floor) + up, f.z + (f.back ? -1 : 1) * d);
function takeOff() { const was = mode; if (was === 'out') return; cutFrom();
  const p = was === 'in' ? slot ? front(slot, 21) : new THREE.Vector3(TOWER[tower].x + TOWER[tower].w / 2, floorY(floor || 1) + 4, 34) : new THREE.Vector3(pos.x + Math.sin(yaw) * 9, 15, pos.z + Math.cos(yaw) * 9), t = was === 'in' ? slot ? front(slot, 5, 1.2) : new THREE.Vector3(p.x, p.y - 3, 8) : new THREE.Vector3(pos.x, 1, pos.z);
  leave(); mode = 'out'; dress(); cam.clearViewOffset(); cam.fov = outFov(); cam.near = .4; cam.position.copy(p); cam.lookAt(t); cam.updateProjectionMatrix(); cutTo();
}
function leave() { path = null; face = null; here = null; held = null; slot = null; S = null; floor = 0; doll = false; measure(false); lawn?.show(false); if (am) am.mirror.visible = false; if (lift?.cab) lift.cab.g.visible = false; }

async function flyTo(b, qb) { // up, across and down again, like a drone
  const a = cam.position.clone(), qa = cam.quaternion.clone(), d = a.distanceTo(b), lift = Math.min(26, d * .2), f0 = cam.fov, f1 = outFov();
  await tween(Math.min(1700, 850 + d * 7), t => { const s = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; cam.position.lerpVectors(a, b, s); cam.position.y += Math.sin(Math.PI * s) * lift; cam.quaternion.slerpQuaternions(qa, qb, Math.min(1, s * 1.1)); cam.fov = f0 + (f1 - f0) * s; cam.updateProjectionMatrix(); });
}

function tween(ms, f) { return new Promise(ok => { const t0 = performance.now(); (function go() { const t = Math.min(1, (performance.now() - t0) / ms); f(t); t < 1 ? requestAnimationFrame(go) : ok(); })(); }); }
const easeIO = t => t * t * (3 - 2 * t), near2 = a => Math.atan2(Math.sin(a), Math.cos(a));
/* ---------- from space to space: doors and the lift ---------- */
const baseY = () => mode === 'in' ? S.g.position.y : Y0, turned = () => mode === 'in' && S?.turn ? Math.PI : 0;
function hold() { if (held) return; const w = mode === 'in' ? inside.out(S, pos.x, pos.z) : [pos.x, pos.z]; yaw += turned(); held = new THREE.Vector3(w[0], baseY() + eye, w[1]); path = null; face = null; glide = null; ring(false); ui(); }
function release() { if (!held) return; const w = mode === 'in' ? inside.into(S, held.x, held.z) : [held.x, held.z]; pos.set(w[0], 0, w[1]); yaw -= turned(); held = null; vel = turn = 0; ui(); }
async function dolly(x, z, {to = yaw, tilt = -.03, ms} = {}) { // move the eye to a spot, turning on the way
  const a = held.clone(), y0 = yaw, p0 = pitch, dy = near2(to - yaw), d = Math.hypot(x - a.x, z - a.z); await tween(ms || 500 + d * 620, t => { if (!held) return; const k = easeIO(t); held.x = a.x + (x - a.x) * k; held.z = a.z + (z - a.z) * k; yaw = y0 + dy * easeIO(Math.min(1, t * 1.25)); pitch = p0 + (tilt - p0) * k; if (!calm && d > .5) bob += .09; });
}
const ring = on => { if (S) S.ring.visible = on; };
async function roomsOf(f) { const c = await inside.load(f.t); await inside.look(c, look_); if (!c.grid) inside.walkable(c); if (!c.drawn) { await prepare(c.g); c.drawn = true; } return c; }
function enter(f, c) { mode = 'in'; slot = f; S = c; corr = null; setFloor(f); inside.place(c, f.x, floorY(f.floor), f.z, f.back); for (const d of c.doors) setDoor(d, d.name !== 'main', true); fillFlat(c); dress(); keep('#flat-' + f.id); }
function setFloor(f) { floor = f.floor; if (tower !== f.tower) setTower(f.tower, false); }
const spot = r => { // a good place to stand in a room, and what to look at
  const P = S.plan, R = P.rooms[r], m = P.main, mx = (m[0] + m[1]) / 2, cx = (R[0] + R[1]) / 2, cz = (R[2] + R[3]) / 2, d = P.doors.find(q => q.name === r);
  if (r === 'living') return {at: [Math.min(Math.max(mx, R[0] + .7), R[1] - .7), Math.max(1.3, R[2] + .5)], look: [cx, 9], tilt: -.08}; if (r === 'balcony') return S.key === 'p' ? {at: [1.5, 11.2], look: [8.2, 14.6], tilt: -.16} : {at: [cx, 10.95], look: [cx + 2, 40], tilt: -.1};
  if (r === 'kitchen') return {at: [R[1] + .5, 1.75], look: [.9, .9], tilt: -.16}; if (r === 'pooja') return {at: [cx, 2.9], look: [cx, .2], tilt: -.06}; if (r === 'pass') return {at: [R[0] + .5, cz], look: [R[1], cz]}; if (!d) return {at: [cx, cz], look: [cx, R[3]]};
  const s = d.p?.c ?? d.c, mid = (d.a + d.b) / 2, big = /^(bed|master)/.test(r); if (d.ax === 'x') { const k = cz > s ? 1 : -1; if (r === 'bathM') return {at: [mid, s + k], look: [mid - 1.35, s - 2], tilt: -.3}; return {at: [mid, s + k * (big ? .7 : .55)], look: big ? [cx + (cx - mid) * .9, cz + .5] : [cx + (cx - mid) * .4, cz - k * .1], tilt: -.16}; } const k = cx > s ? 1 : -1; return {at: [s + k * (big ? 1.3 : 1), mid + (big ? .1 : 0)], look: big ? [cx + k * .9, cz + 1.1] : [cx - k * .3, cz + .1], tilt: -.16}; };
function stand(p) { let [x, z] = p.at; if (!free(x, z)) [x, z] = nearFree(x, z); pos.set(x, 0, z); yaw = Math.atan2(-(p.look[0] - x), -(p.look[1] - z)); pitch = p.tilt ?? -.05; path = null; vel = 0; }
async function goFlat(f, room, cut) { // straight into a flat: fly to its balcony, then stand inside
  if (fly) return; stopWatch(); closeAll(); if (!ready) { pending = [f, room]; say('Opening the flats, one moment', 60000); return; } fly = true;
  const t = setTimeout(() => say('Opening the flat, one moment', 20000), 350); let c; try { c = await roomsOf(f); } catch (e) { console.warn(e); fly = null; say('This flat could not load. Check your connection and try again'); return; } clearTimeout(t); $('note').hidden = true;
  if (!calm && !tourOn && !cut) { $('intro').hidden = true; takeOff(); cam.clearViewOffset(); const b = front(f, f.t === 'p' ? 19 : 15.2, 2), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(b, front(f, 4, 1.1), cam.up)); await flyTo(b, q); }
  cutFrom(); fly = null; held = null; lawn?.show(false); shiftView(); enter(f, c); stand(spot(room && c.plan.rooms[room] ? room : 'living')); walkFov(); ui(); cutTo(); canvas.focus({preventScroll: true});
  if (!goFlat.told && !tourOn) { goFlat.told = true; say(touch ? 'Move the round stick to walk. Tap doors, curtains and lights' : 'Walk with the arrow keys. Click doors, curtains and lights', 6000); }
}
const walkFov = () => { cam.fov = innerWidth < innerHeight ? 78 : 64; cam.updateProjectionMatrix(); };
function stepFloor(d) { if (!slot || fly || held) return; let n = slot.floor + d; if (slot.t === 'p') n = POOL_FLOORS[POOL_FLOORS.indexOf(slot.floor) + d] || 0; const f = flats.find(q => q.tower === slot.tower && q.n === slot.n && q.floor === n); if (!f) return say(d > 0 ? 'This is the highest one' : 'This is the lowest one'); if (f.t !== slot.t) return goFlat(f, here, true); cutFrom(); enter(f, S); ui(); cutTo(); say(`${ORDN(f.floor)} floor, flat ${f.id}`); drawDesign(); }
// the corridor of one floor, with the right numbers on the doors
async function openCorridor(t, n) { const c = await inside.load(TOWER[t].core); if (!c.no) { numbers(c); c.hall = lift.hall('C' + t, c.g, c.plan.lifts, c.plan.liftz); for (const q of c.hall.doors.flat()) q.traverse(o => o.isMesh && c.pick.push(o)); c.pick.push(c.hall.callMesh); inside.walkable(c); await prepare(c.g); } const q = k => c.plan.flats.find(f => f.n === k).t; writeNumbers(c, t, n, k => KIND[q(k) === 'p' && !POOL_FLOORS.includes(n) ? '3' : q(k)].replace(' with pool', ' + pool')); inside.place(c, TOWER[t].x, floorY(n), ZC, false); for (const d of c.doors) d.pv.visible = true; lift.say(); corr = c; return c; }
async function throughDoor(f) { // from the corridor into the flat
  if (fly || held) return; fly = true; const c = corr, leaf = c.doors.find(d => d.name === 'f' + f.n), t = setTimeout(() => say('Unlocking the flat, one moment', 20000), 500); const u = await roomsOf(f); clearTimeout(t); $('note').hidden = true; hold();
  const s = f.back ? -1 : 1, dx = f.door + .5, zc = f.back ? ZC : ZC + CW, to = f.back ? 0 : Math.PI; await dolly(dx, zc - s * 1.0, {to});
  inside.place(u, f.x, floorY(f.floor), f.z, f.back); for (const d of u.doors) setDoor(d, d.name !== 'main', true); u.g.visible = true; leaf.pv.visible = false; site.towers.hide(f); const main = u.doors.find(d => d.name === 'main'); blip(190, .12, .05); setDoor(main, true); S2 = u; await wait(700); await dolly(dx, zc + s * 1.45, {to, tilt: -.06, ms: 1900}); S2 = null;
  enter(f, u); setDoor(main, true, true); setDoor(main, false); release(); fly = null; walkFov(); ui();
}
let S2 = null; // a second space whose doors are moving
async function outOfFlat() { // and out again
  if (fly || held || !slot) return; fly = true; const f = slot, u = S, c = await openCorridor(f.tower, f.floor), leaf = c.doors.find(d => d.name === 'f' + f.n), s = f.back ? -1 : 1, dx = f.door + .5, zc = f.back ? ZC : ZC + CW, to = f.back ? Math.PI : 0, main = u.doors.find(d => d.name === 'main'); hold();
  await dolly(dx, zc + s * 1.15, {to}); c.g.visible = true; leaf.pv.visible = false; blip(190, .12, .05); setDoor(main, true); await wait(700); await dolly(dx, zc - s * 1.05, {to, ms: 1900}); S = c; S2 = u; setDoor(main, false); release(); await wait(650); S2 = null; slot = null; leaf.pv.visible = true; fly = null; dress(); keep(''); ui();
}
let pressed = null;
async function ride(want) { // call the lift, step in, press a button, watch the floors go by, step out
  if (held || fly) return; await lift.ready; if (!lift.cab) return; fly = true; const g = mode === 'ground', t = g ? (pos.x < -56 ? 'B' : 'A') : tower, h = lift.halls[(g ? 'G' : 'C') + t], from = g ? 'G' : floor; hold();
  const i = Math.abs(held.x - h.g.position.x - h.lifts[0]) <= Math.abs(held.x - h.g.position.x - h.lifts[1]) ? 0 : 1, X = h.g.position.x + h.lifts[i], Z = h.g.position.z + h.z; await dolly(X, Z + 1.35, {to: 0, tilt: 0});
  lift.call(h, true); blip(880, .07); lift.park(h, i); if (lift.floor !== from) { lift.floor = from === 'G' ? 2 : from > 2 ? from - 2 : from + 2; await lift.travel(from, () => true); } else await wait(450); ding(); lift.call(h, false); await lift.doors(1); $('wroom').textContent = 'Lift'; here = 'cab'; await dolly(X + .1, Z - .9, {to: 0, tilt: 0, ms: 1300}); await dolly(X - .42, Z - 1.08, {to: 2.87, tilt: -.37, ms: 1300}); document.body.classList.add('panel');
  let to = want; if (to == null) { fly = null; say('Tap a floor button', 60000); ui(); to = await new Promise(ok => pressed = ok); pressed = null; fly = true; $('note').hidden = true; } else await wait(420);
  document.body.classList.remove('panel'); lift.lit.add(to); lift.panel(); blip(1040, .06); await wait(520); const shut = lift.doors(0); await wait(250); const turnIt = dolly(X, held.z, {to: Math.PI, tilt: .1, ms: 1300}); await Promise.all([shut, turnIt]);
  let H = h; if (to !== from) { const rel = [held.x - X, held.z - Z]; if (to === 'G') { mode = 'ground'; S = null; slot = null; corr = null; floor = 0; H = lift.halls['G' + t]; } else { const c = await openCorridor(t, to); mode = 'in'; S = c; slot = null; floor = to; tower = t; H = c.hall; }
    lift.park(H, i); held.set(H.g.position.x + H.lifts[i] + rel[0], baseY() + eye, H.g.position.z + H.z + rel[1]); dress(); lift.cab.g.visible = true; lift.hum = hum(true); await lift.travel(to, () => true); hum(false); }
  lift.lit.clear(); lift.panel(); ding(); await lift.doors(1); await dolly(H.g.position.x + H.lifts[i], H.g.position.z + H.z + .7, {to: Math.PI, tilt: -.02, ms: 1100}); await dolly(H.g.position.x + (to === 'G' ? H.lifts[i] : (H.lifts[0] + H.lifts[1]) / 2), H.g.position.z + H.z + (to === 'G' ? 1.6 : 1.15), {to: Math.PI, tilt: -.02, ms: 1100}); release(); fly = null; here = null; walkFov(); ui(); keep('');
  lift.doors(0).then(() => { if (!held) lift.cab.g.visible = false; }); if (!tourOn && mode === 'in') say(`${ORDN(floor)} floor. ${touch ? 'Tap' : 'Click'} a door to go in`, 4500);
}
async function byLift(f) { // the whole way: lobby, lift, corridor, front door
  closeAll(); if (!ready || !am?.set_) return say('Opening the lobby, one moment'); if (slot) await outOfFlat(); if (mode === 'in' && tower !== f.tower || mode === 'out' || mode === 'ground' && Math.hypot(pos.x - 11 - TOWER[f.tower].dx, pos.z - 8) > 9) await goPlace({at: [11 + TOWER[f.tower].dx, 10], look: [11 + TOWER[f.tower].dx, 3]}); if (fly) return;
  if (!(mode === 'in' && floor === f.floor)) await ride(f.floor); await toDoor(f); await throughDoor(f);
}
function toDoor(f) { return planWalk([{to: [f.door + .5 - TOWER[f.tower].x, f.back ? 1.25 : .95], look: [f.door + .5 - TOWER[f.tower].x, f.back ? 0 : CW], from: .8, stay: .1}], 3); }
// small sounds, made on the spot
let ac = null, humN = null; const audio = () => { try { ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume(); } catch { /* silent */ } return ac; };
function blip(f, d = .08, v = .07) { const a = audio(); if (!a || !navigator.userActivation?.hasBeenActive) return; const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(v, a.currentTime); g.gain.exponentialRampToValueAtTime(.0005, a.currentTime + d); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + d); }
const ding = () => { blip(1318, .7, .09); setTimeout(() => blip(1046, 1.1, .08), 190); };
function hum(on) { const a = audio(); if (!a || !navigator.userActivation?.hasBeenActive) return; if (!on) { if (humN) { humN[1].gain.linearRampToValueAtTime(0, a.currentTime + .4); humN[0].stop(a.currentTime + .5); humN = null; } return; } const o = a.createOscillator(), g = a.createGain(), l = a.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 58; l.type = 'lowpass'; l.frequency.value = 160; g.gain.setValueAtTime(0, a.currentTime); g.gain.linearRampToValueAtTime(.05, a.currentTime + .5); o.connect(l).connect(g).connect(a.destination); o.start(); humN = [o, g]; }
let music = null; function setMusic() { if (!music) { music = new Audio('assets/music.mp3'); music.loop = true; music.volume = .4; } music.paused ? music.play().catch(() => {}) : music.pause(); setTimeout(ui, 60); }

/* ---------- prices, sold and free flats, comparing ---------- */
let sales = null, deal = null, statOn = false, pf = 4, kindF = '', only = new Set(), picks = [];
const pass = f => (!kindF || f.t === kindF) && (!only.has('free') || sales.status(f) === 'available') && (!only.has('corner') || f.corner) && (!only.has('park') || parkFacing(f));
const SHEETS = ['lift', 'help', 'places', 'deal', 'cmpbox', 'design', 'plan2']; function closeAll(but) { for (const k of SHEETS) if (k !== but) $(k).hidden = true; if (but !== 'deal' && deal) { deal = null; hover(null); } }
function closeDeal() { closeAll(); }
{ const see = new MutationObserver(() => document.body.classList.toggle('sheet', SHEETS.some(k => !$(k).hidden))); for (const k of SHEETS) see.observe($(k), {attributes: true, attributeFilter: ['hidden']}); } // however a sheet is closed, the buttons come back
const row = (a, b, c = '') => `<tr class="${c}"><th scope="row">${a}</th><td>${b}</td></tr>`;
function openDeal(f) {
  if (!sales) return goFlat(f); if (fly || held) return; stopWatch(); label(null); closeAll('deal'); deal = f; hover(null); pf = f.floor; if (mode === 'out') setTower(f.tower, orbit.to.x !== AIM[f.tower][0]); const D = sales.D, s = sales.status(f), sold = s === 'sold', P = sales.price(f);
  $('deal').style.setProperty('--k', STATUS[s][1]); $('d-n').textContent = 'Flat ' + f.id; $('d-k').textContent = `${KIND[f.t]}, ${ORDN(f.floor)} floor, Tower ${f.tower}`; $('d-s').textContent = STATUS[s][0]; $('d-p').textContent = crore(P.total); $('d-e').textContent = `About ${lakh(sales.monthly(f))} a month on a loan`; $('d-p').hidden = $('d-e').hidden = $('d-more').hidden = sold;
  $('d-t').innerHTML = row('Area with balcony', `About ${sales.area(f).toLocaleString('en-IN')} sq ft`) + row('Faces', sales.facing(f)) + row('Sunlight', sales.sun(f)) + row('View', sales.view(f)) + row('Position', f.corner ? 'Corner flat' : 'Middle of the floor');
  $('d-price').innerHTML = P.lines.map(l => row(l[0], rupees(l[1]))).join('') + row('Total', rupees(P.total), 'sum'); $('d-plan').innerHTML = sales.plan(f).map(l => row(`${l[0]} (${l[1]}%)`, rupees(l[2]))).join(''); $('e-d').value = 100 - D.loan.share; $('e-y').value = D.loan.years; $('e-r').value = D.loan.rate; drawEmi();
  $('d-wa').href = sales.whatsapp(f); $('d-wa').textContent = sold ? 'Ask for a similar flat' : 'I like this, send on WhatsApp'; $('d-v').href = sales.whatsapp(f, `Hello, I would like to visit Keshav Apartments and see flat ${f.id} (${KIND[f.t]}). Which day suits you?`); $('d-go').hidden = $('d-lift').hidden = slot === f; $('d-tour').hidden = false; drawPick(); $('d-m').textContent = D.sample ? 'Sample prices and availability.' : ''; $('deal').hidden = false; $('deal').scrollTop = 0; ui();
}
function drawEmi() { const p = sales.price(deal).total, d = +$('e-d').value, y = +$('e-y').value, r = +$('e-r').value; $('e-do').textContent = `${d}%, ${lakh(p * d / 100)}`; $('e-yo').textContent = y; $('e-ro').textContent = r.toFixed(1) + '%'; $('e-m').textContent = lakh(emi(p * (1 - d / 100), y, r)); }
const drawPick = () => { const on = picks.includes(deal.id); $('d-cmp').textContent = on ? 'Remove from compare' : 'Add to compare'; $('d-cmp').setAttribute('aria-pressed', on); };
function togglePick(f) { if (picks.includes(f.id)) picks = picks.filter(p => p !== f.id); else if (picks.length > 2) return say('You can compare three flats. Remove one first'); else picks.push(f.id); drawPick(); ui(); if (picks.includes(f.id)) say(picks.length < 2 ? 'Added. Pick one or two more flats' : 'Added. Press Compare to see them side by side'); }
function openCompare() {
  if (picks.length < 2) return say('Pick at least two flats: open a flat and press "Add to compare"', 4500); closeAll('cmpbox'); const F = picks.map(p => site.towers.by.get(p)), T = F.map(f => sales.price(f).total), low = Math.min(...F.map((f, i) => sales.status(f) === 'sold' ? 1e12 : T[i]));
  const r = (t, g) => `<tr><th scope="row">${t}</th>${F.map((f, i) => g(f, i)).join('')}</tr>`, td = (v, c = '') => `<td class="${c}">${v}</td>`;
  $('c-t').innerHTML = r('Flat', f => `<td><b>${f.id}</b></td>`) + r('Type', f => td(KIND[f.t])) + r('Status', f => td(`<i style="--k:${STATUS[sales.status(f)][1]}">${STATUS[sales.status(f)][0]}</i>`)) + r('Total price', (f, i) => td(sales.status(f) === 'sold' ? 'Sold' : crore(T[i]) + (T[i] === low ? '<em>Lowest price</em>' : ''), T[i] === low ? 'low' : '')) + r('Booking amount', f => td(sales.status(f) === 'sold' ? '' : lakh(sales.booking(f)))) + r('Area', f => td(`${sales.area(f).toLocaleString('en-IN')} sq ft`)) + r('Floor', f => td(ORDN(f.floor))) + r('Faces', f => td(sales.facing(f))) + r('Sunlight', f => td(sales.sun(f))) + r('View', f => td(sales.view(f))) + r('Corner flat', f => td(f.corner ? 'Yes' : 'No')) + r('Garden view', f => td(parkFacing(f) ? 'Yes' : 'No')) + r('', f => td(`<button type="button" data-go="${f.id}">Walk inside</button><button type="button" data-rm="${f.id}">Remove</button>`));
  $('cmpbox').hidden = false; ui();
}
$('c-t').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) goFlat(site.towers.by.get(b.dataset.go)); else { picks = picks.filter(p => p !== b.dataset.rm); picks.length > 1 ? openCompare() : closeAll(); ui(); } };
// the floor plate: every flat of one floor, coloured by status
function drawPlate() {
  if (!units || !$('plate')) return; const T = TOWER[tower], L = flats.filter(f => f.tower === tower && f.floor === pf), W = T.w, st = f => sales ? sales.status(f) : 'available'; $('pl-t').innerHTML = `${ORDN(pf)} floor, Tower ${tower}<small class="touch">Slide for more flats</small>`;
  let s = `<rect x="0" y="10" width="${W}" height="2.2" fill="#f6f1e7" opacity=".25"/><rect x="${T.coreX[0]}" y="0" width="${T.coreX[1] - T.coreX[0]}" height="10" fill="#f6f1e7" opacity=".16"/><text x="${(T.coreX[0] + T.coreX[1]) / 2}" y="6" class="c">Lifts</text>`;
  for (const f of L) { const x = f.x0 - T.x, y = f.back ? 0 : 12.2, h = 10, k = STATUS[st(f)][1], ok = !sales || pass(f); s += `<g role="button" tabindex="0" data-f="${f.id}" aria-label="Flat ${f.id}, ${KIND[f.t]}, ${STATUS[st(f)][0]}" opacity="${ok ? 1 : .22}"><rect x="${x + .12}" y="${y + .12}" width="${f.w - .24}" height="${h - .24}" rx=".5" fill="${k}"/>${f.t === 'p' ? `<rect x="${x + .6}" y="22.5" width="${f.w - 1.2}" height="3" rx=".5" fill="#4fc0d4"/>` : ''}<text x="${x + f.w / 2}" y="${y + 4.7}" class="n">${f.floor * 100 + f.n}</text><text x="${x + f.w / 2}" y="${y + 7.3}" class="t">${f.t === 's' ? 'Studio' : f.t === 'p' ? '3 BHK, pool' : KIND[f.t]}</text></g>`; }
  const v = $('plate'); v.setAttribute('viewBox', `-.4 -.4 ${W + .8} 26.4`); v.innerHTML = s;
  $('keys').innerHTML = Array.from({length: FLOORS}, (_, i) => FLOORS - i).map(n => { const q = flats.filter(f => f.tower === tower && f.floor === n && (!sales || pass(f) && sales.status(f) === 'available')).length; return `<button type="button" data-n="${n}" aria-current="${n === pf}">${n}<small>${q} free</small></button>`; }).join('');
  if (sales) { const A = flats.filter(pass); $('pl-c').innerHTML = ['available', 'booked', 'sold'].map(k => `<span style="--k:${STATUS[k][1]}">${sales.count(A, k)} ${STATUS[k][0].toLowerCase()}</span>`).join(''); }
  for (const b of document.querySelectorAll('#filt button')) b.setAttribute('aria-pressed', b.dataset.k !== undefined ? b.dataset.k === kindF : only.has(b.dataset.o)); if (statOn) paintStat();
}
$('plate').addEventListener('click', e => { const g = e.target.closest('g'); if (g) openDeal(site.towers.by.get(g.dataset.f)); }); $('plate').addEventListener('keydown', e => { const g = e.target.closest('g'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openDeal(site.towers.by.get(g.dataset.f)); } });
$('keys').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pf = +b.dataset.n; drawPlate(); $('keys').querySelector('[aria-current=true]')?.scrollIntoView({block: 'nearest', inline: 'center'}); } });
$('filt').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.k !== undefined) kindF = b.dataset.k; else only.has(b.dataset.o) ? only.delete(b.dataset.o) : only.add(b.dataset.o); drawPlate(); });
function paintStat() { const c = {}; for (const k in STATUS) c[k] = STATUS[k][1]; site.towers.paint(f => pass(f) ? c[sales.status(f)] : null); const A = flats.filter(pass); $('legend').innerHTML = ['available', 'booked', 'sold'].map(k => `<span style="--k:${STATUS[k][1]}">${sales.count(A, k)} ${STATUS[k][0].toLowerCase()}</span>`).join(''); }
async function setStat(on) { if (!sales || !site) return; if (on && isWalk()) await goOut(); statOn = on; if (on) { paintStat(); closeAll(); say((touch ? 'Tap' : 'Click') + ' any flat to see its price', 4000); } ui(); }
loadSales().then(s => { sales = s; s.onChange(() => { drawPlate(); if (statOn) paintStat(); if (deal) openDeal(deal); ui(); }); drawPlate(); if (location.hash === '#availability') soon.push(() => setStat(true)); ui(); }).catch(e => { console.warn('prices', e); $('b-stat').hidden = true; });
const soon = [];
let where = null; function showLoc(on) { if (on === !$('loc').hidden) return; if (on) { stopTour(); closeAll(); for (const k in keys) keys[k] = false; } $('loc').hidden = !on; if (on) where ||= import('./loc.js?v=7').then(m => m.mountLocation($('loc-in'))).catch(() => { where = null; showLoc(false); say('The map could not load. Check your connection and try again'); }); }
$('deal-x').onclick = () => { closeAll(); ui(); }; $('d-go').onclick = () => goFlat(deal); $('d-lift').onclick = () => byLift(deal); $('d-tour').onclick = () => flatTour(deal); $('d-cmp').onclick = () => togglePick(deal); $('cmp').onclick = openCompare; $('cmpbox-x').onclick = () => { closeAll(); ui(); }; for (const i of ['e-d', 'e-y', 'e-r']) $(i).oninput = drawEmi;
$('b-deal').onclick = () => openDeal(slot); $('b-stat').onclick = () => setStat(!statOn); $('b-loc').onclick = () => showLoc(true); $('loc-x').onclick = () => showLoc(false); $('b-snd').onclick = setMusic; for (const b of document.querySelectorAll('[data-tower]')) b.onclick = () => setTower(b.dataset.tower, mode === 'out');
addEventListener('keydown', e => { if (e.key === 'Escape') { showLoc(false); closeAll(); if (doll) setDoll(false); measure(false); ui(); } });

/* ---------- making the flat your own ---------- */
let doll = false, dollA = .5, dollE = 1.0, dollD = 18, meas = null; const SWF = ['linear-gradient(135deg,#eee8dd 50%,#a8764a 50%)', '#eee8dd', '#a8764a', '#9b9a96'];
function drawDesign() { if (!slot) return; $('g-w').innerHTML = `<button type="button" data-w="0" aria-pressed="${!look_.wall}" style="--c:linear-gradient(135deg,#efe9dd 50%,#a3b5c4 50%)">As designed</button>` + WALLS.map((w, i) => `<button type="button" data-w="${i + 1}" aria-pressed="${look_.wall === i + 1}" style="--c:${w[1]}">${w[0]}</button>`).join(''); $('g-f').innerHTML = FLOOR_SETS.map((w, i) => `<button type="button" data-f="${i}" aria-pressed="${look_.floor === i}" style="--c:${SWF[i]}">${w[0]}</button>`).join(''); $('g-s').innerHTML = Object.keys(STYLES).map(k => `<button type="button" data-s="${k}" aria-pressed="${look_.style === k}">${k}</button>`).join('');
  $('g-e').setAttribute('aria-pressed', !look_.furnished); $('g-c').setAttribute('aria-pressed', !curtains); $('g-d').setAttribute('aria-pressed', S.doors.filter(d => d.name !== 'main').some(d => d.open)); $('g-l').setAttribute('aria-pressed', lamps); $('g-m').setAttribute('aria-pressed', !!meas); $('g-fl').textContent = `${ORDN(slot.floor)} floor`; }
const restyle = async () => { drawDesign(); await inside.look(S, look_); };
$('design').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !slot) return; const d = b.dataset; if (d.w !== undefined) look_.wall = +d.w; else if (d.f !== undefined) look_.floor = +d.f; else if (d.s) look_.style = d.s; else return; restyle(); });
$('b-design').onclick = () => { const on = $('design').hidden; closeAll(); $('design').hidden = !on; if (on) drawDesign(); ui(); }; $('design-x').onclick = () => $('design').hidden = true;
$('g-e').onclick = () => { look_.furnished = !look_.furnished; restyle(); if (!free(pos.x, pos.z)) { const q = nearFree(pos.x, pos.z); pos.set(q[0], 0, q[1]); } }; $('g-c').onclick = () => { curtains = !curtains; drawDesign(); }; $('g-l').onclick = () => { setLamps(!lamps); drawDesign(); }; $('g-d').onclick = () => { const o = S.doors.filter(d => d.name !== 'main'), v = !o.some(d => d.open); o.forEach(d => setDoor(d, v)); drawDesign(); }; $('g-m').onclick = () => { measure(!meas); $('design').hidden = true; }; $('g-3').onclick = () => setDoll(true); $('g-2').onclick = () => { closeAll('plan2'); $('plan2').hidden = false; $('p2-t').textContent = `${nice(slot)}`; const R = Object.values(S.plan.rooms), w = S.plan.w, z = Math.max(...R.map(r => r[3])), c = $('p2-c'), k = Math.min(1300 / w, 1300 / z); c.width = w * k + 30; c.height = z * k + 30; c.style.maxWidth = w < 8 ? '420px' : ''; drawMap(c.getContext('2d'), c.width, c.height, true); }; $('plan2-x').onclick = () => $('plan2').hidden = true; $('g-up').onclick = () => stepFloor(1); $('g-dn').onclick = () => stepFloor(-1); $('doll-x').onclick = () => setDoll(false);
// measure between two points
const mLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({color: 0xff5a36, depthTest: false})), mDot = [0, 1].map(() => new THREE.Mesh(new THREE.SphereGeometry(.028, 14, 10), new THREE.MeshBasicMaterial({color: 0xff5a36, depthTest: false}))); mLine.frustumCulled = false; for (const o of [mLine, ...mDot]) { o.renderOrder = 20; o.visible = false; scene.add(o); }
function measure(on) { meas = on ? [] : null; mLine.visible = mDot[0].visible = mDot[1].visible = false; $('ruler').hidden = true; document.body.classList.toggle('measuring', on); if (on) say(`${touch ? 'Tap' : 'Click'} two points to measure between them`, 6000); }
const feet = m => { const i = Math.round(m * 39.37); return `${Math.floor(i / 12)} ft ${i % 12} in`; };
function markPoint(p) { if (meas.length === 2) { meas = []; mLine.visible = mDot[1].visible = false; $('ruler').hidden = true; } meas.push(p.clone()); const i = meas.length - 1; mDot[i].position.copy(p); mDot[i].visible = true; if (i) { mLine.geometry.setFromPoints(meas); mLine.visible = true; $('ruler').textContent = `${feet(meas[0].distanceTo(meas[1]))}, ${meas[0].distanceTo(meas[1]).toFixed(2)} m`; $('ruler').hidden = false; } }
// the flat seen from above with its ceilings off
function setDoll(on) { if (on === doll || !slot) return; closeAll(); cutFrom(); doll = on; for (const o of S.roof) o.visible = !on; for (const p of S.people) p.visible = !on && S.furnished; site.towers.far(!on); { const tall = innerWidth < innerHeight; dollA = tall && S.plan.w > 9 ? 1.45 : tall ? .12 : .5; dollE = tall ? 1.18 : 1.02; } dollD = innerWidth < innerHeight ? Math.max(S.plan.w > 9 ? S.plan.w * 2 : S.plan.w * 2.9, S.key === 'p' ? 33 : 24) : Math.max(S.plan.w * 1.3, 18); cam.fov = 45; cam.updateProjectionMatrix(); if (!on) walkFov(); ui(); cutTo(); if (on) say('Drag to turn the flat', 3000); }
function placeDoll() { const P = S.plan, [x, z] = inside.out(S, P.w / 2, 5.6), y = S.g.position.y, a = dollA + turned(); cam.position.set(x + Math.sin(a) * Math.cos(dollE) * dollD, y + Math.sin(dollE) * dollD, z + Math.cos(a) * Math.cos(dollE) * dollD); cam.lookAt(x, y + .4, z); }

let mapOn = true, tourOn = false, menuOn = false;
// phones: the menu keeps to its first button and "More" until it is wanted
function menu(on = menuOn) { menuOn = on; const t = $('tog'); t.classList.toggle('open', on); $('b-more').setAttribute('aria-expanded', on); $('b-more').textContent = on ? 'Less' : 'More'; }
$('map').onclick = () => { if (mode === 'in' && slot && !tourOn) $('g-2').onclick(); else if (mode === 'ground' && !tourOn) toggle('places'); };
async function goOut() {
  if (!isWalk() || fly || held && !pressed) return; cutFrom(); if (S && doll) { for (const o of S.roof) o.visible = true; site.towers.far(true); } const t = mode === 'in' ? tower : pos.x < -56 ? 'B' : 'A'; pressed = null; closeAll(); leave(); mode = 'out'; dress(); setTower(t); orbit.tgt.copy(orbit.to); shiftView(); cam.fov = innerWidth < innerHeight ? 62 : 46; cam.updateProjectionMatrix(); orbit.d = orbit.td * .7; ui(); keep(''); cutTo();
}
/* ---------- places on the ground ---------- */
async function goPlace(p) {
  if (fly || held) return; stopWatch(); closeAll(); label(null);
  if (!am || !ground || !am.set_ || (/^(shops|clubhouse|hall)$/.test(p.id) && !am.more)) { pendingPlace = p; say('Opening the grounds, one moment', 60000); return; }
  const [x, z] = p.at, ang = Math.atan2(-(p.look[0] - x), -(p.look[1] - z));
  if (!calm && !tourOn && !(mode === 'ground' && Math.hypot(pos.x - x, pos.z - z) < 16)) { fly = true; $('intro').hidden = true; takeOff(); cam.clearViewOffset(); for (const o of am.g.children) if (o.userData.kind === 'I' || o.isGroup) o.visible = true;
    await flyTo(new THREE.Vector3(x + Math.sin(ang) * 9, 3, z + Math.cos(ang) * 9), new THREE.Quaternion().setFromEuler(new THREE.Euler(-.06, ang, 0, 'YXZ'))); }
  cutFrom(); leave(); mode = 'ground'; fly = null; dress(); shiftView();
  pos.set(x, 0, z); if (!free(x, z)) { const q = nearFree(x, z); pos.set(q[0], 0, q[1]); } yaw = ang; pitch = p.pitch ?? -.03; path = null; here = null; face = null; vel = 0;
  cam.fov = innerWidth < innerHeight ? 78 : 66; cam.updateProjectionMatrix(); ui(); if (p.id) keep('#' + p.id);
  cutTo(); canvas.focus({preventScroll: true});
  if (!goPlace.told && !tourOn) { goPlace.told = true; say(touch ? 'Move the round stick to walk, drag to look around' : 'Walk with the arrow keys or the buttons. Click a car, a flat or the ground to go there', 6500); }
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
async function openMore() { await extra; try { await prepare(am.g); } catch (e) { console.warn('shops', e); } am.more = true; dress(); if (pendingPlace) { const p = pendingPlace; pendingPlace = null; $('note').hidden = true; goPlace(p); } }
function label(t, e) { const g = $('tag'); g.hidden = !t; if (t) { g.textContent = t; if (e) g.style.transform = `translate(${Math.min(innerWidth - 210, e.clientX + 18)}px,${Math.max(8, e.clientY - 46)}px)`; else g.style.transform = `translate(${innerWidth / 2 - 60}px,${innerHeight * .3}px)`; clearTimeout(label.t); if (!e) label.t = setTimeout(() => g.hidden = true, 3500); } }
const bx = new THREE.Box3(), im = new THREE.Matrix4(), lr = new THREE.Ray(), hp = new THREE.Vector3();
const place3 = () => PLACES.map(p => [p, new THREE.Box3(new THREE.Vector3(p.box[0], 0, p.box[2]), new THREE.Vector3(p.box[1], p.box[4], p.box[3]))]); const zones = place3();
function outsideHit(e) { // nearest of: a flat, a car, a place
  aim(e); let best = null, bd = 1e9; const take = (d, v) => { if (d < bd) { bd = d; best = v; } };
  const h = site.towers.hit(ray.ray); if (h) take(h[1], ['flat', h[0]]);
  if (cars) for (const c of cars.list) { im.makeRotationY(c[3]).setPosition(c[1], .1, c[2]).invert(); lr.copy(ray.ray).applyMatrix4(im); bx.min.set(-2.5, 0, -1); bx.max.set(2.5, 1.6, 1); if (lr.intersectBox(bx, hp)) take(hp.distanceTo(lr.origin) - (mode === 'out' ? 4 : 0), ['car', c]); }
  if (mode === 'out') for (const [p, b] of zones) if (ray.ray.intersectBox(b, hp)) take(hp.distanceTo(ray.ray.origin), ['place', p]);
  return best && [...best, bd];
}
const nameOf = w => !w ? '' : w[0] === 'flat' ? nice(w[1]) : w[0] === 'car' ? CAR[w[1][0]] : w[1].name;
function doOutside(w) { if (w[0] === 'flat') openDeal(w[1]); else if (w[0] === 'car') goCar(w[1]); else goPlace(w[1]); }
function groundClick(e) {
  aim(e); const area = areaAt(pos.x, pos.z); ray.far = 60; const near = am.pick.length ? ray.intersectObjects([...am.pick, ...(lift?.pick || [])], false).find(h => h.object.visible) : null; ray.far = Infinity;
  const w = area && area !== 'park' ? null : outsideHit(e); if (w && (!near || w[2] < near.distance)) return doOutside(w);
  if (near) { const u = near.object.userData, q = near.point; if (u.lift || /^lob/.test(area || '') && q.z < 3.6 && q.z > 1.5 && Math.abs(q.x - 11 - (pos.x < -56 ? TOWER.B.dx : 0)) < 2.3 && q.y < 2.9) return ride(null); if (u.kind === 'T') return setTV(u.room, !tvOn[u.room]); if (/^(led|panel|B07374|B07376|B07HKCRWJH|B07B4SC6SS)/.test(u.mk) && area) return setLamps(!lamps); }
  const t = near && near.point.y > .6 ? near.distance : -(ray.ray.origin.y - Y0) / ray.ray.direction.y; let x, z; if (near && near.point.y > .6) { x = near.point.x; z = near.point.z; } else { if (!(t > 0) || t > 90) return; x = ray.ray.origin.x + ray.ray.direction.x * t; z = ray.ray.origin.z + ray.ray.direction.z * t; }
  path = route(x, z); if (path && path.length === 1 && Math.hypot(path[0][0] - pos.x, path[0][1] - pos.z) < .4) path = null; face = !path || near && near.point.y > .6 ? {x, z} : null;
}
function setDoor(d, open, now) { if (!d) return; d.open = open; if (now) d.now = open ? d.p.ang : 0; }
function setNight(on) { night = on; if (on) lamps = true; document.body.classList.toggle('night', on); site.night(on); lightTarget(); $('b-night').textContent = on ? 'Day' : 'Night'; $('b-night').setAttribute('aria-pressed', on); lampLabel(); }
function setLamps(on) { lamps = on; lightTarget(); lampLabel(); }
function lampLabel() { $('b-lamp').textContent = 'Lights'; $('b-lamp').setAttribute('aria-pressed', lamps); }
const lt = {sun: 1, lamp: 1};
function lightTarget() { lt.sun = night ? .012 : 1; lt.lamp = lamps ? 1 : 0; }

/* ---------- clicks on things ---------- */
const LAMP = /led|B07374|B073772|B07B4SC6SS|B07376|B07HKCRWJH|B07QHJZLR9|B075X2FW6F|B0824FBQF3|B07MF1RQV5/;
function whatIs(h) { const u = h.object.userData; if (u.lift || u.kind && here === 'lift' && h.point.z < ZC - 1.9 && h.point.y - S.g.position.y < 2.4 && Math.abs(h.point.x - S.g.position.x - (S.plan.lifts?.[0] + S.plan.lifts?.[1]) / 2) < 2.1) return ['lift']; if (u.door) return ['door', u.door]; if (u.curtain) return ['curtain']; if (u.kind === 'T') return ['tv']; if (LAMP.test(u.mk)) return ['lamp']; return ['walk', h.point]; }
function hitInside(e) { aim(e); ray.far = 60; const h = ray.intersectObjects(S.pick, false).find(h => h.object.visible); ray.far = Infinity; return h && [...whatIs(h), h.point]; }
function act(w) {
  if (!w) { if (meas) say('Nothing there to measure. Pick a wall, the floor or furniture'); return; } const [k, v] = w; if (meas) return markPoint(w[w.length - 1]);
  if (k === 'door') { if (v.name === 'main') return outOfFlat(); if (/^f\d/.test(v.name)) { const f = flats.find(q => q.tower === tower && q.floor === floor && 'f' + q.n === v.name); if (Math.abs(pos.x + S.g.position.x - f.door - .5) > 3) { toDoor(f).then(() => throughDoor(f)); return; } return throughDoor(f); } const P = v.p, [u, c] = P.ax === 'x' ? [pos.x, pos.z] : [pos.z, pos.x]; if (Math.hypot(u - (P.a + P.b) / 2, c - P.c) < .45) return say('Step away from the door first'); setDoor(v, !v.open); blip(220, .08, .03); }
  else if (k === 'curtain') curtains = !curtains; else if (k === 'tv') setTV('flat', !(tvOn.flat ?? true)); else if (k === 'lamp') setLamps(!lamps); else if (k === 'lift') ride(null);
  else if (k === 'walk') { const [x, z] = inside.into(S, v.x, v.z); path = route(x, z); if (path && path.length === 1 && Math.hypot(path[0][0] - pos.x, path[0][1] - pos.z) < .25) path = null; face = !path || v.y - S.g.position.y > .5 ? {x, z} : null; if (path) { S.ring.position.set(x, .02, z); ring(true); } }
}

/* ---------- input ---------- */
const ptr = new Map(); let drag = 0, pinch = 0, hoverT = 0;
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, {x: e.clientX, y: e.clientY}); drag = 0; canvas.focus({preventScroll: true}); });
canvas.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId);
  if (!p) { if (performance.now() - hoverT < 60 || e.pointerType === 'touch' || fly || !site) return; hoverT = performance.now(); if (mode === 'out') { if (!watch) { const w = outsideHit(e); hover(w && w[0] === 'flat' ? w[1] : null, e); if (w && w[0] !== 'flat') label(nameOf(w), e); canvas.classList.toggle('hot', !!w); } }
    else if (pressed) canvas.classList.toggle('hot', !!panelKey(e)); else if (held || doll) canvas.classList.remove('hot'); else if (mode === 'ground') { const a = areaAt(pos.x, pos.z), w = a && a !== 'park' ? null : outsideHit(e); label(w && w[2] < 70 ? nameOf(w) : null, e); canvas.classList.toggle('hot', !!w); } else { const w = hitInside(e); canvas.classList.toggle('hot', !!w && w[0] !== 'walk'); } return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; drag += Math.abs(dx) + Math.abs(dy);
  if (fly || drag < 5) return;
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch && (mode === 'out' || doll)) zoom(pinch / d); pinch = d; return; }
  if (doll) { dollA -= dx * .006; dollE = THREE.MathUtils.clamp(dollE + dy * .005, .35, 1.5); }
  else if (mode === 'out') { if (!deal) hover(null); orbit.ta -= dx * .005; orbit.te = THREE.MathUtils.clamp(orbit.te + dy * .004, -.16, 1.1); }
  else { const s = touch ? .0052 : .0034; yaw += dx * s; pitch = THREE.MathUtils.clamp(pitch + dy * s, -1.25, 1.25); }
});
const panelKey = e => { aim(e); const h = ray.intersectObject(lift.panelMesh)[0]; return h ? lift.key(h.uv) : null; };
const up = e => { if (!ptr.delete(e.pointerId)) return; pinch = 0; if (e.type !== 'pointerup' || drag > 7 || fly || !site || doll) return; audio();
  if (pressed) { const k = panelKey(e); if (k === null) return; if (typeof k === 'number' || k === 'G') pressed(k); else if (k === '*' || k === '#') ding(); else if (k === '<>') lift.doors(1); return; } if (held) return;
  if (mode === 'out') { const w = !watch && outsideHit(e); if (w) { label(null); doOutside(w); } else if (!watch && ground) { aim(e); const t = -ray.ray.origin.y / ray.ray.direction.y, x = ray.ray.origin.x + ray.ray.direction.x * t, z = ray.ray.origin.z + ray.ray.direction.z * t; if (t > 0 && x > -128 && x < 72 && z > -68 && z < 64) goPlace({at: [x, z], look: [x - Math.sin(orbit.a) * 20, z - Math.cos(orbit.a) * 20]}); } } else if (mode === 'ground') groundClick(e); else act(hitInside(e)); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
const zoom = k => { if (doll) dollD = THREE.MathUtils.clamp(dollD * k, 8, 60); else orbit.td = THREE.MathUtils.clamp(orbit.td * k, 34, 210); };
canvas.addEventListener('wheel', e => { e.preventDefault(); if (mode === 'out' || doll) zoom(1 + e.deltaY * .001); else { cam.fov = THREE.MathUtils.clamp(cam.fov + e.deltaY * .02, 35, 80); cam.updateProjectionMatrix(); } }, {passive: false});
const MOVE = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
addEventListener('keydown', e => {
  if (e.key === 'Escape') { return; }
  if (e.target.closest?.('#lift,#help,#places,#deal,#design,#cmpbox,#pad,#zoom') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (MOVE.includes(e.code)) { e.preventDefault(); keys[e.code] = true; path = null; ring(false); if (mode === 'out') {  } }
  keys.shift = e.shiftKey;
});
addEventListener('keyup', e => { keys[e.code] = false; keys.shift = e.shiftKey; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const PAD = {up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight'};
for (const b of document.querySelectorAll('#pad button')) {
  const on = e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); path = null; ring(false); keys[PAD[b.dataset.k]] = true; }, off = () => keys[PAD[b.dataset.k]] = false;
  b.addEventListener('pointerdown', on); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, off);
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); keys[PAD[b.dataset.k]] = true; } }); b.addEventListener('keyup', off); b.addEventListener('blur', off);
}
let zt = 0; const zoomBy = d => { if ((mode === 'out' || doll) && !watch) zoom(d > 0 ? .82 : 1.22); else { cam.fov = THREE.MathUtils.clamp(cam.fov - d * 8, 22, 84); cam.updateProjectionMatrix(); } };
for (const [id, d] of [['z-in', 1], ['z-out', -1]]) { const b = $(id); b.addEventListener('pointerdown', () => { zoomBy(d); zt = setInterval(() => zoomBy(d * .5), 180); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => clearInterval(zt)); b.addEventListener('keydown', e => e.key === 'Enter' && zoomBy(d)); }
$('plist').innerHTML = PLACES.map((p, i) => `<button type="button" data-i="${i}">${p.name}</button>`).join('');
$('plist').addEventListener('click', e => { const b = e.target.closest('button'); if (b) goPlace(PLACES[b.dataset.i]); });
const toggle = id => { const on = $(id).hidden; closeAll(); $(id).hidden = !on; if (id === 'lift' && on) { if (mode === 'in') pf = floor; drawPlate(); $('keys').querySelector('[aria-current=true]')?.scrollIntoView({block: 'nearest', inline: 'center'}); } ui(); };
$('b-lift').onclick = () => toggle('lift'); $('b-help').onclick = () => toggle('help'); $('lift-x').onclick = () => $('lift').hidden = true; $('help-x').onclick = () => $('help').hidden = true;
$('b-out').onclick = goOut; $('b-places').onclick = () => toggle('places'); $('places-x').onclick = () => $('places').hidden = true; $('b-car').onclick = watchCar; $('b-night').onclick = () => site && setNight(!night); $('b-lamp').onclick = () => setLamps(!lamps);
$('b-map').onclick = () => { mapOn = !mapOn; $('b-map').setAttribute('aria-pressed', mapOn); ui(); };

/* ---------- phone layout: round stick, icon menu ---------- */
const sv = {x: 0, y: 0, id: null};
document.body.classList.add('ph', touch ? 'hand' : 'lap'); $('tog').append(...['b-design', 'b-night', 'b-lamp', 'b-car', 'b-map', 'b-stat', 'b-loc', 'b-snd', 'b-help', 'b-more'].map($)); $('b-more').onclick = () => menu(!menuOn); $('tog').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.id !== 'b-more') menu(false); }); $('bar').append($('b-out'));
if (touch) {
  const st = $('stick'), kn = st.firstElementChild, mv = e => { const b = st.getBoundingClientRect(); let x = (e.clientX - b.left) / b.width * 2 - 1, y = (e.clientY - b.top) / b.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } sv.x = x; sv.y = y; kn.style.transform = `translate(${x * 36}px,${y * 36}px)`; }, off = () => { sv.x = sv.y = 0; sv.id = null; kn.style.transform = ''; };
  st.addEventListener('pointerdown', e => { e.preventDefault(); sv.id = e.pointerId; st.setPointerCapture(e.pointerId); path = null; face = null; ring(false); mv(e); }); st.addEventListener('pointermove', e => e.pointerId === sv.id && mv(e));
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) st.addEventListener(t, off); addEventListener('blur', off); st.addEventListener('contextmenu', e => e.preventDefault());
}
/* ---------- guided tours ---------- */
let tourId = 0, glide = null, cine = null, paused = false, skip = null;
const cap = t => { $('cap').textContent = t || ''; $('cap').hidden = !t; }, ease = t => t * t * (3 - 2 * t), turnTo = a => Math.atan2(Math.sin(a), Math.cos(a));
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
  if (paused) return;
  const G_ = glide, g = G_.legs[G_.i], end = g.L[g.L.length - 1], left = end - G_.s, big = G_.pace > 3; if (!G_.said && (G_.i === 0 || G_.s > end * .4)) { G_.said = true; if (g.say) cap(g.say); }
  G_.v += (Math.min(G_.pace, Math.sqrt(2 * (big ? 2.6 : 1.3) * left) + .02) - G_.v) * (1 - Math.exp(-(big ? 2.2 : 3.2) * dt)); G_.s = Math.min(end, G_.s + G_.v * dt); const q = along(g, G_.s); pos.x = q[0]; pos.z = q[1];
  const see = g.look && left < (g.from ?? (big ? 9 : 2.2)), f = see ? g.look : along(g, Math.min(end, G_.s + (big ? 4 : 1.5))), far = Math.hypot(f[0] - pos.x, f[1] - pos.z), err = far > .15 ? turnTo(Math.atan2(-(f[0] - pos.x), -(f[1] - pos.z)) - yaw) : 0;
  for (let k = 0; k < 3; k++) { const h = dt / 3; G_.w += (7 * turnTo(err) - 5.2 * G_.w) * h; G_.w = THREE.MathUtils.clamp(G_.w, -1.5, 1.5); } yaw += G_.w * dt; pitch = damp(pitch, see ? g.tilt ?? -.06 : -.03, 2, dt);
  if (left < .06 && (G_.hold -= dt) <= 0) { G_.i++; G_.s = 0; G_.said = false; if (G_.i >= G_.legs.length) { glide = null; G_.done(); } else G_.hold = G_.legs[G_.i].stay ?? 1; }
}
function stepCine(dt) { // one slow camera move
  if (paused) return;
  cine.t = Math.min(1, cine.t + dt / cine.s); const u = cine.t * .75 + ease(cine.t) * .25, m = (a, b) => a.map((v, i) => v + (b[i] - v) * u), p = m(...cine.p), l = m(...cine.l); if (mode === 'ground') { pos.x = p[0]; pos.z = p[2]; yaw = Math.atan2(-(l[0] - p[0]), -(l[2] - p[2])); }
  cam.position.set(...p); cam.lookAt(...l); if (cine.t >= 1) { const d = cine.done; cine.done = null; d?.(); }
}
function stopTour() { if (!tourOn) return; tourOn = false; tourId++; paused = false; path = null; glide = null; skip?.(); if (cine) { cine = null; if (mode === 'out') { orbit.a = Math.atan2(cam.position.x - orbit.tgt.x, cam.position.z - orbit.tgt.z); orbit.ta = orbit.a; } } cap(''); ui(); }
$('t-pause').onclick = () => { paused = !paused; $('t-pause').textContent = paused ? 'Play' : 'Pause'; }; $('t-next').onclick = () => { if (held || fly) return say('One moment, the door is opening'); paused = false; $('t-pause').textContent = 'Pause'; glide = null; cine = null; skip?.(); }; $('t-stop').onclick = () => stopTour();
function tourTools() { const me = ++tourId; tourOn = true; paused = false; $('t-pause').textContent = 'Pause'; stopWatch(); closeAll(); statOn = false; doll && setDoll(false); measure(false); $('note').hidden = true; ui(); const live = () => tourOn && me === tourId;
  const until = p => Promise.race([p, new Promise(ok => skip = ok), (async () => { while (live()) await wait(80); })()]), rest = async ms => { let t = 0; while (live() && t < ms) { await wait(60); if (!paused) t += 60; } };
  const shot = async (text, s, p, l) => { if (!live()) return; cutFrom(); cap(text); const m = until(new Promise(done => cine = {t: 0, s, p, l, done})); await wait(60); cutTo(); await m; };
  return {live, until, rest, shot, walkOn: (st, pace) => until(planWalk(st, pace))}; }
const sizeOf = r => { const R = S.plan.rooms[r], f = v => Math.round(v * 3.2808); return `${ROOM[r]}, ${f(R[1] - R[0])} × ${f(R[3] - R[2])} ft`; }, ORDER = ['living', 'kitchen', 'pooja', 'master', 'bathM', 'bed2', 'bath2', 'bed3', 'bath3', 'bed4', 'bath4', 'balcony'];
async function roomsTour(T, only_) { for (const r of ORDER) { if (!T.live()) return; if (!S?.plan.rooms[r] || only_ && !only_.includes(r)) continue; const p = spot(r); cap(r === 'living' && S.key === 's' ? 'Studio room' : r === 'balcony' ? (S.key === 'p' ? 'Your own pool, ' : 'Balcony, ') + `${ORDN(slot.floor)} floor` : sizeOf(r)); if (!free(...p.at)) p.at = nearFree(...p.at); await T.walkOn([{to: p.at, look: p.look, from: 1.6, tilt: p.tilt ?? -.08, stay: r === 'balcony' ? 3.4 : r.startsWith('bath') || r === 'pooja' ? .8 : 1.5}], 1.9); } }
async function arrive(T, f) { // lobby, lift, corridor, front door
  const dx = TOWER[f.tower].dx; cap(`Tower ${f.tower}, entrance lobby`); await goPlace({at: [11 + dx, 15.5], look: [11 + dx, 4]}); if (!T.live()) return; await T.walkOn([{to: [11 + dx, 8.4], look: [5.4 + dx, 5.4], from: 3, stay: .9}, {to: [10.4 + dx, 5.6], look: [10.4 + dx, 2], stay: 0}], 3); if (!T.live()) return;
  cap(`Lift to the ${ORDN(f.floor)} floor`); await ride(f.floor); if (!T.live() || mode !== 'in') return; cap(`${ORDN(f.floor)} floor corridor, flat ${f.id}`); await T.until(toDoor(f)); if (!T.live()) return; if (Math.hypot(pos.x + TOWER[f.tower].x - f.door - .5) > 2) { pos.x = f.door + .5 - TOWER[f.tower].x; } cap(`Flat ${f.id}, ${KIND[f.t]}`); await throughDoor(f); }
async function flatTour(f) { // everything about one flat, from the front gate of the tower to its balcony
  if (fly || held) return; if (!ready || !am?.set_) return say('Getting the tour ready, one moment', 3000); inside.load(f.t); inside.load(TOWER[f.tower].core); const T = tourTools(); await arrive(T, f); if (!T.live()) return; if (slot !== f) await goFlat(f, 'living', true); await roomsTour(T); if (T.live()) { stopTour(); openDeal(f); } }
async function startTour() {
  if (tourOn) return stopTour(); if (slot) return flatTour(slot); if (fly || held) return; if (!ready || !am || !am.set_ || !ground) { say('Getting the tour ready, one moment', 3000); return; }
  const A = site.towers.by.get('A-901'), B = site.towers.by.get('B-1201'), T = tourTools(), {live, shot} = T, was = night, tall = innerWidth < innerHeight, k = tall ? 1.3 : 1; for (const q of ['3', 'p', 'ca']) inside.load(q);
  if (isWalk()) await goOut(); if (was) setNight(false); if (!live()) return; cam.clearViewOffset(); const far = (p, c = -40) => [c + (p[0] - c) * k, p[1] * k, 8 + (p[2] - 8) * k];
  await shot('Keshav Apartments: two towers, 330 flats', 6, [far([-150, 52, 128]), far([-96, 34, 112])], [[-44, 20, 6], [-38, 22, 6]]); await shot('Tower A: 2 and 3 BHK. Tower B: studio to 4 BHK', 5, [far([72, 30, 96], 10), far([46, 22, 84], 10)], [[4, 25, 8], [6, 27, 8]]); if (!live()) return; cine = null;
  if (cars) cars.time = cars.drive.gate + 1.6; cap('Entrance gate and driveway'); await goPlace({at: [12.6, 57], look: [10, 20]}); if (!live()) return; await T.walkOn([{to: [16.6, 38], look: [12, 14], stay: 0}, {to: [11, 16], look: [11, 6], stay: 0}], 5.6); if (!live()) return;
  await arrive(T, A); if (!live()) return; if (slot !== A) await goFlat(A, 'living', true); await roomsTour(T, ['living', 'kitchen', 'master', 'bathM', 'bed2', 'balcony']); if (!live()) return;
  cap('Tower B, 12th floor: a flat with its own pool'); await goFlat(B, 'balcony', true); if (!live()) return; await T.walkOn([{to: [10.6, 11.3], look: [5, 14.6], from: 9, tilt: -.2, stay: 2.6}], 1.5); if (!live()) return;
  await goPlace({at: [35, 34], look: [48, 18]}); if (!live()) return;
  await shot('Swimming pool', 3.8, [[33, 3.4, 33], [38, 2.4, 31.5]], [[48, .6, 18], [47, .8, 17]]); await shot('Gym', 3.4, [[46.8, 1.7, -6.4], [44.6, 1.65, -9.2]], [[42, 1.1, -18], [41.6, 1.1, -17]]);
  if (am.more) { await shot('Shops inside the gate', 4, [[-20, 2.3, -4.2], [-25, 1.8, -5.4]], [[-36, 1.6, -15], [-37, 1.6, -15]]); await shot('Clubhouse', 3.8, [[50.6, 1.8, -30.9], [48.6, 1.7, -32.2]], [[44.8, 1.3, -41.5], [45.4, 1.3, -42]]); await shot('Party lawn', 3.8, [[-18.6, 3, -29], [-21.5, 2.2, -31]], [[-35, 1, -49], [-34, 1.1, -50]]); }
  await shot('Kids play area', 3.8, [[-14, 3.6, 20.5], [-17.5, 2.3, 18.5]], [[-28, .8, 11], [-28, .9, 11]]); await shot('Tennis court', 3.6, [[-98, 4, 54], [-101, 2.6, 52]], [[-114, .8, 42], [-115, .8, 42]]); await shot('Amphitheatre and yoga deck', 3.8, [[-57, 4.6, 35], [-60, 3.4, 37]], [[-71, .8, 46], [-72, .8, 46]]); await shot("Seniors' garden", 3.6, [[-90, 3, -30], [-87, 2.1, -32]], [[-79, 1.3, -45], [-79, 1.3, -45]]); if (!live()) return;
  cine = null; await goOut(); if (!live()) return; setNight(true); await shot('Keshav Apartments in the evening', 6.5, [far([40, 24, 118]), far([0, 40, 126])], [[-36, 20, 8], [-42, 22, 8]]); setNight(was); if (!live()) return;
  cutFrom(); stopTour(); setTower('A'); placeOrbit(1); shiftView(); cutTo(); say((touch ? 'Tap' : 'Click') + ' a flat or a place to look around yourself', 5000);
}
$('b-tour').onclick = startTour;
canvas.addEventListener('pointerdown', () => { if (tourOn && !held && !fly) stopTour(); }); for (const k of ['bar', 'tog']) $(k).addEventListener('click', e => { const b = e.target.closest('button'); if (b && !/^b-(tour|map|snd|night)$/.test(b.id)) stopTour(); }, true);
addEventListener('keydown', e => { if (MOVE.includes(e.code) || e.key === 'Escape') stopTour(); });

/* ---------- plan inset ---------- */
const mctx = $('map').getContext('2d'), F_ = v => Math.round(v * 3.2808);
function drawMap(c = mctx, w = 460, h = 352, big = false) {
  const R = S.plan.rooms, K = Object.keys(R), x0 = Math.min(...K.map(k => R[k][0])), x1 = Math.max(...K.map(k => R[k][1])), z0 = Math.min(...K.map(k => R[k][2])), z1 = Math.max(...K.map(k => R[k][3])), corr_ = S.key.length > 1, m = corr_ ? 9 : 0, a = corr_ ? Math.max(x0, Math.min(x1 - m * 2, pos.x - m)) : x0, b = corr_ ? a + m * 2 : x1, s = Math.min((w - 20) / (b - a), (h - 20) / (z1 - z0)), ox = (w - (b - a) * s) / 2, oz = (h - (z1 - z0) * s) / 2, X = x => ox + (x - a) * s, Z = z => oz + (z - z0) * s;
  c.clearRect(0, 0, w, h); c.fillStyle = big ? '#dfe5e1' : '#0e3234ee'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.beginPath(); c.rect(4, 4, w - 8, h - 8); c.clip();
  for (const k of K) { const [p, q, u, v] = R[k]; c.fillStyle = k === here && !big ? '#d9b26a' : k === 'balcony' ? '#d8c3a2' : /^bath/.test(k) ? '#cfe0e2' : '#f6f1e7'; c.fillRect(X(p) + 1.5, Z(u) + 1.5, (q - p) * s - 3, (v - u) * s - 3); c.fillStyle = '#142223'; const t = {living: 'Living', master: 'Master', bed2: 'Bed 2', bed3: 'Bed 3', bed4: 'Bed 4', bathM: 'Bath', bath2: 'Bath 2', bath3: 'Bath 3', bath4: 'Bath 4', kitchen: 'Kitchen', pooja: 'Pooja', pass: '', foyer: 'Entry', balcony: S.key === 'p' ? 'Pool deck' : 'Balcony', corr: '', lift: 'Lifts'}[k] ?? '', f = big ? s * .5 : 19; c.font = `600 ${Math.min(f, (q - p) * s / Math.max(4, t.length) * 1.7)}px Mukta,sans-serif`; if (big || !touch) c.fillText(t, X((p + q) / 2), Z((u + v) / 2) - (big ? s * .24 : 0)); if (big && t) { c.font = `500 ${Math.min(s * .4, (q - p) * s / 6.5)}px Mukta,sans-serif`; c.fillText(`${F_(q - p)} × ${F_(v - u)} ft`, X((p + q) / 2), Z((u + v) / 2) + s * .32); } }
  if (S.key === 'p') { c.fillStyle = '#4fc0d4'; c.fillRect(X(.75), Z(12.5), (S.plan.w - 1.5) * s, 3.4 * s); }
  if (corr_) { c.font = '600 20px Mukta,sans-serif'; for (const f of S.plan.flats) { c.fillStyle = '#d9b26a'; c.fillRect(X(f.door), Z(f.r ? .0 : CW) - 4, s, 8); c.fillStyle = '#f6f1e7'; c.fillText(floor * 100 + f.n, X(f.door + .5), Z(f.r ? 0 : CW) + (f.r ? -18 : 20)); } }
  if (!big) { c.translate(X(pos.x), Z(pos.z)); c.rotate(-yaw); c.fillStyle = '#b3261e'; c.strokeStyle = '#fff'; c.lineWidth = 3; if (touch) c.scale(1.8, 1.8); c.beginPath(); c.moveTo(0, -15); c.lineTo(10, 11); c.lineTo(0, 5); c.lineTo(-10, 11); c.closePath(); c.stroke(); c.fill(); } c.restore();
}
function drawSite() {
  const c = mctx, k = 2.14, X = x => 12 + (x + 130) * k, Z = z => 34 + (z + 70) * k, box = (r, col) => { c.fillStyle = col; c.fillRect(X(r[0]), Z(r[2]), (r[1] - r[0]) * k, (r[3] - r[2]) * k); }, ring_ = (x, z, a, b, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(X(x), Z(z), a * k, b * k, 0, 0, 7); c.stroke(); };
  c.clearRect(0, 0, 460, 352); c.fillStyle = '#0e3234ee'; c.fillRect(0, 0, 460, 352); box([-130, 74, -70, 60], '#56733f'); box([-130, 74, 64, 67], '#8b8f94');
  for (const r of [[7.5, 14.5, 44, 66], [-9, 31, -8, 26], [1, 21, -18, -8], [-97.5, -90.5, 20, 66], [-107, -81, 0, 27], [-62, -57, -30, 30]]) box(r, '#d9c7ab'); c.fillStyle = '#d9c7ab'; c.beginPath(); c.arc(X(11), Z(36), 13 * k, 0, 7); c.fill(); ring_(-29, 41, 19.5, 13, '#d9c7ab', 4); c.fillStyle = '#3f8f99'; c.beginPath(); c.ellipse(X(-33), Z(8), 16 * k, 11.6 * k, 0, 0, 7); c.fill();
  c.strokeStyle = '#b5503a'; c.lineWidth = 4; c.beginPath(); TRACK.forEach(q => c.lineTo(X(q[0]), Z(q[1]))); c.closePath(); c.stroke();
  for (const [r, col] of [[[-46, -19, -58, -28], '#7ba356'], [[40.3, 65.7, -44.6, -26], '#b88a4c'], [[-48, -18, -21, -13], '#a86f4a'], [[41, 55, 12, 28], '#4fc0d4'], [[38, 66, 38, 53], '#c0603c'], [[-12, 34, -46, -18], '#6d7b84'], [[37, 66, -20, -2], '#a98d6a'], [[-128, -101, 34, 50], '#2b6ea3'], [[-79, -65, 23, 31], '#b98a54'], [[-127, -101, -64, -22], '#7f9f4c'], [[-97, -62, -62, -24], '#8fb06a'], [[-18, 37.2, -8, 14], '#f6f1e7'], [[-121, -64, -8, 14], '#f6f1e7']]) box(r, col); c.fillStyle = '#e3d3b8'; c.beginPath(); c.arc(X(-71), Z(46), 11 * k, 0, Math.PI); c.fill();
  c.fillStyle = '#fff'; c.font = `600 ${touch ? 26 : 15}px Mukta,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [t, x, z] of [['Parking', 11, -32], ['Gym', 51, -11], ['Pool', 48, 20], ['Kids', -33, 8], ['Garden', -29, 41], ['Court', 52, 45.5], ['Shops', -33, -17], ['Party lawn', -32.5, -43], ['Club', 53, -35], ['Tennis', -114, 42], ['Yoga', -72, 27], ['Stage', -71, 50], ['Pets', -114, -43], ['Seniors', -80, -43]]) if (!touch) c.fillText(t, X(x), Z(z)); c.fillStyle = '#142223'; c.fillText(touch ? 'A' : 'Tower A', X(9), Z(3)); c.fillText(touch ? 'B' : 'Tower B', X(-92), Z(3));
  c.save(); c.translate(X(pos.x), Z(pos.z)); c.rotate(-yaw); c.fillStyle = '#e0301f'; c.strokeStyle = '#fff'; c.lineWidth = 3; if (touch) c.scale(1.8, 1.8); c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 4); c.lineTo(-9, 10); c.closePath(); c.stroke(); c.fill(); c.restore();
}

/* ---------- frame ---------- */
const view = new THREE.Frustum(), vm = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.3), still = () => {}, E3 = new THREE.Vector3(); let life = null;
function seen(w, reach) { // people out of sight cost nothing: no drawing, no moving
  ball.center.copy(w.position); ball.center.y += 1; if (w.parent && w.parent !== scene) ball.center.y += w.parent.position.y; const on = ball.center.distanceTo(cam.position) < reach && view.intersectsSphere(ball), s = w.children[0];
  if (s.visible !== on) { s.visible = on; if (on) { delete s.updateMatrixWorld; s.matrixWorldNeedsUpdate = true; } else s.updateMatrixWorld = still; } return on;
}
const clock = new THREE.Clock(); let exposure = 1.2, mapT = 0;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
function walk(dt) {
  if (held) { cam.position.copy(held); cam.position.y += calm ? 0 : Math.sin(bob) * .01; cam.rotation.set(pitch, yaw, 0, 'YXZ'); return; } if (doll) return placeDoll();
  let f = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0) , s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), t = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0);
  if (sv.id !== null) { const dz = v => Math.abs(v) < .12 ? 0 : (Math.abs(v) - .12) / .88 * Math.sign(v); f = -dz(sv.y) * 1.25; t = -dz(sv.x) * Math.abs(dz(sv.x)) ** .4 * .95; }
  turn = damp(turn, t * 1.75, 10, dt); yaw += turn * dt;
  const gnd = mode === 'ground', sp = (keys.shift ? 3.2 : 1.75) * (gnd ? 1.65 : 1); let moving = false;
  if (glide) stepGlide(Math.min(dt, .09)); else if (path) {
    const q = path[0], dx = q[0] - pos.x, dz = q[1] - pos.z, d = Math.hypot(dx, dz);
    if (d < .08) { path.shift(); if (!path.length) { path = null; ring(false); } }
    else { const m = Math.min(d, (gnd ? 4.2 : 2.1) * dt), ty = Math.atan2(-dx, -dz); let a = ((ty - yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; if (!ptr.size && (path.length > 1 || d > .5)) yaw += a * (1 - Math.exp(-3.2 * dt)); pos.x += dx / d * m; pos.z += dz / d * m; moving = true; }
  } else {
    vel = damp(vel, f * sp, 9, dt); const sv = s * sp * .8;
    if (Math.abs(vel) > .02 || sv) moving = step((-Math.sin(yaw) * vel + Math.cos(yaw) * sv) * dt, (-Math.cos(yaw) * vel - Math.sin(yaw) * sv) * dt);
  }
  if (face && !path) { let a = Math.atan2(-(face.x - pos.x), -(face.z - pos.z)) - yaw; a = ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; yaw += a * (1 - Math.exp(-4 * dt)); pitch = damp(pitch, -.16, 3, dt); if (Math.abs(a) < .02 || ptr.size || f || t) face = null; }
  if (moving && !calm) bob += dt * 8.2;
  const w = gnd ? [pos.x, pos.z] : inside.out(S, pos.x, pos.z); cam.position.set(w[0], baseY() + eye + (calm ? 0 : Math.sin(bob) * .012), w[1]); cam.rotation.set(pitch, yaw + turned(), 0, 'YXZ');
  if (gnd) { const n = areaName(pos.x, pos.z); if (n !== here) { here = n; $('wroom').textContent = n; } am.mirror.visible = mirrorsReady && areaAt(pos.x, pos.z) === 'gym'; mapT += dt; if (mapOn && mapT > .08) { mapT = 0; drawSite(); } return; }
  const r = roomAt(pos.x, pos.z); if (r && r !== here) { here = r; $('wroom').textContent = S.key === 's' && r === 'living' ? 'Studio room' : ROOM[r] || ''; if (slot) $('wfloor').textContent = `Flat ${slot.id}, ${sizeOf(r).split(', ').pop()}`; } mapT += dt; if (mapOn && mapT > .08) { mapT = 0; drawMap(); }
}
const moveDoors = (c, dt) => { for (const d of c.doors) { const t = d.open ? d.p.ang : 0; d.now = damp(d.now, t, 5, dt); d.pv.rotation.y = (d.now - d.base) * Math.PI / 180; } };
function frame() {
  const raw = Math.min(.25, clock.getDelta()); even = Math.abs(raw - even) > .03 ? raw : even + (raw - even) * .2; const dt = Math.min(.2, even); // real time, so a slow phone still walks at full speed
  shared.sun.value = damp(shared.sun.value, lt.sun * (slot && !curtains && !doll ? .3 : 1), 4, dt); shared.lamp.value = damp(shared.lamp.value, lt.lamp, 6, dt);
  if (isWalk()) { walk(dt); if (cine) stepCine(Math.min(dt, .09)); } else if (cine) stepCine(Math.min(dt, .09)); else if (!fly) { if (keys.ArrowLeft) orbit.ta -= dt; if (keys.ArrowRight) orbit.ta += dt; if (keys.ArrowUp) orbit.te = Math.min(1.1, orbit.te + dt * .6); if (keys.ArrowDown) orbit.te = Math.max(-.16, orbit.te - dt * .6); if (!calm && !ptr.size && !deal && !statOn && SHEETS.every(k => $(k).hidden) && !Object.values(keys).some(Boolean)) orbit.ta += dt * .012; placeOrbit(dt); }
  if (am) am.near(cam.position, mode === 'ground' || !!fly && mode !== 'in');
  if (S) { moveDoors(S, dt); for (const c of S.curtains) { c.now = damp(c.now, curtains || doll ? 1 : c.k, 3.2, dt); c.pv.scale.x = c.now; } if (S.ball) { const t = performance.now() / 1000; S.ball.position.set(5.7 + Math.sin(t * .5) * .5, .06 + Math.sin(t * 2.1) * .04, 13.5 + Math.cos(t * .4) * .4); S.ball.rotation.x = t * .6; for (const [i, r] of S.rings.entries()) r.position.y = .0 + Math.sin(t * 1.7 + i * 2) * .025; } } if (S2) moveDoors(S2, dt);
  view.setFromProjectionMatrix(vm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const reach = mode === 'in' ? 75 : 190;
  if (S?.water) { const t = performance.now() / 1000; S.water.offset.set(t * .035 + Math.sin(t * .6) * .03, t * .022); S.wet.color.setScalar(night ? .55 : 1); }
  if (S?.mix && !doll) for (const {mx, w} of S.mix) if (w.visible) mx.update(dt * 1.15);
  for (const m of outside) if (seen(m.w, reach)) m.update(dt * 1.15);
  if (life) for (const u of life.folk) { if (u.home && u.home !== S?.g) continue; if (u.home) { const [x, z] = inside.into(S, cam.position.x, cam.position.z); E3.set(x, cam.position.y - S.g.position.y, z); } life.step(u, dt, u.home ? E3 : cam.position); if (u.home ? true : seen(u.g, reach) && u.g.visible) u.mx.update(dt); }
  const ga = mode === 'ground' && areaAt(pos.x, pos.z), openAir = mode === 'ground' ? !ga && !(held && lift?.cab?.g.visible) : mode !== 'in' || here === 'balcony' && !held;
  const want = night ? (openAir ? 2.4 : 1.55) : openAir ? 1.25 : ga === 'park' ? 1.55 : (lamps ? 1.7 : 2.5); exposure = damp(exposure, want, 2.2, dt); renderer.toneMappingExposure = exposure;
  site.tick(dt, cam); cars?.tick(dt, cam, isWalk()); site.gate.want = cars?.gateCall || (mode === 'ground' && Math.hypot(pos.x - 11, pos.z - 59.9) < 6.5) ? 1 : 0; lawn?.tick(cam, mode === 'ground'); if (mode === 'ground') for (const m of indoor) m.update(dt);
  if (watch && mode === 'out' && !fly) { // camera beside the driveway, following the arriving car
    cam.position.set(14.9, 2.1, 46.5); look.lerp(cars.at, 1 - Math.exp(-dt * 4)); cam.lookAt(look.x, 1.6, look.z); if (cars.time > cars.drive.stop + 4) stopWatch(); }
  if (meas && meas.length === 2) { E3.copy(meas[0]).add(meas[1]).multiplyScalar(.5).project(cam); $('ruler').style.transform = `translate(${(E3.x + 1) / 2 * innerWidth}px,${(1 - E3.y) / 2 * innerHeight}px) translate(-50%,-140%)`; $('ruler').style.visibility = E3.z > 1 ? 'hidden' : 'visible'; }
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
function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; if (mode === 'out') { shiftView(); cam.fov = w < h ? 62 : 46; orbit.td = Math.max(orbit.td, w < h ? 150 : 118); } cam.updateProjectionMatrix(); }
addEventListener('resize', size);
if (touch) document.querySelector('.ck').textContent = 'Tap';
if (touch) { // keep the phone awake while the tour is open, and recover if the phone takes the graphics memory back
  const awake = () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); }; awake(); document.addEventListener('visibilitychange', awake); addEventListener('pointerup', awake, {once: true});
  let lost = false; const again = () => { if (strain > 1) { say('This phone is low on memory. Close other apps and tabs, then open the page again', 60000); return; } sessionStorage.setItem('ks-lost', strain + 1); location.reload(); }; // one or two lighter tries, never an endless reload
  $('view').addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; if (!document.hidden) again(); }); document.addEventListener('visibilitychange', () => { if (lost && !document.hidden) again(); }); setTimeout(() => { if (!lost) sessionStorage.removeItem('ks-lost'); }, 90000);
}
/* ---------- start ---------- */
let tourSoon = false, pending = null;
(async () => {
  try {
    THREE.DefaultLoadingManager.onProgress = (u, a, b) => { if ($('lbar')) $('lbar').style.width = Math.round(a / Math.max(b, 24) * 100) + '%'; };
    units = await (await fetch('assets/units.json')).json(); flats = allFlats(units); shared.rng.value.set(4, 2.5); drawPlate();
    const [env, day, dusk, tvm] = await Promise.all([tex('room_env.jpg'), tex('win_day.webp'), tex('win_night.webp'), tex('tv.jpg')]); env.anisotropy = 1; env.minFilter = THREE.LinearMipmapLinearFilter; shared.env.value = env; tvTex = tv.map = tvm;
    site = await buildSite({scene, renderer, tex, BASE, STOREY, FLOORS, touch: true, shared, rooms, pmrem, units, flats, pics: {day, night: dusk}}); site.towers.night(false);
    inside = makeInside({scene, parse, bytes, tex, prep: prepGeometry, rooms, units, touch, tv}); lift = makeLift({scene, inside, units, Y0});
    size(); lightTarget(); drawPlate(); ui(); placeOrbit(1); renderer.compile(scene, cam); renderer.setAnimationLoop(frame);
    const H = location.hash, pl = PLACES.find(p => '#' + p.id === H); if (pl) pendingPlace = pl; if (H === '#evening') setNight(true); if (H === '#location') showLoc(true); if (H === '#tour') tourSoon = true; const m = H.match(/^#flat-([AB]-\d+)(?:\/(\w+))?$/), q = m && site.towers.by.get(m[1]); if (q) pending = [q, m[2]]; const fl = H.match(/^#floor-(\d+)/); if (fl) { pf = Math.min(FLOORS, +fl[1] || 1); toggle('lift'); } if (H === '#flats') toggle('lift'); soon.splice(0).forEach(f => f());
    await wait(60); $('load').style.opacity = 0; setTimeout(() => $('load').remove(), 650); ready = true; if (pending) { const p = pending; pending = null; $('note').hidden = true; goFlat(...p); }
    const grounds = (async () => { am = await buildAmenities({scene, parse, bytes, tex, rooms, shared, interiorMaterial, glassMaterial, prepGeometry, touch: true, tvMats}); easy(am.mirror, true); const gb = new Uint8Array(await bytes('assets/ground.bin', false)), g = unpack(gb, 0); turf = unpack(gb, 55250);
      { const c = clearGround(); paint(turf, westGrass, 1); paint(turf, openLawn, 1); paint(turf, [...c, ...westBare], 0); paint(turf, lawnBare(), 0); paint(g, c, 0); paint(g, openLawn, 0); paint(g, [[-57, -52, -66, 56]], 0); paint(g, shopWalls(), 1); paint(g, westWalls(), 1); } ground = g; lawn = buildLawn({scene, touch: true, grass: (x, z) => { const c = gCell(x, z); return c >= 0 && turf[c] === 1; }});
      // lift fronts in both lobbies
      const lg = await inside.load('lg'); lg.g.removeFromParent(); lift.pick = []; for (const k of ['A', 'B']) { const q = lg.g.clone(); q.position.set(TOWER[k].dx, Y0, 0); q.visible = true; scene.add(q); q.updateMatrixWorld(true); lift['lg' + k] = q; const h = lift.hall('G' + k, q, lg.plan.lifts, 3.4); q.traverse(o => o.isMesh && lift.pick.push(o)); } inside.cache.delete('lg'); lift.say();
      dress(); setTV('gym', true); setTV('games', true); await prepare(am.g); await prepare(site.all); am.set_ = true; try { const l = (await parse(await bytes('assets/lounger.glb', false))).scene; l.traverse(o => { if (o.isMesh) { o.castShadow = true; o.material = outdoor({map: o.material.map, color: o.material.color}); } }); for (const z of [10, 13, 15.6, 18.6, 21.2, 24]) { const c = l.clone(); c.position.set(38.9, .13, z); c.rotation.y = Math.PI; scene.add(c); } } catch (e) { console.warn('loungers', e); }
      if (pendingPlace && !/^(shops|clubhouse|hall)$/.test(pendingPlace.id)) { const p = pendingPlace; pendingPlace = null; $('note').hidden = true; goPlace(p); } if (tourSoon) { tourSoon = false; startTour(); }
      extra = am.loadMore().then(() => { shared.boxes.forEach(f => f()); dress(); }).catch(e => console.warn('shops', e));
      await Promise.all([['desk_f', 4.05, Y0, 5.2, 90, 'lob'], ['runner', 40.7, Y0 + .2, -7.55, 180, 'gym'], ['gym_m', 45.2, Y0, -14.6, -40, 'gym'], ['tt_m', 54.7, Y0, -11.5, 0, 'games'], ['reader', 54.4, Y0, -6.9, 180, 'games'], ['desk_f', 4.05 + TOWER.B.dx, Y0, 5.2, 90, 'lobB']].map(async c => { try { addIndoor(await parse(await bytes('assets/' + c[0] + '.glb', false)), c); } catch (e) { console.warn(c[0], e); } })); })().catch(e => console.warn('grounds', e));
    const kidsIn = Promise.all(site.kids.map(async ([n, x, y, z, a]) => { try { // sunlit people on the grounds
      const g = await parse(await bytes('assets/' + n + '.glb', false)), w = new THREE.Group(); w.add(g.scene); w.position.set(x, y, z); w.rotation.y = a * Math.PI / 180;
      g.scene.traverse(o => { if (o.isMesh) { const q = o.material; o.material = outdoor({map: q.map, color: q.color, name: q.name}); o.castShadow = true; o.frustumCulled = false; if (/opacity/.test(o.material.name)) { o.material.alphaTest = .35; o.material.transparent = false; o.material.side = THREE.DoubleSide; } } });
      scene.add(w); const mx = new THREE.AnimationMixer(g.scene); mx.w = w; mx.clipAction(g.animations[0]).setLoop(THREE.LoopPingPong).play(); outside.push(mx);
    } catch (e) { console.warn(n, e); } }));
    const carsIn = buildCars({scene, parse, bytes, touch: true}).then(c => { cars = c; ui(); }).catch(e => console.warn('cars', e));
    const lifeIn = grounds.then(() => buildLife({scene, parse, inside: m => interiorMaterial(m, 'person', 'lob', 'env')})).then(l => { life = l; const p = inside.cache.get('p'); if (p?.cast) { p.cast = false; const keep_ = CAST.p; CAST.p = []; fillFlat(p).then(() => CAST.p = keep_); } }).catch(e => console.warn('people', e));
    Promise.all([carsIn, grounds]).then(() => prepare(scene)).catch(e => console.warn('prepare', e)).then(() => { mirrorsReady = true; return openMore(); }).then(() => lifeIn).then(() => { inside.load('ca'); inside.load('2'); }).catch(e => console.warn('prepare', e));
  } catch (e) { console.error(e); $('ltext') && ($('ltext').textContent = 'The 3D view could not load. Check your connection and reload the page.'); }
})();
// small hook used by the automated checks
window.tour = {renderer, scene, cam, THREE, orbit, get life() { return life; }, get glide() { return glide; }, get am() { return am; }, get site() { return site; }, get cars() { return cars; }, get inside() { return inside; }, get lift() { return lift; }, get S() { return S; }, get flats() { return flats; }, get sales() { return sales; }, by: id => site.towers.by.get(id), startTour, stopTour, flatTour, goPlace, PLACES, goCar, goFlat, byLift, ride, press: k => pressed?.(k), openDeal, setNight, setLamps, setStat, setDoll, setTower, goOut, act, route, free: (x, z) => free(x, z), spot, stand, look_, restyle: () => restyle(), get state() { return {mode, floor, tower, here, ready, held: !!held, fly: !!fly, slot: slot?.id, x: pos.x, z: pos.z, yaw, frames, pressing: !!pressed, tourOn, cap: $('cap').textContent, info: renderer.info.render}; }, look(x, z, y, p = 0) { pos.set(x, 0, z); yaw = y; pitch = p; path = null; held = null; }};
