{
const $=s=>document.querySelector(s),cv=$('#gl'),gl=cv.getContext('webgl',{antialias:false,preserveDrawingBuffer:true}),PI=Math.PI,R=PI/180;
const mode=()=>S.night?'n':'d';
const S={night:false,node:null,yaw:0,pitch:-4,fov:innerWidth>innerHeight?98:88,orb:0,vorb:0,b:'B2',f:30,fade:1,tour:0,spin:true};
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
/* ---------- drawing: one full-screen quad, either an orbit photo pair or a 360 pair */
const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
const P=gl.createProgram();gl.attachShader(P,sh(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}'));
gl.attachShader(P,sh(gl.FRAGMENT_SHADER,`precision highp float;varying vec2 q;uniform sampler2D A,B;uniform float k,asp,tf,pano,za,sh;uniform vec2 ya,cov;
vec2 eq(float z){vec3 d=normalize(vec3(q.x*tf*asp*z,1.,q.y*tf*z));float c=cos(ya.y),s=sin(ya.y);d=vec3(d.x,d.y*c-d.z*s,d.y*s+d.z*c);float a=ya.x-atan(d.x,d.y);return vec2(fract(.5-a/6.2831853),.5-asin(clamp(d.z,-1.,1.))/3.14159265);}
void main(){vec3 c;if(pano>.5){c=mix(texture2D(A,eq(za)).rgb,texture2D(B,eq(1.)).rgb,k);}else{vec2 u=vec2(.5)+vec2(q.x,-q.y+sh)*.5*cov;u.y=clamp(u.y,0.,1.);c=mix(texture2D(A,u).rgb,texture2D(B,u).rgb,k);}gl_FragColor=vec4(c,1.);}`));
gl.linkProgram(P);gl.useProgram(P);const bf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(P,0,'p');gl.vertexAttribPointer(gl.getAttribLocation(P,'p'),2,gl.FLOAT,false,0,0);
const U={};for(const n of['A','B','k','asp','tf','pano','za','ya','cov','sh'])U[n]=gl.getUniformLocation(P,n);gl.uniform1i(U.A,0);gl.uniform1i(U.B,1);
const maxT=gl.getParameter(gl.MAX_TEXTURE_SIZE);
function texOf(im){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);let s=im;if(im.width>maxT){s=document.createElement('canvas');s.width=maxT;s.height=maxT*im.height/im.width|0;s.getContext('2d').drawImage(im,0,0,s.width,s.height)}
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,s);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);return t}
const cache=new Map();let order=[];
function load(name){if(cache.has(name))return cache.get(name).p;const e={};e.p=new Promise((ok,no)=>{const im=new Image;im.onload=()=>{e.img=im;ok(e)};im.onerror=()=>{cache.delete(name);no(new Error(name))};im.src='v/'+name+'.webp'});cache.set(name,e);return e.p}
function tex(e,name){if(!e.t){e.t=texOf(e.img);if(name[0]!=='o'||!/^o\d/.test(name)){order=order.filter(x=>x!==name);order.push(name);if(order.length>5){const d=cache.get(order.shift());if(d&&d.t){gl.deleteTexture(d.t);d.t=null}}}}return e.t}
let cur=null,prev=null,dirty=true,W=1,H=1;
function size(){const r=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*r;cv.height=H*r;gl.viewport(0,0,cv.width,cv.height);dirty=true}
addEventListener('resize',size);
const cover=()=>{const a=W/H,i=16/9;return a>i?[1,i/a]:[a/i,1]};
const fr=i=>'o'+String(((i%ORBIT.n)+ORBIT.n)%ORBIT.n).padStart(2,'0')+'_'+mode();
function draw(){
  const asp=W/H,tf=Math.tan(S.fov*R/2)/(asp>1?asp:1);
  gl.uniform1f(U.asp,asp);gl.uniform1f(U.pano,S.node?1:0);
  if(S.node){if(!cur)return;const b=tex(cur.e,cur.n),a=prev&&prev.e.img?tex(prev.e,prev.n):b;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,a);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,b);
    gl.uniform1f(U.tf,tf);gl.uniform1f(U.k,S.fade);gl.uniform1f(U.za,prev&&prev.move?1-.3*S.fade:1);gl.uniform2f(U.ya,S.yaw*R,S.pitch*R)}
  else{const i=Math.floor(S.orb),f=S.orb-i;let a=cache.get(fr(i)),b=cache.get(fr(i+1));if(!a?.img)a=b;if(!b?.img)b=a;if(!a?.img)return;const c=cover();
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex(a,'o00'));gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex(b,'o00'));const z=f<.5?2*f*f:1-2*(1-f)*(1-f);gl.uniform1f(U.sh,lift());gl.uniform1f(U.k,z);gl.uniform2f(U.cov,c[0]*zoom,c[1]*zoom)}
  gl.drawArrays(gl.TRIANGLES,0,3)}
