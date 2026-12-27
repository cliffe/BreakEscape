#!/usr/bin/env python3
"""Builds the Eldritch Hacker finale one-shots (eh04, the ship's run at Cthulhu).

Every sound is synthesised here from seeded noise, oscillators and resonators (original work, no
third-party source, no AI service). The same seed gives the same file. Output is 44.1 kHz mono.

The sounds are for a phone: what lies under about 200 Hz is lost on a small speaker, so each one
carries its weight in harmonics and noise between 200 Hz and 2 kHz as well as its low end.

Levels: one fixed gain to the target loudness, then a soft peak limiter only if the true peak
would pass PEAK_DB (the house one-shots, body_fall, hit_impact, revolver_shot and klaxon, peak
between -3.3 and -0.3 dBTP). Every file gets a short fade in and out so nothing clicks.

Usage: python3 tools/finale_sounds.py --out DIR [--encode ASSET_DIR] [--only KEY,KEY] [--list FILE]
  --out     every version of every sound as WAV, OGG and MP3, plus spectrogram PNGs
  --encode  the shipped version of each sound as eh_finale_<key>.ogg (Vorbis, mono)
  --list    JSON list of every version with its measured levels
"""
import argparse
import json
import os
import subprocess
import wave

import numpy as np

SR = 44100
PEAK_DB = -3.5  # true-peak ceiling, under all four house one-shots


# ---------------------------------------------------------------- building blocks

def band(x, lo=None, hi=None, order=2):
    """FFT band filter with Butterworth-like soft edges."""
    n = x.shape[-1]
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.ones_like(f)
    if hi:
        g /= np.sqrt(1 + (f / hi) ** (2 * order))
    if lo:
        g /= np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * order))
    return np.fft.irfft(np.fft.rfft(x) * g, n=n)


def curve(n, pts):
    """Piecewise-linear curve through (seconds, value) points, n samples long."""
    ts, vs = zip(*pts)
    return np.interp(np.arange(n) / SR, ts, vs)


def wobble(rng, n, rate_hz, depth):
    """A slow random wobble around 1 (rate_hz points a second, +- depth)."""
    k = max(4, int(n / SR * rate_hz) + 4)
    return 1 + np.interp(np.arange(n), np.linspace(0, n, k), rng.uniform(-depth, depth, k))


def reson(x, f, bw):
    """Two-pole band-pass with a moving centre (f, bw in Hz, scalars or arrays), about unity gain."""
    n = len(x)
    f = np.broadcast_to(np.asarray(f, float), (n,))
    bw = np.broadcast_to(np.asarray(bw, float), (n,))
    r = np.exp(-np.pi * bw / SR)
    c = (2 * r * np.cos(2 * np.pi * np.clip(f, 10, SR / 2.2) / SR)).tolist()
    r2 = (r * r).tolist()
    g = ((1 - r * r) / 2).tolist()
    xs = x.tolist()
    y = [0.0] * n
    y1 = y2 = x1 = x2 = 0.0
    for i in range(n):
        v = g[i] * (xs[i] - x2) + c[i] * y1 - r2[i] * y2
        x2, x1 = x1, xs[i]
        y2, y1 = y1, v
        y[i] = v
    return np.array(y)


def reverb(x, rng, seconds=1.6, mix=0.4, lo=150, hi=4000, predelay=0.0):
    """FFT convolution with a decaying-noise impulse."""
    m = int(seconds * SR)
    t = np.arange(m) / SR
    ir = band(rng.standard_normal(m) * np.exp(-6.9 * t / seconds), lo, hi)
    ir /= np.sqrt((ir ** 2).sum())
    pd = int(predelay * SR)
    ir = np.concatenate([np.zeros(pd), ir])
    n = len(x) + len(ir)
    wet = np.fft.irfft(np.fft.rfft(x, n=n) * np.fft.rfft(ir, n=n), n=n)[:len(x)]
    return (1 - mix) * x / rms(x) + mix * wet / rms(wet)


