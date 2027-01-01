import bpy,bmesh,math,random,os
from mathutils import Vector,Matrix,Euler
R='/tmp/claude-0/s/626822821794/scratchpad/'
A=R+'assets/'
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.device='CPU';s.render.threads_mode='AUTO'
    c.use_adaptive_sampling=True;c.adaptive_threshold=.02;c.max_bounces=10;c.diffuse_bounces=4;c.glossy_bounces=4;c.transmission_bounces=6;c.transparent_max_bounces=24
    c.sample_clamp_indirect=6;c.caustics_reflective=False;c.caustics_refractive=False;c.use_light_tree=True;c.blur_glossy=.6
    s.render.use_persistent_data=True
    s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
    return s
def col(name,parent=None,hide=False):
    c=bpy.data.collections.new(name);(parent or bpy.context.scene.collection).children.link(c)
    if hide: c.hide_render=True
    return c
CUR=[None]
def use(c): CUR[0]=c
def link(o):
    (CUR[0] or bpy.context.scene.collection).objects.link(o);return o
def mesh(name,v,f,mat=None,smooth=False,mi=None):
    m=bpy.data.meshes.new(name);m.from_pydata([tuple(p) for p in v],[],f)
    mats=mat if isinstance(mat,(list,tuple)) else [mat]
    for k in mats:
        if k: m.materials.append(k)
    if mi: m.polygons.foreach_set('material_index',mi)
    if smooth: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    m.update();o=bpy.data.objects.new(name,m);return link(o)
def box(name,a,b,mat,bev=0,seg=2,rot=0,loc=None,smooth=True):
    """a,b opposite corners; rot about z round loc"""
    x0,y0,z0=a;x1,y1,z1=b;x0,x1=sorted((x0,x1));y0,y1=sorted((y0,y1));z0,z1=sorted((z0,z1))
    c=Vector(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2));h=Vector(((x1-x0)/2,(y1-y0)/2,(z1-z0)/2))
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=2)
    for v in bm.verts:v.co=Vector((v.co.x*h.x,v.co.y*h.y,v.co.z*h.z))
    if bev>0: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,min(h)*.98),segments=seg,profile=.5,affect='EDGES')
    m=bpy.data.meshes.new(name);bm.to_mesh(m);bm.free()
    if mat:m.materials.append(mat)
    o=bpy.data.objects.new(name,m);o.location=c
    if rot:
        o.rotation_euler.z=rot
        if loc is not None:
            p=Vector((loc[0],loc[1],0));q=c-p;q.rotate(Euler((0,0,rot)));o.location=p+q
    if bev>0 and smooth: 
        m.polygons.foreach_set('use_smooth',[True]*len(m.polygons));
        w=o.modifiers.new('wn','WEIGHTED_NORMAL');w.keep_sharp=False
    return link(o)
def lathe(name,prof,mat,seg=48,loc=(0,0,0),smooth=True,scale=(1,1)):
    v=[];f=[];n=len(prof)
    for i in range(seg):
        a=2*math.pi*i/seg
        for r,z in prof:v.append((math.cos(a)*r*scale[0],math.sin(a)*r*scale[1],z))
    for i in range(seg):
        j=(i+1)%seg
        for k in range(n-1):f.append((i*n+k,j*n+k,j*n+k+1,i*n+k+1))
    o=mesh(name,v,f,mat,smooth);o.location=loc;return o
def cyl(name,r,h,mat,loc=(0,0,0),seg=40,bev=.004):
    return lathe(name,[(0,0),(r-bev,0),(r,bev),(r,h-bev),(r-bev,h),(0,h)],mat,seg,loc,False if seg<9 else True) if 0 else _cyl(name,r,h,mat,loc,seg,bev)
def _cyl(name,r,h,mat,loc,seg,bev):
    o=lathe(name,[(0,0),(r-bev,0),(r,bev),(r,h-bev),(r-bev,h),(0,h)],mat,seg,loc)
    o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons))
    try:o.data.shade_smooth_by_angle=None
    except Exception:pass
    m=o.modifiers.new('e','EDGE_SPLIT');m.split_angle=math.radians(40);return o
def tube(name,pts,r,mat,res=6,cyclic=False,fill=True):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=res;c.use_fill_caps=fill
    s=c.splines.new('POLY');s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts):p.co=(*q,1)
    s.use_cyclic_u=cyclic;s.use_smooth=True
    if mat:c.materials.append(mat)
    return link(bpy.data.objects.new(name,c))
def prism(name,poly,z0,z1,mat,cap=True,bev=0):
    n=len(poly);v=[(x,y,z0) for x,y in poly]+[(x,y,z1) for x,y in poly]
    f=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    if cap:f+=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]
    o=mesh(name,v,f,mat)
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free()
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=3;b.limit_method='ANGLE'
    return o
def chaikin(p,n=2):
    for _ in range(n):
        q=[]
        for i in range(len(p)):
            a=p[i];b=p[(i+1)%len(p)];q+=[(a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25),(a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75)]
        p=q
    return p
