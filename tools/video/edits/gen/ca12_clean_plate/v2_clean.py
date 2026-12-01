"""ca12 clean plate for t23_tailgate_v2: paints the game's two dialogue boxes (rows 780-1080) out with real lobby floor.
The v2 camera pans horizontally (309 px, 21.7-22.6 s) while the boxes slide in, so the plate is a box-free frame at PLATE_T and each frame gets
the plate shifted by the camera scroll, found by phase correlation on the wall strip above the boxes (rows 150-760). The leftmost
|shift| columns have no plate (new world scrolls in) and keep the box; they lie outside the 9:16 and 1:1 crops.
Usage: python3 -I v2_clean.py [IN.mkv] [OUT.mkv]. Prints per-frame shifts for the patched window to stderr."""
import numpy as np, subprocess, sys
T = sys.argv[1] if len(sys.argv) > 1 else '/home/cliffe/video-takes-local/ca12/takes/t23_tailgate_v2.trimmed.mkv'
O = sys.argv[2] if len(sys.argv) > 2 else '/home/cliffe/video-takes-local/ca12/takes/t23_tailgate_v2_clean.trimmed.mkv'
PLATE_T, START_T, END_T = 21.73, 21.75, 99.0
W, H = 1920, 1080
p = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(PLATE_T), '-i', T, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True)
plate = np.frombuffer(p.stdout, np.uint8).reshape(H, W, 3)
win = np.hanning(610)[:, None] * np.hanning(W)[None]
def prep(fr): return fr[150:760].astype(np.float32).mean(2) * win
PX = np.fft.fft2(prep(plate))
def shift_of(fr):
    R = np.fft.fft2(prep(fr)) * np.conj(PX); R /= np.abs(R) + 1e-9
    r = np.fft.ifft2(R).real; i = np.unravel_index(r.argmax(), r.shape)
    dy = i[0] if i[0] < 305 else i[0] - 610; dx = i[1] if i[1] < W // 2 else i[1] - W
    return dx, dy
def patch(fr, t, log=False):
    if t < START_T or t > END_T: return fr
    dx, dy = shift_of(fr)
    assert dy == 0, (t, dx, dy)
    s = -dx; x0 = max(-s, 0); x1 = min(W, W - s)
    out = fr.copy(); out[780:1080, x0:x1] = plate[780:1080, x0 + s:x1 + s]
    if log: print(round(t, 3), s, file=sys.stderr)
    return out
if __name__ == '__main__':
    dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', T, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1920x1080', '-r', '30', '-i', '-', '-i', T, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-crf', '8', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-shortest', O], stdin=subprocess.PIPE)
    n = 0
    while True:
        b = dec.stdout.read(W * H * 3)
        if len(b) < W * H * 3: break
        fr = np.frombuffer(b, np.uint8).reshape(H, W, 3)
        enc.stdin.write(patch(fr, n / 30, log=(n % 6 == 0)).tobytes()); n += 1
    enc.stdin.close(); enc.wait(); print(n)
