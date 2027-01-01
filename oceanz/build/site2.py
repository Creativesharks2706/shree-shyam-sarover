from ext import *
import ext,pickle,numpy as np
from shapely.geometry import box as SB,MultiPolygon
from shapely.ops import unary_union,triangulate
from mathutils.geometry import tessellate_polygon
def haze(n,sh,k=11000.,c=(.45,.66,.92)):
    cd=n.n('CameraData');f=n.math('SUBTRACT',1,n.math('POWER',2.718,n.math('DIVIDE',cd.outputs['View Distance'],-k)));lp=n.n('LightPath');f=n.math('MULTIPLY',f,lp.outputs['Is Camera Ray'])
    e=n.n('Emission');n.v(e,Color=c,Strength=.62);x=n.n('MixShader');x.label='haze';n.l(f,x.inputs[0]);n.l(sh.outputs[0],x.inputs[1]);n.l(e.outputs[0],x.inputs[2]);return n.done(x)
def polys(g):return [q for q in getattr(g,'geoms',[g]) if q.geom_type=='Polygon' and q.area>.5]
def flat(name,P,z,mt):
    V=[];F=[]
    for q in polys(P):
        L=[[Vector((x,y,0)) for x,y in r.coords[:-1]] for r in [q.exterior]+list(q.interiors)];k=len(V);V+=[(v.x,v.y,z) for r in L for v in r]
        F+=[(a+k,b+k,c+k) if (L and True) else 0 for a,b,c in tessellate_polygon(L)]
    o=mesh(name,V,F,mt);bm=bmesh.new();bm.from_mesh(o.data)
    for f in bm.faces:
        if f.normal.z<0:f.normal_flip()
    bm.to_mesh(o.data);bm.free();return o
