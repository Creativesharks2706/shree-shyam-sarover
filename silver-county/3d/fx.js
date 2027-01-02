// The last step of every picture: soft contact shading in corners, under ledges and below plants, worked out from depth.
import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export function finish(R, { half = false, samples = 4, n = 14 } = {}) {
  const sz = new T.Vector2(), mk = (o = {}) => new T.WebGLRenderTarget(4, 4, { depthBuffer: false, ...o });
  const main = mk({ depthBuffer: true, samples, colorSpace: T.SRGBColorSpace, generateMipmaps: false }); main.texture.colorSpace = T.SRGBColorSpace; main.texture.internalFormat = 'RGBA8'; main.isXRRenderTarget = true; // tone mapped straight into the target, the way it would be on screen
  main.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType); const a = mk(), b = mk();
  const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', lin = 'uniform sampler2D tD;uniform float nr,fr;float Z(vec2 u){float d=texture2D(tD,u).r*2.-1.;return 2.*nr*fr/(fr+nr-d*(fr-nr));}';
  const ao = new T.ShaderMaterial({ uniforms: { tD: { value: null }, nr: { value: 1 }, fr: { value: 1 }, pj: { value: new T.Vector2() }, px: { value: new T.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: `varying vec2 v;uniform vec2 pj,px;${lin}
    vec3 P(vec2 u){float z=Z(u);return vec3((u*2.-1.)*pj*z,-z);}
    void main(){vec3 p=P(v);float z=-p.z;if(z>420.){gl_FragColor=vec4(1.);return;}
      vec3 a=P(v+vec2(px.x,0.))-p,b=p-P(v-vec2(px.x,0.)),c=P(v+vec2(0.,px.y))-p,d=p-P(v-vec2(0.,px.y));vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
      float r0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),R=clamp(z*.035,.55,4.5),s=0.,w=0.;
      for(int i=0;i<${n};i++){float k=(float(i)+r0)/${n}.,t=(float(i)*2.399963+r0*6.2831853);float rr=R*(.06+k*k*.94);vec2 o=vec2(cos(t),sin(t))*rr/(z*pj);o=clamp(o,-.22,.22);vec3 q=P(v+o)-p;float l=dot(q,q),h=max(0.,dot(q,N)-.012*z*.06-.01)/sqrt(l+1e-4);s+=h*smoothstep(R*1.7,R*.5,sqrt(l));w+=1.;}
      float A=1.-clamp(s/w*1.75,0.,.86);gl_FragColor=vec4(mix(A,1.,smoothstep(180.,420.,z)),0.,0.,1.);}` });
  const bl = new T.ShaderMaterial({ uniforms: { tA: { value: null }, tD: { value: null }, nr: { value: 1 }, fr: { value: 1 }, st: { value: new T.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: `varying vec2 v;uniform sampler2D tA;uniform vec2 st;${lin}void main(){float z=Z(v),s=0.,w=0.;for(int i=-3;i<=3;i++){vec2 u=v+st*float(i);float k=exp(-float(i*i)*.11)*max(0.,1.-abs(Z(u)-z)/(.02*z+.05));s+=texture2D(tA,u).r*k;w+=k;}gl_FragColor=vec4(s/max(w,1e-4),0.,0.,1.);}` });
  const out = new T.ShaderMaterial({ uniforms: { tM: { value: null }, tA: { value: null } }, vertexShader: vs, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: 'varying vec2 v;uniform sampler2D tM,tA;void main(){vec4 c=texture2D(tM,v);float a=texture2D(tA,v).r;c.rgb*=mix(vec3(.16,.15,.19),vec3(1.),a)*mix(1.,a,.15);vec2 q=v-.5;c.rgb*=1.-.22*smoothstep(.25,.95,dot(q,q)*2.);gl_FragColor=vec4(c.rgb,1.);}' });
  const fs = new FullScreenQuad(), run = (m, t) => { fs.material = m; R.setRenderTarget(t); fs.render(R); };
  return { on: true, main, a, out, run, render(scene, cam) { R.getDrawingBufferSize(sz); const W = sz.x, H = sz.y, w = half ? W >> 1 : W, h = half ? H >> 1 : H; if (main.width !== W || main.height !== H) main.setSize(W, H); if (a.width !== w || a.height !== h) { a.setSize(w, h); b.setSize(w, h); }
    const sh = R.shadowMap; R.setRenderTarget(main); R.clear(); R.render(scene, cam); for (const m of [ao, bl]) { m.uniforms.tD.value = main.depthTexture; m.uniforms.nr.value = cam.near; m.uniforms.fr.value = cam.far; }
    const e = cam.projectionMatrix.elements; ao.uniforms.pj.value.set(1 / e[0], 1 / e[5]); ao.uniforms.px.value.set(1 / W, 1 / H); run(ao, a); bl.uniforms.tA.value = a.texture; bl.uniforms.st.value.set(1.3 / w, 0); run(bl, b); bl.uniforms.tA.value = b.texture; bl.uniforms.st.value.set(0, 1.3 / h); run(bl, a); out.uniforms.tM.value = main.texture; out.uniforms.tA.value = a.texture; run(out, null); } };
}
