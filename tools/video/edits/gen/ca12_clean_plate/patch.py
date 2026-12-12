import numpy as np,subprocess,sys,os
S=sys.argv[1] if len(sys.argv)>1 else "/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/clean"
a=np.load(S+'/frames.npy',mmap_mode='r'); sh=np.load(S+'/shift.npy')
t0=26.2; plate=np.array(a[0])
def patch(fr,t):
    i=int(round((t-t0)*30))
    if t<26.36 or i>=len(sh): return fr
    s=int(sh[i]); x0=max(-s,0); x1=min(1920,1920-s)
    out=fr.copy(); out[780:1080,x0:x1]=plate[780:1080,x0+s:x1+s]; return out
if __name__=='__main__':
    from PIL import Image
    for t in (26.4,26.7,27.0,27.5,28.5,29.0):
        i=int(round((t-t0)*30)); fr=patch(np.array(a[i]),t)
        Image.fromarray(fr[400:1040,780:1140]).resize((720,1280),Image.NEAREST).save(f'{S}/pp_{t}.png')
        Image.fromarray(fr[::2,::2]).save(f'{S}/full_{t}.png')
    ims=[Image.open(f'{S}/pp_{t}.png') for t in (26.7,27.0,28.5)]
    W=Image.new('RGB',(2160,1280)); [W.paste(im,(720*k,0)) for k,im in enumerate(ims)]; W.save(S+'/ppsheet.png')
