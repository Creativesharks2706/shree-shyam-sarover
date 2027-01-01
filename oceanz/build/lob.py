from inn import *
def relief(L,h,nm='wav'):
    n,m=int(L/.03),int(h/.05);V=[];Fc=[]
    for i in range(n+1):
        for j in range(m+1):
            x=L*i/n;z=h*j/m;V.append((x,-.05-.03*abs(math.sin((x*9+1.2*math.sin(z*1.9+x*.6)+.5*math.sin(z*4.3)))),z))
    return mesh(nm,V,[(i*(m+1)+j,(i+1)*(m+1)+j,(i+1)*(m+1)+j+1,i*(m+1)+j+1) for i in range(n) for j in range(m)],plain('plaster',(.84,.81,.76),.55),True)
def sculpture(h=4.6):
    """two bronze blades winding round each other"""
    br=plain('artb',(.50,.35,.22),.24,1)
    for s in(0,1):
        V=[];Fc=[];n=160;m=28
        for i in range(n+1):
            t=i/n;z=h*t;a=s*math.pi+t*math.pi*2.3;r=.34*math.sin(math.pi*min(1,t*1.15+.04))**.8*(1-.5*t);cx,cy=math.cos(a)*r,math.sin(a)*r;w=(.17+.36*math.sin(math.pi*min(1,t*1.02))**1.1)*(1 if t<.8 else max(.02,1-((t-.8)/.2)**1.6));b=a*1.15+.9+t*1.6;th=.085*(1-.6*t)
            for j in range(m):q=2*math.pi*j/m;u=math.cos(q)*w;v=math.sin(q)*th*(1+.0*u)+u*u*.42;V.append((cx+math.cos(b)*u-math.sin(b)*v,cy+math.sin(b)*u+math.cos(b)*v,z+.16*u))
        for i in range(n):
            for j in range(m):Fc.append((i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j))
        Fc.append(tuple(range(n*m,n*m+m)));mesh('scu',V,Fc,br,True)
def rods(w,d,z,seed=2,n=90):
    r=random.Random(seed);box('rp',(-w/2,-d/2,z-.05),(w/2,d/2,z),gold(),.01);g=plain('smoke',(.55,.43,.33),.05,0,Transmission_Weight=.85)
    for i in range(n):
        x,y=r.uniform(-w/2+.08,w/2-.08),r.uniform(-d/2+.08,d/2-.08);L=r.uniform(.5,1.9);hh=r.uniform(.28,.5);tube('wr',[(x,y,z),(x,y,z-L)],.0025,gold(),1);lathe('rg',[(.036,0),(.036,hh),(.033,hh),(.033,0)],g,14,(x,y,z-L-hh));cyl('rc',.038,.05,gold(),(x,y,z-L-.02),14,.002);lamp(lathe('rb',[(0,0),(.013,.01),(.013,hh*.7),(0,hh*.72)],warm(20),8,(x,y,z-L-hh*.8)))
    for x in(-w/4,w/4):
        l=bpy.data.lights.new('p','POINT');l.energy=150;l.color=(1,.76,.5);l.shadow_soft_size=.4;o=link(bpy.data.objects.new('p',l));o.location=(x,0,z-1.6);lamp(o)
