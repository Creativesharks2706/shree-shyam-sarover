// Both towers from outside: every flat is one small building block, repeated, with a picture of its real rooms behind the glass.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {outdoor, shared} from './light.js?v=11';
import {FLOORS, BASE, STOREY, TYPES, TYPE, POOL_FLOORS, TOWER, ZC, CW, floorY, allFlats} from './flats.js?v=11';
export {FLOORS, BASE, STOREY, TYPES, TYPE, POOL_FLOORS, TOWER, ZC, CW, floorY, allFlats};

export function buildTowers({scene, all, T, rep, U, flats, touch, pics}) {
  const box = (x0, x1, y0, y1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const n = g.attributes.normal, p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < n.count; i++) { const ax = Math.abs(n.getX(i)) > .5, ay = Math.abs(n.getY(i)) > .5; u.setXY(i, (ax ? p.getZ(i) : p.getX(i)) / 3, (ay ? p.getZ(i) : p.getY(i)) / 3); } return g; };
  const quad = (x0, x1, y0, y1, z, u0 = 0, u1 = 1, v0 = 0, v1 = 1) => { const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u0 + (u1 - u0) * u.getX(i), v0 + (v1 - v0) * u.getY(i)); return g; };
  const one = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
  const M = {wall: outdoor({color: 0xffffff}), dark: outdoor({color: 0x3b332c}), stone: outdoor({map: one(T.stone, 1, 1), color: 0xe9dcc6}), deck: outdoor({map: one(T.deck, 1.2, 1.2), color: 0xd9c3a5}), green: outdoor({map: one(T.grass, 1.5, 1.5), color: 0x8fb060}), tile: outdoor({color: 0x4fb6c8}), water: outdoor({color: 0x45bdd2, transparent: true, opacity: .8, emissive: 0x1c8ea8, emissiveIntensity: .12}),
    glass: new THREE.MeshLambertMaterial({color: 0xcfe6ea, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide}), gold: outdoor({color: 0xc79a4a}), pic: roomsBehindGlass(pics.day)};
  const D = 10, parts = {}, stand = [];
  for (const t of TYPES) {
    const P = U[t], W = P.w, R = P.rooms, b = {}, add = (k, g) => (b[k] ??= []).push(g), row = TYPES.indexOf(t), ho = Object.entries(R).filter(([k, r]) => Math.abs(r[3] - D) < .01 && k !== 'balcony').map(([k, r]) => ({k, a: r[0] + .38, b: r[1] - .38, s: k === 'living' ? 0 : .3})).sort((p, q) => p.a - q.a);
    add('wall', box(0, W, -.4, 0, D - .08, D + .1)); add('wall', box(0, W, 2.7, 3.1, D - .08, D + .1)); let x = 0;
    for (const o of ho) { add('wall', box(x, o.a, 0, 2.7, D - .08, D + .1)); if (o.s) add('wall', box(o.a, o.b, 0, o.s, D - .08, D + .1)); x = o.b;
      { const g = quad(o.a, o.b, o.s, 2.7, D - .02); g.setAttribute('aR', new THREE.Float32BufferAttribute(Array.from({length: 4}, () => [o.a - .3, o.b + .3, row]).flat(), 3)); add('pic', g); }
      const n = Math.max(2, Math.round((o.b - o.a) / 1.15)); for (let i = 0; i <= n; i++) { const c = o.a + (o.b - o.a) * i / n; add('dark', box(c - .03, c + .03, o.s, 2.7, D - .01, D + .05)); } add('dark', box(o.a, o.b, 2.64, 2.7, D - .01, D + .05)); add('dark', box(o.a, o.b, o.s, o.s + .06, D - .01, D + .05)); }
    add('wall', box(x, W, 0, 2.7, D - .08, D + .1));
    const [c0, c1, , z1] = R.balcony, pool = t === 'p', g = pool ? D + 2.3 : z1;
    add('deck', box(c0 - .05, c1 + .05, -.24, 0, D + .1, g)); for (const q of [c0 - .04, c1 - .12]) add('stone', box(q, q + .16, pool ? 0 : .12, 3.1, D + .1, D + .9));
    if (!pool) { add('dark', box(c0 - .1, c1 + .1, -.4, .12, g - .05, g + .08)); add('dark', box(c0, c1, 1.1, 1.15, g - .03, g + .03)); add('glass', quad(c0, c1, .12, 1.1, g)); for (const q of [c0 - .06, c1 - .06]) { add('dark', box(q, q + .12, -.4, .12, D + .1, g + .08)); add('dark', box(q + .03, q + .08, 1.1, 1.15, D + .1, g)); } add('green', box(c0 + .15, c0 + .6, .0, .75, g - .55, g - .15)); add('green', box(c1 - .6, c1 - .15, .0, .6, g - .5, g - .15)); }
    else { const p0 = .75, p1 = W - .75, q0 = D + 2.5, q1 = D + 5.9; add('stone', box(p0 - .22, p0, -1.3, 0, q0 - .2, q1)); add('stone', box(p1, p1 + .22, -1.3, 0, q0 - .2, q1)); add('stone', box(p0 - .22, p1 + .22, -1.3, 0, q0 - .2, q0)); add('dark', box(p0 - .22, p1 + .22, -1.3, -.1, q1, q1 + .1)); add('dark', box(p0 - .22, p1 + .22, -1.42, -1.3, q0 - .2, q1 + .1)); const f = new THREE.PlaneGeometry(p1 - p0, q1 - q0).rotateX(-Math.PI / 2); add('tile', f.clone().translate(W / 2, -.5, (q0 + q1) / 2)); add('water', f.translate(W / 2, -.06, (q0 + q1) / 2)); add('glass', quad(p0 - .2, p1 + .2, -.1, 1.05, q1 + .03)); add('dark', box(p0 - .2, p1 + .2, 1.05, 1.1, q1, q1 + .05)); for (const q of [[2, 'wall'], [3.5, 'wall']]) add(q[1], box(q[0] - .3, q[0] + .3, .25, .4, D + .5, D + 2)); add('green', box(.3, .8, 0, 1, D + 1.6, D + 2.1)); add('green', box(W - .8, W - .3, 0, 1.1, D + 1.6, D + 2.1));
      const ringG = (x_, z_, k) => add(k, new THREE.TorusGeometry(.38, .12, 8, 20).rotateX(Math.PI / 2).translate(x_, 0, z_)); ringG(W * .35, D + 4.4, 'gold'); ringG(W * .7, D + 3.5, 'wall'); }
    for (const [k, r] of Object.entries(R)) if (/^(bed|master)/.test(k) && !(r[0] >= c0 - .2 && r[1] <= c1 + .2)) { add('dark', box(r[0] + .4, r[1] - .4, -.4, -.1, D + .1, D + .7)); add('green', box(r[0] + .55, r[1] - .55, -.1, .22, D + .22, D + .58)); }
    parts[t] = b;
  }
  const list = {}, E = new THREE.Matrix4(), S0 = new THREE.Matrix4().makeScale(0, 0, 0), col = new THREE.Color(), meshes = []; flats.forEach(f => (list[f.t] ??= []).push(f));
  const mtx = f => f.back ? E.makeRotationY(Math.PI).setPosition(f.x, floorY(f.floor), f.z) : E.makeTranslation(f.x, floorY(f.floor), f.z);
  for (const t of TYPES) { const L = list[t]; L.forEach((f, i) => f.i = i); for (const k in parts[t]) { const m = new THREE.InstancedMesh(mergeGeometries(parts[t][k]), M[k], L.length); m.frustumCulled = false; m.castShadow = k === 'dark' || k === 'deck'; m.receiveShadow = k !== 'pic'; if (k === 'glass' || k === 'water') m.renderOrder = 1; m.userData = {t, k}; L.forEach((f, i) => { m.setMatrixAt(i, mtx(f)); if (k === 'wall') m.setColorAt(i, col.set(f.tower === 'A' ? 0xefe6d6 : 0xe4e2dc)); if (k === 'pic') m.setColorAt(i, col.set(0xffffff)); }); scene.add(m); meshes.push(m); } }

  /* ---- what is not a flat: end walls, lift core, roof and the open ground floor ---- */
  const bin = {}, put = (k, g) => (bin[k] ??= []).push(g), top = BASE + FLOORS * STOREY - .4, warm = new THREE.MeshBasicMaterial({color: 0x2e3b40});
  for (const k of ['A', 'B']) { const q = TOWER[k], a = q.x, b = a + q.w, [c0, c1] = q.coreX.map(v => v + a);
    for (const [e, s] of [[a, -1], [b, 1]]) { const o = s < 0 ? [e - .12, e - .02] : [e + .02, e + .12], u = (z0, z1, m, d = 0) => put(m, box(o[0] - (s < 0 ? d : 0), o[1] + (s > 0 ? d : 0), BASE - .4, top, z0, z1)); u(-8.3, ZC - .1, 'wall'); u(ZC + CW + .1, 14.1, 'wall'); u(-6.6, -4.4, 'stone', .08); u(-1.4, .3, 'stone', .08); u(5.6, 7.3, 'stone', .08); u(10.6, 12.8, 'stone', .08);
      for (let f = 1; f <= FLOORS; f++) { const y = floorY(f); put('wall', box(...o, y - .4, y + .5, ZC - .1, ZC + CW + .1)); put('wall', box(...o, y + 2.5, y + 3.1, ZC - .1, ZC + CW + .1)); put('lit', box(o[0] + .03, o[1] - .03, y + .5, y + 2.5, ZC - .1, ZC + CW + .1)); put('dark', box(o[0] - .02, o[1] + .02, y + .5, y + 2.5, ZC + CW / 2 - .03, ZC + CW / 2 + .03)); } }
    put('stone', box(c0, c1, BASE - .4, top, -8.3, -8.1)); for (let x = c0 + .5; x < c1 - .3; x += .62) put('dark', box(x, x + .12, BASE, top, -8.5, -8.3)); for (let f = 1; f <= FLOORS; f++) put('lit', box((c0 + c1) / 2 - .8, (c0 + c1) / 2 + .8, floorY(f) + .6, floorY(f) + 2.4, -8.32, -8.29));
    put('wall', box(a - .12, b + .12, 4.1, 4.2, -8.3, 14.1)); put('dark', box(a - .2, b + .2, top, top + .12, -8.4, 14.2)); put('wall', box(a - .1, b + .1, top + .1, top + .4, -8.3, 14.1));
    for (const w of [[a - .1, b + .1, -8.3, -8.1], [a - .1, b + .1, 13.9, 14.1], [a - .1, a + .1, -8.1, 13.9], [b - .1, b + .1, -8.1, 13.9]]) put('wall', box(w[0], w[1], top + .4, top + 1.5, w[2], w[3]));
    put('wall', box(c0 - .5, c1 + .5, top + .4, top + 4.2, -3.5, 2.2)); put('dark', box(c0 - .8, c1 + .8, top + 4.2, top + 4.5, -3.8, 2.5)); for (const s of [0, 1]) { const px = s ? b - 15 : a + 4; for (let i = 0; i < 8; i++) put('dark', box(px + i * 1.42, px + i * 1.42 + .16, top + 3.1, top + 3.35, 4.6, 13.2)); for (const x of [px, px + 10]) for (const z of [5, 12.8]) put('dark', box(x, x + .28, top + .4, top + 3.1, z, z + .28)); put('deck', box(px - .3, px + 10.6, top + .4, top + .5, 4.4, 13.4)); put('green', box(px - .2, px + 10.5, top + .5, top + 1, 4.5, 4.9)); }
    for (const x of pillars(k)) for (const z of [-7.4, 13.2]) put('stone', box(x, x + .7, 0, 4, z, z + .7));
    const shade = new THREE.Mesh(new THREE.BoxGeometry(q.w, FLOORS * STOREY + .4, 22.2), new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, side: THREE.DoubleSide})); shade.position.set((a + b) / 2, (BASE + top) / 2, 2.9); shade.castShadow = true; scene.add(shade); }
  M.lit = warm; for (const k in bin) { const g = mergeGeometries(bin[k]), m = new THREE.Mesh(g, k === 'wall' ? outdoor({color: 0xeae3d6}) : M[k]); m.castShadow = k === 'dark' || k === 'stone'; m.receiveShadow = k !== 'lit'; scene.add(m); meshes.push(m); }

  /* ---- colours for sold and free flats, the one under the pointer, and which flat a ray meets ---- */
  const veil = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({transparent: true, opacity: .58, depthWrite: false}), flats.length); veil.frustumCulled = false; veil.visible = false; veil.renderOrder = 4; scene.add(veil);
  const hl = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({color: 0xffd98a, transparent: true, opacity: .42, depthWrite: false})); hl.visible = false; hl.renderOrder = 5; scene.add(hl);
  const P3 = new THREE.Vector3(), SC = new THREE.Vector3(), Q = new THREE.Quaternion(), shape = (f, grow) => { const pool = f.t === 'p', o = pool ? 6.1 : 1.95, d = 3.2 + o; P3.set((f.x0 + f.x1) / 2, floorY(f.floor) + (pool ? 1.1 : 1.35), f.back ? f.z - 7 - d / 2 : f.z + 7 + d / 2); SC.set(f.w - .12 + grow, STOREY - .3 + grow, d + grow); };
  const hull = ['A', 'B'].map(k => [k, new THREE.Box3(new THREE.Vector3(TOWER[k].x - .2, BASE - .4, -10.1), new THREE.Vector3(TOWER[k].x + TOWER[k].w + .2, top, 15.9))]), by = new Map(flats.map(f => [f.id, f])), hp = new THREE.Vector3(), pb = new THREE.Box3(); let gone = [];
  // people out on the balconies
  const out = []; async function people(url) {
    const b = await (await fetch(url)).arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let p = 4 + n, r = 77; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, who = flats.filter(f => f.t !== 'p').map(f => [rnd(), f]).sort((a, c) => a[0] - c[0]).slice(0, touch ? 66 : 96).map(q => q[1]), kinds = H.map((h, i) => [h, i]).filter(q => q[0].n !== 'bench_w');
    const geo = H.map(h => { const g = new THREE.BufferGeometry(), v = new Int16Array(b.slice(p, p + h.v * 6)); p += h.v * 6; const ix = new Uint16Array(b.slice(p, p + h.i * 2)); p += h.i * 2; const c = new Uint8Array(b.slice(p, p + h.v * 3)); p += h.v * 3; const nn = new Int8Array(b.slice(p, p + h.v * 3)); p += h.v * 3; p += -p & 3; g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(v, q => q / 1e4), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(nn, q => q / 127), 3)); g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(c, q => (q / 255) ** 2.2), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(h.v * 2), 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g; });
    const mat = outdoor({vertexColors: true, side: THREE.DoubleSide}), L = new THREE.Matrix4(), R = new THREE.Matrix4();
    kinds.forEach(([h, gi], k) => { const F = who.filter((f, i) => i % kinds.length === k), m = new THREE.InstancedMesh(geo[gi], mat, F.length); m.frustumCulled = false; m.userData = {k: 'people'}; F.forEach((f, i) => { const [a, c, , z] = U[f.t].rooms.balcony; L.makeTranslation(a + .9 + rnd() * (c - a - 1.8), 0, z - .5 - rnd() * .25).multiply(R.makeRotationY((rnd() - .5) * 1.3)); const w = mtx(f).clone().multiply(L); m.setMatrixAt(i, w); out.push({f, m, i, w}); }); scene.add(m); meshes.push(m); });
  }
  return {
    people, meshes, by, M, top,
    hit(ray) { // [flat, distance]
      let best = null, bd = 1e9; for (const f of flats) if (f.t === 'p') { shape(f, 0); pb.setFromCenterAndSize(P3, SC); if (ray.intersectBox(pb, hp)) { const d = hp.distanceTo(ray.origin); if (d < bd) { bd = d; best = f; } } }
      for (const [k, b] of hull) { if (!ray.intersectBox(b, hp)) continue; const d = hp.distanceTo(ray.origin); if (d >= bd) continue; const fl = Math.min(FLOORS, Math.max(1, Math.floor((hp.y - BASE + .4) / STOREY) + 1)), back = hp.z < ZC + CW / 2, row = flats.filter(f => f.tower === k && f.floor === fl && f.back === back); let f = row.find(f => hp.x >= f.x0 && hp.x <= f.x1); f ??= row.reduce((a, c) => Math.min(Math.abs(c.x0 - hp.x), Math.abs(c.x1 - hp.x)) < Math.min(Math.abs(a.x0 - hp.x), Math.abs(a.x1 - hp.x)) ? c : a); bd = d; best = f; }
      return best && [best, bd]; },
    mark(f) { hl.visible = !!f; if (f) { shape(f, .16); hl.position.copy(P3); hl.scale.copy(SC); } },
    paint(colour) { const m = new THREE.Matrix4(); flats.forEach((f, i) => { const c = colour(f); if (!c) veil.setMatrixAt(i, S0); else { shape(f, .05); veil.setMatrixAt(i, m.compose(P3, Q, SC)); } veil.setColorAt(i, col.set(c || 0)); }); veil.instanceMatrix.needsUpdate = veil.instanceColor.needsUpdate = true; },
    veil(on) { veil.visible = on; },
    hide(f) { const set = (g, off) => { for (const m of meshes) if (m.userData.t === g.t) { m.setMatrixAt(g.i, off ? S0 : mtx(g)); m.instanceMatrix.needsUpdate = true; } }; gone.forEach(g => set(g, false)); gone = f ? [f] : []; gone.forEach(g => set(g, true)); for (const o of out) { o.m.setMatrixAt(o.i, o.f === f ? S0 : o.w); o.m.instanceMatrix.needsUpdate = true; } }, // the real rooms take the place of the block
    far(on) { for (const m of meshes) m.visible = on; },
    night(on) { M.pic.map = on ? pics.night : pics.day; let s = 9; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (const m of meshes) if (m.userData.k === 'pic') { for (let i = 0; i < m.count; i++) { const v = on ? (r() < .62 ? .55 + r() * .75 : .035) : .78 + r() * .22; m.setColorAt(i, col.setRGB(v, v * (on ? .94 : 1), v * (on ? .84 : 1))); } m.instanceColor.needsUpdate = true; } warm.color.set(on ? 0xffdca6 : 0x53646b); M.water.emissiveIntensity = on ? 1.1 : .12; }
  };
}
// Window glass you can see through: for every point the line of sight is followed to the floor, the ceiling or a wall of the room
// behind, so the rooms shift as you move past, with the sky mirrored faintly in front.
function roomsBehindGlass(map) {
  const m = new THREE.MeshBasicMaterial({map}); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {uSky: shared.skyTex, uSkyG: shared.skyGain, uSkyR: shared.skyTurn});
    s.vertexShader = 'attribute vec3 aR; varying vec3 vP, vD, vR, vWv;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 rel = cameraPosition - instanceMatrix[3].xyz; vec3 cl = vec3( dot( rel, instanceMatrix[0].xyz ), dot( rel, instanceMatrix[1].xyz ), dot( rel, instanceMatrix[2].xyz ) );
      vP = position; vD = position - cl; vR = aR; vWv = mat3( instanceMatrix ) * vD;`);
    s.fragmentShader = 'uniform sampler2D uSky; uniform float uSkyG, uSkyR; varying vec3 vP, vD, vR, vWv;\n' + s.fragmentShader.replace('#include <map_fragment>', `
      vec3 d = normalize( vD ); d.z = min( d.z, -.02 ); float deep = 3.4, tb = deep / -d.z, ty = d.y < 0. ? vP.y / -d.y : ( 3. - vP.y ) / max( d.y, 1e-4 ), tx = d.x < 0. ? ( vP.x - vR.x ) / -d.x : ( vR.y - vP.x ) / max( d.x, 1e-4 ), t = min( tb, min( ty, tx ) );
      vec3 h = vP + d * t; vec2 cell = vec2( clamp( h.x, vR.x + .36, vR.y - .36 ), clamp( h.y, .05, 2.66 ) ), k = vec2( 1. / 18.2, 1. / 18.6 );
      vec3 c = textureGrad( map, vec2( cell.x * k.x, 1. - ( vR.z + 1. ) / 6. + cell.y * k.y ), dFdx( vP.xy ) * k, dFdy( vP.xy ) * k ).rgb;
      float way = t * -d.z / deep; c *= t == tb ? 1. : t == ty ? ( d.y < 0. ? mix( .92, .8, way ) : mix( 1.05, .9, way ) ) : mix( .96, .74, way );
      vec3 w = normalize( vWv ), r = vec3( w.x, w.y, -w.z ); float f = pow( 1. - abs( d.z ), 3. );
      vec3 sk = textureLod( uSky, vec2( atan( r.z, r.x ) * .15915494 + .5 + uSkyR, asin( clamp( r.y, -.1, 1. ) ) * .31830989 + .5 ), 3. ).rgb * uSkyG;
      diffuseColor.rgb = c; vec3 shine = sk * ( .05 + .5 * f );`).replace('#include <opaque_fragment>', 'outgoingLight = outgoingLight * ( 1. - .5 * f ) + shine;\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => 'rooms'; return m;
}
export const pillars = k => (k === 'A' ? [-17.6, -12, -5.2, 24.9, 30.6, 36.4] : [-120.6, -113, -107.6, -101.5, -81.2, -75, -69.5, -64.8]);
