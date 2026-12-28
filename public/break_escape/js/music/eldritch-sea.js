/**
 * eldritch-sea.js — the Eldritch Hacker credits scene (creditsTheme "eldritch"): a night sea seen from the shore,
 * ebbing with the music's bass, rain that thickens with its loudness, foam glints on the highs, rare far lightning,
 * and now and then a Deep One's head breaking the surface far out to watch, then sinking.
 *
 * Pure: no DOM, no Phaser. Two parts, so a harness can replay any moment:
 *   stepSea(state, raw, dtMs, opts)  eases raw music levels into scene levels (state is mutated, nothing allocated)
 *   createSeaRenderer(w, h, target?).render(tMs, levels)  draws one frame of the scene into a Uint32Array
 *                                    (ImageData order, 0xAABBGGRR) w x h, one element per block on screen
 * The scene is a function of (time, levels) only. The renderer allocates its buffers once per size; a frame
 * allocates nothing.
 *
 * Palette: the slate-blue night of the lodge quay and terrace pictures (backgrounds/rooms/eh_lodge_quay.png), with
 * one warm lamp on the headland like the quay's lanterns. Shares the Cthulhu fight's maths (systems/cthulhu-scenery.js:
 * hash, smooth); that module imports nothing, so no Phaser comes with it. water-lap.js is not used: its sea is a
 * top-down sprite sheet.
 *
 * Harness (frames, contact sheet, timings): tmp/handover/be0-credits/harness/render.mjs in the main checkout.
 */
import { hash, smooth } from '../systems/cthulhu-scenery.js';
import { MARK_STAMPS, MARK_CHAINS } from '../systems/atmosphere/sea-marks.js';

export const BLOCK = 2;                 // the smallest block: screen px per scene px on phones and small laptops
export const MAX_SCENE_PX = 250000;     // the block grows until the scene is no bigger than this (1080p: 640x360)
export const LIGHTNING_GAP_MS = 20000;  // at most one strike in this long
export const STRIKE_MS = 1100;          // how long a strike's glow lasts
export const SHAPE_MS = 30000;          // the large shape's pass under the surface
export const SHAPE_AFTER_MS = 40000;    // it may come only after this long ...
export const SHAPE_QUIET_MS = 6000;     // ... once the music has been quiet this long
export const MOOD_MS = 40000;           // reduced motion: each mood holds this long
export const MOOD_FADE_MS = 10000;      // and fades into the next over this long
export const LIVE_SETTLE_MS = 8000;     // no lightning until the music has sounded this long (the ceilings settle)

/**
 * Device px per scene px for a view of viewW x viewH CSS px at devicePixelRatio dpr. A whole number of device px, so
 * every scene px is the same size at 125 % scaling too; at least BLOCK CSS px; chosen by area, so 1080p, 1440p and 4K
 * all draw about the same number of scene px.
 */
export function blockFor(viewW, viewH, dpr = 1) {
    const r = dpr > 0 ? dpr : 1;
    const W = Math.round((viewW || 0) * r), H = Math.round((viewH || 0) * r);
    let b = Math.max(1, Math.ceil(BLOCK * r - 0.01));
    while (Math.ceil(W / b) * Math.ceil(H / b) > MAX_SCENE_PX) b++;
    return b;
}

const clamp01 = (v) => (v > 1 ? 1 : v > 0 ? v : 0);   // NaN gives 0
const num01 = (v) => (typeof v === 'number' && Number.isFinite(v) ? clamp01(v) : 0);
/** cur eased toward target with a time constant tau ms (frame-rate independent). */
export function ease(cur, target, dtMs, tau) {
    if (!(dtMs > 0)) return cur;
    return cur + (target - cur) * (1 - Math.exp(-dtMs / Math.max(1, tau)));
}

// ---- levels --------------------------------------------------------------------------------------------------------

/** The gentle swell the sea keeps with no music, muted, or no analyser: 0.2..0.45, never still. */
export function builtInSwell(tMs) {
    const t = (tMs || 0) / 1000;
    return 0.32 + 0.09 * Math.sin(t * 2 * Math.PI / 11) + 0.04 * Math.sin(t * 2 * Math.PI / 4.7 + 1);
}

/** Reduced-motion moods, faded between: cloud cover, mist, a far head, and the light rain left standing (no fall). */
export const MOODS = Object.freeze([
    Object.freeze({ cloud: 0.25, mist: 0.45, rain: 0.0, head: 0 }),
    Object.freeze({ cloud: 0.55, mist: 0.75, rain: 0.0, head: 0 }),
    Object.freeze({ cloud: 0.4, mist: 0.55, rain: 0.0, head: 1 }),
    Object.freeze({ cloud: 0.75, mist: 0.4, rain: 0.0, head: 0 }),
]);
const MOOD_KEYS = Object.freeze(['cloud', 'mist', 'rain', 'head']);

// Starting ceilings and their floors: a typical master volume puts a loud passage's band energies about here, so
// the first seconds of music neither read as a storm nor as calm before the ceilings learn the track.
const CEIL0 = Object.freeze({ bass: 0.5, high: 0.2, loud: 0.42 });
const FLOOR = Object.freeze({ bass: 0.3, high: 0.1, loud: 0.26 });

export function createSeaState() {
    return {
        t: 0,
        swell: builtInSwell(0), glint: 0.15, rain: 0.06, cloud: 0.3, mist: 0.5, loud: 0, slowLoud: 0, storm: 0, bite: 0,
        ceilBass: CEIL0.bass, ceilHigh: CEIL0.high, ceilLoud: CEIL0.loud, live: 0, liveMs: 0,
        quietMs: 0, strikeAt: -Infinity, strikes: 0, shapeAt: -Infinity, head: 0,
    };
}

/**
 * Advance the levels by dtMs. raw: { bass, high, loud } 0..1 band energies (missing or NaN read as silence) and
 * live: the music is playing and audible with an analyser behind it. opts.reduced: no lightning, no shape, moods.
 * Mutates and returns state.
 */
export function stepSea(state, raw, dtMs, { reduced = false } = {}) {
    const dt = typeof dtMs === 'number' && Number.isFinite(dtMs) ? Math.min(250, Math.max(0, dtMs)) : 0;
    const s = state;
    s.t += dt;
    const bass = num01(raw?.bass), high = num01(raw?.high), loud = num01(raw?.loud);
    const sounding = !!raw?.live && loud > 0.004;
    s.live = ease(s.live, sounding ? 1 : 0, dt, sounding ? 800 : 2500);
    s.liveMs = sounding ? s.liveMs + dt : 0;
    // Ceilings follow the music's own range: up over ~0.6 s, down over ~90 s, never below a floor, so the volume
    // slider does not decide the picture but a quiet passage still reads as quiet.
    if (sounding) {
        s.ceilBass = Math.max(FLOOR.bass, ease(s.ceilBass, bass, dt, bass > s.ceilBass ? 600 : 90000));
        s.ceilHigh = Math.max(FLOOR.high, ease(s.ceilHigh, high, dt, high > s.ceilHigh ? 600 : 90000));
        s.ceilLoud = Math.max(FLOOR.loud, ease(s.ceilLoud, loud, dt, loud > s.ceilLoud ? 600 : 90000));
    }
    const bN = sounding ? clamp01(bass / s.ceilBass) : 0;
    const hN = sounding ? clamp01(high / s.ceilHigh) : 0;
    const lN = sounding ? clamp01(loud / s.ceilLoud) : 0;
    const L = s.live, base = builtInSwell(s.t);

    // Swell: the bass, eased over 1.4 s up and 2.8 s down; the built-in swell underneath so it never stops
    const musicSwell = Math.max(base * 0.55, 0.1 + 1.1 * bN * bN);
    const swellT = base + (musicSwell - base) * L;
    s.swell = ease(s.swell, swellT, dt, swellT > s.swell ? 1400 : 2800);
    // Glints follow the highs, quicker but still eased
    const glintT = 0.12 + (hN * 0.95 - 0.12) * L;
    s.glint = ease(s.glint, glintT, dt, glintT > s.glint ? 350 : 1100);
    // Rain: overall loudness; a quiet passage nearly clears. With no music, a thin drizzle comes and goes.
    const drizzle = 0.06 + 0.05 * Math.sin(s.t / 23000 * 2 * Math.PI);
    const rainMusic = 0.02 + 0.98 * smooth((lN - 0.32) / 0.58) * (0.45 + 0.55 * smooth((s.bite - 0.15) / 0.6));
    const rainT = drizzle + (rainMusic - drizzle) * L;
    s.rain = ease(s.rain, rainT, dt, rainT > s.rain ? 2000 : 3200);
    s.loud = ease(s.loud, lN * L, dt, lN * L > s.loud ? 300 : 1500);
    s.slowLoud = ease(s.slowLoud, s.loud, dt, 8000);
    // Storm: how loud the passage is, eased over seconds so the sea breathes with the music and never beats with it.
    // It drives the big rolling swell, the spindrift, the rain's slant and how far the wash runs up the shingle.
    // Bite: how much of the time the highs sit near their own peak, eased over seconds. The calm sea tracks keep their
    // highs low most of the time (median about half their peak); the threat tracks hold them near it. Loudness alone
    // cannot tell the two apart once each has set its own ceiling, so the storm and the rain take bite into account.
    const biteT = smooth((hN - 0.3) / 0.38) * L;
    s.bite = ease(s.bite, biteT, dt, 2000);
    const bite = 0.15 + 0.85 * s.bite;
    const stormT = smooth((lN - 0.42) / 0.4) * L * bite;
    s.storm = ease(s.storm, stormT, dt, stormT > s.storm ? 3500 : 7000);
    s.quietMs = (L < 0.5 || lN < 0.3) ? s.quietMs + dt : 0;

    if (reduced) {
        const m = moodAt(s.t, MOOD_OUT);
        s.cloud = m.cloud; s.mist = m.mist; s.head = m.head;
        s.rain = 0; s.swell = 0.3; s.glint = 0.12; s.storm = 0;
        return s;
    }
    s.cloud = ease(s.cloud, 0.22 + 0.7 * s.rain, dt, 4000);
    s.mist = 0.5 + 0.2 * Math.sin(s.t / 37000 * 2 * Math.PI) - 0.15 * s.rain;
    s.head = 0;
    // Lightning: a strong swell of sound (fast level well over the slow one) once the ceilings have settled,
    // never within LIGHTNING_GAP_MS of the last
    if (s.liveMs >= LIVE_SETTLE_MS && s.t - s.strikeAt >= LIGHTNING_GAP_MS && s.loud > 0.7 && s.loud - s.slowLoud > 0.18) {
        s.strikeAt = s.t;
        s.strikes++;
    }
    if (s.shapeAt < 0 && s.t >= SHAPE_AFTER_MS && s.quietMs >= SHAPE_QUIET_MS) s.shapeAt = s.t;
    return s;
}
const MOOD_OUT = { cloud: 0, mist: 0, rain: 0, head: 0 };

