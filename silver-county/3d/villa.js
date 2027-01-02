// Houses: how the walls, stone, wood and glass look, and a handful of modern two and three floor homes built from them.
import * as T from 'three';
const { sin, cos, PI, max, min, floor, round } = Math, V3 = (x, y, z) => new T.Vector3(x, y, z);

// what a surface is made of, written per corner
export const MT = { wall: 0, gloss: .6, glass: 1, wood: 2, stone: 3, metal: 4, tile: 5, lamp: 6, brick: 7, conc: 8, leaf: 9 };

// boxes gathered into one mesh. uv: metres from the corner of the face, and the size of the face
export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.u = []; this.o = [0, 0, 0]; this.k = new T.Color(); }
  get clear() { return this._c ||= new Kit(); } // see-through parts go in a mesh of their own
  at(x, z, a, y = 0) { this.o = [x, y, z]; this.ca = cos(a); this.sa = sin(a); if (this._c) this._c.at(x, z, a, y); return this; }
  tri(a, b, c, col, gl = 0, uv) { const [ox, oy, oz] = this.o, { ca = 1, sa = 0 } = this, w = [a, b, c].map(q => [ox + q[0] * ca + q[2] * sa, oy + q[1], oz - q[0] * sa + q[2] * ca]), u = V3(...w[1]).sub(V3(...w[0])), v = V3(...w[2]).sub(V3(...w[0])), n = u.cross(v).normalize(); this.k.set(col); w.forEach((q, i) => { this.p.push(...q); this.n.push(n.x, n.y, n.z); this.c.push(this.k.r, this.k.g, this.k.b); this.g.push(gl); this.u.push(...(uv ? uv[i] : [q[0] + q[2], q[1], 9, 9])); }); }
  quad(a, b, c, d, col, gl) { if (gl >= 1) gl += (this.q = ((this.q || 3) * 37 + 11) % 97) / 97 * .09; const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), A = [0, 0, w, h], B = [w, 0, w, h], C = [w, h, w, h], E = [0, h, w, h]; this.tri(a, b, c, col, gl, [A, B, C]); this.tri(a, c, d, col, gl, [A, C, E]); }
  box(x, y, z, w, h, d, col, gl = 0) { const X = x - w / 2, Y = x + w / 2, Z = z - d / 2, Q = z + d / 2, H = y + h; // x and z in the middle, y at the bottom
    this.quad([X, y, Q], [Y, y, Q], [Y, H, Q], [X, H, Q], col, gl); this.quad([Y, y, Z], [X, y, Z], [X, H, Z], [Y, H, Z], col, gl); this.quad([Y, y, Q], [Y, y, Z], [Y, H, Z], [Y, H, Q], col, gl); this.quad([X, y, Z], [X, y, Q], [X, H, Q], [X, H, Z], col, gl); this.quad([X, H, Q], [Y, H, Q], [Y, H, Z], [X, H, Z], col, gl); if (y > .07 || y < -.05) this.quad([X, y, Z], [Y, y, Z], [Y, y, Q], [X, y, Q], col, gl); return this; }
  span(x0, x1, y0, y1, z0, z1, col, gl) { return x1 - x0 > .004 && y1 - y0 > .004 ? this.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, col, gl) : this; }
  drum(x, y, z, r, R, h, col, n = 12, gl) { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI; this.quad([x + cos(b) * r, y, z + sin(b) * r], [x + cos(a) * r, y, z + sin(a) * r], [x + cos(a) * R, y + h, z + sin(a) * R], [x + cos(b) * R, y + h, z + sin(b) * R], col, gl); if (R > .01) this.tri([x, y + h, z], [x + cos(b) * R, y + h, z + sin(b) * R], [x + cos(a) * R, y + h, z + sin(a) * R], col, gl); } return this; }
  geo() { const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['gls', this.g, 1], ['auv', this.u, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); return g; }
}

