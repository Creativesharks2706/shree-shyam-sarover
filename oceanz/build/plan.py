"""plan.py 1|3 : furnished cut-away plan, camera clip removes the ceiling"""
from pano import *
from inn import start
import f1,f3,ext
k=sys.argv[1];s=start();(f1.flat1 if k=='1' else f3.flat3)();ext.sky('kloofendal_48d_partly_cloudy_puresky',SUN,1.,sat=1.1);light(s)
c,w,h,sc={'1':((3.6,5.,12),1100,1600,11.2),'3':((3.9,3.1,12),1900,820,17.8)}[k]
o=cam(c,(c[0],c[1],0),50);o.rotation_euler=(0,0,0);o.data.type='ORTHO';o.data.ortho_scale=sc;o.data.clip_start=12-2.35;s.render.film_transparent=True;passes(w,h,24,'plan'+k)
