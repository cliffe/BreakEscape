/**
 * Wall-top patterns: repaint the white band baked into the lodge room sheets in a material pattern.
 * Pure functions on RGBA bytes (no Phaser, no DOM, no imports), deterministic, native size, hard
 * pixel edges. The band is a ring, 8 px on every side; detectBand() finds each side on its own.
 *
 * API note (differs from PLAN_V2, which specified stripFor(material) returning a tileable 8 px strip
 * with mitred corners): this module paints the whole ring of one room sheet, with quoin corners, in a
 * single call. Wiring is one call per sheet at texture load on a canvas copy: getImageData, paintBand,
 * putImageData. Whole-sheet painting avoids tiling seams. Call paintBand with a per-room seed (for
 * example a hash of the room id), or every room of the same size gets the same block layout.
 *
 * Only pixels that are near-white and opaque in the source are ever written, so transparent pixels,
 * grey lines, doors cut into the band and props over it stay byte-identical. A side is used only when
 * 4 of 5 scans agree on its run (4..16 px) and at least MIN_COVER of its strip is white; a sheet with
 * an open side still gets its other sides. paintBand returns null when nothing was painted (no band,
 * or the material is not built), so the caller keeps the original sheet and allocates no texture.
 *
 * Built materials (isBuilt): stone, oak and plank. The other four are stubs (see MATERIALS): paintBand
 * leaves the sheet alone for them and for unknown names. wall-tops.js falls back to stone for those.
 *
 * Also exposes window.WallTopPatterns for console use when loaded in a browser.
 */

const NEAR_WHITE = 240;
const MIN_RUN = 4, MAX_RUN = 16; // accepted thickness of a side
const AGREE = 4;                 // of 5 scans must give the same run for a side to count
const MIN_COVER = 0.8;         // share of a side's strip that must be near-white and opaque

export const MATERIALS = ['stone', 'brick', 'oak', 'plank', 'plaster', 'rock', 'iron'];
const BUILT = new Set(['stone', 'oak', 'plank']);

/** True when a painter exists for the material. Unbuilt or unknown materials are left unpainted. */
export const isBuilt = (material) => BUILT.has(material);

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
// Near-white and fully opaque: the only pixels the painter may overwrite.
const whiteAt = (data, i, thr) => data[i + 3] === 255 && Math.min(data[i], data[i + 1], data[i + 2]) >= thr;
const isWhite = (data, w, x, y, thr) => whiteAt(data, (y * w + x) * 4, thr);

/**
 * Find the near-white ring per side by scanning inward from each edge at five positions. A side counts
 * when 4 of 5 scans agree on (offset, run), the run is 4..16 px and the strip is at least MIN_COVER
 * near-white. Returns { x0, y0, x1, y1, top, right, bottom, left }: the outer rectangle of the band
 * (inclusive) and its thickness on each side. A missing side has thickness 0 and its outer edge on
 * the sheet edge. null when no side is found.
 */
