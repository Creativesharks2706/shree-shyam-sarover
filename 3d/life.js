// Life in the township: cars that drive in through the gate, people out for a walk, children playing.
// Everything is drawn from code here (no extra downloads). Each person is one draw call: the vertex shader bends the limbs.
import * as T from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
const V3 = (x, y, z) => new T.Vector3(x, y, z), { sin, cos, PI, min, max, abs, hypot, floor } = Math, col = h => new T.Color(h);

// ---------------------------------------------------------------- people
const HIP = .92, KNEE = .49, SHO = 1.4, ELB = 1.12;
// a tube through rings [y, rx, rz, cx, cz, colour]; j(y) gives the joint weights
function loft(rings, j, n = 10) {
  const p = [], c = [], k = [], ix = []; let last = '#fff';
  rings.forEach(([y, rx, rz, cx = 0, cz = 0, h]) => { last = h || last; const q = col(last), w = j(y); for (let i = 0; i <= n; i++) { const a = i / n * PI * 2; p.push(cx + sin(a) * rx, y, cz + cos(a) * rz); c.push(q.r, q.g, q.b); k.push(...w); } });
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('jt', new T.Float32BufferAttribute(k, 4)); g.setIndex(ix); g.computeVertexNormals();
  const N = g.attributes.normal; for (let r = 0; r < rings.length; r++) { const a = r * (n + 1), b = a + n, v = V3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  return g;
}
const paint = (g, h, w) => { const n = g.attributes.position.count, q = col(h), c = [], k = []; for (let i = 0; i < n; i++) { c.push(q.r, q.g, q.b); k.push(...w); } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('jt', new T.Float32BufferAttribute(k, 4)); g.deleteAttribute('uv'); return g; };
const ball = (r, x, y, z, sx, sy, sz, h, w = [0, 0, 0, 0], d = 10) => paint(new T.SphereGeometry(r, d, max(6, d - 3)).scale(sx, sy, sz).translate(x, y, z), h, w);
const ss = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

function person(o) { // o: skin hair top low shoe, wear: shirt | kurta | saree | suit | frock | shorts, kid, bat, long
  const G = [], S = o.skin, none = () => [0, 0, 0, 0], kid = o.kid, wd = o.wear === 'saree' || o.wear === 'suit' ? .92 : 1, fat = o.fat || 1;
  // legs
  for (const s of [-1, 1]) {
    const leg = y => [1, s, ss(HIP + .06, HIP - .1, y), ss(KNEE + .07, KNEE - .07, y)], x = s * .095, bare = o.wear === 'shorts' || o.wear === 'frock', wide = o.wear === 'suit' ? 1.25 : 1;
    G.push(loft([[.96, .075, .1, x, 0, o.low], [.86, .092, .1, x, 0], [.7, .082 * wide, .088 * wide, x, 0], ...(bare ? [[.56, .083, .088, x, 0, o.low], [.555, .056, .06, x, 0, S]] : [[.55, .066 * wide, .07 * wide, x, 0]]), [KNEE, bare ? .05 : .062 * wide, bare ? .054 : .066 * wide, x, .004], [.36, bare ? .052 : .064 * wide, bare ? .058 : .068 * wide, x, -.012], [.2, bare ? .037 : .058, bare ? .04 : .062, x, -.006], [.075, bare ? .032 : .06, bare ? .035 : .066, x, -.004], [.05, .03, .033, x, 0, S]], leg, 8));
    G.push(ball(.05, x + s * .008, .04, .045, .9, .78, 2.5, o.shoe, leg(0), 8));
  }
  // body
  const w = fat, up = o.top, chest = o.wear === 'saree' || o.wear === 'suit' ? .118 : .112;
  G.push(loft([[.88, .12 * w, .095 * w, 0, 0, o.wear === 'saree' ? o.low : up], [.96, .152 * w, .11 * w, 0, 0], [1.06, .14 * w * wd, .105 * w, 0, .006 * w, up], [1.18, .15 * w * wd, .112 * w, 0, .008], [1.3, .168 * w * wd, chest * w, 0, .004], [1.39, .165 * wd, .092, 0, -.004], [1.435, .118 * wd, .072, 0, -.008], [1.46, .058, .055, 0, -.006], [1.462, .046, .048, 0, -.004, S], [1.52, .043, .046, 0, .002]], none, 14));
  // long clothes hang from the waist and follow the legs
  const sk = (y0, y1) => y => [3, 0, ss(y0, y1, y), 0];
  if (o.wear === 'kurta' || o.wear === 'suit') G.push(loft([[1.02, .146 * w * wd, .112 * w, 0, 0, up], [.9, .168 * w, .125 * w, 0, 0], [.7, .178 * w, .138 * w], [o.long || .56, .19 * w, .15 * w], [(o.long || .56) - .012, .19 * w, .15 * w, 0, 0, o.edge || up]], sk(.95, .3), 14));
  if (o.wear === 'saree') G.push(loft([[1.04, .137, .106, 0, 0, o.low], [.92, .168, .125], [.7, .165, .13], [.4, .168, .145], [.16, .182, .165], [.155, .184, .167, 0, 0, o.edge], [.07, .188, .172]], sk(.95, .1), 16));
  if (o.wear === 'frock') G.push(loft([[1.04, .14, .108, 0, 0, up], [.94, .19, .15], [.72, .25, .21], [.62, .275, .235], [.615, .277, .237, 0, 0, o.edge], [.58, .28, .24]], sk(1, .3), 14));
  if (o.wear === 'saree' || o.wear === 'suit') { // pallu or dupatta across the chest and down the back
    const p = [], c = [], k = [], ix = [], n = 16, A = o.wear === 'saree', q = col(A ? o.low : o.edge), e = col(o.edge);
    for (let i = 0; i <= n; i++) { const t = i / n, a = -2.2 + t * 4.6, y = t < .55 ? 1.0 + .42 * sin(t / .55 * PI / 2) : 1.42 - (t - .55) / .45 * .62, b = t < .55 ? a : 2.3 + (t - .55) * 1.1, r = t < .55 ? .172 : .155 + (t > .7 ? .02 : 0), f = t < .55 ? 1 : .95;
      for (const [d, C] of [[-.075, e], [-.06, q], [.06, q], [.075, e]]) { const bb = t < .55 ? b : b + d * 3.2; p.push(sin(t < .55 ? (-1 + t / .55 * 1.55) : bb) * r * f, y + (t < .55 ? d : 0), cos(t < .55 ? (-1 + t / .55 * 1.55) : bb) * (r - .035)); c.push(C.r, C.g, C.b); k.push(0, 0, 0, 0); } if (i < n) for (let m = 0; m < 3; m++) { const u = i * 4 + m; ix.push(u, u + 4, u + 1, u + 1, u + 4, u + 5); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('jt', new T.Float32BufferAttribute(k, 4)); g.setIndex(ix); g.computeVertexNormals(); G.push(g);
  }
  // arms
  for (const s of [-1, 1]) {
    const arm = y => [2, s, 1, ss(ELB + .05, ELB - .05, y)], x = s * (.168 * (wd + 1) / 2 + (w - 1) * .1), full = o.wear === 'kurta' || o.full, cut = full ? .9 : 1.22;
    G.push(loft([[1.45, .012, .015, x - s * .035, 0, up], [1.435, .04, .042, x - s * .018, 0], [1.4, .056, .06, x - s * .002, 0], [1.34, .053, .056, x + s * .004, 0], [cut + .01, .046, .048, x + s * .006, 0], [cut, .04, .042, x + s * .006, 0, S], ...(full ? [] : [[ELB, .035, .037, x + s * .008, 0], [1.02, .035, .036, x + s * .01, .004]]), [.885, .024, .027, x + s * .012, .008], [.86, .026, .033, x + s * .012, .01], [.8, .022, .04, x + s * .01, .016], [.735, .01, .02, x + s * .006, .02]], arm, 8));
    if (o.bat && s < 0) { G.push(paint(new T.BoxGeometry(.045, .3, .035).translate(x, .7, .05), '#23292a', arm(0))); G.push(paint(new T.BoxGeometry(.11, .62, .05).translate(x, .25, .05), '#e3c48d', arm(0))); }
  }
  // head
  const hs = kid ? 1.32 : 1, hy = 1.615 + (kid ? .03 : 0), H = [];
  H.push(ball(.1, 0, hy, .012, .84, 1.12, .98, S, undefined, 14), ball(.055, 0, hy - .062, .034, 1, .8, 1.02, S, undefined, 10), ball(.014, 0, hy - .012, .115, .9, 1.4, 1, S, undefined, 6));
  for (const s of [-1, 1]) H.push(ball(.0125, s * .034, hy + .012, .099, 1.25, .8, .6, '#f4efe8', undefined, 6), ball(.0075, s * .034, hy + .012, .1065, 1, 1, .5, '#1c1410', undefined, 6), ball(.013, s * .034, hy + .036, .099, 1.5, .28, .6, o.hair, undefined, 6), ball(.018, s * .086, hy, .006, .5, 1.3, .8, S, undefined, 6));
  H.push(ball(.012, 0, hy - .062, .087, 1.9, .5, .6, '#9c4a40', undefined, 6));
  if (o.tash) H.push(ball(.014, 0, hy - .043, .096, 2.3, .5, .7, o.hair, undefined, 6));
  if (o.turban) { H.push(loft([[hy + .03, .098, .112, 0, 0, o.turban], [hy + .05, .118, .13], [hy + .09, .124, .134], [hy + .125, .108, .115], [hy + .145, .06, .065], [hy + .15, .001, .001]], none, 14)); }
  else { const h = new T.SphereGeometry(.108, 14, 9, 0, PI * 2, 0, PI * .56).scale(.88, 1.12, 1.02).rotateX(-.42).translate(0, hy + .012, .002); H.push(paint(h, o.hair, [0, 0, 0, 0])); }
  if (o.wear === 'saree' || o.bun) H.push(ball(.045, 0, hy - .005, -.105, 1.1, 1, .9, o.hair, undefined, 8));
  if (o.wear === 'suit' || o.plait) H.push(loft([[hy + .02, .05, .03, 0, -.09, o.hair], [1.5, .045, .028, 0, -.1], [1.36, .034, .024, 0, -.118], [1.2, .012, .012, 0, -.125]], none, 8));
  const hg = mergeGeometries(H); if (kid) hg.translate(0, -1.5, 0).scale(hs, hs, hs).translate(0, 1.5, 0); G.push(hg);
  for (const g of G) if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  const g = mergeGeometries(G); g.boundingSphere = new T.Sphere(V3(0, .9, 0), 1.5); return g;
}
const RIG = `attribute vec4 jt;uniform vec4 uL;uniform vec4 uA;uniform vec2 uB;vec3 jP;vec3 jN;
  vec3 rX(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}vec3 rZ(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
  void rig(){jP=position;jN=normal;bool l=jt.y>0.;
    if(jt.x>2.5){float a=-mix(uL.y,uL.x,clamp(jP.x*3.+.5,0.,1.))*jt.z*.62;jP=rX(jP-vec3(0.,${HIP},0.),a)+vec3(0.,${HIP},0.);jN=rX(jN,a);}
    else if(jt.x>1.5){float a=-(l?uA.z:uA.w)*jt.w,b=-(l?uA.x:uA.y),z=jt.y*(l?uB.x:uB.y);vec3 e=vec3(0.,${ELB},.004),h=vec3(jt.y*.17,${SHO},0.);jP=rX(jP-e,a)+e;jP=rZ(rX(jP-h,b),z)+h;jN=rZ(rX(rX(jN,a),b),z);}
    else if(jt.x>.5){float a=(l?uL.z:uL.w)*jt.w,b=-(l?uL.x:uL.y)*jt.z;vec3 k=vec3(0.,${KNEE},0.),h=vec3(0.,${HIP},0.);jP=rX(jP-k,a)+k;jP=rX(jP-h,b)+h;jN=rX(rX(jN,a),b);}}`;
function body(g) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), u = { uL: { value: new T.Vector4() }, uA: { value: new T.Vector4() }, uB: { value: new T.Vector2(.08, .08) } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + RIG).replace('#include <beginnormal_vertex>', 'rig();vec3 objectNormal=jN;').replace('#include <begin_vertex>', 'vec3 transformed=jP;'); };
  m.customProgramCacheKey = () => 'rig'; const o = new T.Mesh(g, m); o.receiveShadow = true; o.rotation.order = 'YXZ'; o.L = u.uL.value; o.A = u.uA.value; o.B = u.uB.value; return o;
}
function stride(o, ph, k = 1, run = 0) { // walking or running pose; ph in radians
  const s = sin(ph), c = cos(ph), h = (.42 + run * .35) * k, kn = (.62 + run * .85) * k; o.L.set(s * h + run * .15, -s * h + run * .15, max(0, c) * kn + .06, max(0, -c) * kn + .06); o.A.set(-s * h * .85, s * h * .85, .22 + run * 1.2, .22 + run * 1.2); o.position.y = o.y0 + (abs(s) * -.03 + .012 + run * abs(c) * .06) * o.scale.y;
}

