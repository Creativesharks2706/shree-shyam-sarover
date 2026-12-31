// Shree Shyam Sarover: 3D township viewer. Models come from Blender, the plan from site.json.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { life } from './life.js';
const $ = i => document.getElementById(i), V3 = (x, y, z) => new T.Vector3(x, y, z);
const coarse = matchMedia('(pointer:coarse)').matches, lite = coarse || innerWidth < 760 || (navigator.deviceMemory || 8) <= 4;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------------------------------------------------------------- loading
const files = ['site.json', 'site.model.json', 'gate.model.json', 'props.model.json', 'grass.jpg', 'soil.jpg', 'asphalt.jpg', 'paver.jpg', 'stone.jpg', 'leaf.webp', 'sky_day.jpg', 'ao_gate.jpg', 'ao_temple.jpg'];
let got = 0, done = 0;
const tick = () => { if (!$('load')) return; document.querySelector('#l-b i').style.width = done / files.length * 100 + '%'; $('l-n').textContent = (got / 1048576).toFixed(1) + ' MB loaded'; };
async function bytes(f) {
  const r = await fetch('assets/' + f); if (!r.ok) throw Error(f + ' ' + r.status);
  const b = await r.arrayBuffer(); got += b.byteLength; done++; tick(); return b;
}
// models travel as text (base64 inside JSON), because public links do not serve .glb files
const unpack = b => { const s = atob(JSON.parse(new TextDecoder().decode(b)).glb), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
const loader = new GLTFLoader(), glb = async f => (await loader.parseAsync(unpack(await bytes(f)), '')).scene;
async function tex(f, rep, srgb = true) {
  const url = URL.createObjectURL(new Blob([await bytes(f)])), im = new Image(); im.src = url; await im.decode(); const t = new T.Texture(im);
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / rep, 1 / rep); }
  t.anisotropy = lite ? 4 : 8; t.flipY = false; t.needsUpdate = true; return t;
}

let R, scene, cam, orbit, D, sun, hemi, need = 0, dpr;
const wake = (ms = 400) => { need = Math.max(need, performance.now() + ms); };
main().catch(e => { console.error(e); if ($('l-n')) $('l-n').textContent = 'The 3D model could not load. Check the connection and reload the page.'; });

