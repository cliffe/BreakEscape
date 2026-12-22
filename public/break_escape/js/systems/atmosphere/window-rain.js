/**
 * windowRain: drops and trickles on the glass of window sprites. Beads gather, then run down in 1 px steps at an
 * uneven pace, some pausing, some jogging sideways into a neighbour, and leave a short trail that thins out.
 *
 * Built once per room: a looping strip of FRAMES frames (each the window sprite's own size, transparent except
 * inside its panes) is drawn by script into one canvas texture. Each window in the room gets one image that shows
 * a frame of that strip, starting at its own offset, so windows are out of step. Panes come from WINDOW_PANES
 * (window-panes.js), keyed by texture name; a window with no entry gets nothing.
 *
 * Each tick the image copies its window's live position, flip, scale, visibility and alpha, and sits just above
 * the window's depth, so it is under anything hung or standing in front and under the light map like the window.
 * A destroyed window (the room was rebuilt) makes the effect look for the room's windows again.
 *
 * Scenario: atmosphere.windowRain = true | { intensity: 0..1 (default 0.5) }. Not a cheap effect: Reduced and
 * Off never build it, so the glass is clean there. update() allocates nothing.
 */
import { registerEffect } from './registry.js';
import { WINDOW_PANES } from './window-panes.js';

export const FRAMES = 80;          // loop length
export const FPS = 10;             // frames a second (an 8 s loop)
export const GRID_COLS = 8;        // frames per row of the strip texture
export const MAX_WINDOWS = 8;      // windows a room may carry rain on
export const TRAIL = 18;           // frames a trail pixel lasts
const RESCAN_TICKS = 30;           // ticks between looks for windows while a room has none
const DEPTH_STEP = 0.0005;         // above the window, below anything placed in front of it

/**
 * Palette: 0 clear, 1 trail and small beads, 2 bead, 3 running head. Muted blue-grey, but clear of the dark glass
 * (luma about 15), so the rain is seen to run at game scale 1 under the room's light.
 */
export const TONES = [null, [60, 74, 90], [90, 106, 124], [130, 146, 162]];

function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** A stable 32-bit hash of a string (seeds and per-window offsets). */
export function hashString(s) {
    let h = 2166136261;
    const str = String(s);
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
}

/** Trickles per pane for an intensity (2 to 6). */
export function tricklesPerPane(intensity) {
    const i = Number.isFinite(intensity) ? Math.min(1, Math.max(0, intensity)) : 0.5;
    return Math.max(1, Math.min(6, Math.round(2 + 4 * i)));
}

/** One trickle's plan: where its bead gathers, how long, and its run path (pane-local x, y per step). */
function planTrickle(rand, pw, ph, others) {
    const x0 = 1 + Math.floor(rand() * Math.max(1, pw - 2));
    const y0 = Math.floor(rand() * Math.max(1, Math.floor(ph * 0.4)));
    const gather = 10 + Math.floor(rand() * 20);
    const xs = [x0];
    const ys = [y0];
    let x = x0;
    let y = y0;
    // Joining: one in three jogs 1 px toward the nearest other trickle's column on its way down
    let jogAt = -1;
    let jogTo = x0;
    if (others.length && rand() < 0.34) {
        let best = others[0];
        for (const o of others) if (Math.abs(o - x0) < Math.abs(best - x0)) best = o;
        if (best !== x0) { jogTo = x0 + Math.sign(best - x0); jogAt = y0 + 2 + Math.floor(rand() * Math.max(1, ph - y0 - 3)); }
    }
    while (y < ph - 1) {
        const r = rand();
        if (r < 0.06) {                               // a long pause, as if caught on the glass
            const n = 4 + Math.floor(rand() * 5);
            for (let i = 0; i < n; i++) { xs.push(x); ys.push(y); }
            continue;
        }
        if (r < 0.2) { xs.push(x); ys.push(y); continue; }   // a short pause
        y += 1;
        if (y === jogAt) x = jogTo;
        xs.push(x); ys.push(y);
    }
    return { x0, y0, gather, xs, ys };
}

/**
 * The frames of the loop for one window type: an array of FRAMES Uint8Arrays (w * h palette indices, row major).
 * Every non-zero index lies inside a pane. Periodic: a trickle that starts near the end of the loop finishes at the
 * start of it, so the loop has no seam. Pure and deterministic for a seed.
 */
