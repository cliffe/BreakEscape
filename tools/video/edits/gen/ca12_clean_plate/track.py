import numpy as np,subprocess,sys
T='/home/cliffe/video-takes-local/ca12/takes/t23_tailgate.trimmed.mkv'
t0=26.2; n=int((29.2-t0)*30)
p=subprocess.run(['ffmpeg','-v','error','-ss',str(t0),'-i',T,'-frames:v',str(n),'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True)
a=np.frombuffer(p.stdout,np.uint8).reshape(-1,1080,1920,3)
print(a.shape)
np.save(sys.argv[1]+'/frames.npy',a)
g=a[:,420:780,:,:].astype(np.float32).mean(3)  # n,360,1920
plate=g[0]
res=[]
for i in range(len(g)):
    best=None
    for s in range(-500,501):
        if s>=0: d=np.abs(g[i][:,:1920-s][:,100:1500]-plate[:,s:][:,100:1500]) if 1500<=1920-s else None
        else: d=np.abs(g[i][:,-s:][:,100:1500]-plate[:,:1920+s][:,100:1500]) if True else None
        if d is None: continue
        m=d.mean()
        if best is None or m<best[0]: best=(m,s)
    res.append(best)
    if i%6==0: print(i,round(t0+i/30,2),best)
np.save(sys.argv[1]+'/shift.npy',np.array([b[1] for b in res]))