def rms(x):
    return np.sqrt((x ** 2).mean()) + 1e-12


def norm(x):
    return x / rms(x)


def glottal(rng, f0, oq=0.55, jitter=0.015, shimmer=0.15, sub=0.0):
    """A throat: the derivative of a pulsed flow at f0 (array, Hz), with cycle-to-cycle jitter,
    shimmer and an optional period-doubling rattle (sub 0..1 drops every other cycle)."""
    n = len(f0)
    f = f0 * wobble(rng, n, 40, jitter)
    ph = np.cumsum(f) / SR
    cyc = np.floor(ph).astype(int)
    frac = ph - cyc
    flow = np.where(frac < oq, np.sin(np.pi * frac / oq) ** 2, 0.0)
    amp = 1 + shimmer * rng.standard_normal(cyc.max() + 2)
    amp[1::2] *= 1 - sub
    flow *= amp[cyc]
    return np.diff(flow, prepend=0.0) * SR / 200


def formants(src, fs, bws, gains):
    out = np.zeros_like(src)
    for f, b, g in zip(fs, bws, gains):
        out += g * reson(src, f, b)
    return out


def bubble(f0, dur, decay, rise=0.6):
    """One bubble: a sine that rises as it closes (Minnaert)."""
    m = int(dur * SR)
    t = np.arange(m) / SR
    f = f0 * (1 + rise * t / dur)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / decay) * np.clip(t / 0.003, 0, 1)


def bubbles(rng, n, rate, flo, fhi, env=None, decay=(0.02, 0.06)):
    """A stream of bubbles, rate a second, between flo and fhi Hz, scaled by env."""
    out = np.zeros(n + SR)
    k = rng.poisson(rate * n / SR)
    for at in np.sort(rng.integers(0, n, k)):
        b = bubble(rng.uniform(flo, fhi), 0.12, rng.uniform(*decay)) * rng.lognormal(0, 0.5)
        out[at:at + len(b)] += b
    out = out[:n]
    return out * env if env is not None else out


def env_adsr(n, a, d_at, r):
    """Rise over a seconds, hold, fall from d_at seconds over r seconds."""
    t = np.arange(n) / SR
    return np.clip(t / a, 0, 1) * np.clip(1 - (t - d_at) / r, 0, 1)


def place(dst, src, at_s, gain=1.0):
    i = int(at_s * SR)
    m = min(len(src), len(dst) - i)
    if m > 0:
        dst[i:i + m] += gain * src[:m]


def fade(x, fin=0.006, fout=0.02):
    x = x.copy()
    a, b = int(fin * SR), int(fout * SR)
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.linspace(1, 0, b) ** 2
    return x


# ---------------------------------------------------------------- the creature voice

def voice(rng, secs, f0_pts, f1_pts, f2_pts, f3=2300, sub=0.0, growl_hz=0.0, growl=0.0,
          breath=0.25, wet=0.5, wet_lo=180, wet_hi=700, amp_pts=None, drive=3.0, under=None):
    """Cthulhu's throat. f0/f1/f2 are (seconds, Hz) points; wet sets the gurgle and bubbles; under
    (seconds, Hz) points close a low-pass over him as he goes under water."""
    n = int(secs * SR)
    f0 = curve(n, f0_pts)
    src = glottal(rng, f0, sub=sub)
    src = norm(src) + breath * norm(band(rng.standard_normal(n), 100, 3000))
    t = np.arange(n) / SR
    if growl:
        rough = band(rng.standard_normal(n), 8, 40)
        src *= 1 + growl * np.sin(2 * np.pi * growl_hz * t + 3 * norm(rough) * 0.3)
    f1, f2 = curve(n, f1_pts), curve(n, f2_pts)
    y = formants(src, [f1, f2, f3 * wobble(rng, n, 3, 0.05), 3400], [110, 140, 220, 300], [1.0, 0.7, 0.3, 0.12])
    y = norm(band(y, 150, None))  # the voice a phone can play; the weight comes back below
    y = np.tanh(drive * y / 3) * 3 / drive  # a little throat grit
    body = norm(band(src, 25, 140)) * 0.3      # weight under it for bigger speakers
    y = y + body
    if wet:
        # liquid in the throat: an irregular flutter on the voice and bubbles through it
        flutter = band(rng.standard_normal(n), 6, 30)
        y *= 1 - 0.35 * wet * np.clip(norm(flutter) * 0.5 + 0.5, 0, 1)
        b = bubbles(rng, n, 30 * wet, wet_lo, wet_hi)
        y += 0.3 * wet * norm(b) * rms(y)
    if amp_pts:
        y *= curve(n, amp_pts)
    if under:
        # a time-varying low-pass by blending a muffled copy in as the cut-off falls
        cut = curve(n, under)
        muffled = band(y, None, 220, order=3)
        mix = np.clip((2000 - cut) / 1800, 0, 1)
        y = (1 - mix) * y + mix * muffled * 1.6
    return y


