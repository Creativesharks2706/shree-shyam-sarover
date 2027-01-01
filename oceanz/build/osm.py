import sys,math,json,urllib.request,concurrent.futures as cf,gzip,os,pickle
sys.path.append('/tmp/claude-0/s/626822821794/scratchpad/venv311/lib/python3.11/site-packages')
import mapbox_vector_tile as mvt
from shapely.geometry import shape,Polygon,box as B
from shapely.affinity import affine_transform
from shapely.ops import unary_union
R='/tmp/claude-0/s/626822821794/scratchpad/'
la0,lo0=25.272707,55.267588;Z=14;k=2**Z
def xy(la,lo):return (lo+180)/360*k,(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*k
fx,fy=xy(la0,lo0);mpt=40075016.7*math.cos(math.radians(la0))/k
j=json.load(urllib.request.urlopen(urllib.request.Request('https://tiles.openfreemap.org/planet',headers={'User-Agent':'Mozilla/5.0'})));U=j['tiles'][0]
near={(x,y) for x in range(int(fx)-2,int(fx)+4) for y in range(int(fy)-3,int(fy)+3)}
dx,dy=xy(25.1972,55.2744);far={(x,y) for x in range(int(dx)-4,int(dx)+3) for y in range(int(dy)-3,int(dy)+4)}-near
def get(t):
    f=R+f'osm2/{t[0]}_{t[1]}.pbf'
    if not os.path.exists(f):
        r=urllib.request.urlopen(urllib.request.Request(U.replace('{z}',str(Z)).replace('{x}',str(t[0])).replace('{y}',str(t[1])),headers={'User-Agent':'Mozilla/5.0'}),timeout=40).read()
        open(f,'wb').write(gzip.decompress(r) if r[:2]==b'\x1f\x8b' else r)
    return t,open(f,'rb').read()
# local frame: X points to the sea (bearing ~56 deg), origin so that the pin sits at (40,47)
th=math.radians(34);c,s=math.cos(th),math.sin(th)
def tf(t):
    a=mpt/4096;ox=(t[0]-fx)*mpt;oy=-(t[1]-fy)*mpt          # tile y stored upward by decoder option below
    def g(e):
        # east=ox+x*a ; north=oy-y*a
        return affine_transform(e,[a*c,-a*s,a*-s,-a*c,ox*c+oy*s+40,-ox*s+oy*c+47])
    return g
out=dict(water=[],land=[],bld=[],road=[],green=[],far=[],tiles=[])
with cf.ThreadPoolExecutor(8) as ex:data=list(ex.map(get,sorted(near|far)))
for t,raw in data:
    d=mvt.decode(raw,default_options={'y_coord_down':True});g=tf(t);isn=t in near
    if isn:out['tiles'].append(g(B(0,0,4096,4096)))
    for f in d.get('building',{}).get('features',[]):
        h=f['properties'].get('render_height',6) or 6
        if f['properties'].get('hide_3d'):continue
        if not isn and h<90:continue
        e=g(shape(f['geometry'])).buffer(0)
        for q in getattr(e,'geoms',[e]):
            if q.area>20:out['bld' if isn else 'far'].append((q.simplify(.8),float(h)))
    if not isn:continue
    for f in d.get('water',{}).get('features',[]):out['water'].append(g(shape(f['geometry'])).buffer(0))
    for f in d.get('transportation',{}).get('features',[]):
        if f['geometry']['type'] in('LineString','MultiLineString'):
            cl=f['properties'].get('class');w=dict(motorway=14,trunk=13,primary=12,secondary=11,tertiary=10,minor=8,service=5).get(cl)
            if w:out['road'].append((g(shape(f['geometry'])),w,cl))
    for n in('landcover','park','landuse'):
        for f in d.get(n,{}).get('features',[]):
            if f['properties'].get('class') in('grass','wood','park','cemetery') and 'Poly' in f['geometry']['type']:out['green'].append(g(shape(f['geometry'])).buffer(0))
W=unary_union(out['water']);A=unary_union([q.buffer(.5) for q in out['tiles']]);out['landP']=A.difference(W.buffer(.01))
pickle.dump(out,open(R+'osm2/local.pkl','wb'));print({k:len(v) for k,v in out.items() if isinstance(v,list)},out['landP'].geom_type,A.bounds)
from PIL import Image,ImageDraw
im=Image.new('RGB',(1000,1000),(20,60,90));D=ImageDraw.Draw(im);S=.5
def P(q,col):D.polygon([(400+x*S,520-y*S) for x,y in q.exterior.coords],fill=col)
for q in getattr(out['landP'],'geoms',[out['landP']]):
    P(q,(200,190,160))
    for h in q.interiors:D.polygon([(400+x*S,520-y*S) for x,y in h.coords],fill=(20,60,90))
for l,w,_ in out['road']:
    for q in getattr(l,'geoms',[l]):D.line([(400+x*S,520-y*S) for x,y in q.coords],fill=(90,90,90),width=3)
for q,h in out['bld']:P(q,(min(255,int(80+h)),40,40))
D.rectangle((400,520-95*S,400+84*S,520),outline=(0,255,0));im.save(R+'sheets/osm.png')
