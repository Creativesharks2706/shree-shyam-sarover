from lib import *
import sys;sys.path.append(R+'venv311/lib/python3.11/site-packages')
from shapely.geometry import Polygon,Point,LineString
import numpy as np
D=28.;FH=3.5;NF=40;ROOF=D+NF*FH
def S(px,py):return ((px-22)/16.2,(1570-py)/16.2)
K2=[(268,232),(310,255),(345,300),(385,325),(540,327),(700,325),(740,300),(780,245),(815,232),(860,250),(890,345),(905,500),(948,690),(948,1120),(948,1560),(910,1740),(895,1830),(870,1960),(820,2000),(785,1985),(745,1935),(705,1910),(540,1908),(385,1910),(345,1935),(310,1980),(268,2000),(225,1975),(195,1880),(185,1700),(185,1240),(222,1195),(222,1060),(185,1020),(185,520),(195,360),(225,265)]
K1=[(268,232),(310,255),(345,300),(385,325),(540,327),(700,325),(740,300),(780,245),(815,232),(860,250),(890,345),(900,500),(905,700),(870,800),(870,1020),(905,1110),(900,1300),(890,1490),(862,1590),(815,1615),(780,1600),(740,1550),(700,1527),(540,1525),(385,1527),(345,1550),(310,1600),(268,1615),(225,1590),(195,1490),(185,1300),(182,1110),(217,1020),(217,800),(182,700),(185,500),(195,345),(225,265)]
T=[dict(k=K2,y=25.,n='B2'),dict(k=K1,y=75.6,n='B1')]
for t in T:
    w=(185+948)/2 if t['n']=='B2' else (182+905)/2
    t['o']=[(a/25.7,b/25.7) for b,a in [(x-w,y-232) for x,y in t['k']]]   # X along tower toward sea, Y across
    t['o']=[(x-1.3,y+t['y']) for x,y in t['o']]
    P=Polygon(chaikin(t['o'],3));P=P.buffer(0);t['P']=P;t['L']=P.bounds
def ring(P,step):
    c=list(P.exterior.coords)[:-1];return resample(c,step)
white=lambda:plain('white',(.86,.87,.88),.32,coat=.2)
def mats():
    g={}
    g['white']=white()
    def fg():
        n=N('facade');b=n.n('BsdfTransparent');b.inputs[0].default_value=(.10,.27,.42,1);q=n.n('BsdfGlossy');q.inputs[0].default_value=(.5,.78,1,1);q.inputs['Roughness'].default_value=.015
        gm=n.n('NewGeometry');wn=n.n('TexWhiteNoise',noise_dimensions='3D');v=n.co('Object',1);  # tiny tilt per pane keeps the reflections alive
        sn=n.n('Vector Math'.replace(' ','') ,operation='SNAP');n.l(v,sn.inputs[0]);sn.inputs[1].default_value=(1.5,1.5,3.5);n.l(sn.outputs[0],wn.inputs[0])
        su=n.n('VectorMath',operation='SUBTRACT');n.l(wn.outputs[1],su.inputs[0]);su.inputs[1].default_value=(.5,.5,.5);sc=n.n('VectorMath',operation='SCALE');n.l(su.outputs[0],sc.inputs[0]);sc.inputs['Scale'].default_value=.03
        ad=n.n('VectorMath',operation='ADD');n.l(gm.outputs['Normal'],ad.inputs[0]);n.l(sc.outputs[0],ad.inputs[1]);no=n.n('VectorMath',operation='NORMALIZE');n.l(ad.outputs[0],no.inputs[0]);n.l(no.outputs[0],q.inputs['Normal'])
        fr=n.n('Fresnel');gb=n.n('NewGeometry');n.l(n.math('ADD',1.6,n.math('MULTIPLY',gb.outputs['Backfacing'],1/1.6-1.6)),fr.inputs[0]);k=n.math('ADD',n.math('MULTIPLY',fr.outputs[0],.9),.2,True);lp=n.n('LightPath');k=n.math('MULTIPLY',k,n.math('SUBTRACT',1,lp.outputs['Is Shadow Ray']))
        x=n.n('MixShader');n.l(k,x.inputs[0]);n.l(b.outputs[0],x.inputs[1]);n.l(q.outputs[0],x.inputs[2]);return n.done(x)
    g['fac']=M('facade',fg);g['pav']=glass('pavg',(.22,.40,.48),1.,0,.1)
    g['rail']=glass('rail',(.82,.93,.97),1.,0,.05)
    g['mull']=plain('mull',(.05,.07,.09),.35,.6)
    g['int']=plain('intw',(.55,.5,.44),.8);g['intf']=plain('intf',(.5,.47,.43),.4)
    def lit():
        n=N('lit');a=n.n('Attribute',attribute_name='lit');e=n.n('Emission');n.l(n.mix(1.,a.outputs['Color'],(2.3,1.,.5),'MULTIPLY'),e.inputs[0]);e.inputs[1].default_value=55;return n.done(e)
    g['lit']=M('lit',lit)
    def mosaic(nm,dark):
        def f():
            n=N(nm);v=n.co('Object',1);vo=n.n('TexVoronoi',feature='F1',distance='CHEBYCHEV');n.l(v,vo.inputs[0]);vo.inputs['Scale'].default_value=2.2;vo.inputs['Randomness'].default_value=.25
            bw=n.n('RGBToBW');n.l(vo.outputs[1],bw.inputs[0])
            c=n.ramp(bw.outputs[0],[(0,(.0,.05,.16)),(.45,(.0,.2,.42)),(.75,(.02,.42,.68)),(1,(.3,.75,.92))] if not dark else [(0,(.0,.02,.1)),(.6,(.0,.07,.24)),(1,(.02,.25,.5))])
            b=n.bsdf(Base_Color=c,Roughness=.12,Coat_Weight=.6,Coat_Roughness=.03);return n.done(b)
        return M(nm,f)
    g['mos']=mosaic('mosaic',0);g['mosd']=mosaic('mosaicd',1)
    g['cyan']=emit('cyanled',(.1,.62,1.),9);g['cyans']=emit('cyansoft',(.25,.66,1.),.9);g['warm']=emit('warmled',(1,.72,.4),14)
    g['red']=plain('red',(.72,.008,.012),.28,coat=.5);g['redl']=emit('redl',(1,.015,.012),.55)
    return g
