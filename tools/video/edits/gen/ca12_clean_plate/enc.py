import numpy as np,subprocess,sys
sys.path.insert(0,'.')
import patch
T='/home/cliffe/video-takes-local/ca12/takes/t23_tailgate.trimmed.mkv'
O='/home/cliffe/video-takes-local/ca12/takes/t23_tailgate_clean.trimmed.mkv'
dec=subprocess.Popen(['ffmpeg','-v','error','-i',T,'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
enc=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1920x1080','-r','30','-i','-','-i',T,'-map','0:v','-map','1:a','-c:v','libx264','-crf','8','-preset','medium','-pix_fmt','yuv420p','-c:a','copy','-shortest',O],stdin=subprocess.PIPE)
n=0
while True:
    b=dec.stdout.read(1920*1080*3)
    if len(b)<1920*1080*3: break
    fr=np.frombuffer(b,np.uint8).reshape(1080,1920,3)
    enc.stdin.write(patch.patch(fr,n/30).tobytes()); n+=1
enc.stdin.close(); enc.wait(); print(n)