# ---------------------------------------------------------------- the sounds

def hit(rng, v):
    # the bow into something huge and soft over something hard: a deep thud, a wet give,
    # a crack of stone beneath, then the hull steel groaning
    secs = 1.6
    n = int(secs * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    # thud: a falling sine, with harmonics so a phone hears its punch
    f = 70 * np.exp(-t / 0.15) + 38
    thud = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.28) * np.clip(t / 0.004, 0, 1)
    thud = np.tanh(3 * thud)
    out += 0.8 * thud
    punch = band(rng.standard_normal(n), 150, 900) * np.exp(-t / 0.07)
    out += 1.3 * norm(punch) * rms(thud)
    # the wet give: low squelch noise with a quick flutter
    squelch = band(rng.standard_normal(n), 250, 1400) * env_adsr(n, 0.02, 0.05, 0.4)
    squelch *= 1 - 0.6 * (0.5 + 0.5 * np.sin(2 * np.pi * 17 * t))
    out += 0.5 * norm(squelch) * rms(thud)
    # stone beneath: a short crack, a little after the first contact
    crack = np.zeros(n)
    place(crack, band(rng.standard_normal(int(0.08 * SR)), 600, 4500) * np.exp(-np.arange(int(0.08 * SR)) / (0.012 * SR)), 0.045)
    out += 0.35 * norm(crack) * rms(thud) * 2
    # the hull steel: noise-driven resonant modes that bend down as the plates take the load
    fric = band(rng.standard_normal(n), 80, 2500)
    stick = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * np.cumsum(curve(n, [(0, 34), (1.6, 22)]) * wobble(rng, n, 8, 0.2)) / SR))
    fric *= 0.4 + stick
    modes = [(173, 1.0), (241, 0.8), (388, 0.7), (562, 0.5), (811, 0.35), (1190, 0.2)]
    if v == 1:
        modes = [(146, 1.0), (229, 0.9), (331, 0.6), (497, 0.5), (733, 0.3), (1040, 0.2)]
    bend = curve(n, [(0, 1.04), (0.3, 1.0), (1.6, 0.93)]) * wobble(rng, n, 4, 0.01)
    steel = np.zeros(n)
    for fm, a in modes:
        steel += a * reson(fric, fm * bend, 6)
    steel = norm(steel) * env_adsr(n, 0.25, 0.9, 0.65) * curve(n, [(0, 0), (0.06, 0), (0.2, 1), (1.6, 1)])
    out += 1.1 * steel * rms(thud)
    return reverb(out, rng, 1.4, 0.25, 120, 3000)