def aquarium(L,h,d=1.9):
    """reef tank; local x 0..L, glass at y=0, water behind (+y)"""
    from mathutils import noise as NZ
    r=random.Random(5);zl=lambda x:.55+.75*abs(math.sin(x*.95+.5))+.3*math.sin(x*2.7)**2
    def wm():
        n=N('aqb');v=n.co('Object',1);x=n.n('SeparateXYZ');n.l(v,x.inputs[0]);c=n.ramp(n.math('DIVIDE',x.outputs[2],h),[(0,(.0,.012,.05)),(.5,(.0,.05,.19)),(1,(.03,.26,.52))]);e=n.n('Emission');n.l(n.mix(n.math('MULTIPLY',n.noise(v,.9,4),.5),c,(.0,.01,.05)),e.inputs[0]);e.inputs[1].default_value=1.;return n.done(e)
    lamp(box('back',(0,d,0),(L,d+.05,h),M('aqb',wm)));dk=plain('tank',(.02,.035,.05),.6)
    for a,b in(((-.1,0,-.1),(L+.1,d+.1,.02)),((-.1,0,h),(L+.1,d+.1,h+.1)),((-.1,0,0),(0,d+.1,h)),((L,0,0),(L+.1,d+.1,h))):box('tk',a,b,dk)
    def rm():
        n=N('reefrock');v=n.co('Object',1);im=n.img(A+'m/rock_face_01/textures/rock_face_01_diff_1k.jpg',n.co('Object',1.4),proj=1);f=n.noise(v,7,8,.7);p=n.noise(v,2.3,5,.6);q=n.noise(v,31,4,.7)
        c=n.mix(.55,im,(.16,.13,.12));c=n.mix(n.ramp(p,[(.5,(0,0,0)),(.62,(.75,.75,.75))]),c,(.20,.055,.10));c=n.mix(n.ramp(f,[(.55,(0,0,0)),(.68,(.7,.7,.7))]),c,(.07,.10,.04));c=n.mix(n.ramp(q,[(.6,(0,0,0)),(.7,(.45,.45,.45))]),c,(.34,.27,.22))
        return n.done(n.bsdf(Base_Color=c,Roughness=.9,Normal=n.bump(n.math('ADD',f,n.math('MULTIPLY',q,.5)),1.,.05)))
    rk=M('reefrock',rm)
    def blob(loc,sc,i,mt,amp=.34,fr=1.7,sub=5):
        bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1);o_=Vector((i*7.3,i*3.1,i))
        for v in bm.verts:
            q=v.co.copy();v.co*=1+amp*NZ.fractal(q*fr+o_,.9,2.1,6)+.16*(1-abs(NZ.noise(q*3.1+o_))*2)
        m=bpy.data.meshes.new('rf');bm.to_mesh(m);bm.free();m.materials.append(mt);m.polygons.foreach_set('use_smooth',[True]*len(m.polygons));o=link(bpy.data.objects.new('rf',m));o.location=loc;o.scale=sc;return o
    for i in range(46):
        x=r.uniform(-.1,L+.1);y=r.uniform(.75,d);blob((x,y,zl(x)*r.uniform(.15,.8)*(.55+.45*y/d)),(r.uniform(.3,.62),r.uniform(.28,.48),r.uniform(.28,.6)),i,rk)
    def sm():
        n=N('aqs');v=n.co('Object',1);f=n.noise(v,90,4,.8);return n.done(n.bsdf(Base_Color=n.ramp(f,[(.3,(.26,.22,.17)),(.7,(.55,.49,.40))]),Roughness=.95,Normal=n.bump(n.math('ADD',n.math('MULTIPLY',f,.3),n.noise(v,5,4)),.9,.05)))
    V=[(L*i/120,d*j/30,.1+.07*NZ.noise(Vector((i*.12,j*.17,2)))+.12*j/30) for i in range(121) for j in range(31)];mesh('snd',V,[(i*31+j,(i+1)*31+j,(i+1)*31+j+1,i*31+j+1) for i in range(120) for j in range(30)],M('aqs',sm),True)
    def cm(k,c,tip):
        def f():
            n=N('coral%d'%k);v=n.co('Object',1);t=n.n('Attribute',attribute_name='tip');g=n.noise(v,120,3,.7);cc=n.mix(t.outputs['Fac'],n.mix(n.math('MULTIPLY',g,.6),c,tuple(x*.35 for x in c)),tip);return n.done(n.bsdf(Base_Color=cc,Roughness=.75,Subsurface_Weight=.12,Normal=n.bump(g,.9,.008)))
        return M('coral%d'%k,f)
    cs=[cm(i,a,b) for i,(a,b) in enumerate((((.30,.13,.09),(.62,.42,.33)),((.27,.19,.08),(.60,.50,.30)),((.16,.09,.20),(.42,.34,.58)),((.10,.17,.10),(.34,.48,.26)),((.33,.09,.13),(.68,.38,.40))))]
    def colony(base,mt,rad,ln,lv,nb,flat=1.):
        """staghorn colony: tapering branches with pale rounded tips, one mesh"""
        V=[];Fc=[];T=[];m=7
        def seg(p,dr,l,ra,k):
            st=5;u=dr.orthogonal().normalized();w=dr.cross(u);b0=len(V);q=p.copy();dd=dr.copy()
            for i in range(st+1):
                t=i/st;rr=ra*(1-.38*t)*(1+.12*math.sin(t*19+k));
                if k==0 and i==st:rr*=.45
                for j in range(m):a=2*math.pi*j/m;V.append(q+(u*math.cos(a)+w*math.sin(a))*rr);T.append(max(0,(t-.35)/.65) if k==0 else 0)
                dd=(dd+Vector((r.uniform(-.13,.13),r.uniform(-.13,.13),r.uniform(-.02,.13)))).normalized();q+=dd*l/st
            for i in range(st):
                for j in range(m):Fc.append((b0+i*m+j,b0+i*m+(j+1)%m,b0+(i+1)*m+(j+1)%m,b0+(i+1)*m+j))
            Fc.append(tuple(range(b0+st*m,b0+st*m+m)))
            if k:
                for _ in range(r.choice((2,3,3))):seg(q-dd*l*r.uniform(0,.45),(dd+Vector((r.uniform(-.85,.85),r.uniform(-.85,.85),r.uniform(-.1,.5)*flat))).normalized(),l*r.uniform(.62,.85),ra*.68,k-1)
        for _ in range(nb):seg(Vector(base),Vector((r.uniform(-.8,.8),r.uniform(-.8,.4),r.uniform(.5,1))).normalized(),ln*r.uniform(.7,1.2),rad,lv)
        o=mesh('coral',V,Fc,mt,True);a=o.data.attributes.new('tip','FLOAT','POINT');a.data.foreach_set('value',T)
    for i in range(30):
        x=r.uniform(.25,L-.25);y=r.uniform(.5,1.35);colony((x,y,zl(x)*(.5+.4*y/d)+.1),r.choice(cs),r.uniform(.016,.026),r.uniform(.10,.19),3,5)
    def bc(k,c):   # brain and leather corals
        def f():
            n=N('brain%d'%k);v=n.co('Object',1);w=n.n('TexWave',wave_type='BANDS');n.l(v,w.inputs[0]);w.inputs['Scale'].default_value=9;w.inputs['Distortion'].default_value=14;w.inputs['Detail'].default_value=2;n_=w.outputs['Fac'];return n.done(n.bsdf(Base_Color=n.mix(n_,tuple(x*.3 for x in c),c),Roughness=.7,Subsurface_Weight=.1,Normal=n.bump(n_,1.,.04)))
        return M('brain%d'%k,f)
    bs=[bc(0,(.33,.36,.14)),bc(1,(.42,.24,.14)),bc(2,(.20,.30,.24))]
    for i in range(16):x=r.uniform(.3,L-.3);y=r.uniform(.45,1.1);q=r.uniform(.12,.27);blob((x,y,zl(x)*(.45+.35*y/d)+.02),(q,q,q*.75),100+i,r.choice(bs),.07,1.3,4)
    def fan(x,y,z,w,mt):   # gorgonian sea fan, thin veins in one plane
        def g(p,a,l,ra,k):
            q=p+Vector((math.sin(a)*l,r.uniform(-.02,.02),math.cos(a)*l));tube('fan',[tuple(p),tuple(q)],ra,mt,1)
            if k:
                for da in(-.42,.05,.45) if k>1 else(-.35,.35):g(q,a+da+r.uniform(-.12,.12),l*.8,ra*.72,k-1)
        g(Vector((x,y,z)),r.uniform(-.2,.2),w,.011,5)
    for x,y,w,c in((1.1,1.35,.2,(.30,.05,.13)),(3.1,1.5,.22,(.38,.19,.05)),(5.2,1.4,.2,(.24,.07,.25)),(6.8,1.3,.18,(.33,.06,.07))):fan(x,y,zl(x)*.75,w,plain('fan%d'%int(x),c,.8))
    fb=[plain('fi%d'%i,c,.28,.0,.5) for i,c in enumerate(((.72,.44,.03),(.62,.64,.66),(.02,.09,.42),(.75,.22,.03)))];bl=plain('fib',(.012,.014,.02),.35)
    for sc in range(7):   # small schools that swim the same way
        cx,cy,cz=r.uniform(.8,L-.8),r.uniform(.4,1.3),r.uniform(1.9,h-.7);f=r.choice((-1,1));mt=r.choice(fb);s0=r.uniform(.07,.15);yaw=r.uniform(-.4,.4)
        for _ in range(r.randint(5,13)):
            s=s0*r.uniform(.8,1.15);V=[];Fc=[];mi=[];n,m=20,12
            for a in range(n+1):
                u=a/n;hh=.30*math.sin(math.pi*min(1,u*1.12+.03))**.75 if u<.8 else .045+(u-.8)*1.15;ww=.10*math.sin(math.pi*min(1,u*1.1+.04)) if u<.84 else .006;be=.05*math.sin(u*3.5)
                for b in range(m):t=2*math.pi*b/m;V.append(((.5-u)*s*f,(math.cos(t)*ww+be)*s,math.sin(t)*hh*s))
            for a in range(n):
                for b in range(m):Fc.append((a*m+b,(a+1)*m+b,(a+1)*m+(b+1)%m,a*m+(b+1)%m));mi.append(1 if a in(3,10) else 0)
            k=len(V)
            for p in((.18,.25),(-.05,.44),(-.26,.3),(-.3,.12)):V.append((p[0]*s*f,0,p[1]*s))
            Fc.append((k,k+1,k+2,k+3));mi.append(0);o=mesh('fish',V,Fc,[mt,bl if s0>.1 else mt],True,mi);o.location=(min(L-.2,max(.2,cx+r.gauss(0,.42))),min(1.6,max(.15,cy+r.gauss(0,.2))),min(h-.3,cz+r.gauss(0,.22)));o.rotation_euler.z=yaw+r.uniform(-.2,.2)
    tint=lambda:M('aqt',lambda:(lambda n:(lambda t:(t.inputs[0].__setattr__('default_value',(.755,.91,.97,1)),n.done(t))[1])(n.n('BsdfTransparent')))(N('aqt')))
    for y in np.linspace(.18,1.8,10):mesh('aqv',[(0,y,.02),(L,y,.02),(L,y,h),(0,y,h)],[(0,1,2,3)],tint())   # water takes the red out with depth
    lamp(light_area((L/2,.6,h-.03),L*.95,900,(.72,.88,1),sy=1.))
    for i in range(7):lamp(spot((L*(i+.5)/7,.35,h-.05),110,(.9,.95,1),55,.9,None,(L*(i+.5)/7+r.uniform(-.3,.3),.9,0),.03))
    mesh('ag',[(0,0,0),(L,0,0),(L,0,h),(0,0,h)],[(0,1,2,3)],glass('aqg',(.93,.98,1),.55,0,.03));tube('af',[(0,-.01,.02),(L,-.01,.02),(L,-.01,h),(0,-.01,h)],.03,gold(),2,True)
