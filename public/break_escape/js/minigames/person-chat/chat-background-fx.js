/**
 * Moving effects on a conversation's background picture: rain, rain on window glass, moving water, mist,
 * lamp or candle flicker, a glowing screen, and now and then soft lightning over the sky or the whole scene.
 *
 * The effects belong to the picture, not the mission: chat-background-fx-catalogue.js lists them by the
 * picture's file name, so every conversation that shows that picture gets them. A picture it does not list
 * draws exactly as before (no layer, no timer, no listeners).
 *
 * How it draws: the effects are painted into a layer the size of the picture, in the picture's own pixels,
 * and PersonChatPortraits.drawBackground draws that layer straight after the picture with the same rectangle
 * (same scale, crop, pan and parallax) and no smoothing. So the effects sit on the picture's pixel grid at
 * every size and crop, under the portrait, the text and the buttons. The layer changes in stepped frames
 * (FX_FPS a second); between steps the renderer reuses it.
 *
 * Settings follow the room effects (systems/atmosphere): the level is window.atmosphere.effectiveLevel()
 * (the player's choice, capped by prefers-reduced-motion and the frame-time governor).
 *   full     every kind animates, unless the player switched its room effect off (KINDS[k].setting)
 *   reduced  one still frame of the cheap kinds only (those whose room effect still runs at Reduced); no timer
 *   off      nothing
 *
 * One timer per open chat (one PersonChatPortraits with a listed picture): it is removed with destroy(), which
 * the renderer calls on close and whenever the background changes. The timer does nothing while the tab is
 * hidden, and the layer is redrawn only when the stepped frame changes.
 */
import { CHAT_FX } from './chat-background-fx-catalogue.js';

export const FX_FPS = 10;
export const FRAME_MS = 1000 / FX_FPS;

/**
 * Each kind: the Settings switch that turns it off (`setting`, an id in atmosphereOff; the room effect's id
 * where there is one) with that switch's label, and whether it still draws at the Reduced level (as one still
 * frame). Draw order is the order here.
 */
export const KINDS = {
    water:      { setting: 'waterLap',    label: 'Water foam',            cheap: false },
    lightning:  { setting: 'lightning',   label: 'Lightning',             cheap: false },
    screen:     { setting: 'screenLight', label: 'Screen light on faces', cheap: true },
    flicker:    { setting: 'flicker',     label: 'Lamp flicker',          cheap: false },
    mist:       { setting: 'fogParallax', label: 'Fog depth',             cheap: false },
    windowRain: { setting: 'windowRain',  label: 'Rain on windows',       cheap: false },
    rain:       { setting: 'rain',        label: 'Rain and spray',        cheap: false },
};
export const KIND_ORDER = Object.keys(KINDS);

// ---------------------------------------------------------------------------------------------- helpers

/** A stable pseudo-random number in [0, 1) from up to three integers. */
export function hash3(a, b = 0, c = 0) {
    let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x632be5ab, 0x165667b1) ^ Math.imul((c | 0) + 0x5bd1e995, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}

