/**
 * Door caps: the painted wall top carried over a door. The default door art (door_32, door_sheet,
 * door_side_sheet_32) has a plain white cap where the door meets the wall's top band. In a room with a
 * `wallTop` (systems/wall-tops.js) the band is stone, oak or plank, so the white cap broke it. doors.js calls
 * window.DoorCaps.bind(sprite, { axis, tint }) on every flat door sprite it makes; the sprite then shows a
 * painted copy of its texture, made once per placement, in which each near-white cap pixel takes the colour of
 * the painted band behind it.
 *
 * Which room's band: the room drawn on top at that pixel. Room layers sort by roomWorldY (utils/room-stacking.js
 * roomLayerDepths), so where a north and a south room overlap the south room shows (N/S caps take the larger
 * y). A shared east/west column shows the west room (seamDepthBias falls eastward and rooms.js hides the east
 * room's copy of the column), so side caps take the smaller x. A cap pixel whose top room has no wallTop stays
 * white, as that room's own band does. A side cap with no band straight behind it (the shared column's other
 * side) takes the band from the same row of that room's cell instead; a row with no band stays white.
 *
 * Nothing is read or made when no room under the door has a wallTop: the sprite is left exactly as it was.
 * A room that has a wallTop but whose sheet or map is not loaded yet leaves the sprite pending; the texture
 * manager's addtexture event and the tilemap cache's add event retry it (no per-frame check).
 *
 * Styled N/S sheets (door_eh_lodge_*_ns) paint their own header with no near-white pixel, so they come out
 * unchanged and no copy is kept. Only near-white (min channel >= 240), fully opaque pixels change; the leaf
 * (200-239), frame and outline never do. With a style tint the cap colour is divided by the tint, so the
 * multiply gives the band's colour back, but only up to the tint: where a band channel is above the tint's, the
 * cap shows the tint's value (darker than the band by the difference; band maxima are about 182, 159, 140, so
 * tints at or above #b09986 stay within 6/255). Painting the tint into the copy would need the sprite untinted,
 * and doors.js, door-gates.js and the interactions.js door highlight all set door tints.
 *
 * Animation: the sprite's own anims.setCurrentFrame (every play, playReverse and frame step goes through it)
 * and setTexture (door-gates.js's closing swap) are wrapped per sprite to land on the painted copy of the same
 * frame. Textures are cached per (source, placement, tint) as `<src>__dc_<left>_<top>_<flip>_<tint>` and removed,
 * with the cache, on the scene's shutdown, so a room rebuilt at the same place makes nothing new.
 */
import { resolveSpec } from './wall-tops.js';

export const NEAR_WHITE = 240;
export const isCapPixel = (d, i) => d[i + 3] === 255 && Math.min(d[i], d[i + 1], d[i + 2]) >= NEAR_WHITE;
export const capKey = (src, left, top, flip, tint) => `${src}__dc_${left}_${top}_${flip ? 1 : 0}_${tint ? tint.slice(1) : 'none'}`;
export const isCapKey = (key) => typeof key === 'string' && key.includes('__dc_');

/** Rooms whose rect holds (x, y), the one drawn on top first: N/S larger y first, side smaller x first. */
export function roomsAt(rects, x, y, axis) {
    return roomsOver(rects, { left: x, top: y, w: 1, h: 1 }, axis);
}

/** Rooms whose rect meets rect { left, top, w, h }, in the same top-first order. */
export function roomsOver(rects, { left, top, w, h }, axis) {
    const out = [];
    for (const [id, r] of Object.entries(rects || {})) {
        if (r && r.x < left + w && r.x + r.w > left && r.y < top + h && r.y + r.h > top) out.push({ id, ...r });
    }
    out.sort(axis === 'ns' ? (a, b) => (b.y - a.y) || (a.x - b.x) : (a, b) => (a.x - b.x) || (b.y - a.y));
    return out;
}

/**
 * The raw and painted pixels of room `room` over the world rect (left, top, w, h), from the room map's column
 * draw list. Returns { raw, painted } (RGBA, w x h) or null when the room's map is not given.
 * drawList(json, col, y0, h) is DoorStyles.wallCutDrawList; liveKey(roomId, name) the painted key (or name);
 * readPixels(key, sx, sy, sw, sh) RGBA or null.
 */
