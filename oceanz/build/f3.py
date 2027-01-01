from inn import *
def pool_mat():
    import ext;return ext.water_mat('pool',True)
def flat3():
    """3 BHK type B: the sea-facing great room, its private pool, and the master bedroom"""
    use(col('f3'));fl=marble();wh=plain('white',(.86,.87,.88),.32,coat=.2)
    box('floor',(-4.6,-.1,-.05),(8.05,6.45,0),fl)
    wall(-4.6,-.2,8.05,0);wall(-.2,1.5,0,6.4);wall(-4.6,1.4,-.0,1.5,op=((-2.2,-1.3,0,2.4),));door(-2.15,1.45,.8,0,0)
    wall(-4.7,-.2,-4.6,1.5,op=((.2,1.2,0,2.4),));door(-4.65,.25,.9,math.pi/2,0)
    wall(4.4,3.85,8.05,4.05)
    with F(0,6.4):glazing(3.0,n=3)
    with F(3.0,6.4,-math.pi/2):glazing(2.4,n=2,slide=False)
    with F(3.0,3.95):glazing(1.4,n=1,slide=False)
    with F(8.0,3.95,-math.pi/2):glazing(3.95,n=3)
    ceiling(2.9,0,8.0,3.95,cove=.42,lights=[(x,y) for x in(3.2,5,7.7) for y in(.2,3.7)],pw=14);ceiling(0,0,2.9,3.95,cove=.3,lights=[(.2,.6),(2.7,.6),(.2,3.3)],pw=12);flatceil(-.2,3.95,3.05,6.45,lights=[(1,4.6),(2.4,4.6),(1,5.7)]);flatceil(-4.6,-.1,0,1.5,lights=[(-.8,.7),(-2,.7),(-3.2,.7),(-4.2,.7)],pw=16)
    # living
    with F(8.0,.0,math.pi):panels(3.6,n=6)
    with F(5.95,.08,math.pi):sofa(3.1)
    with F(5.95,1.75):rug(2.0,1.3,rug1(),.014,True)
    with F(5.9,1.75,.3):coffee(0)
    with F(4.0,1.15,1.9):armchair(boucle())
    with F(4.05,2.35,1.3):armchair(boucle())
    with F(7.25,3.0,-.5):armchair(teal())
    with F(4.5,3.85):tv_wall(2.5,3.3)
    with F(5.9,1.9):petal_chand(H,.4,.7,52,1,90)
    for cx in(5.1,5.95,6.8):  # triptych with gold frames
        a=artm('art3',((.02,.08,.16),(.05,.25,.33),(.72,.7,.64),(.66,.45,.18),(.86,.83,.77),(.06,.16,.24)),.9);box('art',(cx-.36,.035,1.3),(cx+.36,.06,2.45),a,.004)
        for q in(((cx-.38,.03,1.28),(cx-.36,.07,2.47)),((cx+.36,.03,1.28),(cx+.38,.07,2.47)),((cx-.38,.03,1.28),(cx+.38,.07,1.3)),((cx-.38,.03,2.45),(cx+.38,.07,2.47))):box('af',*q,gold())
    for a,b,m in((.05,.55,sheer()),(3.3,3.8,sheer()),(.05,.33,teal()),(3.55,3.82,teal())):
        with F(7.78 if m.name=='sheer' else 7.68,0,math.pi/2):curtain(a,b,.02,H-.01,m)
    plant(7.4,.45,'pachira_aquatica_01',1.45);plant(3.32,3.6,'potted_plant_01',.85)
    with F(0,1.5,math.pi/2):panels(2.35,n=4);framed(1.15,1.2,2.3,.9,SEA_,'art6')
    # dining for six
    with F(1.45,2.25):
        box('tt',(-1.0,-.47,.72),(1.0,.47,.75),wallmarble(),.008);box('tg',(-.97,-.44,.705),(.97,.44,.72),gold())
        for x in(-.6,.6):
            for i in range(9):cyl('tp',.016,.7,gold(),(x+math.cos(i*.7)*.12,math.sin(i*.7)*.2,0),10,.001)
            lathe('tb',[(0,.03),(.2,.025),(.24,0)],gold(),40,(x,0,0),True,(1,1.5))
        for x in(-.62,0,.62):
            for s in(-1,1):
                with F(x,s*.72,0 if s>0 else math.pi):dchair(teal() if x else grey(),grey() if x else teal())
        inst(gltf('brass_vase_03'),(0,0,.75),0,1.);inst(var('anthurium_botany_01','_e'),(0,0,.92),0,1.1)
        for x in(-.62,0,.62):
            for s in(-1,1):lathe('pl',[(0,.752),(.1,.752),(.145,.768),(.145,.772),(.1,.757),(0,.757)],porc(),40,(x,s*.28,0))
        for x in(-.5,.5):
            with F(x,0):petal_chand(H,.2,.85,30,3,28)
    with F(4.3,0,math.pi):panels(4.3,n=7);framed(2.75,1.25,2.35,1.7,SAND_,'art5')
    # kitchen
    with F(0,3.95,math.pi/2):kitchen_run(2.4,4,1.3,None)
    with F(2.9,4.5,math.pi):kitchen_run(2.0,4,None,1.0,False)
    with F(2.9,3.9,0):
        pass
    with F(.9,3.885):box('ib',(0,-.02,0),(2.0,.0,.9),wallmarble(),.004);lamp(box('il',(.02,-.035,.855),(1.98,-.022,.862),warm(18)))
    for x in(1.35,1.95,2.55):
        with F(x,3.6):lathe('st',[(0,.64),(.17,.64),(.185,.67),(.185,.71),(.16,.735),(0,.74)],teal(),40);lathe('sl',[(.02,.64),(.02,.03),(.19,.015),(.19,0),(0,0)],gold(),40)
    inst(gltf('wooden_bowl_01'),(2.5,4.2,.9),0,1.1);inst(gltf('food_apple_01'),(2.5,4.2,.94),0,1.);inst(gltf('food_apple_01'),(2.56,4.16,.935),2,1.)
    # passage: marble console + mirror
    with F(-4.6+1.0,0.0,math.pi):pass
    with F(0,0,math.pi):panels(4.6,n=7) if 0 else None
    with F(-1.0,0,math.pi):
        box('cn',(-.7,-.34,.78),(.7,-.02,.82),wallmarble(),.004)
        for x in(-.6,.6):tube('cl',[(x,-.18,.78),(x,-.18,0)],.03,gold())
        lathe('mr',[(0,0),(.42,0)],mirror(),72,(0,-.03,1.62)).rotation_euler.x=math.pi/2;tube('mf',[(math.cos(a)*.43,-.03,1.62+math.sin(a)*.43) for a in np.linspace(0,6.283,70)[:-1]],.016,gold(),4,True);inst(gltf('ceramic_vase_01'),(.45,-.18,.82),0,.8);inst(gltf('horse_statue_01'),(-.4,-.18,.82),.5,.9)
    # pool terrace + curved balcony
    dk=tex('ipe','wood_floor_deck',2.2,tint=(1.0,.82,.68));pl=[(3.06,4.05),(8.05,4.05),(8.05,-.3),(10.6,-.3),(12.0,1.2),(12.5,2.9),(12.1,4.5),(10.6,5.8),(8.3,6.5),(5.5,6.75),(3.06,6.75)]
    q=[pl[0],pl[1],pl[2]]+chaikin_o(pl[2:],3);prism('sl',q,-.42,-.06,wh,bev=.04);prism('sl2',[pl[0],(8.0,4.05),(8.0,-.3)]+chaikin_o(pl[2:],3),H+.06,H+.42,wh,bev=.04)
    mesh('dk1',[(x,y,-.055) for x,y in q],[tuple(range(len(q)))],dk)
    mo=tex('pt','large_grey_tiles',.6,tint=(.9,1.,1.))
    for a,b in(((3.35,4.25,-.05),(7.75,4.45,.42)),((3.35,6.35,-.05),(7.75,6.55,.42)),((3.35,4.45,-.05),(3.55,6.35,.42)),((7.55,4.45,-.05),(7.75,6.35,.42))):box('pc',a,b,wallmarble(),.008)
    mesh('pw',[(3.55,4.45,.36),(7.55,4.45,.36),(7.55,6.35,.36),(3.55,6.35,.36)],[(0,1,2,3)],pool_mat()).lightgroup='lamp'
    e=chaikin_o(pl[3:],3);e=[(10.,-.25)]+e[1:];n=len(e);e=[(x*.985,y*.985) for x,y in e];mesh('rl',[v for x,y in e for v in((x,y,-.05),(x,y,1.12))],[(2*i,2*i+2,2*i+3,2*i+1) for i in range(n-1)],glr(),True);tube('rc',[(x,y,1.14) for x,y in e],.025,chrome());wall(8.05,-.3,10.5,-.15,wh)
    for x,y in((9.3,1),(10.8,2.6),(9.3,4.6),(5,5.3),(7,5.3)):down(x,y,H+.06,10)
    with F(9.9,1.2,1.9):armchair(plain('rattan',(.34,.24,.15),.7),blk())
    with F(10.1,3.5,1.2):armchair(plain('rattan',(.34,.24,.15),.7),blk())
    with F(9.8,2.35):lathe('bt',[(0,.5),(.3,.5),(.3,.48),(0,.48)],wallmarble(),40);lathe('bl',[(.02,.48),(.02,.02),(.2,.01),(.2,0),(0,0)],gold(),30)
    plant(8.6,.3,'potted_plant_02',1.5);plant(8.5,5.8,'pachira_aquatica_01',1.4)
    master()
