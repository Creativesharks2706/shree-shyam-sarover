import sys,time;sys.path.insert(0,'/tmp/claude-0/s/626822821794/scratchpad/src')
from lib import *
import ext,site2
t=time.time();s=reset();g=ext.build();site2.site(g);print('site',time.time()-t)
ext.sky('kloofendal_48d_partly_cloudy_puresky',.25,1,sat=1.2)
bpy.ops.wm.save_as_mainfile(filepath=R+'ext.blend',compress=False);print('saved',time.time()-t,len(bpy.data.objects))
