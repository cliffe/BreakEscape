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
        swell: builtInSwell(0), glint: 0.15, rain: 0.06, cloud: 0.3, mist: 0.5, loud: 0, slowLoud: 0, storm: 0,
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
    const rainMusic = 0.02 + 0.98 * smooth((lN - 0.32) / 0.58);
    const rainT = drizzle + (rainMusic - drizzle) * L;
    s.rain = ease(s.rain, rainT, dt, rainT > s.rain ? 2000 : 3200);
    s.loud = ease(s.loud, lN * L, dt, lN * L > s.loud ? 300 : 1500);
    s.slowLoud = ease(s.slowLoud, s.loud, dt, 8000);
    // Storm: how loud the passage is, eased over seconds so the sea breathes with the music and never beats with it.
    // It drives the big rolling swell, the spindrift, the rain's slant and how far the wash runs up the shingle.
    const stormT = smooth((lN - 0.42) / 0.4) * L;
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

/** 0xRRGGBB as an ImageData pixel (little-endian 0xAABBGGRR). */
export function px32(rgb) {
    return (0xff000000 | ((rgb & 0xff) << 16) | (rgb & 0xff00) | ((rgb >> 16) & 0xff)) >>> 0;
}
// Sea, dark to light: slate blue-green of the quay picture's water, then crest, moonlit crest, foam
export const SEA_RAMP = [0x04070a, 0x070c11, 0x0a1117, 0x0d161d, 0x111b23, 0x151f28, 0x19252e, 0x1e2c35, 0x26363f,
    0x31434b, 0x45585e, 0x63777a, 0x93a5a4, 0xc9d4d0].map(px32);
// Sky, dark to light: night blue, then horizon haze
export const SKY_RAMP = [0x04060a, 0x06090e, 0x080c13, 0x0b1018, 0x0e141d, 0x111823, 0x151d29, 0x1a2330, 0x212b38,
    0x293442, 0x323e4c].map(px32);
const MOON = [0x6e7468, 0x8d9284, 0xadb09f, 0xcfcfbb].map(px32);
const CLOUD = [0x05080c, 0x080c12, 0x0c1118, 0x121923, 0x1d2734, 0x2f3c49, 0x46525c].map(px32);
const MIST = [0x26313c, 0x34404b, 0x45515b, 0x58636b].map(px32);
const LAND = [0x020305, 0x05070b, 0x0b0f15].map(px32);
const LAMP = [0x4a3418, 0x9a6a2c, 0xe0aa58].map(px32);
const SHORE = [0x040508, 0x07090d, 0x0b0e13, 0x10141a, 0x171d24, 0x232c35].map(px32);
const STAR = px32(0x8a96a0), STAR_DIM = px32(0x3e4854);
const EYE = [0x5a6236, 0x9aa25c, 0xd0cc84].map(px32);   // a sickly pale yellow, never white
const HEAD = [0x020406, 0x070c10, 0x0e161c, 0x18242b, 0x2a3a40].map(px32);
const RAIN_RGB = [0x5a6874, 0x7a8a96, 0xa2b0b8];

const BAYER = new Float32Array([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16));
const LUT_N = 4096, LUT_MASK = LUT_N - 1, LUT_K = LUT_N / (2 * Math.PI);
const SIN = new Float32Array(LUT_N);
for (let i = 0; i < LUT_N; i++) SIN[i] = Math.sin(i / LUT_K);
const sinL = (p) => SIN[(p * LUT_K | 0) & LUT_MASK];
const QUARTER = LUT_N >> 2;            // cosine is the sine a quarter of the table on

// Swell trains: wavenumber, direction (x, z), angular speed (rad/s), share of the swell. The long one rolls straight
// in (the near swell); the shorter ones cross it (the far sea's texture).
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