// ---------------------------------------------------------------- car: a compact SUV, 4.2 m long, nose towards +z
function carParts() {
  const W = .87, arch = (s, z) => s.absarc(z, .33, .39, PI, 0, true), b = new T.Shape(); // x of the shape is the length, y the height
  b.moveTo(-2.02, .34); b.lineTo(-1.7, .27); b.lineTo(-1.27 - .39, .33); arch(b, -1.27); b.lineTo(-.86, .25); b.lineTo(.88, .25); b.lineTo(1.3 - .39, .33); arch(b, 1.3); b.lineTo(1.72, .27); b.lineTo(2.02, .33);
  b.quadraticCurveTo(2.09, .5, 2.06, .72); b.quadraticCurveTo(2.02, .88, 1.86, .93); b.quadraticCurveTo(1.4, 1.02, .92, 1.05); b.lineTo(-1.9, 1.09); b.quadraticCurveTo(-2.06, 1.05, -2.09, .8); b.quadraticCurveTo(-2.1, .5, -2.02, .34);
  const ex = (s, hw, bev) => { const g = new T.ExtrudeGeometry(s, { depth: 2 * (hw - bev), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 3, curveSegments: 14 }); g.translate(0, 0, -(hw - bev)).rotateY(-PI / 2); g.deleteAttribute('uv'); return g; };
  const bend = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * f(p.getY(i), p.getZ(i))); return toCreasedNormals(g, .7); };
  const plan = z => 1 - .1 * ss(1.45, 2.1, z) - .07 * ss(1.6, 2.1, -z);
  const low = bend(ex(b, W, .07), (y, z) => plan(z) * (1 - .05 * ss(.7, 1.1, y)));
  const c = new T.Shape(); c.moveTo(-1.98, 1.02); c.quadraticCurveTo(-1.86, 1.4, -1.62, 1.56); c.quadraticCurveTo(-.8, 1.64, -.1, 1.6); c.quadraticCurveTo(.3, 1.54, 1.02, 1.0); c.lineTo(-1.98, 1.0);
  const slim = y => .95 - .2 * ss(.95, 1.62, y), glass = bend(ex(c, W - .02, .05), y => slim(y));
  const r = new T.Shape(); r.moveTo(-1.76, 1.5); r.quadraticCurveTo(-1.7, 1.56, -1.6, 1.6); r.quadraticCurveTo(-.8, 1.68, -.08, 1.64); r.quadraticCurveTo(.08, 1.62, .26, 1.53); r.quadraticCurveTo(.0, 1.57, -.12, 1.575); r.quadraticCurveTo(-.8, 1.6, -1.76, 1.5);
  const roof = bend(ex(r, W - .13, .02), () => 1);
  const bar = (z0, y0, z1, y1, w) => { const o = []; for (const s of [-1, 1]) { const x = y => s * ((W - .02) * slim(y) + .006), v = (z, y) => [x(y), y, z], q = [v(z0 - w, y0), v(z0 + w, y0), v(z1 + w, y1), v(z1 - w, y1)], g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([q[0], q[1], q[2], q[0], q[2], q[3]].flat(), 3)); g.computeVertexNormals(); if (s < 0) { const n = g.attributes.normal; for (let i = 0; i < 6; i++) if (n.getX(i) > 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); } else { const n = g.attributes.normal; for (let i = 0; i < 6; i++) if (n.getX(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); } o.push(g); } return o; };
  const pillars = [...bar(.98, 1.04, .2, 1.57, .035), ...bar(-.32, 1.04, -.36, 1.59, .045), ...bar(-1.5, 1.05, -1.4, 1.6, .06), ...bar(-1.86, 1.05, -1.66, 1.56, .07)];
  const flat = gs => mergeGeometries(gs.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k); return g; }));
  const D = [], add = (g, h) => D.push(paint(g.index ? g.toNonIndexed() : g, h, [0, 0, 0, 0])), box = (w, h, d, x, y, z, c, ry = 0) => add(new T.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c);
  box(1.6, .2, 3.2, 0, .32, 0, '#15181a'); box(1.02, .2, .06, 0, .66, 2.045, '#15181a'); box(1.2, .13, .06, 0, .4, 2.03, '#15181a'); box(.2, .03, .07, 0, .7, 2.05, '#cfd4d6'); box(.5, .11, .02, 0, .46, 2.075, '#f3f3ee'); box(.5, .11, .02, 0, .62, -2.105, '#f3f3ee'); box(1.4, .16, .06, 0, .38, -2.04, '#1c2022');
  for (const s of [-1, 1]) {
    box(.02, .012, 2.6, s * .85, 1.045, -.4, '#9aa2a6'); box(.012, .56, .012, s * .869, .72, .74, '#3a4044'); box(.012, .56, .012, s * .869, .72, -.33, '#3a4044'); box(.03, .035, .17, s * .87, .9, -.16, '#c9ced1'); box(.03, .035, .17, s * .87, .9, -1.16, '#c9ced1');
    box(.17, .11, .09, s * .93, 1.1, .7, '#23282b'); box(.03, .07, 1.55, s * .865, .3, .02, '#1c2022'); box(.03, .03, 1.7, s * .63, 1.665, -.75, '#aeb5b8');
    for (const z of [-1.27, 1.3]) { add(new T.CylinderGeometry(.385, .385, .3, 24).rotateZ(PI / 2).translate(s * .69, .34, z), '#0d0f10'); }
  }
  const L = [], R = []; for (const s of [-1, 1]) { L.push(new T.BoxGeometry(.32, .11, .1).rotateY(s * .28).translate(s * .6, .76, 1.985)); R.push(new T.BoxGeometry(.2, .22, .08).rotateY(s * -.2).translate(s * .69, .88, -2.035)); }
  const w = [], wa = (g, h) => w.push(paint(g.index ? g.toNonIndexed() : g, h, [0, 0, 0, 0])); wa(new T.CylinderGeometry(.33, .33, .2, 28).rotateZ(PI / 2), '#1b1d1f'); wa(new T.CylinderGeometry(.215, .215, .212, 24).rotateZ(PI / 2), '#33383b'); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) wa(new T.BoxGeometry(.02, .2, .055).translate(s * .1, .11, 0).rotateX(i * PI * .4), '#c4cacd'); wa(new T.CylinderGeometry(.045, .045, .235, 12).rotateZ(PI / 2), '#c4cacd');
  return { paint: flat([low, roof]), glass: flat([glass]), trim: flat([...D, ...pillars.map(g => paint(g, '#14181a', [0, 0, 0, 0]))]), head: flat(L), tail: flat(R), wheel: flat(w) };
}

