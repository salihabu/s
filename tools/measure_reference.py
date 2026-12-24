"""Measure bead pitch, silhouette and butterfly track of the reference clip (frames read as raw RGB from ffmpeg)."""
import subprocess, sys, json
import numpy as np
SRC = sys.argv[1]; W, H, FPS = 512, 910, 8
raw = subprocess.run(["ffmpeg","-v","error","-i",SRC,"-an","-vf",f"fps={FPS}","-f","rawvideo","-pix_fmt","rgb24","-"],capture_output=True).stdout
f = np.frombuffer(raw,np.uint8).reshape(-1,H,W,3).astype(np.float32)
def pitch(sig):
    sig = sig - sig.mean(-1,keepdims=True)
    P = (np.abs(np.fft.rfft(sig*np.hanning(sig.shape[-1]),axis=-1))**2).mean(0)
    fr = np.fft.rfftfreq(sig.shape[-1]); m = (fr>1/8)
    k = np.argsort(P*m)[::-1][:3]; return [(round(1/fr[i],2)) for i in k]
print("frames",len(f))
for t in (6,9.2,14.5):
    im = f[int(t*FPS)][:540].mean(-1); c = im[200:400,150:406] if t!=9.2 else im[100:500,100:356]
    print("t",t,"pitch_x",pitch(c),"pitch_y",pitch(c.T))
print("t  | bbox x0 y0 x1 y1 | butterfly cx cy n | mean rgb")
for i in range(0,len(f),4):
    im=f[i][:548]; r,g,b=im[...,0],im[...,1],im[...,2]
    lit=im.max(-1)>45; blue=(b>110)&(b>r*1.7)&(b-r>60)
    ys,xs=np.nonzero(lit&~blue)
    bb=[int(v) for v in (np.percentile(xs,.5),np.percentile(ys,.5),np.percentile(xs,99.5),np.percentile(ys,99.5))] if len(xs)>200 else None
    by,bx=np.nonzero(blue); bf=(int(np.median(bx)),int(np.median(by)),len(bx)) if len(bx)>25 else None
    m=im[lit].mean(0).astype(int).tolist() if lit.any() else None
    print(f"{i/FPS:5.2f}",bb,bf,m)
