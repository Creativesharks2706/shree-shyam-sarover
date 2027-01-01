"""even out a faint ring pattern the denoiser left in the bathroom mirror"""
from PIL import Image,ImageFilter
import numpy as np
V='/home/user/shree-shyam-sarover/oceanz/v/'
for m in'dn':
    a=np.roll(np.asarray(Image.open(f'web/1-bath_{m}.webp').convert('RGB')),400,1).copy()
    for x0,x1,y0,y1 in((385,514,860,1108),(436,514,1095,1190)):
        r=a[y0:y1,x0:x1];P=40;q=np.pad(r,((P,P),(P,P),(0,0)),'reflect');b=np.asarray(Image.fromarray(q).filter(ImageFilter.GaussianBlur(9)))[P:-P,P:-P].astype(np.float32)
        h,w=r.shape[:2];f=lambda n,l,t:np.minimum(np.clip(np.arange(n)/l,0,1),np.clip((n-1-np.arange(n))/t,0,1))
        k=(f(h,12,12)[:,None]*f(w,20,3)[None])[...,None];a[y0:y1,x0:x1]=(r*(1-k)+(b+np.random.default_rng(1).normal(0,.5,b.shape))*k).clip(0,255)
    Image.fromarray(np.roll(a,-400,1)).save(V+f'1-bath_{m}.webp',quality=88)