def lobby():
    use(col('lob'));W,D_,h=18.,13.,6.6;fl=marble('statl',tile=1.6);box('fl',(-.2,-.2,-.05),(W+.2,D_+.2,0),fl);box('cl',(0,0,h+.3),(W,D_,h+.35),ceil())
    for a,b in(((0,0),(W,1.2)),((0,D_-1.2),(W,D_)),((0,1.2),(1.2,D_-1.2)),((W-1.2,1.2),(W,D_-1.2))):box('cb',(*a,h),(*b,h+.06),ceil())
    for a,b in(((1.1,1.1),(W-1.1,1.1)),((1.1,D_-1.1),(W-1.1,D_-1.1)),((1.1,1.1),(1.1,D_-1.1)),((W-1.1,1.1),(W-1.1,D_-1.1))):lamp(tube('cv',[(*a,h+.1),(*b,h+.1)],.014,warm(26),2))
    g=gold()
    for i in range(13):x=W*i/12;box('ml',(x-.03,D_-.02,0),(x+.03,D_+.12,h),g,.004)
    for z in(.0,2.9,h-.08):box('ml',(0,D_,z),(W,D_+.08,z+.06),g)
    mesh('gg',[(0,D_+.05,0),(W,D_+.05,0),(W,D_+.05,h),(0,D_+.05,h)],[(0,1,2,3)],gls())
    wall(-.2,-.2,0,D_,wallmarble(),h=h+.3);wall(W,-.2,W+.2,D_,paint(),h=h+.3);box('bw',(0,-.2,0),(5.2,0,h+.3),wallmarble());box('bw',(12.8,-.2,0),(W,0,h+.3),wallmarble());box('bw',(5.2,-.2,4.9),(12.8,0,h+.3),wallmarble());box('bw',(5.2,-.2,0),(12.8,0,.45),darkm())
    with F(12.8,0,math.pi,.45):aquarium(7.6,4.45)
    with F(W,D_,-math.pi/2):relief(D_,h)
    for y in(.3,3.4,6.5,9.6,12.7):box('cs',(W-.14,y-.16,0),(W,y+.16,h),bronze(),.01);box('cg',(W-.15,y-.02,0),(W-.13,y+.02,h),g)
    for y in np.arange(1.2,12,2.2):box('pg',(0,y,0),(.02,y+.02,h),g)
    # reception
    with F(1.6,5.2,math.pi/2):
        pass
    with F(.02,2.2,math.pi/2):
        box('rd',(0,-2.1,0),(4.6,-1.5,1.06),wallmarble(),.03);box('rt',(-.04,-2.14,1.06),(4.64,-1.35,1.1),darkm(),.006);lamp(box('rl',(.05,-2.112,.05),(4.55,-2.102,.065),warm(22)));box('rg',(0,-2.108,.5),(4.6,-2.1,.515),g)
        with F(0.6,-.03,0,1.2):flute(3.4,3.0,bronze(),0,.06,.03)
        box('mon',(1.1,-1.75,1.1),(1.6,-1.72,1.42),blk(),.004);inst(gltf('brass_vase_02'),(4.,-1.75,1.1),0,1.2)
    # fountain + sculpture under the gold dome
    with F(9.2,6.8):
        box('pl',(-1.55,-1.55,0),(1.55,1.55,.42),plain('navym',(.02,.03,.055),.1,coat=.6),.02);box('pr',(-1.58,-1.58,.38),(1.58,1.58,.44),g,.006);import ext;mesh('wt',[(-1.4,-1.4,.445),(1.4,-1.4,.445),(1.4,1.4,.445),(-1.4,1.4,.445)],[(0,1,2,3)],ext.water_mat('pool',True)).lightgroup='lamp';cyl('sb',.5,.12,darkm(),(0,0,.42))
        with F(0,0,.4,.5):sculpture(4.1)
        n=90;V=[];Fc=[];rr=random.Random(1)
        ks=[(0,.02)]+[(2.6*math.sin(t),.95*(1-math.cos(t))*-1+.95*0) for t in np.linspace(.08,1.45,26)]
        for i in range(n):
            a=2*math.pi*i/n
            for k,(r_,z_) in enumerate(ks):V.append((math.cos(a)*r_,math.sin(a)*r_,z_+.018*math.sin(a*26+k*1.9)*math.sin(k*1.3+a*9)))
        q=len(ks)
        for i in range(n):
            for k in range(q-1):Fc.append((i*q+k,((i+1)%n)*q+k,((i+1)%n)*q+k+1,i*q+k+1))
        o=mesh('dome',V,Fc,plain('hgold',(.72,.48,.2),.2,1),True);o.location.z=h+.27;lamp(tube('dl',[(math.cos(a)*2.66,math.sin(a)*2.66,h-.58) for a in np.linspace(0,6.283,90)[:-1]],.02,warm(26),3,True));tube('dr',[(math.cos(a)*2.62,math.sin(a)*2.62,h-.56) for a in np.linspace(0,6.283,90)[:-1]],.045,g,5,True)
        for a in range(8):
            t=a*math.pi/4;lamp(spot((math.cos(t)*1.25,math.sin(t)*1.25,.5),60,(1,.8,.55),40,.6,None,(0,0,3.),.03))
    with F(14.6,3.3):rods(3.2,1.3,h+.25)
    with F(14.4,10.0):rods(2.6,1.3,h+.25,4,70)
    def group(x,y,r,a,b):
        with F(x,y,r):
            rug(2.7,2.3,rug2(),.014,True)
            with F(0,1.95):sofa(3.0,a)
            with F(-.1,0,.4):coffee(0)
            with F(-1.15,-1.45,math.pi+.35):armchair(b)
            with F(.95,-1.5,math.pi-.3):armchair(b)
            with F(2.05,.1,-math.pi/2):armchair(a)
    group(14.3,3.6,math.pi*.5*0+math.pi,cream(),navy());group(14.3,9.9,0,cream(),navy());group(4.8,9.6,0,navy(),cream())
    for x,y in((1,12.3),(17.2,12.3),(17.2,6.5)):plant(x,y,'pachira_aquatica_01',2.1)
    for x in(.6,3,5.5,13,15.5,17.4):
        for y in(.6,12.4):down(x,y,h,60)
    for y in(3,6,9):down(.6,y,h,60);down(17.4,y,h,60)