/** The reduced-motion mood at tMs: each holds MOOD_MS, the last MOOD_FADE_MS fading into the next. */
export function moodAt(tMs, out = { cloud: 0, mist: 0, rain: 0, head: 0 }) {
    const t = Math.max(0, tMs || 0);
    const i = Math.floor(t / MOOD_MS), into = t - i * MOOD_MS;
    const a = MOODS[i % MOODS.length], b = MOODS[(i + 1) % MOODS.length];
    const f = smooth((into - (MOOD_MS - MOOD_FADE_MS)) / MOOD_FADE_MS);
    for (let j = 0; j < MOOD_KEYS.length; j++) { const k = MOOD_KEYS[j]; out[k] = a[k] + (b[k] - a[k]) * f; }
    return out;
}

/** Levels for the renderer from the state at its own time: strike and shape as ms since they began (or -1). */
export function levelsOf(s, out = {}) {
    out.swell = s.swell; out.glint = s.glint; out.rain = s.rain; out.cloud = s.cloud; out.mist = s.mist; out.head = s.head;
    out.storm = s.storm || 0;
    const st = s.t - s.strikeAt, sh = s.t - s.shapeAt;
    out.strikeMs = st >= 0 && st < STRIKE_MS ? st : -1;
    out.strikeN = s.strikes;
    out.shapeMs = sh >= 0 && sh < SHAPE_MS ? sh : -1;
    return out;
}

/** A strike's glow 0..1 at ms since it began: a quick lift, a dip, a second softer flicker, a slow fade. */
export function strikeGlow(ms) {
    if (!(ms >= 0) || ms >= STRIKE_MS) return 0;
    if (ms < 70) return ms / 70;
    if (ms < 160) return 1 - 0.75 * ((ms - 70) / 90);
    if (ms < 260) return 0.25 + 0.45 * ((ms - 160) / 100);
    return 0.7 * (1 - smooth((ms - 260) / (STRIKE_MS - 260)));
}

/**
 * Band energies 0..1 from an analyser's byte frequency data: bass 60-250 Hz, mid 250-4000 Hz, high 4-16 kHz,
 * and loud, their 0.4/0.4/0.2 mix. Writes into out; no allocation.
 */
export function bandLevels(data, binHz, out = { bass: 0, high: 0, loud: 0 }) {
    const n = data?.length | 0;
    if (!n || !(binHz > 0)) { out.bass = 0; out.high = 0; out.loud = 0; return out; }
    const bass = bandMean(data, n, binHz, 60, 250), mid = bandMean(data, n, binHz, 250, 4000);
    out.bass = bass;
    out.high = bandMean(data, n, binHz, 4000, 16000);
    out.loud = bass * 0.4 + mid * 0.4 + out.high * 0.2;
    return out;
}
function bandMean(data, n, binHz, lo, hi) {
    const a = Math.max(0, Math.round(lo / binHz)), b = Math.min(n - 1, Math.round(hi / binHz));
    let sum = 0;
    for (let i = a; i <= b; i++) sum += data[i];
    return b >= a ? sum / (b - a + 1) / 255 : 0;
}

// ---- Deep Ones -------------------------------------------------------------------------------------------------------

export const HEAD_RISE = 4200, HEAD_HOLD = 8000, HEAD_SINK = 5000;   // rise slowly, hold still, sink without a splash
const HEAD_MS = HEAD_RISE + HEAD_HOLD + HEAD_SINK;
// [start s, x as a fraction of the width (-1: in the moon's path), depth 0 far .. 1 near, near (the big head)]
export const HEADS = Object.freeze([
    [9, -1, 0.05, 0], [24, 0.3, 0.08, 0], [36, 0.62, 0.11, 0], [37.5, 0.47, 0.07, 0], [39, 0.78, 0.06, 0],
    [48, 0.38, 0.3, 1], [51.5, 0.7, 0.13, 0], [53, 0.2, 0.1, 0],
]);
const HEAD_CYCLE_S = 64;   // after the list, the later half repeats every HEAD_CYCLE_S with new places
/** How far risen (0..1) a head is at ms into its appearance. */
export function headRise(ms) {
    if (!(ms >= 0) || ms >= HEAD_MS) return 0;
    if (ms < HEAD_RISE) return smooth(ms / HEAD_RISE);
    if (ms < HEAD_RISE + HEAD_HOLD) return 1;
    return 1 - smooth((ms - HEAD_RISE - HEAD_HOLD) / HEAD_SINK);
}

function putHead(out, n, t, start, h, seed, x) {
    const ms = (t - start) * 1000;
    const k = headRise(ms);
    if (k <= 0 || n >= out.length) return n;
    const o = out[n];
    o.x = x; o.d = h[2]; o.k = k; o.near = h[3]; o.ms = ms; o.seed = seed;
    return n + 1;
}

/**
 * The heads up at tMs, written into out (an array of reusable slots { x, d, k, near, ms, seed }), and the count.
 * x is a fraction of the width, or -1 for the moon's path.
 */
export function headsAt(tMs, out) {
    const t = (tMs || 0) / 1000;
    let n = 0;
    for (let i = 0; i < HEADS.length; i++) n = putHead(out, n, t, HEADS[i][0], HEADS[i], i, HEADS[i][1]);
    const last = HEADS[HEADS.length - 1][0] + HEAD_MS / 1000;
    if (t > last - 1) {
        const c = Math.floor((t - HEADS[3][0]) / HEAD_CYCLE_S);
        for (let cyc = Math.max(1, c - 1); cyc <= c; cyc++) {
            for (let i = 3; i < HEADS.length; i++) {
                const h = HEADS[i];
                const x = 0.12 + 0.76 * hash(cyc * 31 + i, 9);
                n = putHead(out, n, t, h[0] + cyc * HEAD_CYCLE_S, h, cyc * 100 + i, x);
            }
        }
    }
    return n;
}

// ---- palette --------------------------------------------------------------------------------------------------------
// Drawn the way the lodge quay's water is drawn (tmp/handover/be0-sea-style/STYLE.md): flat tones from one short
// ladder, no dither, no per-pixel noise; ripples are whole marks copied from the lodge sea's PixelLab loop
// (systems/atmosphere/sea-marks.js); the water holds each picture for 125 ms (8 steps a second) and the shore lap
// for 167 ms, as the lodge's loops do. Rain and the Deep Ones move smoothly over it.

/** 0xRRGGBB as an ImageData pixel (little-endian 0xAABBGGRR). */
export function px32(rgb) {
    return (0xff000000 | ((rgb & 0xff) << 16) | (rgb & 0xff00) | ((rgb >> 16) & 0xff)) >>> 0;
}
// The lodge sea's ladder: seven base bands (0-6, darkest first), then its four mark tones (7-10)
export const WATER_RGB = Object.freeze([0x05090f, 0x070d14, 0x091018, 0x0c141d, 0x0e1821, 0x111c26, 0x13202a,
    0x152633, 0x213e4d, 0x2d4a5a, 0x3e6274]);
// The lodge channel's broken water: dim streak ends, streaks, lit streaks, a pixel or two near white
export const FOAM_RGB = Object.freeze([0x35565f, 0x6f939c, 0x8cb0ba, 0xb6d2d8]);
// Sky, dark to light: seven flat bands, night blue to the horizon haze
export const SKY_RGB = Object.freeze([0x04070b, 0x070b11, 0x0a0f17, 0x0e141e, 0x131a26, 0x19212f, 0x212a39]);
const WATER = WATER_RGB.map(px32), FOAM = FOAM_RGB.map(px32), SKY = SKY_RGB.map(px32);
const GAP = px32(0x0b1c25);                    // the dark between foam streaks
const MOON = [0x6e7468, 0x8d9284, 0xadb09f, 0xcfcfbb].map(px32);
const CLOUD = [0x070a10, 0x0c1119, 0x141b25, 0x222c38, 0x3a4652].map(px32);
const MIST = [0x1e2833, 0x2a3540, 0x38444f].map(px32);
const LAND = [0x020305, 0x05070b, 0x0b0f15].map(px32);
const LAMP = [0x4a3418, 0x9a6a2c, 0xe0aa58].map(px32);
const SHORE = [0x040508, 0x07090d, 0x0b0e13, 0x10141a, 0x171d24, 0x232c35].map(px32);
const STAR = px32(0x8a96a0), STAR_DIM = px32(0x3e4854);
const EYE = [0x5a6236, 0x9aa25c, 0xd0cc84].map(px32);   // a sickly pale yellow, never white
const HEAD = [0x020406, 0x070c10, 0x0e161c, 0x18242b, 0x2a3a40].map(px32);
const RAIN = [0x2c3843, 0x47545f, 0x66747e].map(px32);   // far, mid, near: solid, no blending
// A mark's tone codes 1-5 (the sheet's #091018 #152633 #213e4d #2d4a5a #3e6274): open sea, the moon's path, its middle
const MARK_PX = [0, WATER[2], WATER[7], WATER[8], WATER[9], WATER[10]];
const MOON_PX = [0, WATER[7], WATER[9], WATER[10], FOAM[1], FOAM[2]];
const MOON_PX_C = [0, WATER[8], WATER[10], FOAM[1], FOAM[2], FOAM[3]];
const FAR_PX = [0, WATER[3], WATER[7], WATER[7], WATER[8], WATER[9]];   // far out: one step dimmer, no glint

const LUT_N = 4096, LUT_MASK = LUT_N - 1, LUT_K = LUT_N / (2 * Math.PI);
const SIN = new Float32Array(LUT_N);
for (let i = 0; i < LUT_N; i++) SIN[i] = Math.sin(i / LUT_K);
const sinL = (p) => SIN[(p * LUT_K | 0) & LUT_MASK];
const QUARTER = LUT_N >> 2;            // cosine is the sine a quarter of the table on
export const WATER_FPS = 8, SHORE_FPS = 6;

// Swell trains: wavenumber, direction (x, z), angular speed (rad/s), share of the swell. The long one rolls straight
// in and draws the sea's bands; the other two only decide how much a Deep One is hidden.
const WAVES = [
    [7, 0.1, 1.0, 0.7, 1.0],
    [9, -0.5, 0.86, 1.05, 0.42],
    [20, 0.78, 0.62, 1.9, 0.2],
];