def water_mat(name='sea',pool=False):
    def f():
        n=N(name);v=n.co('Object',1)
        if pool:
            # tiled floor seen through moving water: refracted lookup, depth tint, sun caustics, fine ripples
            nn=n.n('TexNoise');n.l(v,nn.inputs[0]);nn.inputs[2].default_value=1.5;nn.inputs[3].default_value=3
            rf=n.n('VectorMath',operation='MULTIPLY_ADD');n.l(nn.outputs[1],rf.inputs[0]);rf.inputs[1].default_value=(.34,.34,0);n.l(v,rf.inputs[2])
            x=n.n('SeparateXYZ');n.l(rf.outputs[0],x.inputs[0]);j=n.math('MINIMUM',*[n.math('ABSOLUTE',n.math('SUBTRACT',n.math('FRACT',n.math('MULTIPLY',x.outputs[i],3.3)),.5)) for i in(0,1)])
            c=n.ramp(n.noise(v,.35,4),[(.3,(.0,.115,.17)),(.7,(.004,.21,.27))]);wn=n.n('TexWhiteNoise',noise_dimensions='2D');sn=n.n('VectorMath',operation='SNAP');n.l(rf.outputs[0],sn.inputs[0]);sn.inputs[1].default_value=(.303,.303,1);n.l(sn.outputs[0],wn.inputs[0])
            c=n.mix(n.math('MULTIPLY',wn.outputs[0],.45),c,(.0,.07,.13));c=n.mix(n.math('MULTIPLY',n.math('LESS_THAN',j,.022),.4),c,(.12,.42,.46))
            vo=n.n('TexVoronoi',feature='DISTANCE_TO_EDGE');n.l(rf.outputs[0],vo.inputs[0]);vo.inputs['Scale'].default_value=1.9;ca=n.ramp(vo.outputs[0],[(0,(1,1,1)),(.05,(.35,.35,.35)),(.16,(0,0,0))]);c=n.mix(n.math('MULTIPLY',ca,.5),c,(.22,.62,.66))
            h=n.math('ADD',n.noise(v,1.3,3,.5,1.2),n.math('MULTIPLY',n.noise(v,6,3),.22));b=n.bsdf(Base_Color=c,Roughness=.015,IOR=1.33,Normal=n.bump(h,.55,.2));n.l(c,b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=.5;n.m.cycles.emission_sampling='NONE';return n.done(b)
        x=n.n('SeparateXYZ');n.l(v,x.inputs[0])
        d=n.math('ADD',x.outputs[0],n.math('MULTIPLY',n.noise(v,.012,4),60))
        t=n.math('DIVIDE',n.math('SUBTRACT',d,128),150,True)
        big=n.noise(v,.006,5,.6,.6)
        c=n.ramp(t,[(0,(.022,.30,.36)),(.14,(.006,.20,.30)),(.5,(.002,.10,.20)),(1,(.001,.055,.13))])
        c=n.mix(n.ramp(big,[(.4,(0,0,0)),(.65,(.5,.5,.5))]),c,(.004,.15,.25))
        w1=n.noise(n.co('Object',(.05,.11,.1),(0,0,.5)),1,3,.55,.8);w2=n.noise(n.co('Object',(.22,.42,.3),(0,0,.9)),1,5,.6,1.);w3=n.noise(n.co('Object',(1.1,1.9,1),(0,0,.3)),1,4,.6,.6)
        h=n.math('ADD',n.math('ADD',n.math('MULTIPLY',w1,1.3),n.math('MULTIPLY',w2,.55)),n.math('MULTIPLY',w3,.14))
        b=n.bsdf(Base_Color=c,Roughness=.07,IOR=1.33,Normal=n.bump(h,.62,1.))
        return n.done(b)
    return M(name,f)
# ------------------------------------------------ towers
def tower(t,g,rnd):
    C=col(t['n']);use(C);P=t['P'];x0,y0,x1,y1=P.bounds;cx=(x0+x1)/2;yc=(y0+y1)/2
    G=P.buffer(-2.0).buffer(-.6).buffer(.6)
    GR=[p for p in ring(G,1.45)];ng=len(GR)
    # one facade storey: panes, mullions, rooms behind
    use(col(t['n']+'_f',C))
    V=[];F=[];mi=[]
    H=FH-.42
    def quad(a,b,z0,z1,m):
        k=len(V);V.extend([(a[0],a[1],z0),(b[0],b[1],z0),(b[0],b[1],z1),(a[0],a[1],z1)]);F.append((k,k+1,k+2,k+3));mi.append(m)
    for i in range(ng):quad(GR[i],GR[(i+1)%ng],0,H,0)
    def post(p,w,z0,z1,m,q=None):
        k=len(V);x,y=p
        V.extend([(x+sx*w,y+sy*w,z) for z in (z0,z1) for sx,sy in ((-1,-1),(1,-1),(1,1),(-1,1))]);F.extend([(k,k+1,k+5,k+4),(k+1,k+2,k+6,k+5),(k+2,k+3,k+7,k+6),(k+3,k,k+4,k+7)]);mi.extend([m]*4)
    for p in GR:post(p,.045,0,H,1)
    IN=G.buffer(-4.2).simplify(.3);ic=list(IN.exterior.coords)
    for a,b in zip(ic,ic[1:]):quad(a,b,0,H,2)
    step=3
    for i in range(0,ng,step):
        p=Point(GR[i]);q=IN.exterior.interpolate(IN.exterior.project(p));quad(GR[i],(q.x,q.y),0,H,2)
    fm=mesh(t['n']+'_fac',V,F,[g['fac'],g['mull'],g['int']],mi=mi);fm.location.z=D
    cm=lambda n:D+(n-1)*FH
    for n in range(2,NF+1):
        o=bpy.data.objects.new('fac',fm.data);o.location.z=cm(n);link(o)
    # lights and curtains per room
    LV=[];LF=[];LC=[];CV=[];CF=[]
    for n in range(1,NF+1):
        for i in range(0,ng,step):
            a=Point(GR[i]);b=Point(GR[(i+step)%ng]);m=Point((a.x+b.x)/2,(a.y+b.y)/2);q=IN.exterior.interpolate(IN.exterior.project(m))
            c=((m.x+q.x)/2,(m.y+q.y)/2);z=cm(n)+H-.03;k=len(LV);s=1.1
            LV+=[(c[0]-s,c[1]-s,z),(c[0]-s,c[1]+s,z),(c[0]+s,c[1]+s,z),(c[0]+s,c[1]-s,z)];LF.append((k,k+1,k+2,k+3))
            on=rnd.random()<.5;w=rnd.choice([(1,.66,.36),(1,.74,.46),(1,.82,.6),(.9,.9,1)]);l=rnd.uniform(.35,1.5) if on else 0;LC.append(tuple(x*l for x in w)+(1,))
            if rnd.random()<.6:   # drawn curtain in part of the window
                u=rnd.uniform(.2,.9);d=Vector((q.x-m.x,q.y-m.y)).normalized()*.25;p0=(a.x+d.x,a.y+d.y);p1=(a.x+(b.x-a.x)*u+d.x,a.y+(b.y-a.y)*u+d.y);k=len(CV)
                CV+=[(*p0,cm(n)),(*p1,cm(n)),(*p1,cm(n)+H),(*p0,cm(n)+H)];CF.append((k,k+1,k+2,k+3))
    lo=mesh('lit_'+t['n'],LV,LF,g['lit']);ca=lo.data.color_attributes.new('lit','FLOAT_COLOR','CORNER')
    for p,c in zip(lo.data.polygons,LC):
        for q in p.loop_indices:ca.data[q].color=c
    lo.lightgroup='lamp'
    mesh('curt_'+t['n'],CV,CF,plain('curt',(.75,.73,.69),.8))
    # wavy slabs
    base=ring(P,.55);n_=len(base)
    import itertools
    nx=[]
    for i in range(n_):
        a=base[i-1];b=base[(i+1)%n_];d=Vector((b[0]-a[0],b[1]-a[1])).normalized();nx.append((d.y,-d.x))
    if Polygon(base).exterior.is_ccw is False:nx=[(-a,-b) for a,b in nx]
    L=P.exterior.length
    for n in range(1,NF+2):
        z=cm(n);V=[];F=[];mi=[];prof=[]
        green=n in(22,23)
        for i,(p,q) in enumerate(zip(base,nx)):
            u=(p[0]-x0)/(x1-x0);end=max(0,1-min(u,1-u)/.17);end=end*end*(3-2*end)        # 1 at the narrow ends
            lob=min(1,abs(p[1]-yc)/((y1-y0)/2))**2
            s=i/n_*2*math.pi
            off=(.5*math.sin(3*s+n*.55)+.35*math.sin(7*s-n*.33))*(.55+.5*end)*.5-.12
            if green:off-=.5
            band=.42+end*(.62*lob+.12)+.1*math.sin(5*s+n*.4)*end                                 # height of the white edge
            x,y=p[0]+q[0]*off,p[1]+q[1]*off;prof.append((x,y,q,band))
        k=6
        for x,y,q,b in prof:
            up=b*.62;dn=b*.38+.1
            for a,h in ((-.9,-.3),(-.1,-dn),(.0,-dn+.07),(.0,up-.05),(-.07,up),(-.16,up)):V.append((x+q[0]*a,y+q[1]*a,z+h))
            V.append((x-q[0]*.18,y-q[1]*.18,z+.02))
        k=7
        for i in range(n_):
            j=(i+1)%n_
            for a in range(k-1):F.append((i*k+a,j*k+a,j*k+a+1,i*k+a+1));mi.append(0)
        o=mesh('slab%d'%n,V,F,[g['white']],True,mi)
        pts=[(x-q[0]*.2,y-q[1]*.2) for x,y,q,b in prof];pi=[(x-q[0]*.95,y-q[1]*.95) for x,y,q,b in prof]
        mesh('sf%d'%n,[(a,b,z+.01) for a,b in pts],[tuple(range(n_))],plain('tile',(.62,.58,.52),.3))
        mesh('sc%d'%n,[(a,b,z-.3) for a,b in pi],[tuple(range(n_-1,-1,-1))],g['white'])
        # glass rail
        RV=[];RF=[]
        for x,y,q,b in prof:
            e=b*.62
            RV+=[(x-q[0]*.12,y-q[1]*.12,z+e-.02),(x-q[0]*.12,y-q[1]*.12,z+1.18+.0*e)]
        for i in range(n_):
            j=(i+1)%n_
            if prof[i][3]*.62<1.1:RF.append((2*i,2*j,2*j+1,2*i+1))
        if n<=NF:mesh('rail%d'%n,RV,RF,g['rail'],True);tube('cap%d'%n,[(x-q[0]*.12,y-q[1]*.12,z+1.2) for x,y,q,b in prof],.022,plain('railcap',(.7,.72,.74),.25,1),2,True)
        # cyan LED under the edge, only lit at night
        if n%1==0:
            E=mesh('led%d'%n,[v for x,y,q,b in prof for v in ((x-q[0]*.25,y-q[1]*.25,z-b*.38-.105),(x-q[0]*.33,y-q[1]*.33,z-b*.38-.105))],[(2*i,2*((i+1)%n_),2*((i+1)%n_)+1,2*i+1) for i in range(n_)],g['cyans']);E.lightgroup='lamp'
    # structural fins between flats
    for i in range(0,ng,9):
        p=Point(GR[i]);q=P.exterior.interpolate(P.exterior.project(p));d=Vector((q.x-p.x,q.y-p.y));
        if d.length<.5 or d.length>3.2:continue
        d=d.normalized();a=math.atan2(d.y,d.x);box('fin',(p.x,p.y-.1,D),(p.x+1.5,p.y+.1,ROOF),g['white'],rot=a,loc=(p.x,p.y))
    use(C);core=G.buffer(-4.3);prism('core',list(core.exterior.coords)[:-1],D,ROOF,g['int'])
    return GR
def palm(rnd,h=8.,nm='palm',fr=26):
    c=bpy.data.collections.new(nm);use(c)
    bark=tex('bark','palm_tree_bark',1.2,bump=1.)
    def lf():
        n=N('frond');o=n.n('ObjectInfo');v=n.co('Object',1);c=n.ramp(n.noise(v,1.5,2),[(.3,(.03,.085,.012)),(.7,(.085,.17,.028))]);b=n.bsdf(Base_Color=c,Roughness=.38,Transmission_Weight=0.);t=n.n('BsdfTranslucent');n.l(n.mix(1.,c,(1.6,1.7,.6),'MULTIPLY'),t.inputs[0]);x=n.n('MixShader');x.inputs[0].default_value=.28;n.l(b.outputs[0],x.inputs[1]);n.l(t.outputs[0],x.inputs[2]);return n.done(x)
    leaf=M('frond',lf);lean=rnd.uniform(-.06,.06);prof=[]
    for i in range(61):
        z=h*i/60;r=.19*(1-.35*i/60)+.1*math.exp(-i/4)+(.012 if i%2 else 0);prof.append((r,z))
    o=lathe('trunk',prof,bark,14)
    for v in o.data.vertices:v.co.x+=lean*h*(v.co.z/h)**2
    top=Vector((lean*h,0,h));V=[];F=[]
    for k in range(fr):
        az=k*2.39996+rnd.uniform(-.2,.2);el=math.radians(78-95*(k/fr)**.8);L=h*.42*rnd.uniform(.9,1.1)*(1 if k>3 else .7)
        d=Vector((math.cos(az),math.sin(az),0));p=top.copy();a=el;pts=[];ns=46
        for s in range(ns+1):
            pts.append(p.copy());a-=math.radians(1.1+2.2*(s/ns));p=p+(d*math.cos(a)+Vector((0,0,1))*math.sin(a))*(L/ns)
        side=Vector((-d.y,d.x,0))
        for s in range(ns):   # rachis
            w=.022*(1-s/ns)+.005;k0=len(V);V+=[pts[s]-side*w,pts[s]+side*w,pts[s+1]+side*w,pts[s+1]-side*w];F.append((k0,k0+1,k0+2,k0+3))
        for s in range(5,ns):
            u=(s-5)/(ns-5);ll=L*.24*math.sin(math.pi*min(1,.12+u*.88))**.6*(1-.35*u)
            t=(pts[s+1]-pts[s]).normalized();up=side.cross(t)
            if up.z<0:up=-up
            for sg in (-1,1):
                for off in (0,.5):
                    b=pts[s]+(pts[s+1]-pts[s])*off;dr=(side*sg*.86+t*.55+up*.22+Vector((0,0,-.12))+Vector((rnd.uniform(-.07,.07),rnd.uniform(-.07,.07),rnd.uniform(-.08,.05)))).normalized();w=t*.017
                    m=b+dr*ll*.5;e=b+dr*ll+Vector((0,0,-ll*.3*(1+u)));k0=len(V);V+=[b-w,b+w,m+w*1.15,m-w*1.15,e];F+=[(k0,k0+1,k0+2,k0+3),(k0+3,k0+2,k0+4)]
    mesh('fronds',V,F,leaf,True);return c
def boat(g):
    """46 m motor yacht, bow to +x, origin at waterline amidships"""
    c=bpy.data.collections.new('yacht');use(c);w=plain('gel',(.9,.91,.92),.12,coat=1.);dk=plain('yglass',(.008,.012,.02),.03,coat=1.);tk=tex('teak','wood_floor_deck',1.5);L=46
    def half(x,z):  # half beam
        u=(x+L/2)/L;f=(1-max(0,(u-.42)/.58)**2.3);return 4.3*f*(.55+.45*min(1,(z+1)/3.4))*(.93+.07*min(1,u/.1))
    V=[];F=[];nx,nz=40,9
    for i in range(nx+1):
        for s in (1,-1):
            for k in range(nz+1):
                z=-1+4.6*k/nz;x=-L/2+L*i/nx;u=i/nx;x+=(z-3)*.9*max(0,(u-.55)/.45);zz=z+max(0,(u-.35)/.65)**2*.9*(k/nz);V.append((x,s*half(-L/2+L*i/nx,z),zz))
    q=nz+1
    for i in range(nx):
        for s in (0,1):
            for k in range(nz):
                a=(i*2+s)*q+k;b=((i+1)*2+s)*q+k;F.append((a,b,b+1,a+1) if s==0 else (a,a+1,b+1,b))
        F.append(((i*2)*q+nz,((i+1)*2)*q+nz,((i+1)*2+1)*q+nz,(i*2+1)*q+nz))
    F.append(tuple([k for k in range(nz+1)]+[q+k for k in range(nz,-1,-1)]))
    mesh('hull',V,F,w,True)
    for y in (1,-1):   # hull windows
        for x in range(-12,10,3):box('port',(x,y*4.05,1.5),(x+1.9,y*4.32,2.05),dk,.1)
    def deck(x0,x1,b,z,h,rk=2.2):
        for m,i,z0,z1 in ((dk,0.,z,z+h*.72),(w,-.35,z+h*.66,z+h)):
            bb=b-i;pl=[(x0-(.6 if m is w else 0),bb),(x1-rk-2.5,bb),(x1-.6,bb*.55),(x1+(.5 if m is w else 0),0),(x1-.6,-bb*.55),(x1-rk-2.5,-bb),(x0-(.6 if m is w else 0),-bb)];o=prism('dk',pl,z0,z1,m,bev=.15)
            for v in o.data.vertices:
                if v.co.z>z0+.1 and v.co.x>x1-rk-3:v.co.x-=rk*.6
    deck(-15,13,3.55,3.6,2.5);deck(-11,8.5,3.1,6.1,2.4);deck(-7,4,2.5,8.5,2.1)
    box('aft',(-22.5,-3.6,3.62),(-14,3.6,3.68),tk);box('m',(-3,-.5,10.5),(-1.2,.5,13),w,.2);lathe('dome',[(0,.9),(.5,.7),(.65,.2),(.6,0)],w,24,(-.2,1.3,10.6));lathe('dome',[(0,.9),(.5,.7),(.65,.2),(.6,0)],w,24,(-.2,-1.3,10.6))
    box('swim',(-25.5,-3.3,.4),(-22.5,3.3,.7),tk,.05)
    for y in (1,-1):
        tube('rl',[(x,y*(half(x,3.6)-.15),4.55+max(0,((x+L/2)/L-.35)/.65)**2*.9) for x in range(-20,23,2)],.03,plain('chrome',(.8,.8,.82),.1,1),2)
        e=box('yl',(-15,y*3.6,3.7),(8,y*3.63,3.76),g['cyan']);e.lightgroup='lamp'
    for x in (-19,-17):box('sofa',(x,-2,3.68),(x+.9,2,4.3),plain('ysofa',(.8,.78,.74),.8),.15)
    return c
def build(full=True):
    rnd=random.Random(7);s=bpy.context.scene;g=mats()
    for lg in('day','lamp'):bpy.context.view_layer.lightgroups.add(name=lg)
    tr=[tower(t,g,rnd) for t in T]
    # -------- roof ring
    use(col('roof'));z=ROOF
    A_=Polygon([(-1.3,11.5),(70,11.5),(70,39),(58,40.5),(54,52),(52.5,60),(52.8,89.5),(-1.3,89.5)]).buffer(3.2).buffer(-2.)
    hole=Polygon([(11,41),(41,41),(41,60),(11,60)]).buffer(2).buffer(-.5)
    def sm(P,n=.6):return resample(chaikin(resample(list(P.exterior.coords)[:-1],3),2),n)
    oa=sm(A_);oh=sm(hole)
    def band(p,zt,f,mt,nm,flip=1,bul=.9):
        n=len(p);V=[];F=[];m=7;cw=Polygon(p).exterior.is_ccw
        for i in range(n):
            a=p[i-1];b=p[(i+1)%n];d=Vector((b[0]-a[0],b[1]-a[1])).normalized();q=(d.y,-d.x) if cw else (-d.y,d.x);h=f(p[i])
            for k in range(m+1):
                u=k/m;o=bul*math.sin(u*math.pi*.9)*flip;V.append((p[i][0]+q[0]*o,p[i][1]+q[1]*o,zt-h*u))
        for i in range(n):
            j=(i+1)%n
            for k in range(m):F.append((i*(m+1)+k,i*(m+1)+k+1,j*(m+1)+k+1,j*(m+1)+k))
        o=mesh(nm,V,F,mt,True);return V,m
    gap=lambda p:max(0,1-abs(p[1]-50.5)/10.5)   # 1 midway between the towers
    dep=lambda p:5.2+2.6*(math.cos((1-gap(p))*math.pi)+1)*0+ (3.4*(1-gap(p))**2 if 36<p[1]<65 else 0)
    zt=z+4.2;VB,m=band(oa,zt,dep,g['mos'],'crown');band(oh,zt-.5,dep,g['mosd'],'crownin',-1,.5)
    # underside of the bridge
    from shapely.ops import triangulate
    n=len(oa);prism('deckslab',[(a,b) for a,b in sm(A_.buffer(-.3),1.5)],z+.2,z+2.6,g['mosd'])
    tube('caprail',[(x,y,zt+1.15) for x,y in oa],.04,plain('railcap',(.7,.72,.74),.25,1),2,True)
    mesh('crail',[v for x,y in oa for v in((x,y,zt),(x,y,zt+1.15))],[(2*i,2*((i+1)%n),2*((i+1)%n)+1,2*i+1) for i in range(n)],g['rail'],True)
    for ring_,zz in((oa,zt+.02),):
        o=tube('cled',[(x,y,zz) for x,y in ring_],.09,g['cyan'],2,True);o.lightgroup='lamp'
    pt=oa;mesh('rwater',[(x,y,zt-.25) for x,y in pt],[tuple(range(len(pt)))],water_mat('pool',True)).lightgroup='lamp'
    Q=A_.buffer(-5.2);hp=hole.buffer(1.2);pv=tex('paver','pavement_03',3.,tint=(1.1,1.02,.92))
    qd=Q.difference(hp);ii=sm(Q,1.2);prism('rdeck',ii,zt-.6,zt-.05,pv)
    h2=sm(hp,1.2)  # dark opening suggested by raised planter round the void
    prism('void',h2,zt-.04,zt+.0,plain('voidd',(.02,.05,.1),.1));VOID=h2;ring2=sm(hp.buffer(1.1),1.2);prism('vpl',ring2,zt-.04,zt+.42,plain('podw',(.82,.79,.73),.6));prism('vin',sm(hp.buffer(-.15),1.2),zt+.3,zt+.43,plain('voidd',(.02,.05,.1),.1));mesh('vsoil',[(x,y,zt+.425) for x,y in sm(hp.buffer(.95),1.2)],[tuple(range(len(sm(hp.buffer(.95),1.2))))],plain('soilx',(.05,.035,.022),.95));globals()['HPOLY']=hp
    # penthouse pavilions with lifted glass crown
    for t,x0,x1,hh in((T[0],6,26,9.5),(T[1],6,24,6.5)):
        y=t['y'];o=[(x0,y-9),(x1,y-9),(x1+3,y),(x1,y+9),(x0,y+9),(x0-2,y)];o=resample(chaikin(o,3),1.5);prism('pv',o,zt,zt+hh*.62,g['pav']);prism('pvr',[((a-x0)*1.1+x0-.9,(b-y)*1.1+y) for a,b in o],zt+hh*.62,zt+hh*.62+.5,g['white'],bev=.15)
        o2=[((a-x0)*.8+x0+1,(b-y)*.8+y) for a,b in o];prism('pv2',o2,zt+hh*.66,zt+hh,g['mos']);tube('pl',[(a,b,zt+hh) for a,b in o2],.1,g['cyan'],2,True).lightgroup='lamp'
    # -------- podium
    use(col('podium'));X1=84.;Y0=0.;Y1=95.;gz=2.6
    def perf():
        n=N('perf');v=n.co('Object',1);b=n.n('TexBrick',offset=.5);n.l(n.co('Object',1,(0,math.pi/2,0)),b.inputs[0])
        x=n.n('SeparateXYZ');n.l(v,x.inputs[0]);u=n.math('ADD',x.outputs[0],x.outputs[1])
        def saw(a,f):return n.math('ABSOLUTE',n.math('SUBTRACT',n.math('FRACT',n.math('MULTIPLY',a,f)),.5))
        d=n.math('ADD',saw(u,1.25),saw(x.outputs[2],1.25));hl=n.math('LESS_THAN',d,n.math('ADD',.16,n.math('MULTIPLY',n.noise(v,.07,3),.42)))
        gr=n.math('GREATER_THAN',n.math('MAXIMUM',saw(u,.25),saw(x.outputs[2],.3125)),.494)
        c=n.mix(hl,(.84,.845,.85),(.16,.19,.22));c=n.mix(gr,c,(.5,.51,.52));return n.done(n.bsdf(Base_Color=c,Roughness=.4,Normal=n.bump(n.math('SUBTRACT',1,hl),.7,.05)))
    pf=M('perf',perf);dark=plain('slit',(.02,.035,.05),.15,coat=.5)
    zt=D+.9;lean=4.5
    P8=[(-1.5,Y0),(X1-lean,Y0),(X1-lean,Y1),(-1.5,Y1)];Pt=[(-1.5,Y0),(X1,Y0-1.),(X1,Y1+6.),(-1.5,Y1)]
    zb=gz+5.4;V=[(x,y,zb) for x,y in P8]+[(x,y,zt) for x,y in Pt];mesh('pod',V,[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(3,2,1,0)],pf)
    # ground floor glass + columns
    prism('gfg',[(2,3),(X1-lean-4,3),(X1-lean-4,Y1-3),(2,Y1-3)],gz,zb,g['fac']);prism('gfi',[(10,10),(X1-lean-14,10),(X1-lean-14,Y1-10),(10,Y1-10)],gz,zb-.05,g['int'])
    for y in np.linspace(4,Y1-4,14):cyl('pc',.45,zb-gz,g['white'],(X1-lean-1.6,y,gz),24)
    o=mesh('glit',[(20,6,zb-.1),(20,Y1-6,zb-.1),(X1-lean-5,Y1-6,zb-.1),(X1-lean-5,6,zb-.1)],[(0,1,2,3)],emit('glit',(1,.75,.48),2.2));o.lightgroup='lamp'
    def sea(y,h,off=.06):  # point on the leaning sea face; h 0..1 up
        zz=zb+(zt-zb)*h;u=h;yy=y*(1-0)+(y-Y0)/(Y1-Y0)*(7*h)-1*h;return Vector((X1-lean+lean*u+off,yy,zz))
    def strip(path,w,mt,lg=None,off=.06):
        V=[];F=[]
        for i,(y,h) in enumerate(path):
            a=path[max(0,i-1)];b=path[min(len(path)-1,i+1)];H=(zt-zb);d=Vector((b[0]-a[0],(b[1]-a[1])*H)).normalized();nn=(-d.y*w/2,d.x*w/2/H);V+=[sea(y+nn[0],h+nn[1],off),sea(y-nn[0],h-nn[1],off)]
        for i in range(len(path)-1):F.append((2*i,2*i+1,2*i+3,2*i+2))
        o=mesh('strip',V,F,mt)
        if lg:o.lightgroup=lg
    for i,(h,y) in enumerate(((.80,62),(.66,70),(.52,78))):
        strip([(0,h),(y-6,h),(y,h),(y-9,.2-.02*i)][:],.85,dark);strip([(y,h-.03),(y-8.6,.24)],.16,g['cyan'],'lamp',.1);strip([(0,h-.028),(y-1.5,h-.028)],.1,g['cyan'],'lamp',.1)
    for y in(84,89):strip([(y+4,.85),(y-5,.12)],1.1,dark)
    # DANUBE
    f=bpy.data.fonts.load('/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf')
    def sign(body,size,loc,rz,mt,tilt=0,ext=.22):
        c=bpy.data.curves.new(body,'FONT');c.body=body;c.font=f;c.size=size;c.extrude=ext;c.bevel_depth=.03;c.shear=.28;c.align_x='CENTER';c.space_character=.97
        o=bpy.data.objects.new(body,c);c.materials.append(mt);c.materials.append(mt);o.rotation_euler=(math.pi/2-tilt,0,rz);o.location=loc;return link(o)
    tl=math.atan2(lean,zt-zb);p=sea(28,.22,.35);sign('DANUBE',9.,p,math.pi/2,g['red'],-tl)
    q=sign('DANUBE',9.,p+Vector((.0,0,0)),math.pi/2,g['redl'],-tl,.262);q.lightgroup='lamp';q.scale=(1.0,1.0,1)
    sign('DANUBE',3.2,(4+T[0]['y']*0+T[0]['P'].bounds[2]-1.2,T[0]['y'],ROOF+.6),math.pi/2,g['red'])
    # infinity pool rim in blue glass
    zd=D+.1
    V=[];F=[]
    for i in range(60):
        y=17+(Y1+5-17)*i/59;V+=[(X1+.28,y,D-2.3),(X1+.42,y,D+.95)]
    mesh('rim',V,[(2*i,2*i+2,2*i+3,2*i+1) for i in range(59)],g['mos'],True);box('riml',(X1+.3,17,D-2.45),(X1+.46,Y1+5,D-2.32),g['cyan']).lightgroup='lamp'
    # -------- amenity deck, traced from the first-floor amenities sheet
    use(col('deck'));grass=tex('grass','leafy_grass',2.6,tint=(.85,1.05,.6))
    mesh('gr',[(-1.4,.2,zd),(X1-.1,.2,zd),(X1-.1,Y1,zd),(-1.4,Y1,zd)],[(0,1,2,3)],grass)
    def poly(pts,z,mt,nm='pl',th=0,sub=2):
        q=chaikin([S(*p) for p in pts],sub)
        return prism(nm,q,z-th,z,mt,bev=0) if th else mesh(nm,[(x,y,z) for x,y in q],[tuple(range(len(q)))],mt)
    def path(pts,w,z,mt,nm='path',closed=False):
        p=[S(*q) for q in pts];P_=LineString(chaikin_open(p,3)).buffer(w/2,join_style=1)
        q=resample(list(P_.exterior.coords)[:-1],.5);return mesh(nm,[(x,y,z) for x,y in q],[tuple(range(len(q)))],mt)
    def chaikin_open(p,n):
        for _ in range(n):
            q=[p[0]]
            for a,b in zip(p,p[1:]):q+=[(a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25),(a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75)]
            p=q+[p[-1]]
        return p
    pw=water_mat('pool',True)
    SEA=[(1085,28),(1100,70),(1130,150),(1190,250),(1225,320),(1240,400),(1225,480),(1185,600),(1155,700),(1150,770),(1185,870),(1240,960),(1290,1050),(1315,1130),(1318,1210),(1290,1300),(1230,1420),(1180,1500),(1168,1565)]
    pl=[S(*p) for p in SEA];pl=chaikin_open(pl,3);edge=pl;pool=[(X1+.25,Y1+5.)]+[(pl[0][0]+1,Y1+5)]+pl+[(X1+.25,0)];mesh('poolw',[(x,y,D+.72) for x,y in pool],[tuple(range(len(pool)))],pw).lightgroup='lamp'
    deckt=tex('ipe','wood_floor_deck',2.2,tint=(1.0,.82,.68));sand=M('sandm',lambda:(lambda n:(lambda v:(lambda h:n.done(n.bsdf(Base_Color=n.ramp(h,[(.3,(.42,.32,.2)),(.7,(.62,.5,.34))]),Roughness=.95,Normal=n.bump(n.math('ADD',n.noise(v,4,3),n.math('MULTIPLY',n.noise(v,45,4),.35)),.9,.05))))(n.noise(v,3,8,.7)))(n.co('Object',1)))(N('sandm')))
    BW=[(900,70),(1010,55),(1085,75),(1150,220),(1185,320),(1190,420),(1140,540),(1065,640),(1040,730),(1070,830),(1140,940),(1240,1050),(1285,1130),(1290,1200),(1260,1310),(1200,1430),(1172,1500)]
    path([(900,70),(1010,55),(1085,75),(1150,220),(1185,320),(1190,420),(1140,540),(1065,640),(1040,730),(1070,830),(1140,940),(1240,1050),(1285,1130),(1290,1200),(1260,1310),(1200,1430),(1172,1500)],3.0,D+.78,deckt,'boardwalk')
    poly([(1222,420),(1235,520),(1180,620),(1155,720),(1160,790),(1240,960),(1300,1060),(1310,1090),(1262,1060),(1160,930),(1090,830),(1062,730),(1085,640),(1160,540)],D+.8,sand,'beach')
    jog=M('jog',lambda:(lambda n:(lambda v:(lambda f:n.done(n.bsdf(Base_Color=n.mix(n.math('MULTIPLY',n.noise(v,.7,5),.4),n.ramp(f,[(.35,(.26,.075,.045)),(.62,(.46,.15,.09)),(.72,(.60,.34,.26))]),(.24,.09,.06)),Roughness=.9,Normal=n.bump(f,.8,.01))))(n.noise(v,140,3,.7)))(n.co('Object',1)))(N('jog')));loop=[(75,90),(180,100),(330,110),(520,90),(700,115),(860,135),(1010,190),(1110,270),(1135,350),(1100,430),(980,500),(880,570),(845,660),(870,760),(950,860),(1080,950),(1200,1050),(1262,1130),(1275,1190),(1230,1270),(1110,1370),(960,1430),(800,1445),(640,1400),(560,1400),(430,1470),(330,1480),(200,1415),(110,1415),(75,1480),(95,1525)]
    path(loop,2.2,D+.16,jog,'jog');stone=tex('paver','pavement_03',3.,tint=(1.1,1.02,.92))
    path([(570,140),(740,150),(900,185),(1030,255),(1075,345),(1030,430),(900,510),(760,540),(640,560)],3.2,D+.14,stone);path([(40,930),(200,905),(400,890),(600,890),(780,905),(900,960),(1020,1010),(1170,1080),(1235,1150),(1240,1200),(1180,1290),(1060,1370),(900,1405)],2.8,D+.14,stone);path([(200,615),(360,640),(480,590),(650,580),(715,640),(740,750),(790,850),(830,920)],3.4,D+.15,stone)
    poly([(655,540),(900,520),(830,600),(760,690),(730,680),(700,590)],D+.15,stone)
    a=S(50,838);b=S(373,677);box('padel',(*a,zd),(*b,D+.2),plain('padel',(.62,.2,.22),.8));a=S(420,858);b=S(637,641);box('bball',(*a,zd),(*b,D+.2),plain('bb1',(.02,.12,.26),.7));a=S(440,848);b=S(637,651);box('bball2',(*a,zd),(*b,D+.21),plain('bb2',(.06,.2,.34),.7));a=S(440,780);b=S(547,720);box('key',(*a,zd),(*b,D+.22),plain('bb3',(.0,.08,.2),.7))
    wl=plain('wline',(.9,.9,.9),.7);a=S(212,845);b=S(212,672);box('net',(a[0]-.03,a[1],D+.2),(a[0]+.03,b[1],D+1.1),plain('net',(.1,.1,.1),.8))
    for p,q in(((50,838),(373,838)),((50,677),(373,677)),((132,838),(132,677)),((292,838),(292,677)),((132,757),(292,757))):
        a=S(*p);b=S(*q);box('ln',(a[0]-.03,a[1]-.03,D+.2),(b[0]+.03,b[1]+.03,D+.212),wl)
    for cx,cy in((1148,92),(1183,180),(1240,268)):  # sunken seats in the pool
        x,y=S(cx,cy);lathe('pod',[(1.5,.1),(1.5,.55),(1.55,.62),(1.95,.62),(2.05,.95),(2.3,1.05),(2.42,1.),(2.45,.2)],plain('podw',(.82,.79,.73),.6),48,(x,y,D+.2));lathe('podc',[(1.5,1.02),(1.56,1.14),(1.98,1.14),(2.02,1.02)],plain('podb',(.02,.2,.42),.7),48,(x,y,D-.2));cyl('podf',1.52,.1,deckt,(x,y,D+.3));cyl('podt',.55,.42,deckt,(x,y,D+.4))
    # boat-shaped pavilions: two open levels with planted roof
    for t,pts in((T[1],[(655,150),(820,160),(930,215),(1030,300),(1042,345),(1030,390),(930,470),(820,525),(655,535)]),(T[0],[(640,940),(975,942),(1060,985),(1180,1070),(1250,1150),(1258,1190),(1240,1240),(1170,1310),(1070,1365),(975,1390),(640,1392)])):
        q=chaikin([S(*p) for p in pts],3);PP=Polygon(q)
        for lv in(0,1):
            zz=D+FH*(lv+1);o=resample(list(PP.buffer(1.3-.6*lv).exterior.coords)[:-1],.8);prism('sl',o,zz-.35,zz+.12,g['white'],bev=.08);tube('ld',[(x,y,zz-.36) for x,y in o],.05,g['warm'],1,True).lightgroup='lamp'
            gl=resample(list(PP.buffer(-2.6).exterior.coords)[:-1],1.5);n=len(gl);zq=D+.15+FH*lv;mesh('pg',[v for x,y in gl for v in((x,y,zq),(x,y,zq+3.2))],[(2*i,2*((i+1)%n),2*((i+1)%n)+1,2*i+1) for i in range(n)],g['pav'])
            for x,y in gl[::2]:box('pm',(x-.04,y-.04,zq),(x+.04,y+.04,zq+3.2),g['mull'])
            if lv==0:
                for x,y in resample(list(PP.buffer(-.5).exterior.coords)[:-1],6.5):cyl('pcol',.34,3.2,g['white'],(x,y,D+.1),28)
            n=len(o);RV=[v for x,y in o for v in((x,y,zz+.1),(x,y,zz+1.2))];o3=mesh('prl',RV,[(2*i,2*((i+1)%n),2*((i+1)%n)+1,2*i+1) for i in range(n)],g['rail'],True)
        o=[(x,y) for x,y in resample(list(PP.buffer(-1.3).exterior.coords)[:-1],1.5)];prism('gs',o,D+2*FH+.1,D+2*FH+.45,grass);t['roofgreen']=PP
        c=list(PP.buffer(-3).exterior.coords);xs=[p[0] for p in c];box('plit',(min(xs),t['y']-7,D+3.0),(max(xs)-8,t['y']+7,D+3.04),emit('glit',(1,.75,.48),2.2)).lightgroup='lamp'
    # furniture on the deck
    lc=bpy.data.collections.new('loungerC');use(lc);fw=plain('lfr',(.75,.73,.7),.4);cu=tex('lcu','rough_linen',.8,tint=(2.72,1.8,1.06))
    box('b',(-1,-.33,.22),(.45,.33,.28),fw,.02);box('c',(-.98,-.31,.28),(.42,.31,.4),cu,.05,3)
    for x in(-.9,.35):
        for y in(-.28,.28):box('l',(x-.025,y-.025,0),(x+.025,y+.025,.24),fw)
    bk=box('k',(.4,-.31,.28),(1.1,.31,.4),cu,.05,3);bk.rotation_euler.y=-.75;bk.location=(.68,0,.57)
    um=bpy.data.collections.new('umbC');use(um);cyl('p',.03,2.5,g['mull'],(0,0,0),12);lathe('t',[(0,2.72),(1.0,2.5),(1.75,2.22),(1.72,2.2),(1,2.46),(0,2.66)],plain('umbf',(.85,.83,.78),.8),8,(0,0,0),False)
    use(bpy.data.collections['deck'])
    for cx,cy,r in((1075,105,-2.0),(1083,122,-2),(1090,140,-2),(1110,185,-2),(1120,200,-2),(1130,216,-2),(1158,272,-2.05),(1165,290,-2),(1175,308,-2),(1250,1040,2.3),(1262,1055,2.3),(1274,1072,2.4),(1290,1100,2.6),(1297,1118,2.7),(1308,1168,3.0),(1308,1180,3.1),(1306,1200,3.1),(1290,1245,-2.8),(1284,1265,-2.7),(1262,1306,-2.6),(1250,1322,-2.6),(1240,1340,-2.5)):
        x,y=S(cx,cy);inst(lc,(x-.3,y,D+.8),r+math.pi/2*0)
    for cx,cy in((1095,160),(1140,240),(1262,1030),(1288,1085),(1300,1145),(1296,1225),(1255,1290),(900,180),(965,218),(1030,262),(1045,412),(965,465),(893,508),(1028,525),(930,587),(922,762),(1000,850),(1160,1410),(1100,1448)):
        x,y=S(cx,cy);inst(um,(x,y,D+.3),rnd.random()*6)
    # planting
    pal=[palm(rnd,h,'palm%d'%i) for i,h in enumerate((6.5,8,9.5))]
    use(bpy.data.collections['deck']);sh=[gltf(k) for k in('shrub_03','fern_02','calathea_orbifolia_01','anthurium_botany_01')]
    for k in list(sh):
        pass
    keep=Polygon([S(900,40),S(1180,300),S(1180,420),S(1050,640),S(1030,740),S(1230,1060),S(1285,1180),S(1180,1500),S(1160,1560),S(30,1560),S(30,40)])
    bt=[t['P'].buffer(.8) for t in T]+[t['roofgreen'].buffer(1.5) for t in T]
    jl=LineString([S(*p) for p in loop]).buffer(1.6).union(LineString(chaikin_open([S(*p) for p in BW],3)).buffer(2.3)).union(Polygon([S(1222,420),S(1180,620),S(1155,720),S(1310,1090),S(1160,930),S(1062,730),S(1160,540)]).buffer(1.2))
    def free(x,y):
        p=Point(x,y);return keep.contains(p) and not any(b.contains(p) for b in bt) and not jl.contains(p)
    c=0
    while c<46:
        x,y=rnd.uniform(0,80),rnd.uniform(1,94);i,j=x*16.2+22,1570-y*16.2
        if free(x,y) and not(30<i<660 and 620<j<930):inst(rnd.choice(pal),(x,y,D+.1),rnd.random()*6.3,rnd.uniform(.75,1.1));c+=1
    c=0
    while c<520:
        x,y=rnd.uniform(0,80),rnd.uniform(1,94);i,j=x*16.2+22,1570-y*16.2
        if free(x,y) and not(30<i<660 and 620<j<930):k=rnd.randrange(4);inst(sh[k],(x,y,D+.1),rnd.random()*6.3,rnd.uniform(1.6,3.2)*(1 if k else 2));c+=1
    for t in T:
        b=t['roofgreen'].buffer(-2.2);xm,ym,xM,yM=b.bounds;c=0
        while c<40:
            x,y=rnd.uniform(max(xm,t['P'].bounds[2]+.5),xM),rnd.uniform(ym,yM)
            if b.contains(Point(x,y)):inst(rnd.choice(sh[1:]),(x,y,D+2*FH+.4),rnd.random()*6,rnd.uniform(1.5,3));c+=1
                
        for s_ in(-3,3):inst(pal[0],(xM-5,t['y']+s_,D+2*FH+.4),rnd.random()*6,.8)
    zr=ROOF+4.15;wd=box('rw',(51,34,zr),(64.5,60,zr+.03),deckt) if 0 else None
    for y in np.arange(20,80,3.1):
        for x in((58.5,) if y<42 else (49.3,) if y>56 else ()):inst(lc,(x,y,zr+.02),0)
    for y in np.arange(21.5,80,6.2):
        for x in((58.3,) if y<42 else (49.1,) if y>56 else ()):inst(um,(x,y,zr),0)
    for cx,cy in((52,46.5),(52,54)):
        cyl('jac',1.7,.55,plain('podw',(.82,.79,.73),.6),(cx,cy,zr),64);cyl('jw',1.45,.02,pw,(cx,cy,zr+.55),64,.001).lightgroup='lamp';o=tube('jl',[(cx+math.cos(a)*1.47,cy+math.sin(a)*1.47,zr+.57) for a in np.linspace(0,6.283,60)[:-1]],.02,g['cyan'],2,True);o.lightgroup='lamp'
    use(bpy.data.collections['deck'])
    # rooftop planting and floor-22 greens
    for i in range(34):
        u=rnd.random();x,y=rnd.choice([(rnd.uniform(28,50),rnd.uniform(33,38)),(rnd.uniform(6,50),rnd.uniform(63,67)),(rnd.uniform(4,8),rnd.uniform(36,66)),(rnd.uniform(45,49),rnd.uniform(40,62)),(rnd.uniform(52,64),rnd.uniform(16,34))]);inst(rnd.choice(pal),(x,y,ROOF+4.1),rnd.random()*6,rnd.uniform(.5,.75))
    for q_,st in((.75,.42),(.3,.5)):
        for x,y in resample(list(HPOLY.buffer(q_).exterior.coords)[:-1],st):inst(rnd.choice(sh),(x,y,ROOF+4.6),rnd.random()*6.3,rnd.uniform(.5,.85))
    for t in T:
        r_=ring(t['P'].buffer(-1.0),1.0)
        for x,y in r_:inst(rnd.choice(sh[1:3]),(x,y,D+21*FH+.1),rnd.random()*6,rnd.uniform(1.8,3.2))
    globals().update(PALMS=pal,SHR=sh,G=g,LOUNGER=lc,UMB=um,DECKT=deckt,GRASS=grass,STONE=stone,SIGN=sign)
    return g
def site(g):
    rnd=random.Random(3);use(col('site'));gz=2.5;pal=PALMS
    shore=[(112,-700),(106,-420),(103,-220),(101,-90),(100,0),(101,110),(108,220),(128,360),(170,540),(235,760),(330,1000),(450,1240),(520,1500)]
    back=[(300,1560),(120,1300),(-60,1000),(-190,700),(-260,400),(-290,100),(-300,-200),(-280,-700)]
    sh_=[]
    from mathutils.geometry import interpolate_bezier
    def smooth(p):
        for _ in range(3):
            q=[p[0]]
            for a,b in zip(p,p[1:]):q+=[(a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25),(a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75)]
            p=q+[p[-1]]
        return p
    shs=smooth(shore);land=shs+back;ground=tex('earth','leafy_grass',6.,tint=(.5,.72,.3));mesh('land',[(x,y,gz) for x,y in land],[tuple(range(len(land)))],ground)
    sea=mesh('sea',[(-16000,-16000,0),(16000,-16000,0),(16000,16000,0),(-16000,16000,0)],[(0,1,2,3)],water_mat())
    # rock revetment
    rocks=[];rk=plain('rk',(.36,.33,.29),.95)
    def rkm():
        n=N('rock');v=n.co('Object',1);o=n.n('ObjectInfo');c=n.ramp(o.outputs['Random'],[(0,(.22,.2,.18)),(1,(.5,.47,.42))]);return n.done(n.bsdf(Base_Color=n.mix(.5,c,n.noise(v,3),'OVERLAY'),Roughness=.95,Normal=n.bump(n.noise(v,6,8),.6,.05)))
    rk=M('rock',rkm)
    for i in range(6):
        bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1);r=random.Random(i)
        for v in bm.verts:v.co=v.co*(1+r.uniform(-.25,.25));v.co.z*=.7
        m=bpy.data.meshes.new('rk%d'%i);bm.to_mesh(m);bm.free();m.materials.append(rk);rocks.append(m)
    use(col('rocks'));p=resample(shs,.95,False)
    for x,y in p:
        if -260<y<900:
            for k in range(4 if y<330 else 2):
                o=bpy.data.objects.new('r',rnd.choice(rocks));d=rnd.uniform(-1.5,5.5);o.location=(x+d,y+rnd.uniform(-.5,.5),2.3-d*.5+rnd.uniform(-.2,.2));o.rotation_euler=(rnd.random()*6,rnd.random()*6,rnd.random()*6);o.scale=(rnd.uniform(.6,1.15),)*3;link(o)
    use(bpy.data.collections['site'])
    asph=tex('asph','asphalt_02',5.,tint=(.8,.8,.82));pv=STONE;wl=plain('wline',(.9,.9,.9),.7)
    # promenade follows the shore
    V=[];F=[]
    for x,y in shs:V+=[(x-1.6,y,gz+.06),(x-9.,y,gz+.06)]
    mesh('prom',V,[(2*i,2*i+2,2*i+3,2*i+1) for i in range(len(shs)-1)],pv)
    mesh('plaza',[(-14,-14,gz+.05),(92,-14,gz+.05),(92,112,gz+.05),(-14,112,gz+.05)],[(0,1,2,3)],pv)
    def road(a,b,w):
        d=Vector((b[0]-a[0],b[1]-a[1]));L=d.length;d.normalize();n=Vector((-d.y,d.x))*w/2;mesh('road',[(a[0]+n.x,a[1]+n.y,gz+.03),(a[0]-n.x,a[1]-n.y,gz+.03),(b[0]-n.x,b[1]-n.y,gz+.03),(b[0]+n.x,b[1]+n.y,gz+.03)],[(0,1,2,3)],asph)
        t=0
        while t<L:
            c=Vector(a)+d*t;e=c+d*3;m=Vector((-d.y,d.x))*.08;mesh('dash',[(c.x+m.x,c.y+m.y,gz+.045),(c.x-m.x,c.y-m.y,gz+.045),(e.x-m.x,e.y-m.y,gz+.045),(e.x+m.x,e.y+m.y,gz+.045)],[(0,1,2,3)],wl);t+=9
    road((-30,-650),(-30,420),12);road((-30,420),(60,980),12);road((-280,125),(90,125),9);road((-280,-34),(92,-34),9);road((-160,-500),(-160,600),9)
    # low buildings in the distance
    cw=[plain('bw%d'%i,c,.7) for i,c in enumerate(((.62,.58,.52),(.7,.68,.64),(.52,.5,.47),(.45,.3,.22)))];blocks=[]
    for i in range(70):
        x,y=rnd.uniform(-270,60),rnd.uniform(-600,1000)
        if -60<x and -60<y<190:continue
        if abs(x+30)<22 or abs(x+160)<14:continue
        w,l,h=rnd.uniform(14,34),rnd.uniform(14,40),rnd.choice((7,7,9,11,14,18));m=rnd.choice(cw);box('b',(x,y,gz),(x+w,y+l,gz+h),m);box('bp',(x+2,y+2,gz+h),(x+w-2,y+l-2,gz+h+1.1),m);blocks.append((x-4,y-4,x+w+4,y+l+4))
        for z in np.arange(1.2,h-1.5,3.5):box('win',(x-.05,y+1,gz+z),(x+w+.05,y+l-1,gz+z+1.5),G['fac']);
    # trees
    tr=[gltf(k) for k in('tree_small_02','island_tree_01','island_tree_02','jacaranda_tree')];[lush(c) for c in tr];use(col('trees'));dim=[max(list(c['dim'])[2],.1) for c in tr]
    cnt=0
    while cnt<2600:
        y=rnd.triangular(-420,1150,120);x=rnd.uniform(-280,100+max(0,(y-200)*.42))
        sx=np.interp(y,[p[1] for p in shs],[p[0] for p in shs])
        if x>sx-11 or(-16<x<96 and -16<y<114) or abs(x+30)<8 or abs(x+160)<6.5 or(abs(y-125)<6.5 and x<92) or(abs(y+34)<6.5) or any(a<x<c and b<y<d for a,b,c,d in blocks):continue
        if x<-290+(y-400)*.45 and y>400:continue
        k=rnd.choices(range(4),(3,2,2,6))[0];h=rnd.uniform(7.5,13);inst(tr[k],(x,y,gz-.1),rnd.random()*6.3,h/dim[k]);cnt+=1
    for y in np.arange(-190,330,8.5):
        sx=np.interp(y,[p[1] for p in shs],[p[0] for p in shs])
        if not 36<y<72:inst(rnd.choice(pal),(sx-7.5,y,gz),rnd.random()*6,rnd.uniform(.8,1.05))
    for y in np.arange(-10,108,5.5):
        inst(rnd.choice(pal),(87.5,y,gz),rnd.random()*6,rnd.uniform(.6,.85))
        for k in range(5):inst(rnd.choice(SHR),(86+rnd.uniform(-1,1),y+rnd.uniform(-2.5,2.5),gz),rnd.random()*6,rnd.uniform(2,3.5))
        inst(UMB,(90.5,y+2.5,gz+.05),0)
    # jetty and yachts
    use(col('jetty'));tk=DECKT
    box('j1',(98,50,1.7),(122,56,2.),tk);box('j2',(118,41,1.7),(134,65,2.),tk);box('j3',(131,46,1.7),(150,60,2.),tk)
    for x in range(102,150,6):
        for y in((50.5,55.5) if x<118 else (42 if x<134 else 47,64 if x<134 else 59)):cyl('pile',.3,3.6,plain('pile',(.3,.24,.18),.8),(x,y,-1.5),14)
    box('jr',(122,48,4.9),(131,58,5.15),plain('jroof',(.24,.1,.05),.5),.05)
    for x,y in((122.5,48.5),(130.5,48.5),(122.5,57.5),(130.5,57.5)):box('jp',(x-.1,y-.1,2),(x+.1,y+.1,4.9),tk)
    for x,y in((124,43.5),(128,62.5),(138,50),(144,56)):inst(UMB,(x,y,2.))
    yc=boat(g);use(bpy.data.collections['jetty']);inst(yc,(142,32,.1),.28);inst(yc,(146,76,.1),-.18,.92)
    for x,y,r,s in((330,260,2.5,.35),(260,-150,.8,.3),(520,620,2.9,.45),(900,330,.3,.8),(1500,-500,1.2,1.1)):inst(yc,(x,y,.05),r,s)
    # wet sheen of city far away
    use(col('far'));hz=plain('hz',(.36,.43,.5),1)
    for i in range(120):
        a=math.radians(rnd.uniform(200,262));d=rnd.uniform(5200,7200);h=rnd.choice((60,90,120,150,200,260,310))*rnd.uniform(.7,1.1);w=rnd.uniform(28,55);x,y=math.cos(a)*d,math.sin(a)*d;box('s',(x,y,0),(x+w,y+w,h),hz)
    a=math.radians(228);x,y=math.cos(a)*6000,math.sin(a)*6000
    for r,h in((46,250),(36,430),(25,600),(15,700),(6,830)):cyl('bk',r,h,hz,(x,y,0),12)
    L=[(x,y,1) for x,y in((-9000,-3200),(-3000,-5200),(-800,-4200),(-400,-5200),(200,-9000),(-9000,-9000))];mesh('coast',L,[tuple(range(6))],plain('coast',(.4,.42,.4),1))