async function main() {
  const [sj, site, gateS, props, grass, soil, asphalt, paver, stone, leafT, skyD, aoG, aoT] = await Promise.all([
    bytes('site.json').then(b => JSON.parse(new TextDecoder().decode(b))), glb('site.model.json'), glb('gate.model.json'), glb('props.model.json'),
    tex('grass.jpg', 6), tex('soil.jpg', 5), tex('asphalt.jpg', 4), tex('paver.jpg', 2), tex('stone.jpg', 2.4), tex('leaf.webp'), tex('sky_day.jpg'), tex('ao_gate.jpg', 0, false), tex('ao_temple.jpg', 0, false)]);
  await Promise.race([Promise.all([document.fonts.load('700 40px Mukta'), document.fonts.load('40px "Rozha One"')]), new Promise(r => setTimeout(r, 1500))]).catch(() => {});
  D = sj;

  R = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  dpr = Math.min(devicePixelRatio, lite ? 1.6 : 2); R.setPixelRatio(dpr); R.toneMapping = T.NeutralToneMapping;
  R.shadowMap.enabled = true; R.shadowMap.type = lite ? T.PCFShadowMap : T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  scene = new T.Scene(); cam = new T.PerspectiveCamera(55, 1, .3, 3000);
  hemi = new T.HemisphereLight(); sun = new T.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(lite ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; scene.add(hemi, sun, sun.target);
  const pm = new T.PMREMGenerator(R), skies = {};
  const sky = (n, t) => { t.mapping = T.EquirectangularReflectionMapping; t.flipY = true; t.needsUpdate = true; skies[n] = { t, e: pm.fromEquirectangular(t).texture }; };
  sky('day', skyD);

  // ---------------------------------------------------------------- materials
  const macro = `varying vec2 vW;
    float h2(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
  const ground = (m, body) => { m.onBeforeCompile = s => { s.uniforms.soilT = { value: soil };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D soilT;\n' + macro).replace('#include <map_fragment>', body); }; m.customProgramCacheKey = () => body; return m; };
  const L = o => new T.MeshLambertMaterial(o), P = o => new T.MeshStandardMaterial(o);
  const M = {
    asphalt: L({ map: asphalt }), paver: L({ map: paver }), stone: L({ map: stone, color: 0xfff2e2 }), kerb: L({ color: 0xd8d4c8 }), edge: L({ color: 0xe9e2d2 }), white: L({ color: 0xf1ebdf }), pink: L({ color: 0xb9674b }),
    paint: L({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    grass: ground(L({ map: grass }), 'vec3 g=texture2D(map,vMapUv).rgb*(.6+texture2D(map,vMapUv*.23).g*1.4);diffuseColor.rgb*=g*mix(.8,1.15,n2(vW*.3));'),
    plot: ground(L({ map: grass }), `vec3 g=texture2D(map,vMapUv).rgb*(.55+texture2D(map,vMapUv*.19).g*1.5);vec3 s=texture2D(soilT,vMapUv*1.1).rgb;
      float k=n2(vW*.16)*.6+n2(vW*.55+7.)*.3+n2(vW*2.1)*.1;diffuseColor.rgb*=mix(g,s*.92,smoothstep(.5,.66,k))*mix(.88,1.1,n2(vW*.05+3.));`),
    gold: P({ color: 0xe0a83a, metalness: 1, roughness: .3 }), iron: L({ color: 0x23292a }), dark: L({ color: 0x1b2326 }), wood: L({ color: 0x8a5a35 }), bark: L({ color: 0x7d6652 }),
    teal: L({ color: 0x0d4b58 }), green: L({ color: 0x2fb58a }), blue: L({ color: 0x1b86b4 }), navy: L({ color: 0x122150 }), aqua: L({ color: 0xa5e6ee }), saffron: L({ color: 0xf26a12, side: T.DoubleSide }),
    water: P({ color: 0x0e4a55, roughness: .06, metalness: .35 }), glow: new T.MeshBasicMaterial({ color: 0xfff3da }),
    leaf: L({ map: leafT, alphaTest: .35, side: T.DoubleSide, alphaToCoverage: true })
  };
  M.leaf.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
  M.leaf.customProgramCacheKey = () => 'leaf';
  const ao = (m, t) => { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; t.channel = 1; c.aoMap = t; c.aoMapIntensity = 1.15; return c; }, AO = {};
  const dress = (root, t, key) => root.traverse(o => { if (!o.isMesh) return; const n = o.material.name.replace(/\.\d+$/, ''); let m = M[n]; if (!m) console.warn('material', n);
    if (t && ['stone', 'white', 'pink'].includes(n)) m = AO[key + n] ||= ao(m, t); o.material = m; o.castShadow = !['asphalt', 'paint', 'glow', 'water', 'grass', 'plot', 'paver'].includes(n); o.receiveShadow = n !== 'glow'; });
  dress(site); scene.add(site);
  // lift tree normals into a soft dome so leaf cards shade as one crown
  props.traverse(o => { if (o.isMesh && /^leaf/.test(o.material.name)) { const p = o.geometry.attributes.position, n = o.geometry.attributes.normal; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox, c = V3(0, b.min.y + (b.max.y - b.min.y) * .3, 0), v = V3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(c).normalize(); v.y += .35; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); } } });
  dress(props);

  // ---------------------------------------------------------------- gate and temple
  const G = D.gate, gp = V3(G.c[0], 0, G.c[1]), gout = V3(-G.d[0], 0, -G.d[1]), gate = new T.Group(); gate.position.copy(gp); gate.rotation.y = Math.atan2(gout.x, gout.z); scene.add(gate);
  const pick = (r, n) => r.getObjectByName(n), temple = pick(gateS, 'temple'); temple.removeFromParent();
  dress(temple, aoT, 't'); dress(gateS, aoG, 'g'); gate.add(gateS);
  const lA = pick(gateS, 'leafA'), lB = pick(gateS, 'leafB'); let open = 0;
  const E = D.cl.E40, ed = V3(E[1][0] - E[0][0], 0, E[1][1] - E[0][1]).normalize(), pt = (x, y) => V3((x - 560) * .3048 / .92663, 0, (y - 900) * .3048 / .92663);
  temple.position.copy(pt(1008, 602)).setY(.15); temple.rotation.y = Math.atan2(-ed.z, ed.x); scene.add(temple);

  // ---------------------------------------------------------------- instances
  const mtx = new T.Matrix4(), q4 = new T.Quaternion(), UP = V3(0, 1, 0);
  const far = [];
  function inst(name, arr) { // arr: [x, z, angle, scale]
    const src = pick(props, name), meshes = []; src.traverse(o => o.isMesh && meshes.push(o));
    const cells = {}; for (const a of arr) (cells[Math.floor(a[0] / 110) + '|' + Math.floor(a[1] / 110)] ||= []).push(a); // by area, so what is out of view is skipped
    for (const arr of Object.values(cells)) for (const m of meshes) { const i = new T.InstancedMesh(m.geometry, m.material, arr.length); arr.forEach((a, k) => i.setMatrixAt(k, mtx.compose(V3(a[0], a[4] || 0, a[1]), q4.setFromAxisAngle(UP, a[2]), V3(a[3], a[3], a[3])))); i.castShadow = m.castShadow; i.receiveShadow = m.receiveShadow; i.computeBoundingSphere(); far.push([i, i.boundingSphere, name === 'shrub' ? 90 : 330]); scene.add(i); }
  }
  const lamps = D.lamps.filter(l => l[3] !== 9), med = D.lamps.filter(l => l[3] === 9);
  inst('lamp', lamps.map(l => [l[0], l[1], Math.atan2(-l[3], l[2]), 1])); inst('lamp2', med.map(l => [l[0], l[1], Math.PI / 2, 1]));
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const inPolys = (x, z, ps) => ps.some(p => inPoly(x, z, p.o) && !p.h.some(h => inPoly(x, z, h)));
  const near = (x, z, d) => D.wall.some((w, i) => { const v = D.wall[(i + 1) % D.wall.length], dx = v[0] - w[0], dz = v[1] - w[1], t = Math.max(0, Math.min(1, ((x - w[0]) * dx + (z - w[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - w[0] - dx * t, z - w[1] - dz * t) < d; });
  const tr = [[], [], []]; D.trees.forEach(t => tr[t[2]].push([t[0], t[1], t[4], t[3]]));
  const rs = D.ring[3], rn = rs - D.ring[4];
  for (let i = 0; i < (lite ? 70 : 170); i++) { const x = -260 + rnd() * 600, z = -250 + rnd() * 560; if (inPoly(x, z, D.wall) || near(x, z, 7) || (z < rs + 6 && z > rn - 4) || (z < G.c[1] && Math.abs(x - G.c[0]) < 40)) continue; tr[0].push([x, z, rnd() * 6, .9 + rnd() * .8, -.25]); }
  for (let x = -290; x < 300; x += 13) { if (Math.abs(x - G.c[0] - 12) > 24) tr[0].push([x, rs - 5, rnd() * 6, 1 + rnd() * .25, -.2]); tr[1].push([x + 6, rn + 5, rnd() * 6, 1 + rnd() * .3, -.2]); }
  for (const [x, y] of [[1018, 594], [1027, 598], [1025, 610], [990, 588], [975, 609], [985, 609], [934, 574], [930, 603], [966, 581]]) { const p = pt(x, y); tr[1].push([p.x, p.z, rnd() * 6, .75 + rnd() * .2, .1]); }
  ['treeA', 'treeB', 'palm'].forEach((n, i) => inst(n, tr[i]));
  const sh = []; for (let x = -300; x < 300; x += lite ? 5 : 2.6) if (Math.abs(x - G.c[0] - 12) > 14) sh.push([x, D.ring[0] + (rnd() - .5), rnd() * 6, .8 + rnd() * .5, .2]);
  const gl = (x, z) => gate.localToWorld(V3(x, 0, z)); gate.updateMatrixWorld(true);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const p = gl(s * (8.2 + i * .55), 1.7 + (i % 2) * .5); sh.push([p.x, p.z, rnd() * 6, .8 + rnd() * .4, -.25]); }
  for (let i = 0; i < 26; i++) { const t = i / 25, a = pt(926 + 3, 604), b = pt(1030, 611.5), p = a.lerp(b, t); sh.push([p.x, p.z, rnd() * 6, 1, .12]); }
  inst('shrub', sh);

  // ---------------------------------------------------------------- land, fields, hills
  const lg = new T.PlaneGeometry(3600, 3600).rotateX(-Math.PI / 2), land = new T.Mesh(lg, ground(L({ map: grass }), `
    vec2 r=mat2(.966,.259,-.259,.966)*vW;vec2 c=r/vec2(74.,118.);c.x+=floor(c.y)*.37;vec2 id=floor(c),f=fract(c);float h=h2(id+11.);
    vec3 g=texture2D(map,vW*.12).rgb,s=texture2D(soilT,vW*.13).rgb*(.8+texture2D(soilT,vW*.021).g*.35);
    float row=.5+.5*sin(r.x*3.4);float far=smoothstep(60.,240.,length(vViewPosition));row=mix(row,.5,far);
    vec3 k=h<.3?s:h<.62?g*vec3(.95,1.05,.7)*(.8+.4*row):h<.78?mix(g,vec3(.62,.5,.06),.45+.3*n2(vW*.9)):s*vec3(.86,.8,.72)*(.85+.3*row);
    float e=min(min(f.x,1.-f.x)*74.,min(f.y,1.-f.y)*118.);k=mix(s*.9,k,smoothstep(.8,2.6,e+n2(vW*.5)));
    diffuseColor.rgb*=k*mix(.82,1.12,n2(vW*.03));`)); land.position.y = -.28; land.receiveShadow = true; scene.add(land);
  { const n = 150, pos = [], idx = [], hgt = a => 45 + 55 * Math.sin(a * 3 + 1) * Math.sin(a * 1.7) + 26 * Math.sin(a * 11 + 2) + 14 * Math.sin(a * 23) + 8 * Math.sin(a * 47);
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, h = Math.max(6, hgt(a)); for (const [r, y] of [[1050, -2], [1200, h * .62], [1330, h], [1600, -2]]) pos.push(Math.cos(a) * r, y + (y > 0 ? (Math.sin(a * 90 + r) * 4) : 0), Math.sin(a) * r); if (i < n) for (let k = 0; k < 3; k++) { const o = i * 4 + k; idx.push(o, o + 1, o + 4, o + 1, o + 5, o + 4); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); scene.add(new T.Mesh(g, L({ color: 0x8c7f66, side: T.DoubleSide }))); }

  // ---------------------------------------------------------------- plot numbers: one atlas for the ground and the boards
  const CW = 256, CH = 170, NX = 16, NY = 12, at = document.createElement('canvas'); at.width = CW * NX; at.height = 2048; const x2 = at.getContext('2d');
  x2.textAlign = 'center'; x2.lineJoin = 'round'; x2.strokeStyle = '#123018'; x2.fillStyle = '#fff';
  const txt = (s, x, y, f, w, lw = 8) => { x2.font = f; x2.lineWidth = lw; x2.strokeText(s, x, y, w); x2.fillText(s, x, y, w); };
  const n0 = v => Math.round(v).toLocaleString('en-IN');
  D.plots.forEach((p, i) => { const X = (i % NX) * CW + CW / 2, Y = (i / NX | 0) * CH; txt(p.n, X, Y + 78, '700 88px Mukta,sans-serif', 230); txt(p.a.toFixed(2) + ' sq yd', X, Y + 116, '700 36px Mukta,sans-serif', 244, 6); txt(n0(p.a * 9) + ' sq ft', X, Y + 154, '600 33px Mukta,sans-serif', 244, 6); });
  const atT = new T.CanvasTexture(at); atT.colorSpace = T.SRGBColorSpace; atT.anisotropy = lite ? 4 : 12;
  const quads = () => ({ p: [], u: [], i: [] }), quad = (Q, c, r, u, w, h, [a, b, x, y]) => { const o = Q.p.length / 3; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) Q.p.push(c.x + r.x * s * w / 2 + u.x * t * h / 2, c.y + r.y * s * w / 2 + u.y * t * h / 2, c.z + r.z * s * w / 2 + u.z * t * h / 2); Q.u.push(a, y, b, y, b, x, a, x); Q.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const mesh = (Q, m) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(Q.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(Q.u, 2)); g.setIndex(Q.i); g.computeVertexNormals(); const o = new T.Mesh(g, m); scene.add(o); return o; };
  const Q1 = quads(), Q2 = quads(), bd = new T.BoxGeometry(1.26, .84, .05), po = new T.BoxGeometry(.06, 1.2, .06), boards = new T.InstancedMesh(bd, M.teal, D.plots.length), poles = new T.InstancedMesh(po, M.iron, D.plots.length);
  D.plots.forEach((p, i) => { const c0 = (i % NX) / NX, r0 = 1 - (i / NX | 0) * CH / 2048, uv = [c0, c0 + 1 / NX, r0, r0 - CH / 2048], [fx, fz, ox, oz] = p.f, o = V3(ox, 0, oz), r = V3(oz, 0, -ox), dep = p.a * .836 / p.fl;
    let w = Math.min(p.fl * .84, 9.5); w = Math.min(w, dep * .62 / (CH / CW)); quad(Q1, V3(p.c[0], .2, p.c[1]), r, o.clone().negate(), w, w * CH / CW, uv);
    const b = V3(fx - ox * .7, 1.35, fz - oz * .7); quad(Q2, b.clone().addScaledVector(o, .03), r, UP, 1.2, .8, uv);
    q4.setFromAxisAngle(UP, Math.atan2(ox, oz)); boards.setMatrixAt(i, mtx.compose(b, q4, V3(1, 1, 1))); poles.setMatrixAt(i, mtx.compose(V3(b.x - ox * .06, .6, b.z - oz * .06), q4, V3(1, 1, 1))); });
  const numM = new T.MeshBasicMaterial({ map: atT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false });
  mesh(Q1, numM).renderOrder = 2; mesh(Q2, numM).renderOrder = 3; boards.castShadow = !lite; boards.frustumCulled = poles.frustumCulled = false; scene.add(boards, poles);

  // names painted on the roads
  const rc = document.createElement('canvas'); rc.width = 1024; rc.height = 512; const x3 = rc.getContext('2d'); x3.textAlign = 'center'; x3.fillStyle = '#fff'; x3.strokeStyle = '#1a2a1a'; x3.lineWidth = 10; x3.lineJoin = 'round';
  ['40 FT WIDE ROAD', '30 FT WIDE ROAD', 'RING ROAD TO SHAHPURA · 200 FT WIDE', 'PARK · 407.44 SQ YD'].forEach((s, i) => { x3.font = '700 82px Mukta,sans-serif'; if (i > 2) x3.strokeText(s, 512, i * 128 + 92, 1000); x3.fillText(s, 512, i * 128 + 92, 1000); });
  const rcT = new T.CanvasTexture(rc); rcT.colorSpace = T.SRGBColorSpace; rcT.anisotropy = 8; const Q3 = quads();
  const road = (c, dir, k, w) => { let d = dir.clone(); if (d.x < 0) d.negate(); quad(Q3, c, d, V3(d.z, 0, -d.x), w, w * (k === 2 ? .125 : .125), [0, 1, 1 - k / 4, 1 - (k + 1) / 4]); };
  for (const [n, ts] of Object.entries({ E40: [.32, .7], SP: [.12, .36, .52, .8], AP: [.62], R2: [.5], R3: [.5], R4: [.5], R5: [.5], R6: [.5], C1: [.55], E30: [.3, .7], C2: [.5] })) { const [a, b, w] = D.cl[n], d = V3(b[0] - a[0], 0, b[1] - a[1]).normalize(); for (const t of ts) road(V3(a[0] + (b[0] - a[0]) * t + d.z * (w === 40 ? 2.2 : 0), .03, a[1] + (b[1] - a[1]) * t - d.x * (w === 40 ? 2.2 : 0)), d, w === 40 ? 0 : 1, w === 40 ? 16 : 13); }
  for (const s of [-1, 1]) road(V3(G.c[0] + 12 + s * 62, .03, D.ring[0] + s * 4), V3(1, 0, 0), 2, 42);
  road(pt(977, 601).setY(.24), ed, 3, 14);
  const roadM = new T.MeshBasicMaterial({ map: rcT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, opacity: .85, toneMapped: false }); mesh(Q3, roadM).renderOrder = 2;

  // ---------------------------------------------------------------- evening light: glow and pools, no real lamps needed
  const rad = document.createElement('canvas'); rad.width = rad.height = 128; { const c = rad.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#8c8c8c'); g.addColorStop(.6, '#262626'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }
  const radT = new T.CanvasTexture(rad), heads = [], Q4 = quads(), full = [0, 1, 1, 0], X = V3(1, 0, 0), Z = V3(0, 0, -1);
  for (const l of lamps) { const h = V3(l[0] + l[2] * 1.75, 6.75, l[1] + l[3] * 1.75); heads.push(h); quad(Q4, V3(h.x, .19, h.z), X, Z, 19, 19, full); }
  for (const l of med) for (const s of [-1, 1]) { const h = V3(l[0], 8.75, l[1] + s * 1.75); heads.push(h); quad(Q4, V3(h.x, .26, h.z + s * 4), X, Z, 27, 27, full); }
  for (const s of [-1, 1]) for (const z of [-1.5, 1.5]) heads.push(gl(s * 6.3, z).setY(3.6));
  quad(Q4, gl(0, 0).setY(.2), X, Z, 26, 26, full); { const p = pt(1008, 598); quad(Q4, p.clone().setY(.3), X, Z, 15, 15, full); heads.push(p.setY(3.4)); }
  const poolM = new T.MeshBasicMaterial({ map: radT, color: 0xffb765, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .62, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), pools = mesh(Q4, poolM);
  const hg = new T.BufferGeometry().setFromPoints(heads), halos = new T.Points(hg, new T.PointsMaterial({ map: radT, color: 0xffb768, size: 5, transparent: true, opacity: .75, blending: T.AdditiveBlending, depthWrite: false, fog: false })); scene.add(halos); pools.visible = halos.visible = false; pools.renderOrder = 1;
  const pl = [gl(0, 9).setY(5), ...(lite ? [] : [gl(0, -9).setY(5), pt(1006, 592).setY(4)])].map(p => { const l = new T.PointLight(0xffb870, 260, 34, 1.7); l.position.copy(p); l.visible = false; scene.add(l); return l; });

  let eve = false;
  async function light(on) {
    if (on && !skies.eve) sky('eve', await tex('sky_eve.jpg'));
    eve = on; const s = skies[on ? 'eve' : 'day']; scene.background = s.t; scene.environment = s.e; scene.backgroundIntensity = on ? .8 : 1; scene.environmentIntensity = on ? .55 : 1;
    scene.fog = new T.Fog(on ? 0x6d5a6b : 0xc9d6dd, on ? 120 : 260, on ? 1500 : 1900);
    hemi.color.set(on ? 0x9aa8d8 : 0xcfe2ff); hemi.groundColor.set(on ? 0x57504c : 0xa89470); hemi.intensity = on ? 1.25 : 1.6;
    sun.color.set(on ? 0xb9c4ff : 0xffedd0); sun.intensity = on ? .55 : 3.1; sdir.copy(on ? V3(-.6, .62, -.5) : V3(-.62, .8, -.4)).normalize();
    pools.visible = halos.visible = on; pl.forEach(l => l.visible = on); M.glow.color.set(on ? 0xffe2b0 : 0xf4efe4).multiplyScalar(on ? 1.6 : 1); M.gold.emissive.set(on ? 0xb06a10 : 0); M.gold.emissiveIntensity = .9; M.teal.emissive.set(on ? 0x06323c : 0);
    numM.color.setScalar(on ? .82 : 1); roadM.color.setScalar(on ? .7 : 1); R.toneMappingExposure = on ? 1.02 : .92; shadowAt = null; L1.light(on); $('b-eve').setAttribute('aria-pressed', on); $('b-eve').lastElementChild.textContent = on ? 'Daylight' : 'Evening lights'; wake();
  }
  const L1 = life({ scene, D, pt, gl, lite, calm, G }); // cars, walkers, children: see life.js
  const sdir = V3(); let shadowAt = null, shadowH = 0;
  function shadows(c, half) { // redraw only when the view has moved on
    if (shadowAt && shadowH === half && shadowAt.distanceTo(c) < half * .24) return; shadowAt = c.clone(); shadowH = half; const k = sun.shadow.camera; k.left = k.bottom = -half; k.right = k.top = half; k.near = 1; k.far = half * 2 + 420; k.updateProjectionMatrix();
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sdir, half + 200); sun.target.updateMatrixWorld(); R.shadowMap.needsUpdate = true;
  }

  // ---------------------------------------------------------------- selected plot
  const selM = new T.MeshBasicMaterial({ color: 0xffc93c, transparent: true, opacity: .3, side: T.DoubleSide, depthWrite: false, toneMapped: false }), selW = new T.MeshBasicMaterial({ color: 0xffc93c, transparent: true, opacity: .55, side: T.DoubleSide, depthWrite: false, toneMapped: false }), sel = new T.Group(); scene.add(sel); let cur = -1;
  function outline(p) {
    sel.children.forEach(m => m.geometry.dispose()); sel.clear(); const s = new T.Shape(p.p.map(q => new T.Vector2(q[0], -q[1]))), g = new T.ShapeGeometry(s).rotateX(-Math.PI / 2); const f = new T.Mesh(g, selM); f.position.y = .19; sel.add(f);
    const Q = quads(); p.p.forEach((a, i) => { const b = p.p[(i + 1) % p.p.length], r = V3(b[0] - a[0], 0, b[1] - a[1]), l = r.length(); quad(Q, V3((a[0] + b[0]) / 2, .75, (a[1] + b[1]) / 2), r.normalize(), UP, l, 1, full); }); const w = mesh(Q, selW); sel.add(w);
  }
  const ft = v => { let i = Math.round(v * 12); return `${Math.floor(i / 12)}′ ${i % 12}″`; };
  function show(i, fly) {
    cur = i; const p = D.plots[i]; outline(p); $('c-n').textContent = 'Plot ' + p.n;
    $('c-a').textContent = p.a.toFixed(2) + ' sq yd (gaj)'; const s = document.createElement('small'); s.textContent = `${(p.a * 9).toLocaleString('en-IN', { maximumFractionDigits: 1 })} sq ft, ${(p.a * .83612736).toFixed(1)} sq m`; $('c-a').append(s);
    $('c-b').textContent = `${p.face} facing, on the ${p.rd} ft road.` + (p.corner ? ' Corner plot, open on more than one side.' : '');
    $('c-s').replaceChildren(...p.s.map(([l, d, r]) => { const e = document.createElement('div'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = d + (r ? `, ${r} ft road` : ''); b.textContent = ft(l); e.append(a, b); return e; }));
    sheet('card'); if (location.hash !== '#plot-' + p.n) try { history.replaceState(null, '', '#plot-' + p.n); } catch { } if (fly) above(i); wake();
  }
  const sheets = ['card', 'find', 'info'];
  function sheet(n) { for (const s of sheets) $(s).hidden = s !== n; if (n !== 'card' && !n) { cur = -1; sel.clear(); if (location.hash) try { history.replaceState(null, '', location.pathname + location.search); } catch { } } $('map').hidden = mode !== 'walk' || !!n; $('stick').hidden = mode !== 'walk' || !coarse || !!(n && innerWidth < 760); wake(); }
  document.querySelectorAll('.x').forEach(b => b.onclick = () => sheet(null));

  // ---------------------------------------------------------------- cameras
  orbit = new OrbitControls(cam, $('view')); orbit.enableDamping = true; orbit.dampingFactor = .09; orbit.maxPolarAngle = 1.46; orbit.minDistance = 14; orbit.maxDistance = 620; orbit.zoomToCursor = !coarse; orbit.addEventListener('change', () => wake(300));
  let mode = 'air', fly = null, yaw = 0, pitch = 0, goal = null, tour = null; const pos = V3(0, 1.7, 0), look = V3();
  let entry = null, capT = 0; // entry: the walk in through the gate, handed over at the first key, drag or touch
  let calmAt = 0; const setMode = m => { mode = m; selW.visible = m !== 'walk'; selM.opacity = m === 'walk' ? .14 : .3; orbit.enabled = m === 'air'; tour = null; goal = null; entry = null; $('pad').hidden = m !== 'walk' || coarse; $('cap').hidden = true; document.body.dataset.m = m; $('b-walk').classList.toggle('on', m === 'walk'); $('b-top').classList.toggle('on', m === 'air'); $('b-tour').classList.toggle('on', m === 'tour'); $('b-tour').lastElementChild.textContent = m === 'tour' ? 'Stop tour' : 'Tour'; $('intro').style.opacity = m === 'air' ? 1 : 0; $('map').hidden = m !== 'walk' || sheets.some(s => !$(s).hidden); $('stick').hidden = m !== 'walk' || !coarse; near_(m); calmAt = performance.now() + 1500; wake(1500); };
  const near_ = m => { cam.near = m === 'air' ? 1.5 : .25; cam.fov = cam.aspect < .8 ? 68 : 55; cam.updateProjectionMatrix(); };
  function flyTo(p, t, ms = 1600, after) { const p0 = cam.position.clone(), t0 = orbit.target.clone(); orbit.enabled = false; if (calm) ms = 1; fly = { s: performance.now(), ms, f(k) { const e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; cam.position.lerpVectors(p0, p, e); cam.position.y += Math.sin(Math.PI * e) * Math.min(60, p0.distanceTo(p) * .12); orbit.target.lerpVectors(t0, t, e); cam.lookAt(orbit.target); }, end() { orbit.enabled = mode === 'air'; after?.(); } }; wake(ms + 300); }
  const mid = V3(20, 0, -20);
  const home = () => cam.aspect < .8 ? [gp.clone().addScaledVector(gout, 74).setY(62), gp.clone().addScaledVector(gout, -62)] : [gp.clone().addScaledVector(gout, 62).add(V3(-34, 46, 0)), gp.clone().addScaledVector(gout, -48).add(V3(22, 0, 0))];
  function whole() { const s = cam.aspect < .8 ? 1.15 : 1; return cam.aspect < 1 ? [V3(-60, 400 * s, 200), V3(25, 0, 10)] : [V3(-265, 235, 60), V3(30, 0, 5)]; }
  function toAir(p, t) { if (mode !== 'air') { cam.getWorldDirection(look); orbit.target.copy(cam.position).addScaledVector(look, 20); setMode('air'); } flyTo(p, t); }
  function above(i) { const p = D.plots[i], c = V3(p.c[0], 0, p.c[1]), o = V3(p.f[2], 0, p.f[3]), k = Math.max(1, Math.sqrt(p.a / 170)); if (innerWidth < 760) c.addScaledVector(o, 6 * k); toAir(c.clone().addScaledVector(o, 27 * k).setY(24 * k), c); }
  function stand(x, z, ang) { setMode('walk'); pos.set(x, 1.7, z); yaw = ang; pitch = -.06; wake(800); }
  const face = (dx, dz) => Math.atan2(-dx, -dz);
  function standOn(i) { // on the road in front of the board, a little to one side if a lamp or tree is in the way
    const p = D.plots[i], [fx, fz, ox, oz] = p.f, bx = fx - ox * .7, bz = fz - oz * .7; let best = [-1];
    for (const s of [0, 1.5, -1.5, 3, -3]) { const x = fx + ox * 3.6 + oz * s, z = fz + oz * 3.6 - ox * s; if (!free(x, z)) continue; let c = 9; for (const t of [...D.trees, ...lamps]) { const dx = bx - x, dz = bz - z, k = Math.max(0, Math.min(1, ((t[0] - x) * dx + (t[1] - z) * dz) / (dx * dx + dz * dz))); c = Math.min(c, Math.hypot(t[0] - x - dx * k, t[1] - z - dz * k)); } const v = Math.min(c, 1.3) - Math.abs(s) * .05; if (v > best[0]) best = [v, x, z]; }
    const [, x, z] = best; stand(x, z, face(bx - ox * 3 - x, bz - oz * 3 - z)); pitch = -.1; }

  const say = (t, ms) => { $('cap').textContent = t; $('cap').hidden = false; clearTimeout(capT); if (ms) capT = setTimeout(() => { if (mode === 'walk') $('cap').hidden = true; }, ms); };
  const HINT = coarse ? 'Move the round stick to walk, drag to look around' : 'Walk with the arrow keys or the arrow buttons, drag to look around';
  function enter() { need = 0; const p = gl(0, 34); stand(p.x, p.z, face(-gout.x, -gout.z)); pitch = .07; open = 0; if (calm) return say(HINT, 7000); entry = { z: 34, v: 0 }; L1.enter(cam.aspect < .8 ? 20 : 30); wake(60000); }
  function take() { if (!entry) return; entry = null; need = 0; wake(); say(HINT, 5000); }
  function stepEntry(dt) {
    const held = entry.z < 12.5 && open < .93 && entry.z > 0, want = held ? 0 : entry.z < -9 ? 2 : 5; entry.v += (want - entry.v) * Math.min(1, dt * 2.4); entry.z -= entry.v * dt;
    pos.copy(gl(0, entry.z)).setY(1.7); pitch += ((entry.z < 3 ? -.02 : .07) - pitch) * Math.min(1, dt * 1.5);
    if (entry.z < -13) take(); }

  // walking
  const gl2 = V3(), blocks = [[pt(1008, 602), 2.9], [pt(949, 591), 4.6], [gl(-9.6, -5.2), 1.9]];
  function free(x, z) { if (!inPolys(x, z, D.walk)) return false; gate.worldToLocal(gl2.set(x, 0, z)); if (Math.abs(gl2.z) < 1.95 && Math.abs(gl2.x) > 4.5 && Math.abs(gl2.x) < 14) return false; if (open < .8 && Math.abs(gl2.x) < 5 && Math.abs(gl2.z) < 1.6) return false; return !blocks.some(([c, r]) => Math.hypot(x - c.x, z - c.z) < r); }
  const lit = () => document.querySelectorAll('#pad button').forEach(b => b.classList.toggle('on', !!keys[b.dataset.k]));
  function press(k) { // an arrow key starts the walk from any view
    if (mode !== 'walk') { if (k === 's') return; if (mode === 'tour' && cam.position.y < 7 && free(cam.position.x, cam.position.z)) { cam.getWorldDirection(look); stand(cam.position.x, cam.position.z, face(look.x, look.z)); } else { enter(); return; } }
    take(); keys[k] = 1; goal = null; lit(); wake(); }
  const keys = {}, KEY = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', ArrowRight: 'r', KeyA: 'a', KeyD: 'd', ShiftLeft: 's', ShiftRight: 's' };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') { if (e.key === 'Escape') sheet(null); return; } if (e.key === 'Escape') return sheet(null); const k = KEY[e.code]; if (!k) return; e.preventDefault(); press(k); });
  addEventListener('keyup', e => { const k = KEY[e.code]; if (k) { keys[k] = 0; lit(); } }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; lit(); });
  document.querySelectorAll('#pad button').forEach(b => { const k = b.dataset.k, up = () => { keys[k] = 0; lit(); }; b.onpointerdown = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { } press(k); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = up; b.oncontextmenu = e => e.preventDefault(); });
  const st = $('stick'), sv = { x: 0, y: 0, id: null }; const sm = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } sv.x = x; sv.y = y; st.firstElementChild.style.transform = `translate(${x * 36}px,${y * 36}px)`; wake(); };
  st.onpointerdown = e => { sv.id = e.pointerId; st.setPointerCapture(e.pointerId); take(); goal = null; sm(e); }; st.onpointermove = e => { if (e.pointerId === sv.id) sm(e); }; st.onpointerup = st.onpointercancel = () => { sv.x = sv.y = 0; sv.id = null; st.firstElementChild.style.transform = ''; };

  // tap and drag
  const ray = new T.Raycaster(), pl0 = new T.Plane(UP, -.15), hit = V3(); let dn = null;
  const vw = $('view'); vw.addEventListener('pointerdown', e => { dn = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), id: e.pointerId, m: 0 }; if (mode === 'walk') try { vw.setPointerCapture(e.pointerId); } catch { } vw.focus({ preventScroll: true }); });
  vw.addEventListener('pointermove', e => { if (!dn || e.pointerId !== dn.id) return; dn.m = Math.max(dn.m, Math.hypot(e.clientX - dn.x, e.clientY - dn.y)); if (mode === 'walk' && dn.m > 4) { take(); const k = 2.2 / Math.min(innerWidth, 900); yaw += (e.clientX - dn.lx) * k; pitch = Math.max(-1.2, Math.min(1.1, pitch + (e.clientY - dn.ly) * k)); wake(); } dn.lx = e.clientX; dn.ly = e.clientY; });
  vw.addEventListener('pointercancel', () => dn = null);
  vw.addEventListener('pointerup', e => { const d = dn; dn = null; if (!d || d.m > 7 || performance.now() - d.t > 500 || mode === 'tour' || fly) return;
    ray.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); if (!ray.ray.intersectPlane(pl0, hit)) return;
    const i = D.plots.findIndex(p => inPoly(hit.x, hit.z, p.p)); if (i >= 0 && hit.distanceTo(cam.position) < 700) return show(i, false); if (mode === 'walk' && free(hit.x, hit.z) && hit.distanceTo(cam.position) < 140) { take(); goal = hit.clone(); wake(); } else if ($('find').hidden) sheet(null); });
  vw.addEventListener('wheel', e => { if (mode === 'walk') { e.preventDefault(); cam.fov = Math.max(28, Math.min(70, cam.fov + e.deltaY * .02)); cam.updateProjectionMatrix(); wake(); } }, { passive: false });

  // ---------------------------------------------------------------- guided tour
  const C = (n, t) => { const [a, b] = D.cl[n]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const way = [[...gl(18, 74).toArray().filter((_, i) => i !== 1), 16], [...gl(5, 50).toArray().filter((_, i) => i !== 1), 9], [...gl(0, 26).toArray().filter((_, i) => i !== 1), 3.6, 'Entrance gate'], [...gl(0, 8).toArray().filter((_, i) => i !== 1), 2.6], [...gl(0, -10).toArray().filter((_, i) => i !== 1), 2.8], [...C('AP', .8), 3.2, 'Welcome to Shree Shyam Sarover'], [...C('E40', .06), 3.6], [...C('E40', .2), 4, '40 ft wide road'], [...C('E40', .5), 4.5, 'Open, marked plots with number boards'], [...C('E40', .78), 4], [...C('E40', .92), 4.5, 'Children at play in the park, by the pond and temple'], [...pt(1052, 560).toArray().filter((_, i) => i !== 1), 15], [...pt(1000, 520).toArray().filter((_, i) => i !== 1), 30, 'North block, plots 01 to 51'], [...pt(800, 480).toArray().filter((_, i) => i !== 1), 27], [...pt(675, 440).toArray().filter((_, i) => i !== 1), 15], [...C('SP', .06), 6, 'Main 40 ft road through the centre'], [...C('SP', .2), 3.6], [...C('SP', .4), 3.6, 'Street lights and trees on both sides'], [...C('SP', .58), 4.2], [...C('C1', .12), 5], [...C('C1', .5), 4, '30 ft road, plots 148 to 154'], [...C('E30', .04), 5], [...C('E30', .3), 4], [...C('E30', .62), 5, 'South block, plots 88 to 147'], [...C('E30', .97), 13], [...pt(420, 1610).toArray().filter((_, i) => i !== 1), 45], [...pt(250, 1400).toArray().filter((_, i) => i !== 1), 85, '178 plots inside one boundary wall'], [...pt(260, 1000).toArray().filter((_, i) => i !== 1), 130], [-240, -20, 190]];
  const curve = new T.CatmullRomCurve3(way.map(w => V3(w[0], w[2], w[1])), false, 'centripetal'); curve.arcLengthDivisions = 1500; const total = curve.getLength(), wl = curve.getLengths(1500);
  const caps = way.map((w, i) => [wl[Math.round(i / (way.length - 1) * 1500)], w[3]]).filter(c => c[1]);
  function startTour() { sheet(null); setMode('tour'); tour = { d: 0, dir: null }; L1.enter(62); wake(1e9); }
  function endTour() { need = 0; const [p, t] = whole(); cam.getWorldDirection(look); orbit.target.copy(cam.position).addScaledVector(look, 150); setMode('air'); flyTo(p, t, 2600); }
  const ctr = V3(25, 0, 10);
  function stepTour(dt) { const g = gp.distanceTo(cam.position), h = cam.position.y, v = h > 60 ? 34 : h > 12 ? 19 : g < 24 ? 6.5 : 11, wait = tour.d < 90 && g < 13 && open < .9 && gate.worldToLocal(gl2.copy(cam.position)).z > 0; tour.v = (tour.v ?? 11) + ((wait ? 0 : v) - (tour.v ?? 11)) * Math.min(1, dt * 2.6); tour.d += tour.v * dt; if (tour.d >= total) return endTour(); const u = tour.d / total; curve.getPointAt(u, cam.position); const a = curve.getPointAt(Math.min(1, (tour.d + 11 + h * .6) / total)); const n = a.sub(cam.position); n.y = Math.min(n.y, 0) - h * .28 + (g < 45 && tour.d < 90 ? 1.6 : 0); n.normalize(); const k = T.MathUtils.smoothstep(h, 35, 80); if (k > 0) n.lerp(ctr.clone().sub(cam.position).normalize(), k).normalize(); tour.dir ? tour.dir.lerp(n, 1 - Math.exp(-2.6 * dt)).normalize() : tour.dir = n.clone(); cam.lookAt(look.copy(cam.position).add(tour.dir)); let c = null; for (const [d, s] of caps) if (tour.d > d - 14 && tour.d < d + 34) c = s; $('cap').hidden = !c; if (c && $('cap').textContent !== c) $('cap').textContent = c; }

  // ---------------------------------------------------------------- small plan
  const mp = $('map'), mx = mp.getContext('2d'), base = document.createElement('canvas'); base.width = mp.width; base.height = mp.height; { const b = base.getContext('2d'), z = [...D.wall]; const x0 = Math.min(...z.map(q => q[0])), x1 = Math.max(...z.map(q => q[0])), y0 = Math.min(...z.map(q => q[1])), y1 = Math.max(...z.map(q => q[1])), k = Math.min(276 / (x1 - x0), 496 / (y1 - y0)); mp.k = k; mp.ox = 150 - (x0 + x1) / 2 * k; mp.oy = 260 - (y0 + y1) / 2 * k; const path = p => { b.beginPath(); p.forEach((q, i) => b[i ? 'lineTo' : 'moveTo'](q[0] * k + mp.ox, q[1] * k + mp.oy)); b.closePath(); }; path(D.wall); b.fillStyle = '#8a8c8c'; b.fill(); for (const p of D.plots) { path(p.p); b.fillStyle = '#cfe0a8'; b.fill(); b.strokeStyle = '#fff'; b.lineWidth = 1; b.stroke(); } path(D.park[0].o); b.fillStyle = '#2f9d5c'; b.fill(); path(D.wall); b.strokeStyle = '#a8492f'; b.lineWidth = 3; b.stroke(); }
  function drawMap() { mx.clearRect(0, 0, 300, 520); mx.drawImage(base, 0, 0); if (cur >= 0) { mx.beginPath(); D.plots[cur].p.forEach((q, i) => mx[i ? 'lineTo' : 'moveTo'](q[0] * mp.k + mp.ox, q[1] * mp.k + mp.oy)); mx.fillStyle = '#e9a91c'; mx.fill(); } mx.save(); mx.translate(pos.x * mp.k + mp.ox, Math.max(12, pos.z * mp.k + mp.oy)); mx.rotate(-yaw); mx.beginPath(); mx.moveTo(0, -20); mx.lineTo(12, 13); mx.lineTo(0, 6); mx.lineTo(-12, 13); mx.closePath(); mx.fillStyle = '#0b3b46'; mx.strokeStyle = '#fff'; mx.lineWidth = 3; mx.stroke(); mx.fill(); mx.restore(); }
  mp.onclick = e => { const r = mp.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width * 300 - mp.ox) / mp.k, z = ((e.clientY - r.top) / r.height * 520 - mp.oy) / mp.k; let best = null; for (const [a, b] of Object.values(D.cl)) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), X = a[0] + dx * t, Z = a[1] + dz * t, d = Math.hypot(x - X, z - Z); if (free(X, Z) && (!best || d < best.d)) best = { d, X, Z, dx, dz }; } if (best) { const s = Math.cos(yaw) * -best.dz - Math.sin(yaw) * best.dx < 0 ? -1 : 1; pos.set(best.X, 1.7, best.Z); yaw = face(best.dx * s, best.dz * s); goal = null; wake(); } };

  // ---------------------------------------------------------------- buttons, finder
  $('b-tour').onclick = () => mode === 'tour' ? endTour() : startTour();
  $('b-walk').onclick = () => { sheet(null); enter(); };
  $('b-top').onclick = () => { need = 0; sheet(null); toAir(...whole()); };
  $('b-find').onclick = () => { if (mode === 'tour') endTour(); const h = $('find').hidden; sheet(h ? 'find' : null); if (h && !coarse) $('q').focus(); };
  $('b-info').onclick = () => { if (mode === 'tour') endTour(); sheet($('info').hidden ? 'info' : null); };
  $('b-eve').onclick = () => light(!eve);
  $('c-go').onclick = () => { standOn(cur); if (innerWidth < 760) { $('card').hidden = true; $('stick').hidden = !coarse; $('map').hidden = false; } }; $('c-top').onclick = () => above(cur);
  const stepP = k => { const i = (cur + k + D.plots.length) % D.plots.length; show(i, mode !== 'walk'); if (mode === 'walk') standOn(i); }; $('c-prev').onclick = () => stepP(-1); $('c-next').onclick = () => stepP(1);
  const SZ = [['All', 0, 1e9], ['Up to 100', 0, 100], ['101 to 150', 100.001, 150], ['151 to 200', 150.001, 200], ['Above 200', 200.001, 1e9]]; let sz = 0;
  $('sizes').replaceChildren(...SZ.map((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s[0]; b.setAttribute('aria-pressed', !i); b.onclick = () => { sz = i; [...$('sizes').children].forEach((c, k) => c.setAttribute('aria-pressed', k === i)); list(); }; return b; }));
  const norm = s => s.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^0+/, '');
  function list() { const q = norm($('q').value), r = D.plots.map((p, i) => [p, i]).filter(([p]) => p.a >= SZ[sz][1] && p.a <= SZ[sz][2] && norm(p.n).startsWith(q)); $('q-n').textContent = r.length ? `${r.length} plot${r.length > 1 ? 's' : ''}, size in sq yd` : 'No plot matches. Try another number or size.'; $('list').replaceChildren(...r.map(([p, i]) => { const b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; b.textContent = p.n; s.textContent = p.a.toFixed(2); b.append(s); b.onclick = () => show(i, true); return b; })); }
  $('q').oninput = list; $('q').onkeydown = e => { if (e.key === 'Enter') { const i = D.plots.findIndex(p => norm(p.n) === norm($('q').value)); if (i >= 0) { e.target.blur(); show(i, true); } } }; list();
  const hash = () => { const m = /^#plot-(\w+)$/.exec(location.hash), i = m ? D.plots.findIndex(p => norm(p.n) === norm(m[1])) : -1; if (i >= 0 && i !== cur) show(i, true); return i >= 0; }; addEventListener('hashchange', hash);

  // ---------------------------------------------------------------- frame loop: draws only while something moves
  const size = () => { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; near_(mode); wake(); }; addEventListener('resize', size);
  let last = performance.now(), slow = 0, fr = 0, drawn = 0, lag = 30, gap = 30; calmAt = last + 2500;
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000), raw = now - last; last = now;
    if (fly) { const k = Math.min(1, (now - fly.s) / fly.ms); const f = fly; f.f(k); if (k === 1) { fly = null; f.end(); } wake(200); } else if (mode === 'air') orbit.update();
    if (mode === 'air' && !fly) { const t = orbit.target; t.x = Math.max(-260, Math.min(260, t.x)); t.z = Math.max(-300, Math.min(270, t.z)); t.y = Math.max(0, Math.min(8, t.y)); }
    if (entry) stepEntry(dt);
    if (mode === 'walk') {
      let f = (keys.f ? 1 : 0) - (keys.b ? 1 : 0) - sv.y, s = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + sv.x * .55, sp = (keys.s ? 9 : 4.6); const tu = (keys.l ? 1 : 0) - (keys.r ? 1 : 0) - sv.x * .55; if (coarse) sp = 6.5; yaw += tu * 1.5 * dt;
      let dx = -Math.sin(yaw) * f + Math.cos(yaw) * s, dz = -Math.cos(yaw) * f - Math.sin(yaw) * s;
      if (goal) { const gx = goal.x - pos.x, gz = goal.z - pos.z, d = Math.hypot(gx, gz); if (d < .4) goal = null; else { dx = gx / d; dz = gz / d; sp = Math.min(16, 5 + d * .4); } }
      const l = Math.hypot(dx, dz); if (l > .02) { const k = sp * dt * (l > 1 ? 1 / l : 1), nx = pos.x + dx * k, nz = pos.z + dz * k; const stuck = L1.hits(pos.x, pos.z), ok = (x, z) => free(x, z) && (stuck || !L1.hits(x, z)); if (ok(nx, nz)) { pos.x = nx; pos.z = nz; } else if (ok(nx, pos.z)) { pos.x = nx; goal = null; } else if (ok(pos.x, nz)) { pos.z = nz; goal = null; } else goal = null; wake(); } else if (tu) wake();
      cam.position.copy(pos); cam.rotation.set(pitch, yaw, 0, 'YXZ');
    }
    if (tour) stepTour(dt);
    const alive = !document.hidden && L1.tick(dt, cam, mode === 'walk' ? pos : null, open);
    const want = (mode !== 'air' && gp.distanceTo(cam.position) < 19) || L1.nearGate() ? 1 : 0; if (Math.abs(want - open) > .001) { open += Math.sign(want - open) * Math.min(dt * .36, Math.abs(want - open)); const e = open * open * (3 - 2 * open) * 1.5; lA.rotation.y = -e; lB.rotation.y = e; if (want !== open) wake(200); if (now % 3 < 1) shadowAt = null; }
    const idle = now > need; if (idle) { slow = fr = 0; if (!alive || now - drawn < gap) return; } // nothing but the people and cars is moving: draw at a gentler rate
    if (now - drawn < 400) lag += ((now - drawn) - lag) * .1; gap = lag > 70 ? 110 : lite ? 40 : 30; drawn = now;
    const h = cam.position.y; if (mode === 'air' && h > 40) shadows(mid, 262); else { cam.getWorldDirection(look); look.y = 0; const b = h > 12 ? 110 : lite ? 42 : 60; shadows(V3(cam.position.x, 0, cam.position.z).addScaledVector(look.normalize(), b * .6), b); }
    const low = h < 14; for (const [m, b, d] of far) m.visible = !low || b.center.distanceTo(cam.position) - b.radius < d;
    halos.material.size = Math.max(3.4, h * .032); R.render(scene, cam); if (!$('map').hidden) drawMap();
    fr++; if (now < calmAt || raw > 200) slow = fr = 0; else slow += raw; if (fr >= 45) { if (slow / fr > 38 && dpr > .8) { dpr = Math.max(.8, dpr * .82); R.setPixelRatio(dpr); size(); } slow = fr = 0; }
  }
  await light(false); L1.tick(.01, cam, null, 0, true); size(); { const [p, t] = home(); cam.position.copy(p); orbit.target.copy(t); } setMode('air'); orbit.update();
  shadows(mid, 262); R.render(scene, cam); requestAnimationFrame(frame); if (!hash()) enter(); $('load').classList.add('off'); setTimeout(() => $('load').remove(), 700); wake(1500);
  self.viewer = { life: L1, R, cam, scene, D, free, pos, get mode() { return mode; }, get open() { return open; }, get entry() { return entry && entry.z; }, get dpr() { return dpr; }, standOn, show, light, tourTo(d) { startTour(); tour.d = d; }, stop() { need = 0; setMode('air'); }, view(p, t) { need = 0; if (mode !== 'air') setMode('air'); fly = null; cam.position.set(...p); orbit.target.set(...t); orbit.enabled = true; orbit.update(); wake(500); }, walkAt(x, z, a) { stand(x, z, a); } };
}
