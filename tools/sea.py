import numpy as np
from PIL import Image
# seamless water: ridged, warped noise built from whole-number frequencies so the tile repeats
N=512;rng=np.random.default_rng(7);y,x=np.mgrid[0:N,0:N].astype('f4')/N
def noise(lo,hi,n,stretch=1.0):
    o=np.zeros((N,N),'f4')
    for _ in range(n):
        a=rng.uniform(0,2*np.pi);f=rng.uniform(lo,hi);kx=round(f*np.cos(a)/stretch);ky=round(f*np.sin(a))
        if kx==ky==0:continue
        o+=np.cos(2*np.pi*(kx*x+ky*y)+rng.uniform(0,6.3)).astype('f4')/max(1,np.hypot(kx,ky))**.5
    return o/o.std()
wx,wy=noise(1,4,14)*.018,noise(1,4,14)*.018
def warp(im):
    yi=((y+wy)*N).astype(int)%N;xi=((x+wx)*N).astype(int)%N;return im[yi,xi]
def ridge(lo,hi,n,p):return np.exp(-np.abs(warp(noise(lo,hi,n,1.7)))*p)
c=ridge(5,9,22,5.5)*.75+ridge(10,17,30,6)*.4
big=noise(1,3,10)*.5
v=np.clip(.5+big*.13,0,1)[...,None]
deep=np.array([10,70,104],'f4');mid=np.array([26,122,163],'f4');light=np.array([168,226,236],'f4')
im=deep*(1-v)+mid*v;k=np.clip(c*.36,0,.62)[...,None];im=im*(1-k)+light*k
Image.fromarray(im.clip(0,255).astype('uint8')).save('sea.jpg',quality=72)
