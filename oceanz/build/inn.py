from lib import *
import numpy as np
H=3.0
# ---------------- materials
gold=lambda:plain('gold',(.83,.56,.22),.2,1);goldb=lambda:plain('goldb',(.72,.47,.19),.32,1);bronze=lambda:plain('bronze',(.30,.19,.12),.3,1)
ivory=lambda:plain('ivory',(.78,.74,.67),.42);paint=lambda:plain('paint',(.80,.77,.71),.7);ceil=lambda:plain('ceil',(.86,.85,.82),.85)
blk=lambda:plain('blk',(.015,.015,.017),.25,coat=.3);chrome=lambda:plain('chrome',(.85,.85,.86),.08,1);porc=lambda:plain('porc',(.9,.9,.89),.08,coat=1.)
mirror=lambda:plain('mirror',(.93,.94,.94),.005,1);alu=lambda:plain('alu',(.06,.065,.07),.35,.7)
walnut=lambda:tex('walnut','black_walnut_veneer_01',1.4,coat=.35,rough=.35,bump=.15)
teal=lambda:velvet('teal',(.006,.105,.135));navy=lambda:velvet('navy',(.012,.035,.13))
cream=lambda:plain('creaml',(.72,.63,.51),.42,coat=.08)
def boucle():
    def f():
        n=N('bouclep');v=n.co('Object',1);vo=n.n('TexVoronoi',feature='SMOOTH_F1');n.l(v,vo.inputs[0]);vo.inputs['Scale'].default_value=95;w=n.noise(v,60,4);h=n.math('ADD',vo.outputs[0],n.math('MULTIPLY',w,.6));c=n.ramp(h,[(.3,(.80,.74,.64)),(.9,(.50,.45,.37))]);return n.done(n.bsdf(Base_Color=c,Roughness=.95,Sheen_Weight=.5,Normal=n.bump(n.math('SUBTRACT',1,h),.9,.006)))
    return M('bouclep',f)
linen=lambda:tex('linen','rough_linen',.7,tint=(2.72,1.8,1.06),bump=.4,sheen=.2);grey=lambda:velvet('greyv',(.25,.235,.215))
def velvet(nm,c):
    def f():
        n=N(nm);v=n.co('Object',1);h=n.noise(v,9,4);lw=n.n('LayerWeight');lw.inputs[0].default_value=.35;k=n.mix(lw.outputs['Facing'],c,tuple(min(1,x*2.6+.02) for x in c));k=n.mix(n.ramp(h,[(.35,(0,0,0)),(.7,(.35,.35,.35))]),k,tuple(x*.55 for x in c))
        return n.done(n.bsdf(Base_Color=k,Roughness=.62,Sheen_Weight=.6,Sheen_Roughness=.35,Sheen_Tint=tuple(min(1,x*3+.1) for x in c),Normal=n.bump(n.noise(v,700,2),.12,.001)))
    return M(nm,f)
def marble(nm='statuario',base=(.82,.81,.79),vein=(.36,.35,.35),gv=(.62,.45,.24),rough=.055,tile=1.2,sc=1.,ga=.55):
    def f():
        n=N(nm);v=n.co('Object',sc);w=n.n('TexNoise');n.l(v,w.inputs[0]);w.inputs[2].default_value=.8;w.inputs[3].default_value=7;w.inputs[4].default_value=.62
        ad=n.n('VectorMath',operation='MULTIPLY_ADD');n.l(w.outputs[1],ad.inputs[0]);ad.inputs[1].default_value=(1.5,1.5,1.5);n.l(v,ad.inputs[2])
        def ridge(s,p):
            t=n.noise(ad.outputs[0],s,3,.5);return n.math('POWER',n.math('SUBTRACT',1,n.math('MULTIPLY',n.math('ABSOLUTE',n.math('SUBTRACT',t,.5)),2.)),p)
        a=ridge(.42,26);b=ridge(1.1,42);c=n.noise(v,.7,4)
        mk=n.ramp(c,[(.38,(0,0,0)),(.6,(1,1,1))]);k=n.mix(n.math('MULTIPLY',n.noise(ad.outputs[0],1.3,6),.16),base,tuple(x*.72 for x in base));k=n.mix(n.math('MULTIPLY',n.math('MULTIPLY',a,mk),.72),k,vein);k=n.mix(n.math('MULTIPLY',b,ga),k,gv)
        x=n.n('SeparateXYZ');n.l(n.co('Object',1),x.inputs[0])
        if tile:
            j=n.math('MINIMUM',*[n.math('ABSOLUTE',n.math('SUBTRACT',n.math('FRACT',n.math('DIVIDE',x.outputs[i],tile)),.5)) for i in(0,1)]);g=n.math('LESS_THAN',j,.0012/tile);k=n.mix(n.math('MULTIPLY',g,.55),k,(.35,.33,.3))
        return n.done(n.bsdf(Base_Color=k,Roughness=rough,Coat_Weight=.35,Coat_Roughness=.02,IOR=1.52))
    return M(nm,f)
wallmarble=lambda:marble('wallm',(.84,.82,.79),(.42,.40,.39),(.66,.52,.34),.07,0,.9,.28);onyx=lambda:marble('onyx',(.66,.6,.52),(.16,.14,.13),(.50,.33,.16),.05,0,.9,.9);darkm=lambda:marble('darkm',(.03,.035,.04),(.35,.33,.3),(.5,.33,.13),.06,0,1.5,.7)
def rugm(nm,cols,s=.9):
    def f():
        n=N(nm);v=n.co('Object',1);w=n.noise(v,s,6,.62,1.6);c=n.ramp(w,[(.28+.09*i,c) for i,c in enumerate(cols)]);fi=n.noise(v,260,2);return n.done(n.bsdf(Base_Color=n.mix(.35,c,n.ramp(fi,[(.3,(.2,.2,.2)),(.7,(.8,.8,.8))]),'OVERLAY'),Roughness=.95,Sheen_Weight=.4,Normal=n.bump(fi,.8,.006)))
    return M(nm,f)
