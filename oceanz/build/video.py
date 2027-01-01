"""walkthrough film from the finished views: slow camera moves, cross dissolves, day then night"""
import numpy as np,subprocess,sys,glob
from PIL import Image
try:
    import imageio_ffmpeg as f;FF=f.get_ffmpeg_exe()
except ImportError:FF='ffmpeg'
V='/home/user/shree-shyam-sarover/oceanz/v/';W,H,FPS=1920,1080,30
def im(n):return np.asarray(Image.open(V+n+'.webp').convert('RGB'))
yy,xx=np.mgrid[0:H,0:W].astype(np.float32);qx=(xx+.5)/W*2-1;qy=1-(yy+.5)/H*2
def samp(a,u,v,wrap):
    h,w=a.shape[:2];x=u*w-.5;y=np.clip(v*h-.5,0,h-1.001);x0=np.floor(x).astype(np.int32);y0=y.astype(np.int32);fx=(x-x0)[...,None];fy=(y-y0)[...,None]
    X=(lambda q:q%w) if wrap else (lambda q:np.clip(q,0,w-1));x1=X(x0+1);x0=X(x0);y1=np.minimum(y0+1,h-1)
    return (a[y0,x0]*(1-fx)+a[y0,x1]*fx)*(1-fy)+(a[y1,x0]*(1-fx)+a[y1,x1]*fx)*fy
def pano(a,yaw,pitch,fov):
    t=np.tan(np.radians(fov)/2);X=qx*t;Z=qy*t*H/W;Y=np.ones_like(X);n=1/np.sqrt(X*X+Y*Y+Z*Z);X,Y,Z=X*n,Y*n,Z*n;c,s=np.cos(np.radians(pitch)),np.sin(np.radians(pitch));Y,Z=Y*c-Z*s,Y*s+Z*c
    az=np.radians(yaw)-np.arctan2(X,Y);return samp(a,(.5-az/(2*np.pi))%1,.5-np.arcsin(np.clip(Z,-1,1))/np.pi,True)
# name, start yaw, end yaw, pitch, fov start, fov end, seconds
SH=[('jetty',215,188,2,84,74,4.5),('lobby',75,25,6,92,84,5),('lobby2',-95,-150,4,92,86,4.5),('lift',112,78,6,90,76,4),('1-living',135,85,-4,94,86,5),('1-kitchen',165,120,-5,92,86,3.5),('1-bed',55,10,-5,94,86,4.5),('1-bath',235,190,-4,96,90,3.5),('1-balcony',125,75,-5,92,82,4),('3-living',15,-40,-4,94,86,5),('3-kitchen',10,-35,-5,94,86,4),('3-pool',150,90,-5,94,84,4.5),('3-master',155,100,-5,94,86,4.5),('deck',70,10,0,92,82,5),('roof',50,-15,-6,94,84,5)]
NI=[('jetty_n',208,190,2,82,74,4),('roof_n',-20,20,-4,92,84,4),('3-living_n',15,-30,-4,94,86,4),('lobby_n',70,25,6,92,84,4)]
def orbit(m,a,b,sec):
    N=int(sec*FPS);fr={}
    for k in range(N):
        t=k/(N-1);o=a+(b-a)*t;i=int(np.floor(o));f=o-i
        for j in(i,i+1):
            if j not in fr:fr[j]=np.asarray(Image.open(V+f'o{j%36:02d}_{m}.webp').convert('RGB').resize((W,H),Image.LANCZOS),np.float32)
        yield fr[i]*(1-f)+fr[i+1]*f
        for j in[q for q in fr if q<i]:del fr[j]
def still(n,w0,w1,p,f0,f1,sec):
    a=im(n if n.endswith('_n') else n+'_d');N=int(sec*FPS)
    for k in range(N):t=k/(N-1);yield pano(a,w0+(w1-w0)*t,p,f0+(f1-f0)*t)
def hold(m,i,sec,z0,z1):
    a=np.asarray(Image.open(V+f'o{i:02d}_{m}.webp').convert('RGB'));N=int(sec*FPS)
    for k in range(N):t=k/(N-1);z=z0+(z1-z0)*t;yield samp(a,.5+qx*.5*z,.5-qy*.5*z+(1-z)*.12,False)
clips=[hold('d',1,4.5,1,.8),hold('d',6,3.5,.8,1)]+[still(*s) for s in SH]+[hold('n',1,4,.85,1)]+[still(*s) for s in NI]+[hold('n',6,5,1,.82)]
def run():
    D=18;tail=[]
    for c in clips:
        buf=[];k=0
        for f in c:
            if k<len(tail):t=(k+1)/(D+1);f=tail[k]*(1-t)+f*t
            k+=1;buf.append(f)
            if len(buf)>D:yield buf.pop(0)
        tail=buf
    yield from tail
if __name__=='__main__':
    p=subprocess.Popen([FF,'-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','20','-preset','medium','-pix_fmt','yuv420p','-movflags','+faststart',sys.argv[1]],stdin=subprocess.PIPE,stderr=subprocess.DEVNULL);n=0
    for f in run():p.stdin.write(np.clip(f,0,255).astype(np.uint8).tobytes());n+=1
    p.stdin.close();p.wait();print(n/FPS,'s')