export function detectBand(data, w, h, opts = {}) {
    const thr = opts.threshold ?? NEAR_WHITE;
    const maxSkip = 16, scanCap = 32;
    const fr = [0.2, 0.35, 0.5, 0.65, 0.8];
    const scan = (get, len) => {
        let start = 0;
        while (start < maxSkip && !get(start)) start++;
        if (start >= maxSkip) return null;
        let run = 0;
        while (start + run < len && run < scanCap && get(start + run)) run++;
        return { start, run };
    };
    const mode = (arr) => {
        const m = new Map();
        for (const r of arr) if (r) { const k = r.start + ':' + r.run; m.set(k, (m.get(k) || 0) + 1); }
        let best = null, n = 0;
        for (const [k, v] of m) if (v > n) { best = k; n = v; }
        if (!best || n < AGREE) return null;
        const [start, run] = best.split(':').map(Number);
        return run >= MIN_RUN && run <= MAX_RUN ? { start, run } : null;
    };
    // Share of the side's strip (middle 80% of its length) that is near-white and opaque.
    const covered = (s, horizontal, sideStart, len) => {
        if (!s) return null;
        const a = Math.floor(len * 0.1), b = Math.ceil(len * 0.9) - 1;
        let n = 0, white = 0;
        for (let d = 0; d < s.run; d++) for (let u = a; u <= b; u++) {
            n++;
            const [x, y] = horizontal ? [u, sideStart(s.start + d)] : [sideStart(s.start + d), u];
            if (isWhite(data, w, x, y, thr)) white++;
        }
        return white / n >= MIN_COVER ? s : null;
    };
    const top = covered(mode(fr.map(f => { const x = Math.floor(w * f); return scan(i => isWhite(data, w, x, i, thr), h); })), true, v => v, w);
    const bottom = covered(mode(fr.map(f => { const x = Math.floor(w * f); return scan(i => isWhite(data, w, x, h - 1 - i, thr), h); })), true, v => h - 1 - v, w);
    const left = covered(mode(fr.map(f => { const y = Math.floor(h * f); return scan(i => isWhite(data, w, i, y, thr), w); })), false, v => v, h);
    const right = covered(mode(fr.map(f => { const y = Math.floor(h * f); return scan(i => isWhite(data, w, w - 1 - i, y, thr), w); })), false, v => w - 1 - v, h);
    if (!top && !bottom && !left && !right) return null;
    const band = {
        x0: left ? left.start : 0, y0: top ? top.start : 0,
        x1: right ? w - 1 - right.start : w - 1, y1: bottom ? h - 1 - bottom.start : h - 1,
        top: top ? top.run : 0, right: right ? right.run : 0, bottom: bottom ? bottom.run : 0, left: left ? left.run : 0,
    };
    // The inside of the ring must not be empty.
    if (band.x0 + band.left > band.x1 - band.right || band.y0 + band.top > band.y1 - band.bottom) return null;
    return band;
}

/** True where (x, y) is a band pixel (inside the outer rectangle, outside the inner one). */
export function inBand(b, x, y) {
    if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) return false;
    return x < b.x0 + b.left || x > b.x1 - b.right || y < b.y0 + b.top || y > b.y1 - b.bottom;
}

const FALLBACK_STONE = { mortar: [48, 52, 52], a: [128, 138, 136], b: [114, 124, 123], light: [152, 162, 160] };

// Mean colour of up to a few sample points, skipping transparent and near-white pixels; null if none usable.
function sampleMean(data, w, h, pts) {
    let n = 0; const s = [0, 0, 0];
    for (const [x, y] of pts) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const i = (y * w + x) * 4;
        if (data[i + 3] !== 255 || Math.min(data[i], data[i + 1], data[i + 2]) >= NEAR_WHITE) continue;
        s[0] += data[i]; s[1] += data[i + 1]; s[2] += data[i + 2]; n++;
    }
    return n ? s.map(v => v / n) : null;
}

/**
 * Stone palette sitting with the sheet's own wall colours: the grey lines either side of the band
 * and the wall face just inside it, each averaged over five points. Four tones: mortar, two block
 * tones, a top-edge light. Tones are capped so none is near-white again, and kept apart in
 * brightness, so they also work on a light wall.
 */