// ---------------------------------------------------------------- the scene
export function life({ scene, D, pt, gl, lite, calm, G }) {
  const root = new T.Group(); root.name = 'life'; scene.add(root);
  const seg = (n, t, off = 0) => { const [a, b] = D.cl[n], dx = b[0] - a[0], dz = b[1] - a[1], l = hypot(dx, dz); return [a[0] + dx * t + dz / l * off, a[1] + dz * t - dx / l * off]; };
  const cross = (a, b) => { const [p, q] = D.cl[a], [r, s] = D.cl[b], dx = q[0] - p[0], dz = q[1] - p[1], ex = s[0] - r[0], ez = s[1] - r[1], t = ((r[0] - p[0]) * ez - (r[1] - p[1]) * ex) / (dx * ez - dz * ex); return [p[0] + dx * t, p[1] + dz * t]; };

  // soft shadows on the ground, leaning away from the sun
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; { const x = sc.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(.45, 'rgba(0,0,0,.72)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const shM = new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), color: 0x05080c, transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  const sg = new T.PlaneGeometry(1, 1).rotateX(-PI / 2), shad = new T.InstancedMesh(sg, shM, 80); shad.frustumCulled = false; shad.renderOrder = 1; root.add(shad); let ns = 0;
  const mx = new T.Matrix4(), q = new T.Quaternion(), UP = V3(0, 1, 0), sunA = Math.atan2(.62, .4);
  const shade = (x, y, z, w, l, a) => shad.setMatrixAt(ns++, mx.compose(V3(x, y, z), q.setFromAxisAngle(UP, a), V3(w, 1, l)));

  const PAVE = .15, S1 = '#c8936c', S2 = '#b07a54', S3 = '#d6a67e', K = '#17120f', actors = [], cam3 = V3();
  function put(o, x, z, a, h, y = PAVE) { const m = body(person(o)); m.scale.setScalar(h / 1.73); m.y0 = y; m.position.set(x, y, z); m.rotation.y = a; root.add(m); const u = { m, h }; actors.push(u); return u; }

  // walkers: up and down one side of a road
  const looks = {
    man: { skin: S1, hair: K, top: '#3f6f9c', low: '#39404a', shoe: '#1d1a18', wear: 'shirt', tash: 1 }, man2: { skin: S2, hair: K, top: '#e8e3d6', low: '#5a4c3d', shoe: '#3a2a1c', wear: 'shirt', full: 1 },
    elder: { skin: S2, hair: '#d9d6d0', top: '#f2eee2', low: '#f5f2ea', shoe: '#6b4526', wear: 'kurta', tash: 1, turban: '#d8452e' }, kurta: { skin: S1, hair: K, top: '#d9a441', low: '#f3efe4', shoe: '#5a3a22', wear: 'kurta' },
    saree: { skin: S1, hair: K, top: '#8f1d44', low: '#c42f5b', edge: '#e6b33e', shoe: '#7a4a2a', wear: 'saree' }, saree2: { skin: S3, hair: K, top: '#c98a1c', low: '#16776f', edge: '#e9b949', shoe: '#7a4a2a', wear: 'saree' },
    suit: { skin: S3, hair: K, top: '#e07a3f', low: '#f3e6cf', edge: '#2f7f9a', shoe: '#7a4a2a', wear: 'suit', long: .5 }, suit2: { skin: S1, hair: '#2a1a12', top: '#5b4b9a', low: '#e9e3f3', edge: '#e5a3bd', shoe: '#5a3a22', wear: 'suit', long: .5 },
    run: { skin: S2, hair: K, top: '#e2562c', low: '#1f2b3a', shoe: '#eef0f0', wear: 'shorts' },
    boy: { skin: S1, hair: K, top: '#f0b429', low: '#274a78', shoe: '#e9ecec', wear: 'shorts', kid: 1 }, boy2: { skin: S2, hair: K, top: '#2c8f5b', low: '#3a3f46', shoe: '#c8402e', wear: 'shorts', kid: 1 }, boy3: { skin: S3, hair: K, top: '#d6402f', low: '#e4e1d6', shoe: '#23292e', wear: 'shorts', kid: 1 }, boy4: { skin: S1, hair: K, top: '#3b86c9', low: '#4c3f33', shoe: '#e9ecec', wear: 'shorts', kid: 1 },
    girl: { skin: S3, hair: K, top: '#e8558b', low: '#f6d5e2', edge: '#fff1d6', shoe: '#f1f1f1', wear: 'frock', kid: 1, plait: 1 }, girl2: { skin: S1, hair: K, top: '#35a7b5', low: '#d7f0f2', edge: '#ffd95e', shoe: '#e2562c', wear: 'frock', kid: 1, plait: 1 }
  };
  const walks = [];
  // [look, height, road, offset from the centre line (+ is the left side), from, to, start, speed]
  const W = [['kurta', 1.74, 'AP', 3.7, .3, .86, .5, 1.15], ['saree', 1.6, 'AP', 4.4, .3, .86, .5, 1.15], ['saree2', 1.58, 'E40', -3.7, .1, .27, .1, 1], ['girl', 1.16, 'E40', -4.4, .1, .27, .1, 1], ['elder', 1.68, 'E40', 4.3, .42, .58, .2, .85],
    ['suit', 1.62, 'E40', -3.7, .4, .62, .7, 1.1], ['suit2', 1.6, 'E40', -4.4, .4, .62, .7, 1.1], ['man2', 1.76, 'SP', 4.2, .06, .3, .25, 1.25], ['run', 1.74, 'SP', -4.2, .06, .6, .3, 2.9], ['man', 1.75, 'SP', 3.7, .36, .58, .5, 1.1], ['suit', 1.6, 'SP', 4.4, .36, .58, .5, 1.1],
    ['saree', 1.58, 'C1', 3.3, .2, .6, .4, .95], ['man2', 1.72, 'E30', 3.3, .15, .5, .2, 1.2], ['kurta', 1.72, 'SP', -4.3, .72, .95, .4, 1.1]];
  W.filter((_, i) => !lite || ![5, 6, 12, 13].includes(i)).forEach(([k, h, n, off, a, b, t, v]) => { const A = seg(n, a, off), B = seg(n, b, off), L = hypot(B[0] - A[0], B[1] - A[1]), u = put(looks[k], ...A, 0, h, 0); Object.assign(u, { A, B, L, s: t * L, v, dir: 1, turn: 0, a0: Math.atan2(B[0] - A[0], B[1] - A[1]), ph: h * 9, run: v > 2 ? 1 : 0, off }); walks.push(u); });
  function walk(u, dt, me) {
    const { m } = u, x = m.position.x, z = m.position.z, d = me ? hypot(me.x - x, me.z - z) : 9, fx = sin(m.rotation.y), fz = cos(m.rotation.y);
    const stop = u.turn > 0 || (d < 1.6 && (me.x - x) * fx + (me.z - z) * fz > 0); u.k = (u.k ?? 1) + ((stop ? 0 : 1) - (u.k ?? 1)) * min(1, dt * 5);
    if (u.turn > 0) { u.turn -= dt; const e = ss(1.3, 0, u.turn); m.rotation.y = u.a0 + (u.dir > 0 ? PI : 0) + e * PI * (u.off > 0 ? 1 : -1); if (u.turn <= 0) m.rotation.y = u.a0 + (u.dir > 0 ? 0 : PI); }
    else { u.s += u.v * u.dir * u.k * dt; if (!u.s0) { u.s0 = 1; m.rotation.y = u.a0; } if (u.s > u.L || u.s < 0) { u.s = max(0, min(u.L, u.s)); u.dir *= -1; u.turn = 1.3; } }
    const t = u.s / u.L; m.position.x = u.A[0] + (u.B[0] - u.A[0]) * t; m.position.z = u.A[1] + (u.B[1] - u.A[1]) * t; u.ph += (u.turn > 0 ? 3.4 : u.v * u.k * (u.run ? 2.9 : 4.6) / (u.h / 1.7)) * dt; stride(m, u.ph, u.turn > 0 ? .35 : max(.05, u.k), u.run * u.k);
  }

  // children: ball in the park, a swing, tag round the lawn, and cricket on an open plot
  const lam = h => new T.MeshLambertMaterial({ color: h }), ball3 = (r, c) => { const b = new T.Mesh(new T.SphereGeometry(r, 14, 10), lam(c)); root.add(b); return b; };
  const pp = (x, y) => { const p = pt(x, y); return [p.x, p.z]; }, look = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]), GR = .15;
  const ring = [pp(972, 584), pp(981, 582), pp(986, 589.5), pp(975, 592)], rc = [0, 1].map(i => ring.reduce((s, p) => s + p[i], 0) / 4);
  const pass = ring.map((p, i) => put([looks.boy, looks.girl, looks.boy2, looks.girl2][i], ...p, look(p, rc), 1.12 + (i % 3) * .09, GR)), foot = ball3(.13, '#f6f3ea'); let pt0 = 0, from = 0, to = 2;
  function playBall(dt) { pt0 += dt / 1.25; if (pt0 >= 1) { pt0 = 0; from = to; to = (to + 1 + floor(Math.random() * 3)) % 4; } const t = pt0, a = ring[from], b = ring[to], e = ss(0, .85, t) * .8 + t * .2, d = hypot(b[0] - a[0], b[1] - a[1]), i = .42 / d, k = i + e * (1 - 2 * i); foot.position.set(a[0] + (b[0] - a[0]) * k, GR + .13 + sin(min(1, t / .85) * PI) * .5, a[1] + (b[1] - a[1]) * k); foot.rotation.x += dt * 7;
    pass.forEach((u, n) => { const m = u.m, kick = n === from ? sin(min(1, t / .3) * PI) : 0, set = n === to ? ss(.75, 1, t) : 0, i = sin(T0 * 3 + n * 2), jump = n !== from && n !== to ? max(0, sin(T0 * 4.4 + n)) * .1 : 0; m.L.set(.08 + i * .06, -.45 * set + 1.05 * kick - .05, .2 - jump, .2 + .55 * set - .1 * kick); m.A.set(.2 + kick * .5 + jump * 9, .25 - kick * .6 + jump * 9, .7, .7); m.B.set(.25 + kick * .4 + jump * 3, .25 + kick * .4 + jump * 3); m.position.y = GR + jump; const w = n === to ? ring[from] : n === from ? ring[to] : [foot.position.x, foot.position.z], aim = look(ring[n], w); let da = aim - m.rotation.y; da = Math.atan2(sin(da), cos(da)); m.rotation.y += da * min(1, dt * 6); }); }
  // swing set
  const sw = pp(998.5, 586), swA = Math.atan2(D.cl.E40[1][0] - D.cl.E40[0][0], D.cl.E40[1][1] - D.cl.E40[0][1]), frame = new T.Group(); frame.position.set(sw[0], GR, sw[1]); frame.rotation.y = swA - PI / 2; root.add(frame);
  { const P = [], rod = (a, b, r, c) => { const d = b.clone().sub(a), g = new T.CylinderGeometry(r, r, d.length(), 8).applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.clone().normalize())).translate(...a.clone().add(b).multiplyScalar(.5).toArray()); P.push(paint(g, c, [0, 0, 0, 0])); };
    for (const s of [-1, 1]) for (const f of [-1, 1]) rod(V3(s * 1.7, 0, f * .8), V3(s * 1.55, 2.3, 0), .035, '#d6402f'); rod(V3(-1.62, 2.3, 0), V3(1.62, 2.3, 0), .04, '#f0b429'); frame.add(new T.Mesh(mergeGeometries(P), new T.MeshLambertMaterial({ vertexColors: true }))); }
  const seats = [-.7, .7].map((x, i) => { const g = new T.Group(); g.position.set(x, 2.28, 0); const r = P => new T.CylinderGeometry(.008, .008, 1.82, 5).translate(P, -.91, 0), o = new T.Mesh(mergeGeometries([paint(r(-.2), '#4b5154', [0, 0, 0, 0]), paint(r(.2), '#4b5154', [0, 0, 0, 0]), paint(new T.BoxGeometry(.46, .035, .2).translate(0, -1.82, 0), '#2f7f9a', [0, 0, 0, 0])]), new T.MeshLambertMaterial({ vertexColors: true })); g.add(o); frame.add(g); const u = put([looks.girl2, looks.boy4][i], 0, 0, 0, [1.14, 1.2][i], 0); g.add(u.m); u.m.position.set(0, -1.8 - (HIP - .075) * u.m.scale.y, .02); u.swing = g; u.p = i * 1.9; return u; });
  function swing(dt) { for (const u of seats) { const a = sin(T0 * 2.05 + u.p), v = cos(T0 * 2.05 + u.p); u.swing.rotation.x = -a * .5; u.m.L.set(1.5, 1.5, 1.1 - v * .6 + .1, 1.1 - v * .6 + .1); u.m.A.set(.55, .55, 1.75, 1.75); u.m.B.set(.1, .1); } }
  // tag: two chase each other along the paving round the pond
  const pond = pp(949, 591); const tag = [looks.boy3, looks.girl].map((o, i) => Object.assign(put(o, ...pond, 0, 1.2 - i * .06, GR), { p: i * -.75, ph: i })), tA = swA - PI / 2;
  function runTag(dt) { for (const u of tag) { const th = -T0 * .66 + u.p + sin(T0 * .5 + u.p) * .12, at = h => { const x = cos(h) * 5.1, z = sin(h) * 4.25, k = 1 + .05 * sin(h * 2) ** 2; return [pond[0] + (x * cos(tA) + z * sin(tA)) * k, pond[1] + (-x * sin(tA) + z * cos(tA)) * k]; }, p = at(th), n = at(th - .05); u.m.position.x = p[0]; u.m.position.z = p[1]; u.m.rotation.y = look(p, n); u.m.rotation.x = .1; u.ph += dt * 11.5; stride(u.m, u.ph, .95, 1); } }
  // cricket on the big corner plot facing the entrance road
  const cp = D.plots.find(p => p.n === '65') || D.plots[64], [, , ox, oz] = cp.f, cc = cp.c, rx = oz, rz = -ox, at = (f, s) => [cc[0] + ox * f + rx * s, cc[1] + oz * f + rz * s];
  const bat = at(-1, -5.2), bow = at(-1, 5.4), wk = at(-1, -7.4), fd = at(4.6, 0), fd2 = at(-6, 2), kids = [[{ ...looks.boy3, bat: 1 }, bat, 1.36], [looks.boy4, bow, 1.34], [looks.boy2, wk, 1.24], [looks.boy, fd, 1.3], [looks.girl2, fd2, 1.26]].filter((_, i) => !lite || i < 4).map(([o, p, h], i) => Object.assign(put(o, ...p, look(p, i ? bat : bow), h, GR), { p })), red = ball3(.05, '#b8202c');
  { const s = []; for (const o of [-.11, 0, .11]) s.push(new T.CylinderGeometry(.018, .018, .68, 6).translate(o, .34, 0)); const g = new T.Mesh(mergeGeometries(s), lam('#e3c48d')); const p = at(-1, -6.1); g.position.set(p[0], GR, p[1]); g.rotation.y = look(bat, bow); root.add(g); const g2 = g.clone(), p2 = at(-1.0, 4.6); g2.position.set(p2[0], GR, p2[1]); g2.position.x += ox * -.5; g2.position.z += oz * -.5; root.add(g2); }
  let ck = 0, hit = 0; const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  function cricket(dt) { ck += dt; if (ck > 7) { ck = 0; hit = (hit + 1) % 2; } const [B, C, K2, F, F2] = kids, idle = (u, n) => { u.m.L.set(.35, .3, .5, .45); u.m.A.set(.6 + sin(T0 * 2 + n) * .06, .6, .7, .7); u.m.B.set(.12, .12); u.m.position.y = GR - .035 * u.m.scale.y; }; [K2, F, F2].forEach((u, n) => u && idle(u, n));
    const back = at(-1, 9.2), run = ss(0, 1.5, ck) , home = ss(4.8, 6.6, ck), cpz = lerp2(back, bow, ck < 4.8 ? run : 1 - home); C.m.position.x = cpz[0]; C.m.position.z = cpz[1]; const moving = ck < 1.4 || (ck > 4.8 && ck < 6.6); C.ph = (C.ph || 0) + dt * (ck < 1.4 ? 10 : 6);
    if (moving) { stride(C.m, C.ph, .8, ck < 1.4 ? .8 : 0); C.m.rotation.y = look(bow, bat) + (ck > 4.8 ? PI : 0); C.m.B.set(.1, .1); } else { idle(C, 3); C.m.rotation.y = look(bow, bat); }
    const throwA = ck > 1.1 && ck < 2 ? (ck - 1.1) / .9 : 0; if (throwA) { C.m.A.y = -2.6 + ss(0, 1, throwA) * -3.4; C.m.A.w = .05; C.m.L.set(.5, -.4, .2, .3); }
    const tB = 2.55, st = ck < tB - .25 ? 0 : ss(tB - .25, tB + .12, ck) - ss(tB + .9, tB + 1.7, ck); B.m.rotation.y = look(bat, bow) - .9 + st * .9; B.m.L.set(.2 + st * .3, .1 - st * .3, .3, .3); B.m.A.set(.35 + st * .9, -.35 + st * 1.75, .5, .25); B.m.B.set(.02 - st * .3, .05); B.m.position.y = GR - .02;
    const T1 = 1.62, pB = lerp2(bat, bow, .06), pC = lerp2(bow, bat, .03), tg = hit && F2 ? fd2 : fd; let p, y; if (ck < T1) { p = cpz; y = 1.05; } else if (ck < tB) { const t = (ck - T1) / (tB - T1); p = lerp2(pC, pB, t); y = t < .72 ? 1.6 - 1.55 * (t / .72) ** 1.6 : .05 + (t - .72) * 1.7; } else if (ck < 3.9) { const t = (ck - tB) / (3.9 - tB); p = lerp2(pB, tg, ss(-.4, 1, t) ); const e = ss(0, 1, t); p = lerp2(pB, tg, e * .97); y = .5 + abs(sin(t * PI)) * 1.5; const f = hit && F2 ? F2 : F; f.m.A.set(1.1 * t, 1.1 * t, .7, .7); } else if (ck < 5) { p = tg; y = .8; } else { const t = min(1, (ck - 5) / 1.2); p = lerp2(tg, lerp2(bow, back, ss(4.8, 6.6, 6.2)), t); y = .8 + sin(t * PI) * 1.8 + t * .2; } red.position.set(p[0], GR + y * .92, p[1]); red.visible = ck > .02; }

  // cars: in from the Ring Road, round the colony, out again. They keep left, slow for bends, wait for the gate and for people.
  const rd = [[210, -256], [0, 0], cross('AP', 'E40'), cross('E40', 'SP'), cross('SP', 'C1'), cross('C1', 'E30'), cross('E30', 'C2'), cross('C2', 'SP'), cross('SP', 'E40'), cross('E40', 'AP'), [0, 0], [-230, -256]];
  { const [a, b] = D.cl.AP, t = (-256 - a[1]) / (b[1] - a[1]); rd[1] = rd[10] = [a[0] + (b[0] - a[0]) * t, -256]; }
  const off = rd.slice(1).map((b, i) => { const a = rd[i], l = hypot(b[0] - a[0], b[1] - a[1]), o = i === 0 || i === rd.length - 2 ? 0 : [4, 5, 6].includes(i) ? 1.75 : 2.15, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; return [a[0] + nx * o, a[1] + nz * o, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  const cor = [[off[0][0], off[0][1]]]; for (let i = 1; i < off.length; i++) { const [px, pz, dx, dz] = off[i - 1], [rx, rz, ex, ez] = off[i], c = dx * ez - dz * ex, t = ((rx - px) * ez - (rz - pz) * ex) / c; cor.push([px + dx * t, pz + dz * t]); } cor.push(rd[rd.length - 1]);
  const raw = [cor[0]]; for (let i = 1; i < cor.length - 1; i++) { const p = cor[i], u = off[i - 1], v = off[i], left = u[2] * v[3] - u[3] * v[2] < 0, r = left ? 7 : 8.5; for (let k = 0; k <= 12; k++) { const t = k / 12, a = [p[0] - u[2] * r, p[1] - u[3] * r], b = [p[0] + v[2] * r, p[1] + v[3] * r]; raw.push([a[0] * (1 - t) ** 2 + 2 * p[0] * t * (1 - t) + b[0] * t * t, a[1] * (1 - t) ** 2 + 2 * p[1] * t * (1 - t) + b[1] * t * t]); } } raw.push(cor[cor.length - 1]);
  const path = [], ST = .5; { let i = 0, acc = 0, a = raw[0]; path.push(a); while (i < raw.length - 1) { const b = raw[i + 1], l = hypot(b[0] - a[0], b[1] - a[1]); if (acc + l >= ST) { const t = (ST - acc) / l; a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; path.push(a); acc = 0; } else { acc += l; a = b; i++; } } }
  const N = path.length, P = s => { s = max(0, min(N - 1.001, s / ST)); const i = floor(s), t = s - i, a = path[i], b = path[i + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const lim = path.map((_, i) => { const a = path[max(0, i - 4)], b = path[i], c = path[min(N - 1, i + 4)]; let d = Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]); d = abs(Math.atan2(sin(d), cos(d))); return min(7.5, Math.sqrt(1.9 * 2 / max(d, .02))); }); for (let i = N - 2; i >= 0; i--) lim[i] = min(lim[i], Math.sqrt(lim[i + 1] ** 2 + 2 * 1.7 * ST));
  const gi = z => { let b = 0, d = 1e9; const p = gl(0, z); for (let i = 0; i < N / 2; i++) { const e = hypot(path[i][0] - p.x, path[i][1] - p.z); if (e < d) { d = e; b = i; } } return b * ST; }, go = z => { let b = 0, d = 1e9; const p = gl(0, z); for (let i = floor(N / 2); i < N; i++) { const e = hypot(path[i][0] - p.x, path[i][1] - p.z); if (e < d) { d = e; b = i; } } return b * ST; };
  const holdIn = gi(8.6), holdOut = go(-9), cp0 = carParts(), dark = new T.MeshLambertMaterial({ vertexColors: true }), glM = new T.MeshStandardMaterial({ color: 0x0c1216, roughness: .06, metalness: .55 }), hdM = new T.MeshLambertMaterial({ color: 0xeef3f5, emissive: 0 }), tlM = new T.MeshLambertMaterial({ color: 0xb3121a, emissive: 0 });
  const beamM = new T.MeshBasicMaterial({ map: shM.map, color: 0xffe2ad, transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  const bc = document.createElement('canvas'); bc.width = bc.height = 64; { const x = bc.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#555'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); } beamM.map = new T.CanvasTexture(bc);
  const cars = ['#f3f4f2', '#a81f24'].map((c, i) => { const g = new T.Group(), pm = new T.MeshStandardMaterial({ color: c, roughness: .28, metalness: .12, side: T.DoubleSide }); for (const [k, m] of [['paint', pm], ['glass', glM], ['trim', dark], ['head', hdM], ['tail', tlM]]) { const o = new T.Mesh(cp0[k], m); o.receiveShadow = k === 'paint'; g.add(o); }
    const wh = [[-.76, 1.3, 1], [.76, 1.3, 1], [-.76, -1.27], [.76, -1.27]].map(([x, z, f]) => { const h = new T.Group(), w = new T.Mesh(cp0.wheel, dark); h.position.set(x, .33, z); h.add(w); g.add(h); h.w = w; h.f = f; return h; }); const beam = new T.Mesh(sg, beamM); beam.scale.set(5, 1, 11); beam.position.set(0, .06, 7.4); beam.visible = false; g.add(beam); root.add(g); return { g, wh, beam, s: 0, v: 6, a: 0, x: 0, z: 0 }; });
  const LEN = (N - 1) * ST; cars[0].s = gi(60); cars[1].s = LEN * .52; let night = false, open = 0;
  function drive(c, dt, me, still) {
    let v = lim[min(N - 1, floor(c.s / ST))]; const ahead = d => { if (d < 0) d = 0; v = min(v, Math.sqrt(2 * 2.4 * d)); };
    if (open < .9) { if (c.s < holdIn + .5) ahead(holdIn - c.s); if (c.s > holdOut - 60 && c.s < holdOut + .5) ahead(holdOut - c.s); }
    const fx = sin(c.a), fz = cos(c.a), see = (x, z, w, r) => { const dx = x - c.x, dz = z - c.z, f = dx * fx + dz * fz, s = dx * fz - dz * fx; if (f > 1 && f < 16 && abs(s) < w + max(0, .0 * f)) ahead(f - r); };
    if (me) see(me.x, me.z, 1.35, 4); for (const u of walks) see(u.m.position.x, u.m.position.z, 1.25, 3.8); for (const o of cars) if (o !== c && o.s > c.s) see(o.x, o.z, 1.6, 7);
    c.v += max(-6 * dt, min(1.9 * dt, v - c.v)); if (c.v < .03 && v < .05) c.v = 0; c.s += c.v * dt; if (c.s > LEN - 3) { c.s = 1; c.v = 7; }
    const f = P(c.s + 1.3), b = P(c.s - 1.27), a = Math.atan2(f[0] - b[0], f[1] - b[1]), n = P(c.s + 2.6); let st = Math.atan2(n[0] - f[0], n[1] - f[1]) - a; st = Math.atan2(sin(st), cos(st)); c.a = a; c.x = (f[0] + b[0]) / 2; c.z = (f[1] + b[1]) / 2; c.g.position.set(c.x, .012, c.z); c.g.rotation.y = a; for (const h of c.wh) { h.w.rotation.x += c.v * dt / .33; if (h.f) h.rotation.y = max(-.6, min(.6, st * 1.4)); }
  }

  let T0 = 1; const fr = new T.Frustum(), pm = new T.Matrix4(), sp = new T.Sphere(), FAR = lite ? 90 : 150, CFAR = lite ? 170 : 420, zones = [[[(rc[0] + pond[0]) / 2, (rc[1] + pond[1]) / 2], 13], [sw, 5], [[cc[0], cc[1]], 14]];
  // moves everyone on; returns true when something that moves is in view
  function tick(dt, cam, me, gateOpen, first) {
    if (calm && !first) return false; open = gateOpen; T0 += dt; cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); cam.getWorldPosition(cam3); let on = false; ns = 0;
    const seen = (x, z, r, far) => { sp.center.set(x, 1, z); sp.radius = r; return sp.center.distanceTo(cam3) - r < far && fr.intersectsSphere(sp); };
    for (const c of cars) { drive(c, dt, me); c.on = seen(c.x, c.z, 3, CFAR); c.g.visible = c.on; if (c.on) { on = true; const o = night ? 0 : .35; shade(c.x, .03, c.z, 2.5, 5.2, c.a); if (!night) shade(c.x + .62 * o * 2, .032, c.z + .4 * o * 2, 2.6, 5, c.a); } }
    for (const u of walks) { walk(u, dt, me); u.on = seen(u.m.position.x, u.m.position.z, 2, FAR); }
    const z = zones.map(([p, r]) => seen(p[0], p[1], r, FAR)); if (z[0] || first) { playBall(dt); runTag(dt); } if (z[1] || first) swing(dt); if (z[2] || first) cricket(dt); foot.visible = z[0]; red.visible &&= z[2];
    pass.concat(tag).forEach(u => u.on = z[0]); seats.forEach(u => u.on = z[1]); kids.forEach(u => u.on = z[2]);
    for (const u of actors) { u.m.visible = u.on; if (!u.on) continue; on = true; if (u.swing) continue; const p = u.m.position, h = u.h, y = u.m.y0 + .02; shade(p.x, y, p.z, .62, .62, 0); if (!night) shade(p.x + .62 * h * .55, y + .002, p.z + .4 * h * .55, .46 * h / 1.7 + .08, 1.35 * h, sunA); }
    if (z[1]) shade(sw[0], GR + .02, sw[1], 3, 1.4, frame.rotation.y); shad.count = ns; shad.instanceMatrix.needsUpdate = true; return on;
  }
  return {
    tick, cars, root, path, actors,
    light(n) { night = n; shM.opacity = n ? .5 : .55; hdM.emissive.set(n ? 0xfff0cc : 0); tlM.emissive.set(n ? 0xd01018 : 0); cars.forEach(c => c.beam.visible = n); },
    nearGate: () => cars.some(c => hypot(c.x - G.c[0], c.z - G.c[1]) < 20),
    enter(z = 30) { const c = cars[0], o = cars[1]; c.s = gi(z); c.v = 5; if (o.s < holdIn + 30 || o.s > holdOut - 45) o.s = LEN * .5; },
    hits: (x, z) => cars.some(c => { const dx = x - c.x, dz = z - c.z; return abs(dx * sin(c.a) + dz * cos(c.a)) < 2.4 && abs(dx * cos(c.a) - dz * sin(c.a)) < 1.2; })
  };
}