def resample(p,step,closed=True):
    q=list(p)+([p[0]] if closed else []);L=[0]
    for a,b in zip(q,q[1:]):L.append(L[-1]+math.dist(a,b))
    n=max(3,round(L[-1]/step));o=[];k=0
    for i in range(n if closed else n+1):
        t=L[-1]*i/n
        while k<len(L)-2 and L[k+1]<t:k+=1
        u=(t-L[k])/max(1e-9,L[k+1]-L[k]);o.append(tuple(a+(b-a)*u for a,b in zip(q[k],q[k+1])))
    return o
# ---------- materials ----------
class N:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.t.nodes.clear();s.out=s.n('OutputMaterial')
    def n(s,t,**k):
        x=s.t.nodes.new('ShaderNode'+t)
        for a,b in k.items():setattr(x,a,b)
        return x
    def l(s,a,b):s.t.links.new(a,b)
    def v(s,x,**k):
        for a,b in k.items():
            a=a.replace('_',' ')
            i=x.inputs[a]
            if isinstance(b,bpy.types.NodeSocket):s.l(b,i)
            else:
                if isinstance(b,(tuple,list)) and len(b)==3 and i.type=='RGBA':b=(*b,1)
                i.default_value=b
        return x
    def bsdf(s,**k):
        b=s.n('BsdfPrincipled');s.v(b,**k);return b
    def done(s,sh):
        s.l(sh if isinstance(sh,bpy.types.NodeSocket) else sh.outputs[0],s.out.inputs[0]);return s.m
    def co(s,kind='Object',scale=1,rot=(0,0,0)):
        t=s.n('TexCoord');m=s.n('Mapping');s.l(t.outputs[kind],m.inputs[0]);m.inputs['Scale'].default_value=(scale,)*3 if not isinstance(scale,tuple) else scale;m.inputs['Rotation'].default_value=rot;return m.outputs[0]
    def noise(s,vec,scale,detail=5,rough=.5,dist=0):
        x=s.n('TexNoise');s.l(vec,x.inputs['Vector']);x.inputs['Scale'].default_value=scale;x.inputs['Detail'].default_value=detail;x.inputs['Roughness'].default_value=rough;x.inputs['Distortion'].default_value=dist;return x.outputs[0]
    def ramp(s,f,stops,interp='LINEAR'):
        r=s.n('ValToRGB');s.l(f,r.inputs[0]);e=r.color_ramp.elements;r.color_ramp.interpolation=interp
        while len(e)>1:e.remove(e[0])
        for i,(p,c) in enumerate(stops):
            q=e[0] if i==0 else e.new(p);q.position=p;q.color=(*c,1) if len(c)==3 else c
        return r.outputs[0]
    def math(s,op,a,b=0,clamp=False):
        x=s.n('Math',operation=op,use_clamp=clamp)
        for i,q in enumerate((a,b)):
            if isinstance(q,bpy.types.NodeSocket):s.l(q,x.inputs[i])
            else:x.inputs[i].default_value=q
        return x.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        x=s.n('Mix',data_type='RGBA',blend_type=mode)
        for i,q in ((0,f),(6,a),(7,b)):
            if isinstance(q,bpy.types.NodeSocket):s.l(q,x.inputs[i])
            else:x.inputs[i].default_value=(*q,1) if isinstance(q,tuple) and len(q)==3 else q
        return x.outputs[2]
    def bump(s,h,st=.2,d=.01,normal=None):
        b=s.n('Bump');s.l(h,b.inputs['Height']);b.inputs['Strength'].default_value=st;b.inputs['Distance'].default_value=d
        if normal:s.l(normal,b.inputs['Normal'])
        return b.outputs[0]
    def img(s,path,vec=None,data=False,ext='REPEAT',proj=None):
        x=s.n('TexImage');x.image=bpy.data.images.load(path,check_existing=True);x.extension=ext
        if data:x.image.colorspace_settings.name='Non-Color'
        if proj:x.projection='BOX';x.projection_blend=.15
        if vec:s.l(vec,x.inputs[0])
        return x.outputs[0]
_M={}
def M(key,fn):
    if key not in _M:_M[key]=fn()
    return _M[key]
def plain(name,c,rough=.5,metal=0,coat=0,**k):
    def f():
        n=N(name);return n.done(n.bsdf(Base_Color=c,Roughness=rough,Metallic=metal,Coat_Weight=coat,**k))
    return M(name,f)
def emit(name,c,s):
    def f():
        n=N(name);e=n.n('Emission');n.v(e,Color=c,Strength=s);return n.done(e)
    return M(name,f)