export function stonePalette(data, w, h, band) {
    if (!band) return { ...FALLBACK_STONE };
    const fx = [0.3, 0.4, 0.5, 0.6, 0.7];
    const xs = fx.map(f => Math.floor(w * f)), ys = fx.map(f => Math.floor(h * f));
    const lines = [];
    if (band.top > 0) {
        if (band.y0 > 0) lines.push(sampleMean(data, w, h, xs.map(x => [x, band.y0 - 1])));
        lines.push(sampleMean(data, w, h, xs.map(x => [x, band.y0 + band.top])));
    }
    if (band.bottom > 0) lines.push(sampleMean(data, w, h, xs.map(x => [x, band.y1 - band.bottom])));
    if (band.left > 0) lines.push(sampleMean(data, w, h, ys.map(y => [band.x0 + band.left, y])));
    if (band.right > 0) lines.push(sampleMean(data, w, h, ys.map(y => [band.x1 - band.right, y])));
    const got = lines.filter(Boolean);
    if (!got.length) return { ...FALLBACK_STONE };
    const line = [0, 1, 2].map(i => got.reduce((s, c) => s + c[i], 0) / got.length);
    const faceSrc = band.left > 0 ? ys.map(y => [band.x0 + band.left + 3, y])
        : band.right > 0 ? ys.map(y => [band.x1 - band.right - 3, y])
            : band.top > 0 ? xs.map(x => [x, band.y0 + band.top + 3]) : xs.map(x => [x, band.y1 - band.bottom - 3]);
    const face = sampleMean(data, w, h, faceSrc) ?? line;
    const base = mix(line, face, 0.35);
    const cap = (c, m) => c.map(v => Math.min(v, m));
    const tones = [
        scale(mix(line, face, 0.25), 0.58),    // mortar
        cap(scale(base, 1.35), 180),           // b
        cap(scale(base, 1.5), 205),            // a
        cap(scale(base, 1.8), 235),            // light, always below NEAR_WHITE
    ];
    // Keep the tones apart on very dark walls too: each at least 4 per channel above the one before.
    for (let i = 1; i < tones.length; i++) tones[i] = tones[i].map((v, k) => Math.min(Math.max(v, tones[i - 1][k] + 4), 235));
    return { mortar: tones[0], a: tones[2], b: tones[1], light: tones[3] };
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

// Mortar row depth inside the band (rows 0..m-1 first, m the mortar line, then the rest): one 3 px course over a 4 px course at 8 px.
const mortarRow = (thickness) => Math.floor(thickness * 3 / 8);

// Paints into `out` (a copy of `src`), writing only pixels that are near-white and opaque in `src`.
// Returns the number of pixels written. Depth d counts from the outer edge of every side, so the
// bands are mirror images of each other.
function paintStone(out, w, band, pal, seed, src, thr) {
    let count = 0;
    const set = (x, y, c) => {
        const i = (y * w + x) * 4;
        if (!whiteAt(src, i, thr)) return;
        out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255;
        count++;
    };
    const { x0, y0, x1, y1, top, right, bottom, left } = band;
    const ix0 = x0 + left, ix1 = x1 - right, iy0 = y0 + top, iy1 = y1 - bottom;
    const tones = [pal.a, pal.b];
    const fleck = (c, x, y, side) => (hash01(x, y, seed + side) < FLECK_RATE ? pal.mortar : c);

    // Horizontal bands (top = 0, bottom = 1): u along x, depth d from the outer edge.
    const horizontal = (outerY, thickness, side, flip) => {
        const len = ix1 - ix0 + 1, m = mortarRow(thickness);
        const courses = [layoutCourse(len, seed * 31 + side * 7 + 1, false), layoutCourse(len, seed * 31 + side * 7 + 2, true)];
        for (let d = 0; d < thickness; d++) {
            for (let u = 0; u < len; u++) {
                const x = ix0 + u, y = flip ? outerY - d : outerY + d;
                if (d === m) { set(x, y, pal.mortar); continue; }
                const c = d < m ? courses[0] : courses[1];
                if (c.joint[u]) { set(x, y, pal.mortar); continue; }
                const courseTop = d === 0 || d === m + 1;
                set(x, y, courseTop ? pal.light : fleck(tones[c.tone[u]], x, y, side));
            }
        }
    };
    // Vertical bands (left = 2, right = 3): u along y, depth d across x from the outer edge; blocks stacked in two columns.
    const vertical = (outerX, thickness, side, flip) => {
        const len = iy1 - iy0 + 1, m = mortarRow(thickness);
        const cols = [layoutCourse(len, seed * 31 + side * 7 + 1, false), layoutCourse(len, seed * 31 + side * 7 + 2, true)];
        for (let d = 0; d < thickness; d++) {
            for (let u = 0; u < len; u++) {
                const x = flip ? outerX - d : outerX + d, y = iy0 + u;
                if (d === m) { set(x, y, pal.mortar); continue; }
                const c = d < m ? cols[0] : cols[1];
                if (c.joint[u]) { set(x, y, pal.mortar); continue; }
                const blockTop = c.start[u] === u;
                set(x, y, blockTop ? pal.light : fleck(tones[c.tone[u]], x, y, side));
            }
        }
    };
    if (top > 0) horizontal(y0, top, 0, false);
    if (bottom > 0) horizontal(y1, bottom, 1, true);
    if (left > 0) vertical(x0, left, 2, false);
    if (right > 0) vertical(x1, right, 3, true);

    // Corners: one quoin stone each, joints on the two sides facing the straight bands, light on the outer row.
    const corner = (cx0, cy0, cw, ch, jointX, jointY, lightRow) => {
        const tone = tones[hash01(cx0, cy0, seed) < 0.5 ? 0 : 1];
        for (let dy = 0; dy < ch; dy++) {
            for (let dx = 0; dx < cw; dx++) {
                const edge = (dx === jointX) || (dy === jointY);
                set(cx0 + dx, cy0 + dy, edge ? pal.mortar : (dy === lightRow ? pal.light : tone));
            }
        }
    };
    if (top && left) corner(x0, y0, left, top, left - 1, top - 1, 0);
    if (top && right) corner(x1 - right + 1, y0, right, top, 0, top - 1, 0);
    if (bottom && left) corner(x0, y1 - bottom + 1, left, bottom, left - 1, 0, bottom - 1);
    if (bottom && right) corner(x1 - right + 1, y1 - bottom + 1, right, bottom, 0, 0, bottom - 1);
    return count;
}

// ---- Wood (oak, plank): one tone map per side in (u along the side, d depth from the outer edge) ----

// Tone indices into a wood palette, in order: seam, dark, a, b, light.
const WOOD_KEYS = ['seam', 'dark', 'a', 'b', 'light'];
const SEAM = 0, DARK = 1, TA = 2, TB = 3, LIGHT = 4;

// Splits 0..len-1 into pieces of minLen..maxLen; returns the piece start positions (first is 0).
function pieces(len, r, minLen, maxLen, firstMax = maxLen) {
    const starts = [0];
    let pos = minLen + Math.floor(r() * (firstMax - minLen + 1));
    while (pos < len) { starts.push(pos); pos += minLen + Math.floor(r() * (maxLen - minLen + 1)); }
    return starts;
}

// Oak: long timbers (40..72 px) butted with a 1 px seam, a light outer row, a dark inner row, grain
// streaks in the body and one knot per timber long enough to hold one.
function oakMap(len, t, seed) {
    const map = new Uint8Array(len * t).fill(TA);
    const at = (u, d, v) => { if (u >= 0 && u < len && d >= 0 && d < t) map[d * len + u] = v; };
    const r = rng(seed);
    const starts = pieces(len, r, 40, 72, 56);
    for (let k = 0; k < starts.length; k++) {
        const s = starts[k], e = (k + 1 < starts.length ? starts[k + 1] : len) - 1;
        const body = r() < 0.5 ? TA : TB;
        for (let u = s; u <= e; u++) for (let d = 1; d < t - 1; d++) at(u, d, body);
        // Grain: 2..3 streaks along the timber, each on one body row.
        const streaks = 2 + Math.floor(r() * 2);
        for (let n = 0; n < streaks && t > 3; n++) {
            const d = 1 + Math.floor(r() * (t - 2)), u0 = s + 2 + Math.floor(r() * Math.max(1, e - s - 12)), ln = 8 + Math.floor(r() * 17);
            for (let u = u0; u < Math.min(u0 + ln, e - 1); u++) at(u, d, DARK);
        }
        // One knot: a 2 px dark core with a ring of the other body tone.
        if (e - s >= 24 && t >= 6) {
            const ku = s + 8 + Math.floor(r() * (e - s - 16)), kd = 2 + Math.floor(r() * (t - 5));
            for (const [du, dd] of [[-1, 0], [2, 0], [0, -1], [1, -1], [0, 1], [1, 1]]) at(ku + du, kd + dd, body === TA ? TB : TA);
            at(ku, kd, SEAM); at(ku + 1, kd, DARK);
        }
        for (let u = s; u <= e; u++) { at(u, 0, LIGHT); at(u, t - 1, DARK); }
        if (k > 0) for (let d = 0; d < t; d++) at(s, d, SEAM);
    }
    return map;
}

// Plank: two boards across the depth (split at half), each with a light top row and a seam row under
// it, butt joints at offset positions per board, and a nail dot either side of every joint.
function plankMap(len, t, seed) {
    const map = new Uint8Array(len * t);
    const at = (u, d, v) => { if (u >= 0 && u < len && d >= 0 && d < t) map[d * len + u] = v; };
    const h1 = Math.floor(t / 2);
    const boards = [[0, h1 - 1], [h1, t - 1]];
    boards.forEach(([d0, d1], bi) => {
        const r = rng(seed * 3 + bi + 1);
        const starts = pieces(len, r, 20, 44, bi === 0 ? 44 : 30);
        for (let k = 0; k < starts.length; k++) {
            const s = starts[k], e = (k + 1 < starts.length ? starts[k + 1] : len) - 1;
            const body = r() < 0.5 ? TA : TB;
            for (let u = s; u <= e; u++) {
                for (let d = d0; d <= d1; d++) at(u, d, body);
                at(u, d0, LIGHT);
                at(u, d1, bi === 0 ? SEAM : DARK);
            }
            if (k > 0) {
                for (let d = d0; d <= d1; d++) at(s, d, SEAM);
                const nd = d0 + Math.max(1, Math.floor((d1 - d0) / 2));
                if (nd < d1) { at(s - 2, nd, SEAM); at(s + 2, nd, SEAM); }
            }
        }
    });
    return map;
}

// Paints a ring from per-side tone maps, then one corner block per corner: seam on the two inner
// edges, light on the outer row, a dark end-grain dot in the middle.
function paintWood(makeMap) {
    return (out, w, band, pal, seed, src, thr) => {
        let count = 0;
        const tones = WOOD_KEYS.map(k => pal[k]);
        const set = (x, y, c) => {
            const i = (y * w + x) * 4;
            if (!whiteAt(src, i, thr)) return;
            out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255;
            count++;
        };
        const { x0, y0, x1, y1, top, right, bottom, left } = band;
        const ix0 = x0 + left, ix1 = x1 - right, iy0 = y0 + top, iy1 = y1 - bottom;
        const side = (thickness, len, sideNo, xy) => {
            const map = makeMap(len, thickness, seed * 31 + sideNo * 7 + 1);
            for (let d = 0; d < thickness; d++) for (let u = 0; u < len; u++) { const [x, y] = xy(u, d); set(x, y, tones[map[d * len + u]]); }
        };
        if (top > 0) side(top, ix1 - ix0 + 1, 0, (u, d) => [ix0 + u, y0 + d]);
        if (bottom > 0) side(bottom, ix1 - ix0 + 1, 1, (u, d) => [ix0 + u, y1 - d]);
        if (left > 0) side(left, iy1 - iy0 + 1, 2, (u, d) => [x0 + d, iy0 + u]);
        if (right > 0) side(right, iy1 - iy0 + 1, 3, (u, d) => [x1 - d, iy0 + u]);
        const corner = (cx0, cy0, cw, ch, jointX, jointY, lightRow) => {
            const mx = Math.floor((cw - 1) / 2), my = Math.floor((ch - 1) / 2);
            for (let dy = 0; dy < ch; dy++) for (let dx = 0; dx < cw; dx++) {
                const c = (dx === jointX || dy === jointY) ? tones[SEAM] : dy === lightRow ? tones[LIGHT]
                    : (dx === mx && dy === my) ? tones[DARK] : tones[TB];
                set(cx0 + dx, cy0 + dy, c);
            }
        };
        if (top && left) corner(x0, y0, left, top, left - 1, top - 1, 0);
        if (top && right) corner(x1 - right + 1, y0, right, top, 0, top - 1, 0);
        if (bottom && left) corner(x0, y1 - bottom + 1, left, bottom, left - 1, 0, bottom - 1);
        if (bottom && right) corner(x1 - right + 1, y1 - bottom + 1, right, bottom, 0, 0, bottom - 1);
        return count;
    };
}

// Fixed wood palettes (seam, dark, a, b, light), all below NEAR_WHITE: oak a warm mid brown, plank a
// paler weathered board. A tint multiplies these (wall-tops.js).
const OAK = { seam: [52, 34, 22], dark: [96, 64, 40], a: [132, 92, 58], b: [122, 84, 52], light: [164, 120, 78] };
const PLANK = { seam: [58, 46, 36], dark: [104, 86, 66], a: [146, 122, 92], b: [136, 113, 85], light: [172, 148, 114] };
const copyPal = (p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, [...v]]));

