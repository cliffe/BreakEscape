#!/usr/bin/env python3
"""Builds the Eldritch Hacker lodge ambience loops (eh/lodge-sound, release review M4).

Sea, waves, drips, rain and the house tone are synthesised here from seeded noise (original work, no
third-party source). The bar murmur is a PixelLab create_sound_effect clip (pass its WAV with
--murmur-src), low-passed so no word survives, re-cut into a longer loop from shuffled grains,
with synthesised glass clinks on top. A room plays one loop, so rain comes as a mix: the *_rain
keys are the same sea loop with rain over it.

Every loop is made a little longer than its length, then the tail is crossfaded into the head
(equal power) so the loop point has no click. Output is 44.1 kHz stereo WAV in --out; ffmpeg then
sets loudness and encodes OGG Vorbis (see --encode).

Usage: python3 tools/lodge_ambience.py --out DIR [--murmur-src clip.wav] [--encode ASSET_DIR]
       [--only KEY,KEY]
"""
import argparse
import json
import os
import subprocess
import wave

import numpy as np

SR = 44100
XF = 2.0  # seconds of tail crossfaded into the head

# key: (seconds, target LUFS)
LOOPS = {
    'eh_sea_shore': (24.0, -27.0),
    'eh_sea_waves': (18.0, -27.0),
    'eh_drips': (20.0, -29.0),
    'eh_bar_murmur': (18.0, -29.0),
    'eh_house_tone': (20.0, -33.0),
    'eh_sea_shore_rain': (24.0, -26.0),
    'eh_sea_waves_rain': (18.0, -26.0),
}


def band(x, lo=None, hi=None, slope=0.15):
    """FFT band filter with soft edges (lo/hi in Hz, slope as a fraction of the edge)."""
    n = x.shape[-1]
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.ones_like(f)
    if hi:
        g *= 1 / (1 + (f / hi) ** (2 / slope * 0.25))
    if lo:
        g *= 1 / (1 + (lo / np.maximum(f, 1e-3)) ** (2 / slope * 0.25))
    return np.fft.irfft(np.fft.rfft(x, axis=-1) * g, n=n, axis=-1)


def noise(rng, n, ch=2, corr=0.6):
    """Stereo white noise, partly shared between channels."""
    common = rng.standard_normal(n)
    return np.stack([corr * common + (1 - corr) * rng.standard_normal(n) for _ in range(ch)])


def smooth_env(rng, n, rate_hz, lo, hi):
    """A slow random envelope between lo and hi."""
    k = max(4, int(n / SR * rate_hz) + 4)
    pts = rng.uniform(lo, hi, k)
    xs = np.linspace(0, n, k)
    return np.interp(np.arange(n), xs, pts)


def reverb(x, rng, seconds=1.6, mix=0.45):
    """FFT convolution with a decaying-noise impulse (a stone room)."""
    m = int(seconds * SR)
    t = np.arange(m) / SR
    ir = rng.standard_normal((x.shape[0], m)) * np.exp(-6.9 * t / seconds)
    ir = band(ir, 200, 5000)
    ir /= np.sqrt((ir ** 2).sum(axis=1, keepdims=True))
    n = x.shape[1] + m
    wet = np.fft.irfft(np.fft.rfft(x, n=n) * np.fft.rfft(ir, n=n), n=n)[:, :x.shape[1]]
    return (1 - mix) * x + mix * wet


def loopify(x, seconds):
    """x holds seconds + XF; crossfade its last XF into its first XF and return seconds long."""
    n = int(seconds * SR)
    k = int(XF * SR)
    t = np.linspace(0, np.pi / 2, k)
    out = x[:, :n].copy()
    out[:, :k] = x[:, :k] * np.sin(t) + x[:, n:n + k] * np.cos(t)
    return out


def wave_env(rng, n, period, jitter, attack, decay):
    """Swell-and-wash envelope: a wave every period +- jitter seconds."""
    env = np.zeros(n)
    hits = []
    t = rng.uniform(0, period)
    while t * SR < n:
        hits.append(t)
        t += period + rng.uniform(-jitter, jitter)
    ts = np.arange(n) / SR
    for h in hits:
        a = rng.uniform(0.6, 1.0)
        rise = np.clip((ts - (h - attack)) / attack, 0, 1) ** 2
        fall = np.exp(-np.clip(ts - h, 0, None) / decay)
        env += a * np.where(ts < h, rise, fall) * (ts > h - attack)
    return env, hits


def sea_shore(rng, n):
    # distant surf: a low roar under long washes, plus a thin wind
    roar = band(noise(rng, n, corr=0.7), 40, 500) * smooth_env(rng, n, 0.2, 0.5, 0.8)
    env, _ = wave_env(rng, n, 7.5, 1.8, 1.6, 2.4)
    wash = band(noise(rng, n, corr=0.3), 300, 3500) * env
    wind = band(noise(rng, n, corr=0.2), 400, 1100) * smooth_env(rng, n, 0.15, 0.05, 0.3)
    return 1.0 * roar + 0.55 * wash + 0.3 * wind


