// Everything outside the flats: grounds, park, lake, road, neighbours, skyline, sky.
import * as THREE from 'three';
import {buildFacade} from './facade.js?v=5';
import {buildGrounds, keepOut} from './grounds.js?v=5';
import {outdoor, WHITE} from './light.js?v=5';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, R = (a, b) => a + rnd() * (b - a);
const SUN = new THREE.Vector3(-.447 * .79, .613, .894 * .79).normalize();

export async function buildSite({scene, renderer, tex, BASE, STOREY, FLOORS, touch, shared, pmrem}) {
  const T = {}; await Promise.all(['sky', 'grass', 'asphalt', 'paver', 'fac_own', 'fac_a', 'fac_b', 'fac_c', 'stone', 'deck'].map(async n => T[n] = await tex(n + '.jpg')));
  T.crown = await tex('crown.webp'); const skyE = touch ? await tex('sky_env.jpg') : null; if (skyE) skyE.mapping = THREE.EquirectangularReflectionMapping;
  /* sky and light */
  const sky = T.sky; sky.mapping = THREE.EquirectangularReflectionMapping; sky.wrapT = THREE.ClampToEdgeWrapping; sky.anisotropy = 1;
  const NS = touch ? .5 : 1, nightSky = (() => { const c = document.createElement('canvas'); c.width = 2048 * NS; c.height = 1024 * NS; const x = c.getContext('2d'); x.scale(NS, NS); const g = x.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, '#050a18'); g.addColorStop(.36, '#0b1730'); g.addColorStop(.47, '#2a3350'); g.addColorStop(.505, '#5b4b52'); g.addColorStop(.52, '#1a1d26'); g.addColorStop(1, '#0b0d12'); x.fillStyle = g; x.fillRect(0, 0, 2048, 1024);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(255,250,235,${R(.15, .8)})`; const s = R(.5, 1.5); x.fillRect(R(0, 2048), R(0, 440), s, s); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; return t; })();
  const envDay = pmrem.fromEquirectangular(skyE || sky).texture, envNight = pmrem.fromEquirectangular(nightSky).texture; skyE?.dispose();
  shared.skyEnv = envDay; scene.environment = envDay; scene.environmentIntensity = .95;
  // sky dome drawn untouched by tone mapping. Same rotation as the light bake so the sun sits where the shadows say.
  const domeM = new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: {t: {value: sky}, g: shared.sky},
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
    fragmentShader: 'uniform sampler2D t; uniform float g; varying vec3 d; void main(){ vec3 n = normalize( d ); float u = atan( n.z, n.x ) * .15915494 + .5; vec2 uv = vec2( u, asin( clamp( n.y, -1., 1. ) ) * .31830989 + .5 ); vec3 c = textureGrad( t, uv, vec2( .0004, 0. ), vec2( 0., .0008 ) ).rgb; gl_FragColor = vec4( c * g, 1. ); \n#include <colorspace_fragment>\n }'});
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3400, 48, 24), domeM); dome.renderOrder = touch ? 9 : -10; dome.frustumCulled = false; scene.add(dome);
  // rotate so the photographed sun lines up with SUN
  const sunU = .5996, skyAz = (sunU - .5) * 2 * Math.PI, wantAz = Math.atan2(SUN.z, SUN.x); dome.rotation.y = skyAz - wantAz;
  scene.environmentRotation.y = 0; shared.skyTex.value = sky; shared.skyTurn.value = (skyAz - wantAz) / (2 * Math.PI);
  scene.fog = new THREE.Fog(0xaeb8bf, 260, 1900);
  const sun = new THREE.DirectionalLight(0xfff0d6, 6.6); sun.position.copy(SUN).multiplyScalar(220).add(new THREE.Vector3(11, 0, 20)); sun.target.position.set(11, 0, 20); scene.add(sun, sun.target);
  sun.castShadow = true; const sc = sun.shadow.camera; sc.left = -95; sc.right = 95; sc.top = 95; sc.bottom = -80; sc.near = 20; sc.far = 420; sun.shadow.mapSize.set(touch ? 2048 : 4096, touch ? 2048 : 4096); sun.shadow.bias = -.0006; sun.shadow.normalBias = .25; sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;

  // soft light from the sky and the ground for everything that is not baked
  const dome2 = new THREE.HemisphereLight(0xcfe0f5, 0x8f8a74, 2.1); scene.add(dome2);
  const all = new THREE.Group(); scene.add(all);
  const std = o => outdoor(o);
  const rep = (t, w, h, m) => { const c = t.clone(); c.repeat.set(w / m, h / m); c.needsUpdate = true; return c; };
  const plane = (x0, x1, z0, z1, y, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) / 40), Math.ceil((z1 - z0) / 40)).rotateX(-Math.PI / 2), mat); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; if (touch) m.renderOrder = 7; all.add(m); return m; };
  const box = (x0, x1, y0, y1, z0, z1, mat, cast = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = cast; m.receiveShadow = true; all.add(m); return m; };

  /* ground */
  const grassM = std({map: rep(T.grass, 5000, 5000, 7), color: 0xa9c08a, roughness: 1, envMapIntensity: .6});
  grassM.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    vec3 far_ = texture2D( map, vMapUv * .113 ).rgb; diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * ( .45 + far_ * 3.2 ), .7 );`); };
  { // many small tiles near the site: one huge quad loses depth precision and shows through the pool and the paths
    const L = [-2500, -1200, -600, -300]; for (let v = -160; v <= 160; v += 16) L.push(v); L.push(300, 600, 1200, 2500); const n = L.length, P = [], U = [], I = [], Nn = [];
    for (const z of L) for (const x of L) { P.push(x, 0, z); Nn.push(0, 1, 0); U.push((x + 2500) / 5000, (2500 - z) / 5000); }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const q = j * n + i; I.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    grassM.polygonOffset = true; grassM.polygonOffsetFactor = 1; grassM.polygonOffsetUnits = 8; const m = new THREE.Mesh(g, grassM); m.receiveShadow = true; if (touch) m.renderOrder = 8; all.add(m); }
  const paver = (w, h) => std({map: rep(T.paver, w, h, 3), color: 0xd8cfc0, roughness: .85}), asph = (w, h) => std({map: rep(T.asphalt, w, h, 5), color: 0x8996a8, roughness: .95});
  plane(-9, 31, -8, 26, .05, paver(40, 34));                         // plaza round the tower
  const roads = [[-1600, 1600, 66, 78], [-74, -64, -900, 66], [86, 96, -900, 66], [-1600, 1600, -92, -80]];
  roads.forEach(([a, b, c, d], i) => plane(a, b, c, d, .09 + i * .004, asph(b - a, d - c)));
  for (const [z0, z1] of [[62.4, 66], [78, 81.6]]) plane(-1600, 1600, z0, z1, .14, paver(3200, z1 - z0));
  const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(3, .16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xd9d9d2, transparent: true, opacity: .8}), 200); { const m = new THREE.Matrix4(); for (let i = 0; i < 200; i++) dash.setMatrixAt(i, m.makeTranslation(-700 + i * 7, .16, 72)); } dash.frustumCulled = false; all.add(dash);
  plane(7.5, 14.5, 44, 66, .12, paver(7, 22));
  plane(-12, 34, -18, -16.6, .11, asph(46, 1.4)); plane(1, 21, -16.6, -8, .11, asph(20, 9)); plane(31, 37, -4.6, -1.8, .09, paver(6, 3)); plane(45.4, 50.6, -1.5, 8, .09, paver(5, 10)); plane(31, 37, 14, 17, .09, paver(6, 3)); plane(31, 38, 44, 47, .09, paver(7, 3)); plane(26, 31, 26, 47, .085, paver(5, 21));
  { const r = new THREE.Mesh(new THREE.RingGeometry(6.2, 13, 64).rotateX(-Math.PI / 2), paver(1, 1)); r.material.map = rep(T.paver, 26, 26, 3); r.position.set(11, .13, 36); r.receiveShadow = true; all.add(r); }
  /* fountain */
  const stoneM = std({map: rep(T.stone, 4, 1, 2), color: 0xe6dccb, roughness: .6});
  const waterM = new THREE.MeshStandardMaterial({color: 0x2f7f8c, roughness: .06, metalness: .1, envMapIntensity: 1.25});
  const wn = (() => { const n = 128, d = new Uint8Array(n * n * 4), h = (x, y) => Math.sin(x * .098 * 3 + Math.sin(y * .098 * 2)) + Math.sin(y * .098 * 4 + x * .098) * .7 + Math.sin((x + y) * .098 * 6) * .35; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = h(x + 1, y) - h(x - 1, y), b = h(x, y + 1) - h(x, y - 1), i = (y * n + x) * 4; d[i] = 128 - a * 60; d[i + 1] = 128 - b * 60; d[i + 2] = 255; d[i + 3] = 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
  const water = (s, k = .25) => { const m = waterM.clone(); m.normalMap = wn.clone(); m.normalMap.repeat.set(s, s); m.normalMap.needsUpdate = true; m.normalScale.set(k, k); waters.push(m.normalMap); return m; }, waters = [];
  const cyl = (x, z, r0, r1, y0, y1, mat, n = 48) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, n), mat); m.position.set(x, (y0 + y1) / 2, z); m.castShadow = m.receiveShadow = true; all.add(m); return m; };
  { const rim = new THREE.Mesh(new THREE.LatheGeometry([[3.6, 0], [3.6, .6], [3.15, .6], [3.15, .2]].map(p => new THREE.Vector2(...p)), 56), stoneM); rim.position.set(11, .1, 36); rim.castShadow = true; stoneM.side = THREE.DoubleSide; all.add(rim);
    const w = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48).rotateX(-Math.PI / 2), water(3)); w.position.set(11, .5, 36); all.add(w); cyl(11, 36, .35, .22, 0, 1.5, stoneM); cyl(11, 36, .3, 1.35, 1.5, 1.75, stoneM); cyl(11, 36, .16, .12, 1.7, 2.4, stoneM); }
  /* pool and deck */
  const deckM = std({map: rep(T.deck, 24, 18, 2.4), color: 0xd9c3a5, roughness: .7});
  plane(37, 59, 8, 32, .12, deckM);
  { const w = plane(41, 55, 12, 28, .17, water(5, .18)); w.material.color.set(0x36b1c6); for (const [a, b, c, d] of [[40.6, 55.4, 11.6, 12], [40.6, 55.4, 28, 28.4], [40.6, 41, 12, 28], [55, 55.4, 12, 28]]) box(a, b, .1, .26, c, d, stoneM); }
  const white = std({color: 0xf3efe6, roughness: .7});
  for (const z of [11.5, 17, 22.5]) { cyl(38.5, z, .03, .03, .1, 2.5, white, 8); cyl(38.5, z, 1.6, .04, 2.2, 2.8, std({color: 0xf1e6cf, side: THREE.DoubleSide}), 8); }
  /* boundary wall, gate, hedges */
  const wallM = std({color: 0xcfc5b4}), darkM = std({color: 0x3a3430, roughness: .6});
  for (const [a, b, c, d] of [[-56, -4.4, 60, 60.3], [26.4, 74, 60, 60.3], [-56, -55.7, -70, 60], [74, 74.3, -70, 60], [-56, 74, -70, -69.7]]) { box(a, b, 0, 1.5, c, d, wallM); box(a, b, 1.5, 1.62, c - .05, d + .05, darkM); }
  /* tower base: double height entrance lobby */
  const stoneT = (w, h) => std({map: rep(T.stone, w, h, 3), color: 0xe9dfce, roughness: .45});
  for (const [a, b] of [[2.9, 3.02], [18.98, 19.1]]) box(a, b, 0, 4.2, 1.5, 11.7, stoneT(10, 4)); box(-.1, 22.1, 0, 4.2, -.1, 1.5, stoneT(22, 4));
  for (const [x, z] of [[.4, 7.2], [20.9, 7.2], [.4, 13.2], [4.9, 13.2], [16.4, 13.2], [20.9, 13.2]]) box(x, x + .75, 0, 4.2, z, z + .75, stoneT(.75, 4.2));
  for (const [a, b, c, d] of [[-.1, 3, -.1, 14.1], [19, 22.1, -.1, 14.1], [3, 19, 11.75, 14.1], [3, 19, -.1, 1.7]]) box(a, b, 3.9, 4.2, c, d, white); box(3, 19, 4.08, 4.2, 1.7, 11.75, white); box(6.2, 15.8, 3.55, 3.85, 14, 21.5, darkM); for (const x of [6.7, 15]) box(x, x + .35, 0, 3.55, 20.6, 20.95, darkM); box(3, 19, .06, .13, 11.6, 20.6, stoneT(16, 9)).castShadow = false;
  /* roof */
  const top = BASE + FLOORS * STOREY - .4;
  box(-.1, 22.1, top, top + .4, -.1, 14.1, white); for (const [a, b, c, d] of [[-.1, 22.1, 13.9, 14.1], [-.1, 22.1, -.1, .1], [-.1, .1, -.1, 14.1], [21.9, 22.1, -.1, 14.1]]) box(a, b, top + .4, top + 1.6, c, d, wallM);
  box(4.9, 17.1, top + .1, top + .4, 14.1, 16.45, white); box(8.5, 16.8, top + .4, top + 4.2, 1.2, 6.4, std({color: 0xd9d0c0})); box(8.2, 17.1, top + 4.2, top + 4.5, .9, 6.7, darkM);
  for (let i = 0; i < 9; i++) box(5.2 + i * 1.42, 5.36 + i * 1.42, top + 3.2, top + 3.45, 7.6, 16.4, darkM); for (const x of [5.2, 16.6]) { box(x, x + .3, top + .4, top + 3.2, 13.4, 13.7, darkM); } box(5, 17, top + 3, top + 3.2, 13.4, 13.7, darkM); box(5, 17, top + 3, top + 3.2, 7.6, 7.9, darkM);
  // invisible block so the tower throws its shadow
  { const m = new THREE.Mesh(new THREE.BoxGeometry(22, FLOORS * STOREY, 15), new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false})); m.position.set(11, BASE + FLOORS * STOREY / 2 - .4, 7.6); m.castShadow = true; m.material.side = THREE.DoubleSide; const keep = m; keep.onBeforeRender = () => {}; m.layers.set(0); all.add(m); shared.caster = m; }

  /* trees: trunk and leaf cards cut from a full scan */
  function treeGeo(cards, spread, hgt) {
    const L = []; for (let i = 0; i < cards; i++) {
      const a = rnd() * 6.283, h = Math.acos(R(-.35, 1)), r = R(.45, 1), s = R(1.3, 2.2) * spread * (touch ? .42 : .37); const c = new THREE.Vector3(Math.sin(h) * Math.cos(a) * spread * r, hgt + Math.cos(h) * spread * .8 * r, Math.sin(h) * Math.sin(a) * spread * r);
      const g = new THREE.PlaneGeometry(s * 1.5, s * 1.5); g.rotateZ(rnd() * 6.283); g.rotateX(-Math.PI / 2 + R(-1.25, 1.25)); g.rotateY(rnd() * 6.283); g.translate(c.x, c.y, c.z);
      const p = g.getAttribute('position'), n = g.getAttribute('normal'), v = new THREE.Vector3(); for (let k = 0; k < 4; k++) { v.fromBufferAttribute(p, k); v.y -= hgt - spread * .5; v.normalize(); n.setXYZ(k, v.x, v.y, v.z); } L.push(g); }
    return mergeGeometries(L);
  }
  const leafM = std({map: T.crown, alphaTest: .42, side: THREE.DoubleSide, color: 0x86a562, roughness: 1, envMapIntensity: .62});
  leafM.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')); };
  const barkM = std({color: 0x5d4a3a}), trunk = new THREE.CylinderGeometry(.09, .2, 3.4, 7).translate(0, 1.7, 0);
  const spots = [[], [], []]; const put = (x, z, s, k = (rnd() * 3) | 0) => { if (x > -56 && x < 74 && z < 60 && z > -70 && Math.abs(z - 57) > 1 && keepOut(x, z)) return; spots[k].push([x, z, s]); };
  for (let x = -52; x <= 72; x += 7.5) { if (Math.abs(x - 11) > 17) put(x + R(-1, 1), 57 + R(-.8, .8), R(.9, 1.25)); put(x + R(-1, 1), -66 + R(-1, 1), R(1, 1.4)); }
  for (let z = -60; z < 54; z += 7.5) { put(-52.5 + R(-1, 1), z, R(1, 1.35)); put(70.5 + R(-1, 1), z, R(1, 1.35)); }
  for (let i = 0; i < 34; i++) { const x = R(-46, 66), z = R(-60, 52); if (x > -13 && x < 62 && z > -12 && z < 60) continue; put(x, z, R(.7, 1.2)); }
  for (const [x, z] of [[-5, 34], [-9, 44], [27, 34], [31, 46], [-16, 22], [-18, 8], [62, 36], [35, 38]]) put(x, z, R(.75, 1));
  for (let x = -330; x < 360; x += 11) { if (Math.abs(x - 11) > 15) put(x, 64.2, R(.75, .95)); if (Math.abs(x + 5 - 11) > 12) put(x + 5, 80, R(.8, 1)); }
  for (const [x, z] of [[-39, 36], [-19, 36], [-39.5, 46], [-18.5, 46], [-29, 31.5], [-24, 50.5], [-34, 50.5]]) spots[1].push([x, z, .72]); // shade inside the park
  const inLake = (x, z) => ((x - 24) / 84) ** 2 + ((z - 176) / 46) ** 2 < 1.12;
  for (let i = 0; i < (touch ? 260 : 620); i++) { const x = R(-330, 350), z = R(86, 300); if (!inLake(x, z)) put(x, z, R(.9, 1.7)); }
  for (let i = 0; i < (touch ? 120 : 300); i++) { const a = R(0, 6.283), r = R(140, 620); const x = 11 + Math.cos(a) * r, z = Math.sin(a) * r; if (z > 50 && z < 310) continue; put(x, z, R(1, 1.9)); }
  spots.forEach((S, k) => { const G = treeGeo(touch ? 20 : 52, [2.9, 2.5, 3.2][k], [5, 5.6, 4.6][k]), a = new THREE.InstancedMesh(G, leafM, S.length), b = new THREE.InstancedMesh(trunk, barkM, S.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    S.forEach(([x, z, s], i) => { m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, rnd() * 6.283), new THREE.Vector3(s, s * R(.9, 1.15), s)); a.setMatrixAt(i, m); b.setMatrixAt(i, m); a.setColorAt(i, c.setHSL(R(.19, .27), R(.2, .45), R(.58, .8))); });
    for (const o of [a, b]) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = o === b; all.add(o); } });
  /* hedge planters on every floor under the bedroom windows */
  { const P = []; for (let i = 0; i < 11; i++) { const g = treeGeo(5, .2, .17); g.translate(i * .37 + .3, 0, 0); P.push(g); } const G = mergeGeometries(P), h = new THREE.InstancedMesh(G, leafM, FLOORS * 2), m = new THREE.Matrix4(); for (let f = 0; f < FLOORS; f++) for (const s of [0, 1]) h.setMatrixAt(f * 2 + s, m.makeTranslation(s ? 17.3 : .6, BASE + f * STOREY + .1, 14.45)); h.frustumCulled = false; all.add(h); }

  /* lake and park paths */
  { const s = new THREE.Shape(), n = 90; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, k = 1 + .09 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 82 * k, Math.sin(a) * 43 * k); }
    const p = new THREE.Mesh(new THREE.ShapeGeometry(s, 1).rotateX(-Math.PI / 2).scale(1.045, 1, 1.07), paver(1, 1)); p.material.map = rep(T.paver, 1, 1, 3); p.position.set(24, .1, 176); all.add(p);
    const w = new THREE.Mesh(new THREE.ShapeGeometry(s, 1).rotateX(-Math.PI / 2), water(.05, .1)); w.position.set(24, .2, 176); all.add(w); w.material.color.set(0x2c5d6b); }

  /* neighbours and skyline */
  const nightTex = (cols, rows, lit, seed_) => { const c = document.createElement('canvas'); c.width = cols * 16; c.height = rows * 16; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (rnd() < lit) { x.fillStyle = ['#ffcf8a', '#ffdca8', '#ffe9c8', '#cfe0ff'][(rnd() * 4) | 0]; x.globalAlpha = R(.45, 1); x.fillRect(i * 16 + 3, j * 16 + 4, 10, 8); x.globalAlpha = 1; } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const facs = [], fac = (map, w, h, nc, nr, tint = 0xffffff, rough = .7, env = .5) => { const m = outdoor({map, color: tint, emissive: 0xffffff, emissiveIntensity: 0}); const e = nightTex(nc, nr, .42); e.repeat.set(1 / 2, 1 / (nr)); m.emissiveMap = e; m.userData = {w, h}; facs.push(m); return m; };
  const F = [fac(T.fac_own, 22.8, 3.5, 12, 24, 0xd8d2c8), fac(T.fac_own, 22.8, 3.5, 12, 24, 0xc9b8a4), fac(T.fac_a, 14, 14, 16, 24, 0xe8e2d8), fac(T.fac_b, 15, 15, 16, 24, 0xe9e9e9), fac(T.fac_c, 26, 26, 16, 24, 0xffffff, .25, 1.1)];
  F[2].userData.nv = F[3].userData.nv = 4; F[4].userData.nv = 6;
  const bins = F.map(() => []), caps = [];
  function tower(x, z, w, d, h, k) {
    const {w: tw, h: th} = F[k].userData, g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), n = g.getAttribute('normal'), u = g.getAttribute('uv'), keep = []; const o = Math.floor(rnd() * 8);
    for (let i = 0; i < n.count; i++) { const side = Math.abs(n.getX(i)) > .5; if (Math.abs(n.getY(i)) > .5) continue; keep.push(i); const span = side ? d : w; u.setXY(i, u.getX(i) * Math.max(k < 2 ? 1 : .5, Math.round(span / tw)) + (k < 2 ? 0 : o * .25), u.getY(i) * Math.round(h / th)); }
    const b = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'uv']) { const s = g.getAttribute(a), sz = s.itemSize, arr = new Float32Array(keep.length * sz); keep.forEach((v, q) => { for (let c = 0; c < sz; c++) arr[q * sz + c] = s.array[v * sz + c]; }); b.setAttribute(a, new THREE.BufferAttribute(arr, sz)); }
    b.translate(x, h / 2, z); bins[k].push(b);
    const t = new THREE.BoxGeometry(w + .6, 1.2, d + .6); t.translate(x, h + .5, z); caps.push(t); const l = new THREE.BoxGeometry(w * .35, 4, d * .4); l.translate(x + w * .1, h + 2.6, z); caps.push(l);
  }
  const near = [[-104, 10, 0, 14], [-104, -42, 1, 17], [-150, -10, 0, 12], [128, 6, 1, 15], [126, -46, 0, 18], [172, -14, 1, 13], [-30, -120, 0, 16], [30, -128, 1, 14], [92, -122, 0, 12], [-92, -124, 1, 18], [-150, 44, 1, 10], [170, 44, 0, 11]];
  for (const [x, z, k, f] of near) tower(x, z, 22.8, 16, f * 3.5, k);
  for (let i = 0; i < 150; i++) { const x = R(-900, 920), z = R(330, 1050), h = R(24, 70) * (rnd() < .22 ? R(1.5, 2.3) : 1) * (z > 520 ? 1.35 : 1); tower(x, z, R(16, 34), R(15, 28), h, (rnd() * 5) | 0); }
  for (let i = 0; i < 170; i++) { const a = R(2.9, 6.6), r = R(230, 1100), x = Math.cos(a) * r, z = Math.sin(a) * r - 20; if (z > 55 || Math.hypot(x - 11, z) < 215) continue; tower(x, z, R(16, 32), R(15, 28), R(18, 62) * (rnd() < .15 ? 1.8 : 1), (rnd() * 5) | 0); }
  bins.forEach((b, k) => { if (!b.length) return; const m = new THREE.Mesh(mergeGeometries(b), F[k]); m.frustumCulled = false; all.add(m); });
  { const m = new THREE.Mesh(mergeGeometries(caps), std({color: 0xb9b0a2})); m.frustumCulled = false; all.add(m); }

  /* street lamps */
  { const n = 60, pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.06, .1, 7, 8).translate(0, 3.5, 0), darkM, n), head = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, .1, 1.3).translate(0, 7, .6), outdoor({color: 0xdddddd, emissive: 0xffd9a0, emissiveIntensity: 0}), n), m = new THREE.Matrix4(); for (let i = 0; i < n; i++) { m.makeTranslation(-360 + i * 12.5, 0, 65); pole.setMatrixAt(i, m); head.setMatrixAt(i, m); } pole.frustumCulled = head.frustumCulled = false; all.add(pole, head); shared.street = head.material; }
  const facade = buildFacade({scene: all, BASE, STOREY, FLOORS, TOP: top});
  const G = await buildGrounds({scene, all, T, rep, std, tex, shared, TOP: top});
  // everything that never moves and never lights up is joined into a few large pieces
  const joined = new Map(), W4 = new THREE.Color();
  for (const o of [...all.children]) {
    const m = o.material; if (!o.isMesh || o.isInstancedMesh || !m.isMeshLambertMaterial || m.transparent || m.alphaTest || m.emissive.getHex() || m.polygonOffset || m.normalMap || o.children.length || Object.hasOwn(m, 'onBeforeCompile') || !o.visible) continue;
    m.map ??= WHITE; const r = m.map.repeat, f = m.map.offset, plain = m.map === WHITE, k = [plain ? 'plain' : m.map.source.uuid + '|' + [r.x, r.y, f.x, f.y, m.map.rotation].map(v => v.toFixed(3)), m.side, o.castShadow, o.receiveShadow, o.renderOrder].join();
    (joined.get(k) || joined.set(k, []).get(k)).push(o);
  }
  for (const l of joined.values()) {
    if (l.length < 2) continue;
    const gs = l.map(o => { o.updateMatrix(); const g0 = o.geometry, g = new THREE.BufferGeometry(), n = g0.attributes.position.count; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, g0.attributes[k] ? new THREE.BufferAttribute(Float32Array.from({length: n * g0.attributes[k].itemSize}, (_, i) => g0.attributes[k].getComponent(i / g0.attributes[k].itemSize | 0, i % g0.attributes[k].itemSize)), g0.attributes[k].itemSize) : new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      const c = new Float32Array(n * 3); W4.copy(o.material.color); for (let i = 0; i < n; i++) W4.toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(g0.index ? [...g0.index.array] : [...Array(n).keys()]); return g.applyMatrix4(o.matrix); });
    const o = l[0], m = o.material.clone(); m.color.set(0xffffff); m.vertexColors = true; const q = new THREE.Mesh(mergeGeometries(gs), m); q.castShadow = o.castShadow; q.receiveShadow = o.receiveShadow; q.renderOrder = o.renderOrder; all.add(q); for (const o of l) all.remove(o);
  }
  let isNight = false, t = 0;
  return {
    sun, all, kids: G.kids, gate: G.gate, leafM, waters,
    night(on) {
      isNight = on; G.night(on); facade.night(on); domeM.uniforms.t.value = on ? nightSky : sky; dome.rotation.y = on ? 0 : skyAz - wantAz; shared.skyEnv = on ? envNight : envDay; scene.environment = shared.skyEnv; scene.environmentIntensity = on ? 1.5 : .95; dome2.intensity = on ? .85 : 2.1; dome2.color.set(on ? 0x8ea2d8 : 0xcfe0f5); dome2.groundColor.set(on ? 0x4a4038 : 0x8f8a74); shared.skyTex.value = on ? nightSky : sky; shared.skyTurn.value = on ? 0 : (skyAz - wantAz) / (2 * Math.PI); shared.skyGain.value = on ? 1.6 : 1;
      scene.traverse(o => { const m = o.material; if (m && (m.envMap === envDay || m.envMap === envNight)) m.envMap = shared.skyEnv; });
      sun.intensity = on ? .5 : 6.6; sun.color.set(on ? 0x9db4ff : 0xfff0d6); scene.fog.color.set(on ? 0x2a2c38 : 0xaeb8bf);
      for (const f of facs) f.emissiveIntensity = on ? .55 : 0; shared.street.emissiveIntensity = on ? 5 : 0; leafM.envMapIntensity = on ? .6 : .62;
    },
    tick(dt, cam) {
      t += dt; G.tick(dt); dome.position.copy(cam.position); for (const n of waters) n.offset.set(t * .012, t * .017);
    }
  };
}