export function buildFrames(spec, seed, intensity) {
    const { w, h, panes } = spec;
    const rand = mulberry32(seed);
    const frames = [];
    for (let f = 0; f < FRAMES; f++) frames.push(new Uint8Array(w * h));
    const put = (buf, px, py, tone) => { const i = py * w + px; if (buf[i] < tone) buf[i] = tone; };
    const per = tricklesPerPane(intensity);
    for (const [px0, py0, pw, ph] of panes) {
        // Small beads clinging to the glass, each there for part of the loop
        const beads = 2 + Math.floor(rand() * 3);
        for (let b = 0; b < beads; b++) {
            const bx = Math.floor(rand() * pw);
            const by = Math.floor(rand() * ph);
            const start = Math.floor(rand() * FRAMES);
            const life = Math.floor(FRAMES * (0.4 + 0.5 * rand()));
            for (let a = 0; a < life; a++) put(frames[(start + a) % FRAMES], px0 + bx, py0 + by, 1);
        }
        const columns = [];
        for (let k = 0; k < per; k++) {
            const t = planTrickle(rand, pw, ph, columns);
            columns.push(t.x0);
            const start = Math.floor(rand() * FRAMES);
            const run = t.xs.length;
            const life = Math.min(FRAMES - 1, t.gather + run + TRAIL);
            for (let a = 0; a < life; a++) {
                const buf = frames[(start + a) % FRAMES];
                if (a < t.gather) {                    // the bead gathers: a faint dot, a bead, then a heavier bead
                    const third = a * 3 / t.gather;
                    put(buf, px0 + t.x0, py0 + t.y0, third < 1 ? 1 : 2);
                    if (third >= 2 && t.y0 + 1 < ph) put(buf, px0 + t.x0, py0 + t.y0 + 1, 2);
                    continue;
                }
                const r = a - t.gather;                // steps run so far
                const at = Math.min(r, run - 1);
                for (let j = 0; j < at; j++) {         // the trail: wet behind the head, then dimmer, then a thinning dither, then gone
                    const age = r - j;
                    if (age >= TRAIL) continue;
                    if (age >= 9 && ((t.xs[j] + t.ys[j] + age) & 1)) continue;
                    put(buf, px0 + t.xs[j], py0 + t.ys[j], age < 4 ? 2 : 1);
                }
                if (r < run) {
                    put(buf, px0 + t.xs[at], py0 + t.ys[at], 3);
                    if (t.ys[at] > 0) put(buf, px0 + t.xs[at], py0 + t.ys[at] - 1, 2);
                }
            }
        }
    }
    return frames;
}