// One painter per built material: (out, w, band, palette, seed, src, threshold) => pixels written.
const PAINTERS = {
    stone: paintStone,
    oak: paintWood(oakMap),
    plank: paintWood(plankMap),
    // TODO brick: running bond, 4 px courses, 16 px period
    // TODO plaster: warm off-white, fine speckle
    // TODO rock: dark irregular, noisy
    // TODO iron: riveted plates, a rivet every 8 px
};

const PALETTES = { stone: stonePalette, oak: () => copyPal(OAK), plank: () => copyPal(PLANK) };

/** Palette for a material, derived from the sheet where the material supports it; null if it has none. */
export function paletteFor(material, data, w, h, band) {
    const f = PALETTES[material];
    return f ? f(data, w, h, band) : null;
}

const warned = new Set();
function warnOnce(material) {
    if (warned.has(material) || typeof console === 'undefined') return;
    warned.add(material);
    console.warn(`wall-top-patterns: ${material} is not built, sheet left unpainted`);
}

/**
 * Repaint the band in `material`. Returns a new Uint8ClampedArray, or null when nothing was painted
 * (material unbuilt or unknown, no band found): the caller then keeps the original sheet. The input is
 * not modified. Only near-white opaque pixels of the band change; a pixel one step outside or inside
 * the band that is also near-white is painted to match its band neighbour, so a stretch one pixel
 * thicker leaves no white sliver. opts: { seed = 1 (number or numeric string), palette, band, threshold }.
 */