def horn(rng, v):
    # the ship's own diaphone foghorn: a low reed note that steps up as it sounds and grunts down
    # at the end, carried over water with a late echo off the city
    secs = 2.6
    n = int(secs * SR)
    f0 = curve(n, [(0, 84), (0.12, 96), (1.9, 98), (2.15, 80), (2.6, 74)]) * wobble(rng, n, 6, 0.004)
    t = np.arange(n) / SR
    tone = np.zeros(n)
    for detune, amp in ((1.0, 1.0), (1.006, 0.45)):  # a second reed a shade sharp: a slow, shallow beat
        ph = np.cumsum(f0 * detune) / SR
        frac = ph % 1
        tone += amp * np.where(frac < 0.28, np.sin(np.pi * frac / 0.28), 0.0)  # a reed's short open pulse
    tone = band(tone - tone.mean(), 60, 3000)
    tone = norm(tone)
    honk = formants(tone, [380, 760, 1500], [120, 200, 300], [1.0, 0.8, 0.4])
    y = norm(tone) * 0.6 + norm(honk)
    y += 0.12 * norm(band(rng.standard_normal(n), 300, 2500))
    y *= env_adsr(n, 0.09, 2.15, 0.4) * curve(n, [(0, 0.8), (0.15, 1.0), (2.0, 1.0), (2.2, 0.85), (2.6, 0.7)])
    y = np.tanh(1.5 * norm(y) / 2)
    echo = np.zeros(n)
    place(echo, band(y, 200, 1800), 0.42, 0.22)
    return reverb(y + echo, rng, 2.2, 0.3, 150, 2500, 0.03)


ROARS = {
    # 0: a rising throat roar that opens up, then falls away, wet underneath
    0: dict(f0_pts=[(0, 34), (0.6, 46), (1.5, 52), (2.5, 38)], f1_pts=[(0, 330), (1.2, 560), (2.5, 420)],
            f2_pts=[(0, 700), (1.2, 980), (2.5, 760)], sub=0.25, growl_hz=24, growl=0.5, wet=0.6,
            amp_pts=[(0, 0), (0.35, 0.7), (1.3, 1), (2.1, 0.9), (2.5, 0)]),
    # 1: lower and wetter, a drowned bellow with heavy gurgle and a rattle on the way out
    1: dict(f0_pts=[(0, 30), (0.8, 40), (1.8, 42), (2.5, 31)], f1_pts=[(0, 300), (1.0, 460), (2.5, 330)],
            f2_pts=[(0, 620), (1.0, 820), (2.5, 640)], sub=0.45, growl_hz=19, growl=0.6, wet=1.0,
            wet_lo=150, wet_hi=520, amp_pts=[(0, 0), (0.5, 0.8), (1.6, 1), (2.2, 0.8), (2.5, 0)]),
    # 2: two breaths: a short swell, a catch, then a long roar that rises to the end
    2: dict(f0_pts=[(0, 40), (0.5, 50), (0.75, 36), (1.6, 54), (2.5, 46)], f1_pts=[(0, 420), (0.5, 600), (0.8, 360), (2.0, 620), (2.5, 500)],
            f2_pts=[(0, 800), (0.5, 1050), (0.8, 700), (2.0, 1100), (2.5, 900)], sub=0.2, growl_hz=28, growl=0.45,
            wet=0.5, amp_pts=[(0, 0), (0.2, 0.75), (0.6, 0.6), (0.78, 0.15), (1.0, 0.7), (2.0, 1), (2.42, 0.85), (2.5, 0)]),
}

