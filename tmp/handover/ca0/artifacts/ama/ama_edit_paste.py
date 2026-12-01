import numpy as np, sys
from PIL import Image, ImageDraw
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/'
S='/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ama_edit/'
init=Image.open(R+'tmp/pixellab/ama_owusu/bust/b00.png').convert('RGBA')
wide=Image.open(R+'tmp/pixellab/ama_owusu/visemes/talk_frames/teeth_t03_f1.png').convert('RGBA')
BOX=(57,22,78,33)
shapes=['teeth','round','small_open','medium_open']
_ia=np.asarray(init).astype(int)
_w=np.asarray(wide).astype(int)
_pal=np.unique(np.concatenate([_ia[20:34,56:80,:3].reshape(-1,3),_w[22:30,60:76,:3].reshape(-1,3)]),axis=0)
def snap(px):
    d=((px[:,None,:]-_pal[None])**2).sum(2); return _pal[d.argmin(1)]
CX,CY,RX,RY=67.0,25.0,7.5,4.6
def lum(a): return a[...,0]*0.3+a[...,1]*0.59+a[...,2]*0.11
def paste(raw, thr=20):
    o=np.array(init)
    r=np.asarray(raw).astype(int)
    yy,xx=np.mgrid[0:128,0:128]
    ell=(((xx+0.5-CX)/RX)**2+((yy+0.5-CY)/RY)**2<=1)&(_ia[...,3]>0)
    d=np.abs(lum(r[...,:3])-lum(_ia[...,:3]))>thr
    d&=ell
    # dilate by 1 inside ellipse
    k=d.copy()
    for dy in (-1,0,1):
        for dx in (-1,0,1):
            k|=np.roll(np.roll(d,dy,0),dx,1)
    m=k&ell
    px=r[m][:,:3]; sn=snap(px)
    bright=lum(px)>150
    sn[bright]=px[bright]
    o[m,:3]=sn.astype(np.uint8)
    return Image.fromarray(o,'RGBA')
def _old(raw):
    o=init.copy(); o.paste(raw.crop(BOX),BOX[:2])
    a=np.asarray(o).copy(); a[np.asarray(init)[...,3]==0]=0
    return Image.fromarray(a,'RGBA')
def outside_diff(raw):
    d=np.any(np.asarray(raw)!=np.asarray(init),axis=2); n=d.sum(); d[BOX[1]:BOX[3],BOX[0]:BOX[2]]=False
    return int(n), int(d.sum())
if __name__=='__main__':
    for s in shapes:
        for i in (1,2,3):
            try: raw=Image.open(S+f'raw/{s}_{i}.png').convert('RGBA')
            except: continue
            p=paste(raw); p.save(S+f'{s}_c{i}.png')
            print(s,i,'changed total/outside box',outside_diff(raw), 'pasted changed',int(np.any(np.asarray(p)!=np.asarray(init),axis=2).sum()))
    # sheet
    box=(40,0,96,48);Z=4;W=box[2]-box[0];H=box[3]-box[1]
    def tile(im,lab):
        bg=Image.new('RGBA',im.size,(40,40,50,255));bg.alpha_composite(im)
        t=bg.crop(box).resize((W*Z,H*Z),Image.NEAREST);ImageDraw.Draw(t).text((2,2),lab,fill=(255,255,0,255));return t
    sh=Image.new('RGBA',(W*Z*5,H*Z*len(shapes)),(0,0,0,255))
    for r,s in enumerate(shapes):
        row=[tile(init,'init')]
        for i in (1,2,3):
            try: row.append(tile(Image.open(S+f'{s}_c{i}.png').convert('RGBA'),f'{s} c{i}'))
            except: row.append(tile(init,'-'))
        row.append(tile(wide,'wide_open'))
        for c,t in enumerate(row): sh.paste(t,(c*W*Z,r*H*Z))
    sh.save(S+'sheet.png')
    # raw sheet
    sh=Image.new('RGBA',(W*Z*4,H*Z*len(shapes)),(0,0,0,255))
    for r,s in enumerate(shapes):
        for i in (1,2,3):
            try: sh.paste(tile(Image.open(S+f'raw/{s}_{i}.png').convert('RGBA'),f'raw {s} {i}'),((i-1)*W*Z,r*H*Z))
            except: pass
        sh.paste(tile(init,'init'),(3*W*Z,r*H*Z))
    sh.save(S+'rawsheet.png')
