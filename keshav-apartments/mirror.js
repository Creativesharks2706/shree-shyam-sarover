// Real mirrors. Only the one you are looking at is drawn, at a modest size, and the visitor can see themselves in it.
import * as THREE from 'three';
const V = () => new THREE.Vector3();
// every flat piece of looking-glass in a mesh becomes one pane, set a hair in front of it
export function panes(geo, room) {
  const p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count, m = new Map(), a = V(), b = V(), c = V(), e = V(), f = V(), q = i => ix ? ix.getX(i) : i;
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, q(i)); b.fromBufferAttribute(p, q(i + 1)); c.fromBufferAttribute(p, q(i + 2)); e.subVectors(b, a); f.subVectors(c, a); e.cross(f); const s = e.length() / 2; if (s < .01) continue; e.normalize(); if (Math.abs(e.y) > .3) continue;
    const k = [e.x, e.z].map(v => Math.round(v * 10)).join() + '|' + Math.round(e.dot(a) * 50), g = m.get(k) || {n: e.clone(), s: 0, box: new THREE.Box3()}; g.s += s; for (const v of [a, b, c]) g.box.expandByPoint(v); m.set(k, g); }
  return [...m.values()].filter(g => g.s > .25).map(g => { const c = g.box.getCenter(V()), z = g.box.getSize(V()), w = Math.abs(g.n.x) > .5 ? z.z : z.x; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, z.y), glass()); o.position.copy(c).addScaledVector(g.n, .006); o.rotation.y = Math.atan2(g.n.x, g.n.z); o.userData = {kind: 'M', mk: 'pane', room, w, h: z.y}; return o; });
}
const rt = {t: {value: null}, m: {value: new THREE.Matrix4()}};
function glass() { return new THREE.ShaderMaterial({uniforms: {t: rt.t, m: rt.m, on: {value: 0}}, vertexShader: 'uniform mat4 m; varying vec4 u; varying vec2 q; void main(){ q = uv; u = m * modelMatrix * vec4( position, 1. ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
  fragmentShader: 'uniform sampler2D t; uniform float on; varying vec4 u; varying vec2 q; void main(){ vec3 c = on > .5 ? texture2DProj( t, u ).rgb * .94 : mix( vec3( .30, .31, .31 ), vec3( .52, .53, .52 ), q.y * .6 + q.x * .4 ); gl_FragColor = vec4( c, 1. );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}); }
export function makeMirrors({renderer, scene, cam, touch}) {
  let T = null, tick = 0, last = null; const vc = new THREE.PerspectiveCamera(), fr = new THREE.Frustum(), pv = new THREE.Matrix4(), N = V(), C = V(), D = V(), E = V(), L = V(), pl = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4(), box = new THREE.Box3(), R = new THREE.Matrix4();
  return {
    update(list, here, {before, after}) {
      let best = null, bs = 1e9; fr.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      for (const o of list) { o.material.uniforms.on.value = 0; if (!o.parent?.visible) continue; C.setFromMatrixPosition(o.matrixWorld); N.set(0, 0, 1).transformDirection(o.matrixWorld); D.subVectors(cam.position, C); const d = D.length(), near = o.userData.room === here; if (D.dot(N) < .04 || d > (near ? 9 : 4.2)) continue; if (!fr.intersectsBox(box.setFromObject(o))) continue; const s = d + (near ? 0 : 20); if (s < bs) { bs = s; best = o; } }
      if (!best) { last = null; return; } best.material.uniforms.on.value = 1; if (best === last && ++tick % 2) return; last = best;
      T ||= new THREE.WebGLRenderTarget(touch ? 640 : 1100, touch ? 640 : 1100, {type: THREE.HalfFloatType, samples: touch ? 0 : 4}); rt.t.value = T.texture;
      C.setFromMatrixPosition(best.matrixWorld); N.set(0, 0, 1).transformDirection(best.matrixWorld); D.subVectors(C, cam.position).reflect(N).negate().add(C);
      R.extractRotation(cam.matrixWorld); L.set(0, 0, -1).applyMatrix4(R).add(cam.position); E.subVectors(C, L).reflect(N).negate().add(C); vc.position.copy(D); vc.up.set(0, 1, 0).applyMatrix4(R).reflect(N); vc.lookAt(E); vc.near = cam.near; vc.far = cam.far; vc.updateMatrixWorld(); vc.projectionMatrix.copy(cam.projectionMatrix);
      rt.m.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
      pl.setFromNormalAndCoplanarPoint(N, C).applyMatrix4(vc.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const P = vc.projectionMatrix.elements; q.set((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w; vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
      best.visible = false; rt.t.value = null; before(); const was = renderer.getRenderTarget(); renderer.setRenderTarget(T); renderer.clear(); renderer.render(scene, vc); renderer.setRenderTarget(was); after(); rt.t.value = T.texture; best.visible = true;
    }
  };
}