SHRIEKS = {
    # 0: struck: a sudden bark that sags into a wet, falling moan
    0: dict(f0_pts=[(0, 72), (0.12, 84), (0.6, 52), (1.5, 33)], f1_pts=[(0, 600), (0.15, 680), (1.5, 340)],
            f2_pts=[(0, 1200), (0.15, 1300), (1.5, 700)], sub=0.3, growl_hz=30, growl=0.55, wet=0.8,
            amp_pts=[(0, 0), (0.03, 1), (0.3, 0.85), (1.2, 0.4), (1.5, 0)]),
    # 1: a choked bellow, lower, with a gargle under it
    1: dict(f0_pts=[(0, 58), (0.1, 66), (0.7, 44), (1.5, 30)], f1_pts=[(0, 520), (0.2, 560), (1.5, 300)],
            f2_pts=[(0, 1000), (0.2, 1100), (1.5, 620)], sub=0.5, growl_hz=22, growl=0.65, wet=1.1,
            wet_lo=160, wet_hi=600, amp_pts=[(0, 0), (0.04, 1), (0.4, 0.8), (1.1, 0.45), (1.5, 0)]),
    # 2: a gasp that rises a little before it breaks and drops
    2: dict(f0_pts=[(0, 60), (0.35, 80), (0.55, 50), (1.5, 34)], f1_pts=[(0, 480), (0.35, 700), (1.5, 360)],
            f2_pts=[(0, 950), (0.35, 1350), (1.5, 720)], sub=0.2, growl_hz=26, growl=0.5, wet=0.7,
            amp_pts=[(0, 0), (0.05, 0.8), (0.35, 1), (0.6, 0.7), (1.5, 0)]),
}


def roar(rng, v):
    y = voice(rng, 2.5, **ROARS[v])
    return reverb(y, rng, 2.4, 0.3, 120, 3000, 0.02)


def shriek(rng, v):
    y = voice(rng, 1.5, **SHRIEKS[v])
    return reverb(y, rng, 1.8, 0.3, 120, 3000, 0.02)


def groan(rng, v):
    # him sinking: a slow falling groan, the throat closing, the water closing over him
    y = voice(rng, 3.0, f0_pts=[(0, 40), (1.0, 44), (3.0, 27)], f1_pts=[(0, 460), (3.0, 280)],
              f2_pts=[(0, 820), (3.0, 560)], sub=0.4, growl_hz=16, growl=0.5, wet=1.0,
              wet_lo=140, wet_hi=480, amp_pts=[(0, 0), (0.4, 0.9), (1.2, 1), (2.6, 0.6), (3.0, 0)],
              under=[(0, 3000), (1.6, 2600), (2.8, 300)])
    n = len(y)
    # a last rush of big bubbles as he goes
    b = bubbles(rng, n, 22, 120, 380, curve(n, [(0, 0), (1.6, 0), (2.2, 1), (3.0, 0.3)]), (0.04, 0.09))
    y += 0.6 * norm(b) * rms(y)
    return reverb(y, rng, 2.4, 0.3, 120, 2500, 0.02)


def splash(rng, v):
    # the ship missing: the bow slamming flat into the sea, spray, then the water settling back
    secs = 1.1
    n = int(secs * SR)
    t = np.arange(n) / SR
    slap = band(rng.standard_normal(n), 250, 5000) * np.exp(-t / 0.05) * np.clip(t / 0.004, 0, 1)
    body = band(rng.standard_normal(n), 300, 2500) * curve(n, [(0, 0), (0.02, 1), (0.25, 0.6), (1.1, 0)]) ** 2
    thump = np.sin(2 * np.pi * np.cumsum(55 * np.exp(-t / 0.2) + 45) / SR) * np.exp(-t / 0.12)
    spray = np.zeros(n)
    k = 140
    for at in rng.integers(int(0.15 * SR), int(0.9 * SR), k):
        m = int(0.004 * SR)
        place(spray, rng.standard_normal(m) * np.exp(-np.arange(m) / (0.001 * SR)) * rng.lognormal(0, 0.6), at / SR)
    spray = band(spray, 1200, 7000)
    b = bubbles(rng, n, 40, 250, 900, curve(n, [(0, 0), (0.12, 1), (1.1, 0.2)]))
    y = 1.0 * norm(slap) * 0.8 + 0.9 * norm(body) * 0.5 + 0.6 * norm(thump) * 0.5
    y += 0.25 * norm(spray) * curve(n, [(0, 0), (0.15, 1), (1.1, 0.1)])
    y += 0.3 * norm(b)
    return reverb(y, rng, 1.2, 0.2, 200, 4000)


