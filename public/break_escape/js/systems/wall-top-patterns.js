/**
 * Wall-top patterns: repaint the white band baked into the lodge room sheets in a material pattern.
 * Pure functions on RGBA bytes (no Phaser, no DOM, no imports), deterministic, native size, hard
 * pixel edges. The band is a ring, 8 px on every side; detectBand() finds it per side.
 *
 * Only STONE is built so far. The other six materials are stubs (see MATERIALS).
 */

const NEAR_WHITE = 240;

export const MATERIALS = ['stone', 'brick', 'oak', 'plank', 'plaster', 'rock', 'iron'];

const clamp8 = (v) => Math.max(0, Math.min(255, Math.round(v)));
const scale = (c, f) => [clamp8(c[0] * f), clamp8(c[1] * f), clamp8(c[2] * f)];
const mix = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t);

// mulberry32: small seeded generator.
function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Integer hash of a few ints, 0..1, for per-pixel flecks.
function hash01(a, b, c) {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const px = (data, w, x, y) => { const i = (y * w + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
const isWhite = (data, w, x, y, thr) => { const i = (y * w + x) * 4; return Math.min(data[i], data[i + 1], data[i + 2]) >= thr; };

/**
 * Find the near-white ring per side by scanning inward from each edge at several positions and
 * taking the most common run length. Returns { x0, y0, x1, y1, top, right, bottom, left }: the outer
 * rectangle of the band (inclusive) and its thickness on each side. null when the sheet has no ring.
 */
export function detectBand(data, w, h, opts = {}) {
    const thr = opts.threshold ?? NEAR_WHITE;
    const maxSkip = 16, maxRun = 32;
    const fr = [0.2, 0.35, 0.5, 0.65, 0.8];
    const scan = (get, len) => {
        let start = 0;
        while (start < maxSkip && !get(start)) start++;
        if (start >= maxSkip) return null;
        let run = 0;
        while (start + run < len && run < maxRun && get(start + run)) run++;
        return { start, run };
    };
    const mode = (arr) => {
        const m = new Map();
        for (const r of arr) if (r) { const k = r.start + ':' + r.run; m.set(k, (m.get(k) || 0) + 1); }
        let best = null, n = 0;
        for (const [k, v] of m) if (v > n) { best = k; n = v; }
        if (!best) return null;
        const [start, run] = best.split(':').map(Number);
        return { start, run };
    };
    const top = mode(fr.map(f => { const x = Math.floor(w * f); return scan(i => isWhite(data, w, x, i, thr), h); }));
    const bottom = mode(fr.map(f => { const x = Math.floor(w * f); return scan(i => isWhite(data, w, x, h - 1 - i, thr), h); }));
    const left = mode(fr.map(f => { const y = Math.floor(h * f); return scan(i => isWhite(data, w, i, y, thr), w); }));
    const right = mode(fr.map(f => { const y = Math.floor(h * f); return scan(i => isWhite(data, w, w - 1 - i, y, thr), w); }));
    if (!top || !bottom || !left || !right) return null;
    return {
        x0: left.start, y0: top.start, x1: w - 1 - right.start, y1: h - 1 - bottom.start,
        top: top.run, right: right.run, bottom: bottom.run, left: left.run,
    };
}

/** True where (x, y) is a band pixel (inside the outer rectangle, outside the inner one). */
export function inBand(b, x, y) {
    if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) return false;
    return x < b.x0 + b.left || x > b.x1 - b.right || y < b.y0 + b.top || y > b.y1 - b.bottom;
}

const FALLBACK_STONE = { mortar: [48, 52, 52], a: [128, 138, 136], b: [114, 124, 123], light: [152, 162, 160] };

/**
 * Stone palette sitting with the sheet's own wall colours: the grey lines either side of the band
 * and the wall face just inside it. Four tones: mortar, two block tones, a top-edge light.
 */
export function stonePalette(data, w, h, band) {
    if (!band) return { ...FALLBACK_STONE };
    const cx = Math.floor(w / 2), cy = Math.floor(h / 2);
    const lines = [
        px(data, w, cx, band.y0 - 1 >= 0 ? band.y0 - 1 : band.y0 + band.top),
        px(data, w, cx, band.y0 + band.top),
        px(data, w, cx, band.y1 - band.bottom),
        px(data, w, band.x0 + band.left, cy),
        px(data, w, band.x1 - band.right, cy),
    ];
    const line = [0, 1, 2].map(i => lines.reduce((s, c) => s + c[i], 0) / lines.length);
    const face = px(data, w, band.x0 + band.left + 3, cy);
    const base = mix(line, face, 0.35);
    return {
        mortar: scale(mix(line, face, 0.25), 0.58),
        a: scale(base, 1.5),
        b: scale(base, 1.35),
        light: scale(base, 1.8),
    };
}

// Block layout along one course: arrays over u (0..len-1) of joint flag, tone (0 a, 1 b) and block start.
function layoutCourse(len, seed, stagger) {
    const joint = new Uint8Array(len), tone = new Uint8Array(len), start = new Int32Array(len);
    const r = rng(seed);
    let pos = stagger ? 3 + Math.floor(r() * 6) : 0; // first joint position; course 2 starts offset
    let blockStart = 0, t = r() < 0.5 ? 0 : 1;
    const width = () => 7 + Math.floor(r() * 8); // 7..14 px, so irregular
    let nextJoint = pos > 0 ? pos : width();
    for (let u = 0; u < len; u++) {
        if (u === nextJoint) {
            joint[u] = 1;
            blockStart = u + 1;
            t = r() < 0.55 ? 1 - t : t;
            nextJoint = u + 1 + width();
        }
        tone[u] = t;
        start[u] = blockStart;
    }
    return { joint, tone, start };
}

// Share of block pixels drawn as a dark fleck. Owner form Q1: thinned from 0.035 (recommended option).
const FLECK_RATE = 0.012;

// Mortar row depth inside the band (rows 0..m-1 above, m below): one 3 px course over a 4 px course at 8 px.
const mortarRow = (thickness) => Math.floor(thickness * 3 / 8);

function paintStone(out, w, band, pal, seed) {
    const set = (x, y, c) => { const i = (y * w + x) * 4; out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255; };
    const { x0, y0, x1, y1, top, right, bottom, left } = band;
    const ix0 = x0 + left, ix1 = x1 - right, iy0 = y0 + top, iy1 = y1 - bottom;
    const tones = [pal.a, pal.b];
    const fleck = (c, x, y, side) => (hash01(x, y, seed + side) < FLECK_RATE ? pal.mortar : c);

    // Horizontal bands (top = 0, bottom = 1): u along x, depth v down the screen from the band's top row.
    const horizontal = (yStart, thickness, side) => {
        const len = ix1 - ix0 + 1, m = mortarRow(thickness);
        const courses = [layoutCourse(len, seed * 31 + side * 7 + 1, false), layoutCourse(len, seed * 31 + side * 7 + 2, true)];
        for (let v = 0; v < thickness; v++) {
            for (let u = 0; u < len; u++) {
                const x = ix0 + u, y = yStart + v;
                if (v === m) { set(x, y, pal.mortar); continue; }
                const c = v < m ? courses[0] : courses[1];
                if (c.joint[u]) { set(x, y, pal.mortar); continue; }
                const courseTop = v === 0 || v === m + 1;
                set(x, y, courseTop ? pal.light : fleck(tones[c.tone[u]], x, y, side));
            }
        }
    };
    // Vertical bands (left = 2, right = 3): u along y, depth v across x; blocks stacked in two columns.
    const vertical = (xStart, thickness, side) => {
        const len = iy1 - iy0 + 1, m = mortarRow(thickness);
        const cols = [layoutCourse(len, seed * 31 + side * 7 + 1, false), layoutCourse(len, seed * 31 + side * 7 + 2, true)];
        for (let v = 0; v < thickness; v++) {
            for (let u = 0; u < len; u++) {
                const x = xStart + v, y = iy0 + u;
                if (v === m) { set(x, y, pal.mortar); continue; }
                const c = v < m ? cols[0] : cols[1];
                if (c.joint[u]) { set(x, y, pal.mortar); continue; }
                const blockTop = c.start[u] === u;
                set(x, y, blockTop ? pal.light : fleck(tones[c.tone[u]], x, y, side));
            }
        }
    };
    if (top > 0) horizontal(y0, top, 0);
    if (bottom > 0) horizontal(y1 - bottom + 1, bottom, 1);
    if (left > 0) vertical(x0, left, 2);
    if (right > 0) vertical(x1 - right + 1, right, 3);

    // Corners: one quoin stone each, joints on the two sides facing the straight bands.
    const corner = (cx0, cy0, cw, ch, jointX, jointY, side) => {
        const tone = tones[hash01(cx0, cy0, seed) < 0.5 ? 0 : 1];
        for (let dy = 0; dy < ch; dy++) {
            for (let dx = 0; dx < cw; dx++) {
                const edge = (dx === jointX) || (dy === jointY);
                set(cx0 + dx, cy0 + dy, edge ? pal.mortar : (dy === 0 ? pal.light : tone));
            }
        }
    };
    if (top && left) corner(x0, y0, left, top, left - 1, top - 1, 4);
    if (top && right) corner(x1 - right + 1, y0, right, top, 0, top - 1, 5);
    if (bottom && left) corner(x0, y1 - bottom + 1, left, bottom, left - 1, 0, 6);
    if (bottom && right) corner(x1 - right + 1, y1 - bottom + 1, right, bottom, 0, 0, 7);
}

function todo(material) {
    return () => { throw new Error(`wall-top-patterns: ${material} is not built yet (TODO)`); };
}

// One painter per material: (out, w, band, palette, seed). Only stone is real.
const PAINTERS = {
    stone: paintStone,
    brick: todo('brick'),   // TODO: running bond, 4 px courses, 16 px period
    oak: todo('oak'),       // TODO: long timber, grain streaks, one knot
    plank: todo('plank'),   // TODO: two 4 px boards, dark seam, offset butt joints, nail dots
    plaster: todo('plaster'), // TODO: warm off-white, fine speckle
    rock: todo('rock'),     // TODO: dark irregular, noisy
    iron: todo('iron'),     // TODO: riveted plates, a rivet every 8 px
};

const PALETTES = { stone: stonePalette };

/** Palette for a material, derived from the sheet where the material supports it. */
export function paletteFor(material, data, w, h, band) {
    const f = PALETTES[material];
    if (!f) throw new Error(`wall-top-patterns: no palette for ${material} (TODO)`);
    return f(data, w, h, band);
}

/**
 * Repaint the band in `material`. Returns a new Uint8ClampedArray; the input is not modified and
 * every pixel outside the band is copied byte for byte. opts: { seed = 1, palette, band }.
 */
export function paintBand(data, w, h, material, opts = {}) {
    const painter = PAINTERS[material];
    if (!painter) throw new Error(`wall-top-patterns: unknown material ${material}`);
    const band = opts.band ?? detectBand(data, w, h);
    const out = new Uint8ClampedArray(data);
    if (!band) return out;
    const pal = opts.palette ?? paletteFor(material, data, w, h, band);
    const scratch = new Uint8ClampedArray(data.length);
    painter(scratch, w, band, pal, opts.seed ?? 1);
    for (let y = band.y0; y <= band.y1; y++) {
        for (let x = band.x0; x <= band.x1; x++) {
            if (!inBand(band, x, y)) continue;
            const i = (y * w + x) * 4;
            out[i] = scratch[i]; out[i + 1] = scratch[i + 1]; out[i + 2] = scratch[i + 2]; out[i + 3] = scratch[i + 3];
        }
    }
    return out;
}

if (typeof window !== 'undefined') window.WallTopPatterns = { MATERIALS, detectBand, inBand, stonePalette, paletteFor, paintBand };