def liftlobby():
    use(col('lif'));W,L,h=4.4,11.,3.5;X=30
    with F(X,0):
        box('fl',(-.2,-.2,-.05),(W+.2,L+.2,-.002),marble('statl',tile=1.6));box('on',(.75,.75,-.01),(W-.75,L-.75,.0),onyx())
        for i,(k,w,m) in enumerate(((.55,.14,blk()),(.75,.03,gold()))):
            for a,b in(((k,k),(W-k,k+w)),((k,L-k-w),(W-k,L-k)),((k,k),(k+w,L-k)),((W-k-w,k),(W-k,L-k))):box('bd',(*a,-.01),(*b,.0015),m)
        ceiling(0,0,W,L,cove=.7,h=h,lights=[(.3,y) for y in np.arange(.8,11,1.9)]+[(W-.3,y) for y in np.arange(.8,11,1.9)],pw=22)
        wall(-.2,-.2,0,L,wallmarble(),h=h+.2);wall(W,-.2,W+.3,L,wallmarble(),h=h+.2);wall(-.2,-.3,W+.3,0,ivory(),h=h+.2)
        with F(0,L):glazing(W,h,n=4,slide=False)
        with F(W,0,math.pi):
            panels(W,n=7,h=h);o=lathe('dsc',[(0,0),(.25,.02),(.55,.01),(.85,.04),(.9,.02),(.9,0)],plain('hgold',(.72,.48,.2),.2,1),90,(W/2,-.04,1.75));o.rotation_euler.x=math.pi/2;lamp(tube('dh',[(W/2+math.cos(a)*.93,-.045,1.75+math.sin(a)*.93) for a in np.linspace(0,6.283,90)[:-1]],.012,warm(20),3,True))
        bz=plain('lift',(.47,.31,.19),.27,1,Anisotropic=.8)
        for i in range(4):
            y=1.25+i*2.45
            for xs,s in((W,-1),(0,1)):
                if xs==0 and i>3:continue
                with F(xs,y,-math.pi/2 if s<0 else math.pi/2):
                    o=0 if s>0 else -1.3
                    with F(o+.0,0):
                        box('fr',(-.14,-.07,0),(1.44,-.001,2.72),bronze(),.008);box('d1',(0,-.078,.01),(.648,-.04,2.55),bz,.002);box('d2',(.652,-.078,.01),(1.3,-.04,2.55),bz,.002);box('ind',(.45,-.082,2.6),(.85,-.07,2.68),blk());lamp(box('inl',(.6,-.084,2.625),(.7,-.081,2.655),warm(8)))
                        box('cp',(1.56,-.09,1.0),(1.66,-.05,1.28),blk(),.004);lamp(lathe('bt',[(0,0),(.014,0)],warm(6),20,(1.61,-.0915,1.14))).rotation_euler.x=math.pi/2
                        for q in(-.5,):box('col',(q-.0,-.16,0),(q+.32,0,h),wallmarble(),.01);lamp(box('cl',(q-.02,-.03,.02),(q-.006,-.01,h-.02),warm(9)))
        with F(W/2,L-.4):box('cn',(-.8,-.38,.8),(.8,-.02,.85),wallmarble(),.004);lathe('cd',[(0,0),(.38,0)],gold(),60,(0,-.2,.4)).rotation_euler.x=math.pi/2;cyl('cb',.3,.78,gold(),(0,-.2,0),48);inst(gltf('ceramic_vase_02'),(.45,-.2,.85),0,1.);inst(var('anthurium_botany_01','_e'),(.45,-.2,1.07),0,1.1);box('ar',(-.55,-.03,1.2),(.55,0,2.5),artm('art1',((.03,.16,.19),(.12,.35,.37),(.7,.68,.62),(.62,.42,.18),(.85,.82,.76),(.1,.2,.25)),1.1),.005)
        # ceiling cloud of teal and gold leaves
        r=random.Random(9);V=[];Fc=[];mi=[]
        for i in range(5200):
            t=r.random();y=1.6+t*7.8;rad=.75*math.sin(math.pi*t)**.5*(1+.25*math.sin(t*19));a=r.uniform(0,6.283);q=math.sqrt(r.random())*.35+.65;p=Vector((W/2+.25*math.sin(t*9)+math.cos(a)*rad*q,y,h-.35+math.sin(a)*.30*q));u=Vector((r.gauss(0,1),r.gauss(0,1),r.gauss(0,.6))).normalized();w=u.cross(Vector((r.gauss(0,1),r.gauss(0,1),r.gauss(0,1)))).normalized();nn=u.cross(w);s=r.uniform(.04,.085);k=len(V)
            V+=[p-u*s,p-u*s*.3+w*s*.5+nn*s*.15,p+u*s*.4+w*s*.38+nn*s*.1,p+u*s*1.1,p+u*s*.4-w*s*.38+nn*s*.1,p-u*s*.3-w*s*.5+nn*s*.15];Fc+=[(k,k+1,k+2,k+3),(k,k+3,k+4,k+5)];m=0 if r.random()<.62 else 1;mi+=[m,m]
        mesh('leaves',V,Fc,[plain('tleaf',(.05,.36,.31),.3,.75),gold()],False,mi)
        for y in(3,5.5,8):
            l=bpy.data.lights.new('p','POINT');l.energy=45;l.color=(1,.8,.56);l.shadow_soft_size=.2;o=link(bpy.data.objects.new('p',l));o.location=(W/2,y,h-.12);lamp(o)
NL={'lobby':(6.3,4.0),'lobby2':(11.9,9.2),'lift':(32.2,3.1)}