def sea_waves(rng, n):
    # close lapping on stone steps: short slaps, gurgle, the draw back
    base = band(noise(rng, n, corr=0.6), 50, 400) * 0.5
    env, hits = wave_env(rng, n, 3.2, 0.9, 0.5, 0.9)
    lap = band(noise(rng, n, corr=0.4), 250, 2500) * env
    gurgle_mod = 0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(smooth_env(rng, n, 2, 7, 14)) / SR)
    gurgle = band(noise(rng, n, corr=0.5), 300, 900) * env * gurgle_mod
    slap = np.zeros((2, n))
    for h in hits:
        i = int(h * SR)
        m = min(int(0.25 * SR), n - i)
        if m <= 0:
            continue
        s = rng.standard_normal((2, m)) * np.exp(-np.arange(m) / (0.04 * SR))
        slap[:, i:i + m] += s * rng.uniform(0.5, 1.0)
    slap = band(slap, 150, 1800)
    return base + 0.7 * lap + 0.5 * gurgle + 0.6 * slap


def rms(x):
    return np.sqrt((x ** 2).mean()) + 1e-12


def rain(rng, n):
    # steady rain on stone: a soft hiss, a dense patter of small drops and a few fat ones in puddles
    hiss = band(noise(rng, n, corr=0.2), 700, 6000) * smooth_env(rng, n, 0.3, 0.8, 1.1)

    def patter(per_s, decay_s, lo, hi, spread):
        hits = np.zeros((2, n))
        k = rng.poisson(per_s * n / SR)
        at = rng.integers(0, n, k)
        amp = rng.lognormal(0, spread, k) * rng.choice([-1, 1], k)
        pan = rng.uniform(0.1, 0.9, k)
        np.add.at(hits[0], at, amp * np.sqrt(1 - pan))
        np.add.at(hits[1], at, amp * np.sqrt(pan))
        m = int(decay_s * 8 * SR)
        tap = rng.standard_normal(m) * np.exp(-np.arange(m) / (decay_s * SR))
        size = n + m
        y = np.fft.irfft(np.fft.rfft(hits, n=size) * np.fft.rfft(tap, n=size), n=size)[:, :n]
        return band(y, lo, hi)

    small = patter(220, 0.0025, 1200, 6500, 0.6)
    fat = patter(14, 0.008, 350, 2200, 0.5)
    return hiss / rms(hiss) + 0.9 * small / rms(small) + 0.45 * fat / rms(fat)


def with_rain(sea, sea_rng, rng, n):
    """The sea loop as it is, with rain at a little under its level."""
    s, r = sea(sea_rng, n), rain(rng, n)
    return s / rms(s) + 0.6 * r / rms(r)


def drip(rng, f0):
    m = int(0.18 * SR)
    t = np.arange(m) / SR
    f = f0 * (1 + 0.9 * (1 - np.exp(-t / 0.012)))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t / rng.uniform(0.025, 0.05)) * np.clip(t / 0.002, 0, 1)


def drips(rng, n):
    # low room rumble and water drops in a stone space, sparse
    room = band(noise(rng, n, corr=0.8), 30, 180) * 0.6
    room += band(noise(rng, n, corr=0.3), 200, 900) * 0.04
    d = np.zeros((2, n))
    t = rng.uniform(0.2, 1.0)
    while t * SR < n - SR:
        x = drip(rng, rng.uniform(700, 1500)) * rng.uniform(0.25, 1.0)
        pan = rng.uniform(0.25, 0.75)
        i = int(t * SR)
        d[0, i:i + x.size] += x * np.sqrt(1 - pan)
        d[1, i:i + x.size] += x * np.sqrt(pan)
        t += rng.choice([rng.uniform(0.7, 1.6), rng.uniform(1.6, 3.2)])
    return room + 0.9 * reverb(d, rng, 1.8, 0.55)


def house_tone(rng, n):
    # an old house at night: a low draught and the sea far off through the walls
    draught = band(noise(rng, n, corr=0.5), 90, 450) * smooth_env(rng, n, 0.12, 0.3, 1.0)
    far, _ = wave_env(rng, n, 8.0, 2.0, 2.0, 3.0)
    sea = band(noise(rng, n, corr=0.8), 30, 220) * (0.6 + 0.4 * far)
    return 0.6 * draught + 1.0 * sea


def clink(rng):
    m = int(0.7 * SR)
    t = np.arange(m) / SR
    base = rng.uniform(1900, 2600)
    y = np.zeros(m)
    for r, a, dcy in ((1.0, 1.0, 0.35), (2.32, 0.5, 0.2), (3.9, 0.3, 0.12), (5.4, 0.15, 0.08)):
        y += a * np.sin(2 * np.pi * base * r * t + rng.uniform(0, 6.28)) * np.exp(-t / dcy)
    return y * np.clip(t / 0.001, 0, 1)


