/**
 * waterLap (slice A5): animated water laid over the water painted in a room's sheet. Full level only (the key is
 * not cheap, so Reduced and Off never build it and the painted water stays as the still picture).
 *
 * Scenario (top level or a room's lighting.atmosphere), every number in tiles (32 px, fractions allowed):
 *   edges:    [{ x, y, w, h?, side, loop? }]  shore lap strip (16 px deep) on the kerb side of the rect x, y, w, h
 *             (h defaults to 1). n and s run along x; w and e run down y. Rain spray reads the same entries.
 *   rects:    [{ x, y, w, h, loop?, shape?, tint? }]  open water, loop 'sea' by default; shape 'ellipse' clips to
 *             the ellipse inside the rect (a font)
 *   channels: [{ x, y, len, dir, rows?, loop?, tint? }]  a channel flowing dir ('e', 'w', 'n' or 's') for len
 *             tiles from x, y; rows (px, default 24) crops the 24-row channel loop about its middle
 *   masks:    [[x, y, w, h]]  never drawn: stepping stones, a landing, anything standing in the water
 *   tint:     '#rrggbb' for every piece in the room (a piece's own tint wins)
 * Door lanes are never drawn either: every loaded door sprite's bounds grown by DOOR_LANE_PX are cut out. A
 * neighbour's doors can load after this room builds, so update() watches the count of loaded door sprites and
 * rebuilds the pieces (cutting the new lanes too) whenever it changes.
 *
 * Each loop sheet is 16 frames of one row (shore and font 6 fps, sea and channel 8 fps; the font loop is drawn for
 * one 100 x 32 ellipse rect, the lodge font). A shore strip is one
 * TileSprite showing a reversed copy of the sheet: the 64 px tile k at time f shows sheet frame (f - k), so
 * neighbouring tiles are a frame apart and the lap travels along the strip (as make_water_composites.py draws it).
 * The sea's frame is 256 px wide so its swells repeat less often; its sheet is then MAX_TEXTURE_PX wide, the limit.
 * A sea or channel strip is a TileSprite of one frame at a time, so every tile shows the same frame (the channel
 * sheet itself scrolls east, so its tiles join without a step). An ellipse over
 * MAX_ELLIPSE_W px wide is not drawn (its canvas would pass MAX_TEXTURE_PX). Sheets load on first use, so only missions that set the key fetch them. The overlay sits just
 * above the room's 'room' tile layer, under people and under the light map. update() allocates nothing.
 */
import { registerEffect } from './registry.js';
import { roomLayerDepths } from '../../utils/room-stacking.js';

export const TILE = 32;
export const FRAMES = 16;
export const FPS = 8;
export const FRAME_MS = 1000 / FPS;
export const EDGE_PX = 16;                 // depth of the shore strip
export const DOOR_LANE_PX = 64;            // kept clear round every door sprite
export const MAX_PIECES = 48;              // sprites one room's water may use (the registry's room cap still applies)
export const DEPTH_ABOVE_ROOM = 0.05;      // over the 'room' tile layer (layerDepth.other), far under feet-y depths

export const MAX_TEXTURE_PX = 4096;       // the most a canvas texture may span either way (many phones stop there)
export const MAX_ELLIPSE_W = MAX_TEXTURE_PX / FRAMES;   // an ellipse's canvas holds its 16 frames side by side

// stagger: tile k of a strip shows frame (t - k) (tools/eh_art/make_water_composites.py run()); the sea is not
// staggered, every tile shows frame t
export const LOOPS = {
    sea:     { key: 'atmo_water_sea',     url: 'atmosphere/water/sea_surface_256x128.png', fw: 256, fh: 128, fps: 8, stagger: false },
    shore:   { key: 'atmo_water_shore',   url: 'atmosphere/water/shore_lap.png',    fw: 64, fh: 16, fps: 6, stagger: true },
    // the flow scrolls about 4 px east a frame (64 px over 16), so every tile shows frame t and the joins are seamless
    channel: { key: 'atmo_water_channel', url: 'atmosphere/water/channel_flow.png', fw: 64, fh: 24, fps: 8, stagger: false },
    // drawn for one 100 x 32 ellipse rect (the lodge font): drip ripples and a rim slosh
    font:    { key: 'atmo_water_font',    url: 'atmosphere/water/font_lap.png',     fw: 100, fh: 32, fps: 6, stagger: false },
};
for (const l of Object.values(LOOPS)) {
    l.reversedKey = `${l.key}_rev`;
    l.frameNames = Array.from({ length: FRAMES }, (_, f) => `f${f}`);
}
const DEFAULT_LOOP = { edge: 'shore', rect: 'sea', channel: 'channel' };