export function behindPixels(room, json, rect, { drawList, liveKey, readPixels }) {
    if (!json || !drawList) return null;
    const { left, top, w, h } = rect;
    const tw = json.tilewidth || 32;
    const raw = new Uint8ClampedArray(w * h * 4), painted = new Uint8ClampedArray(w * h * 4);
    const colA = Math.floor((left - room.x) / tw), colB = Math.floor((left + w - 1 - room.x) / tw);
    for (let col = colA; col <= colB; col++) {
        const colX = room.x + col * tw;
        for (const t of drawList(json, col, top - room.y, h)) {
            const pk = liveKey(room.id, t.key);
            const a = readPixels(t.key, t.sx, t.sy, t.sw, t.sh);
            const b = pk && pk !== t.key ? readPixels(pk, t.sx, t.sy, t.sw, t.sh) : a;
            if (!a || !b) continue;
            for (let ty = 0; ty < t.sh; ty++) {
                const y = t.dy + ty;
                if (y < 0 || y >= h) continue;
                for (let tx = 0; tx < t.sw; tx++) {
                    const x = colX + (t.dx || 0) + tx - left;
                    if (x < 0 || x >= w) continue;
                    const s = (ty * t.sw + tx) * 4, o = (y * w + x) * 4;
                    if (a[s + 3] > 0) for (let k = 0; k < 4; k++) raw[o + k] = a[s + k];
                    if (b[s + 3] > 0) for (let k = 0; k < 4; k++) painted[o + k] = b[s + k];
                }
            }
        }
    }
    return { raw, painted };
}

/** Painted band colour at buffer index o of a behindPixels result, or null when the pixel is not band. */
export function bandColourAt(behind, o) {
    const { raw, painted } = behind;
    if (!isCapPixel(raw, o)) return null;
    if (painted[o + 3] !== 255 || Math.min(painted[o], painted[o + 1], painted[o + 2]) >= NEAR_WHITE) return null;
    return [painted[o], painted[o + 1], painted[o + 2]];
}

/**
 * A side door's cap can sit where the room on top has no band (a shared column, where the west room's wall is
 * at the other side of the cell): the n-th pixel of the first run of band in row y of a behindPixels result of
 * width w, or null when the row has no band. A run shorter than n+1 gives its last pixel.
 */
export function rowBandColour(behind, w, y, n) {
    let found = null, k = 0;
    for (let x = 0; x < w; x++) {
        const c = bandColourAt(behind, (y * w + x) * 4);
        if (!c) { if (found) break; continue; }
        found = c;
        if (k++ === n) break;
    }
    return found;
}

/**
 * Paint the cap pixels of every frame of a door image. src is RGBA (width x height); frames
 * [{ x, y, w, h }] in the image; place { left, top, flip } puts frame pixel (fx, fy) at world
 * (left + (flip ? w-1-fx : fx), top + fy); band(wx, wy, n) gives [r, g, b] or null, n being the pixel's place
 * (from 0, west to east as drawn) in its row's run of cap pixels; tint '#rrggbb' or null.
 * Returns { data, changed } (a new buffer) .
 */
export function paintCaps(src, width, frames, place, band, tint = null) {
    const data = new Uint8ClampedArray(src);
    const t = tint ? [1, 3, 5].map(i => parseInt(tint.slice(i, i + 2), 16)) : null;
    let changed = 0;
    for (const f of frames) {
        for (let fy = 0; fy < f.h; fy++) {
            let run = 0;
            for (let x = 0; x < f.w; x++) {
                const fx = place.flip ? f.w - 1 - x : x;
                const i = ((f.y + fy) * width + f.x + fx) * 4;
                if (!isCapPixel(src, i)) { run = 0; continue; }
                const c = band(place.left + x, place.top + fy, run++);
                if (!c) continue;
                for (let k = 0; k < 3; k++) data[i + k] = t && t[k] > 0 ? Math.min(255, Math.round(c[k] * 255 / t[k])) : c[k];
                changed++;
            }
        }
    }
    return { data, changed };
}