def bar_murmur(rng, n, src):
    # the PixelLab murmur: low-passed (no word survives under 900 Hz twice), shuffled grains
    src = band(band(src, 80, 900), None, 900)
    g = int(1.5 * SR)
    hop = g // 2  # sin^2 windows at half overlap sum to a flat level
    w = np.sin(np.linspace(0, np.pi, g)) ** 2
    out = np.zeros((2, n + g))
    i = 0
    while i < n:
        s = rng.integers(0, max(1, src.shape[1] - g))
        seg = src[:, s:s + g]
        if seg.shape[1] < g:
            seg = np.pad(seg, ((0, 0), (0, g - seg.shape[1])))
        if rng.random() < 0.5:
            seg = seg[::-1]  # swap channels
        out[:, i:i + g] += seg * w
        i += hop
    out = out[:, :n]
    out /= np.sqrt((out ** 2).mean()) + 1e-12
    c = np.zeros((2, n))
    t = rng.uniform(1.5, 4.0)
    while t * SR < n - SR:
        x = clink(rng) * rng.uniform(1.2, 2.4)  # the murmur is at RMS 1: a clink stands a little above it
        pan = rng.uniform(0.2, 0.8)
        i = int(t * SR)
        c[0, i:i + x.size] += x * np.sqrt(1 - pan)
        c[1, i:i + x.size] += x * np.sqrt(pan)
        t += rng.uniform(3.5, 7.0)
    return out + reverb(c, rng, 0.9, 0.5)


def read_wav(path):
    with wave.open(path) as w:
        ch, sw, fr = w.getnchannels(), w.getsampwidth(), w.getframerate()
        raw = w.readframes(w.getnframes())
    if sw != 2 or fr != SR:
        raise SystemExit(f'{path}: expected 16-bit {SR} Hz, got {sw * 8}-bit {fr} Hz')
    x = np.frombuffer(raw, dtype='<i2').reshape(-1, ch).T / 32768.0
    return np.vstack([x, x]) if ch == 1 else x[:2]


def write_wav(path, x):
    x = x / (np.abs(x).max() + 1e-12) * 0.5
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').T.tobytes()
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm)


def measure_lufs(path):
    """EBU R128 integrated loudness of a file, by ffmpeg's ebur128 filter."""
    err = subprocess.run(['ffmpeg', '-nostats', '-i', path, '-af', 'ebur128', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    line = [ln for ln in err.splitlines() if ln.strip().startswith('I:')][-1]
    return float(line.split()[1])


def seam_ratio(x):
    """Sample step across the loop point over the 99.9th percentile step inside the file."""
    steps = np.abs(np.diff(x, axis=1)).max(axis=0)
    seam = np.abs(x[:, 0] - x[:, -1]).max()
    return float(seam / (np.percentile(steps, 99.9) + 1e-12))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--murmur-src')
    ap.add_argument('--encode', help='asset dir to write the levelled .ogg files into')
    ap.add_argument('--only', help='comma-separated keys to build (default: all)')
    ap.add_argument('--seed', type=int, default=2212)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    makers = {'eh_sea_shore': sea_shore, 'eh_sea_waves': sea_waves, 'eh_drips': drips, 'eh_house_tone': house_tone}
    wet = {'eh_sea_shore_rain': 'eh_sea_shore', 'eh_sea_waves_rain': 'eh_sea_waves'}
    only = set(a.only.split(',')) if a.only else set(LOOPS)
    if only - set(LOOPS):
        raise SystemExit(f'unknown loop: {", ".join(sorted(only - set(LOOPS)))}')
    keys = list(LOOPS)
    report = {}
    for i, (key, (secs, lufs)) in enumerate(LOOPS.items()):
        if key not in only:
            continue
        rng = np.random.default_rng(a.seed + i)
        n = int((secs + XF) * SR)
        if key == 'eh_bar_murmur':
            if not a.murmur_src:
                continue
            x = bar_murmur(rng, n, read_wav(a.murmur_src))
        elif key in wet:
            base = wet[key]
            x = with_rain(makers[base], np.random.default_rng(a.seed + keys.index(base)), rng, n)
        else:
            x = makers[key](rng, n)
        x = loopify(x, secs)
        wav = os.path.join(a.out, key + '.wav')
        write_wav(wav, x)
        report[key] = {'seconds': secs, 'seam_ratio': round(seam_ratio(x), 3)}
        if a.encode:
            ogg = os.path.join(a.encode, key + '.ogg')
            # one fixed gain to the target loudness (no compression), then Vorbis at about 112 kbps
            gain = lufs - measure_lufs(wav)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', f'volume={gain:.2f}dB',
                            '-ar', str(SR), '-c:a', 'libvorbis', '-q:a', '3', ogg], check=True)
            report[key]['gain_db'] = round(gain, 2)
    print(json.dumps(report, indent=1))


if __name__ == '__main__':
    main()