export function paintBand(data, w, h, material, opts = {}) {
    if (!isBuilt(material)) { warnOnce(material); return null; }
    const thr = opts.threshold ?? NEAR_WHITE;
    const band = opts.band === undefined ? detectBand(data, w, h, { threshold: thr }) : opts.band;
    if (!band) return null;
    const seed = (opts.seed ?? 1) >>> 0;
    const pal = opts.palette ?? paletteFor(material, data, w, h, band);
    const out = new Uint8ClampedArray(data);
    const count = PAINTERS[material](out, w, band, pal, seed, data, thr);
    if (!count) return null;

    // Slivers: white pixels touching the band that the exact geometry missed take their band neighbour's colour.
    const nb = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (let y = Math.max(0, band.y0 - 1); y <= Math.min(h - 1, band.y1 + 1); y++) {
        for (let x = Math.max(0, band.x0 - 1); x <= Math.min(w - 1, band.x1 + 1); x++) {
            if (inBand(band, x, y)) continue;
            const i = (y * w + x) * 4;
            if (!whiteAt(data, i, thr)) continue;
            for (const [dx, dy] of nb) {
                const nx = x + dx, ny = y + dy;
                if (nx < 0 || ny < 0 || nx >= w || ny >= h || !inBand(band, nx, ny)) continue;
                const j = (ny * w + nx) * 4;
                if (!whiteAt(data, j, thr)) continue;
                // A real sliver is one pixel deep: white beyond it means a skipped side's band, not a thicker stretch.
                const fx = x - dx, fy = y - dy;
                if (fx >= 0 && fy >= 0 && fx < w && fy < h && whiteAt(data, (fy * w + fx) * 4, thr)) continue;
                out[i] = out[j]; out[i + 1] = out[j + 1]; out[i + 2] = out[j + 2]; out[i + 3] = 255;
                break;
            }
        }
    }
    return out;
}

if (typeof window !== 'undefined') window.WallTopPatterns = { MATERIALS, isBuilt, detectBand, inBand, stonePalette, paletteFor, paintBand };