/** The bounding box of a window type's panes in sprite pixels: { x, y, w, h }. Strip frames cover only this. */
export function paneBounds(spec) {
    let x0 = spec.w, y0 = spec.h, x1 = 0, y1 = 0;
    for (const [px, py, pw, ph] of spec.panes) {
        if (px < x0) x0 = px;
        if (py < y0) y0 = py;
        if (px + pw > x1) x1 = px + pw;
        if (py + ph > y1) y1 = py + ph;
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Draw the frames, cropped to the pane bounds, into one canvas texture (GRID_COLS a row); each frame is named by its index. */
function makeTexture(scene, ctx, key, spec, frames) {
    const textures = scene.textures;
    if (textures.exists(key)) textures.remove(key);    // a leftover from a build that was never torn down
    ctx.trackTexture(key);
    const b = paneBounds(spec);
    const rows = Math.ceil(FRAMES / GRID_COLS);
    const tex = textures.createCanvas(key, b.w * GRID_COLS, b.h * rows);
    const g = tex.getContext();
    const img = g.createImageData(b.w * GRID_COLS, b.h * rows);
    const data = img.data;
    const rowPx = b.w * GRID_COLS;
    for (let f = 0; f < FRAMES; f++) {
        const ox = (f % GRID_COLS) * b.w;
        const oy = Math.floor(f / GRID_COLS) * b.h;
        const buf = frames[f];
        for (let y = 0; y < b.h; y++) {
            for (let x = 0; x < b.w; x++) {
                const tone = buf[(b.y + y) * spec.w + b.x + x];
                if (!tone) continue;
                const c = TONES[tone];
                const i = ((oy + y) * rowPx + ox + x) * 4;
                data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
            }
        }
        tex.add(f, 0, ox, oy, b.w, b.h);
    }
    g.putImageData(img, 0, 0);
    tex.refresh();
    tex.setFilter?.(1);                               // nearest
    return key;
}

const textureKeyOf = (spr) => spr?.texture?.key;

/** True while a window sprite can still be followed. */
const alive = (spr) => !!spr && spr.active !== false && !!spr.scene;

/** A rotated window is skipped: the pane rectangles only hold for an upright sprite (flips are followed). */
const upright = (spr) => !spr.rotation;

/**
 * Fill state.windows with the room's live window sprites that have pane data (up to MAX_WINDOWS), reusing the
 * pooled images. Images for which there is no window are hidden.
 */
function scan(s, objects) {
    let n = 0;
    if (objects) {
        for (const id in objects) {
            const spr = objects[id];
            if (!alive(spr) || textureKeyOf(spr) !== s.textureName || !upright(spr)) continue;
            if (n >= MAX_WINDOWS) break;
            let e = s.windows[n];
            if (!e) {
                const img = s.scene.add.image(0, 0, s.key, 0).setOrigin(0, 0).setVisible(false);
                if (!s.ctx.track(img)) break;
                e = { spr: null, img, offset: 0, frame: -1, cx: 0, cy: 0, mx: 0, my: 0 };
                s.windows.push(e);
            }
            e.spr = spr;
            e.cx = s.bounds.x; e.cy = s.bounds.y;                                   // crop offset, upright
            e.mx = s.spec.w - s.bounds.x - s.bounds.w; e.my = s.spec.h - s.bounds.y - s.bounds.h;   // and mirrored
            e.offset = hashString(spr.objectId ?? id) % FRAMES;
            e.frame = -1;
            n++;
        }
    }
    for (let i = n; i < s.windows.length; i++) { s.windows[i].spr = null; if (s.windows[i].img.visible) s.windows[i].img.setVisible(false); }
    s.count = n;
    s.wait = 0;
}

/** Copy the window's live placement onto its rain image and pick this tick's frame. Allocates nothing. */
function follow(e, frameNow) {
    const spr = e.spr;
    const img = e.img;
    const show = spr.visible !== false && spr.alpha > 0 && upright(spr);
    if (img.visible !== show) img.setVisible(show);
    if (!show) return;
    const sx = spr.scaleX ?? 1;
    const sy = spr.scaleY ?? 1;
    const flip = spr.flipX === true;
    const flipY = spr.flipY === true;
    // The cropped strip sits at the pane bounds, mirrored inside the sprite's rectangle when the sprite is flipped
    const x = Math.round(spr.x - (spr.displayOriginX || 0) * sx + (flip ? e.mx : e.cx) * sx);
    const y = Math.round(spr.y - (spr.displayOriginY || 0) * sy + (flipY ? e.my : e.cy) * sy);
    if (img.x !== x || img.y !== y) img.setPosition(x, y);
    if (img.scaleX !== sx || img.scaleY !== sy) img.setScale(sx, sy);
    if (img.flipX !== flip) img.setFlipX(flip);
    if (img.flipY !== flipY) img.setFlipY(flipY);
    const depth = (spr.depth || 0) + DEPTH_STEP;
    if (img.depth !== depth) img.setDepth(depth);
    if (img.alpha !== spr.alpha) img.setAlpha(spr.alpha);
    const f = (frameNow + e.offset) % FRAMES;
    if (e.frame !== f) { e.frame = f; img.setFrame(f); }
}

let tickFrame = 0;                 // this tick's loop frame, set by update() for updateRoom

/** One room's tick: rescan when a window went away, then follow every window. */
function updateRoom(inst) {
    const s = inst?.state;
    if (!s || s.dead) return;
    let stale = false;
    for (let i = 0; i < s.count; i++) {
        const e = s.windows[i];
        if (!alive(e.img)) { s.dead = true; return; }   // the scene went away under us; the registry rebuilds
        if (!alive(e.spr)) { stale = true; break; }
    }
    if (stale || (s.count === 0 && ++s.wait >= RESCAN_TICKS)) {
        scan(s, typeof window !== 'undefined' ? window.rooms?.[s.roomId]?.objects : null);
    }
    for (let i = 0; i < s.count; i++) follow(s.windows[i], tickFrame);
}

export const windowRainEffect = {
    label: 'Rain on windows',
    cheap: false,
    build(roomId, cfg, ctx) {
        const scene = ctx.scene;
        if (!scene?.textures || !scene.add) return null;
        const room = typeof window !== 'undefined' ? window.rooms?.[roomId] : null;
        const objects = room?.objects;
        // One window type per room for now: the first with pane data that the room holds (the table can grow)
        let textureName = null;
        if (objects) {
            for (const id in objects) {
                const k = textureKeyOf(objects[id]);
                if (k && WINDOW_PANES[k] && upright(objects[id])) { textureName = k; break; }
            }
        }
        if (!textureName) return null;                // no pane window here: no texture, no images
        const spec = WINDOW_PANES[textureName];
        const key = `atmo_window_rain_${roomId}`;
        const frames = buildFrames(spec, hashString(`${roomId}:${textureName}`), cfg?.intensity);
        makeTexture(scene, ctx, key, spec, frames);
        const s = { roomId, scene, ctx, key, textureName, spec, bounds: paneBounds(spec), windows: [], count: 0, wait: 0, dead: false };
        scan(s, objects);
        return s;
    },
    update(time, dt, rooms) {
        tickFrame = Math.floor((time || 0) * FPS / 1000);
        rooms.forEach(updateRoom);                    // forEach with a hoisted callback: no iterator per tick
    },
    destroy(roomId, s) {
        if (!s) return;
        for (const e of s.windows) e.spr = null;
        s.windows.length = 0;
        s.count = 0;
        s.dead = true;
    },
};

registerEffect('windowRain', windowRainEffect);