rug1=lambda:rugm('rug1',((.02,.17,.2),(.10,.33,.36),(.42,.5,.49),(.66,.63,.56),(.30,.36,.37),(.05,.2,.24)));rug2=lambda:rugm('rug2',((.01,.07,.2),(.05,.2,.42),(.4,.52,.6),(.7,.7,.66),(.1,.27,.45)),.5)
def artm(nm,cols,s=1.2):
    def f():
        n=N(nm);v=n.co('Object',s);w=n.noise(v,1.,8,.6,2.4);return n.done(n.bsdf(Base_Color=n.ramp(w,[(.25+.1*i,c) for i,c in enumerate(cols)]),Roughness=.35,Normal=n.bump(w,.4,.02)))
    return M(nm,f)
def sheer():
    def f():
        n=N('sheer');t=n.n('BsdfTransparent');d=n.n('BsdfTranslucent');d.inputs[0].default_value=(.9,.88,.84,1);b=n.n('BsdfDiffuse');b.inputs[0].default_value=(.9,.88,.84,1);x=n.n('MixShader');x.inputs[0].default_value=.5;n.l(d.outputs[0],x.inputs[1]);n.l(b.outputs[0],x.inputs[2]);y=n.n('MixShader');y.inputs[0].default_value=.55;n.l(t.outputs[0],y.inputs[1]);n.l(x.outputs[0],y.inputs[2]);return n.done(y)
    return M('sheer',f)
gls=lambda:glass('glsc',(.975,.99,.985),1.);glr=lambda:glass('glrail',(.97,.99,.985),.4,0,.04);gcl=lambda:glass('glsf',(.95,.975,.97),1.3,0,.05)
LAMPS=[]
def lamp(o):o.lightgroup='lamp';return o
warm=lambda s=10:emit('w%g'%s,(1,.70,.40),s)
# ---------------- helpers that place along a frame
class F:
    """local frame: origin + rotation about z; build at origin then move"""
    def __init__(s,x,y,r=0,z=0):s.m=Matrix.Translation((x,y,z))@Matrix.Rotation(r,4,'Z')
    def __enter__(s):s.o=set(bpy.context.scene.collection.all_objects);return s
    def __exit__(s,*a):
        for o in bpy.context.scene.collection.all_objects:
            if o not in s.o and o.parent is None:o.matrix_basis=s.m@o.matrix_basis
def pillow(w,h,t,mt,loc,rx=0,rz=0,seed=0):
    n=26;V=[];Fc=[];r=random.Random(seed)
    for sd in(1,-1):
        for i in range(n+1):
            for j in range(n+1):
                u=2*i/n-1;v=2*j/n-1;e=(max(0,(1-u**4))*max(0,(1-v**4)))**.45;q=.93+.07*abs(u*v)**2*4*.3;wr=.012*math.sin(7*u+seed)*math.sin(5*v+2*seed)*e
                V.append((u*w/2*(q-.05*(1-v*v)*abs(u)**3*-1*0-.045*(1-v*v)*(abs(u)**6)*-1*0),sd*(t/2*e+wr),v*h/2*q))
    q=n+1
    for s in range(2):
        for i in range(n):
            for j in range(n):
                a=s*q*q+i*q+j;f=(a,a+q,a+q+1,a+1);Fc.append(f if s==1 else f[::-1])
    o=mesh('pillow',V,Fc,mt,True);o.location=loc;o.rotation_euler=(rx,0,rz);return o
def channel(w,h,d,mt,n,loc=(0,0,0)):
    """row of vertical padded channels, front facing -y, origin bottom centre of the back"""
    V=[];Fc=[];m=n*10;k=12;pr=[]
    for i in range(m+1):
        u=i/m*n;f=u%1;b=math.sin(math.pi*f)**.55 if 0<f<1 else 0;pr.append((w*(i/m-.5),b))
    for x,b in pr:
        for j in range(k+1):
            a=j/k;  # profile: up the front, round over the top
            y=-d*(.72+.28*b);z=h*a
            if a>.8:t=(a-.8)/.2*math.pi/2;rr=min(d*.9,h*.2);y=-d*(.72+.28*b)+rr*(1-math.cos(t));z=h-rr+rr*math.sin(t)
            if a<.12:y+=(.12-a)*d*1.2
            V.append((x,y,z))
        V.append((x,0,h-.02));
    q=k+2
    for i in range(m):
        for j in range(q-1):Fc.append((i*q+j,(i+1)*q+j,(i+1)*q+j+1,i*q+j+1))
    o=mesh('chan',V,Fc,mt,True);o.location=loc;return o
