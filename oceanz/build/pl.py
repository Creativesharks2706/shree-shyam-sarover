import sys;sys.path.insert(0,'/tmp/claude-0/s/626822821794/scratchpad/src')
from post import *
from PIL import Image
for k in '13':
    D,L,A=rd('plan'+k);a=(D*.9+L*.8);save(a,R+'web/plan'+k,1.6,'AgX - Medium High Contrast')
    im=np.asarray(Image.open(R+f'web/plan{k}.webp').convert('RGB')).astype(np.float32);al=A[...,None].clip(0,1)
    Image.fromarray((im*al+np.array((244,241,235))*(1-al)).clip(0,255).astype(np.uint8)).save(R+f'web/plan{k}.webp',quality=88)