const px = (t) => Math.round(Number(t) * TILE);
const num = (v) => typeof v === 'number' && Number.isFinite(v);

/** '#rrggbb' as a number, or null. */
export function parseTint(t) {
    return typeof t === 'string' && /^#[0-9a-fA-F]{6}$/.test(t) ? parseInt(t.slice(1), 16) : null;
}

/** The loop frame shown at `time` ms at `fps` (default 8; the shore loop runs at 6). */
export function frameAt(time, fps = FPS) {
    const f = Math.floor((time || 0) / (1000 / fps)) % FRAMES;
    return f < 0 ? f + FRAMES : f;
}

function clampRect(r, roomW, roomH) {
    const x0 = Math.max(0, r.x), y0 = Math.max(0, r.y);
    const x1 = Math.min(roomW, r.x + r.w), y1 = Math.min(roomH, r.y + r.h);
    return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

/**
 * The runs a config asks for, in room pixels, clamped to the room. A run is { loop, orient, flipY, rect, vBase,
 * tint, ellipse }: orient 'e' (as drawn), 'w' (mirrored along x), 's' (turned 90 clockwise), 'n' (90 anticlockwise).
 * Unknown loop names and malformed entries are skipped.
 */
export function runsFor(cfg, roomW, roomH) {
    const out = [];
    if (!cfg || typeof cfg !== 'object') return out;
    const roomTint = parseTint(cfg.tint);
    const add = (loop, orient, flipY, raw, vBase, tint, ellipse, edge = false) => {
        if (!LOOPS[loop]) return;
        const rect = clampRect(raw, roomW, roomH);
        if (rect) out.push({ loop, orient, flipY, rect, vBase, tint: tint ?? roomTint, ellipse, edge });
    };
    for (const e of Array.isArray(cfg.edges) ? cfg.edges : []) {
        if (!e || !num(e.x) || !num(e.y) || !(e.w > 0)) continue;
        const x = px(e.x), y = px(e.y), w = px(e.w), h = px(num(e.h) && e.h > 0 ? e.h : 1);
        const loop = e.loop || DEFAULT_LOOP.edge;
        if (e.side === 'n') add(loop, 'e', false, { x, y, w, h: EDGE_PX }, 0, null, false, true);
        else if (e.side === 's') add(loop, 'e', true, { x, y: y + h - EDGE_PX, w, h: EDGE_PX }, 0, null, false, true);
        else if (e.side === 'w') add(loop, 'n', false, { x, y, w: EDGE_PX, h }, 0, null, false, true);
        else if (e.side === 'e') add(loop, 's', false, { x: x + w - EDGE_PX, y, w: EDGE_PX, h }, 0, null, false, true);
    }
    for (const r of Array.isArray(cfg.rects) ? cfg.rects : []) {
        if (!r || !num(r.x) || !num(r.y) || !(r.w > 0) || !(r.h > 0)) continue;
        add(r.loop || DEFAULT_LOOP.rect, 'e', false, { x: px(r.x), y: px(r.y), w: px(r.w), h: px(r.h) }, 0, parseTint(r.tint), r.shape === 'ellipse');
    }
    for (const c of Array.isArray(cfg.channels) ? cfg.channels : []) {
        if (!c || !num(c.x) || !num(c.y) || !(c.len > 0) || !['e', 'w', 'n', 's'].includes(c.dir)) continue;
        const loop = c.loop || DEFAULT_LOOP.channel;
        const fh = LOOPS[loop]?.fh || 24;
        const rows = Math.max(1, Math.min(fh, Math.round(num(c.rows) ? c.rows : fh)));
        const vBase = Math.floor((fh - rows) / 2);
        const x = px(c.x), y = px(c.y), len = px(c.len);
        const raw = c.dir === 'e' || c.dir === 'w' ? { x, y, w: len, h: rows } : { x, y, w: rows, h: len };
        add(loop, c.dir, false, raw, vBase, parseTint(c.tint), false);
    }
    return out;
}

/** Masks ([[x, y, w, h]] in tiles) as room-pixel rects. */
export function maskRects(cfg) {
    const out = [];
    for (const m of Array.isArray(cfg?.masks) ? cfg.masks : []) {
        if (!Array.isArray(m) || m.length !== 4 || !m.every(num) || !(m[2] > 0) || !(m[3] > 0)) continue;
        out.push({ x: px(m[0]), y: px(m[1]), w: px(m[2]), h: px(m[3]) });
    }
    return out;
}

const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** `rect` minus every hole, as non-overlapping rects (integer in, integer out). */
export function subtractRects(rect, holes) {
    let pieces = [rect];
    for (const h of holes) {
        const next = [];
        for (const p of pieces) {
            if (!overlaps(p, h)) { next.push(p); continue; }
            const top = h.y - p.y, bottom = p.y + p.h - (h.y + h.h);
            const y0 = Math.max(p.y, h.y), y1 = Math.min(p.y + p.h, h.y + h.h);
            if (top > 0) next.push({ x: p.x, y: p.y, w: p.w, h: top });
            if (bottom > 0) next.push({ x: p.x, y: h.y + h.h, w: p.w, h: bottom });
            if (h.x > p.x) next.push({ x: p.x, y: y0, w: h.x - p.x, h: y1 - y0 });
            if (h.x + h.w < p.x + p.w) next.push({ x: h.x + h.w, y: y0, w: p.x + p.w - (h.x + h.w), h: y1 - y0 });
        }
        pieces = next;
    }
    return pieces;
}

/**
 * Where a piece of a run sits as a sprite (origin 0, 0): its pivot (x, y, room px), its size along and across the
 * strip, its angle and flips, and (u0, v0), the strip coordinates of the sprite's own top-left texel, so cut pieces
 * line up. The pivot is the piece's top-left, or the corner a quarter turn swings the sprite round, so every
 * position is a whole pixel and no centre falls on a half pixel (odd widths included).
 */
export function pieceGeometry(run, p) {
    const r = run.rect;
    const g = { x: p.x, y: p.y, along: p.w, across: p.h, angle: 0, flipX: false, flipY: run.flipY, u0: p.x - r.x, v0: p.y - r.y };
    if (run.orient === 'w') { g.flipX = true; g.u0 = r.x + r.w - (p.x + p.w); }
    else if (run.orient === 's') { g.angle = 90; g.x = p.x + p.w; g.along = p.h; g.across = p.w; g.u0 = p.y - r.y; g.v0 = r.x + r.w - (p.x + p.w); }
    else if (run.orient === 'n') { g.angle = -90; g.y = p.y + p.h; g.along = p.h; g.across = p.w; g.u0 = r.y + r.h - (p.y + p.h); g.v0 = p.x - r.x; }
    if (run.flipY) g.v0 = r.y + r.h - (p.y + p.h);
    g.v0 += run.vBase;
    return g;
}

/**
 * tilePositionX for a strip piece at frame f, on the strip texture stripTexture() returns: tile i under the strip
 * shows that texture's frame (i - f). A staggered loop's texture holds the sheet's frames in reverse order, so the
 * tile shows sheet frame (f - i): forward in time, and the lap travels along +u, as in make_water_composites.py.
 */
export function tileX(u0, f, fw = 64) {
    const sheet = fw * FRAMES;
    return (((u0 - f * fw) % sheet) + sheet) % sheet;
}

/** The [start, end) columns of row `row` inside a w x h ellipse (end <= start when the row is empty). */
export function ellipseSpan(w, h, row) {
    const dy = (row + 0.5 - h / 2) / (h / 2);
    if (Math.abs(dy) >= 1) return [0, 0];
    const half = (w / 2) * Math.sqrt(1 - dy * dy);
    return [Math.round(w / 2 - half), Math.round(w / 2 + half)];
}

/** Room-pixel rects no water may cover: every loaded door sprite's bounds grown by DOOR_LANE_PX. */
export function doorHoles(rooms, origin) {
    const out = [];
    for (const id in rooms || {}) {
        const doors = rooms[id]?.doorSprites;
        if (!Array.isArray(doors)) continue;
        for (const d of doors) {
            if (!d || !num(d.x) || !num(d.y)) continue;
            const dw = num(d.displayWidth) && d.displayWidth > 0 ? d.displayWidth : TILE;
            const dh = num(d.displayHeight) && d.displayHeight > 0 ? d.displayHeight : TILE * 2;
            const left = d.x - (num(d.originX) ? d.originX : 0.5) * dw - origin.x;
            const top = d.y - (num(d.originY) ? d.originY : 0.5) * dh - origin.y;
            out.push({
                x: Math.floor(left - DOOR_LANE_PX), y: Math.floor(top - DOOR_LANE_PX),
                w: Math.ceil(dw + DOOR_LANE_PX * 2), h: Math.ceil(dh + DOOR_LANE_PX * 2),
            });
        }
    }
    return out;
}

/** How many door sprites are loaded across every room: a change means some room's doors loaded or went. */
export function doorCount(rooms) {
    let n = 0;
    for (const id in rooms || {}) {
        const doors = rooms[id]?.doorSprites;
        if (Array.isArray(doors)) n += doors.length;
    }
    return n;
}

/**
 * The texture a strip of `loop` is a TileSprite of, made once per loop and kept (like the sheet). A staggered loop
 * gets a copy of the sheet with frame j holding sheet frame (-j mod 16), so a tile wide strip plays forward in time
 * and the lap travels along +u. The sea gets one named frame per sheet frame (f0..f15) and swaps the whole strip
 * from frame to frame, so it is not staggered. Returns { key, frame } for the first frame (frame undefined if none).
 */
function stripTexture(scene, loop) {
    if (!loop.stagger) {
        const tex = scene.textures.get(loop.key);
        if (tex && !tex.has?.(loop.frameNames[0])) {
            loop.frameNames.forEach((name, f) => tex.add(name, 0, f * loop.fw, 0, loop.fw, loop.fh));
        }
        return { key: loop.key, frame: loop.frameNames[0] };
    }
    if (!scene.textures.exists(loop.reversedKey)) {
        const src = scene.textures.get(loop.key)?.getSourceImage?.();
        if (!src) return { key: loop.key };
        const tex = scene.textures.createCanvas(loop.reversedKey, loop.fw * FRAMES, loop.fh);
        const g = tex.getContext();
        g.imageSmoothingEnabled = false;
        for (let j = 0; j < FRAMES; j++) g.drawImage(src, ((FRAMES - j) % FRAMES) * loop.fw, 0, loop.fw, loop.fh, j * loop.fw, 0, loop.fw, loop.fh);
        tex.refresh();
    }
    return { key: loop.reversedKey };
}

/** Draw an ellipse run's 16 frames side by side into a canvas texture, leaving out the holes. */
function makeEllipseTexture(scene, ctx, key, run, holes, src, loop) {
    const { w, h } = run.rect;
    const tex = scene.textures.createCanvas(key, w * FRAMES, h);
    const g = tex.getContext();
    g.imageSmoothingEnabled = false;
    for (let row = 0; row < h; row++) {
        const [a, b] = ellipseSpan(w, h, row);
        if (b <= a) continue;
        // the row's span minus any hole that covers this row (room px -> run px)
        let spans = [[a, b]];
        for (const hole of holes) {
            const ry = run.rect.y + row;
            if (ry < hole.y || ry >= hole.y + hole.h) continue;
            const h0 = hole.x - run.rect.x, h1 = h0 + hole.w;
            const next = [];
            for (const [s, e] of spans) {
                if (h1 <= s || h0 >= e) { next.push([s, e]); continue; }
                if (h0 > s) next.push([s, h0]);
                if (h1 < e) next.push([h1, e]);
            }
            spans = next;
        }
        const sy = row % loop.fh;
        for (let f = 0; f < FRAMES; f++) {
            for (const [s, e] of spans) {
                let x = s;
                while (x < e) {
                    const tx = x % loop.fw;
                    const n = Math.min(e - x, loop.fw - tx);
                    g.drawImage(src, f * loop.fw + tx, sy, n, 1, f * w + x, row, n, 1);
                    x += n;
                }
            }
        }
    }
    for (let f = 0; f < FRAMES; f++) tex.add(f, 0, f * w, 0, w, h);
    tex.refresh();
    tex.setFilter?.(1);
    return key;
}

function makeSprites(s, scene, ctx) {
    const rooms = typeof window !== 'undefined' ? window.rooms : null;
    const holes = [...s.masks, ...doorHoles(rooms, s.origin)];
    s.doorSig = doorCount(rooms);
    // Open water and channels first, shore strips after them (same depth: later sprites draw on top of earlier ones)
    const order = s.runs.map((run, i) => i).sort((a, b) => (s.runs[a].edge ? 1 : 0) - (s.runs[b].edge ? 1 : 0) || a - b);
    order.forEach((i) => {
        const run = s.runs[i];
        const loop = LOOPS[run.loop];
        if (s.pieces.length >= MAX_PIECES) return;
        if (run.ellipse) {
            // A canvas wider than MAX_TEXTURE_PX fails to upload on many phones: draw no font, the painted one stays
            if (run.rect.w > MAX_ELLIPSE_W || run.rect.h > MAX_TEXTURE_PX) return;
            const src = scene.textures.get(loop.key)?.getSourceImage?.();
            if (!src) return;
            const key = ctx.trackTexture(`atmo_water_ellipse_${ctx.roomId}_${i}`);
            if (!scene.textures.exists(key)) makeEllipseTexture(scene, ctx, key, run, holes, src, loop);
            const r = run.rect;
            const spr = scene.add.image(s.origin.x + r.x, s.origin.y + r.y, key, 0).setOrigin(0, 0).setDepth(s.depth);
            if (run.tint !== null) spr.setTint(run.tint);
            if (!ctx.track(spr)) return;
            s.pieces.push({ spr, ellipse: true, u0: 0, fw: loop.fw, fps: loop.fps, key, frame: -1 });
            return;
        }
        const strip = stripTexture(scene, loop);
        for (const p of subtractRects(run.rect, holes)) {
            if (s.pieces.length >= MAX_PIECES) break;
            const g = pieceGeometry(run, p);
            const spr = scene.add.tileSprite(s.origin.x + g.x, s.origin.y + g.y, g.along, g.across, strip.key, strip.frame)
                .setOrigin(0, 0).setDepth(s.depth);
            if (g.angle) spr.setAngle(g.angle);
            if (g.flipX) spr.setFlipX(true);
            if (g.flipY) spr.setFlipY(true);
            if (run.tint !== null) spr.setTint(run.tint);
            spr.setTilePosition(tileX(g.u0, 0, loop.fw), g.v0);
            if (!ctx.track(spr)) return;
            s.pieces.push({ spr, ellipse: false, names: loop.stagger ? null : loop.frameNames, u0: g.u0, v0: g.v0, fw: loop.fw, fps: loop.fps, frame: -1 });
        }
    });
    s.ready = true;
}

/** Drop every piece (and ellipse texture) and build them again against the doors loaded now. */
function recut(s, ctx) {
    for (const p of s.pieces) {
        ctx.untrack?.(p.spr);
        try { p.spr.destroy?.(); } catch (e) { /* gone */ }
        if (p.key && s.scene.textures?.exists?.(p.key)) s.scene.textures.remove(p.key);
    }
    s.pieces.length = 0;
    makeSprites(s, s.scene, ctx);
}

function stopWaiting(s) {
    for (const [event, fn] of s.waits) { try { s.scene.load?.off?.(event, fn); } catch (e) { /* loader gone */ } }
    s.waits.length = 0;
}

export const waterLapEffect = {
    label: 'Water foam',
    cheap: false,
    build(roomId, cfg, ctx) {
        const scene = ctx.scene;
        const rooms = typeof window !== 'undefined' ? window.rooms : null;
        const room = rooms?.[roomId];
        if (!scene || !room?.position || !room.map) return null;
        const runs = runsFor(cfg, room.map.widthInPixels, room.map.heightInPixels);
        if (!runs.length) return null;
        const origin = { x: room.position.x, y: room.position.y };
        const s = {
            scene, runs, origin, pieces: [], waits: [], ready: false, dead: false, doorSig: 0,
            masks: maskRects(cfg),
            depth: roomLayerDepths(room.map.width, room.position).other + DEPTH_ABOVE_ROOM,
        };
        const missing = [...new Set(runs.map(r => r.loop))].filter(l => !scene.textures.exists(LOOPS[l].key));
        if (!missing.length) { makeSprites(s, scene, ctx); return s; }
        // Load the sheets this room needs, then make the sprites; destroy() drops the listeners if it comes first
        let left = missing.length;
        for (const l of missing) {
            const event = `filecomplete-image-${LOOPS[l].key}`;
            const fn = () => {
                if (s.dead || --left > 0) return;
                stopWaiting(s);
                makeSprites(s, scene, ctx);
            };
            scene.load.once(event, fn);
            s.waits.push([event, fn]);
            scene.load.image(LOOPS[l].key, LOOPS[l].url);
        }
        if (!scene.load.isLoading?.()) scene.load.start();
        return s;
    },
    update(time, dt, rooms) {
        const doors = typeof window !== 'undefined' ? window.rooms : null;
        const doorsNow = doorCount(doors);
        for (const { state: s, ctx } of rooms.values()) {
            if (!s || !s.ready) continue;
            if (ctx && s.doorSig !== doorsNow) recut(s, ctx);
            for (let i = 0; i < s.pieces.length; i++) {
                const p = s.pieces[i];
                const f = frameAt(time, p.fps);
                if (p.frame === f) continue;
                p.frame = f;
                if (p.ellipse) p.spr.setFrame(f);
                else if (p.names) p.spr.setFrame(p.names[f]);   // the sea: the whole strip shows frame f
                else p.spr.tilePositionX = tileX(p.u0, f, p.fw);
            }
        }
    },
    destroy(roomId, s) {
        if (!s) return;
        s.dead = true;
        stopWaiting(s);
        s.pieces.length = 0;   // the sprites and textures are the registry's (ctx.track, ctx.trackTexture)
    },
};

registerEffect('waterLap', waterLapEffect);