let zoom=1;
const lift=()=>W<=720?.0:0;
/* ---------- orbit camera maths, same camera as the renders */
function proj(p){const a=2*PI*S.orb/ORBIT.n+ORBIT.a0,t=ORBIT.t,c=[t[0]+ORBIT.r*Math.cos(a),t[1]+ORBIT.r*Math.sin(a),ORBIT.z],v=(x,y)=>[x[0]-y[0],x[1]-y[1],x[2]-y[2]],n=x=>{const l=Math.hypot(...x);return x.map(q=>q/l)},X=(x,y)=>[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]],D=(x,y)=>x[0]*y[0]+x[1]*y[1]+x[2]*y[2];
  const f=n(v(t,c)),r=n(X(f,[0,0,1])),u=X(r,f),d=v(p,c),z=D(d,f),k=Math.tan(ORBIT.fov*R/2),cv_=cover();return[(D(d,r)/z/k/(cv_[0]*zoom)+1)*W/2,(1-D(d,u)/z/k*16/9/(cv_[1]*zoom))*H/2,z]}
function outline(){const o=$('#ov');if(S.node||!S.b||S.orb%1&&Math.abs(S.orb-Math.round(S.orb))>.04){o.innerHTML='';return}
  const z=28+(S.f-1)*3.5,T=TOWERS[S.b],lo=T.map(p=>proj([...p,z])),hi=T.map(p=>proj([...p,z+3.1]));
  const a=2*PI*S.orb/ORBIT.n+ORBIT.a0,cx=ORBIT.t[0]+ORBIT.r*Math.cos(a),cy=ORBIT.t[1]+ORBIT.r*Math.sin(a);let d='';
  T.forEach((p,i)=>{const j=(i+1)%T.length,q=T[j],nx=q[1]-p[1],ny=p[0]-q[0],ar=T.reduce((s,m,k)=>{const w=T[(k+1)%T.length];return s+m[0]*w[1]-w[0]*m[1]},0),s=Math.sign(ar);if((nx*(cx-p[0])+ny*(cy-p[1]))*s>0)d+=`M${lo[i][0]} ${lo[i][1]}L${lo[j][0]} ${lo[j][1]}L${hi[j][0]} ${hi[j][1]}L${hi[i][0]} ${hi[i][1]}Z`});
  o.innerHTML=`<path d="${d}" style="stroke:none"/>`}
/* ---------- panels */
const btn=(t,fn,cur)=>{const b=document.createElement('button');b.textContent=t;b.onclick=fn;if(cur)b.setAttribute('aria-current','true');return b};
function nav(){const n=$('#nav');n.textContent='';const g=S.node&&NODES[S.node][1];
  n.append(btn('Building',()=>{stop();home()},!S.node),btn('Watch film',openFilm));
  for(const[t,id]of[['Lobby','lobby'],['Lift lobby','lift'],['1 bedroom flat','1-living'],['3 bedroom flat','3-living'],['Pool deck','deck'],['Rooftop','roof'],['Marina','jetty']])n.append(btn(t,()=>{stop();go(id)},S.node===id||(id[1]==='-'&&g===id[0])||(id==='lobby'&&S.node==='lobby2')));
  n.querySelector('[aria-current]')?.scrollIntoView({inline:'center',block:'nearest'})}