def chaikin_o(p,n):
    for _ in range(n):
        q=[p[0]]
        for a,b in zip(p,p[1:]):q+=[(a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25),(a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75)]
        p=q+[p[-1]]
    return p
def master():
    X,Y=-16.1,-2.25
    with F(X,Y):
        fl=marble();wh=plain('white',(.86,.87,.88),.32,coat=.2)
        box('floor',(-.1,-.1,-.05),(6.0,4.05,0),fl);wall(-.2,-.2,0,4.2);wall(0,-.2,6,0);wall(4.4,0,4.5,4.2,op=((1.5,2.9,0,2.5),));wall(5.9,0,6.0,4.2)
        with F(0,4.1):glazing(4.4,n=4)
        wall(4.5,4.1,6,4.2);ceiling(0,0,4.4,4.1,cove=.4,lights=[(x,y) for x in(.25,4.15) for y in(.5,1.2,2.8,3.6)],pw=12);flatceil(4.5,0,5.9,4.1,lights=[(5.2,1),(5.2,2.2),(5.2,3.3)],pw=14)
        with F(0,0,math.pi/2):
            panels(4.0,n=9)
            with F(2.0,-.05):bed(1.9,2.1,1,navy())
            for x in(.62,3.38):
                with F(x,-.05):night(grey())
                box('mi',(x-.3,-.045,.0),(x+.3,-.032,H),mirror())
                for q in(-.3,.3):box('g',(x+q-.012,-.055,0),(x+q+.012,0,H),gold())
        with F(1.75,2.0,math.pi/2):rug(3.3,2.7,rug2(),.014)
        with F(2.62,2.0,math.pi/2):bench(1.4)
        with F(3.75,3.3,-.6):armchair(navy())
        with F(2.1,2.0):petal_chand(H,.36,.62,46,5,75)
        with F(4.4,2.95,-math.pi/2):
            pass
        with F(4.4,1.4,-math.pi/2):panels(1.4,n=2)
        with F(4.38,1.38,-math.pi/2):box('vn',(.1,-.4,.3),(1.3,0,.6),ivory(),.01);box('vg',(.1,-.404,.44),(1.3,-.397,.447),gold());box('tv',(.08,-.05,1.05),(1.32,-.03,1.75),plain('tvs',(.006,.007,.01),.06,coat=1.),.005);inst(gltf('marble_bust_01'),(.3,-.2,.6),0,.55)
        for a,b,m in((.03,.6,sheer()),(3.75,4.35,sheer()),(.03,.42,navy()),(3.95,4.38,navy())):curtain(a,b,.02,H-.01,m,loc=(0,3.88 if m.name=='sheer' else 3.78,0))
        with F(4.4,0,math.pi):panels(4.4,n=7);framed(1.45,1.2,2.4,.9,SEA_,'art6');framed(2.55,1.2,2.4,.9,SEA_,'art6')
        for i in range(4):
            y=.05+i*1.0;box('wf',(5.3,y,.02),(5.33,y+.97,H-.05),walnut() if i%2 else mirror(),.002);box('wb',(5.33,y,0),(5.9,y+1,H),walnut());box('wh',(5.27,y+.9,1),(5.3,y+.915,1.45),gold())
        dk=tex('ipe','wood_floor_deck',2.2,tint=(1.0,.82,.68));box('bf',(-.1,4.17,-.1),(7.,8.3,-.03),dk);box('bs',(-.3,4.2,H+.02),(7.2,8.6,H+.35),wh,.04);mesh('rg',[(-.1,8.3,-.05),(7.,8.3,-.05),(7.,8.3,1.12),(-.1,8.3,1.12)],[(0,1,2,3)],glr());tube('rc',[(-.1,8.3,1.14),(7.,8.3,1.14)],.025,chrome());wall(-.3,4.2,-.1,8.3,wh)
        for x in(1.2,3.6):down(x,6.5,H+.02,10)
        with F(2.9,6.3,2.6):armchair(plain('rattan',(.34,.24,.15),.7),blk())
        plant(.5,7.6,'pachira_aquatica_01',1.5)
N3={'3-living':(3.55,2.9),'3-kitchen':(1.9,3.25),'3-pool':(8.7,3.6),'3-master':(3.15,1.0)}
N3={k:((x,y) if k!='3-master' else (-16.1+3.35,-2.25+1.15)) for k,(x,y) in N3.items()}