const GROW = 'float gg=clamp(uG*1.9-ir*.9,0.,1.);gg=gg*gg*(3.-2.*gg);transformed.y=min(transformed.y,gg*19.);if(gg<.001)transformed*=0.;';
const IR = '\nfloat ir=0.;\n#ifdef USE_INSTANCING\nir=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);\n#endif\n';
// walls: plaster with grain and weather marks, stone courses, wood boards, and glass with a room behind it
export function wallMat(uNight, grow, tx = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: .9 });
  m.onBeforeCompile = s => { s.uniforms.uNt = uNight; s.uniforms.tW = { value: tx.wood }; s.uniforms.tS = { value: tx.clad }; if (grow) s.uniforms.uG = grow;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float gls;attribute vec4 auv;varying float vG;varying float vR;varying vec4 vU;varying vec3 vE;varying vec3 vL;varying vec3 vO;${grow ? 'uniform float uG;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>
vG=gls;vU=auv;${IR}vR=fract((gls-floor(gls))*11.+ir*7.);
mat4 mL=modelMatrix;
#ifdef USE_INSTANCING
mL=modelMatrix*instanceMatrix;
#endif
vO=(mL*vec4(position,1.)).xyz;vec3 cl=(inverse(mL)*vec4(cameraPosition,1.)).xyz,dl=position-cl,tg=abs(normal.y)>.5?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),normal));vE=vec3(dot(dl,tg),dl.y,dot(dl,normal));vL=normal;${grow ? GROW : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vG;varying float vR;varying vec4 vU;varying vec3 vE;varying vec3 vL;varying vec3 vO;uniform float uNt;uniform sampler2D tW;uniform sampler2D tS;
float hw(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float nw(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hw(i),hw(i+vec2(1,0)),f.x),mix(hw(i+vec2(0,1)),hw(i+vec2(1,1)),f.x),f.y);}
vec3 bmp(vec3 P,vec3 N,float h){vec3 a=dFdx(P),b=dFdy(P),r1=cross(b,N),r2=cross(N,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*N-g);}
float gHt,gRo,gMe;vec3 gEm;
vec3 room(vec2 p,vec2 z,vec3 d,float r){ // looks through a pane into a furnished room
  d.z=max(-d.z,.001);vec2 lo=vec2(-.5,-max(.05,2.35-z.y)*.6),hi=vec2(z.x+.5,z.y+.25);float D=3.2+r*1.4;
  float tx=(d.x>0.?hi.x-p.x:lo.x-p.x)/(abs(d.x)<1e-4?1e-4:d.x),ty=(d.y>0.?hi.y-p.y:lo.y-p.y)/(abs(d.y)<1e-4?1e-4:d.y),tz=D/d.z,t=min(min(tx,ty),tz);vec3 q=vec3(p,0.)+d*t;
  vec3 w=mix(vec3(.72,.66,.57),vec3(.62,.64,.64),step(.5,fract(r*5.))),c;
  if(t==tz){c=w*.72;vec2 b=vec2(q.x/(z.x+1.),(q.y-lo.y)/(hi.y-lo.y));c=mix(c,vec3(.2,.13,.09),step(abs(b.x-.5),.27)*step(b.y,.3));c=mix(c,mix(vec3(.3,.36,.4),vec3(.55,.35,.22),fract(r*13.)),step(abs(b.x-.5),.14)*step(abs(b.y-.58),.11));}
  else if(t==ty)c=d.y>0.?vec3(.86,.84,.8)+uNt*vec3(.2):vec3(.34,.25,.17)*(.8+.3*step(.5,fract(q.x*3.)));
  else c=w*.85;
  c*=mix(1.,.3,clamp(q.z/D,0.,1.)*(1.-uNt*.7));
  float a=.13*step(.25,r)+.2*fract(r*7.),e=p.x+d.x/d.z*.12,u=e/z.x;if(u<a||u>1.-a||r>.9){float f=.5+.5*sin(e*48.+sin(e*11.)*2.);vec3 k=mix(vec3(.82,.78,.7),vec3(.6,.57,.52),step(.5,fract(r*3.)));c=k*(.5+.42*f);}
  return c;}`).replace('#include <color_fragment>', `#include <color_fragment>
{ float vd=length(vViewPosition),nr=smoothstep(40.,8.,vd);vec2 u=vU.xy;vec3 al=abs(vL);vec2 w2=al.y>.5?vO.xz:vec2(vO.x+vO.z,vO.y);gHt=0.;gRo=.9;gMe=0.;gEm=vec3(0.);
if(vG<.3){float a=nw(w2*vec2(.9,.5)),b=nw(w2*9.);diffuseColor.rgb*=.94+.07*a+.035*b;float st=nw(vec2(w2.x*7.,w2.y*.35))*nw(vec2(w2.x*2.3,w2.y*.2+5.));diffuseColor.rgb*=1.-.13*smoothstep(.35,.75,st)*(1.-al.y);diffuseColor.rgb*=mix(.8,1.,smoothstep(.0,.9,vO.y+.25*nw(w2*3.)));if(al.y<.5)diffuseColor.rgb*=mix(.87,1.,smoothstep(0.,.5,vU.w-u.y)*.5+.5);if(vL.y>.5)diffuseColor.rgb*=.78;gHt=(nw(w2*70.)+nw(w2*160.)*.6)*.0011*nr;gRo=.93;}
else if(vG<.9){gRo=.16;gMe=.55;}
else if(vG<1.5){if(vU.z>.35&&vU.w>.35){vec3 rm=room(u,vU.zw,normalize(vE),vR);float on=step(.42,fract(vR*17.))*uNt;gEm=rm*mix(vec3(.26,.275,.29)*(1.-uNt*.86),vec3(2.1,1.35,.72),on);diffuseColor.rgb=vec3(.115,.13,.135);gRo=.045;gMe=1.;gHt=sin(w2.x*.9+vR*9.)*sin(w2.y*1.1)*.0016;}else{gRo=.1;gMe=.6;}}
else if(vG<2.5){vec2 q=vU.w>vU.z?u.yx:u;q=q*vec2(.42,.9)+vec2(vR*7.3,vR*3.1);vec3 t=texture2D(tW,q).rgb;float l=dot(t,vec3(.33));diffuseColor.rgb*=mix(vec3(l),t,.55)*2.1;float j=vU.w>vU.z?vU.z:vU.w;if(j>.3){float y=fract((vU.w>vU.z?u.x:u.y)/.145);float g=smoothstep(.0,.05,y)*smoothstep(1.,.95,y);diffuseColor.rgb*=mix(.35,1.,g);gHt=g*.004*nr;}gRo=.58;}
else if(vG<3.5){vec3 t=texture2D(tS,w2*.38).rgb;float l=dot(t,vec3(.33)),r=floor(w2.y/.32),x=w2.x/.64+.5*mod(r,2.);vec2 f=vec2(fract(x),fract(w2.y/.32));float g=smoothstep(0.,.012,f.x)*smoothstep(1.,.988,f.x)*smoothstep(0.,.025,f.y)*smoothstep(1.,.975,f.y),h=hw(vec2(floor(x),r));diffuseColor.rgb*=mix(vec3(l),t,.7)*1.5*(.84+.28*h)*mix(.55,1.,g);gHt=(g*.006+l*.004)*nr;gRo=.62+.2*h;}
else if(vG<4.5){gRo=.38;gMe=.55;}
else if(vG<5.5){vec2 f=fract(w2/.6);float g=step(.015,f.x)*step(.015,f.y);diffuseColor.rgb*=(.86+.16*hw(floor(w2/.6))+.1*nw(w2*1.3)-.06)*mix(.72,1.,mix(1.,g,smoothstep(70.,20.,vd)));diffuseColor.rgb*=1.-.16*smoothstep(.45,.8,nw(w2*.45));gRo=.75;}
else if(vG<6.5){gEm=vec3(1.,.78,.48)*(uNt*3.2+.12);}
else if(vG<7.5){float r=floor(w2.y/.078),x=w2.x/.235+.5*mod(r,2.);vec2 f=vec2(fract(x),fract(w2.y/.078));float g=smoothstep(0.,.04,f.x)*smoothstep(1.,.96,f.x)*smoothstep(0.,.12,f.y)*smoothstep(1.,.88,f.y),h=hw(vec2(floor(x),r));g=mix(.8,g,smoothstep(45.,12.,vd));h=mix(.5,h,smoothstep(70.,25.,vd));diffuseColor.rgb=mix(vec3(.5,.46,.41),diffuseColor.rgb*(.68+.6*h)*(.9+.2*nw(w2*40.)),g);gHt=g*.005*nr;gRo=.9;}
else if(vG<8.5){diffuseColor.rgb*=(.86+.14*nw(w2*1.2)+.1*nw(w2*13.)-.05)*(al.y>.5?.74-.16*smoothstep(.4,.75,nw(w2*.8+3.)):1.);if(al.y>.5)diffuseColor.rgb*=vec3(1.09,1.,.84);gHt=nw(w2*60.)*.001*nr;gRo=.85;}
else {diffuseColor.rgb*=.6+.8*nw(w2*18.);gHt=nw(w2*22.)*.03*nr;gRo=.95;}
}`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(gHt!=0.)normal=bmp(-vViewPosition,normal,gHt);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRo;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMe;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEm;'); };
  m.customProgramCacheKey = () => 'wall3' + !!grow; return m;
}
export function clearMat(grow) { const m = new T.MeshStandardMaterial({ color: 0xb9d2d2, roughness: .03, metalness: .1, transparent: true, opacity: .2, depthWrite: false, envMapIntensity: 1.5, side: T.DoubleSide });
  if (grow) { m.onBeforeCompile = s => { s.uniforms.uG = grow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uG;').replace('#include <begin_vertex>', '#include <begin_vertex>' + IR + GROW); }; m.customProgramCacheKey = () => 'clrG'; } return m; }

const FR = '#2a2c2f', SILL = '#cfc8ba';
// a wall standing at z (its outer face), with real openings: the glass sits back in the wall. o: [x0, x1, bottom, top, kind]
export function wallRun(k, x0, x1, y0, y1, z, o, col, mt = 0, { t = .24, fr = FR, lo = false, sill = 1 } = {}) {
  let a = x0; for (const [p, q, s, h, kind] of [...o].sort((m, n) => m[0] - n[0])) { k.span(a, p, y0, y1, z - t, z, col, mt); k.span(p, q, y0, s, z - t, z, col, mt); k.span(p, q, h, y1, z - t, z, col, mt); a = q; if (kind === 'void') continue;
    if (kind === 'door') { k.span(p, q, s, h, z - .17, z - .1, '#8a5c38', MT.wood); if (!lo) { k.span(p, p + .07, s, h, z - .2, z - .03, '#5d3c25', MT.wood); k.span(q - .07, q, s, h, z - .2, z - .03, '#5d3c25', MT.wood); k.span(p, q, h - .07, h, z - .2, z - .03, '#5d3c25', MT.wood); k.span(q - .24, q - .2, s + .55, s + 1.65, z - .1, z - .04, '#c8c9c8', MT.metal); } continue; }
    k.span(p, q, s, h, z - .2, z - .17, '#26343b', MT.glass); const f = .055, n = max(1, round((q - p) / 1.15)); if (!lo || q - p > 1.6) for (let i = 1; i < n; i++) { const m = p + (q - p) * i / n; k.span(m - .03, m + .03, s, h, z - .17, z - .11, fr, MT.metal); }
    if (!lo) { k.span(p, p + f, s, h, z - .17, z - .08, fr, MT.metal); k.span(q - f, q, s, h, z - .17, z - .08, fr, MT.metal); k.span(p, q, h - f, h, z - .17, z - .08, fr, MT.metal); k.span(p, q, s, s + f, z - .17, z - .08, fr, MT.metal); if (sill && s > y0 + .2) k.span(p - .06, q + .06, s - .05, s, z - .14, z + .05, SILL, MT.conc); } }
  k.span(a, x1, y0, y1, z - t, z, col, mt); return k; }
// railings. kind: glass panels under a steel rail, upright bars, or a low wall. Runs along x at depth z
export function railRun(k, x0, x1, y, z, kind, col, lo) { const h = 1.02;
  if (kind === 'wall') { k.span(x0, x1, y, y + .72, z - .1, z, col, 0); k.span(x0, x1, y + .9, y + .95, z - .075, z - .025, '#b9bcbd', MT.metal); for (let x = x0 + .1; x < x1; x += 1.1) k.span(x - .018, x + .018, y + .7, y + .92, z - .07, z - .03, '#b9bcbd', MT.metal); return; }
  k.span(x0, x1, y + h - .045, y + h, z - .075, z - .025, kind === 'glass' ? '#c2c5c6' : FR, MT.metal); const L = x1 - x0;
  if (kind === 'glass') { const n = max(1, round(L / 1.25)); for (let i = 0; i < n; i++) k.clear.span(x0 + L * i / n + .025, x0 + L * (i + 1) / n - .025, y + .05, y + h - .06, z - .058, z - .044, '#fff'); for (let i = 0; i <= n; i++) { const x = min(x1 - .025, max(x0 + .025, x0 + L * i / n)); k.span(x - .022, x + .022, y, y + h - .03, z - .07, z - .03, '#c2c5c6', MT.metal); } }
  else { k.span(x0, x1, y + .08, y + .115, z - .065, z - .035, FR, MT.metal); const n = lo ? round(L / .3) : round(L / .125); for (let i = 0; i <= n; i++) { const x = x0 + L * i / n; k.span(x - .009, x + .009, y + .1, y + h - .03, z - .059, z - .041, FR, MT.metal); } } }
const railSide = (k, W, x, z0, z1, y, kind, col, lo) => { const o = k.o, a = x > 0 ? PI / 2 : -PI / 2; k.at(x, 0, a); x > 0 ? railRun(k, -z1, -z0, y, 0, kind, col, lo) : railRun(k, z0, z1, y, 0, kind, col, lo); k.at(0, 0, 0); };

// wall, accent, second accent, trim
export const PALS = [['#d0c3a9', '#7c7166', '#9a6b43', '#d8d0c0'], ['#b09873', '#6c5d4c', '#7d5130', '#c8b692'], ['#a5a5a2', '#3f4245', '#936239', '#bcbbb7'], ['#c9b294', '#7e3f2e', '#8c5f3a', '#d3c5ab'], ['#98907f', '#58544e', '#875832', '#bdb5a5'], ['#c0a077', '#8d7651', '#805434', '#cdb994'], ['#b5a794', '#4a4540', '#996c40', '#c6bba9']];
const LOOK = [ // what makes each front: tower skin, railing, frame round the balconies, slats, windows
  { tw: MT.stone, tc: '#b9a383', rail: 'glass', frame: 1, slat: 1 }, { tw: 0, tc: '#7c6c5a', rail: 'bars', cor: 1, base: 1 }, { tw: 0, tc: '#414447', rail: 'glass', frame: 2, slat: 1 }, { tw: MT.brick, tc: '#8a4431', rail: 'bars', slat: 0, frame: 1 }, { tw: MT.stone, tc: '#7f7a72', rail: 'wall', cor: 1, slat: 1 }, { tw: MT.stone, tc: '#c2aa82', rail: 'bars', cor: 1, slat: 0, base: 1 }, { tw: MT.wood, tc: '#9a6a40', rail: 'glass', frame: 2, slat: 0 }];

// one house: front wall at z=0 looking to +z, body behind it. n floors in all; st: the lowest one is open parking.
// gives back where pots and creepers belong: [x, y, z, size]
export function villa(k, W, D, n, pal, st, v = 0, lo = false) {
  const [wa, ac, wd, tr] = pal, S = LOOK[v % LOOK.length], H = 3.1, w2 = W / 2, B = 1.35, pl = .42, green = [], sd = v % 2 ? -1 : 1; k.at(0, 0, 0);
  const X = (a, b) => sd > 0 ? [a, b] : [-b, -a], sp = (a, b, y0, y1, z0, z1, c, m) => { const [p, q] = X(a, b); k.span(p, q, y0, y1, z0, z1, c, m); }, OP = l => l.map(([a, b, ...r]) => [...X(a, b), ...r]); // mirrored homes share one drawing
  const tw = W * .3, tx = w2 - tw, yF = f => f ? pl + f * H - (st ? .25 : 0) : pl, top = yF(n);
  k.box(0, 0, -D / 2 + .05, W + .1, st ? .14 : pl, D + .1, '#a39c91', MT.stone);
  for (let f = 0; f < n; f++) { const y = yF(f), y1 = yF(f + 1), head = y + 2.45, last = f === n - 1;
    if (st && !f) { // open parking: columns, the stair core and its door, a tiled floor and lights in the ceiling
      k.box(0, .12, -D / 2, W, .03, D, '#b8b0a4', MT.tile); for (const x of [-w2 + .2, -.35 * sd]) for (const z of [-.2, -D * .48, -D + .25]) k.box(x, .14, z, .36, y1 - .3, .36, z > -1 ? S.tc : wa, z > -1 ? S.tw : 0);
      const cz = -D * .36; wallRun(k, ...X(tx - .4, w2), .14, y1, cz, OP([[tx - .1, tx + 1.05, .14, 2.3, 'door']]), wa, 0, { lo }); k.span(-w2, w2, .14, y1, -D, -D + .22, wa); sp(tx - .4, tx - .18, .14, y1, -D, cz - .24, wa); sp(w2 - .22, w2, .14, y1, -D, cz - .24, wa); k.span(-w2, w2, y1 - .34, y1, -.25, 0, tr); for (let i = 0; i < 3; i++) k.box(sd * (-w2 * .5), y1 - .345, -1.2 - i * 2.2, .22, .02, .22, '#fff4dc', MT.lamp); k.box(sd * (tx + .45), 2.55, cz + .02, .14, .24, .1, '#ffe7bd', MT.lamp); continue; }
    // the tower with the stairs: a tall skin in another material, standing a little forward
    const tz = .3; if (!f) wallRun(k, ...X(tx, w2), y - .3, y1, tz, OP([[tx + .3, tx + 1.5, y, y + 2.35, 'door']]), S.tc, S.tw, { lo }); else wallRun(k, ...X(tx, w2), y, y1, tz, OP(v % 3 === 1 ? [[tx + tw * .3, tx + tw * .7, y + .7, y + 2.3]] : [[tx + tw * .36, tx + tw * .62, y + .02, y1 - .1]]), S.tc, S.tw, { lo });
    sp(tx - .02, tx + .2, y - (f ? 0 : .3), y1, 0, tz - .24, S.tc, S.tw);
    // the main front: a wide sliding door beside a panel
    const a = -w2, b = tx, pw = S.slat ? .95 : .55, g0 = a + (f || S.slat ? .35 : .5), g1 = b - pw - .15; wallRun(k, ...X(a, b), y - (f ? .0 : .0), y1, 0, OP([[g0, g1, f ? y + .03 : y + .35, head]]), S.base && !f ? '#c9b99f' : wa, S.base && !f ? MT.stone : 0, { lo });
    if (S.slat && !lo) for (let x = b - pw; x < b - .08; x += .125) sp(x, x + .06, y + .04, y1 - .28, .0, .07, wd, MT.wood); else if (S.slat) sp(b - pw, b - .08, y + .04, y1 - .28, 0, .05, wd, MT.wood);
    if (!lo) k.box(sd * (b - pw / 2), y + 2.02, .1, .1, .26, .1, '#ffe7bd', MT.lamp);
    k.span(-w2 - .02, w2 + .02, y1 - .13, y1 + .0, -D - .02, .0, tr, MT.conc); // the floor slab shows as a thin line
    // the other three sides
    for (const s of [-1, 1]) { k.at(s * w2, -D / 2, s * PI / 2); const o = []; const m = floor((D - 1) / 3.1); for (let i = 0; i < m; i++) { const c = -D / 2 + (i + .75) * (D / m) - .1, small = (i + f) % 3 === 1; o.push(small ? [c - .32, c + .32, y + 1.45, y + 2.3] : [c - .62, c + .62, y + .85, y + 2.3]); } wallRun(k, -D / 2 + (s > 0 ? 0 : 0), D / 2, y, y1, 0, o, wa, 0, { lo }); for (const [p, q, , h] of o) k.span(p - .15, q + .15, h + .03, h + .1, 0, .42, tr, MT.conc); }
    k.at(0, -D, PI); { const o = [[-w2 + .7, -w2 + 2.1, y + .85, y + 2.3], [w2 - 2, w2 - .8, y + .85, y + 2.3]]; wallRun(k, -w2, w2, y, y1, 0, o, wa, 0, { lo }); for (const [p, q, , h] of o) k.span(p - .15, q + .15, h + .03, h + .1, 0, .42, tr, MT.conc); } k.at(0, 0, 0);
    if (!lo) { k.box(sd * (-w2 - .2), y + .1, -D * .62, .34, .62, .86, '#e7e7e4', MT.conc); k.box(sd * (-w2 - .385), y + .16, -D * .62, .02, .5, .5, '#6e7275', MT.metal); } // outdoor unit
    if (f) { // balcony
      const r0 = a + .02, r1 = S.frame ? b + .02 : b, sl = S.frame ? .22 : .16; sp(r0, r1, y - sl, y, -.02, B, tr, S.frame === 2 ? MT.conc : 0); sp(r0 + .05, r1 - .05, y, y + .02, 0, B - .05, '#b9aea0', MT.tile); if (!lo) for (const x of [.3, .7]) k.box(sd * (r0 + (r1 - r0) * x), y - sl - .012, B * .55, .16, .016, .16, '#fff4dc', MT.lamp);
      const [p, q] = X(r0 + (S.frame ? .24 : .03), r1 - (S.frame ? .24 : .03)); railRun(k, p, q, y, B - .02, S.rail, tr, lo); if (!S.frame) railSide(k, W, sd * (r0 + .03), 0, B - .06, y, S.rail, tr, lo), 0;
      green.push([sd * (r0 + .5), y + .32, B * .45, .5]); if (!lo) k.box(sd * (r0 + .5), y + .02, B * .45, .36, .34, .36, '#d8d2c6', MT.conc); if (v % 2 && !lo) { const c = sd * (r1 - .55); k.box(c, y + .4, B * .5, .5, .05, .5, wd, MT.wood); k.box(c, y + .42, B * .5 - .24, .5, .5, .05, wd, MT.wood); for (const e of [-.2, .2]) k.box(c + e, y + .02, B * .5, .05, .4, .44, FR, MT.metal); }
      if (!S.frame || last) { const c = S.cor ? .25 : 0; if (last && !S.frame) sp(a - .05, b + .05, y1 - .14, y1, 0, B + c, tr, MT.conc); } } }
  // a frame drawn round all the balconies
  if (S.frame) { const f0 = 1, y = yF(f0) - .22, y1 = top + .16, c = S.frame === 2 ? S.tc === '#414447' ? '#414447' : tr : wa, a = -w2, b = tx + .04; sp(a, a + .24, y, y1, 0, B + .12, c, 0); sp(b - .24, b, y, y1, 0, B + .12, c, 0); sp(a, b, y1 - .24, y1, 0, B + .12, c, 0); sp(a, b, y, y + .24, B - .0, B + .12, c, 0); if (S.frame === 2) sp(a + .24, b - .24, y1 - .27, y1 - .24, .02, B + .1, wd, MT.wood); }
  // porch over the front door
  if (!st) { sp(tx - .1, w2 + .05, yF(1) - .5, yF(1) - .34, .2, 1.5, S.frame === 2 ? '#414447' : tr, MT.conc); sp(tx - .02, w2 - .03, yF(1) - .52, yF(1) - .5, .32, 1.44, wd, MT.wood); sp(tx + .1, w2 - .1, .14, .28, .3, 1.15, '#b9b1a5', MT.stone); sp(tx + .1, w2 - .1, 0, .14, .3, 1.5, '#b9b1a5', MT.stone); k.box(sd * (tx + .14), 2.1, .34, .1, .3, .08, '#ffe7bd', MT.lamp); green.push([sd * (w2 - .3), .5, .75, .6]); if (!lo) k.box(sd * (w2 - .3), .28, .6, .34, .36, .34, '#5a554f', MT.conc); }
  // roof: tiles, a wall all round with its coping, the stair cabin, tank, panels and a pergola
  const t = top, ph = 1.0, mz = -D * .3, mD = D * .3; k.box(0, t - .02, -D / 2, W - .1, .06, D - .1, '#c3b8a6', MT.tile); for (const s of [-1, 1]) { k.span(s > 0 ? w2 - .14 : -w2, s > 0 ? w2 : -w2 + .14, t, t + ph, -D, 0, wa); k.span(s > 0 ? w2 - .18 : -w2 - .04, s > 0 ? w2 + .04 : -w2 + .18, t + ph, t + ph + .06, -D - .04, .04, tr, MT.conc); } k.span(-w2, w2, t, t + ph, -D, -D + .14, wa); k.span(-w2 - .04, w2 + .04, t + ph, t + ph + .06, -D - .04, -D + .18, tr, MT.conc);
  if (S.frame) { k.span(-w2, w2, t, t + .35, -.14, 0, wa); const [p, q] = X(-w2, tx); railRun(k, p, q, t + .35 - .3, -.02, S.rail === 'wall' ? 'bars' : S.rail, tr, lo); } else { k.span(-w2, w2, t, t + ph, -.14, 0, wa); k.span(-w2 - .04, w2 + .04, t + ph, t + ph + .06, -.18, .04, tr, MT.conc); }
  sp(tx, w2, t, t + 2.75, -.14, .3, S.tc, S.tw); sp(tx, tx + .2, t, t + 2.75, mz - mD, -.1, S.tw ? wa : S.tc, 0); sp(w2 - .2, w2, t, t + 2.75, mz - mD, -.1, wa, 0); { const o = k.o; k.at(0, mz - mD, PI); wallRun(k, ...(sd > 0 ? [-w2, -tx] : [tx, w2]), t, t + 2.75, 0, [[sd > 0 ? -w2 + .5 : w2 - 1.4, sd > 0 ? -w2 + 1.4 : w2 - .5, t + .05, t + 2.1, 'door']], wa, 0, { lo }); k.at(0, 0, 0); } sp(tx - .15, w2 + .12, t + 2.75, t + 2.9, mz - mD - .2, .42, tr, MT.conc);
  { const x = sd * (-w2 * .55), z = -D + 1.1; k.box(x, t + .05, z, 1.5, .5, 1.25, '#bdb6a9', MT.conc); k.drum(x, t + .55, z, .55, .55, .95, v % 2 ? '#e9e9e4' : '#25282b', lo ? 8 : 18, 0); k.drum(x, t + 1.5, z, .55, .2, .16, v % 2 ? '#dcdcd6' : '#1e2124', lo ? 8 : 18, 0); k.drum(x, t + 1.66, z, .2, .2, .07, '#1b1d20', 10, 0); }
  if (v % 3 !== 1) for (let i = 0; i < 3; i++) { const x = sd * (-w2 + .95 + i * 1.08), z = -D * .56; k.quad([x - .5, t + .35, z + .8], [x + .5, t + .35, z + .8], [x + .5, t + .95, z - .75], [x - .5, t + .95, z - .75], '#15233f', MT.gloss); k.box(x, t + .05, z - .7, .9, .88, .04, '#9aa0a5', MT.metal); k.box(x, t + .05, z + .74, .9, .3, .04, '#9aa0a5', MT.metal); }
  if (v % 3 !== 2) { const x0 = -w2 + .45, x1 = tx - .5, z0 = -D * .3, z1 = -.5, py = t + 2.35; for (const x of [x0, x1]) for (const z of [z0, z1]) k.box(sd * x, t, z, .12, 2.35, .12, v === 0 ? '#3a3c3f' : wd, v === 0 ? MT.metal : MT.wood); for (const z of [z0, z1]) sp(x0 - .2, x1 + .2, py, py + .14, z - .05, z + .05, v === 0 ? '#3a3c3f' : wd, v === 0 ? MT.metal : MT.wood); for (let x = x0 - .1; x < x1 + .15; x += lo ? .5 : .26) sp(x, x + .05, py + .14, py + .26, z0 - .25, z1 + .25, v === 0 ? '#3a3c3f' : wd, v === 0 ? MT.metal : MT.wood); if (!lo) { k.box(sd * (x0 + 1.1), t + .04, (z0 + z1) / 2, 1.5, .38, .6, wd, MT.wood); k.box(sd * (x0 + 1.1), t + .42, (z0 + z1) / 2, 1.44, .14, .56, '#e7e2d6', 0); } }
  for (let i = 0; i < 4; i++) { const x = -w2 + .6 + i * (W * .15); green.push([sd * x, t + .34, -.48, .5]); } sp(-w2 + .3, -w2 + .8 + W * .47, t + .04, t + .38, -.68, -.28, '#a8a095', MT.conc);
  return green; }

// what stands in front of a home: low wall, gate, paved drive, a strip of lawn. dz: how far the road is
export function frontYard(k, W, dz, pal, v = 0, oz = 0) { const S = LOOK[v % LOOK.length], [wa, , wd, tr] = pal, sd = v % 2 ? -1 : 1, w2 = W / 2, X = (a, b) => sd > 0 ? [a, b] : [-b, -a], sp = (a, b, y0, y1, z0, z1, c, m) => { const [p, q] = X(a, b); k.span(p, q, y0, y1, z0, z1, c, m); }, g0 = -w2 + .25, g1 = g0 + W * .44, h = 1.25, green = []; k.at(0, oz, 0);
  k.span(-w2, w2, 0, .1, .05, dz, '#b3a899', MT.tile); sp(g1 + .2, w2 - 1.9, .1, .16, .25, dz - .25, '#577a36', MT.leaf);
  sp(g1 + .15, w2 - 1.45, .05, h, dz - .18, dz, wa); sp(g1 + .1, w2 - 1.4, h, h + .07, dz - .23, dz + .05, tr, MT.conc); for (const x of [g0 - .25, g1 + .15, w2 - 1.45, w2 - .22]) { sp(x, x + .28, .05, h + .35, dz - .24, dz + .04, S.tc, S.tw); k.box(sd * (x + .14), h + .35, dz - .1, .2, .2, .2, '#ffe7bd', MT.lamp); }
  for (const [a, b] of [[g0 + .05, g1 + .12], [w2 - 1.15, w2 - .24]]) { for (const y of [.18, h - .05]) sp(a, b, y, y + .06, dz - .13, dz - .07, FR, MT.metal); for (let y = .3; y < h - .1; y += .13) sp(a, b, y, y + .085, dz - .12, dz - .09, v % 3 ? wd : '#3a3d40', v % 3 ? MT.wood : MT.metal); sp(a, a + .06, .12, h, dz - .13, dz - .07, FR, MT.metal); sp(b - .06, b, .12, h, dz - .13, dz - .07, FR, MT.metal); }
  for (const s of [-1, 1]) k.span(s > 0 ? w2 - .12 : -w2, s > 0 ? w2 : -w2 + .12, 0, h, .05, dz - .1, wa);
  for (let x = g1 + .55; x < w2 - 1.9; x += .55) green.push([sd * x, .12, dz - .55, .62]); green.push([sd * (w2 - 2.3), .12, .8, 1]); k.at(0, 0, 0); return green; }