def sofa(L=2.4,mt=None,D_=.95,pil=True,curve=0):
    mt=mt or teal();g=gold();
    box('sb',(-L/2,-D_,.1),(L/2,0,.3),mt,.05,4);n=max(1,round(L/.95))
    for i in range(n):a=-L/2+.16+(L-.32)*i/n;box('sc',(a+.005,-D_-.02,.29),(a+(L-.32)/n-.005,-.24,.47),mt,.065,5)
    with F(0,-.02):channel(L-.1,.54,.24,mt,round(L/.13),(0,0,.28));box('bk',(-L/2+.05,-.05,.12),(L/2-.05,.0,.79),mt,.03)
    for s in(-1,1):
        with F(s*(L/2-.02),-.02,-s*math.pi/2*1):
            channel(D_-.02,.5,.17,mt,7,(-s*(D_-.02)/2*-1*-1 if 0 else s*(D_/2-.02),0,.12))
        box('arm',(s*L/2-.03,-D_,.1),(s*L/2+.03,0,.6),mt,.028,4)
    box('pl',(-L/2+.04,-D_+.05,.04),(L/2-.04,-.05,.1),g,.01)
    if pil:
        a=artm('pilpat',((.75,.7,.62),(.04,.22,.24),(.8,.76,.68),(.2,.18,.16),(.82,.78,.7)),3)
        for i,(x,m,r) in enumerate(((-L/2+.36,a,.25),(-L/2+.66,linen(),.1),(L/2-.38,a,-.25),(L/2-.7,cream(),-.08))):pillow(.46,.46,.17,m,(x,-.4,.68),-.28,r,i)
def armchair(mt=None,leg=None):
    mt=mt or boucle();leg=leg or gold();n=40;V=[];Fc=[];prof=[(.0,.16),(.02,.13),(.1,.12),(.55,.11),(.68,.075),(.72,.03),(.70,0),(.55,-.01),(.1,-.01),(.0,.0)]
    for i in range(n+1):
        t=math.radians(-118+236*i/n)+math.pi/2;h=.62+.38*math.cos(math.radians(-118+236*i/n)*.75)**2*1.0
        for z,r in prof:rr=.29+r;V.append((math.cos(t)*rr*1.08,math.sin(t)*rr,.2+z*h))
    q=len(prof)
    for i in range(n):
        for j in range(q):Fc.append((i*q+j,i*q+(j+1)%q,(i+1)*q+(j+1)%q,(i+1)*q+j))
    Fc+=[tuple(range(q)),tuple(range(n*q+q-1,n*q-1,-1))];mesh('shell',V,Fc,mt,True)
    lathe('seat',[(0,.2),(.34,.2),(.37,.25),(.375,.38),(.34,.44),(.2,.46),(0,.465)],mt,48,(0,-.05,0),True,(1,1.08));pillow(.4,.34,.14,mt,(0,.2,.6),-.25)
    tube('ring',[(math.cos(a)*.34,math.sin(a)*.34,.19) for a in np.linspace(0,6.283,40)[:-1]],.014,leg,4,True)
    for a in(.8,2.35,3.95,5.5):tube('leg',[(math.cos(a)*.3,math.sin(a)*.3,.2),(math.cos(a)*.37,math.sin(a)*.37,0)],.013,leg)
def dchair(mt,mb=None):
    bk=blk();box('s',(-.24,-.25,.42),(.24,.23,.5),mt,.035,4);V=[];Fc=[];n=24;m=8
    for s in(0,1):
        for i in range(n+1):
            a=math.radians(-105+210*i/n)+math.pi/2;top=.80-.14*abs(2*i/n-1)**3
            for j in range(m+1):z=.44+(top-.44)*j/m;r=.27+.05*j/m+(.035 if s else 0)-(.012 if j in(0,m) and s else 0);V.append((math.cos(a)*r,math.sin(a)*r,z))
    q=(n+1)*(m+1);w=m+1
    for s in(0,1):
        for i in range(n):
            for j in range(m):a=s*q+i*w+j;f=(a,a+w,a+w+1,a+1);Fc.append(f if s else f[::-1])
    for i in range(n):a=i*w+m;Fc.append((a,a+w,a+w+q,a+q));a=i*w;Fc.append((a,a+q,a+w+q,a+w))
    for i in(0,n):
        for j in range(m):a=i*w+j;Fc.append((a,a+1,a+1+q,a+q))
    mesh('back',V,Fc,[mt,mb or mt],True)
    for x,y in((-.2,-.2),(.2,-.2),(-.2,.2),(.2,.2)):tube('l',[(x,y,.43),(x*1.15,y*1.2,0)],.014,bk);cyl('f',.016,.05,gold(),(x*1.15,y*1.2,0),12,.002)
def rtable(r=.55,h=.75,top=None):
    top=top or wallmarble();lathe('t',[(0,h-.03),(r-.03,h-.03),(r,h-.012),(r,h-.006),(r-.008,h),(0,h)],top,72);lathe('tr',[(r-.03,h-.045),(r-.005,h-.035),(r-.005,h-.03),(r-.1,h-.03)],gold(),72)
    n=28
    for i in range(n):a=i*2*math.pi/n;cyl('p',.0135,h-.06,gold(),(math.cos(a)*.11,math.sin(a)*.11,.02),8,.001)
    lathe('b',[(0,.035),(.25,.03),(.3,.015),(.3,0),(0,0)],gold(),64)