def drip(rng, v):
    # warning: three fat drops of slime, closer together and heavier each time, ringing off stone
    secs = 0.8
    n = int(secs * SR)
    y = np.zeros(n)
    for at, f0, a in ((0.0, 560, 0.55), (0.24, 500, 0.8), (0.42, 440, 1.0)):
        m = int(0.22 * SR)
        tt = np.arange(m) / SR
        f = f0 * (1 + 1.1 * (1 - np.exp(-tt / 0.018)))
        plip = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.045) * np.clip(tt / 0.0015, 0, 1)
        tick = band(rng.standard_normal(m), 900, 5000) * np.exp(-tt / 0.004)
        splat = band(rng.standard_normal(m), 200, 900) * np.exp(-tt / 0.03)
        place(y, a * (plip + 0.25 * norm(tick) * rms(plip) + 0.35 * norm(splat) * rms(plip)), at + 0.01)
    return reverb(y, rng, 1.0, 0.35, 300, 4500, 0.015)


def masonry(rng, v):
    # a colossal stone door grinding shut: stone dragging on stone in stick-slip judders, grit
    # breaking under it, slowing at the end, then the heavy close and the city ringing with it
    secs = 4.2
    close = 3.45
    n = int(secs * SR)
    t = np.arange(n) / SR
    rate = curve(n, [(0, 26), (1.5, 30), (2.8, 18), (close, 9)]) * wobble(rng, n, 5, 0.25)
    ph = np.cumsum(rate) / SR
    judder = np.abs(np.sin(np.pi * ph)) ** 6  # sharp grabs as the stone catches and slips
    # between grabs the stone hisses on; near the end the floor drops so the last grabs stand apart
    floor = curve(n, [(0, 0.35), (2.5, 0.35), (close - 0.1, 0.06)])
    grind = band(rng.standard_normal(n), 120, 2200) * (floor + judder)
    grind = formants(grind, [180 * wobble(rng, n, 2, 0.1), 420, 950], [60, 120, 300], [1.0, 0.6, 0.35])
    rumble = band(rng.standard_normal(n), 25, 140) * (0.6 + 0.4 * judder)
    grit = np.zeros(n)
    for at in np.sort(rng.uniform(0.1, close - 0.1, 70)):
        m = int(0.03 * SR)
        place(grit, rng.standard_normal(m) * np.exp(-np.arange(m) / (0.004 * SR)) * rng.lognormal(0, 0.7), at)
    grit = band(grit, 700, 5000)
    move = curve(n, [(0, 0), (0.35, 1), (2.9, 1), (close - 0.05, 0.6), (close, 0)])
    move *= wobble(rng, n, 1.3, 0.35)  # it moves in heaves, as if pushed
    y = (norm(grind) + 0.35 * norm(rumble) + 0.35 * norm(grit)) * move
    # the close: a deep boom, a crack, stone settling
    tc = np.clip(t - close, 0, None)
    on = (t >= close).astype(float)
    boom = np.tanh(2.5 * np.sin(2 * np.pi * np.cumsum((60 * np.exp(-tc / 0.1) + 34) * on) / SR)) * np.exp(-tc / 0.35) * on
    knock = band(rng.standard_normal(n), 120, 900) * np.exp(-tc / 0.06) * on
    crack = band(rng.standard_normal(n), 900, 5000) * np.exp(-tc / 0.015) * on
    ref = rms(y[:int(close * SR)])
    for part, g in ((boom, 3.2), (knock, 3.0), (crack, 1.4)):
        y += g * ref * part / (np.abs(part).max() + 1e-12)
    return reverb(y, rng, 2.2, 0.3, 100, 3000, 0.02)