function panel(){const p=$('#panel');p.textContent='';document.body.classList.toggle('walk',!!S.node);
  if(S.node){if(S.node==='lift'){document.body.classList.remove('walk');p.innerHTML='<h2>Choose a stop</h2>';const r=document.createElement('div');r.className='row';for(const[t,i]of[['1 bedroom flat','1-living'],['3 bedroom flat','3-living'],['Pool deck','deck'],['Rooftop','roof']])r.append(btn(t,()=>{stop();go(i)}));p.append(r)}return}
  const q=floorInfo(S.b,S.f);p.innerHTML=`<h2>Floor <span id="fn">${S.f}</span></h2><dl><dt>Flats</dt><dd id="fu"></dd><dt>Types</dt><dd id="ft"></dd></dl><div class="row" id="tw"></div><label for="fl">Move up and down the 40 floors</label><input id="fl" type="range" min="1" max="40" value="${S.f}"><div id="ty"><h2 style="margin-top:16px">Flats</h2></div>`;
  const up=()=>{const q=floorInfo(S.b,S.f);$('#fn').textContent=S.f;$('#fu').textContent=q.u;$('#ft').textContent=q.t;outline()};up();
  $('#fl').oninput=e=>{S.f=+e.target.value;S.spin=false;S.orb=Math.round(S.orb);dirty=true;up()};
  for(const[b,t]of[['B2','Oceanz 2'],['B1','Oceanz 1']])$('#tw').append(btn(t,()=>{S.b=b;S.spin=false;S.orb=Math.round(S.orb);dirty=true;panel()},S.b===b));
  const d=document.createElement('dl');for(const[t,a,id]of TYPES){const x=document.createElement('dt'),y=document.createElement('dd');x.textContent=t;y.textContent=a;d.append(x,y)}$('#ty').append(d);
  const r=document.createElement('div');r.className='row';r.append(btn('Walk 1 bedroom',()=>{stop();go('1-living')}),btn('Walk 3 bedroom',()=>{stop();go('3-living')}));$('#ty').append(r)}
function map(){const m=$('#map'),g=S.node&&NODES[S.node][1],p=PLANS[g];m.hidden=!p;if(!p)return;const im=m.querySelector('img');if(!im.src.endsWith('plan'+g+'.webp'))im.src='v/plan'+g+'.webp';
  const s=m.querySelector('svg');s.setAttribute('viewBox',`0 0 ${p.w} ${p.h}`);const k=Math.max(p.w,p.h)/p.s,X=q=>[(q[0]-p.c[0])*k+p.w/2,(p.c[1]-q[1])*k+p.h/2];s.textContent='';const ns='http://www.w3.org/2000/svg',w=document.createElementNS(ns,'path');w.id='cone';s.append(w);
  for(const i in NODES)if(NODES[i][1]===g){let q=X(NODES[i][2]);if(i==='3-master'&&g==='3')q=[30,p.h/2];const c=document.createElementNS(ns,'circle');c.setAttribute('cx',q[0]);c.setAttribute('cy',q[1]);c.setAttribute('r',p.h>p.w?38:30);if(i===S.node){c.setAttribute('class','on');w.dataset.p=q}c.onclick=()=>{stop();go(i)};s.append(c)}cone()}