def coffee(kind=0):
    if kind==0:
        lathe('c',[(0,.36),(.48,.36),(.5,.345),(.5,.32),(.48,.31),(0,.31)],wallmarble(),72);lathe('d',[(.47,.31),(.44,.12),(.45,.02),(.45,0),(0,0)],gold(),72);lathe('c2',[(0,.47),(.26,.47),(.27,.46),(.27,.45),(0,.44)],darkm(),56,(.42,-.34,0));lathe('d2',[(.05,.44),(.045,.03),(.2,.02),(.2,0),(0,0)],gold(),40,(.42,-.34,0))
    else:
        for x,y,r,h,m in((0,0,.42,.38,darkm()),(.5,.2,.28,.48,wallmarble()),(.42,-.34,.22,.3,darkm())):lathe('c',[(0,h),(r-.01,h),(r,h-.01),(r,h-.03),(0,h-.03)],m,64,(x,y,0));lathe('d',[(r*.55,h-.03),(r*.42,h*.5),(r*.6,0),(0,0)],gold(),48,(x,y,0))
    inst(gltf('brass_vase_02'),(-.12,.1,.36 if kind==0 else .38),.4,.7);inst(var('anthurium_botany_01','_e'),(-.12,.1,.36+.2),1,.7) if kind==0 else None;box('bk',(-.3,-.25,.36+.02*kind),(-.05,-.08,.385+.02*kind),plain('bookt',(.03,.2,.22),.5),.003);box('bk',(-.28,-.24,.385+.02*kind),(-.07,-.09,.405+.02*kind),plain('bookw',(.75,.72,.66),.5),.003)
def rug(w,l,mt,z=.012,round_=False):
    if round_:lathe('rug',[(0,z),(w-.01,z),(w,z-.006),(w,0)],mt,96,(0,0,0),True,(1,l/w))
    else:box('rug',(-w/2,-l/2,.0),(w/2,l/2,z),mt,.005)
def curtain(x0,x1,z0,z1,mt,dep=.055,per=.13,loc=(0,0,0),seed=0):
    """hangs along local x"""
    r=random.Random(seed);n=int((x1-x0)/per*14);k=14;V=[];ph=[r.uniform(-.5,.5) for _ in range(int((x1-x0)/per)+3)]
    for i in range(n+1):
        u=(x1-x0)*i/n;c=u/per;a=ph[int(c)]*(1-c%1)+ph[int(c)+1]*(c%1)
        for j in range(k+1):
            t=j/k;s=dep*(.75+.4*(1-t))*math.sin(c*2*math.pi+a*.8*(1-t));V.append((x0+u+.018*(1-t)*math.sin(c*6.28*2+a),s+.02*a*(1-t),z0+(z1-z0)*t))
    o=mesh('curt',V,[(i*(k+1)+j,(i+1)*(k+1)+j,(i+1)*(k+1)+j+1,i*(k+1)+j+1) for i in range(n) for j in range(k)],mt,True);o.location=loc;return o
def bed(W=1.8,L=2.05,style=0,acc=None):
    """head at y=0 facing -y"""
    acc=acc or teal();cr=cream();box('base',(-W/2-.06,-L-.08,.08),(W/2+.06,0,.34),cr,.05,4);box('bp',(-W/2-.02,-L-.04,.0),(W/2+.02,-.02,.09),gold(),.01)
    channel(W+.3,1.2,.13,cr,16,(0,0,.08));box('hr',(-W/2-.17,-.02,.0),(W/2+.17,.01,1.3),gold(),.006)
    box('mat',(-W/2,-L,.33),(W/2,-.1,.56),linen(),.07,5)
    def drape(x0,x1,y0,y1,z,drop,mt,foot=False,seed=1,th=.0):
        nx,ny=70,70;V=[];r=.06;wx=x1-x0;A=wx+2*drop;B=(y1-y0)+(drop if foot else 0)
        for i in range(nx+1):
            s=-A/2+A*i/nx
            for j in range(ny+1):
                t=B*j/ny;y=y1-t;hx=abs(s)-wx/2;hy=t-(y1-y0);d=0;x=s
                if hx>0:x=math.copysign(wx/2+.025+.05*min(1,hx/.15)*(1+.5*math.sin(y*11+seed+s*2)),s);d=hx
                if hy>0:y=y0-.03-.045*min(1,hy/.15)*(1+.5*math.sin(x*12+seed));d=max(d,hy)
                puff=.028*math.sin(x*4.1+seed)*math.sin(y*3.3+seed*2)+.01*math.sin(x*13+y*7)+.007*math.sin(x*5-y*17) if d<=0 else 0
                V.append((x,y,z+puff+.03-d))
        o=mesh('drape',V,[(i*(ny+1)+j,i*(ny+1)+j+1,(i+1)*(ny+1)+j+1,(i+1)*(ny+1)+j) for i in range(nx) for j in range(ny)],mt,True);m=o.modifiers.new('s','SOLIDIFY');m.thickness=.02+th;m.offset=1;return o
    drape(-W/2,W/2,-L,-.62,.57,.33,linen(),True,1,.02);drape(-W/2-.03,W/2+.03,-L+.18,-L+.78,.625,.38,acc,False,3)
    for i,x in enumerate((-W/4,W/4)):
        pillow(W/2-.06,.5,.2,linen(),(x,-.24,.84),-.3,0,i);pillow(W/2-.2,.44,.17,grey() if style else cr,(x,-.42,.8),-.36,0,i+4);pillow(.45,.42,.16,acc,(x*.85,-.58,.78),-.42,0,i+9)
    pillow(.5,.28,.14,boucle(),(0,-.72,.72),-.5,0,15)
def bench(w=1.3):
    box('b',(-w/2,-.22,.3),(w/2,.22,.46),cream(),.05,4)
    for i in range(1,6):box('g',(-w/2+w*i/6-.003,-.222,.33),(-w/2+w*i/6+.003,.222,.462),plain('seam',(.55,.48,.38),.6))
    box('r',(-w/2+.03,-.2,.285),(w/2-.03,.2,.302),gold())
    for x in(-w/2+.1,w/2-.1):
        for y in(-.17,.17):tube('l',[(x,y,.29),(x*1.03,y*1.15,0)],.014,gold())