def tex(name,t,size=1.,rot=(0,0,0),tint=None,rough=None,bump=.5,coat=0,sheen=0,mul=1.):
    """box-projected poly haven surface; size = metres covered by one tile"""
    def f():
        n=N(name);v=n.co('Object',1/size,rot);d=n.img(A+f't/{t}_d.jpg',v,proj=1)
        if t=='wood_floor_deck':
            hs=n.n('HueSaturation');hs.inputs['Saturation'].default_value=.5;hs.inputs['Hue'].default_value=.512;hs.inputs['Value'].default_value=1.75;n.l(d,hs.inputs['Color']);d=hs.outputs[0]
        if tint:d=n.mix(1.,d,tuple(x*mul for x in tint),'MULTIPLY')
        b=n.bsdf(Base_Color=d,Coat_Weight=coat,Coat_Roughness=.08,Sheen_Weight=sheen)
        if rough is None:n.l(n.img(A+f't/{t}_r.jpg',v,True,proj=1),b.inputs['Roughness'])
        else:b.inputs['Roughness'].default_value=rough
        bw=n.n('RGBToBW');n.l(d,bw.inputs[0]);n.l(n.bump(bw.outputs[0],bump,.002),b.inputs['Normal']);return n.done(b)
    return M(name,f)
def glass(name,tint=(1,1,1),refl=1.,rough=0.,base=.04):
    """architectural glass: straight-through light, angle dependent mirror; keeps alpha"""
    def f():
        n=N(name);t=n.n('BsdfTransparent');t.inputs[0].default_value=(*tint,1);g=n.n('BsdfGlossy');g.inputs['Roughness'].default_value=rough
        fr=n.n('Fresnel');gb=n.n('NewGeometry');n.l(n.math('ADD',1.5,n.math('MULTIPLY',gb.outputs['Backfacing'],1/1.5-1.5)),fr.inputs[0]);k=n.math('ADD',n.math('MULTIPLY',fr.outputs[0],refl),base-.04,True)
        lp=n.n('LightPath');k=n.math('MULTIPLY',k,n.math('SUBTRACT',1,lp.outputs['Is Shadow Ray']))
        x=n.n('MixShader');n.l(k,x.inputs[0]);n.l(t.outputs[0],x.inputs[1]);n.l(g.outputs[0],x.inputs[2]);return n.done(x)
    return M(name,f)
_L={}
def gltf(name):
    """load once into a hidden library collection, return it"""
    if name in _L:return _L[name]
    c=bpy.data.collections.new('L_'+name);old=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=A+f'm/{name}/{name}.gltf')
    new=[o for o in bpy.data.objects if o not in old]
    bpy.context.view_layer.update()
    lo=Vector((1e9,)*3);hi=-lo
    for o in new:
        if o.type=='MESH':
            for q in o.bound_box:
                p=o.matrix_world@Vector(q);lo=Vector(map(min,lo,p));hi=Vector(map(max,hi,p))
    sh=Vector((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-lo.z))
    for o in new:
        for k in list(o.users_collection):k.objects.unlink(o)
        c.objects.link(o)
        if o.parent is None:o.location+=sh
    c['dim']=list(hi-lo);_L[name]=c;return c
_V={}
def var(name,pat):
    """one plant out of a pack that ships several side by side, centred on its own stem"""
    if (name,pat) in _V:return _V[name,pat]
    c=gltf(name);ob=[o for o in c.objects if o.type=='MESH' and any(o.name.split('.')[0].endswith(p) for p in pat.split(','))];assert ob,(name,pat)
    bpy.context.view_layer.update();st=[o for o in ob if 'bark' in o.name] or ob;P=[o.matrix_world@v.co for o in st for v in o.data.vertices];z0=min(p.z for p in P);lo=[p for p in P if p.z<z0+.06];cx=sum(p.x for p in lo)/len(lo);cy=sum(p.y for p in lo)/len(lo)
    k=bpy.data.collections.new('V_'+name+pat)
    for o in ob:
        q=o.copy();q.parent=None;q.matrix_world=Matrix.Translation((-cx,-cy,-z0))@o.matrix_world;k.objects.link(q)
    _V[name,pat]=k;return k
def inst(c,loc,rot=0,s=1.):
    o=bpy.data.objects.new('i_'+c.name,None);o.instance_type='COLLECTION';o.instance_collection=c;o.location=loc;o.rotation_euler.z=rot;o.scale=(s,)*3 if not isinstance(s,tuple) else s;return link(o)
def light_area(loc,size,power,color=(1,.82,.6),rot=(0,0,0),group=None,sy=None,spread=math.pi):
    l=bpy.data.lights.new('a','AREA');l.energy=power;l.color=color;l.size=size;l.spread=spread
    if sy:l.shape='RECTANGLE';l.size_y=sy
    o=bpy.data.objects.new('a',l);o.location=loc;o.rotation_euler=rot;link(o)
    if group:o.lightgroup=group
    o.visible_camera=False
    return o
def spot(loc,power,color=(1,.84,.64),ang=70,blend=.6,group=None,to=None,r=.03):
    l=bpy.data.lights.new('s','SPOT');l.energy=power;l.color=color;l.spot_size=math.radians(ang);l.spot_blend=blend;l.shadow_soft_size=r
    o=bpy.data.objects.new('s',l);o.location=loc;link(o)
    if to:o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    if group:o.lightgroup=group
    return o
def cam(loc,to,fov=50):
    c=bpy.data.cameras.new('c');c.angle=math.radians(fov);c.clip_end=20000;c.clip_start=.02;o=bpy.data.objects.new('c',c);bpy.context.scene.collection.objects.link(o);o.location=loc
    o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.scene.camera=o;return o