# key: (maker, versions, shipped version, target LUFS, seed)
SOUNDS = {
    'hit': (hit, 2, 0, -20.0, 4101),
    'horn': (horn, 1, 0, -21.0, 4102),
    'roar': (roar, 3, 0, -21.0, 4103),
    'shriek': (shriek, 3, 0, -21.0, 4104),
    'groan': (groan, 1, 0, -22.0, 4105),
    'splash': (splash, 1, 0, -22.0, 4106),
    'drip': (drip, 1, 0, -21.0, 4107),
    'masonry': (masonry, 1, 0, -21.0, 4108),
}

HOW = {
    'hit': 'A falling-sine thud with a band-passed punch, a wet squelch and a stone crack, then noise-driven steel resonances bending down for the hull groan.',
    'horn': 'A reed-pulse tone at about 96 Hz, two slightly detuned, through three formants; steps up at the start and grunts down at the end, with an echo.',
    'roar': 'A pulsed throat at 30-55 Hz through moving vowel formants, with growl modulation, a period-doubling rattle, a wet flutter and bubbles.',
    'shriek': 'The same throat pitched a little higher with a sudden onset, falling and sagging into a wet moan.',
    'groan': 'The throat falling to 27 Hz with the vowel closing; a low-pass closes over it and big bubbles rise as he goes under.',
    'splash': 'A noise slap with a low thump, a water body that dies away, spray clicks and bubbles.',
    'drip': 'Three fat drops, each a rising sine with a tick and a splat, closer together and heavier, in a stone reverb.',
    'masonry': 'Band-passed noise in stick-slip judders through low resonances, rumble and grit; it slows, then a deep boom, knock and crack.',
}
VERSION_NOTES = {
    ('roar', 0): 'rises and opens up, then falls away',
    ('roar', 1): 'lower and wetter, a drowned bellow with a rattle',
    ('roar', 2): 'two breaths: a short swell, a catch, then a long rising roar',
    ('shriek', 0): 'a sudden bark sagging into a falling wet moan',
    ('shriek', 1): 'a choked lower bellow with a gargle under it',
    ('shriek', 2): 'a gasp that rises before it breaks and drops',
    ('hit', 0): 'higher hull modes',
    ('hit', 1): 'lower hull modes',
}


def write_wav(path, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm)