def night(mt=None):
    box('n',(-.27,-.42,.16),(.27,0,.52),mt or cream(),.03,3);
    for z in(.28,.4):box('g',(-.25,-.425,z),(.25,-.418,z+.006),gold())
    for x in(-.22,.22):
        for y in(-.37,-.05):tube('l',[(x,y,.16),(x,y,0)],.011,gold())
    lathe('lb',[(0,.52),(.075,.52),(.075,.535),(.012,.55),(.012,.72),(0,.72)],gold(),32,(0,-.2,0));lamp(lathe('ls',[(.10,.7),(.13,.72),(.13,.9),(.11,.94)],lampsh(),40,(0,-.2,0)));l=bpy.data.lights.new('p','POINT');l.energy=9;l.color=(1,.72,.42);l.shadow_soft_size=.05;o=link(bpy.data.objects.new('p',l));o.location=(0,-.2,.82);lamp(o)
def lampsh():
    def f():
        n=N('lampsh');t=n.n('BsdfTranslucent');t.inputs[0].default_value=(.95,.86,.7,1);d=n.n('BsdfDiffuse');d.inputs[0].default_value=(.9,.84,.72,1);e=n.n('Emission');n.v(e,Color=(1,.72,.42),Strength=1.3);x=n.n('MixShader');n.l(t.outputs[0],x.inputs[1]);n.l(d.outputs[0],x.inputs[2]);a=n.n('AddShader');n.l(x.outputs[0],a.inputs[0]);n.l(e.outputs[0],a.inputs[1]);return n.done(a)
    return M('lampsh',f)
def petal_chand(z=H,r=.36,drop=.62,n=46,seed=1,pw=60,mt=None):
    """open cluster of curled gold leaves round warm bulbs"""
    rn=random.Random(seed);V=[];Fc=[];c=Vector((0,0,z-drop));n=int(n*1.25)
    for i in range(n):
        ph=math.acos(1-2*(i+.5)/n);th=i*2.39996;d=Vector((math.sin(ph)*math.cos(th),math.sin(ph)*math.sin(th),math.cos(ph)*.6));t=d.cross(Vector((rn.gauss(0,.5),rn.gauss(0,.5),1))).normalized();b=d.cross(t).normalized();a=rn.uniform(-1.4,1.4);t,b=t*math.cos(a)+b*math.sin(a),b*math.cos(a)-t*math.sin(a);o=d.normalized();tl=rn.uniform(.35,.95);b=(b*math.cos(tl)+o*math.sin(tl)).normalized();nn=t.cross(b);L=r*.5;W=r*.27;k0=len(V);m=8;p0=c+d*r*rn.uniform(.68,1.)
        for u in range(m+1):
            s_=u/m;w=W*math.sin(math.pi*min(1,s_*.93+.05))**.7
            for q in range(7):
                e=q/3-1;V.append(p0+b*(s_-.4)*L+t*e*w+nn*(-.35*L*(s_-.4)**2*2+.22*w*e*e))
        for u in range(m):
            for q in range(6):Fc.append((k0+u*7+q,k0+u*7+q+1,k0+(u+1)*7+q+1,k0+(u+1)*7+q))
    o=mesh('petal',V,Fc,mt or gold(),True);o.modifiers.new('s','SOLIDIFY').thickness=.002;cyl('rod',.008,drop,gold(),(0,0,z-drop),10,.001);lathe('rose',[(0,z),(.07,z),(.07,z-.02),(0,z-.025)],gold(),32)
    for i in range(5):
        a=i*1.257;q=c+Vector((math.cos(a)*r*.38,math.sin(a)*r*.38,.03*(i%2)));lamp(lathe('core',[(0,-.03),(.024,-.018),(.03,0),(.02,.025),(0,.04)],warm(45),14,tuple(q)));tube('arm',[tuple(c),tuple(q)],.004,gold())
    l=bpy.data.lights.new('p','POINT');l.energy=pw;l.color=(1,.74,.46);l.shadow_soft_size=.1;o=link(bpy.data.objects.new('p',l));o.location=c;lamp(o)
def ring_chand(z=H,r=.42,drop=.55,pw=45):
    for k in range(3):
        rr=r*(1-.0*k);zz=z-drop+.05*k;V=[];Fc=[];n=90
        for i in range(n):
            a=2*math.pi*i/n;w=.035*math.sin(9*a+k*2);
            for q,(dr,dz) in enumerate(((0,-.05),(.02,0),(0,.05),(-.012,0))):V.append((math.cos(a)*(rr+dr+w),math.sin(a)*(rr+dr+w),zz+dz+.02*math.sin(7*a+k)))
        for i in range(n):
            for q in range(4):Fc.append((i*4+q,((i+1)%n)*4+q,((i+1)%n)*4+(q+1)%4,i*4+(q+1)%4))
        mesh('ring',V,Fc,gold(),True)
    lamp(tube('led',[(math.cos(a)*(r-.05),math.sin(a)*(r-.05),z-drop+.05) for a in np.linspace(0,6.283,60)[:-1]],.014,warm(20),4,True))
    for a in(0,2.1,4.2):tube('w',[(math.cos(a)*r,math.sin(a)*r,z-drop+.1),(0,0,z)],.0022,gold())
    l=bpy.data.lights.new('p','POINT');l.energy=pw;l.color=(1,.74,.46);l.shadow_soft_size=.2;o=link(bpy.data.objects.new('p',l));o.location=(0,0,z-drop);lamp(o)
