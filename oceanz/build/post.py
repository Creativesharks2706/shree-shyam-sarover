"""post.py job width : blend day / night from the split passes, AgX tone map, write jpg"""
import sys;sys.path.insert(0,'/tmp/claude-0/s/626822821794/scratchpad/src')
from lib import *
import numpy as np,glob
sys.path.append(R+'venv311/lib/python3.11/site-packages')
def rd(j):
    f=sorted(glob.glob(R+f'exr/{j}_*.exr'))[-1];import OpenEXR
    c={k:v.pixels.astype(np.float32) for k,v in OpenEXR.File(f,separate_channels=True).channels().items()};g=lambda p:np.stack([c[f'{p}.{q}'] for q in 'RGB'],-1)
    al=[k for k in c if k.startswith('alpha')];return g('day'),g('lamp'),c[al[0]]
ENV={'1':('e-1',90),'3':('e-3',0),'l':('e-l',90),'f':('e-1',90)}
def up(a,w,h,roll):
    from PIL import Image
    o=np.stack([np.asarray(Image.fromarray(a[...,c]).resize((w,h),Image.BICUBIC)) for c in range(3)],-1).clip(0);return np.roll(o,-int(w*roll/360),1)
def seam(im):
    """close the faint tone step where the two ends of a 360 image meet"""
    w,h=im.size
    if w!=2*h:return im
    from PIL import Image
    a=np.asarray(im).astype(np.float32);d=a[:,:3].mean(1)-a[:,-3:].mean(1);d[np.abs(d).max(1)>9]=0;k=np.hanning(41);k/=k.sum();d=np.stack([np.convolve(d[:,c],k,'same') for c in range(3)],-1)
    n=w//12;r=(np.cos(np.linspace(0,np.pi,n))*.5+.5)[None,:,None]*.5;a[:,:n]-=d[:,None]*r;a[:,-n:]+=d[:,None]*r[:,::-1]
    return Image.fromarray((a+.5).clip(0,255).astype(np.uint8))
def save(a,f,exp,look):
    s=bpy.context.scene;s.view_settings.view_transform='AgX';s.view_settings.look=look;s.view_settings.exposure=exp;s.render.image_settings.file_format='PNG'
    h,w=a.shape[:2];im=bpy.data.images.new('o',w,h,float_buffer=True,alpha=False);im.colorspace_settings.name='Linear Rec.709';b=np.ones((h,w,4),np.float32);b[...,:3]=a[::-1];im.pixels.foreach_set(b.ravel());im.save_render(f+'.png',scene=s);bpy.data.images.remove(im)
    from PIL import Image,ImageFilter
    seam(Image.open(f+'.png').convert('RGB').filter(ImageFilter.UnsharpMask(1.4,45,2))).save(f+'.webp',quality=86,method=5);os.remove(f+'.png')
TD=np.array((.30,.47,1.0),np.float32)
def glow(L):  # soft bloom round lamps
    from PIL import Image
    h,w=L.shape[:2];b=np.clip(L-3,0,40);o=np.zeros_like(L)
    for sc,k in((8,.05),(28,.04)):
        sm=(max(4,w//sc//2),max(4,h//sc//2));o+=k*np.stack([np.asarray(Image.fromarray(b[...,c]).resize(sm,Image.BOX).resize((w,h),Image.BICUBIC)) for c in range(3)],-1)
    return o.clip(0)
def do(j,inside,out):
    D,L,A=rd(j);h,w=D.shape[:2]
    if inside:D=D*np.array((1.14,1.,.82),np.float32)
    if j=='1-bath':L=L*1.5;D=D*1.5
    if j=='3-master':D=D*1.35
    if inside:
        e,ro=ENV[inside];ED,EL,_=rd(e);ED=up(ED,w,h,ro);EL=up(EL,w,h,ro);T=(1-A)[...,None].clip(0,1)
        L=L*np.array((1.04,.98,.92) if inside=='l' else (.9,1.,1.22),np.float32);bri=dict(zip('13lf',(5.,4.,1.7,5.)))[inside]
        day=D*bri+L*.6+T*ED*1.25+glow(L)*.3;nt=L*(1.5 if j in('3-pool','1-balcony') else .85)+D*TD*(.07 if j in('3-pool','1-balcony') else .02)+T*(ED*TD*.05+EL*.7)+glow(L)*.7;ed,en=(.45,.5) if inside=='l' else (.95,1.05)
    else:day=D+L*(.3 if j=='jetty' else .05);nt=D*TD*.10+L*.9+glow(L);ed,en=.5,.95
    lk='AgX - Medium High Contrast'
    if j[0]=='o':lk='AgX - Punchy';ed,en=.92,1.1;nt=D*TD*.1+L*.9+glow(L)
    if inside:lk='AgX - High Contrast' if inside=='l' else 'AgX - Medium High Contrast'
    save(day,out+'_d',ed,lk);save(nt,out+'_n',en,lk);print('ok',j,w)
if __name__=='__main__':
    sys.path.append(R+'venv311/lib/python3.11/site-packages')
    import pano
    os.makedirs(R+'web',exist_ok=True)
    for j in sys.argv[1:]:do(j,pano.IN[j][0] if j in pano.IN else '',R+'web/'+j)