const mod = (a, n) => ((a % n) + n) % n;
const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.round(a * 1000) / 1000})`;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t].map(Math.round);

/** '#rrggbb' or [r, g, b] to [r, g, b]; anything else null. */
export function parseColour(c) {
    if (Array.isArray(c) && c.length >= 3 && c.slice(0, 3).every(Number.isFinite)) return c.slice(0, 3).map(clamp255);
    const m = typeof c === 'string' && /^#?([0-9a-f]{6})$/i.exec(c.trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** The catalogue key for a background path: its file name, lower case, without a query or hash. */
export function fxKeyFor(path) {
    if (typeof path !== 'string' || !path.trim()) return null;
    const clean = path.trim().split(/[?#]/)[0];
    const name = clean.slice(clean.lastIndexOf('/') + 1).toLowerCase();
    return name || null;
}

/** The catalogue entry for a background path, or null when the picture is not listed. */
export function fxEntryFor(path, catalogue = CHAT_FX) {
    const key = fxKeyFor(path);
    if (!key || !catalogue || !Object.prototype.hasOwnProperty.call(catalogue, key)) return null;
    const entry = catalogue[key];
    return entry && typeof entry === 'object' ? entry : null;
}

/** An entry's effects as a flat list of { kind, spec } in draw order (a kind may hold one spec or a list). */
export function entryEffects(entry) {
    const out = [];
    if (!entry) return out;
    for (const kind of KIND_ORDER) {
        const v = entry[kind];
        if (!v) continue;
        for (const spec of Array.isArray(v) ? v : [v]) if (spec && typeof spec === 'object') out.push({ kind, spec });
    }
    return out;
}

const isNum = Number.isFinite;
const isRect = (a) => Array.isArray(a) && a.length === 4 && a.every(isNum);
const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(isNum);
const isPoly = (a) => Array.isArray(a) && a.length >= 3 && a.every(isPoint);

/**
 * One area in the picture's pixels: a rectangle [x, y, w, h], a polygon [[x, y], ...], or 'all'.
 * Returns { pts, x, y, w, h } (the points and their whole-pixel bounding box, clamped to the picture) or null.
 */
export function normaliseArea(area, W = 400, H = 400) {
    let pts;
    if (area === 'all') pts = [[0, 0], [W, 0], [W, H], [0, H]];
    else if (isRect(area)) { const [x, y, w, h] = area; pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; }
    else if (isPoly(area)) pts = area.map(p => [p[0], p[1]]);
    else return null;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x = Math.max(0, Math.floor(Math.min(...xs))), y = Math.max(0, Math.floor(Math.min(...ys)));
    const x2 = Math.min(W, Math.ceil(Math.max(...xs))), y2 = Math.min(H, Math.ceil(Math.max(...ys)));
    if (x2 - x < 1 || y2 - y < 1) return null;
    return { pts, x, y, w: x2 - x, h: y2 - y };
}

/**
 * An effect's `area` (or `ground`) as a list of areas: one area, or a list of rectangles or polygons
 * (several window panes, say). Bad parts are dropped.
 */
export function normaliseAreas(area, W = 400, H = 400) {
    const one = normaliseArea(area, W, H);
    if (one) return [one];
    if (!Array.isArray(area)) return [];
    return area.map(a => normaliseArea(a, W, H)).filter(Boolean);
}

/** Even-odd point in polygon. */
export function pointInPoly(px, py, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}

const inAreas = (px, py, areas) => areas.some(a => pointInPoly(px, py, a.pts));

function clipTo(ctx, areas) {
    ctx.beginPath();
    for (const a of areas) {
        ctx.moveTo(a.pts[0][0], a.pts[0][1]);
        for (let i = 1; i < a.pts.length; i++) ctx.lineTo(a.pts[i][0], a.pts[i][1]);
        ctx.closePath();
    }
    ctx.clip();
}

/**
 * The `n` items with the highest `value` (0 to 255), without sorting the list: counted into quarter-step
 * buckets, then taken from the top bucket down. Items in one bucket keep their order.
 */
export function brightest(items, n, value) {
    if (n >= items.length) return items.slice();
    const bucket = new Uint16Array(items.length), count = new Uint32Array(1024);
    for (let i = 0; i < items.length; i++) count[bucket[i] = Math.max(0, Math.min(1023, Math.floor(value(items[i]) * 4)))]++;
    let cut = 1023, above = 0;
    while (cut > 0 && above + count[cut] < n) above += count[cut--];
    let room = n - above;                                   // how many of the cut bucket are still wanted
    const out = [];
    for (let i = 0; i < items.length; i++) {
        if (bucket[i] > cut || (bucket[i] === cut && room-- > 0)) out.push(items[i]);
    }
    return out;
}

/** Mean and light (top tenth by brightness) colours of the picture inside some areas, or null without pixels. */
export function areaColours(pix, W, areas) {
    if (!pix || !areas.length) return null;
    const samples = [];
    for (const a of areas) {
        for (let y = a.y; y < a.y + a.h; y += 2) {
            for (let x = a.x; x < a.x + a.w; x += 2) {
                if (!pointInPoly(x + 0.5, y + 0.5, a.pts)) continue;
                const i = (y * W + x) * 4;
                samples.push([pix[i], pix[i + 1], pix[i + 2]]);
            }
        }
    }
    if (!samples.length) return null;
    const mean = [0, 1, 2].map(k => Math.round(samples.reduce((s, c) => s + c[k], 0) / samples.length));
    const top = brightest(samples, Math.max(1, Math.floor(samples.length / 10)), c => lum(c[0], c[1], c[2]));
    const light = [0, 1, 2].map(k => Math.round(top.reduce((s, c) => s + c[k], 0) / top.length));
    return { mean, light };
}

/** A random point inside the areas for slot (a, b), or null after a few tries. */
function pointIn(areas, a, b, tries = 8) {
    const total = areas.reduce((s, r) => s + r.w * r.h, 0);
    for (let t = 0; t < tries; t++) {
        let pick = hash3(a, b, t * 7 + 1) * total;
        let r = areas[0];
        for (const ar of areas) { if (pick < ar.w * ar.h) { r = ar; break; } pick -= ar.w * ar.h; }
        const x = r.x + Math.floor(hash3(a, b, t * 7 + 2) * r.w);
        const y = r.y + Math.floor(hash3(a, b, t * 7 + 3) * r.h);
        if (pointInPoly(x + 0.5, y + 0.5, r.pts)) return [x, y];
    }
    return null;
}

/**
 * Where lamplight lies on the water: the warm water pixels (red well above blue), brightest first, or with
 * too few warm pixels the brightest share of all of them, as [x, y]. Warm first keeps glints off pale mist.
 */
function lampSpots(fx, areas, share) {
    const pix = fx.pixels;
    if (!pix) return [];
    const warm = [];
    for (const a of areas) {
        for (let y = a.y; y < a.y + a.h; y++) {
            for (let x = a.x; x < a.x + a.w - 1; x++) {
                if (!pointInPoly(x + 0.5, y + 0.5, a.pts)) continue;
                const i = (y * fx.W + x) * 4;
                if (pix[i] - pix[i + 2] > 12) warm.push([x, y, lum(pix[i], pix[i + 1], pix[i + 2])]);
            }
        }
    }
    if (warm.length < 12) return brightSpots(fx, areas, share);
    return brightest(warm, Math.max(6, Math.floor(warm.length * 0.5)), p => p[2]).map(p => [p[0], p[1]]);
}

/** The brightest share of the picture's pixels inside the areas, as [x, y], or []. */
function brightSpots(fx, areas, share) {
    const pix = fx.pixels;
    if (!pix) return [];
    const pts = [];
    for (const a of areas) {
        for (let y = a.y; y < a.y + a.h; y++) {
            for (let x = a.x; x < a.x + a.w - 1; x++) {
                if (!pointInPoly(x + 0.5, y + 0.5, a.pts)) continue;
                const i = (y * fx.W + x) * 4;
                pts.push([x, y, lum(pix[i], pix[i + 1], pix[i + 2])]);
            }
        }
    }
    return brightest(pts, Math.max(1, Math.floor(pts.length * share)), p => p[2]).map(p => [p[0], p[1]]);
}

const areaSize = (areas) => areas.reduce((s, a) => s + a.w * a.h, 0);
const boxOf = (areas) => {
    const x = Math.min(...areas.map(a => a.x)), y = Math.min(...areas.map(a => a.y));
    const x2 = Math.max(...areas.map(a => a.x + a.w)), y2 = Math.max(...areas.map(a => a.y + a.h));
    return { x, y, w: x2 - x, h: y2 - y };
};

/**
 * A copy of the picture inside the areas, moved towards a tint and brightened, with an optional radial
 * falloff baked into its alpha (in four dithered steps, so it stays pixel art). Outside the areas it is
 * clear, so it needs no clip. Returns { canvas, box } or null without pixels.
 */
function tintedCopy(fx, areas, tint, toward, lift, falloff = null) {
    const pix = fx.pixels;
    if (!pix) return null;
    const box = boxOf(areas);
    const canvas = fx.makeCanvas(box.w, box.h);
    const c = canvas.getContext('2d');
    const img = c.createImageData(box.w, box.h);
    const d = img.data;
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < box.h; y++) {
        for (let x = 0; x < box.w; x++) {
            const px = box.x + x, py = box.y + y;
            if (!inAreas(px + 0.5, py + 0.5, areas)) continue;
            let a = 1;
            if (falloff) {
                const dist = Math.hypot(px + 0.5 - falloff.cx, py + 0.5 - falloff.cy) / falloff.r;
                if (dist >= 1) continue;
                const f = Math.pow(1 - dist, 1.4) * 4;            // 0..4
                const step = Math.floor(f + BAYER[(py & 3) * 4 + (px & 3)] / 16);
                if (step <= 0) continue;
                a = Math.min(4, step) / 4;
            }
            const i = (py * fx.W + px) * 4, o = (y * box.w + x) * 4;
            d[o] = clamp255(pix[i] + (tint[0] - pix[i]) * toward + lift);
            d[o + 1] = clamp255(pix[i + 1] + (tint[1] - pix[i + 1]) * toward + lift);
            d[o + 2] = clamp255(pix[i + 2] + (tint[2] - pix[i + 2]) * toward + lift);
            d[o + 3] = Math.round(a * 255);
        }
    }
    c.putImageData(img, 0, 0);
    return { canvas, box };
}

// ---------------------------------------------------------------------------------------------- kinds

const PREPARE = {
    /** Outdoor rain: two depths of slanted streaks, and small splashes on the ground areas. */
    rain(fx, spec, areas, seed) {
        const dens = isNum(spec.intensity) ? Math.max(0, Math.min(1, spec.intensity)) : 0.5;
        const cols = areaColours(fx.pixels, fx.W, areas);
        const base = parseColour(spec.colour) || (cols ? mix(cols.light, [225, 232, 240], 0.45) : [200, 210, 225]);
        const slant = isNum(spec.slant) ? spec.slant : -1 / 3;
        const size = areaSize(areas);
        const mk = (n, salt) => Array.from({ length: n }, (_, i) => [hash3(seed, salt, i), hash3(seed, salt + 1, i), hash3(seed, salt + 2, i)]);
        const ground = normaliseAreas(spec.ground, fx.W, fx.H);
        const gcols = areaColours(fx.pixels, fx.W, ground);
        return {
            areas, slant,
            layers: [
                // Far: short, faint, slower. Near: longer and lighter, so it still reads in front of a pale wall
                { drops: mk(Math.round(size / 700 * dens * 2), 11), speed: 12, len: 4, colour: rgba(base, 0.34) },
                { drops: mk(Math.round(size / 2000 * dens * 2), 17), speed: 21, len: 8, colour: rgba(mix(base, [255, 255, 255], 0.45), 0.55) },
            ],
            ground,
            // `splashes` sets the count (thin ledges have too little area for the default)
            splashes: !ground.length ? 0 : isNum(spec.splashes) ? Math.max(0, Math.min(64, Math.round(spec.splashes)))
                : Math.min(64, Math.round(areaSize(ground) / 1100 * dens * 2)),
            splashHi: rgba(mix(gcols ? gcols.light : base, [235, 240, 245], 0.6), 0.7),
            splashLo: rgba(mix(gcols ? gcols.light : base, [235, 240, 245], 0.45), 0.4),
            seed,
        };
    },

    /** Rain on glass: beads that sit still, a few refreshed now and then, and runners that slide down. */
    windowRain(fx, spec, areas, seed) {
        const dens = isNum(spec.intensity) ? Math.max(0, Math.min(1, spec.intensity)) : 0.5;
        const cols = areaColours(fx.pixels, fx.W, areas);
        const light = parseColour(spec.colour) || (cols ? mix(cols.light, [230, 236, 245], 0.4) : [210, 220, 235]);
        const dark = cols ? mix(cols.mean, [0, 0, 0], 0.45) : [20, 24, 30];
        const size = areaSize(areas);
        return {
            areas, seed,
            // Beads stay faint (bright dots on dark glass read as stars); the runners carry the rain
            beads: Math.round(size / 70 * dens * 2),
            runners: Math.max(2, Math.round(size / 500 * dens * 2)),
            hi: rgba(light, 0.5), beadHi: rgba(light, 0.24), lo: rgba(dark, 0.35), trail: rgba(light, 0.2),
        };
    },

    /**
     * Moving water: rows of the picture's own pixels shift a pixel or two; small wave crests (a light dash over
     * a dark one) drift across and fade, shorter and closer together towards the horizon; and lamplight on the
     * water shows as short warm streaks that stretch and shrink on the picture's brightest water pixels.
     */
    water(fx, spec, areas, seed) {
        const cols = areaColours(fx.pixels, fx.W, areas);
        const light = cols ? cols.light : [90, 105, 120], mean = cols ? cols.mean : [30, 40, 50];
        const glint = parseColour(spec.colour) || mix(light, [255, 214, 150], 0.55);
        const crest = parseColour(spec.crest) || mix(mix(light, mean, 0.3), [190, 205, 220], 0.35);
        const size = areaSize(areas);
        const waves = isNum(spec.waves) ? spec.waves : 1;
        // `strength` scales how opaque the crests and glints are (1 = the soft default, up to 3)
        const k = isNum(spec.strength) ? Math.max(0, Math.min(3, spec.strength)) : 1;
        const al = (a) => Math.min(0.95, a * k);
        return {
            areas, seed, box: boxOf(areas),
            amp: isNum(spec.amp) ? spec.amp : 1,
            band: isNum(spec.band) ? Math.max(1, Math.round(spec.band)) : 2,
            glints: isNum(spec.glints) ? spec.glints : Math.min(12, Math.max(3, Math.round(size / 3000))),
            // Not in the top rows: the far water meets the horizon there, often under mist
            spots: lampSpots(fx, areas, 0.03).filter(p => p[1] >= boxOf(areas).y + Math.max(3, boxOf(areas).h * 0.08)),
            hi: rgba(glint, al(0.55)), lo: rgba(glint, al(0.28)),
            crests: Math.round(size / 320 * waves),
            crestHi: rgba(crest, al(0.32)), crestLo: rgba(crest, al(0.16)), trough: rgba(mix(mean, [0, 0, 0], 0.5), al(0.22)),
        };
    },

    /**
     * Mist: a soft, dithered band in the picture's own pale colour that drifts sideways. Its density fades to
     * nothing at the top and bottom, and at any side that does not meet the picture's edge, so it never ends
     * in a line. The fade is a fixed mask, so the band drifts under it.
     */
    mist(fx, spec, areas, seed) {
        const cols = areaColours(fx.pixels, fx.W, areas);
        const colour = parseColour(spec.colour) || (cols ? mix(cols.light, [190, 198, 205], 0.6) : [180, 188, 196]);
        const alpha = isNum(spec.alpha) ? spec.alpha : 0.14;
        const box = boxOf(areas);
        const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
        const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
        // Value noise on a coarse grid that wraps across the width, so the drift tiles
        const canvas = fx.makeCanvas(box.w, box.h);
        const c = canvas.getContext('2d');
        const img = c.createImageData(box.w, box.h);
        const d = img.data;
        const cw = 40, ch = 9;
        const gx = Math.max(1, Math.round(box.w / cw));
        const node = (i, j) => hash3(seed, mod(i, gx), j);
        for (let y = 0; y < box.h; y++) {
            const fy = y / ch, j = Math.floor(fy), ty = smooth(fy - j);
            for (let x = 0; x < box.w; x++) {
                const fxp = x / (box.w / gx), i = Math.floor(fxp), tx = smooth(fxp - i);
                const v = (node(i, j) * (1 - tx) + node(i + 1, j) * tx) * (1 - ty) + (node(i, j + 1) * (1 - tx) + node(i + 1, j + 1) * tx) * ty;
                const o = (y * box.w + x) * 4;
                d[o] = colour[0]; d[o + 1] = colour[1]; d[o + 2] = colour[2];
                d[o + 3] = Math.round(smooth((v - 0.15) / 0.6) * 255);
            }
        }
        c.putImageData(img, 0, 0);
        // The fixed fade: vertical over 45% of the height at each end, sideways over a quarter of the width
        // (at most 50 px) where the band stops inside the picture; dithered into four steps of `alpha`
        const mask = fx.makeCanvas(box.w, box.h);
        const mc = mask.getContext('2d');
        const mimg = mc.createImageData(box.w, box.h);
        const md = mimg.data;
        const side = Math.min(50, Math.max(1, Math.round(box.w / 4)));
        const fadeL = box.x > 0, fadeR = box.x + box.w < fx.W;
        for (let y = 0; y < box.h; y++) {
            const ey = smooth(Math.min(y + 0.5, box.h - y - 0.5) / (box.h * 0.45));
            for (let x = 0; x < box.w; x++) {
                let ex = 1;
                if (fadeL) ex = Math.min(ex, smooth((x + 0.5) / side));
                if (fadeR) ex = Math.min(ex, smooth((box.w - x - 0.5) / side));
                const step = Math.min(4, Math.floor(ey * ex * 4 + BAYER[(y & 3) * 4 + (x & 3)] / 16));
                md[(y * box.w + x) * 4 + 3] = Math.round(step / 4 * alpha * 255);
            }
        }
        mc.putImageData(mimg, 0, 0);
        const tmp = fx.makeCanvas(box.w, box.h);
        return { areas, box, canvas, mask, tmp, every: isNum(spec.every) ? Math.max(1, spec.every) : 4, dir: spec.dir === -1 ? -1 : 1 };
    },

    /**
     * Distant lightning: now and then the area (the sky, or the whole scene where no sky shows) brightens
     * softly over about a second, with a second smaller swell, then fades. Never a hard flash.
     */
    lightning(fx, spec, areas, seed) {
        const copy = tintedCopy(fx, areas, parseColour(spec.colour) || [200, 212, 240], 0.3, 18);
        return {
            copy, seed,
            strength: isNum(spec.strength) ? Math.max(0, Math.min(1, spec.strength)) : 0.45,
            every: isNum(spec.every) ? Math.max(60, Math.round(spec.every)) : 250,
        };
    },

    /**
     * Lamp, candle or fire: a warm pool of light round the flame that breathes. The pool's brightness and its
     * reach move together through the four FLICKER_LEVELS (one copy per level, its edge a little further out
     * each step), one step at a time.
     */
    flicker(fx, spec, areas, seed) {
        const box = boxOf(areas);
        const cols = areaColours(fx.pixels, fx.W, areas);
        const tint = parseColour(spec.colour) || (cols ? mix(cols.light, [255, 196, 112], 0.45) : [255, 200, 130]);
        const at = isPoint(spec.at) ? spec.at : [box.x + box.w / 2, box.y + box.h / 2];
        const r = isNum(spec.radius) ? spec.radius : Math.max(box.w, box.h) / 2;
        const copies = FLICKER_REACH.map(k => tintedCopy(fx, areas, tint, 0.4, 34, { cx: at[0], cy: at[1], r: r * k }));
        return { copies, seed, strength: isNum(spec.strength) ? spec.strength : 0.6, fast: spec.fast === true };
    },

    /**
     * A screen: a steady glow in its own colour, a faint lighter band that scrolls slowly down it, and a few
     * short lines of its own pixels that light up and go out now and then, like figures updating. Each area is
     * one monitor's glass: the band and the lines stay inside one area, so list one area per monitor (the
     * frames and the gaps between monitors left out) and each monitor gets its own band.
     */
    screen(fx, spec, areas, seed) {
        const cols = areaColours(fx.pixels, fx.W, areas);
        const tint = parseColour(spec.colour) || (cols ? cols.light : [160, 220, 255]);
        const copy = tintedCopy(fx, areas, tint, 0.35, 14);
        const bright = tintedCopy(fx, areas, mix(tint, [255, 255, 255], 0.3), 0.4, 30);
        const band = tintedCopy(fx, areas, tint, 0.1, 38);     // the glass a little lighter, barely recoloured
        const box = boxOf(areas);
        const size = areaSize(areas);
        const lines = isNum(spec.lines) ? Math.max(0, Math.round(spec.lines)) : Math.max(2, Math.min(14, Math.round(size / 220)));
        return { copy, bright, band, seed, areas, box, lines, strength: isNum(spec.strength) ? spec.strength : 0.5 };
    },

};

const DRAW = {
    rain(ctx, st, frame) {
        ctx.save();
        clipTo(ctx, st.areas);
        for (const a of st.areas) {
            for (const layer of st.layers) {
                ctx.fillStyle = layer.colour;
                const span = a.h + layer.len;
                for (const [u, v] of layer.drops) {
                    const y = a.y - layer.len + mod(Math.floor(v * span) + layer.speed * frame, span);
                    const x0 = a.x + mod(u * a.w + st.slant * (y - a.y), a.w);
                    for (let i = 0; i < layer.len; i++) ctx.fillRect(Math.floor(x0 + st.slant * i), y + i, 1, 1);
                }
            }
        }
        ctx.restore();
        // Splashes: each slot lives five frames (the drop lands, a crown jumps up, a ring spreads flat on
        // the ground and fades), then lands somewhere else
        for (let s = 0; s < st.splashes; s++) {
            const off = Math.floor(hash3(st.seed, 91, s) * 5);
            const cycle = Math.floor((frame + off) / 5), ph = (frame + off) % 5;
            if (ph === 4) continue;
            const p = pointIn(st.ground, st.seed * 31 + s, cycle);
            if (!p) continue;
            const [x, y] = p;
            if (ph === 0) { ctx.fillStyle = st.splashHi; ctx.fillRect(x, y - 1, 1, 2); }
            else if (ph === 1) {
                ctx.fillStyle = st.splashHi; ctx.fillRect(x - 1, y - 1, 1, 1); ctx.fillRect(x + 1, y - 1, 1, 1);
                ctx.fillStyle = st.splashLo; ctx.fillRect(x, y, 1, 1);
            } else if (ph === 2) {
                ctx.fillStyle = st.splashLo; ctx.fillRect(x - 2, y - 1, 1, 1); ctx.fillRect(x + 2, y - 1, 1, 1);
                ctx.fillRect(x - 1, y, 1, 1); ctx.fillRect(x + 1, y, 1, 1);
            } else { ctx.fillStyle = st.splashLo; ctx.fillRect(x - 2, y, 1, 1); ctx.fillRect(x + 2, y, 1, 1); }
        }
    },

    windowRain(ctx, st, frame) {
        ctx.save();
        clipTo(ctx, st.areas);
        // Beads: still, a twentieth of them moved each 3 s
        const epoch = Math.floor(frame / 30);
        for (let b = 0; b < st.beads; b++) {
            const gen = b % 20 === epoch % 20 ? epoch : Math.floor(epoch / 20);
            const p = pointIn(st.areas, st.seed * 17 + b, gen, 4);
            if (!p) continue;
            ctx.fillStyle = st.beadHi; ctx.fillRect(p[0], p[1], 1, 1);
            ctx.fillStyle = st.lo; ctx.fillRect(p[0], p[1] + 1, 1, 1);
        }
        // Runners: slide down a pixel every other frame, leaving a short trail
        for (let r = 0; r < st.runners; r++) {
            const a = st.areas[r % st.areas.length];
            const life = a.h * 2 + 40;
            const off = Math.floor(hash3(st.seed, 53, r) * life);
            const cycle = Math.floor((frame + off) / life), t = (frame + off) % life;
            const x = a.x + 1 + Math.floor(hash3(st.seed, r, cycle) * Math.max(1, a.w - 2));
            const y0 = a.y + Math.floor(hash3(st.seed, r + 7, cycle) * a.h * 0.4);
            const y = y0 + Math.floor(t / 2);
            if (y >= a.y + a.h) continue;
            ctx.fillStyle = st.trail; ctx.fillRect(x, Math.max(y0, y - 4), 1, Math.min(4, y - y0));
            ctx.fillStyle = st.hi; ctx.fillRect(x, y, 1, 1);
            ctx.fillStyle = st.lo; ctx.fillRect(x, y + 1, 1, 1);
        }
        ctx.restore();
    },

    water(ctx, st, frame, fx) {
        const { box } = st;
        ctx.save();
        clipTo(ctx, st.areas);
        // Rows move together in bands; a slow swell plus a shorter ripple, rounded to whole pixels
        for (let y = box.y; y < box.y + box.h; y += st.band) {
            const depth = 0.45 + 0.55 * (y - box.y) / box.h;            // nearer rows (lower) move more
            const k = y / st.band;
            const v = Math.sin(k * 0.9 + frame * 0.55) * 0.7 + Math.sin(k * 2.3 - frame * 0.9 + 1.7) * 0.3;
            const dx = Math.round(v * st.amp * depth);
            if (!dx) continue;
            const hgt = Math.min(st.band, box.y + box.h - y);
            ctx.drawImage(fx.image, box.x, y, box.w, hgt, box.x + dx, y, box.w, hgt);
        }
        // Wave crests: each slot fades in, drifts a pixel or two, fades out, then comes back elsewhere. Length
        // and drift grow towards the viewer (lower rows), so the far water reads as fine ripples.
        const CREST_LIFE = 14;
        for (let c = 0; c < st.crests; c++) {
            const off = Math.floor(hash3(st.seed, 61, c) * CREST_LIFE);
            const cycle = Math.floor((frame + off) / CREST_LIFE), t = (frame + off) % CREST_LIFE;
            const p = pointIn(st.areas, st.seed * 7 + c, cycle, 4);
            if (!p) continue;
            const depth = (p[1] - box.y) / Math.max(1, box.h);
            if (depth < 0.08) continue;
            const len = 3 + Math.floor(depth * 6 + hash3(st.seed, c, cycle) * 2);
            const x = p[0] + Math.floor(t * (0.15 + depth * 0.25)) * (hash3(st.seed, 62, c) < 0.5 ? -1 : 1);
            const strong = t >= 4 && t < 10;
            if (t < 2 || t >= 12) continue;
            ctx.fillStyle = strong ? st.crestHi : st.crestLo;
            ctx.fillRect(x, p[1], len, 1);
            if (depth > 0.35) { ctx.fillStyle = st.trough; ctx.fillRect(x + 1, p[1] + 1, len, 1); }
        }
        // Lamplight on the water: short warm streaks on the brightest water pixels that stretch and shrink
        // (2, 4, 3, 2 pixels wide) and hand over to another spot; never a single bright dot
        const GLINT_LIFE = 8;
        for (let g = 0; g < st.glints; g++) {
            const off = Math.floor(hash3(st.seed, 71, g) * GLINT_LIFE);
            const cycle = Math.floor((frame + off) / GLINT_LIFE), ph = (frame + off) % GLINT_LIFE;
            if (ph > 3) continue;
            const p = st.spots.length
                ? st.spots[Math.floor(hash3(st.seed * 13 + g, cycle) * st.spots.length)]
                : pointIn(st.areas, st.seed * 13 + g, cycle);
            if (!p) continue;
            const w = [2, 4, 3, 2][ph];
            ctx.fillStyle = ph === 1 || ph === 2 ? st.hi : st.lo;
            ctx.fillRect(p[0] - (w >> 1), p[1], w, 1);
        }
        ctx.restore();
    },

    mist(ctx, st, frame) {
        const { box, canvas, mask, tmp } = st;
        const off = mod(st.dir * Math.floor(frame / st.every), box.w);
        // The texture tiles across its width: draw it twice, split at the offset, then keep it only where the
        // fixed fade mask allows
        const t = tmp.getContext('2d');
        t.globalCompositeOperation = 'source-over';
        t.clearRect(0, 0, box.w, box.h);
        if (box.w - off > 0) t.drawImage(canvas, 0, 0, box.w - off, box.h, off, 0, box.w - off, box.h);
        if (off > 0) t.drawImage(canvas, box.w - off, 0, off, box.h, 0, 0, off, box.h);
        t.globalCompositeOperation = 'destination-in';
        t.drawImage(mask, 0, 0);
        t.globalCompositeOperation = 'source-over';
        ctx.save();
        clipTo(ctx, st.areas);
        ctx.drawImage(tmp, box.x, box.y);
        ctx.restore();
    },

    lightning(ctx, st, frame, fx) {
        if (!st.copy || fx.still) return;
        const a = lightningAlpha(frame, st.seed, st.every) * st.strength;
        if (a <= 0) return;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.drawImage(st.copy.canvas, st.copy.box.x, st.copy.box.y);
        ctx.restore();
    },

    flicker(ctx, st, frame, fx) {
        if (fx.still) return;
        const lv = flickerStep(frame, st.seed, st.fast);
        const copy = st.copies[lv];
        if (!copy) return;
        ctx.save();
        ctx.globalAlpha = Math.min(1, FLICKER_LEVELS[lv] * st.strength);
        ctx.drawImage(copy.canvas, copy.box.x, copy.box.y);
        ctx.restore();
    },

    screen(ctx, st, frame, fx) {
        if (!st.copy) return;
        const { box } = st;
        ctx.save();
        ctx.globalAlpha = st.strength * 0.3;                  // steady: real screens do not waver
        ctx.drawImage(st.copy.canvas, box.x, box.y);
        if (st.bright) {
            const src = st.bright.canvas;
            // Lines that light and go out: each holds for 1 to 1.6 s, so it changes under once a second
            ctx.globalAlpha = Math.min(1, st.strength * 1.2);
            for (let i = 0; i < st.lines; i++) {
                const life = 10 + Math.floor(hash3(st.seed, 81, i) * 7);
                const t = fx.still ? 0 : frame + Math.floor(hash3(st.seed, 82, i) * 2 * life);
                const cycle = Math.floor(t / (2 * life));
                if (mod(t, 2 * life) >= life) continue;       // out for the second half of its cycle
                const p = pointIn(st.areas, st.seed * 3 + i, cycle, 4);
                if (!p) continue;
                // The line runs right from its point and stops at the edge of that point's own area
                const own = st.areas.find(a => pointInPoly(p[0] + 0.5, p[1] + 0.5, a.pts));
                let len = 2 + Math.floor(hash3(st.seed, i, cycle) * 5);
                while (len > 1 && !pointInPoly(p[0] + len - 0.5, p[1] + 0.5, own.pts)) len--;
                ctx.drawImage(src, p[0] - box.x, p[1] - box.y, len, 1, p[0], p[1], len, 1);
            }
        }
        if (st.band && !fx.still) {
            // On each monitor its own band scrolls down the glass, a pixel every other frame: three rows, the
            // middle one a little lighter than the two beside it, clipped to that monitor's area alone
            const src = st.band.canvas;
            st.areas.forEach((a, k) => {
                const y = a.y + mod(Math.floor(frame / 2) + Math.floor(hash3(st.seed, 83, k) * (a.h + 12)), a.h + 12) - 6;
                ctx.save();
                clipTo(ctx, [a]);
                for (let r = 0; r < 3; r++) {
                    const yy = y + r;
                    if (yy < a.y || yy >= a.y + a.h) continue;
                    ctx.globalAlpha = Math.min(1, st.strength * (r === 1 ? 0.7 : 0.35));
                    ctx.drawImage(src, a.x - box.x, yy - box.y, a.w, 1, a.x, yy, a.w, 1);
                }
                ctx.restore();
            });
        }
        ctx.restore();
    },

};

/**
 * Lightning strength (0-1) at a frame: about two cycles of `every` frames in three hold one soft swell
 * (up over three tenths of a second, a dip, a second swell, then a slow fade). It never rises by more than
 * a third in one frame.
 */
export const LIGHTNING_ENVELOPE = [0.2, 0.5, 0.8, 0.6, 0.75, 1, 0.8, 0.6, 0.42, 0.28, 0.16, 0.08];
export function lightningAlpha(frame, seed = 1, every = 250) {
    const cycle = Math.floor(frame / every);
    if (hash3(seed, 401, cycle) > 0.7) return 0;              // about one cycle in three has none
    const ENVELOPE = LIGHTNING_ENVELOPE;
    const start = Math.floor(hash3(seed, 402, cycle) * (every - ENVELOPE.length));
    const k = frame - cycle * every - start;
    return k >= 0 && k < ENVELOPE.length ? ENVELOPE[k] : 0;
}

/**
 * Flicker step (0-3) at a frame, never off while the lamp is lit. The step may change only every 5 frames
 * and then by one at most, so no more than twice a second: a random walk over the four steps that moves on
 * about three chances in four (every chance for `fast` candles). The walk restarts at the third step every
 * 32 chances and heads back there before each restart, so it needs no state and never jumps.
 * FLICKER_LEVELS is the pool's strength at each step and FLICKER_REACH its radius (a share of `radius`).
 */
export const FLICKER_LEVELS = [0.55, 0.7, 0.85, 1];
export const FLICKER_REACH = [0.78, 0.86, 0.93, 1];
export const FLICKER_EVERY = 5;
const FLICKER_EPOCH = 32;
export function flickerLevel(frame, seed = 1, fast = false) {
    return FLICKER_LEVELS[flickerStep(frame, seed, fast)];
}
export function flickerStep(frame, seed = 1, fast = false) {
    const step = Math.floor(frame / FLICKER_EVERY);
    const epoch = Math.floor(step / FLICKER_EPOCH), n = step - epoch * FLICKER_EPOCH;
    const move = fast ? 1 : 0.75;
    let lv = 2;
    for (let i = 1; i <= n; i++) {
        const left = FLICKER_EPOCH - i;                       // chances left before the restart at step 2
        if (Math.abs(lv - 2) >= left) { lv += Math.sign(2 - lv); continue; }
        const r = hash3(seed, 301 + epoch, i);
        if (r >= move) continue;
        const up = r < move / 2;
        lv = up ? (lv === 3 ? 2 : lv + 1) : (lv === 0 ? 1 : lv - 1);
    }
    return lv;
}

// ---------------------------------------------------------------------------------------------- settings

/** The level chat effects follow: the room effects' effective level, else full (reduced with reduced motion). */
export function fxLevel(w = (typeof window !== 'undefined' ? window : {})) {
    const l = w?.atmosphere?.effectiveLevel?.();
    if (l === 'full' || l === 'reduced' || l === 'off') return l;
    try { if (w?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return 'reduced'; } catch (e) { /* no media queries */ }
    return 'full';
}

/** Whether a kind draws at a level, given the player's per-effect switches. */
export function kindAllowed(kind, level, w = (typeof window !== 'undefined' ? window : {})) {
    const k = KINDS[kind];
    if (!k || level === 'off') return false;
    if (level !== 'full' && !k.cheap) return false;
    if (w?.atmosphere?.switchedOff?.(k.setting)) return false;
    return true;
}

/** Catalogue pictures a conversation has shown since the page loaded. */
const shown = new Set();

/**
 * The switches Settings should list for conversation backgrounds, as { id, label, cheap }: one for each kind
 * used by a listed picture that has been shown since the page loaded (ink can change the picture, and that
 * can't be known in advance), or that the loaded scenario names anywhere (a room's or NPC's chatBackground).
 */
export function chatSwitches(scenario, catalogue = CHAT_FX) {
    const keys = new Set(shown);
    const walk = (v, depth) => {
        if (typeof v === 'string') { if (fxEntryFor(v, catalogue)) keys.add(fxKeyFor(v)); }
        else if (v && typeof v === 'object' && depth < 12) for (const child of Object.values(v)) walk(child, depth + 1);
    };
    walk(scenario, 0);
    const used = new Set([...keys].flatMap(key => entryEffects(catalogue[key]).map(e => e.kind)));
    const ids = new Set();
    return KIND_ORDER.filter(k => used.has(k) && !ids.has(KINDS[k].setting) && ids.add(KINDS[k].setting))
        .map(k => ({ id: KINDS[k].setting, label: KINDS[k].label, cheap: KINDS[k].cheap }));
}

// The game menu reaches this through window, as it does window.atmosphere
if (typeof window !== 'undefined') window.chatBackgroundFx = { switches: chatSwitches };

// ---------------------------------------------------------------------------------------------- controller

/**
 * The effects of one background picture in one open chat.
 *   const fx = createChatBackgroundFx({ path, image, onFrame: () => renderer.render() });
 *   fx.draw(ctx, x, y, w, h)   right after the picture, with the picture's own rectangle
 *   fx.destroy()               on close or when the background changes
 * Returns null for a picture the catalogue does not list.
 */
export function createChatBackgroundFx(opts = {}) {
    const entry = fxEntryFor(opts.path, opts.catalogue || CHAT_FX);
    if (!entry || !opts.image) return null;
    if (!opts.catalogue) shown.add(fxKeyFor(opts.path));
    return new ChatBackgroundFx({ ...opts, entry });
}

export class ChatBackgroundFx {
    constructor({ path, image, entry, onFrame = null, win = (typeof window !== 'undefined' ? window : null),
        doc = (typeof document !== 'undefined' ? document : null), makeCanvas = null, now = null,
        setInterval: si = null, clearInterval: ci = null } = {}) {
        this.path = path;
        this.image = image;
        this.entry = entry;
        this.onFrame = onFrame;
        this.win = win;
        this.doc = doc;
        this.W = image.naturalWidth || image.width || 400;
        this.H = image.naturalHeight || image.height || 400;
        this.makeCanvas = makeCanvas || ((w, h) => {
            if (doc?.createElement) { const c = doc.createElement('canvas'); c.width = w; c.height = h; return c; }
            return new OffscreenCanvas(w, h);
        });
        this.now = now || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
        this._setInterval = si || ((fn, ms) => setInterval(fn, ms));
        this._clearInterval = ci || ((id) => clearInterval(id));
        this.pixels = null;
        this.layer = null;
        this.layerFrame = null;
        this.effects = null;      // prepared { kind, st } in draw order, for the current level
        this.prepared = new Map(); // place in the entry's list -> prepared effect, kept across refreshes
        this._drawing = null;     // level and kinds the effects were last set up for
        this.timer = null;
        this.destroyed = false;
        this.level = 'off';
        this.still = true;
        this._onVisibility = () => this._sync();
        this._onSettings = () => this.refresh();
        this.doc?.addEventListener?.('visibilitychange', this._onVisibility);
        this.win?.addEventListener?.('be:atmosphere-changed', this._onSettings);
        this.win?.addEventListener?.('be:display-settings-changed', this._onSettings);
        // The system's reduced-motion setting: turned on, the timer notices (_tick), but once the movement has
        // stopped there is no timer, so turning it off again is heard here
        try { this._motionQuery = this.win?.matchMedia?.('(prefers-reduced-motion: reduce)') || null; } catch (e) { this._motionQuery = null; }
        if (this._motionQuery?.addEventListener) this._motionQuery.addEventListener('change', this._onSettings);
        else this._motionQuery?.addListener?.(this._onSettings);
        this.refresh();
    }

    /**
     * Re-read the level and switches. When what draws has changed: set up any kind not yet prepared (the first
     * call is the one-time setup, as the picture loads), start or stop the timer and redraw. A setting that
     * changes neither the level nor the kinds does nothing.
     */
    refresh() {
        if (this.destroyed) return;
        const level = fxLevel(this.win || {});
        const kinds = entryEffects(this.entry)
            .map((e, i) => ({ ...e, i }))
            .filter(e => kindAllowed(e.kind, level, this.win || {}));
        const drawing = `${level}:${kinds.map(e => e.i).join()}`;
        if (drawing === this._drawing) return;
        this._drawing = drawing;
        this.level = level;
        this.still = level !== 'full';
        this._kinds = kinds;
        this._prepare();
        this.layerFrame = null;
        this._sync();
        this.onFrame?.();
    }

    get active() { return !this.destroyed && !!this._kinds && this._kinds.length > 0; }

    /** The stepped frame now: always 0 when still. */
    frame() { return this.still ? 0 : Math.floor(this.now() / FRAME_MS); }

    _sync() {
        const want = this.active && !this.still && !(this.doc && this.doc.hidden);
        if (want && this.timer === null) {
            this.timer = this._setInterval(() => this._tick(), FRAME_MS);
        } else if (!want && this.timer !== null) {
            this._clearInterval(this.timer);
            this.timer = null;
        }
    }

    _tick() {
        if (this.destroyed || (this.doc && this.doc.hidden)) return;
        // The system's reduced-motion setting raises no event here when the mission has no room atmosphere
        if (fxLevel(this.win || {}) !== this.level) { this.refresh(); return; }
        if (this.frame() !== this.layerFrame) this.onFrame?.();
    }

    /** Set up the kinds that draw now, reusing any prepared before. Reads the picture only if one is new. */
    _prepare() {
        this.effects = [];
        if (!this._kinds.length) return;
        if (this.pixels === null && this._kinds.some(e => !this.prepared.has(e.i))) {
            try {
                const c = this.makeCanvas(this.W, this.H);
                const cx = c.getContext('2d');
                cx.drawImage(this.image, 0, 0);
                this.pixels = cx.getImageData(0, 0, this.W, this.H).data;
            } catch (e) {
                this.pixels = false;      // unreadable: effects use their fallback colours, tinted copies are skipped
            }
        }
        const fx = { W: this.W, H: this.H, pixels: this.pixels || null, makeCanvas: this.makeCanvas };
        for (const { kind, spec, i } of this._kinds) {
            if (!this.prepared.has(i)) {
                let effect = null;
                const areas = normaliseAreas(spec.area ?? 'all', this.W, this.H);
                if (areas.length) {
                    try {
                        effect = { kind, st: PREPARE[kind](fx, spec, areas, (i + 1) * 7919 + (isNum(spec.seed) ? spec.seed : 0)) };
                    } catch (e) { /* one bad entry never stops the others */ }
                }
                this.prepared.set(i, effect);
            }
            const effect = this.prepared.get(i);
            if (effect) this.effects.push(effect);
        }
        if (!this.layer) this.layer = this.makeCanvas(this.W, this.H);
    }

    /** Paint the layer for a frame (exposed for tests and the offline renderer). */
    paint(frame) {
        if (!this.layer) this.layer = this.makeCanvas(this.W, this.H);
        const ctx = this.layer.getContext('2d');
        ctx.clearRect(0, 0, this.W, this.H);
        ctx.imageSmoothingEnabled = false;
        const view = { still: this.still, image: this.image };
        for (const { kind, st } of this.effects) {
            try { DRAW[kind](ctx, st, frame, view); } catch (e) { /* skip this effect this frame */ }
        }
        this.layerFrame = frame;
        return this.layer;
    }

    /** Draw the effects over the picture's own rectangle (canvas pixels), as drawBackground drew the picture. */
    draw(ctx, x, y, w, h) {
        if (!this.active || !ctx) return false;
        const frame = this.frame();
        if (frame !== this.layerFrame || !this.layer) this.paint(frame);
        const smoothing = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.layer, 0, 0, this.W, this.H, x, y, w, h);
        ctx.imageSmoothingEnabled = smoothing;
        return true;
    }

    destroy() {
        if (this.destroyed) return;
        this.destroyed = true;
        if (this.timer !== null) { this._clearInterval(this.timer); this.timer = null; }
        this.doc?.removeEventListener?.('visibilitychange', this._onVisibility);
        this.win?.removeEventListener?.('be:atmosphere-changed', this._onSettings);
        this.win?.removeEventListener?.('be:display-settings-changed', this._onSettings);
        if (this._motionQuery?.removeEventListener) this._motionQuery.removeEventListener('change', this._onSettings);
        else this._motionQuery?.removeListener?.(this._onSettings);
        this._motionQuery = null;
        this.onFrame = null;
        this.layer = null;
        this.effects = null;
        this.prepared.clear();
        this.pixels = null;
        this.image = null;
    }
}