def measure(path):
    """(integrated LUFS, true peak dBTP) by ffmpeg's ebur128 filter."""
    err = subprocess.run(['ffmpeg', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    summ = err[err.rindex('Summary:'):]
    i = float([ln for ln in summ.splitlines() if ln.strip().startswith('I:')][0].split()[1])
    p = float([ln for ln in summ.splitlines() if ln.strip().startswith('Peak:')][0].split()[1])
    return i, p


def limit(x, ceiling):
    """Soft peak limiter: gain follows the peaks with a 2 ms attack and a 60 ms release."""
    a = np.abs(x)
    need = np.minimum(1.0, ceiling / np.maximum(a, 1e-9))
    k = int(0.002 * SR)
    # look ahead: take the minimum over the next k samples, then smooth the release
    pad = np.concatenate([need, np.ones(k)])
    ahead = np.min(np.lib.stride_tricks.sliding_window_view(pad, k + 1), axis=1)[:len(x)]
    rel = np.exp(-1 / (0.06 * SR))
    g = ahead.copy()
    for i in range(1, len(g)):  # release only (attack is the look-ahead)
        g[i] = min(ahead[i], rel * g[i - 1] + (1 - rel) * ahead[i]) if g[i - 1] < ahead[i] else ahead[i]
    return x * g


def level(x, target, tmp):
    """One fixed gain to target LUFS; limit only if the true peak would pass PEAK_DB."""
    x = fade(x / (np.abs(x).max() + 1e-12) * 0.5)
    write_wav(tmp, x)
    lufs, _ = measure(tmp)
    y = x * 10 ** ((target - lufs) / 20)
    for _ in range(4):
        write_wav(tmp, y)
        lufs, tp = measure(tmp)
        # 0.6 dB spare: Vorbis encoding can lift a true peak a little
        if tp <= PEAK_DB - 0.6 and abs(lufs - target) < 0.3:
            break
        if tp > PEAK_DB - 0.6:
            y = limit(y, 10 ** ((PEAK_DB - 1.2) / 20))
        write_wav(tmp, y)
        lufs, tp = measure(tmp)
        y = y * 10 ** ((target - lufs) / 20)
    return fade(y)


def pictures(wav, png):
    """Waveform over a spectrogram (log frequency up to 8 kHz), one PNG."""
    work = os.path.join(os.path.dirname(png), '_work')  # scratch images, overwritten each time
    os.makedirs(work, exist_ok=True)
    sw = os.path.join(work, 'spec.png')
    wv = os.path.join(work, 'wave.png')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-lavfi',
                    'aresample=16000,showspectrumpic=s=800x400:legend=1:fscale=log:color=intensity:scale=log', sw], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-lavfi',
                    'showwavespic=s=800x160:colors=white', wv], check=True)
    from PIL import Image  # only needed for the pictures
    s, w = Image.open(sw), Image.open(wv)
    sheet = Image.new('RGB', (s.width, s.height + w.height + 20))
    sheet.paste(w, ((s.width - w.width) // 2, 10))  # the spectrum plot is centred in its legend
    sheet.paste(s, (0, w.height + 20))
    sheet.save(png)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--encode', help='asset dir for the shipped eh_finale_<key>.ogg files')
    ap.add_argument('--only', help='comma-separated keys (default: all)')
    ap.add_argument('--list', help='write the JSON list of versions here')
    ap.add_argument('--no-pictures', action='store_true')
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    only = set(a.only.split(',')) if a.only else set(SOUNDS)
    if only - set(SOUNDS):
        raise SystemExit(f'unknown sound: {", ".join(sorted(only - set(SOUNDS)))}')
    rows = []
    os.makedirs(os.path.join(a.out, '_work'), exist_ok=True)
    tmp = os.path.join(a.out, '_work', 'level.wav')  # overwritten each time
    for key, (maker, versions, shipped, target, seed) in SOUNDS.items():
        if key not in only:
            continue
        for v in range(versions):
            rng = np.random.default_rng(seed + 100 * v)
            x = level(maker(rng, v), target, tmp)
            name = f'eh_finale_{key}_v{v + 1}'
            wav = os.path.join(a.out, name + '.wav')
            write_wav(wav, x)
            ogg = os.path.join(a.out, name + '.ogg')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'libvorbis', '-q:a', '3', ogg], check=True)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-q:a', '4', os.path.join(a.out, name + '.mp3')], check=True)
            lufs, tp = measure(ogg)
            if not a.no_pictures:
                pictures(wav, os.path.join(a.out, name + '.png'))
            # share of the energy a phone speaker can play (200 Hz to 2 kHz)
            spec = np.abs(np.fft.rfft(x)) ** 2
            fr = np.fft.rfftfreq(len(x), 1 / SR)
            phone = float(spec[(fr >= 200) & (fr <= 2000)].sum() / spec.sum())
            row = {'key': key, 'version': v + 1, 'shipped': v == shipped, 'file': name + '.ogg',
                   'seconds': round(len(x) / SR, 2), 'integrated_lufs': lufs, 'true_peak_dbtp': tp,
                   'phone_band_share': round(phone, 2),
                   'how': HOW[key] + (' This version: ' + VERSION_NOTES[(key, v)] + '.' if (key, v) in VERSION_NOTES else '')}
            rows.append(row)
            print(json.dumps(row))
            if a.encode and v == shipped:
                dst = os.path.join(a.encode, f'eh_finale_{key}.ogg')
                subprocess.run(['cp', ogg, dst], check=True)
    if a.list:
        with open(a.list, 'w') as f:
            json.dump(rows, f, indent=1)


if __name__ == '__main__':
    main()