function defaultReadPixels(scene) {
    const cache = new Map();
    let canvas = null;
    return (key, sx, sy, sw, sh) => {
        const ck = `${key}|${sx}|${sy}|${sw}|${sh}`;
        if (cache.has(ck)) return cache.get(ck);
        const img = scene?.textures?.get?.(key)?.getSourceImage?.();
        let out = null;
        if (img && typeof document !== 'undefined') {
            canvas ??= document.createElement('canvas');
            canvas.width = sw; canvas.height = sh;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.clearRect(0, 0, sw, sh);
            ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
            out = ctx.getImageData(0, 0, sw, sh).data;
        }
        cache.set(ck, out);
        return out;
    };
}

/**
 * The door-cap service. Deps: getScene(), getScenario(), roomRects() -> { id: {x, y, w, h} },
 * mapJson(roomId) -> raw Tiled json or null, drawList (DoorStyles.wallCutDrawList), liveKey(roomId, name),
 * readPixels(scene) -> (key, sx, sy, sw, sh) => RGBA | null (a canvas reader by default), warn.
 */
export function createDoorCaps(deps = {}) {
    const { getScene, getScenario, roomRects, mapJson, warn = (m) => console.warn(m) } = deps;
    const cache = new Map();   // cap key -> cap key, or null when the copy would change nothing
    const made = new Set();    // texture keys made in the current scene
    const pending = new Set(); // sprites waiting for a room's sheet or map
    let hookedScene = null, reader = null, unhook = null;
    let failed = false;

    // A cap is decoration: nothing here may stop a room's doors (or an animation step), so a throw is
    // reported once and the door is left as it is.
    const fail = (e) => {
        if (failed) return;
        failed = true;
        warn(`DoorCaps: left a door unpainted: ${e?.message || e}`);
    };

    const clear = () => {
        const scene = hookedScene;
        for (const k of made) { try { scene?.textures?.remove?.(k); } catch (_) { /* scene gone */ } }
        made.clear(); cache.clear(); pending.clear();
        try { unhook?.(); } catch (_) { /* scene gone */ }
        unhook = null; hookedScene = null; reader = null;
    };

    const retry = (key) => {
        const ids = new Set(Object.entries(getScenario?.()?.rooms || {}).filter(([, r]) => r?.type === key).map(([id]) => id));
        if (!ids.size) return;
        for (const s of [...pending]) {
            if (!s?.scene || s.active === false) { pending.delete(s); continue; }
            if (s._doorCap?.waitFor?.some(id => ids.has(id))) { pending.delete(s); apply(s); }
        }
    };

    const hook = (scene) => {
        if (hookedScene === scene) return;
        if (hookedScene) clear();
        hookedScene = scene;
        reader = (deps.readPixels || defaultReadPixels)(scene);
        scene.events?.once?.('shutdown', clear);
        const onTex = (key) => retry(key);
        const onMap = (_cache, key) => retry(key);
        scene.textures?.on?.('addtexture', onTex);
        scene.cache?.tilemap?.events?.on?.('add', onMap);
        unhook = () => {
            scene.textures?.off?.('addtexture', onTex);
            scene.cache?.tilemap?.events?.off?.('add', onMap);
        };
    };

    const specFor = (id) => resolveSpec(getScenario?.(), id);

    // The rooms whose band could show under the sprite's rect; null when none has a wallTop.
    const roomsUnder = (b) => {
        const rects = roomRects?.() || {};
        const out = [];
        for (const [id, r] of Object.entries(rects)) {
            if (!r || r.x >= b.left + b.w || r.x + r.w <= b.left || r.y >= b.top + b.h || r.y + r.h <= b.top) continue;
            out.push(id);
        }
        return out.some(id => specFor(id)) ? out : null;
    };

    const frameList = (tex) => {
        const names = (tex.getFrameNames?.() || []).filter(n => n !== '__BASE');
        const list = names.map(n => tex.get(n)).filter(Boolean);
        if (!list.length) { const f = tex.get('__BASE'); if (f) list.push(f); }
        return list.map(f => ({ name: f.name, x: f.cutX, y: f.cutY, w: f.cutWidth, h: f.cutHeight }));
    };

    // The painted copy of texture `src` for binding b, building it if needed: a key, null (nothing to paint),
    // or undefined (a room is not ready; b.waitFor names it).
    const capFor = (scene, b, src) => {
        if (!src || isCapKey(src)) return src || null;
        const key = capKey(src, b.left, b.top, b.flip, b.tint);
        try {
            return buildCap(scene, b, src, key);
        } catch (e) {
            fail(e);
            cache.set(key, null); // not retried on every animation step
            return null;
        }
    };

    const buildCap = (scene, b, src, key) => {
        if (cache.has(key)) {
            const k = cache.get(key);
            if (k === null || scene.textures.exists(k)) return k;
            made.delete(k); cache.delete(key);
        }
        const tex = scene.textures.get(src);
        const img = tex?.getSourceImage?.();
        if (!img?.width || !img?.height) return null;
        const frames = frameList(tex);
        if (!frames.length) return null;
        const scenario = getScenario?.();
        const rects = roomRects?.() || {};
        const behinds = new Map();
        const waitFor = [];
        // The band of room `id` over the sprite's rows, from world x `left` for the sprite's width.
        const behindOf = (id, left = b.left) => {
            const ck = `${id}|${left}`;
            if (behinds.has(ck)) return behinds.get(ck);
            let v = null;
            if (specFor(id)) {
                const type = scenario?.rooms?.[id]?.type;
                const json = mapJson?.(id, scene);
                if (!json || !type || !scene.textures.exists(type)) { if (!waitFor.includes(id)) waitFor.push(id); }
                else {
                    const liveKey = (rid, name) => deps.liveKey(rid, name, scene);
                    v = behindPixels({ id, ...rects[id] }, json, { left, top: b.top, w: b.w, h: b.h }, { drawList: deps.drawList, liveKey, readPixels: reader });
                }
            }
            behinds.set(ck, v);
            return v;
        };
        const under = roomsOver(rects, b, b.axis); // once per paint: the pixel loop only walks this list
        const band = (wx, wy, n) => {
            let top = null;
            for (const r of under) if (wx >= r.x && wx < r.x + r.w && wy >= r.y && wy < r.y + r.h) { top = r; break; }
            if (!top) return null;
            const behind = behindOf(top.id);
            if (!behind) return null;
            const x = wx - b.left, y = wy - b.top;
            if (x < 0 || y < 0 || x >= b.w || y >= b.h) return null;
            const c = bandColourAt(behind, (y * b.w + x) * 4);
            if (c || b.axis !== 'side') return c;
            // The same row of the 32 px cell of that room which holds the pixel (the sprite's own rect when aligned)
            const cell = behindOf(top.id, top.x + Math.floor((wx - top.x) / 32) * 32);
            return cell ? rowBandColour(cell, b.w, y, n) : null;
        };
        const ctxRead = readWhole(scene, src, img);
        if (!ctxRead) return null;
        const { data, changed } = paintCaps(ctxRead, img.width, frames, b, band, b.tint);
        if (waitFor.length) { b.waitFor = waitFor; return undefined; }
        if (!changed) { cache.set(key, null); return null; }
        const k = makeTexture(scene, key, img, data, frames);
        cache.set(key, k);
        return k;
    };

    const readWhole = (scene, src, img) => reader(src, 0, 0, img.width, img.height);

    const makeTexture = (scene, key, img, data, frames) => {
        const textures = scene.textures;
        if (textures.exists(key)) textures.remove(key);
        const tex = textures.createCanvas(key, img.width, img.height);
        if (!tex) return null;
        try {
            const ctx = tex.context || tex.getContext?.();
            ctx.drawImage(img, 0, 0);
            const imageData = ctx.getImageData(0, 0, img.width, img.height);
            imageData.data.set(data);
            ctx.putImageData(imageData, 0, 0);
            for (const f of frames) if (f.name !== '__BASE') tex.add(f.name, 0, f.x, f.y, f.w, f.h);
            tex.refresh?.();
            tex.setFilter?.(globalThis.Phaser?.Textures?.FilterMode?.NEAREST ?? 1);
            made.add(key);
            return key;
        } catch (e) {
            try { textures.remove(key); } catch (_) { /* already gone */ }
            warn(`DoorCaps: could not paint ${key}: ${e?.message || e}`);
            return null;
        }
    };

    // Waiting for a room: dropped on destroy (and by clear()), so a sheet that never loads keeps no sprite.
    const wait = (s) => {
        pending.add(s);
        if (s._doorCapWaits) return;
        s._doorCapWaits = true;
        s.once?.('destroy', () => pending.delete(s));
    };

    // Show the painted copy of the sprite's current texture, same frame. Direct assignment, as Phaser's
    // AnimationState.setCurrentFrame does, so the animation keeps running.
    const swap = (s) => {
        const b = s._doorCap, scene = s.scene;
        if (!b || !scene?.textures) return;
        const k = capFor(scene, b, s.texture?.key);
        if (k === undefined) { wait(s); return; }
        if (!k || k === s.texture?.key) return;
        const tex = scene.textures.get(k), f = tex?.get?.(s.frame?.name);
        if (!f) return;
        s.texture = tex;
        s.frame = f;
    };

    const wrap = (s) => {
        if (s._doorCapWrapped) return;
        s._doorCapWrapped = true;
        const setTexture = s.setTexture;
        if (typeof setTexture === 'function') {
            s.setTexture = function (key, frame, ...rest) {
                const b = this._doorCap;
                const k = b && this.scene?.textures ? capFor(this.scene, b, key) : null;
                return setTexture.call(this, k || key, frame, ...rest);
            };
        }
        const anims = s.anims;
        if (anims && typeof anims.setCurrentFrame === 'function') {
            const setCurrentFrame = anims.setCurrentFrame;
            anims.setCurrentFrame = function (animationFrame) {
                const r = setCurrentFrame.call(this, animationFrame);
                swap(s);
                return r;
            };
        }
    };

    const apply = (s) => {
        const b = s._doorCap;
        b.waitFor = null;
        const k = capFor(s.scene, b, s.texture?.key);
        if (k === undefined) { wait(s); return 'pending'; }
        wrap(s);
        swap(s);
        return k ? 'painted' : 'none';
    };

    /**
     * Give a flat door sprite its painted cap. opts { axis: 'ns' | 'side', tint: '#rrggbb' | null }.
     * 'none' (nothing to paint, sprite untouched), 'painted', or 'pending' (a room is not loaded yet).
     */
    const bind = (sprite, opts = {}) => {
        try {
            return bindSprite(sprite, opts);
        } catch (e) {
            fail(e);
            return 'none';
        }
    };

    const bindSprite = (sprite, opts) => {
        const scene = sprite?.scene || getScene?.();
        if (!sprite || !scene?.textures?.createCanvas || !sprite.frame) return 'none';
        const w = sprite.frame.cutWidth ?? sprite.frame.width, h = sprite.frame.cutHeight ?? sprite.frame.height;
        if (!w || !h) return 'none';
        const left = Math.round(sprite.x - (sprite.originX ?? 0.5) * w);
        const top = Math.round(sprite.y - (sprite.originY ?? 0.5) * h);
        const b = { left, top, w, h, flip: !!sprite.flipX, tint: opts.tint || null, axis: opts.axis === 'ns' ? 'ns' : 'side' };
        if (!roomsUnder(b)) return 'none';
        hook(scene);
        sprite._doorCap = b;
        return apply(sprite);
    };

    return { bind, clear, _cache: cache, _made: made, _pending: pending };
}