# ---------------- shell
def wall(x0,y0,x1,y1,mt=None,op=(),h=H,t=None):
    """axis aligned wall box; op = (a,b,z0,z1) openings along the long side"""
    mt=mt or paint();al=abs(x1-x0)>abs(y1-y0);a0,a1=(min(x0,x1),max(x0,x1)) if al else (min(y0,y1),max(y0,y1))
    def b(p,q,z0,z1):
        if q-p>.001 and z1-z0>.001:box('wall',(p,y0,z0) if al else (x0,p,z0),(q,y1,z1) if al else (x1,q,z1),mt)
    c=a0
    for p,q,z0,z1 in sorted(op):b(c,p,0,h);b(p,q,0,z0);b(p,q,z1,h);c=q
    b(c,a1,0,h)
def door(x,y,w=.9,rot=0,open_=0,h=2.35):
    """jambs along local x from 0..w, opening filled by a leaf hinged at 0"""
    with F(x,y,rot):
        g=goldb()
        for a in(-.05,w):box('j',(a,-.075,0),(a+.05,.075,h+.05),walnut(),.004)
        box('j',(-.05,-.075,h),(w+.05,.075,h+.05),walnut(),.004)
        for s in(-.079,.079):box('g',(-.055,s-.003,0),(-.048,s+.003,h+.055),g);box('g',(w+.048,s-.003,0),(w+.055,s+.003,h+.055),g)
        if open_ is None:return
        with F(0,0,open_):
            box('leaf',(.004,-.022,.008),(w-.004,.022,h-.004),walnut(),.003)
            for u in(.2,.5,.8):box('i',(w*u-.004,-.0235,.1),(w*u+.004,.0235,h-.1),g)
            for s in(-1,1):tube('hd',[(w-.07,s*.022,1.02),(w-.07,s*.06,1.02),(w-.2,s*.06,1.02)],.009,gold())
def panels(L,mt=None,n=4,h=H,strips=None,gap=.0,base=True):
    """wall cladding along local x 0..L, face to -y: padded ivory panels with gold inlays"""
    mt=mt or ivory();w=L/n
    for i in range(n):box('pn',(i*w+.006,-.03,.0),((i+1)*w-.006,0,h),mt,.006,2)
    for i in range(1,n):box('gs',(i*w-.006,-.034,0),(i*w+.006,0,h),gold())
    if base:box('bs',(0,-.04,0),(L,0,.08),goldb(),.004)
def flute(L,h,mt,z0=0,p=.035,d=.018):
    n=int(L/p);V=[];Fc=[];m=5
    for i in range(n):
        for j in range(m+1):a=math.pi*j/m;V+=[(i*p+p/2-math.cos(a)*p*.46,-math.sin(a)*d,z0),(i*p+p/2-math.cos(a)*p*.46,-math.sin(a)*d,z0+h)]
    q=2*(m+1)
    for i in range(n):
        for j in range(m):a=i*q+2*j;Fc.append((a,a+2,a+3,a+1))
    mesh('flt',V,Fc,mt,True);box('fb',(0,-.002,z0),(L,0,z0+h),mt)
def glazing(L,h=H,n=4,slide=True,sill=.03):
    """floor to ceiling window wall along local x 0..L at y=0"""
    a=alu();box('t',(0,-.06,h-.07),(L,.06,h),a);box('b',(0,-.06,0),(L,.06,sill),a)
    for i in range(n+1):x=L*i/n;box('m',(x-.025,-.055,0),(x+.025,.055,h),a,.003)
    mesh('g',[(0,.0,sill),(L,.0,sill),(L,.0,h-.07),(0,.0,h-.07)],[(0,1,2,3)],gls())
    if slide:box('h',(L*1/n+.05,-.085,.95),(L*1/n+.07,-.055,1.25),gold(),.004)
def ceiling(x0,y0,x1,y1,drop=.16,cove=.34,h=H,lights=(),pw=14):
    """border ceiling with a raised tray and hidden warm strip"""
    c=ceil();box('c',(x0,y0,h+drop),(x1,y1,h+drop+.05),c)
    for a,b in(((x0,y0),(x1,y0+cove)),((x0,y1-cove),(x1,y1)),((x0,y0+cove),(x0+cove,y1-cove)),((x1-cove,y0+cove),(x1,y1-cove))):box('cb',(*a,h),(*b,h+.06),c)
    i=cove-.07
    for a,b in(((x0+i,y0+i),(x1-i,y0+i)),((x0+i,y1-i),(x1-i,y1-i)),((x0+i,y0+i),(x0+i,y1-i)),((x1-i,y0+i),(x1-i,y1-i))):lamp(tube('cv',[(*a,h+.085),(*b,h+.085)],.008,warm(16),2))
    g=gold();k=cove
    for a,b in(((x0+k,y0+k),(x1-k,y0+k+.012)),((x0+k,y1-k-.012),(x1-k,y1-k)),((x0+k,y0+k),(x0+k+.012,y1-k)),((x1-k-.012,y0+k),(x1-k,y1-k))):box('cg',(*a,h-.004),(*b,h+.02),g)
    for x,y in lights:down(x,y,h,pw)
def flatceil(x0,y0,x1,y1,h=H,lights=(),pw=14):
    box('c',(x0,y0,h),(x1,y1,h+.05),ceil())
    for x,y in lights:down(x,y,h,pw)
def down(x,y,h,pw=14):
    lathe('dl',[(.045,0),(.05,-.004),(.036,-.003),(.034,.0)],goldb(),24,(x,y,h));lamp(lathe('de',[(0,-.001),(.034,-.001)],warm(30),20,(x,y,h)));lamp(spot((x,y,h-.02),pw,(1,.78,.53),95,.7,None,(x,y,0),.03))