/**
 * Train n's phase (radians) at lateral offset xInv (scene px from the middle times INV, the row's lateral scale), at
 * depth coordinate zw = 1 / (d + 0.03) (large far out, about 1 at the water's edge), at time t s. The phase grows
 * out to sea and with time, so a crest (phase pi/2) moves to smaller zw as t grows: every train rolls in toward the
 * viewer. The crest is at 0.25 of a cycle; the wave's back (seaward side) has the larger phase.
 */
export function wavePhase(n, xInv, zw, t) {
    const W = WAVES[n];
    return W[0] * (W[1] * xInv + W[2] * zw) + W[3] * t;
}

// ---- shapes built once ----------------------------------------------------------------------------------------------

// The lodge's marks, unpacked: each stamp's tone codes as bytes; each chain a mark's life, one stamp a step.
const STAMPS = MARK_STAMPS.map(([sw, sh, s]) => ({ w: sw, h: sh, px: Uint8Array.from(s, (c) => +c) }));
const CHAINS = MARK_CHAINS;              // narrowest first
const CHAIN_W = Int16Array.from(CHAINS, (c) => c.w);
/** How many chains (from the narrowest) are no wider than maxW. */
function chainsUpTo(maxW) {
    let n = 0;
    while (n < CHAINS.length && CHAIN_W[n] <= maxW) n++;
    return Math.max(1, n);
}

// A tileable fractal value-noise sheet (clouds, mist), built on first use: wide cells across, few down, so the banks
// it makes are long and flat with ragged edges from the fine octaves.
const NT_W = 1024, NT_H = 128, NT_MASK = NT_W - 1;
let NOISE = null;
function noiseTex() {
    if (NOISE) return NOISE;
    NOISE = new Float32Array(NT_W * NT_H);
    const OCT = [[10, 2, 0.55], [24, 4, 0.28], [56, 9, 0.1]];
    let tot = 0;
    for (const o of OCT) tot += o[2];
    for (let o = 0; o < OCT.length; o++) {
        const [cx, cy, wt] = OCT[o];
        for (let y = 0; y < NT_H; y++) {
            const fy = y * cy / NT_H, iy = Math.floor(fy), sy = smooth(fy - iy);
            const j0 = iy % cy, j1 = (iy + 1) % cy;
            for (let x = 0; x < NT_W; x++) {
                const fx = x * cx / NT_W, ix = Math.floor(fx), sx = smooth(fx - ix);
                const i0 = ix % cx, i1 = (ix + 1) % cx;
                const a = hash(i0 * 131 + j0, 60 + o), b = hash(i1 * 131 + j0, 60 + o);
                const c = hash(i0 * 131 + j1, 60 + o), d = hash(i1 * 131 + j1, 60 + o);
                const top = a + (b - a) * sx, bot = c + (d - c) * sx;
                NOISE[y * NT_W + x] += (top + (bot - top) * sy) * wt / tot;
            }
        }
    }
    return NOISE;
}

// The near Deep One, drawn at native size after the game's Deep One (characters/deep_one_headshot.png): a wide,
// low fish skull with a short crest, two bulging pale eyes with slit pupils breaking its outline, and a long thin
// mouth just above the water; the shoulders stay under it. Digits are the HEAD ramp (0 darkest), E and e the eyes
// (lit and dim), '.' clear. Rows above NEAR_WL show above the water.
const NEAR_MAP = [
    '........1221........1221........',
    '.......123321......123321.......',
    '......12eEEe21.22.12eEEe21......',
    '.....122E00E21122112E00E221.....',
    '....1122eEEe22122122eEEe2211....',
    '...11223333221122112233332211...',
    '..1122222222211111122222222211..',
    '.112211111111111111111111112211.',
    '11221111111110111101111111112211',
    '12221111111111111111111111112221',
    '12212222222222222222222222221221',
    '12110000000000000000000000001121',
    '12111111111111111111111111111121',
    '11111111111111111111111111111111',
];
const NEAR_WL = 13;
// The far heads: round skulls, taller than they are wide, eyes close together and looking this way. '#' body.
const FAR_MAPS = [
    ['.###.', '#####', '#E#E#', '#####', '#####'],
    ['..#####..', '.#######.', '#########', '#########', '##EE#EE##', '#########', '#########', '#########'],
];
// Compile a map into codes: 255 clear, 0-4 HEAD tone (moonlight added on the top and right edges), 10/11 eyes.
function compileHead(rows, body) {
    const hh = rows.length, ww = rows[0].length, px = new Uint8Array(ww * hh).fill(255);
    const at = (x, y) => (x < 0 || y < 0 || x >= ww || y >= hh ? '.' : rows[y][x]);
    for (let y = 0; y < hh; y++) {
        for (let x = 0; x < ww; x++) {
            const ch = rows[y][x];
            if (ch === '.') continue;
            if (ch === 'E') { px[y * ww + x] = 10; continue; }
            if (ch === 'e') { px[y * ww + x] = 11; continue; }
            let v = ch === '#' ? body(y, hh) : +ch;
            if (at(x, y - 1) === '.') v += 2; else if (at(x + 1, y) === '.') v += 1;   // the moon is up and to the right
            px[y * ww + x] = v > 4 ? 4 : v;
        }
    }
    return { w: ww, h: hh, px };
}
const NEAR_HEAD = compileHead(NEAR_MAP);
const FAR_HEADS = FAR_MAPS.map((m) => compileHead(m, (y, hh) => (y >= hh - 2 ? 0 : 1)));

// ---- renderer -------------------------------------------------------------------------------------------------------

// In a storm the long swell bunches and spreads: a phase shift that is a function of the wave's own phase, so each
// wave keeps its place in the set as it rolls in (never steep enough to fold one wave over another).
const crestWarp = (phase, storm) => storm * (1.3 * Math.sin(phase * 0.39 + 1.3) + 0.7 * Math.sin(phase * 0.53));
const BREAKER_ROWS = 7, BREAKER_CAP = 80;   // crests a wave of at least this many rows apart are drawn as breakers; size cap
const q32 = (v) => Math.round(v * 32) / 32;   // levels the water is drawn from, in 1/32 steps (the layer's key)

/**
 * A renderer for a w x h scene (scene px). render(tMs, lv) draws a frame into .buf and returns it. target: a w * h
 * Uint32Array to draw into (the view passes its ImageData's own pixels, so a frame is not copied).
 * lv: { swell, glint, rain, cloud, mist, head, storm, strikeMs, strikeN, shapeMs, still } (levelsOf gives all but
 * still: reduced motion, the sea frozen and no falling rain; creatures: false leaves the water empty).
 * The sky, sea and shore are drawn into a kept layer only when a step or a level changes; each frame copies it and
 * draws the heads and the rain on top.
 */
