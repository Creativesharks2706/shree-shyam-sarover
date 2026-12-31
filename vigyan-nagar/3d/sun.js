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
// The sky for the sun view: the day sky with its clouds, turning to sunrise and sunset colours around the real sun
export function sunSky(scene, clouds) {
  const U = { map: { value: clouds }, sun: { value: V3(0, 1, 0) }, low: { value: 0 }, dusk: { value: 0 } }, m = new T.Mesh(new T.SphereGeometry(3000, 48, 32), new T.ShaderMaterial({ uniforms: U, side: T.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;uniform sampler2D map;uniform vec3 sun;uniform float low;uniform float dusk;
    void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);
      vec3 day=pow(textureLod(map,uv,0.).rgb,vec3(.4545));float cl=smoothstep(.6,.86,day.r)*smoothstep(.035,.12,d.y);
      vec2 a=normalize(d.xz+1e-5),b=normalize(sun.xz+1e-5);float side=pow(.5+.5*dot(a,b),2.2);
      vec3 hor=mix(vec3(.80,.62,.63),vec3(1.,.56,.20),side),mid=mix(vec3(.55,.56,.72),vec3(.98,.70,.46),side),top=vec3(.24,.36,.62);
      vec3 set=mix(mix(hor,mid,smoothstep(0.,.17,y)),top,smoothstep(.10,.72,y));set=mix(set,mix(vec3(.80,.62,.66),vec3(1.,.66,.40),side),cl*.75);
      vec3 nit=mix(mix(vec3(.36,.33,.47),vec3(.88,.45,.26),side),vec3(.10,.14,.30),smoothstep(0.,.5,y));nit=mix(nit,vec3(.30,.27,.40),cl*.5);
      vec3 c=mix(day,set,low);c=mix(c,nit,dusk);
      float r=acos(clamp(dot(d,sun),-1.,1.)),up=smoothstep(-.014,.002,d.y);vec3 g=mix(vec3(1.,.95,.82),vec3(1.,.55,.18),low);
      c+=g*(exp(-r*r*900.)*.55+exp(-r*8.)*mix(.30,.42,low))*(1.-dusk*.75);
      float disc=smoothstep(.0245,.0195,r)*up;c=mix(c,mix(vec3(1.,.99,.93),mix(mix(vec3(1.,.60,.22),vec3(1.,.88,.50),clamp((d.y-sun.y)*22.+.5,0.,1.)),vec3(1.,.97,.80),smoothstep(.02,.12,sun.y)),low),disc);
      gl_FragColor=vec4(min(c,1.),1.);}` }));
  m.renderOrder = -10; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, set(v, low, dusk) { U.sun.value.copy(v); U.low.value = low; U.dusk.value = dusk; } };
}