def cabinet(L,z0,z1,d,mt,n,face=None,hd=True):
    box('cb',(0,-d+.02,z0),(L,0,z1),mt)
    for i in range(n):
        a=L*i/n;box('cf',(a+.002,-d,z0+.002),(a+L/n-.002,-d+.021,z1-.002),face or mt,.002)
    if hd:box('hd',(0,-d-.001,z1-.03),(L,-d+.012,z1-.022),gold())
def kitchen_run(L,n=4,sink=.5,hob=None,upper=True,h=H,hood=True):
    """back to wall at y=0, faces -y"""
    tl=plain('tealc',(.012,.135,.14),.38,coat=.25);wd=tex('fluw','natural_walnut_veneer',1.2,tint=(1.5,1.38,1.2),rough=.5,bump=.15);ct=wallmarble()
    box('kick',(0,-.52,0),(L,0,.1),blk());cabinet(L,.1,.86,.6,tl,n);box('ct',(0,-.63,.86),(L,0,.9),ct,.004)
    if upper:
        box('spl',(0,-.015,.9),(L,0,1.5),ct)
        with F(0,-.34):flute(L,h-2.15,wd,2.15,.04)
        box('u',(0,-.34,1.5),(L,0,h),tex('fluw2','black_walnut_veneer_01',1.4,tint=(1.5,1.4,1.25),rough=.45,bump=.15))
        with F(0,-.341):cabinet(L,1.5,2.14,.02,ivory(),n,None,False);box('gs',(0,-.03,2.138),(L,0,2.152),gold());box('gs',(0,-.03,1.494),(L,0,1.504),gold())
        lamp(box('kl',(.03,-.3,1.488),(L-.03,-.285,1.494),warm(26)));lamp(light_area((L/2,-.28,1.47),L*.95,16,(1,.76,.5),sy=.03))
    if sink is not None:
        box('sk',(sink-.3,-.5,.9005),(sink+.3,-.12,.9035),chrome(),.01);box('skb',(sink-.27,-.47,.9036),(sink+.27,-.15,.9042),plain('skd',(.1,.1,.1),.3,1));tube('tap',[(sink,-.07,.9),(sink,-.07,1.2)]+[(sink,-.07-.09*(1-math.cos(a)),1.2+.09*math.sin(a)) for a in np.linspace(0,math.pi,14)]+[(sink,-.25,1.14)],.011,gold())
    if hob is not None:
        box('hb',(hob-.29,-.56,.9),(hob+.29,-.08,.906),plain('hob',(.008,.008,.01),.05,coat=1.),.003)
        for a,b in((-.14,-.2),(.14,-.2),(-.14,-.43),(.14,-.43)):tube('hr',[(hob+a+math.cos(t)*.085,b+math.sin(t)*.085,.907) for t in np.linspace(0,6.28,30)[:-1]],.0012,plain('hrg',(.4,.4,.4),.4),1,True)
def tv_wall(W,L,h=H,nm='tvart'):
    """media wall along local x 0..L, faces -y"""
    box('mp',(L/2-W/2,-.05,0),(L/2+W/2,0,h),wallmarble(),.004);
    for s in(-1,1):
        a=L/2+s*(W/2+.0);box('g',(a-.01,-.06,0),(a+.01,0,h),gold());lamp(box('gl',(a+s*.012-.004,-.03,.02),(a+s*.012+.004,-.01,h-.02),warm(9)))
    sc=plain('tvs',(.006,.007,.01),.06,coat=1.);box('tv',(L/2-.72,-.1,1.0),(L/2+.72,-.065,1.83),sc,.005);box('tvb',(L/2-.3,-.07,1.2),(L/2+.3,-.05,1.6),blk())
    box('un',(L/2-.95,-.42,.28),(L/2+.95,-.05,.58),walnut(),.006);box('unt',(L/2-.96,-.43,.58),(L/2+.96,-.05,.6),darkm(),.003);box('ung',(L/2-.95,-.425,.42),(L/2+.95,-.418,.428),gold());lamp(box('unl',(L/2-.9,-.2,.272),(L/2+.9,-.18,.279),warm(12)))
    inst(gltf('brass_vase_01'),(L/2+.78,-.24,.6),0,.8);inst(gltf('ceramic_vase_01'),(L/2-.8,-.24,.6),0,.6)
def soil():
    def f():
        n=N('soil');v=n.co('Object',1);h=n.noise(v,60,6,.7);return n.done(n.bsdf(Base_Color=n.ramp(h,[(.3,(.02,.014,.01)),(.7,(.10,.07,.045))]),Roughness=.95,Normal=n.bump(h,1.,.02)))
    return M('soil',f)
def plant(x,y,k='potted_plant_01',s=1.,r=0,pot=None):
    """packs that come without a pot get a fluted planter with real soil"""
    if k!='pachira_aquatica_01':inst(gltf(k),(x,y,0),r,s);return
    big=s>=1.4;v=var(k,'_d' if big else '_c');h=.46 if big else .38;R_=.25 if big else .2;m=pot or plain('pot',(.80,.77,.71),.38,coat=.25)
    n=72;pr=[(.74,0),(.78,.01),(1.,h-.03),(1.03,h-.012),(1.02,h),(.94,h),(.92,h-.05)];V=[]
    for i in range(n):
        a=2*math.pi*i/n
        for j,(q,z) in enumerate(pr):rr=R_*q*(1-.03*(i%3==0)*(0<j<3));V.append((x+math.cos(a)*rr,y+math.sin(a)*rr,z))
    w=len(pr);mesh('pot',V,[(i*w+j,((i+1)%n)*w+j,((i+1)%n)*w+j+1,i*w+j+1) for i in range(n) for j in range(w-1)],m,True);lathe('ps',[(0,h-.035),(R_*.5,h-.03),(R_*.94,h-.045)],soil(),40,(x,y,0));tube('pb',[(x+math.cos(a)*R_*.79,y+math.sin(a)*R_*.79,.02) for a in np.linspace(0,6.283,50)[:-1]],.012,gold(),3,True)
    inst(v,(x,y,h-.05),r,(s/1.45 if big else s/1.2)*.95)