if (typeof window !== 'undefined') {
    window.DoorCaps = createDoorCaps({
        getScene: () => window.game,
        getScenario: () => window.gameScenario,
        roomRects: () => {
            const out = {};
            for (const [id, p] of Object.entries(window.roomPositions || {})) {
                const d = window.roomDimensions?.[id];
                if (p && d) out[id] = { x: p.x, y: p.y, w: d.widthPx, h: d.heightPx };
            }
            return out;
        },
        mapJson: (id, scene) => {
            const type = window.gameScenario?.rooms?.[id]?.type;
            const m = type ? scene?.cache?.tilemap?.get?.(type) : null;
            return m ? (m.json || m.data || null) : null;
        },
        drawList: (...a) => window.DoorStyles?.wallCutDrawList?.(...a) ?? [],
        // doors.js liveTilesetKey: the loaded tilemap's binding, then the wall-top swap rooms.js would make, then the sheet
        liveKey: (id, name, scene) => {
            const sets = window.rooms?.[id]?.map?.tilesets;
            const bound = Array.isArray(sets) ? sets.find(t => t?.name === name)?.image?.key : null;
            if (bound && scene?.textures?.exists?.(bound)) return bound;
            const swapped = window.WallTops?.textureFor?.(id, name, scene);
            return swapped && scene?.textures?.exists?.(swapped) ? swapped : name;
        }
    });
}