// A tileable fractal value-noise sheet (clouds, mist), built on first use: wide cells across, few down, so the banks
// it makes are long and flat with ragged edges from the fine octaves.
const NT_W = 1024, NT_H = 128, NT_MASK = NT_W - 1;
let NOISE = null;
function noiseTex() {
    if (NOISE) return NOISE;
    NOISE = new Float32Array(NT_W * NT_H);
    const OCT = [[10, 2, 0.5], [24, 4, 0.26], [56, 9, 0.14], [128, 18, 0.07], [256, 36, 0.035]];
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

// Two tileable noise sheets for storm foam, square cells so a clump is as tall as it is wide whatever the depth:
// FOAM_C the clumps (cells ~1/16 of the sheet, finer octaves rag their edges), FOAM_H the lace (small holes).
const FT_N = 256, FT_MASK = FT_N - 1;
let FOAM_C = null, FOAM_H = null;
function foamTex() {
    if (FOAM_C) return;
    const sheet = (oct, seed) => {
        const out = new Float32Array(FT_N * FT_N);
        let tot = 0;
        for (const o of oct) tot += o[1];
        for (let o = 0; o < oct.length; o++) {
            const [c, wt] = oct[o];
            for (let y = 0; y < FT_N; y++) {
                const fy = y * c / FT_N, iy = Math.floor(fy), sy = smooth(fy - iy), j0 = iy % c, j1 = (iy + 1) % c;
                for (let x = 0; x < FT_N; x++) {
                    const fx = x * c / FT_N, ix = Math.floor(fx), sx = smooth(fx - ix), i0 = ix % c, i1 = (ix + 1) % c;
                    const a = hash(i0 * 257 + j0, seed + o), b = hash(i1 * 257 + j0, seed + o);
                    const cc = hash(i0 * 257 + j1, seed + o), d = hash(i1 * 257 + j1, seed + o);
                    const top = a + (b - a) * sx, bot = cc + (d - cc) * sx;
                    out[y * FT_N + x] += (top + (bot - top) * sy) * wt / tot;
                }
            }
        }
        return out;
    };
    FOAM_C = sheet([[16, 0.5], [32, 0.3], [64, 0.2]], 90);
    FOAM_H = sheet([[64, 0.6], [128, 0.4]], 95);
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

/**
 * A renderer for a w x h scene (scene px). render(tMs, lv) draws a frame into .buf and returns it. target: a w * h
 * Uint32Array to draw into (the view passes its ImageData's own pixels, so a frame is not copied).
 * lv: { swell, glint, rain, cloud, mist, head, storm, strikeMs, strikeN, shapeMs, still } (levelsOf gives all but
 * still: reduced motion, the sea frozen and no falling rain; creatures: false leaves the water empty). The near head is drawn from NEAR_MAP.
 */
export function createSeaRenderer(w, h, target = null) {
    w = Math.max(16, w | 0); h = Math.max(16, h | 0);
    const NT = noiseTex();
    const buf = target?.length === w * h ? target : new Uint32Array(w * h);
    const hy = Math.round(h * 0.5);                  // horizon row
    const shoreY = h - Math.max(8, Math.round(h * 0.17));   // the water's edge with the wash drawn back
    const mx = Math.round(w * 0.79), my = Math.round(hy * 0.4), mr = Math.max(5, Math.round(h * 0.045));
    // per sea row: depth d (0 far, 1 near) and the lateral scale
    const rows = h - hy;
    const D = new Float32Array(rows), INV = new Float32Array(rows), ZW = new Float32Array(rows), FADE = new Float32Array(rows);

    for (let r = 0; r < rows; r++) {
        const d = (r + 1) / rows;
        D[r] = d;
        INV[r] = 1 / (d * h);
        ZW[r] = 1 / (d + 0.03);
        FADE[r] = smooth(d * 6);                      // fine waves fade out toward the horizon (no shimmer)
    }
    foamTex();
    // foam texels per scene px: one scale for the whole sea. A scale that changed row by row would shear the texture
    // sideways (by x times the change), which is what combed the old foam into slanted slabs
    const fsc = 1.1 * 220 / Math.max(160, Math.min(w, 2.2 * h));
    // clouds: texture rows per sky row, texels per scene px
    const kx = NT_W / (w * 4.2), ky = 124 / hy;   // the coarse cells are ~4 times wider than tall: flat banks
    // the headland on the left: a stepped ridge, highest near its seaward end, a dark tower and one lit window
    const landW = Math.round(w * 0.24);
    const LANDH = new Int16Array(w);
    for (let x = 0; x < w; x++) {
        if (x >= landW) { LANDH[x] = 0; continue; }
        const u = x / landW;
        const ridge = (0.55 + 0.45 * Math.sin(u * 2.4 + 0.3)) * (1 - smooth((u - 0.7) / 0.3)) + 0.12 * hash(x >> 2, 77);
        LANDH[x] = Math.max(0, Math.round(ridge * h * 0.055));
    }
    const towerX = Math.round(landW * 0.34);
    const lampX = Math.round(landW * 0.62);
    // the shore line's resting shape per column (two octaves of value noise), and each column's lap phase lag
    const EDGE = new Float32Array(w), LAG = new Float32Array(w);
    for (let x = 0; x < w; x++) {
        const n1 = valueNoise(x / 23, 41), n2 = valueNoise(x / 7, 43);
        EDGE[x] = (n1 - 0.5) * 3.2 + (n2 - 0.5) * 1.2;
        LAG[x] = valueNoise(x / 60, 47) * 0.15;
    }
    // where along its length a storm crest is white: smooth noise in two sizes, read at a different place for each wave
    const BREAK = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) BREAK[i] = valueNoise(i / 64, 51) * 0.7 + valueNoise(i / 16, 53) * 0.3;
    const stars = Math.round(w * hy / 700);
    const drops = Math.round(w * 1.5);
    const W2 = w / 2;
    const sky = new Uint32Array(w * hy);             // the last sky drawn, and what it was drawn from
    let skyDrift = NaN, skyCover = NaN, skyGlow = NaN, skyStrikeX = NaN;
    const HEADS_OUT = Array.from({ length: 8 }, () => ({ x: 0, d: 0, k: 0, near: 0, ms: 0, seed: 0 }));
    const lapH = h * 0.075;

    function mixPx(dst, rgb, a) {
        const r0 = dst & 0xff, g0 = (dst >> 8) & 0xff, b0 = (dst >> 16) & 0xff;
        const r = r0 + (((rgb >> 16) & 0xff) - r0) * a, g = g0 + (((rgb >> 8) & 0xff) - g0) * a, b = b0 + ((rgb & 0xff) - b0) * a;
        return (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
    }

    function render(tMs, lv) {
        const still = !!lv.still;
        const t = still ? 0 : (tMs || 0) / 1000;
        const swell = num01(lv.swell / 1.5) * 1.5, glint = num01(lv.glint), rain = num01(lv.rain);
        const cloud = num01(lv.cloud), mist = num01(lv.mist), storm = still ? 0 : num01(lv.storm);
        const glow = still ? 0 : strikeGlow(lv.strikeMs);
        const strikeX = w * (0.18 + 0.64 * hash(lv.strikeN | 0, 5));
        const creatures = lv.creatures !== false;
        const shapeK = creatures && lv.shapeMs >= 0 && !still ? lv.shapeMs / SHAPE_MS : -1;

        // ---- sky: it changes slowly, so it is drawn a few times a second (each frame in a strike) and copied otherwise
        const drift = Math.floor(t * 3.6) / 4;                   // 0.9 texels a second (about 2.5 scene px), by quarters
        const cover = Math.round(cloud * 200) / 200;
        const sx0 = glow > 0 ? strikeX : 0;
        if (drift !== skyDrift || cover !== skyCover || glow !== skyGlow || sx0 !== skyStrikeX) {
            drawSky(drift, cover, glow, sx0);
            skyDrift = drift; skyCover = cover; skyGlow = glow; skyStrikeX = sx0;
        }
        buf.set(sky);
        // stars where the sky is clear, fewer as cloud thickens; each twinkles on its own slow beat
        for (let i = 0; i < stars; i++) {
            if (hash(i, 3) < cloud * 0.8) continue;
            const sx = hash(i, 1) * w | 0, sy = hash(i, 2) * hy * 0.75 | 0;
            const p = sy * w + sx;
            if (buf[p] !== SKY_RAMP[0] && buf[p] !== SKY_RAMP[1] && buf[p] !== SKY_RAMP[2] && buf[p] !== SKY_RAMP[3]) continue;
            if (sinL(t * (0.4 + 0.6 * hash(i, 4)) + i) > -0.7) buf[p] = hash(i, 4) > 0.7 ? STAR : STAR_DIM;
        }
        // the headland, its dark tower, and one warm window low down
        for (let x = 0; x < landW; x++) {
            const top = hy - LANDH[x];
            for (let y = Math.max(0, top); y < hy; y++) buf[y * w + x] = LAND[y === top && hash(x, 3) > 0.6 ? 2 : 0];
        }
        {
            const th = Math.round(h * 0.05), top = hy - LANDH[towerX] - th;
            for (let y = top; y < hy - LANDH[towerX]; y++) for (let x = towerX; x < towerX + 3; x++) buf[y * w + x] = LAND[1];
            for (let x = towerX - 1; x < towerX + 4; x++) buf[top * w + x] = LAND[1];
            buf[(top - 1) * w + towerX + 1] = LAND[1];
            const ly = hy - 2 - Math.round(LANDH[lampX] * 0.3);
            const flick = sinL(t * 1.7) + sinL(t * 4.3 + 1) * 0.4 > 1.2 ? 1 : 2;   // a lamp, now and then guttering
            buf[ly * w + lampX] = LAMP[flick];
            buf[ly * w + lampX + 1] = LAMP[1];
        }

        // ---- sea
        const amp = 0.3 + swell * 0.95 + storm * 0.6;
        const chop = 0.5 + glint * 0.6 + storm * 0.3;
        const glitW = mr * 0.9;
        let shapeCx = 0;
        if (shapeK >= 0) shapeCx = 3.6 - 5.4 * shapeK;   // right to left, through the moon's path
        const shapeA = shapeK >= 0 ? smooth(shapeK * 4) * smooth((1 - shapeK) * 4) : 0;
        const ta = (t * 1.3) | 0;               // the moon path's slow re-sparkle tick
        const crestF = 0.55 - 0.1 * storm, crestLo = -0.35 - 0.15 * storm;
        // a big or stormy swell leans toward the shore: its crest comes forward over a short, steep, dark front face
        // and the back runs long and gentle out to sea. None on a quiet sea, so its look is as it was.
        const lean = clamp01((storm + (swell > 0.6 ? (swell - 0.6) * 0.8 : 0) - 0.03) / 0.97);
        const skew = 0.6 * lean * LUT_K, faceK = 2.6 * lean;
        let cycPrev = NaN;                                  // the long swell's phase mid-screen on the row above
        const fDrift = t * 1.6, fBoil = (t * 3) | 0;       // the foam slides a little along the crest and seethes
        for (let r = 0; r < rows; r++) {
            const y = hy + r, row = y * w, d = D[r], inv = INV[r], zw = ZW[r], fade = FADE[r], by = (y & 3) * 4;
            const base = 7.0 - 3.6 * smooth(d * 2.2) - 0.5 * d;    // the far sea holds the sky's light
            const contrast = (0.75 + 1.1 * amp) * (0.3 + 0.7 * smooth(d * 3));
            const near = smooth((d - 0.12) / 0.45);
            const x0 = -W2;
            // the three trains' phases, counted in sine table entries
            let p0 = wavePhase(0, x0 * inv, zw, t) * LUT_K;
            let p1 = wavePhase(1, x0 * inv, zw, t) * LUT_K;
            let p2 = wavePhase(2, x0 * inv, zw, t) * LUT_K;
            const mid = wavePhase(0, 0, zw, t);
            p0 += crestWarp(mid, storm) * LUT_K;
            // how far along the crest noise a pixel reads: longer pieces of crest near, shorter far off
            const breakStep = 0.55 + 1.1 * (1 - d), gap = 0.45 * storm;
            const s0 = WAVES[0][0] * WAVES[0][1] * inv * LUT_K, s1 = WAVES[1][0] * WAVES[1][1] * inv * LUT_K, s2 = WAVES[2][0] * WAVES[2][1] * inv * LUT_K;
            const a0 = amp * WAVES[0][4], a1 = amp * WAVES[1][4] * (0.4 + 0.6 * fade), a2 = chop * WAVES[2][4] * fade;
            const crestHi = a0 * crestF, crestB = 0.9 * (0.25 + 0.75 * near) * (0.4 + 0.6 * amp);
            // broken surf on the crests: how much there is (storm, or a big swell) and how far down the back it runs
            const foamK = (storm * (0.3 + 0.7 * near) + (swell > 0.6 ? (swell - 0.6) * 0.9 : 0) * near) * (0.35 + 0.65 * fade);
            const fFront = 0.025 + 0.02 * storm, fBack = 0.06 + 0.2 * storm * (0.3 + 0.7 * near);
            // scene rows per cycle of the long swell here, measured mid-screen (the storm's bunching included), so
            // the foam texture is read at one texel a row whatever the perspective
            const cycMid = (p0 + s0 * W2) / LUT_N, dcy = cycPrev - cycMid;
            cycPrev = cycMid;
            const rowC = dcy > 1e-5 ? 1 / dcy : 1e5;
            // the foam band in rows: thin in front of the crest line, longer down the back, but never wider than a
            // few rows near the shore, where one cycle of the swell spans hundreds of rows (a band set in phase there
            // became a slab, its edges set by the slow sideways change of phase: straight and slanted)
            const fF = Math.min(fFront * rowC, 1 + h * 0.008), fB = Math.min(fBack * rowC, 2 + h * (0.025 + 0.05 * storm * near));
            const glintOdds = glint * 0.2 * (0.3 + d);
            const glitR = glitW * (0.6 + d * 5);
            // the shape: a long dark mass under the far-middle sea that flattens the swell above it
            const zz = (zw - 5.2) / 2.6, zz2 = zz * zz;
            const shapeRow = shapeA > 0 && zz2 < 1;
            const lampRow = r < rows * 0.35;
            for (let x = 0; x < w; x++, p0 += s0, p1 += s1, p2 += s2) {
                // slope toward the viewer lights a face; the height finds the crests
                const i0 = p0 | 0, i1 = p1 | 0, i2 = p2 | 0;
                const c0 = SIN[(i0 + QUARTER) & LUT_MASK];
                // the leaning profile: phase + skew * (sin - 1), the same at the crest, quicker through the front
                const j0 = skew > 0 ? i0 + ((SIN[i0 & LUT_MASK] - 1) * skew | 0) : i0;
                const h0 = SIN[j0 & LUT_MASK];
                const slope = a0 * SIN[(j0 + QUARTER) & LUT_MASK] + a1 * SIN[(i1 + QUARTER) & LUT_MASK] + a2 * SIN[(i2 + QUARTER) & LUT_MASK];
                const ht = a0 * h0 + a1 * SIN[i1 & LUT_MASK] + a2 * SIN[i2 & LUT_MASK];
                const th = BAYER[by + (x & 3)];
                let calm = 1, mask = 0;
                if (shapeRow) {
                    const xw = (x - W2) * inv - shapeCx;
                    const e = xw * xw / 1.9 + zz2;
                    if (e < 1) { mask = shapeA * (1 - e * e); calm = 1 - mask * 0.85; }
                }
                let v = base + (slope * contrast * 0.6 + ht * 0.3) * calm - mask * 2.4;
                // the long swell's crest line catches the light as it rolls in; in a storm the crests are broad and white
                // which wave this pixel is on, from its own phase (the crest is at 0.25 of a cycle), and how far behind
                // its crest it lies: dq > 0 is up the screen, down the wave's back
                const cyc = p0 / LUT_N - 0.25, wv = Math.floor(cyc + 0.5), dq = cyc - wv;
                const onCrest = a0 * h0 > crestHi && c0 > crestLo && c0 < 0.6 && BREAK[(wv * 397 + 4096 * 1024 + x * breakStep) & 1023] >= gap;
                if (crestB > 0 && onCrest) v += crestB * calm;
                // the front face, just in front of (below) the crest line: in shadow, darkest a little under the lip
                if (faceK > 0 && dq < -0.02 && dq > -0.34) {
                    const u = (-dq - 0.02) / 0.32;
                    v -= faceK * (0.3 + 0.7 * near) * (u < 0.25 ? u * 4 : (1 - u) * 1.333) * calm;
                }
                if (glow > 0 && d < 0.35) { const ex = (x - strikeX) / (w * 0.25); v += glow * 2 * Math.exp(-ex * ex) * (1 - d * 2.8); }
                // the moon's broken path: light on the faces that tilt toward it, re-sparkling slowly
                const gx = x > mx ? x - mx : mx - x;
                if (gx < glitR && mask < 0.2) {
                    const g = 1 - gx / glitR;
                    if (slope > 0.5 - g * 0.5 - 0.15 * (1 - d) && hash(x >> 1, y * 3 + ta + (hash(x >> 1, y) * 4 | 0)) < 0.35 + g * 0.65) v += 2.2 + 3 * g * (1 - d * 0.6);
                } else if (lampRow && x >= lampX - 1 && x <= lampX + 2 && slope > 0.2 && hash(x, y + ta) < 0.4) {
                    v += 1.2;   // the lamp's faint streak
                }
                let i = v + th - 0.5 | 0;
                if (mask < 0.2) {
                    // broken surf: ragged clumps riding each crest, thickest on the crest line, thinning down the back,
                    // lacy with holes; the texture is read in rows from the crest, so it rides the wave and is never
                    // stretched by the perspective
                    let foam = 0;
                    const rfc = dq * rowC;                          // rows above the crest line
                    if (foamK > 0.01 && rfc > -fF && rfc < fB) {
                        const prof = rfc < 0 ? 1 + rfc / fF : 1 - rfc / fB;
                        // texels across and up from the crest; read turned by about 37 degrees and nudged by the lace
                        // sheet, so the value noise's square cells never show as straight edges
                        const fx = x * fsc + wv * 97 + fDrift, fy = wv * 53 - rfc * fsc;
                        // the lace is read stretched along the crest (streaks, not pickets) and bites inside the
                        // clump more than at its thin back edge, where narrow holes stood up as a comb of wisps
                        const ho = FOAM_H[(((fy * 4 + fBoil) & FT_MASK) * FT_N) + (((fx * 1.4) | 0) & FT_MASK)];
                        const wx = ho * 5;
                        const cl = FOAM_C[(((fy * 0.8 - fx * 0.6 + wx) | 0) & FT_MASK) * FT_N + (((fx * 0.8 + fy * 0.6 + wx) | 0) & FT_MASK)];
                        foam = prof * foamK * (cl * 3.2 - 1.05) * (1.15 - 0.5 * rfc / fB) - (ho - 0.45) * 1.1 * (0.35 + prof * 0.6);
                        foam += (hash(x, y) - 0.5) * 0.18;
                    }
                    if (foam > 0.62) i = foam > 1.05 ? 13 : foam > 0.8 ? 12 : 11;
                    else if (foam > 0.42) i = i < 10 ? 10 : i + 1;
                    else if (ht > 0.8 * amp && hash(x, y * 7 + ((t * 4 + hash(x, y) * 9) | 0)) < glintOdds) i += 4;
                }
                buf[row + x] = SEA_RAMP[i > 13 ? 13 : i < 0 ? 0 : i];
            }
        }
        drawMist(t, mist);
        drawShore(t, swell, storm, still);

        // ---- Deep Ones
        if (creatures) drawHeads(tMs, lv, still, amp, t, storm);

        // ---- rain: three depths on one slant; rings where drops meet the water
        if (rain > 0.005 && !still) drawRain(t, rain, storm);
        return buf;
    }

    // Sky, with ragged cloud banks drifting slowly right to left, their edges lit near the moon.
    function drawSky(drift, cloud, glow, strikeX) {
        const invMr2 = 1 / (mr * mr);
        const cT = 0.7 - cloud * 0.3;                            // cover: the threshold the noise must clear
        for (let y = 0; y < hy; y++) {
            const v = y / hy;
            const base = 0.7 + 4.2 * v * v * v + 0.8 * v;
            const row = y * w, by = (y & 3) * 4;
            const ty = ((y * ky) | 0) & 127, tyU = (((y - 2) * ky) | 0) & 127;
            const nRow = ty * NT_W, nRowU = tyU * NT_W;
            // banks thin out toward the zenith and just above the horizon haze
            // (and none sits on the horizon itself, where a dark bank would read as land)
            const bias = 0.06 * Math.sin(v * 6.0 + 0.6) - 0.05 + 0.04 * v - 0.3 * smooth((v - 0.68) / 0.27) - 0.6 * smooth((v - 0.8) / 0.14);
            const gRow = glow > 0 ? glow * 3.4 * v * v * v : 0;
            const dy = y - my, dy2 = dy * dy;
            for (let x = 0; x < w; x++) {
                const dx = x - mx, r2 = (dx * dx + dy2) * invMr2;
                const th = BAYER[by + (x & 3)];
                const tx = ((x * kx + drift) | 0) & NT_MASK;
                const c = NT[nRow + tx] + bias - cT;
                if (r2 < 1) {
                    // the moon: a whole pale disc with a few dark seas. Ragged cloud crosses it: a finer sheet drifting
                    // with the banks tears their edges, thin margins let it through dimly, thick cloud hides it
                    const u = ((x * kx + drift) * 3) | 0, vv = ((y * ky * 4) | 0) + 41;    // ragged wisps, a little flattened
                    const veil = c * 0.7 + (NT[(vv & 127) * NT_W + (u & NT_MASK)] - 0.5) * 0.7 + (th - 0.5) * 0.05;
                    const spot = hash((dx + 40) >> 1, (dy + 40) >> 1) > 0.78;
                    sky[row + x] = veil > 0.1 ? CLOUD[4] : veil > 0 ? MOON[0] : MOON[spot ? 1 : r2 > 0.75 ? 2 : 3];
                    continue;
                }
                if (c > (th - 0.5) * 0.03) {
                    // cloud: a dark body; its upper edge and thin margins catch the moon, more the nearer the moon
                    const moonLit = 3.2 / (1 + r2 * 0.02);
                    const above = NT[nRowU + tx] + bias - cT;
                    // the body: lit grey-blue high up, darker low down where it stands against the horizon haze
                    let ci = 2.9 - 1.9 * v + (c > 0.1 ? -0.5 : 0) + glow * 3 * v * v + moonLit * 0.35;
                    if (above < 0) ci += 0.7 + moonLit;                  // the upper edge catches the moon
                    else if (c < 0.03 && r2 < 40) ci += moonLit * 0.5;  // thin margins near the moon
                    const k = ci + th - 0.5 | 0;
                    sky[row + x] = CLOUD[k > 6 ? 6 : k < 0 ? 0 : k];
                    continue;
                }
                let val = base + 2.4 / (1 + r2 * 0.09);                 // the moon's halo
                if (gRow > 0) { const ex = (x - strikeX) / (w * 0.22); val += gRow * Math.exp(-ex * ex); }
                const i = val + th - 0.5 | 0;
                sky[row + x] = SKY_RAMP[i > 10 ? 10 : i < 0 ? 0 : i];
            }
        }
    }

    function drawMist(t, mist) {
        // one long, low bank lying flat on the horizon, sliding slowly
        const up = Math.max(2, Math.round(h * 0.022)), down = Math.max(3, Math.round(h * 0.045));
        for (let y = hy - up; y <= hy + down && y < h; y++) {
            const dyH = y - hy;
            let prof;
            if (dyH < 0) prof = (1 + dyH / (up + 1)) * mist;
            else if (dyH <= down) prof = (1 - dyH / (down + 1)) * mist;
            else continue;
            if (prof < 0.02) continue;
            const row = y * w, by = (y & 3) * 4;
            const nRow = ((40 + (dyH >> 1)) & 127) * NT_W;
            const sl = t * 1.6;
            for (let x = 0; x < w; x++) {
                if (y < hy && x < landW && y >= hy - LANDH[x]) continue;   // behind the headland: it is in front
                const n = NT[nRow + (((x * 0.45 + sl) | 0) & NT_MASK)];
                const pm = prof * (n * 2.6 - 0.55), th = BAYER[by + (x & 3)];
                if (pm > 0.7 + (th - 0.5) * 0.12) buf[row + x] = MIST[2];
                else if (pm > 0.45 + (th - 0.5) * 0.12) buf[row + x] = MIST[1];
                else if (pm > 0.22 + (th - 0.5) * 0.12) buf[row + x] = MIST[0];
            }
        }
    }

    function drawShore(t, swell, storm, still) {
        // Each wave rears up a few rows out (a dark face under a bright lip), breaks, runs up the shingle toward the
        // viewer as a band of foam lace, and drains back, leaving the stones wet and glistening. Loud music sends the
        // wash much further up.
        const reach = lapH * (0.25 + 0.5 * Math.min(1, swell) + 1.0 * storm);
        const brk = Math.max(3, Math.round(h * 0.03 * (1 + 0.9 * storm)));
        const faceH = 1 + Math.round(brk * 0.5 + 2 * storm);
        const top = Math.max(hy + 1, shoreY - brk - 4);
        const drift = (t * 2.5) | 0;
        // The lap keeps time with the long swell: a crest reaching the breaker row (brk rows out) starts the breaker,
        // which rolls in as that crest covers the last brk rows; at the water's edge the wash runs up, drains back and
        // waits for the next crest. qc is the swell's cycle since its crest passed the breaker row; qS the share of a
        // cycle the crest takes from there to the edge. Both are smooth in t, x and the storm, so a change in the
        // music never jumps the lap.
        const rB = Math.min(rows - 1, Math.max(0, shoreY - brk - hy)), rS = Math.min(rows - 1, shoreY - hy);
        const midB = wavePhase(0, 0, ZW[rB], t), midS = wavePhase(0, 0, ZW[rS], t);
        const phB0 = midB + crestWarp(midB, storm), phS0 = midS + crestWarp(midS, storm);
        const kxB = WAVES[0][0] * WAVES[0][1] * INV[rB], kxS = WAVES[0][0] * WAVES[0][1] * INV[rS];
        const TAU = 2 * Math.PI;
        for (let x = 0; x < w; x++) {
            const phB = phB0 + kxB * (x - W2), phS = phS0 + kxS * (x - W2);
            const qS = Math.min(0.5, Math.max(0.04, (phB - phS) / TAU));
            let qc = (phB - Math.PI / 2) / TAU + LAG[x] * 0.3;
            qc -= Math.floor(qc);
            // the old lap's cycle: 0..0.18 the wash runs up, then drains; 0.76..1 the breaker rolls in
            // (reduced motion keeps its held picture: the wash just come in)
            const p = still ? LAG[x] : qc < qS ? 0.76 + 0.24 * qc / qS : 0.76 * (qc - qS) / (1 - qS);
            const wa = p < 0.18 ? smooth(p / 0.18) : 1 - smooth((p - 0.18) / 0.82);
            const edge = shoreY + EDGE[x] + wa * reach;           // the water's lip: sea above, shingle below
            const wetEdge = shoreY + EDGE[x] + reach * 1.02;      // as far as the wash came: wet above this
            const foamN = 1.2 + 3.5 * (p < 0.18 ? wa : wa * wa);  // the foam band, thick as it runs in, thin as it drains
            const bq = p > 0.76 ? (p - 0.76) / 0.24 : -1;          // the breaker rolling in
            const lipY = bq >= 0 ? Math.round(shoreY + EDGE[x] - brk * (1 - bq) - 1) : -99;
            // it rises out of the swell and sinks into the wash: no hard ends where neighbouring columns differ
            const grow = bq >= 0 ? smooth(bq * 3.5) * smooth((1 - bq) * 6) : 0;
            const lipOn = grow > 0.02 && hash((x + drift) >> 1, 7) < 0.25 + 0.65 * grow;
            const faceN = Math.round(faceH * grow * (0.6 + 0.4 * hash(x >> 1, 29)));
            const moonX = x > mx ? x - mx : mx - x;
            const moonCol = moonX < mr * 3;
            const moonDeep = (h - edge) / 3;                    // the moon reaches a third of the way down the sand
            for (let y = top; y < h; y++) {
                const q = y * w + x, dy = y - edge;
                if (dy < -foamN) {
                    if (lipOn && y >= lipY - 1 && y <= lipY) {
                        buf[q] = SEA_RAMP[y < lipY ? (grow > 0.6 ? 13 : 12) : grow > 0.4 ? 12 : 10];   // the lip
                    } else if (faceN > 0 && y > lipY && y <= lipY + faceN) {
                        // the face: darkest just under the lip, back to the sea's own tone at its foot, dithered
                        const u = (y - lipY) / (faceN + 1), th = BAYER[(y & 3) * 4 + (x & 3)];
                        const k = 2 + 4 * u * u + (th - 0.5) * 1.5;
                        buf[q] = hash(x >> 1, y + drift) < 0.08 ? SEA_RAMP[8] : SEA_RAMP[k < 1 ? 1 : k > 6 ? 6 : k | 0];
                    } else if (dy > -foamN - 3) {
                        buf[q] = SEA_RAMP[(hash((x + drift) >> 1, y) < 0.3 ? 9 : 7)];   // shallows
                    }
                    continue;
                }
                if (dy < 0) {
                    // foam lace at the lip, densest at its front
                    const f = (dy + foamN) / foamN;
                    const on = hash((x + drift) >> 1, y + ((t * 1.5) | 0)) < 0.3 + 0.6 * f;
                    buf[q] = SEA_RAMP[on ? (f > 0.6 ? 13 : 11) : 9];
                    continue;
                }
                const by = (y & 3) * 4, th = BAYER[by + (x & 3)];
                const wet = y < wetEdge;
                const speck = hash(x, y);
                let i = wet ? 2 : 3;
                if (y > h - (h - shoreY) * 0.4) i = 2;              // the shingle's lower, darker half
                if (speck > 0.93) i += 1; else if (speck < 0.12) i -= 1;
                if (wet && speck > 0.97) i = 5;                     // the odd wet stone catching light
                if (moonCol && dy < moonDeep) {
                    // the moon on the wet sand: brightest at the lip, narrowing downward, ragged and dithered like its path
                    const u = dy / moonDeep;
                    const g = 1 - moonX / (mr * (1.1 + 1.9 * (1 - u)) * (0.65 + 0.35 * hash(y, 61)));
                    if (g > 0 && speck > 1 - (1 - u) * Math.min(1, g * 1.8) * (0.3 + 0.5 * th)) i = 5;
                }
                buf[q] = SHORE[i < 0 ? 0 : i];
            }
        }
    }

    function drawRain(t, rain, storm) {
        // three depths share one slant, steeper with the storm: far drops are dots, mid ones short dashes, near ones
        // long streaks; gusts sweep denser sheets across the view
        const slant = 0.14 + 0.5 * storm;
        const xSpan = w + h * slant;
        for (let i = 0; i < drops; i++) {
            const gate = hash(i, 11);
            if (gate > rain) continue;
            const lh = hash(i, 16);
            const layer = lh < 0.5 ? 0 : lh < 0.83 ? 1 : 2;
            const speed = (0.7 + layer * 0.65) * h * (1 + 0.35 * storm);   // scene px a second
            const len = layer === 0 ? 1 + (storm > 0.5 ? 1 : 0) : layer === 1 ? 3 + Math.round(storm * 2) : 7 + Math.round(storm * 6);
            const land = hy + 2 + (h - hy - 2) * (layer === 0 ? 0.3 * hash(i, 12) : layer === 1 ? 0.2 + 0.4 * hash(i, 12) : 0.45 + 0.5 * hash(i, 12));
            const fall = (land + len) / speed;
            const ringT = 0.35 + 0.15 * layer;
            const cyc = fall + ringT + 0.4 * hash(i, 13);
            const tt = t + hash(i, 14) * 37;
            const ph = tt % cyc;
            const cycN = Math.floor(tt / cyc);
            const xb = hash(i * 7 + cycN, 15) * xSpan;
            const gust = 0.55 + 0.45 * sinL(xb * 0.011 - t * 0.35);
            if (gate > rain * (0.6 + 0.6 * gust)) continue;
            const a = Math.min(1, (rain - gate) / 0.06);
            if (ph < fall) {
                const yh = ph * speed - len;
                const al = a * (0.28 + 0.2 * layer);
                for (let k = 0; k < len; k++) {
                    const yy = (yh + k) | 0, xx = (xb - yy * slant) | 0;
                    if (yy < 0 || yy >= h || xx < 0 || xx >= w || yy > land) continue;
                    buf[yy * w + xx] = mixPx(buf[yy * w + xx], RAIN_RGB[layer], al);
                }
            } else if (ph < fall + ringT) {
                const yy = land | 0;
                if (yy >= h || yy >= shoreY - 3) continue;
                const k = (ph - fall) / ringT, xx = (xb - land * slant) | 0;
                const d = (yy - hy) / rows;
                const rr = Math.round(1 + k * (1 + layer) * (0.5 + 1.5 * d));
                const al = a * (1 - k) * (0.35 + 0.15 * layer);
                const pl = xx - rr, pr = xx + rr;
                if (pl >= 0 && pl < w) buf[yy * w + pl] = mixPx(buf[yy * w + pl], RAIN_RGB[2], al);
                if (pr >= 0 && pr < w) buf[yy * w + pr] = mixPx(buf[yy * w + pr], RAIN_RGB[2], al);
                if (rr >= 2) {
                    const hr = rr >> 1;
                    for (let q = -hr; q <= hr; q++) {
                        const px_ = xx + q;
                        if (px_ < 0 || px_ >= w) continue;
                        if (yy - 1 > hy) buf[(yy - 1) * w + px_] = mixPx(buf[(yy - 1) * w + px_], RAIN_RGB[1], al * 0.7);
                        if (yy + 1 < h) buf[(yy + 1) * w + px_] = mixPx(buf[(yy + 1) * w + px_], RAIN_RGB[1], al * 0.5);
                    }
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
            const surf = wl - cover;                               // the surface in front of it
            // the eyes open once risen and close before it sinks
            const eyes = o.ms > HEAD_RISE * 0.85 && o.ms < HEAD_RISE + HEAD_HOLD + HEAD_SINK * 0.15;
            const hd = o.near ? NEAR_HEAD : FAR_HEADS[o.d > 0.16 ? 1 : 0];
            const above = o.near ? NEAR_WL : hd.h;
            const top = wl - Math.round(above * o.k);
            if (o.near) drawUnder(cx, surf, wl, hd, top, o.k);
            drawHead(hd, cx - (hd.w >> 1), top, surf, eyes);
            // a broken ring of disturbed water round the neck, on the surface in front of it
            const hw = hd.w >> 1;
            if (o.k > 0.35 && surf > hy && surf + 1 < h) {
                const rw = hw + 1 + (o.near ? 3 : o.d > 0.16 ? 2 : 1);
                const tick = (t * 0.7) | 0;
                for (let x = cx - rw; x <= cx + rw; x++) {
                    if (x < 0 || x >= w) continue;
                    const ax = x > cx ? x - cx : cx - x;
                    if (hash((x + tick) >> 1, o.seed + 17) > 0.6 * o.k + 0.15) continue;
                    if (ax > hw) buf[(surf - 1) * w + x] = SEA_RAMP[o.near ? 9 : 8];
                    if (ax < rw - 1) buf[(surf + 1) * w + x] = SEA_RAMP[o.near ? 10 : 9];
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

    // The near head's shoulders and lower face as a dark mass seen through the water, fading with depth.
    function drawUnder(cx, surf, wl, hd, top, k) {
        for (let y = Math.max(surf, hy + 1); y < wl + 9 && y < h; y++) {
            const j = y - surf;
            const dk = k * 0.6 * (1 - j / 10);
            if (dk <= 0) break;
            const hw = 15 + Math.round((y - wl + 2) * 1.6);
            const by = (y & 3) * 4;
            for (let x = cx - hw; x <= cx + hw; x++) {
                if (x < 0 || x >= w) continue;
                if (BAYER[by + (x & 3)] < dk) buf[y * w + x] = SEA_RAMP[(x + y) & 1 ? 1 : 2];
            }
        }
    }

    return { w, h, buf, hy, render, moon: { x: mx, y: my, r: mr } };
}

/** Smooth 1-D value noise 0..1 (for shapes fixed at build time, not per frame). */
function valueNoise(x, seed) {
    const i = Math.floor(x), f = x - i;
    return hash(i, seed) + (hash(i + 1, seed) - hash(i, seed)) * smooth(f);
}