def wc():
    box('wp',(-.45,0,0),(.45,.06,H),plain('tealglass',(.002,.045,.075),.06,coat=1.))
    for s in(-1,1):box('g',(s*.45-.012,-.012,0),(s*.45+.012,.06,H),gold())
    V=[];lathe('bowl',[(0,.18),(.09,.19),(.15,.26),(.185,.36),(.19,.405),(.15,.405),(.13,.33),(.05,.27),(0,.265)],porc(),48,(0,-.3,0),True,(1,1.38));box('wb',(-.18,-.22,.2),(.18,0,.4),porc(),.05,4);lathe('lid',[(0,.435),(.175,.435),(.193,.425),(.193,.408),(0,.408)],porc(),48,(0,-.3,0),True,(1,1.38));box('fl',(-.11,-.008,1.0),(.11,0,1.16),gold(),.004)
def vanity(w=1.,h=H):
    box('mw',(-w/2-.1,-.01,0),(w/2+.1,0,h),wallmarble());tl=plain('tealc',(.012,.135,.14),.38,coat=.25);bl=plain('bluec',(.004,.06,.12),.2,coat=.6)
    box('v',(-w/2,-.48,.5),(w/2,-.01,.82),bl,.004)
    for z in(.5,.655,.815):box('g',(-w/2-.003,-.485,z),(w/2+.003,-.01,z+.007),gold())
    box('t',(-w/2-.01,-.49,.82),(w/2+.01,-.01,.845),wallmarble(),.003);box('sh',(-w/2,-.45,.22),(w/2,-.01,.25),darkm(),.003)
    lathe('bs',[(0,.87),(.15,.865),(.185,.9),(.2,.97),(.21,.97),(.2,.89),(.16,.845),(0,.845)],porc(),48,(0,-.25,0),True,(1.15,.8));tube('tp',[(0,-.05,.845),(0,-.05,1.1),(0,-.07,1.13),(0,-.2,1.13),(0,-.21,1.1)],.011,gold())
    mesh('mr',[(math.cos(a)*.4,-.045,1.62+math.sin(a)*.4) for a in np.linspace(0,-6.2832,97)[:-1]],[tuple(range(96))],mirror());tube('mf',[(math.cos(a)*.405,-.045,1.62+math.sin(a)*.405) for a in np.linspace(0,6.283,70)[:-1]],.012,gold(),4,True);lamp(tube('ml',[(math.cos(a)*.38,-.022,1.62+math.sin(a)*.38) for a in np.linspace(0,6.283,70)[:-1]],.01,warm(30),3,True))
    inst(gltf('ceramic_vase_02'),(w/2-.14,-.25,.845),0,.5);inst(var('anthurium_botany_01','_f'),(w/2-.14,-.25,.96),0,.7)
def shower(w,d):
    mesh('sg',[(0,0,0),(w,0,0),(w,0,2.2),(0,0,2.2)],[(0,1,2,3)],gcl())
    for a,b in(((0,0,0),(0,0,2.2)),((w,0,0),(w,0,2.2)),((0,0,2.2),(w,0,2.2))):tube('sf',[a,b],.01,gold(),2)
    lathe('rh',[(0,2.16),(.13,2.16),(.13,2.145),(0,2.14)],gold(),40,(w/2,d/2,0));tube('ra',[(w/2,d/2,2.16),(w/2,d/2,2.35),(w/2,d,2.35)],.01,gold());box('mx',(w/2-.09,d-.03,1.0),(w/2+.09,d,1.16),gold(),.01)
def start(extra=True):
    s=reset()
    for lg in('day','lamp'):bpy.context.view_layer.lightgroups.add(name=lg)
    return s
def finish(rotz=0,z_env='env'):
    """everything that is not tagged lamp is lit by the sky"""
    s=bpy.context.scene;s.render.film_transparent=True;s.cycles.film_transparent_glass=False

def framed(cx,z0,z1,w,pal,nm,y=-.05):
    """framed canvas on a wall along local x, face to -y"""
    box('art',(cx-w/2,y-.02,z0),(cx+w/2,y,z1),artm(nm,pal,1.),.004)
    for q in(((cx-w/2-.02,y-.03,z0-.02),(cx-w/2,y,z1+.02)),((cx+w/2,y-.03,z0-.02),(cx+w/2+.02,y,z1+.02)),((cx-w/2,y-.03,z0-.02),(cx+w/2,y,z0)),((cx-w/2,y-.03,z1),(cx+w/2,y,z1+.02))):box('af',*q,gold())
SEA_=((.01,.05,.12),(.03,.18,.28),(.66,.66,.6),(.62,.43,.18),(.84,.81,.75),(.05,.14,.22));SAND_=((.62,.55,.45),(.80,.76,.68),(.55,.38,.17),(.86,.84,.78),(.1,.22,.26),(.75,.7,.62))