export function createSeaRenderer(w, h, target = null) {
    w = Math.max(16, w | 0); h = Math.max(16, h | 0);
    const NT = noiseTex();
    const buf = target?.length === w * h ? target : new Uint32Array(w * h);
    const layer = new Uint32Array(w * h);
    const preShore = new Uint32Array(w * (h - Math.round(h * 0.5)));   // the sea half before the shore is drawn on it
    const foamed = new Uint8Array(w * h);            // water px a foam streak or gap owns: marks leave them be
    // storm breakers: each column's crests found while the sea rows are drawn (row, wave, rows a cycle, depth), up to 4
    const PCYC = new Float32Array(w), CN = new Uint8Array(w);
    const CY = new Int16Array(w * 4), CWV = new Int32Array(w * 4), CS = new Float32Array(w * 4), CD = new Float32Array(w * 4);
    const hy = Math.round(h * 0.5);                  // horizon row
    const shoreY = h - Math.max(8, Math.round(h * 0.17));   // the water's edge with the wash drawn back
    const mx = Math.round(w * 0.79), my = Math.round(hy * 0.4), mr = Math.max(5, Math.round(h * 0.045));
    // per sea row: depth d (0 far, 1 near), the lateral scale, and the flat base band
    const rows = h - hy;
    const D = new Float32Array(rows), INV = new Float32Array(rows), ZW = new Float32Array(rows);
    const BAND = new Int8Array(rows), JOIN = new Int8Array(rows);
    for (let r = 0; r < rows; r++) {
        const d = (r + 1) / rows;
        D[r] = d;
        INV[r] = 1 / (d * h);
        ZW[r] = 1 / (d + 0.03);
    }
    // bands lighter far out (the far sea holds the sky's light), darker near; a row of checker where two meet
    for (let r = 0; r < rows; r++) BAND[r] = Math.max(1, Math.min(6, Math.floor(6.7 - 4.6 * smooth(D[r] * 2.2) - 0.5 * D[r])));
    for (let r = 0; r < rows; r++) JOIN[r] = r + 1 < rows && BAND[r + 1] !== BAND[r] ? BAND[r + 1] : -1;
    // the sky's bands, the same way: one checker row at each join
    const SKYB = new Int8Array(hy), SKYJ = new Int8Array(hy);
    const skyVal = (y) => { const v = y / hy; return 0.6 + 4.6 * v * v * v + 0.9 * v; };
    for (let y = 0; y < hy; y++) SKYB[y] = Math.min(6, skyVal(y) | 0);
    for (let y = 0; y < hy; y++) SKYJ[y] = y + 1 < hy && SKYB[y + 1] !== SKYB[y] ? SKYB[y + 1] : -1;

    // Lanes of marks from the horizon down to the breaker: a lane is a few rows deep (deeper near), its slots a cell
    // wide (wider near); a mark plays one of the lodge's lives while sliding toward the shore at the swell's speed.
    const laneTop = [], laneH = [], laneCW = [], laneD = [], laneV = [], laneR = [];
    for (let r = 1; r < rows;) {
        const d = D[r], lh = Math.max(2, Math.round(1.5 + 9 * d));
        if (hy + r >= shoreY - 3) break;
        laneTop.push(hy + r); laneH.push(lh); laneR.push(r); laneD.push(d);
        laneCW.push(Math.round(10 + 22 * d));
        // the long swell's crest speed here, in rows a water step (d moves at 0.1 (d + 0.03)^2 a second)
        laneV.push(rows * 0.1 * (d + 0.03) * (d + 0.03) / WATER_FPS);
        r += lh;
    }
    const lanes = laneTop.length;
    // the headland on the left: a stepped ridge, highest near its seaward end, a dark tower and one lit window
    const landW = Math.round(w * 0.24);
    const LANDH = new Int16Array(w);
    for (let x = 0; x < w; x++) {
        if (x >= landW) { LANDH[x] = 0; continue; }
        const u = (x & ~1) / landW;                    // in 2 px steps: a stepped ridge, not a smooth one
        const ridge = (0.55 + 0.45 * Math.sin(u * 2.4 + 0.3)) * (1 - smooth((u - 0.7) / 0.3)) + 0.12 * hash(x >> 2, 77);
        LANDH[x] = Math.max(0, Math.round(ridge * h * 0.055));
    }
    const towerX = Math.round(landW * 0.34);
    const lampX = Math.round(landW * 0.62);
    // the shore line's resting shape per column (two octaves of value noise, held for 3 px), and each column's lap lag
    const EDGE = new Float32Array(w), LAG = new Float32Array(w);
    for (let x = 0; x < w; x++) {
        const xs = x - x % 3;
        const n1 = valueNoise(xs / 23, 41), n2 = valueNoise(xs / 7, 43);
        EDGE[x] = Math.round((n1 - 0.5) * 3.2 + (n2 - 0.5) * 1.2);
        LAG[x] = valueNoise(xs / 60, 47) * 0.15;
    }
    // where along its length a storm crest is broken: smooth noise in two sizes, read at a different place each wave
    // the shore lip's pieces: lengths 2-11 with gaps of 1-3, and how far the row under each is pulled in at each end
    const LIP_ID = new Int16Array(1024).fill(-1), LIP_E = new Int8Array(1024), LIP_L = new Int8Array(1024);
    const LIP_IN = new Int8Array(2048);
    for (let i = 0, n = 0; i < 1024; n++) {
        const L = 2 + (hash(n, 9) * 10 | 0), gp = 1 + (hash(n, 10) * 3 | 0);
        const inL = hash(n, 11) * 3 | 0, inR = hash(n, 12) * 3 | 0;
        for (let e = 0; e < L && i < 1024; e++, i++) { LIP_ID[i] = n; LIP_E[i] = e; LIP_L[i] = L; LIP_IN[i] = inL; LIP_IN[i + 1024] = inR; }
        i += gp;
    }
    // a storm's piled lip: how high it heaps along the shore (two sizes of smooth noise, riding with the lip)
    const LIPN = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) LIPN[i] = valueNoise(i / 16, 63, 64) * 0.7 + valueNoise(i / 4, 64, 256) * 0.3;
    const BREAK = new Float32Array(1024);
    // (wrapping at 1024: indexes run off the end, and a seam there drew a crest's start as a hard vertical edge)
    for (let i = 0; i < 1024; i++) BREAK[i] = valueNoise(i / 64, 51, 16) * 0.7 + valueNoise(i / 16, 53, 64) * 0.3;
    const stars = Math.round(w * hy / 700);
    const drops = Math.round(w * 1.5);
    const W2 = w / 2;
    const sky = new Uint32Array(w * hy);             // the last sky drawn, and what it was drawn from
    let skyDrift = NaN, skyCover = NaN, skyGlow = NaN, skyStrikeX = NaN, skyHeavy = NaN;
    const KEY = new Float64Array(12).fill(NaN), key = new Float64Array(12);
    const HEADS_OUT = Array.from({ length: 8 }, () => ({ x: 0, d: 0, k: 0, near: 0, ms: 0, seed: 0 }));
    const lapH = h * 0.075;
    const kx = NT_W / (w * 4.2), ky = 124 / hy;     // clouds: texels per scene px (wide, flat banks)

    function render(tMs, lv) {
        const still = !!lv.still;
        const t = still ? 0 : (tMs || 0) / 1000;
        const ws = Math.floor(t * WATER_FPS), ss = Math.floor(t * SHORE_FPS);   // the water's and the lap's steps
        const swell = q32(num01(lv.swell / 1.5) * 1.5), glint = q32(num01(lv.glint)), rain = num01(lv.rain);
        const cloud = num01(lv.cloud), mist = q32(num01(lv.mist)), storm = still ? 0 : q32(num01(lv.storm));
        const glow = still ? 0 : Math.round(strikeGlow(lv.strikeMs) * 16) / 16;
        const strikeN = lv.strikeN | 0;
        const creatures = lv.creatures !== false;
        const shapeQ = creatures && lv.shapeMs >= 0 && !still ? Math.floor(lv.shapeMs / 125) : -1;
        key[0] = ws; key[1] = ss; key[2] = swell; key[3] = glint; key[4] = Math.round(cloud * 200); key[5] = mist;
        key[6] = storm; key[7] = glow; key[8] = glow > 0 ? strikeN : 0; key[9] = shapeQ; key[10] = still ? 1 : 0; key[11] = 0;
        let same = true, lapOnly = true;
        for (let i = 0; i < 12; i++) if (KEY[i] !== key[i]) { same = false; if (i !== 1) { lapOnly = false; break; } }
        if (!same && lapOnly) {
            // only the lap stepped: the sea under it is as it was, so put that back and draw the shore again
            layer.set(preShore, hy * w);
            drawShore(ss / SHORE_FPS, ss, swell, storm, still);
            KEY.set(key);
        } else if (!same) {
            drawLayer(ws, ss, swell, glint, cloud, mist, storm, glow, w * (0.18 + 0.64 * hash(strikeN, 5)), shapeQ, still);
            KEY.set(key);
        }
        buf.set(layer);
        const tw = ws / WATER_FPS;
        const amp = 0.3 + swell * 0.95 + storm * 0.6;
        if (creatures) drawHeads(tMs, lv, still, amp, tw, storm);
        if (rain > 0.005 && !still) drawRain(t, rain, storm);
        return buf;
    }

    function drawLayer(ws, ss, swell, glint, cloud, mist, storm, glow, strikeX, shapeQ, still) {
        const tw = ws / WATER_FPS, ts = ss / SHORE_FPS;
        // ---- sky: it changes slowly, so it is kept and drawn again only when its drift, cover or a strike changes
        const drift = Math.floor(tw * 3.6) / 4 * 2;   // in whole 2 px cloud columns
        const cover = Math.round(cloud * 200) / 200;
        const sx0 = glow > 0 ? strikeX : 0;
        // a heavy storm sky: thicker, lower cloud over the moon, growing from a middling storm to a loud one
        const heavy = Math.round(smooth((cloud - 0.5) / 0.4) * smooth((storm - 0.25) / 0.65) * 32) / 32;
        if (drift !== skyDrift || cover !== skyCover || glow !== skyGlow || sx0 !== skyStrikeX || heavy !== skyHeavy) {
            drawSky(drift, cover, glow, sx0, heavy);
            skyDrift = drift; skyCover = cover; skyGlow = glow; skyStrikeX = sx0; skyHeavy = heavy;
        }
        layer.set(sky);
        // stars where the sky is clear, fewer as cloud thickens; each comes and goes on its own slow beat; the few
        // brightest are small crosses
        for (let i = 0; i < stars; i++) {
            if (hash(i, 3) < cloud * 0.8) continue;
            const sx = 1 + (hash(i, 1) * (w - 2) | 0), sy = 1 + (hash(i, 2) * hy * 0.72 | 0);
            const p = sy * w + sx, c = layer[p];
            if (c !== SKY[0] && c !== SKY[1] && c !== SKY[2] && c !== SKY[3]) continue;
            if (sinL(tw * (0.4 + 0.6 * hash(i, 4)) + i) < -0.7) continue;
            const hb = hash(i, 4);
            layer[p] = hb > 0.7 ? STAR : STAR_DIM;
            if (hb > 0.96) { layer[p - 1] = STAR_DIM; layer[p + 1] = STAR_DIM; layer[p - w] = STAR_DIM; layer[p + w] = STAR_DIM; }
        }
        // the headland, its dark tower, and one warm window low down
        for (let x = 0; x < landW; x++) {
            const top = hy - LANDH[x];
            for (let y = Math.max(0, top); y < hy; y++) layer[y * w + x] = LAND[y === top && hash(x >> 1, 3) > 0.6 ? 2 : 0];
        }
        {
            const th = Math.round(h * 0.05), top = hy - LANDH[towerX] - th;
            for (let y = top; y < hy - LANDH[towerX]; y++) for (let x = towerX; x < towerX + 3; x++) layer[y * w + x] = LAND[1];
            for (let x = towerX - 1; x < towerX + 4; x++) layer[top * w + x] = LAND[1];
            layer[(top - 1) * w + towerX + 1] = LAND[1];
            const ly = hy - 2 - Math.round(LANDH[lampX] * 0.3);
            const flick = sinL(tw * 1.7) + sinL(tw * 4.3 + 1) * 0.4 > 1.2 ? 1 : 2;   // a lamp, now and then guttering
            layer[ly * w + lampX] = LAMP[flick];
            layer[ly * w + lampX + 1] = LAMP[1];
        }
        drawSea(tw, ws, swell, glint, storm, glow, strikeX, shapeQ);
        drawMist(tw, mist);
        preShore.set(layer.subarray(hy * w));
        drawShore(ts, ss, swell, storm, still);
    }

    // The sea: flat bands by depth, lifted and lowered a whole tone at a time by the long swell rolling in (a dark
    // front face under each crest in a storm), crests in foam streaks, then the lodge's marks on top.
    function drawSea(tw, ws, swell, glint, storm, glow, strikeX, shapeQ) {
        const amp = 0.3 + swell * 0.95 + storm * 0.6;
        let shapeCx = 0, shapeA = 0;
        if (shapeQ >= 0) {
            const k = shapeQ * 125 / SHAPE_MS;
            shapeCx = 3.6 - 5.4 * k;                  // right to left, through the moon's path
            shapeA = smooth(k * 4) * smooth((1 - k) * 4);
        }
        const crestF = 0.55 - 0.1 * storm, crestLo = -0.35 - 0.15 * storm;
        // a big or stormy swell leans toward the shore: its crest comes forward over a short, steep, dark front face
        const lean = clamp01((storm + (swell > 0.6 ? (swell - 0.6) * 0.8 : 0) - 0.03) / 0.97);
        const skew = 0.6 * lean * LUT_K;
        let cycPrev = NaN;
        foamed.fill(0, hy * w);
        // the storm's breakers: from a middling storm up, the near crests are drawn whole (drawBreakers) and the small
        // foam clumps stay only far out
        const sb = smooth((storm - 0.12) / 0.6);
        if (sb > 0) { PCYC.fill(NaN); CN.fill(0); }
        for (let r = 0; r < rows; r++) {
            const y = hy + r, row = y * w, d = D[r], inv = INV[r], zw = ZW[r];
            const near = smooth((d - 0.12) / 0.45);
            const contrast = (0.75 + 1.1 * amp) * (0.25 + 0.75 * smooth(d * 3));
            let p0 = wavePhase(0, -W2 * inv, zw, tw) * LUT_K;
            const mid = wavePhase(0, 0, zw, tw);
            p0 += crestWarp(mid, storm) * LUT_K;
            const s0 = WAVES[0][0] * WAVES[0][1] * inv * LUT_K, a0 = amp;
            const breakStep = 0.55 + 1.1 * (1 - d), gap = 0.45 * storm;
            const crestHi = a0 * crestF;
            const crestOn = (0.25 + 0.75 * near) * (0.4 + 0.6 * amp) > 0.35;
            const cycMid = (p0 + s0 * W2) / LUT_N, dcy = cycPrev - cycMid;
            cycPrev = cycMid;
            const rowC = dcy > 1e-5 ? 1 / dcy : 1e5;
            const big = sb > 0 && rowC >= BREAKER_ROWS && rowC < 1e4;   // a breaker row: drawBreakers draws its crests
            const foamK = (storm * (0.3 + 0.7 * near) + (swell > 0.6 ? (swell - 0.6) * 0.9 : 0) * near) * (0.35 + 0.65 * smooth(d * 6))
                * (big ? 1 - sb : 1);
            const zz = (zw - 5.2) / 2.6, zz2 = zz * zz;
            const shapeRow = shapeA > 0 && zz2 < 1;
            const band = BAND[r], join = JOIN[r];
            // the most the swell may move this row's tone: none where a whole wave spans under 6 rows, one step under 14
            const dvMax = rowC < 6 ? 0 : rowC < 14 ? 1 : near > 0.5 && storm > 0.6 ? 3 : 2;
            const faceDk = storm > 0.6 && near > 0.5 ? 3 : 2;   // a storm's near faces go darker still
            // foam clumps along each crest: one may sit in each cell (cells wider near, so no clump passes ~40 px)
            const cellW = Math.round(16 + 28 * near), clumpP = 0.3 + 0.65 * foamK;
            let fWv = NaN, fOx = 0, fCi = -1, fHas = false, fEnv = 0, fSK = 0, fIhw = 0, fCx = 0, fDep = 0;
            let fSecond = false, fGk = 0, fLg = 4, fXs = 0, fSg = -1, fRun = 0, fPick = 1;
            const gRow = glow > 0 && d < 0.35 ? glow * 2 * (1 - d * 2.8) : 0;
            for (let x = 0; x < w; x++, p0 += s0) {
                const i0 = p0 | 0;
                const c0 = SIN[(i0 + QUARTER) & LUT_MASK];
                const j0 = skew > 0 ? i0 + ((SIN[i0 & LUT_MASK] - 1) * skew | 0) : i0;
                const h0 = SIN[j0 & LUT_MASK];
                const v = (a0 * SIN[(j0 + QUARTER) & LUT_MASK] * contrast * 0.55 + a0 * h0 * 0.35);
                // the swell in whole tones: the face toward the viewer one or two lighter, the back one or two darker
                let dv = v > 1.5 ? 2 : v > 0.45 ? 1 : v < -1.5 ? -2 : v < -0.6 ? -1 : 0;
                let mask = 0;
                if (shapeRow) {
                    const xw = (x - W2) * inv - shapeCx, e = xw * xw / 1.9 + zz2;
                    if (e < 1) mask = shapeA * (1 - e * e);
                }
                if (mask > 0.15) dv = (dv > 0 ? 0 : dv) - (mask > 0.55 ? 2 : 1);   // the long dark mass flattens the swell
                const cyc = p0 / LUT_N - 0.25, wv = Math.floor(cyc + 0.5), dq = cyc - wv;
                if (sb > 0) {
                    // a crest lies between this row and the one above: note it for drawBreakers
                    const pc = PCYC[x];
                    if (big && mask < 0.15 && Math.floor(pc) > Math.floor(cyc)) {
                        // up to 4 a column, the nearest kept: a full column drops its farthest (a nearer crest
                        // covers it), never the near breaker (dropping that cut it off with a hard vertical edge)
                        const n0 = x * 4;
                        if (CN[x] === 4) {
                            CY.copyWithin(n0, n0 + 1, n0 + 4); CWV.copyWithin(n0, n0 + 1, n0 + 4);
                            CS.copyWithin(n0, n0 + 1, n0 + 4); CD.copyWithin(n0, n0 + 1, n0 + 4);
                        } else CN[x]++;
                        const n = n0 + CN[x] - 1;
                        CY[n] = y; CWV[n] = Math.floor(pc); CS[n] = rowC; CD[n] = d;
                    }
                    PCYC[x] = cyc;
                }
                if (mask < 0.15) {
                    if (crestOn && a0 * h0 > crestHi && c0 > crestLo && c0 < 0.6 && BREAK[(wv * 397 + 4096 * 1024 + x * breakStep) & 1023] >= gap) dv += 1;
                    if (lean > 0 && dq < -0.02 && dq > -0.3) dv -= lean > 0.55 && dq > -0.2 && !big ? faceDk : 1;   // the front face's shadow
                }
                dv = dv > dvMax ? dvMax : dv < -dvMax ? -dvMax : dv;   // far out a wave is a few rows: no thin stripes
                if (gRow > 0) { const ex = (x - strikeX) / (w * 0.25); dv += Math.round(gRow * Math.exp(-ex * ex)); }
                let b = (join >= 0 && ((x + y) & 1) ? join : band) + dv;
                b = b < 0 ? 0 : b > 8 ? 8 : b;
                let c = WATER[b];
                // broken surf on a storm crest: horizontal streaks keyed to the wave and the row from its crest, so
                // they ride it in; thickest on the crest line, thinning down the back, dim at their ends
                if (foamK > 0.02 && mask < 0.15) {
                    const k = dq * rowC + 1;                   // rows behind the crest line (the clump's top row is 0)
                    if (k >= 0 && k < 7.5) {
                        // A clump lives a few seconds riding its crest: it grows, holds, then loses streaks one by one,
                        // and the next one in that cell starts somewhere else along it. Its depth tapers to the ends,
                        // so a clump is a lens of separate streaks, 2-6 rows only at its heart. What a clump, a streak
                        // row or a piece needs is worked out once, when x enters it.
                        if (wv !== fWv) { fWv = wv; fOx = (hash(wv, 74) * 4093) | 0; fCi = -1; }
                        const xo = x + fOx, ci = (xo / cellW) | 0;
                        if (ci !== fCi) {
                            fCi = ci;
                            const life = tw * 0.27 + hash(wv * 53 + ci, 77), lc = Math.floor(life), fr = life - lc;
                            const cs = (wv * 7919 + ci * 131 + lc * 977) | 0;
                            fHas = hash(cs, 75) < clumpP;
                            if (fHas) {
                                fEnv = smooth(fr * 5) * smooth((1 - fr) * 2.2);
                                fSK = foamK * (0.55 + 0.45 * hash(cs, 76));
                                fIhw = 1 / (cellW * (0.2 + 0.25 * hash(cs, 79)) * (0.55 + 0.45 * fEnv));
                                fCx = ci * cellW + cellW * (0.25 + 0.5 * hash(cs, 78));
                                fDep = 1 + 5 * fSK * fEnv;
                                // streaks one or two rows deep (pairs of screen rows, set per clump), 3-16 px with gaps
                                const yy = y + (cs & 1);
                                fSecond = (yy & 1) === 1;
                                fGk = (cs * 29 + (yy >> 1) * 17) | 0;
                                fLg = 4 + (hash(fGk, 80) * (3 + 10 * fSK) | 0);
                                fXs = hash(fGk, 81) * 16 | 0;
                                fSg = -1;
                            }
                        }
                        if (fHas) {
                            const u = (xo - fCx) * fIhw, au = u < 0 ? -u : u;
                            const dep = au < 1 ? fDep * (1 - au * au) : au < 1.4 ? 0.9 : 0;
                            if (k < dep + 0.6) {
                                const xs = xo + fXs, sg = (xs / fLg) | 0, e = xs - sg * fLg;
                                if (sg !== fSg) { fSg = sg; fRun = fLg - 1 - (hash(sg * 7 + fGk, 82) * 3 | 0); fPick = hash(sg * 13 + fGk, 83); }
                                const kd = dep > 0.5 ? k / dep : 1;
                                const run = fRun;                       // the piece, then a gap of 1-3 px
                                let on = e < run && fPick < fEnv * (1.2 - 0.55 * au - 0.7 * kd) + 0.25 * fSK;
                                if (on && fSecond && run > 3 && (e === 0 || e === run - 1)) on = false;   // under a piece: shorter
                                if (on && au > 1 && run > 2) on = e < 3;          // past the ends: dashes only
                                if (on) {
                                    c = au > 0.75 || kd > 0.7 || (e === 0 && au > 0.4) ? FOAM[0]
                                        : k < 1 && au < 0.6 ? (fSK > 0.8 && au < 0.15 && e === 1 && !fSecond ? FOAM[3] : FOAM[2]) : FOAM[1];
                                    foamed[row + x] = 1;
                                } else if (au < 1 && k < dep) {
                                    if (au < 0.55 && kd < 0.6 && e >= run) c = GAP;   // dark water between pieces at the heart
                                    foamed[row + x] = 1;
                                }
                            }
                        }
                    }
                }
                layer[row + x] = c;
            }
        }
        if (sb > 0) drawBreakers(ws, sb, amp);
        drawMarks(ws, glint, storm, amp, shapeCx, shapeA, sb);
    }

    // A storm's breakers, column by column from the crests the sea rows found. Each crest bends and rises and falls
    // along its length (noise keyed to its wave, so the shape rides in with it); where it breaks it carries a heavy
    // clump of foam streaks, white water spilling a little down a dark front face, and streaks trailing out to sea
    // behind it; where it has not broken yet it is a dark face under a lit top edge. All in 2 px columns, flat tones.
    // Nearer crests come later in each column, so they cover the ones behind them.
    function drawBreakers(ws, sb, amp) {
        const ampK = Math.min(1.2, amp / 2);
        for (let x = 0; x < w; x++) {
            const nC = CN[x];
            if (!nC) continue;
            const xb = x & ~1;
            const yLim = shoreY - 3 + (hash(xb, 7) * 3 | 0);   // a ragged lower limit, not a ruled line
            for (let n = x * 4, nEnd = n + nC; n < nEnd; n++) {
                const wv = CWV[n], d = CD[n];
                const S = Math.min(BREAKER_CAP, CS[n]) * sb * ampK;   // the wave's size in rows
                if (S < 2.5) continue;
                const nearB = smooth((d - 0.12) / 0.4);
                const kb = (wv * 397 + 4096 * 1024) | 0, bs = 0.5 + 1.1 * (1 - d);
                const bend = BREAK[(((xb * bs * 0.45) | 0) + kb + 211) & 1023] - 0.5;
                const yc = CY[n] + Math.round(bend * S * 0.22);
                // how much of this crest has broken: more in a bigger storm and the nearer the shore
                const brkL = sb * (0.3 + 0.7 * nearB);
                const B = BREAK[(((xb * bs) | 0) + kb + 600) & 1023];
                const thr = 0.8 - 0.45 * brkL;
                const e = (B - thr) / (1 - thr);
                const sk = (wv * 31 + (xb >> 1) * 7) | 0;
                // where a crest starts to break, the clump and the face grow in over the first stretch (a big crest
                // jumped straight to a clump several rows high there: a hard vertical edge)
                const ramp = e > 0 ? smooth(e / 0.3) : 0;
                let Hf = 0;
                if (e > 0) Hf = 1 + Math.round((S * 0.11 * (0.3 + 0.7 * e) + (e > 0.25 ? hash(sk, 9) * 2.2 : 0)) * ramp + (hash(sk, ws >> 1) < 0.35 ? 1 : 0));
                const F = Math.round(S * (0.1 + 0.07 * ramp) * (0.6 + 0.4 * nearB));
                const T = Math.round(S * 0.28 * (0.4 + 0.6 * clamp01((B - thr + 0.3) / 0.5)));
                // the front face, darkest just under the crest; white water spills over its top
                const spill = e > 0.15 ? (hash(sk, 5) * (1 + 2.5 * e) | 0) : 0;
                for (let k = 1; k <= F; k++) {
                    const y = yc + k;
                    if (y <= hy || y >= yLim) continue;
                    const q = y * w + x;
                    layer[q] = k <= spill ? (k === spill ? FOAM[0] : FOAM[1]) : WATER[k <= (F * 0.6 | 0) + 1 ? 0 : 1];
                    foamed[q] = 1;
                }
                // the trough under a near face: a few ripple marks and the odd streak of old foam, every other row,
                // keyed to the wave so they ride in with it
                if (nearB > 0.3) {
                    const span = Math.round(S * 0.4 * nearB), y0 = yc + F + 2, dens = 0.065 * sb;
                    for (let k = 0; k < span; k += 2) {
                        const y = y0 + k;
                        if (y >= yLim) break;
                        if (y <= hy) continue;
                        const kk = (wv * 23 + k * 13) | 0;
                        const L = 3 + (hash(kk, 45) * 8 | 0), xo = x + (hash(kk, 46) * 32 | 0);
                        const sg = (xo / L) | 0, ee = xo - sg * L;
                        if (ee >= L - 1) continue;
                        const hp = hash(sg * 5 + kk, 47);
                        if (hp >= dens) continue;
                        const q = y * w + x;
                        if (foamed[q]) continue;
                        layer[q] = hp < dens * 0.2 ? FOAM[0] : hp < dens * 0.55 ? WATER[7] : WATER[5];
                    }
                }
                const top = yc - Hf;                  // the foam's top row (the crest line where it has not broken)
                if (Hf > 0) {
                    // the clump: piled horizontal streaks, lit high up, dim at its thin ends, a dark gap here and there
                    for (let rel = 0; rel < Hf; rel++) {
                        const y = yc - rel;
                        if (y <= hy || y >= yLim) continue;
                        const kk = (wv * 13 + rel * 7) | 0;
                        const L = 4 + (hash(kk, 31) * 11 | 0), xo = x + (hash(kk, 32) * 24 | 0);
                        const sg = (xo / L) | 0, ee = xo - sg * L;
                        const hs = hash(sg * 5 + kk, 33);
                        let c;
                        const up = rel / Hf;                   // 0 at the crest line, near 1 at the clump's top
                        if (e < 0.1) c = FOAM[0];
                        else if (rel === Hf - 1) c = e > 0.7 && nearB > 0.5 && ee === 2 && hs < 0.3 ? FOAM[3] : e > 0.3 ? FOAM[2] : FOAM[1];
                        else if (rel === 0 && ee === 0 && hs < 0.4) c = GAP;   // a ragged foot over the face
                        else c = up > 0.35 && e > 0.3 && hs > 0.3 ? FOAM[2] : e < 0.22 && ee === 0 ? FOAM[0] : FOAM[1];
                        const q = y * w + x;
                        layer[q] = c; foamed[q] = 1;
                    }
                } else if (yc > hy && yc < yLim) {
                    // not broken here: the crest's lit top edge, one row, a darker row under it joining the face
                    const q = yc * w + x;
                    if (e > -0.3 || hash(sk, 6) < 0.3) { layer[q] = e > -0.15 ? WATER[9] : WATER[8]; foamed[q] = 1; }
                }
                // foam trailing behind the crest, out to sea: streaks keyed to the wave and the row, thinning out
                for (let k = 1; k <= T; k++) {
                    const y = top - k;
                    if (y <= hy) break;
                    if (y >= yLim) continue;
                    const f = 1 - k / (T + 1), dens = 0.8 * f * f * (0.35 + 0.65 * clamp01((B - thr + 0.25) / 0.45));
                    const kk = (wv * 17 + k * 11) | 0;
                    const L = 5 + (hash(kk, 41) * 15 | 0), xo = x + (hash(kk, 42) * 40 | 0);
                    const sg = (xo / L) | 0, ee = xo - sg * L;
                    if (ee >= L - 1 - (hash(sg + kk, 43) * 3 | 0)) continue;
                    if (hash(sg * 3 + kk, 44) >= dens) continue;
                    const q = y * w + x;
                    layer[q] = k <= 2 + (T >> 3) && f > 0.5 ? FOAM[1] : FOAM[0]; foamed[q] = 1;
                }
            }
        }
    }

    // Stamp one of the lodge's marks (tone codes 1-5 through pal) with its top-left at (x0, y0), rows y < yMax only.
    function stamp(st, x0, y0, pal, yMax) {
        const sw = st.w, px = st.px;
        for (let sy = 0; sy < st.h; sy++) {
            const y = y0 + sy;
            if (y <= hy || y >= yMax) continue;
            const row = y * w;
            for (let sx = 0; sx < sw; sx++) {
                const c = px[sy * sw + sx];
                if (!c) continue;
                const x = x0 + sx;
                if (x < 0 || x >= w || foamed[row + x]) continue;
                layer[row + x] = pal[c];
            }
        }
    }

    function drawMarks(ws, glint, storm, amp, shapeCx, shapeA, sb = 0) {
        const occ = 0.42 + 0.3 * glint + 0.3 * storm;
        const yMax = shoreY - 2;
        const glitW = mr * 0.9;
        for (let L = 0; L < lanes; L++) {
            const d = laneD[L], cw = laneCW[L], lh = laneH[L], top = laneTop[L], v = laneV[L];
            // in a storm the near water's marks shrink to dashes and thin out: the breakers' faces and streaks take over
            const calmN = 1 - 0.75 * sb * smooth((d - 0.15) / 0.3);
            const nMax = chainsUpTo(Math.max(9, 2 + d * 46 * (0.6 + 0.25 * amp) * calmN));
            const slots = Math.ceil(w / cw) + 1, shift = hash(L, 80) * cw;
            const occL = occ * (0.3 + 0.7 * smooth(d * 3.5)) * (0.7 + 0.3 * calmN), pal = d < 0.12 ? FAR_PX : MARK_PX;
            const zz = (ZW[laneR[L]] - 5.2) / 2.6, zz2 = zz * zz, inv = INV[laneR[L]];
            for (let j = 0; j < slots; j++) {
                const sd = L * 977 + j * 131;
                const st = ws + (hash(sd, 81) * 16 | 0), cyc = st >> 4, k = st & 15;
                const cs = (sd * 7 + cyc * 1013) | 0;
                if (hash(cs, 82) > occL) continue;
                const ch = CHAINS[hash(cs, 83) * nMax | 0];
                if (k >= ch.s.length) continue;
                const f = ch.s[k];
                const x = Math.round((j + hash(cs, 84) * 0.8) * cw - shift) + f[0];
                if (shapeA > 0 && zz2 < 1) {
                    const xw = (x - W2) * inv - shapeCx;
                    if (xw * xw / 1.9 + zz2 < 1 && hash(cs, 86) < shapeA) continue;   // the mass stills the water
                }
                const y = top + (hash(cs, 85) * lh | 0) + f[1] + Math.round(v * k);
                stamp(STAMPS[f[2]], x, y, pal, yMax);
            }
            // the moon's broken path: narrow cells of the same marks in moonlit tones, densest under the moon
            const glitR = glitW * (0.4 + d * 3.2), cwm = Math.max(3, Math.round(cw / 3));
            const nMoon = chainsUpTo(2 + d * 30);
            for (let j = -Math.ceil(glitR / cwm) - 1; j <= Math.ceil(glitR / cwm); j++) {
                const sd = L * 613 + (j + 64) * 37 + 5;
                const st = ws + (hash(sd, 91) * 16 | 0), cyc = st >> 4, k = st & 15;
                const cs = (sd * 5 + cyc * 709) | 0;
                const xc = mx + Math.round((j + hash(cs, 94)) * cwm);
                const g = 1 - Math.abs(xc - mx) / glitR;
                if (g <= 0 || hash(cs, 92) > (0.35 + 0.65 * g) * (0.65 + 0.35 * glint)) continue;
                const ch = CHAINS[hash(cs, 93) * nMoon | 0];
                if (k >= ch.s.length) continue;
                const f = ch.s[k], s = STAMPS[f[2]];
                const y = top + (hash(cs, 95) * lh | 0) + f[1] + Math.round(v * k);
                stamp(s, xc - (s.w >> 1) + f[0], y, g > 0.55 ? MOON_PX_C : MOON_PX, yMax);
            }
            // the lamp's faint streak: a short warm dash now and then in the far lanes under it
            if (d < 0.35 && hash(L * 29 + ws, 97) < 0.45) {
                const y = top + (hash(L * 31 + ws, 98) * lh | 0), x = lampX - 1 + (hash(L * 37 + ws, 99) * 3 | 0);
                if (y < yMax) { layer[y * w + x] = LAMP[0]; layer[y * w + x + 1] = d < 0.15 ? LAMP[1] : LAMP[0]; }
            }
        }
    }

    // Sky: flat bands with a checker row at each join, the moon's halo as flat rings, cloud banks as flat slabs in
    // 2 px columns drifting right to left, their upper edges lit near the moon.
    function drawSky(drift, cloud, glow, strikeX, heavy = 0) {
        const invMr2 = 1 / (mr * mr);
        const cT = 0.7 - cloud * 0.3 - 0.17 * heavy;
        const lowK = 1 - 0.55 * heavy;               // how much the low sky stays clear (less in a heavy storm)
        const moonC = 0.24 * heavy;                  // extra cloud gathered over the moon
        // is the moon's middle behind thick cloud? (then it shows only as a glow in the cloud)
        const vM = my / hy;
        const biasM = 0.06 * Math.sin(vM * 6.0 + 0.6) - 0.05 + 0.04 * vM - (0.3 * smooth((vM - 0.68) / 0.27) + 0.6 * smooth((vM - 0.8) / 0.14)) * lowK;
        const moonHid = NT[(((my * ky) | 0) & 127) * NT_W + ((((mx & ~1) + drift) * kx | 0) & NT_MASK)] + biasM - cT + moonC > 0.06;
        for (let y = 0; y < hy; y++) {
            const v = y / hy;
            const row = y * w;
            const ty = ((y * ky) | 0) & 127, tyU = (((y - 1) * ky) | 0) & 127;
            const nRow = ty * NT_W, nRowU = tyU * NT_W;
            const bias = 0.06 * Math.sin(v * 6.0 + 0.6) - 0.05 + 0.04 * v - (0.3 * smooth((v - 0.68) / 0.27) + 0.6 * smooth((v - 0.8) / 0.14)) * lowK;
            const gRow = glow > 0 ? glow * 3.4 * v * v * v : 0;
            const dy = y - my, dy2 = dy * dy, band = SKYB[y], join = SKYJ[y];
            for (let x = 0; x < w; x++) {
                const dx = x - mx, r2 = (dx * dx + dy2) * invMr2;
                const xc = x & ~1;
                const tx = ((xc * kx + drift * kx) | 0) & NT_MASK;
                const c = NT[nRow + tx] + bias - cT + (moonC > 0 && r2 < 40 ? moonC * (1 - r2 / 40) : 0);
                if (r2 < 1 && c < 0.06) {
                    // the moon: a flat pale disc with a few dark seas; a thin cloud edge dims it, thick cloud hides it
                    const spot = hash((dx + 40) >> 1, (dy + 40) >> 1) > 0.78;
                    sky[row + x] = c > -0.02 ? MOON[0] : MOON[spot ? 1 : r2 > 0.75 ? 2 : 3];
                    continue;
                }
                if (c > 0) {
                    // cloud: a dark body, lighter high up; its upper edge catches the moon, more the nearer the moon
                    const above = NT[nRowU + tx] + bias - cT;
                    // the dark body only inside a wide bank, so a small thick patch never floats on its own
                    let ci = c > 0.12 + 0.16 * heavy && (cloud < 0.4 || NT[nRow + ((tx - 10) & NT_MASK)] + bias - cT > 0.05 && NT[nRow + ((tx + 10) & NT_MASK)] + bias - cT > 0.05
                        && NT[(((y - 3) * ky) & 127) * NT_W + tx] + bias - cT > 0.03) ? 1 : 2;
                    if (above <= 0) {
                        // a lit top only where the edge runs level for a few px either side: short stepped pieces
                        if (levelAt(xc - 4 + drift, ty, bias - cT) && levelAt(xc + 6 + drift, ty, bias - cT)) ci = r2 < 60 ? 4 : 3;
                    }
                    // the moon behind thick cloud: a soft flat glow one or two tones up, smaller where the cloud is
                    // thicker, so its edge follows the cloud and not a circle
                    if (moonHid && r2 < 9) {
                        const gm = r2 * (1 + c * 9) * (0.75 + 0.5 * hash(xc >> 1, y >> 1));   // edge broken in 2 px steps
                        if (gm < 5.5) ci = Math.min(3, ci + (gm < 1 ? 2 : 1));
                    }
                    if (glow > 0 && v > 0.4) ci++;
                    sky[row + x] = CLOUD[ci > 4 ? 4 : ci];
                    continue;
                }
                let i = join >= 0 && ((x + y) & 1) ? join : band;
                // the halo: flat rings, one tone each
                i += r2 < 2.4 ? 2 : r2 < 6 ? 1 : 0;
                if (gRow > 0) { const ex = (x - strikeX) / (w * 0.22); i += Math.round(gRow * Math.exp(-ex * ex)); }
                sky[row + x] = SKY[i > 6 ? 6 : i];
            }
        }
    }

    // Is the cloud's upper edge in column sx (scene px, drift included) within one texel row of row ty? (cut = bias - cT)
    function levelAt(sx, ty, cut) {
        const t = ((sx * kx) | 0) & NT_MASK;
        const at = (r) => NT[(r & 127) * NT_W + t] + cut > 0;
        return at(ty) ? !at(ty - 1) || !at(ty - 2) : at(ty + 1);
    }

    function drawMist(tw, mist) {
        // one long, low bank lying flat on the horizon, sliding slowly; in 3 px runs, three flat tones
        const up = Math.max(2, Math.round(h * 0.022)), down = Math.max(3, Math.round(h * 0.045));
        const sl = Math.floor(tw * 1.6);
        for (let y = hy - up; y <= hy + down && y < h; y++) {
            const dyH = y - hy;
            const prof = (dyH < 0 ? 1 + dyH / (up + 1) : 1 - dyH / (down + 1)) * mist;
            if (prof < 0.02) continue;
            const row = y * w;
            const nRow = ((40 + (dyH >> 1)) & 127) * NT_W;
            for (let x = 0; x < w; x++) {
                if (y < hy && x < landW && y >= hy - LANDH[x]) continue;   // behind the headland: it is in front
                const xs = x - x % 3;
                const pm = prof * (NT[nRow + (((xs * 0.45 + sl) | 0) & NT_MASK)] * 2.6 - 0.55);
                if (pm > 0.7) layer[row + x] = MIST[2];
                else if (pm > 0.45) layer[row + x] = MIST[1];
                else if (pm > 0.22) layer[row + x] = MIST[0];
            }
        }
    }

    function drawShore(ts, ss, swell, storm, still) {
        // Each wave rears up a few rows out (a dark face under a lip of foam streaks), breaks, runs up the shingle
        // toward the viewer as a band of streaks, and drains back, leaving the stones wet. Loud music sends the wash
        // much further up. Drawn at the lodge lap's 6 steps a second.
        const reach = lapH * (0.25 + 0.5 * Math.min(1, swell) + 1.0 * storm);
        const brk = Math.max(3, Math.round(h * 0.03 * (1 + 0.9 * storm)));
        const faceH = 1 + Math.round(brk * 0.5 + 2 * storm);
        const top = Math.max(hy + 1, shoreY - brk - 4 - Math.round(6 * storm));
        // The lap keeps time with the long swell (see wavePhase): qc is the swell's cycle since its crest passed the
        // breaker row, qS the share of a cycle the crest takes from there to the edge.
        const rB = Math.min(rows - 1, Math.max(0, shoreY - brk - hy)), rS = Math.min(rows - 1, shoreY - hy);
        const midB = wavePhase(0, 0, ZW[rB], ts), midS = wavePhase(0, 0, ZW[rS], ts);
        const phB0 = midB + crestWarp(midB, storm), phS0 = midS + crestWarp(midS, storm);
        const kxB = WAVES[0][0] * WAVES[0][1] * INV[rB], kxS = WAVES[0][0] * WAVES[0][1] * INV[rS];
        const TAU = 2 * Math.PI;
        for (let x = 0; x < w; x++) {
            const xs = x - x % 3;                      // the lap moves in 3 px columns: clean steps along the edge
            const phB = phB0 + kxB * (xs - W2), phS = phS0 + kxS * (xs - W2);
            const qS = Math.min(0.5, Math.max(0.04, (phB - phS) / TAU));
            let qc = (phB - Math.PI / 2) / TAU + LAG[x] * 0.3;
            qc -= Math.floor(qc);
            const p = still ? LAG[x] : qc < qS ? 0.76 + 0.24 * qc / qS : 0.76 * (qc - qS) / (1 - qS);
            const wa = p < 0.18 ? smooth(p / 0.18) : 1 - smooth((p - 0.18) / 0.82);
            const edge = Math.round(shoreY + EDGE[x] + wa * reach);
            const wetEdge = shoreY + EDGE[x] + reach * 1.02;
            const foamN = Math.round(1.2 + 3.5 * (p < 0.18 ? wa : wa * wa));
            const bq = p > 0.76 ? (p - 0.76) / 0.24 : -1;
            const lipY = bq >= 0 ? Math.round(shoreY + EDGE[x] - brk * (1 - bq) - 1) : -99;
            const grow = bq >= 0 ? smooth(bq * 3.5) * smooth((1 - bq) * 6) : 0;
            // the lip in pieces of irregular length (LIP table), each on or off as a whole; the row under it shorter
            const li = (x + 2 * ss) & 1023, lseg = LIP_ID[li], le = LIP_E[li], lL = LIP_L[li];
            const lipOn = grow > 0.02 && lseg >= 0 && hash(lseg, 7) < 0.3 + 0.65 * grow;
            const lipLow = lipOn && hash(lseg, 8) < 0.35 + 0.5 * grow && le >= LIP_IN[li] && le < lL - LIP_IN[li + 1024];
            const faceN = Math.round(faceH * grow);
            // in a storm a piece of the lip piles up into a clump a few rows high, each piece its own height: highest
            // in its middle, low at its ends, the top ragged in 2 px steps that ride with the lip
            // across the lip's own gaps, its height from smooth noise and a ragged top in 2 px steps, so it heaps in
            // uneven clumps of 10-30 px and dips or breaks where the noise is low
            let lipH = lipOn ? 1 : 0;
            if (storm > 0 && grow > 0.02) {
                const hc = storm * grow * (8 * LIPN[li] - 2.2) + (hash(li >> 1, 15) - 0.5) * 2.2 * storm;
                if (hc >= 0.6) lipH = 1 + Math.round(hc);
            }
            const moonX = x > mx ? x - mx : mx - x;
            const moonDeep = (h - edge) / 3;
            for (let y = top; y < h; y++) {
                const q = y * w + x, dy = y - edge;
                if (dy < -foamN) {
                    const m = lipY - 1 - y;          // rows above the lip's first row (storm clumps only)
                    if ((lipOn && (y === lipY - 1 || (y === lipY && lipLow))) || (lipH > 1 && m >= 0 && m < lipH)) {
                        if (m > 0 || !lipOn) {
                            // a storm clump: piled streaks of uneven length, a dark gap between some, dim at the ends
                            const xs2 = li + (hash(m, 16) * 8 | 0), sL = 3 + (hash(m * 5, 17) * 5 | 0);
                            const sg2 = (xs2 / sL) | 0, e2 = xs2 - sg2 * sL;
                            const endP = lipH < 3;
                            layer[q] = m === lipH - 1 ? FOAM[endP ? 0 : 2]
                                : e2 === sL - 1 && hash(sg2, m + 18) < 0.45 ? GAP
                                : FOAM[endP || hash(sg2 * 7 + m, 19) < 0.5 ? 1 : 2];
                        } else {
                            layer[q] = le === 0 || le === lL - 1 ? FOAM[0] : y < lipY ? FOAM[grow > 0.6 ? 2 : 1] : FOAM[1];
                        }
                    } else if (faceN > 0 && y > lipY && y <= lipY + faceN) {
                        layer[q] = WATER[y - lipY <= (faceN + 1) >> 1 ? 0 : 2];   // the face: two flat darks
                    } else if (dy > -foamN - 3) {
                        // the shallows: flat, with a light dash now and then
                        layer[q] = hash(((x + 3 * ss) >> 2), y * 3 + 1) < 0.18 ? WATER[8] : WATER[6];
                    }
                    continue;
                }
                if (dy < 0) {
                    // the wash: foam streaks, lit at its front, the dark between them
                    const f = (dy + foamN) / foamN;
                    const sl = 3 + (hash(y, 31 + ss) * 6 | 0), xo = x + (hash(y + 7, ss) * 16 | 0);
                    const sg = (xo / sl) | 0, e = xo - sg * sl;
                    const on = hash(sg, y * 13 + ss) < 0.35 + 0.6 * f;
                    layer[q] = on ? (e === 0 ? FOAM[0] : f > 0.6 ? FOAM[2] : FOAM[1]) : GAP;
                    continue;
                }
                // the shingle: flat bands, wet above the wash line, darker low down; 2 px pebbles, the odd wet glint
                const wet = y < wetEdge;
                const pb = hash(x >> 1, y);
                let i = wet ? 2 : 3;
                if (y > h - (h - shoreY) * 0.4) i = 2;
                if (pb > 0.94) i += 1; else if (pb < 0.05) i -= 1;
                if (wet && pb > 0.985) i = 5;
                if (moonX < mr * 3 && dy < moonDeep) {
                    // the moon on the wet sand: brightest at the lip, narrowing downward, in 2 px dashes
                    const u = dy / moonDeep;
                    const g = 1 - moonX / (mr * (1.1 + 1.9 * (1 - u)) * (0.65 + 0.35 * hash(y, 61)));
                    if (g > 0 && pb > 1 - (1 - u) * Math.min(1, g * 1.8) * 0.55) i = 5;
                }
                layer[q] = SHORE[i < 0 ? 0 : i];
            }
        }
    }

    function drawRain(t, rain, storm) {
        // three depths share one slant, steeper with the storm: far drops are dots, mid ones short dashes, near ones
        // long streaks, each a solid tone; gusts sweep denser sheets across the view; rings are short flat dashes
        const slant = 0.14 + 0.5 * storm;
        const xSpan = w + h * slant;
        // a loud storm brings up to twice the drops (the same drops, more of them, so it builds without a jump)
        const nDrops = Math.round(drops * (1 + 1.1 * smooth((storm - 0.3) / 0.6)));
        for (let i = 0; i < nDrops; i++) {
            const gate = hash(i, 11);
            if (gate > rain) continue;
            const lh = hash(i, 16);
            const layerN = lh < 0.5 ? 0 : lh < 0.83 ? 1 : 2;
            const speed = (0.7 + layerN * 0.65) * h * (1 + 0.35 * storm);
            const len = layerN === 0 ? 1 + (storm > 0.5 ? 1 : 0) : layerN === 1 ? 3 + Math.round(storm * 2) : 7 + Math.round(storm * 6);
            const land = hy + 2 + (h - hy - 2) * (layerN === 0 ? 0.3 * hash(i, 12) : layerN === 1 ? 0.2 + 0.4 * hash(i, 12) : 0.45 + 0.5 * hash(i, 12));
            const fall = (land + len) / speed;
            const ringT = 0.35 + 0.15 * layerN;
            const cyc = fall + ringT + 0.4 * hash(i, 13);
            const tt = t + hash(i, 14) * 37;
            const ph = tt % cyc;
            const cycN = Math.floor(tt / cyc);
            const xb = hash(i * 7 + cycN, 15) * xSpan;
            const gust = 0.55 + 0.45 * sinL(xb * 0.011 - t * 0.35);
            if (gate > rain * (0.6 + 0.6 * gust)) continue;
            if (ph < fall) {
                const yh = ph * speed - len, col = RAIN[layerN];
                for (let k = 0; k < len; k++) {
                    const yy = (yh + k) | 0, xx = (xb - yy * slant) | 0;
                    if (yy < 0 || yy >= h || xx < 0 || xx >= w || yy > land) continue;
                    buf[yy * w + xx] = col;
                }
            } else if (ph < fall + ringT) {
                const yy = land | 0;
                if (yy >= h || yy >= shoreY - 3) continue;
                const k = (ph - fall) / ringT, xx = (xb - land * slant) | 0;
                const d = (yy - hy) / rows;
                const rr = Math.round(1 + k * (1 + layerN) * (0.5 + 1.5 * d));
                const col = k < 0.5 ? WATER[9] : WATER[8];
                for (let q = -rr; q <= rr; q++) {
                    if (q > -rr && q < rr && rr > 1) continue;   // a broken ring: its two ends, and a dash above
                    const px_ = xx + q;
                    if (px_ >= 0 && px_ < w) buf[yy * w + px_] = col;
                }
                if (rr >= 2 && yy - 1 > hy) {
                    for (let q = -(rr >> 1); q <= rr >> 1; q++) { const px_ = xx + q; if (px_ >= 0 && px_ < w) buf[(yy - 1) * w + px_] = WATER[7]; }
                }
            }
        }
    }

    // How many rows of a head the swell in front of it hides: the long swell's height there, scaled by depth and storm.
    function crestCover(cx, r, amp, t, d, storm) {
        const inv = INV[r], zw = ZW[r], xr = cx - W2;
        const mid = wavePhase(0, 0, zw, t);
        const p0 = mid + WAVES[0][0] * WAVES[0][1] * xr * inv + crestWarp(mid, storm);
        const p1 = wavePhase(1, xr * inv, zw, t);
        const hn = (Math.sin(p0) * WAVES[0][4] + Math.sin(p1) * WAVES[1][4] * 0.6) / (WAVES[0][4] + WAVES[1][4] * 0.6);
        return Math.round((hn > 0 ? hn : 0) * (1 + 16 * d) * (0.2 + 0.25 * Math.min(1, amp) + 0.8 * storm));
    }

    function drawHeads(tMs, lv, still, amp, t, storm) {
        let n;
        if (still) {
            // reduced motion: one far head held in the moon's path while the mood shows it
            if (!(lv.head > 0.02)) return;
            const o = HEADS_OUT[0];
            o.x = -1; o.d = 0.06; o.k = lv.head > 0.5 ? 1 : 0; o.near = 0; o.ms = HEAD_RISE + 1000; o.seed = 0;
            if (!o.k) return;
            n = 1;
        } else {
            n = headsAt(tMs, HEADS_OUT);
        }
        for (let i = 0; i < n; i++) {
            const o = HEADS_OUT[i];
            const cx = o.x < 0 ? mx + Math.round((hash(o.seed, 3) - 0.5) * mr) : Math.round(o.x * w);
            const r = Math.min(rows - 1, Math.round(o.d * rows));
            const wl = hy + r;                                     // the head holds still; the sea moves round it
            const cover = still ? 0 : crestCover(cx, r, amp, t, o.d, storm);
            const surf = wl - cover;
            const eyes = o.ms > HEAD_RISE * 0.85 && o.ms < HEAD_RISE + HEAD_HOLD + HEAD_SINK * 0.15;
            const hd = o.near ? NEAR_HEAD : FAR_HEADS[o.d > 0.16 ? 1 : 0];
            const above = o.near ? NEAR_WL : hd.h;
            const top = wl - Math.round(above * o.k);
            if (o.near) drawUnder(cx, surf, wl, top, o.k);
            drawHead(hd, cx - (hd.w >> 1), top, surf, eyes);
            // a broken ring of disturbed water round the neck: short dashes on the surface in front of it
            const hw = hd.w >> 1;
            if (o.k > 0.35 && surf > hy && surf + 1 < h) {
                const rw = hw + 1 + (o.near ? 3 : o.d > 0.16 ? 2 : 1);
                const tick = (t * 0.7) | 0;
                for (let x = cx - rw; x <= cx + rw; x++) {
                    if (x < 0 || x >= w) continue;
                    const ax = x > cx ? x - cx : cx - x;
                    if (hash((x + tick) >> 1, o.seed + 17) > 0.6 * o.k + 0.15) continue;
                    if (ax > hw) buf[(surf - 1) * w + x] = WATER[o.near ? 9 : 8];
                    if (ax < rw - 1) buf[(surf + 1) * w + x] = WATER[o.near ? 9 : 8];
                }
            }
        }
    }

    function drawHead(hd, x0, top, surf, eyes) {
        for (let sy = 0; sy < hd.h; sy++) {
            const y = top + sy;
            if (y >= surf) break;
            if (y < 0) continue;
            for (let sx = 0; sx < hd.w; sx++) {
                const c = hd.px[sy * hd.w + sx];
                if (c === 255) continue;
                const x = x0 + sx;
                if (x < 0 || x >= w) continue;
                buf[y * w + x] = c >= 10 ? (eyes ? EYE[hd === NEAR_HEAD ? (c === 10 ? 2 : 1) : 1] : HEAD[1]) : HEAD[c];
            }
        }
    }

    // The near head's shoulders as a dark mass seen through the water: solid near the surface, a checker row below,
    // gone deeper down.
    function drawUnder(cx, surf, wl, top, k) {
        for (let y = Math.max(surf, hy + 1); y < wl + 9 && y < h; y++) {
            const dk = k * 0.6 * (1 - (y - surf) / 10);
            if (dk <= 0.12) break;
            const hw = 15 + Math.round((y - wl + 2) * 1.6);
            for (let x = cx - hw; x <= cx + hw; x++) {
                if (x < 0 || x >= w) continue;
                if (dk > 0.3 || ((x + y) & 1)) buf[y * w + x] = WATER[1];
            }
        }
    }

    return { w, h, buf, hy, render, moon: { x: mx, y: my, r: mr } };
}


/** Smooth 1-D value noise 0..1 (for shapes fixed at build time, not per frame). */
function valueNoise(x, seed, period = 0) {
    const i = Math.floor(x), f = x - i, j = period > 0 && i + 1 >= period ? i + 1 - period : i + 1;
    return hash(i, seed) + (hash(j, seed) - hash(i, seed)) * smooth(f);
}