def site(g):
    rnd=random.Random(3);D_=pickle.load(open(R+'osm2/local.pkl','rb'));use(col('site'));gz=2.5;pal=ext.PALMS
    land=max(polys(D_['landP']),key=lambda q:q.contains(Point(40,47)));allp=polys(D_['landP'])
    def gm():
        n=N('sandland');v=n.co('Object',1);big=n.noise(v,.012,6,.6,.5);fine=n.noise(v,.9,6,.65)
        c=n.ramp(big,[(.3,(.25,.19,.125)),(.5,(.36,.285,.19)),(.7,(.29,.245,.18))]);c=n.mix(.35,c,n.ramp(fine,[(.3,(.3,.25,.18)),(.7,(.75,.65,.5))]),'OVERLAY')
        return haze(n,n.bsdf(Base_Color=c,Roughness=.95,Normal=n.bump(fine,.5,.12)))
    gnd=M('sandland',gm)
    for i,q in enumerate(allp):
        q=q.simplify(.3);flat('land',q,gz if q.area>3e4 or q is land else 2.2,gnd)
        pr=list(q.exterior.coords);mesh('edge',[p for x,y in pr for p in((x,y,gz),(x,y,-3))],[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(pr)-1)],gnd)
    sm=water_mat();N_=N.__new__(N);N_.m=sm;N_.t=sm.node_tree;N_.out=[x for x in sm.node_tree.nodes if x.type=='OUTPUT_MATERIAL'][0];b=[x for x in sm.node_tree.nodes if x.type=='BSDF_PRINCIPLED'][0];haze(N_,b,16000)
    # shallow turquoise starts at the true shore line
    for nd in sm.node_tree.nodes:
        if nd.type=='MATH' and nd.operation=='SUBTRACT' and abs(nd.inputs[1].default_value-128)<.1:nd.inputs[1].default_value=145
    mesh('sea',[(-60000,-60000,0),(60000,-60000,0),(60000,60000,0),(-60000,60000,0)],[(0,1,2,3)],sm)
    use(col('rocks'))
    def rkm():
        n=N('rock');v=n.co('Object',1);o=n.n('ObjectInfo');c=n.ramp(o.outputs['Random'],[(0,(.13,.12,.105)),(1,(.34,.31,.27))]);return n.done(n.bsdf(Base_Color=n.mix(.5,c,n.noise(v,3),'OVERLAY'),Roughness=.95,Normal=n.bump(n.noise(v,6,8),.6,.05)))
    rk=M('rock',rkm);rocks=[]
    for i in range(6):
        bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1);r=random.Random(i)
        for v in bm.verts:v.co=v.co*(1+r.uniform(-.25,.25));v.co.z*=.7
        m=bpy.data.meshes.new('rk%d'%i);bm.to_mesh(m);bm.free();m.materials.append(rk);rocks.append(m)
    pr=resample(list(land.exterior.coords)[:-1],1.15)
    shore=[]
    for i,(x,y) in enumerate(pr):
        d=math.hypot(x-120,y-47)
        if d>700:continue
        a=pr[i-2];b_=pr[(i+2)%len(pr)];t=Vector((b_[0]-a[0],b_[1]-a[1])).normalized();q=Vector((t.y,-t.x));q=q if not land.contains(Point(x+q.x*2,y+q.y*2)) else -q
        if x>20 and -420<y<620:shore.append((x,y,q))
        for k in range(4 if d<260 else 2):
            o=bpy.data.objects.new('r',rnd.choice(rocks));e=rnd.uniform(-1.6,5);o.location=(x+q.x*e+rnd.uniform(-.5,.5),y+q.y*e+rnd.uniform(-.5,.5),2.4-e*.55+rnd.uniform(-.2,.2));o.rotation_euler=(rnd.random()*6,rnd.random()*6,rnd.random()*6);o.scale=(rnd.uniform(.65,1.25),)*3;link(o)
    use(bpy.data.collections['site'])
    pv=ext.STONE;asph=tex('asph','asphalt_02',5.,tint=(.85,.85,.88));wl=plain('wline',(.85,.85,.83),.7);grass=ext.GRASS
    prom=land.buffer(-1.6).difference(land.buffer(-10)).intersection(SB(20,-420,400,620));flat('prom',prom,gz+.07,pv)
    plot=SB(-10,-32,160,125).intersection(land.buffer(-9.5));
    R1=unary_union([l.buffer(w/2+.6) for l,w,c in D_['road'] if l.distance(Point(40,47))<900]);roads=R1.intersection(land)
    walks=unary_union([SB(-12,-9,98,-2),SB(-12,97,98,104),SB(84.5,-12,98,110),SB(96,44,140,62),SB(-6,-9,0,104)])
    near=unary_union([plot,SB(20,-420,400,620).intersection(land.buffer(-9.9)).difference(land.buffer(-24))]).difference(roads.buffer(1.6))
    flat('plotgreen',near.difference(walks),gz+.05,grass);flat('walks',walks.intersection(land),gz+.09,pv)
    flat('kerb',roads.buffer(2.2).intersection(land),gz+.03,tex('conc','large_grey_tiles',2.,tint=(1,.97,.92)));flat('roads',roads,gz+.06,asph)
    park=land.intersection(Point(40,47).buffer(210)).difference(unary_union([near,roads.buffer(1.6),land.boundary.buffer(10)]));flat('park',park,gz+.045,grass)
    far=unary_union([l.buffer(w/2) for l,w,c in D_['road'] if 900<=l.distance(Point(40,47))<2600 and w>8]);flat('roadfar',far,gz+.06,asph)
    G=[q for q in D_['green'] if q.distance(Point(40,47))<5000]
    if G:flat('greens',unary_union(G),gz+.04,grass)
    dv=[];df=[]
    for l,w,c in D_['road']:
        if l.distance(Point(40,47))<500 and w>=8:
            for q in getattr(l,'geoms',[l]):
                t=0
                while t+3<q.length:
                    a=q.interpolate(t);b_=q.interpolate(t+3);d=Vector((b_.x-a.x,b_.y-a.y)).normalized();m=Vector((-d.y,d.x))*.07;k=len(dv);dv+=[(a.x+m.x,a.y+m.y,gz+.075),(a.x-m.x,a.y-m.y,gz+.075),(b_.x-m.x,b_.y-m.y,gz+.075),(b_.x+m.x,b_.y+m.y,gz+.075)];df.append((k,k+1,k+2,k+3));t+=9
    if df:mesh('dash',dv,df,wl)
    # mapped buildings
    def bm_():
        n=N('city');v=n.co('Object',1);a=n.n('Attribute',attribute_name='bc');x=n.n('SeparateXYZ');n.l(v,x.inputs[0]);geo=n.n('NewGeometry');nn=n.n('SeparateXYZ');n.l(geo.outputs['Normal'],nn.inputs[0]);side=n.math('LESS_THAN',n.math('ABSOLUTE',nn.outputs[2]),.5)
        u=n.math('ADD',n.math('MULTIPLY',x.outputs[0],nn.outputs[1]),n.math('MULTIPLY',x.outputs[1],n.math('MULTIPLY',nn.outputs[0],-1)))
        def band(s,f,lo,hi):q=n.math('FRACT',n.math('MULTIPLY',s,f));return n.math('MULTIPLY',n.math('GREATER_THAN',q,lo),n.math('LESS_THAN',q,hi))
        w=n.math('MULTIPLY',n.math('MULTIPLY',band(x.outputs[2],1/3.5,.28,.82),band(u,1/3.2,.12,.86)),side);tw=n.math('GREATER_THAN',a.outputs['Alpha'],.5);w2=n.math('MULTIPLY',n.math('MULTIPLY',band(x.outputs[2],1/3.6,.16,1.1),band(u,1/1.6,.05,.97)),side);w=n.math('ADD',n.math('MULTIPLY',w,n.math('SUBTRACT',1,tw)),n.math('MULTIPLY',w2,tw))
        wn=n.n('TexWhiteNoise',noise_dimensions='3D');sn=n.n('VectorMath',operation='SNAP');n.l(v,sn.inputs[0]);sn.inputs[1].default_value=(3.2,3.2,3.5);n.l(sn.outputs[0],wn.inputs[0]);gc=n.mix(wn.outputs[0],(.02,.045,.075),(.07,.14,.2))
        c=n.mix(w,n.mix(.25,a.outputs['Color'],n.noise(v,.15,5),'OVERLAY'),gc);b=n.bsdf(Base_Color=c,Roughness=n.math('SUBTRACT',.75,n.math('MULTIPLY',w,.68)),Coat_Weight=n.math('MULTIPLY',w,.8))
        em=n.n('Emission');n.l(n.mix(n.math('MULTIPLY',w,n.math('GREATER_THAN',wn.outputs[0],.62)),(0,0,0),(1,.68,.38)),em.inputs[0]);em.inputs[1].default_value=0.0;return haze(n,b)
    cm=M('city',bm_);V=[];F=[];C=[]
    pal_=((.72,.66,.56),(.80,.76,.69),(.62,.54,.44),(.85,.84,.82),(.55,.52,.49),(.70,.58,.45),(.38,.46,.54))
    bl=[(q,h,0) for q,h in D_['bld'] if not q.intersects(SB(-12,-30,140,125))]+[(q,h,1) for q,h in D_['far'] if h<500]
    def sat(p,q):e=(p-440)*1.455;n=-(q-520)*1.455;t=math.radians(34);return e*math.cos(t)+n*math.sin(t)+40,-e*math.sin(t)+n*math.cos(t)+47
    for p,q,h,w in((590,880,118,30),):  # towers visible on the satellite photo but missing in the map
        x,y=sat(p,q);bl.append((SB(x-w/2,y-w/2,x+w/2,y+w*.6),h,0))
    for q,h,fr in bl:
        if h<=6:h=rnd.choice((6,7,8,10,12))
        e=list(q.exterior.coords)[:-1];n=len(e);k=len(V)
        if Polygon(e).exterior.is_ccw is False:e=e[::-1]
        V+=[(x,y,0) for x,y in e]+[(x,y,gz+h) for x,y in e];c=(*rnd.choice(pal_),1. if h>45 else 0.)
        for i in range(n):F.append((k+i,k+(i+1)%n,k+(i+1)%n+n,k+i+n));C.append(c)
        F.append(tuple(range(k+n,k+2*n)));C.append((c[0]*.8,c[1]*.8,c[2]*.8,c[3]))
    o=mesh('citym',V,F,cm);a=o.data.color_attributes.new('bc','FLOAT_COLOR','CORNER');cc=np.empty((len(o.data.loops),4),np.float32)
    for p,c in zip(o.data.polygons,C):cc[p.loop_start:p.loop_start+p.loop_total]=(*[q*.72 for q in c[:3]],c[3])
    a.data.foreach_set('color',cc.ravel());print('city',len(bl))
    la,lo=25.1972,55.2744;e=(lo-55.267588)*111320*math.cos(math.radians(25.24));nn=(la-25.272707)*110800;t=math.radians(34);bx,by=e*math.cos(t)+nn*math.sin(t)+40,-e*math.sin(t)+nn*math.cos(t)+47
    fb=unary_union([q for q,h in D_['far']]).convex_hull.buffer(1500).union(Polygon([(-7000,-8900),(-1500,-8900),(-3000,-2500),(-7000,-1500)]));flat('farland',fb.difference(unary_union(D_['tiles']).buffer(-5)),1.9,gnd);print('BK',bx,by,fb.bounds)
    hz=M('far',lambda:(lambda n:haze(n,n.bsdf(Base_Color=(.4,.47,.55),Roughness=.2,Metallic=.5)))(N('far')))
    for r,h in((44,230),(36,380),(28,500),(20,590),(10,690),(3.5,828)):_=lathe('bk',[(r,0),(r,h),(0,h)],hz,9,(bx,by,0),False)
    # planting
    tr=[gltf(k) for k in('tree_small_02','island_tree_01','island_tree_02','jacaranda_tree')];[lush(c,(.72,1.05,.5)) for c in tr+ext.SHR];use(col('trees'));dim=[list(c['dim'])[2] for c in tr]
    rb=roads.buffer(2);wk=walks.buffer(.8);bb=unary_union([q.buffer(3) for q,h in D_['bld'] if q.distance(Point(40,47))<900]);A_=near.difference(unary_union([rb,wk,SB(-8,-6,92,101)]));cnt=0
    while cnt<230:
        x,y=rnd.uniform(-12,140),rnd.triangular(-400,560,50)
        if rnd.random()<.5:y=rnd.uniform(-32,125)
        if A_.contains(Point(x,y)):k=rnd.choices(range(4),(3,2,2,4))[0];h=rnd.uniform(5.5,9.5);inst(tr[k],(x,y,gz-.05),rnd.random()*6.3,h/dim[k]);cnt+=1
    cnt=0
    while cnt<900:
        x,y=rnd.uniform(-10,140),rnd.uniform(-32,125)
        if A_.contains(Point(x,y)):inst(rnd.choice(ext.SHR),(x,y,gz),rnd.random()*6,rnd.uniform(1.8,3.6));cnt+=1
    L=0;PK=park.buffer(-2);cnt=0
    while cnt<520:
        x,y=rnd.uniform(-170,140),rnd.uniform(-165,260)
        if PK.contains(Point(x,y)):k=rnd.choices(range(4),(3,2,2,4))[0];h=rnd.uniform(5,9.5);inst(tr[k],(x,y,gz-.05),rnd.random()*6.3,h/dim[k]);cnt+=1
    cnt=0;SD=land.difference(unary_union([park,near,roads.buffer(3)]+[q.buffer(3) for q,h in D_['bld'] if q.distance(Point(40,47))<900]))
    while cnt<700:
        x,y=rnd.uniform(-500,330),rnd.uniform(-600,900)
        if SD.contains(Point(x,y)):inst(rnd.choice(ext.SHR[:2]),(x,y,gz),rnd.random()*6,rnd.uniform(3,7));cnt+=1
    for i in range(0,len(shore),8):
        x,y,q=shore[i]
        if not 40<y<66:inst(rnd.choice(pal),(x-q.x*8.5,y-q.y*8.5,gz),rnd.random()*6,rnd.uniform(.85,1.1))
    for l,w,c in D_['road']:   # palms along the avenues
        if l.distance(Point(40,47))<800 and w>=8:
            for q in getattr(l,'geoms',[l]):
                for t in np.arange(6,q.length,13):
                    a=q.interpolate(t);b_=q.interpolate(t+.5);d=Vector((b_.x-a.x,b_.y-a.y))
                    if d.length<.1:continue
                    d.normalize();p=Point(a.x-d.y*(w/2+2.3),a.y+d.x*(w/2+2.3))
                    if not R1.contains(p) and not SB(-8,-8,92,103).contains(p):inst(rnd.choice(pal),(p.x,p.y,gz),rnd.random()*6,rnd.uniform(.75,1.))
    for y in np.arange(-4,102,6.5):
        if 42<y<60:continue
        inst(rnd.choice(pal),(95,y,gz),rnd.random()*6,rnd.uniform(.7,.95));inst(ext.UMB,(100.5,y+3,gz+.05),0)
    # marina
    use(col('jetty'));tk=ext.DECKT;ox=30
    for a,b_ in(((96,50),(132,56)),((124,41),(140,65)),((137,46),(156,60))):box('j',(a[0]+ox,a[1],1.7),(b_[0]+ox,b_[1],2.),tk)
    for x in range(132,186,6):
        for y in((50.3,55.7) if x<154 else (41.5 if x<170 else 46.5,64.5 if x<170 else 59.5)):cyl('pile',.3,3.6,plain('pile',(.3,.24,.18),.8),(x,y,-1.5),14)
    box('jr',(157,48,4.9),(167,58,5.15),plain('jroof',(.24,.1,.05),.5),.05)
    for x in(157.6,166.4):
        for y in(48.5,57.5):box('jp',(x-.1,y-.1,2),(x+.1,y+.1,4.9),tk)
    for x,y in((159,43.5),(163,62.5),(174,50),(180,56)):inst(ext.UMB,(x,y,2.))
    yc=boat(g);use(bpy.data.collections['jetty']);inst(yc,(180,31,.1),.28);inst(yc,(184,77,.1),-.18,.92)
    for x,y,r,s in((420,260,2.5,.35),(330,-190,.8,.3),(620,520,2.9,.45),(900,330,.3,.8)):inst(yc,(x,y,.05),r,s)

    for o in bpy.data.objects:   # the haze glow belongs to the daylight pass
        if o.type=='MESH' and any(m and m.node_tree and any(n.label=='haze' for n in m.node_tree.nodes) for m in o.data.materials):
            o.lightgroup='day'
            for m in o.data.materials:m.cycles.emission_sampling='NONE'