function cone(){const w=$('#cone');if(!w?.dataset.p)return;const[x,y]=w.dataset.p.split(',').map(Number),l=w.ownerSVGElement.viewBox.baseVal.height>w.ownerSVGElement.viewBox.baseVal.width?210:170,a=-S.yaw*R;w.setAttribute('d',`M${x} ${y}L${x+Math.cos(a-.5)*l} ${y+Math.sin(a-.5)*l}A${l} ${l} 0 0 1 ${x+Math.cos(a+.5)*l} ${y+Math.sin(a+.5)*l}Z`)}
let spots=[];
function mkSpots(){const b=$('#spots');b.textContent='';spots=[];if(!S.node)return;const n=NODES[S.node];for(const t of n[5]){const q=TOWARD[S.node+'>'+t]||NODES[t][2],d=[q[0]-n[2][0],q[1]-n[2][1]],e=document.createElement('button');e.className='spot';e.innerHTML='<i></i><span></span>';e.lastChild.textContent=NODES[t][0];e.onclick=()=>{stop();go(t)};b.append(e);const l=Math.hypot(...d);spots.push({e,az:Math.atan2(d[1],d[0]),el:-Math.atan2(n[3]-.25,Math.min(l,4.2))})}}
function place(){if(!S.node)return;const asp=W/H,tf=Math.tan(S.fov*R/2)/(asp>1?asp:1),c=Math.cos(S.pitch*R),s=Math.sin(S.pitch*R);for(const o of spots){const a=S.yaw*R-o.az,x=Math.cos(o.el)*Math.sin(a),y0=Math.cos(o.el)*Math.cos(a),z0=Math.sin(o.el),y=y0*c+z0*s,z=-y0*s+z0*c,v=y>.12&&S.fade>.95;o.e.style.visibility=v?'visible':'hidden';if(v)o.e.style.transform=`translate(${(x/y/tf/asp+1)*W/2}px,${(1-z/y/tf)*H/2}px) translate(-50%,-29px)`}}
/* ---------- moving about */
let job=0;
async function go(id,keep){const j=++job,N=NODES[id];$('#where').textContent='Opening '+N[0].toLowerCase();let e;try{e=await load(id+'_'+mode())}catch(x){$('#where').textContent='This view did not load. Check the connection and try again.';return}if(j!==job)return;
  const from=S.node;prev=cur&&from?{...cur,move:!keep}:null;cur={e,n:id+'_'+mode()};const same=from&&NODES[from][1]===N[1]&&N[1]!=='c';S.node=id;if(!keep){S.turn=null;if(!same||reduce){S.yaw=N[4];S.pitch=-4}else if(!S.tour)S.turn=N[4]}S.fade=prev&&!reduce?0:1;
  const g={1:'1 bedroom flat',3:'3 bedroom flat',c:'Oceanz'}[N[1]];$('#where').textContent=g+', '+N[0].toLowerCase();location.hash=id;$('#ov').innerHTML='';mkSpots();nav();panel();map();dirty=true;for(const t of N[5])load(t+'_'+mode()).catch(()=>{})}
function home(){job++;S.node=null;cur=prev=null;$('#where').textContent='Dubai Maritime City';history.replaceState(null,'',location.pathname+location.search);mkSpots();nav();panel();map();orbitLoad();dirty=true}
async function orbitLoad(first){let n=0;const a=[...Array(ORBIT.n).keys()],l=i=>load(fr(i)).then(()=>{n++;dirty=true;if(first){$('#load em').style.width=100*n/ORBIT.n+'%';$('#pct').textContent=`Loading the building, ${n} of ${ORBIT.n} views`;if(n===6)$('#load').classList.add('off')}},()=>{});
  await l(Math.round(S.orb));for(let k=0;k<a.length;k+=6)await Promise.all(a.slice(k,k+6).map(l));$('#load').classList.add('off')}
$('#day').onclick=()=>{S.night=!S.night;$('#day').textContent=S.night?'Day':'Night';if(S.node)go(S.node,1);else orbitLoad();dirty=true};
$('#full').onclick=()=>{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().catch(()=>{})};
/* guided tour: turn slowly in each place, then walk on */
const TOUR=['jetty','lobby','lobby2','lift','1-living','1-kitchen','1-bed','1-bath','1-balcony','3-living','3-kitchen','3-pool','3-master','deck','roof'];
function stop(){S.tour=0;$('#tour').textContent='Guided tour';$('#tour').setAttribute('aria-pressed','false')}
$('#tour').onclick=()=>{if(S.tour){stop();return}S.tour=1;S.ti=-1;S.tt=0;$('#tour').textContent='Stop tour';$('#tour').setAttribute('aria-pressed','true')};
const film=$('#film'),vid=film.querySelector('video');function openFilm(){stop();film.showModal();vid.play().catch(()=>{})}
$('#fx').onclick=()=>film.close();film.onclose=()=>vid.pause();film.onclick=e=>{if(e.target===film)film.close()};
/* input */
const pts=new Map();let drag=0,sx=0,sy=0,pd=0,vy=0;
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);drag=0;S.turn=null;sx=e.clientX;sy=e.clientY;vy=0;S.spin=false};
cv.onpointermove=e=>{if(!pts.has(e.pointerId))return;const o=pts.get(e.pointerId),dx=e.clientX-o[0],dy=e.clientY-o[1];pts.set(e.pointerId,[e.clientX,e.clientY]);
  if(pts.size===2){const[a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pd)zoomBy(pd/d);pd=d;drag=99;return}
  drag+=Math.abs(dx)+Math.abs(dy);if(drag>6)stop();if(S.node){const k=S.fov/Math.max(W,H)*1.15;S.yaw+=dx*k;S.pitch=Math.max(-80,Math.min(80,S.pitch+dy*k));vy=dx*k}else{S.orb-=dx/(W/14);vy=-dx/(W/14);$('#ov').innerHTML=''}dirty=true};
