from inn import *
def flat1():
    """1 BHK type A, metres from the official plan; +y is the balcony / sea"""
    use(col('f1'));fl=marble();p=paint()
    box('floor',(-.1,-.1,-.05),(7.3,7.95,0),fl)
    wall(-.2,-.2,0,7.95);wall(7.2,-.2,7.4,7.95)
    wall(0,-.2,7.2,0,op=((2.4,3.4,0,2.4),));door(2.45,-.1,.9,0,0)
    wall(3.55,4.95,3.65,7.95);wall(3.55,3.8,3.65,4.0);wall(3.55,4.0,3.65,4.95,op=((4.0,4.95,0,2.4),));door(3.6,4.9,.85,-math.pi/2,None)
    wall(3.6,3.7,7.2,3.8,op=((5.65,6.55,0,2.4),))
    wall(4.95,2.55,5.05,3.75);wall(3.6,1.6,5.35,1.7);wall(5.25,0,5.35,2.6);wall(5.05,2.5,7.2,2.6,op=((5.75,6.6,0,2.4),));door(5.8,2.55,.75,0,None)
    wall(3.55,0,3.65,1.65,op=((.7,1.5,0,2.4),));door(3.6,.75,.7,math.pi/2,0)
    with F(0,7.9):glazing(7.2,n=8)
    # ceilings
    ceiling(0,2.6,3.55,7.85,lights=[(x,y) for x in(.2,3.35) for y in(3.2,4.6,6,7.4)],pw=12);flatceil(0,0,3.55,2.6,lights=[(1.0,1.2),(2.9,.6),(2.9,1.8),(1.9,1.2)]);ceiling(3.65,3.8,7.2,7.85,lights=[(x,y) for x in(3.85,7.0) for y in(4.3,5,7,7.6)],pw=10);flatceil(3.6,1.65,5,3.75,lights=[(4.3,2.7)]);flatceil(5,2.55,7.25,3.75,lights=[(6.1,3.1)],pw=20);flatceil(3.6,0,5,1.65,lights=[(4.4,.8)],pw=18);flatceil(5,0,7.25,2.55,lights=[(5.8,1.4),(6.6,.6)],pw=18)
    # living
    with F(0,2.6,math.pi/2):
        with F(0,-.0,0):panels(5.2,n=8)
    with F(.06,6.35,math.pi/2,0):sofa(2.5)
    with F(1.95,6.45):rug(1.25,1.35,rug1(),.014,True)
    with F(1.72,6.3):coffee(0)
    with F(2.75,7.25,-2.5):armchair(boucle())
    with F(3.55,7.6,-math.pi/2):tv_wall(2.3,2.5)
    with F(1.75,6.2):petal_chand()
    a=artm('art1',((.03,.16,.19),(.12,.35,.37),(.7,.68,.62),(.62,.42,.18),(.85,.82,.76),(.1,.2,.25)),1.1);box('art',(.035,5.75,1.35),(.07,6.95,2.35),a,.004)
    for q in(((.03,5.73,1.33),(.075,5.75,2.37)),((.03,6.95,1.33),(.075,6.97,2.37)),((.03,5.73,1.33),(.075,6.97,1.35)),((.03,5.73,2.35),(.075,6.97,2.37))):box('af',*q,gold())
    for x0,x1,m in((.02,.55,sheer()),(3.0,3.5,sheer()),(.0,.3,teal()),(3.28,3.54,teal())):curtain(x0,x1,.02,H-.01,m,loc=(0,7.68 if m.name=='sheer' else 7.58,0))
    plant(.42,4.72,'potted_plant_01',1.)
    # dining
    with F(1.5,3.82):
        rtable(.52)
        for i,a in enumerate((.7,2.3,3.9,5.45)):
            with F(math.cos(a)*.74,math.sin(a)*.74,a-math.pi/2):dchair(teal() if i%2 else grey(),teal())
        inst(gltf('tea_set_01'),(.0,.02,.75),.5,.9)
        petal_chand(H,.25,.85,34,4,40)
    # kitchen
    with F(0,2.5,-math.pi/2*-1+math.pi):pass
    with F(0,0,math.pi/2):kitchen_run(2.5,4,.9,None)
    with F(2.3,1.75,math.pi):kitchen_run(1.68,3,None,.75,False)
    box('pf',(.62,2.35,.0),(2.3,2.37,.9),ivory());
    with F(.62,2.372,0):
        with F(1.68,0,math.pi):flute(1.68,.86,tex('fluw','natural_walnut_veneer',1.2,tint=(1.5,1.38,1.2),rough=.5,bump=.15),0,.04)
    box('fr',(1.55,.02,0),(2.28,.66,2.1),plain('steel',(.33,.34,.35),.28,1),.008);box('frg',(1.55,.661,.75),(2.28,.664,.757),blk());tube('frh',[(1.62,.7,.85),(1.62,.7,1.6)],.01,gold());box('fru',(1.55,0,2.12),(2.28,.62,H),ivory(),.004)
    inst(gltf('wooden_bowl_01'),(.33,1.55,.9),0,1.);inst(gltf('food_apple_01'),(.33,1.55,.94),0,1.);inst(gltf('food_apple_01'),(.38,1.5,.935),2,1.)
    # foyer: mirror + console on powder wall, slatted screen to the study
    for i in range(15):y=1.75+i*.135;box('sl',(3.57,y,0),(3.63,y+.045,H),goldb() if i%3==0 else walnut(),.004)
    with F(4.28,3.68):
        box('dk',(-.62,-.55,.72),(.62,0,.76),walnut(),.006);box('dl',(-.6,-.5,0),(-.57,-.04,.72),gold());box('dl',(.57,-.5,0),(.6,-.04,.72),gold());panels(0.01,n=1) if 0 else None;box('lap',(-.17,-.36,.762),(.17,-.13,.775),plain('lapt',(.5,.5,.52),.3,1),.004);q=box('lps',(-.17,-.008,0),(.17,0,.22),plain('tvs',(.006,.007,.01),.06,coat=1.),.003);q.rotation_euler.x=-.3;q.location=(0,-.09,.88);box('shf',(-.6,-.22,1.5),(.6,0,1.53),walnut());box('shf',(-.6,-.22,1.95),(.6,0,1.98),walnut());lamp(box('sl2',(-.58,-.03,1.49),(.58,-.015,1.499),warm(14)));inst(gltf('book_encyclopedia_set_01'),(-.2,-.11,1.53),0,1.) if os.path.exists(A+'m/book_encyclopedia_set_01/book_encyclopedia_set_01.gltf') else None;inst(gltf('brass_vase_03'),(.4,-.11,1.53),0,.7)
    with F(4.28,2.85,math.pi):dchair(teal())
    # bedroom
    with F(7.2,7.8,-math.pi/2):
        panels(3.95,n=9)
        box('hp',(.75,-.05,0),(3.15,-.01,H),tex('beigep','leather_white',1.,tint=(.84,.72,.58),rough=.45,bump=.25),.006)
        for i in range(-4,5):
            a=math.radians(i*13);L_=min(1.75/max(.2,math.cos(a)),1.2/max(.05,abs(math.sin(a))));tube('ray',[(1.95+math.sin(a)*.25,-.055,1.25+math.cos(a)*.25),(1.95+math.sin(a)*L_,-.055,min(H,1.25+math.cos(a)*L_))],.008,gold(),2)
        for x in(.75,3.15):box('hb',(x-.03,-.07,0),(x+.03,0,H),walnut());box('hg',(x-.034,-.074,0),(x-.028,0,H),gold())
        with F(1.95,-.06):bed()
        for x in(.68,3.22):
            with F(x,-.06):night()
    with F(5.15,5.85,math.pi/2):rug(2.5,2.5,rug1(),.014)
    with F(4.75,5.85,math.pi/2):bench()
    with F(4.15,7.3,.6+math.pi*0):armchair(teal())
    with F(5.5,5.85):ring_chand()
    with F(3.66,3.85+1.1,math.pi/2):panels(2.95,n=5)
    with F(3.69,5.0,math.pi/2):box('tv',(.35,-.06,1.05),(1.65,-.02,1.8),plain('tvs',(.006,.007,.01),.06,coat=1.),.005);box('un',(.1,-.36,.3),(1.9,0,.56),ivory(),.01);box('ung',(.1,-.364,.425),(1.9,-.357,.432),gold());inst(gltf('ceramic_vase_03'),(1.7,-.18,.56),0,.6)
    for x0,x1,m in((3.7,4.2,sheer()),(6.6,7.15,sheer()),(3.68,3.98,teal()),(6.88,7.16,teal())):curtain(x0,x1,.02,H-.01,m,loc=(0,7.68 if m.name=='sheer' else 7.58,0))
    with F(5.55,3.8,math.pi):panels(1.85,n=3);framed(.95,1.15,2.25,.85,SAND_,'art5')
    with F(5.62,3.56,math.pi/2):pass
    # dress
    for x0,x1 in((5.05,5.62),(6.62,7.2)):box('wd',(x0,2.62,0),(x1,3.68,H-.02),ivory());
    for x in(5.62,6.62):
        for i in range(2):box('wf',(x-.012,2.63+.525*i,.02),(x+.012,3.145+.525*i,H-.05),mirror() if x>6 else walnut(),.002);box('wh',(x-.03,3.1+.07*i,1.),(x+.03,3.115+.07*i,1.4),gold())
    # bath
    for a,b in(((5.35,0,0),(5.37,2.5,H)),((7.18,0,0),(7.2,2.5,H)),((5.35,0,0),(7.2,.02,H))):box('bt',a,b,wallmarble())
    with F(5.37,1.85,math.pi/2):vanity(.95)
    with F(5.37,.95-.05,math.pi/2):pass
    with F(7.18,1.75,-math.pi/2):wc()
    with F(5.37,.95,0):
        with F(0,0):shower(1.8,-.93)
    with F(6.25,1.7):pass
    # powder
    for a,b in(((3.65,0,0),(5.25,.02,H)),((5.23,0,0),(5.25,1.6,H))):box('bt',a,b,wallmarble())
    with F(4.05,.02,math.pi):vanity(.7) if 0 else None
    with F(4.15,1.6,0):vanity(.7)
    with F(5.23,.75,-math.pi/2):wc()
    # balcony
    dk=tex('ipe','wood_floor_deck',2.2,tint=(1.0,.82,.68));box('bf',(-.1,7.96,-.05),(7.3,10.05,-.005),dk);prism('bs',[(-.3,7.9),(7.5,7.9),(7.5,10.15),(6,10.3),(3.6,10.38),(1.2,10.3),(-.3,10.15)],-.35,-.06,plain('white',(.86,.87,.88),.32,coat=.2),bev=.04)
    prism('bs2',[(-.3,7.95),(7.5,7.95),(7.5,10.15),(6,10.3),(3.6,10.38),(1.2,10.3),(-.3,10.15)],H+.02,H+.4,plain('white',(.86,.87,.88),.32,coat=.2),bev=.04)
    mesh('rg',[(-.1,10.03,-.05),(7.3,10.03,-.05),(7.3,10.03,1.12),(-.1,10.03,1.12)],[(0,1,2,3)],glr());tube('rc',[(-.1,10.03,1.14),(7.3,10.03,1.14)],.025,chrome());wall(-.3,7.95,-.1,10.1,plain('white',(.86,.87,.88),.32));wall(7.3,7.95,7.5,10.1,plain('white',(.86,.87,.88),.32))
    for x in(1.2,3.6,6.0):down(x,9.,H+.02,10)
    for x,r in((1.0,.5),(2.5,-.5)):
        with F(x,8.95,math.pi+r*0):
            armchair(plain('rattan',(.34,.24,.15),.7),blk())
    with F(1.75,9.1):lathe('bt',[(0,.5),(.27,.5),(.27,.48),(0,.48)],wallmarble(),40);lathe('bl',[(.02,.48),(.02,.02),(.2,.01),(.2,0),(0,0)],gold(),30)
    plant(6.8,9.5,'pachira_aquatica_01',1.3);plant(.25,9.6,'potted_plant_02',1.3)
NODES={'1-living':(2.25,5.0),'1-dining':(2.75,2.9),'1-bed':(4.6,4.75),'1-bath':(6.1,1.55),'1-balcony':(4.4,9.1)}