SUNROT={}
def sky(hdr,rotz,strength=1.,lg='day',sat=1.,hz=(.42,.66,.95,1)):
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;t=w.node_tree;t.nodes.clear();tc=t.nodes.new('ShaderNodeTexCoord');mp=t.nodes.new('ShaderNodeMapping');e=t.nodes.new('ShaderNodeTexEnvironment');b=t.nodes.new('ShaderNodeBackground');o=t.nodes.new('ShaderNodeOutputWorld');h=t.nodes.new('ShaderNodeHueSaturation')
    e.image=bpy.data.images.load(A+f'h/{hdr}.exr');mp.inputs['Rotation'].default_value[2]=rotz;t.links.new(tc.outputs['Generated'],mp.inputs[0]);t.links.new(mp.outputs[0],e.inputs[0]);h.inputs['Saturation'].default_value=sat;t.links.new(e.outputs[0],h.inputs['Color']);x=t.nodes.new('ShaderNodeSeparateXYZ');t.links.new(tc.outputs['Generated'],x.inputs[0]);mr=t.nodes.new('ShaderNodeMapRange');t.links.new(x.outputs[2],mr.inputs[0]);mr.inputs[1].default_value=-.01;mr.inputs[2].default_value=.3;mr.inputs[3].default_value=.8;mr.inputs[4].default_value=0;mx=t.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.inputs[7].default_value=hz;t.links.new(mr.outputs[0],mx.inputs[0]);t.links.new(h.outputs[0],mx.inputs[6]);lo=t.nodes.new('ShaderNodeMath');lo.operation='LESS_THAN';lo.inputs[1].default_value=-.004;t.links.new(x.outputs[2],lo.inputs[0]);m2=t.nodes.new('ShaderNodeMix');m2.data_type='RGBA';m2.inputs[7].default_value=(.17,.24,.27,1);t.links.new(lo.outputs[0],m2.inputs[0]);t.links.new(mx.outputs[2],m2.inputs[6]);t.links.new(m2.outputs[2],b.inputs[0]);b.inputs[1].default_value=strength;t.links.new(b.outputs[0],o.inputs[0]);w.lightgroup=lg
    w.cycles.sampling_method='MANUAL';w.cycles.sample_map_resolution=2048
def sun_of(hdr):
    import numpy as np
    im=bpy.data.images.load(A+f'h/{hdr}.exr',check_existing=True);W,H=im.size;a=np.empty(W*H*4,np.float32);im.pixels.foreach_get(a);a=a.reshape(H,W,4)[...,:3].sum(2);a=a[::4,::4];j,i=np.unravel_index(a.argmax(),a.shape);el=(j/a.shape[0]-.5)*180;u=i/a.shape[1];az=(.5-u)*360  # blender: u=.5 looks along +x... measured below
    return az,el,float(a.max())

def lush(c,tint=(.75,1.25,.45)):
    for o in c.objects:
        if o.type!='MESH':continue
        for m in o.data.materials:
            if not m or m.get('lush'):continue
            m['lush']=1;t=m.node_tree
            for b in [x for x in t.nodes if x.type=='BSDF_PRINCIPLED']:
                i=b.inputs['Base Color']
                if not i.links:continue
                src=i.links[0].from_socket;x=t.nodes.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1 if b.inputs['Alpha'].links else .0;x.inputs[7].default_value=(*[q*1.35 for q in tint],1);t.links.new(src,x.inputs[6]);t.links.new(x.outputs[2],i)