cv.onpointerup=cv.onpointercancel=e=>{pts.delete(e.pointerId);pd=0;if(drag<6&&!S.node)pick(e.clientX,e.clientY)};
function zoomBy(f){if(S.node)S.fov=Math.max(38,Math.min(112,S.fov*f));else{zoom=Math.max(.45,Math.min(1,zoom*f));outline()}dirty=true}
cv.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(e.deltaY*.0012))},{passive:false});
function pick(x,y){S.orb=Math.round(S.orb);let best=null;const a=2*PI*S.orb/ORBIT.n+ORBIT.a0;for(const b in TOWERS)for(let f=1;f<=40;f++){let l=1e9,r=-1e9,t=1e9,m=-1e9,z=1e9;for(const p of TOWERS[b]){const q=proj([...p,28+(f-.5)*3.5]);l=Math.min(l,q[0]);r=Math.max(r,q[0]);if(q[2]<z){z=q[2];t=q[1]}}if(x>l&&x<r){const d=Math.abs(y-t);if(d<9&&(!best||z<best.z-8||(best.b===b&&d<best.d)))best={b,f,d,z}}}if(best){S.b=best.b;S.f=best.f;panel()}dirty=true}
addEventListener('keydown',e=>{if(/INPUT|BUTTON/.test(e.target.tagName)&&e.key!=='Escape')return;const k={ArrowLeft:1,ArrowRight:-1}[e.key];if(k){stop();S.turn=null;S.spin=false;if(S.node)S.yaw+=k*6;else S.orb=Math.round(S.orb)-k;dirty=true;outline()}if(e.key==='ArrowUp'||e.key==='ArrowDown'){S.pitch=Math.max(-80,Math.min(80,S.pitch+(e.key==='ArrowUp'?5:-5)));dirty=true}if(e.key==='+')zoomBy(.9);if(e.key==='-')zoomBy(1.1);if(e.key==='Escape')stop()});
let last=0,settled=0;
function tick(t){const dt=Math.min(.05,(t-last)/1000);last=t;
  if(S.fade<1){S.fade=Math.min(1,S.fade+dt/.85);dirty=true}
  if(!pts.size&&Math.abs(vy)>.002){if(S.node)S.yaw+=vy;else S.orb+=vy;vy*=.92;dirty=true}
  else if(!pts.size&&!S.node&&!S.spin){const r=Math.round(S.orb);if(Math.abs(S.orb-r)>.002){S.orb+=(r-S.orb)*Math.min(1,dt*9);dirty=true;settled=0}else if(!settled){S.orb=r;settled=1;dirty=true}}
  if(!S.node&&S.spin&&!reduce){S.orb+=dt*.9;dirty=true}
  if(S.turn!=null&&S.node&&S.fade===1){const d=((S.turn-S.yaw)%360+540)%360-180,m=Math.sign(d)*Math.min(Math.abs(d),dt*Math.min(75,8+Math.abs(d)*1.6));S.yaw+=m;dirty=true;if(Math.abs(d)<.3)S.turn=null}
  if(S.tour){S.tt-=dt;if(S.node&&S.fade===1&&!reduce){S.yaw-=dt*13;dirty=true}if(S.tt<=0){S.ti=(S.ti+1)%TOUR.length;S.tt=11;go(TOUR[S.ti]).then(()=>{const n=NODES[S.node];if(n){S.yaw=n[4]+55;dirty=true}})}}
  if(dirty){dirty=false;draw();place();cone();if(!S.node)S.spin?$('#ov').innerHTML='':outline()}requestAnimationFrame(tick)}
size();nav();panel();const h=location.hash.slice(1);if(NODES[h])go(h).then(()=>$('#load').classList.add('off'));else orbitLoad(1);
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(NODES[h]&&h!==S.node)go(h)});
self.__S=S;requestAnimationFrame(tick);
}
