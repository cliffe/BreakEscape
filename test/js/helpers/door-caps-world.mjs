// A node stand-in for the Phaser pieces systems/door-caps.js touches: a texture manager holding the real sheets,
// canvas textures that copy pixels, the real WallTops service and the real lodge maps, rooms placed as the engine
// places 11-wide stacked rooms, and door sprites with the anims/setTexture surface door-gates.js uses.
// Used by test/js/door-caps.test.mjs and the 4x pictures (tmp/handover/eh-art/work/wtwire/doorcap/compose.mjs).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { decodePng } from './png-decode.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(here, '../../..');
const PUB = join(ROOT, 'public/break_escape');
const { createWallTops } = await import(join(PUB, 'js/systems/wall-tops.js'));
const { createDoorCaps } = await import(join(PUB, 'js/systems/door-caps.js'));
const { wallCutDrawList } = await import(join(PUB, 'js/systems/door-styles.js'));

const decoded = new Map();
export const png = (rel) => { if (!decoded.has(rel)) decoded.set(rel, decodePng(join(PUB, 'assets', rel))); return decoded.get(rel); };
const maps = new Map();
export const map = (type) => { if (!maps.has(type)) maps.set(type, JSON.parse(readFileSync(join(PUB, 'assets/rooms', type + '.json'), 'utf8'))); return maps.get(type); };

// Door sheets as game.js loads them: image or spritesheet (frame size).
export const DOOR_SHEETS = {
    door_32: ['tiles/door_32.png', null],
    door_sheet: ['tiles/door_sheet_32.png', [32, 64]],
    door_side_sheet_32: ['tiles/door_side_sheet_32.png', [32, 32]],
    door_eh_lodge_ns: ['tiles/door_eh_lodge_ns.png', [32, 64]],
    door_eh_lodge_stone_ns: ['tiles/door_eh_lodge_stone_ns.png', [32, 64]],
};

function frameObj(name, x, y, w, h) { return { name, cutX: x, cutY: y, cutWidth: w, cutHeight: h, width: w, height: h }; }

function imageTexture(key, img, frameSize) {
    const frames = new Map([['__BASE', frameObj('__BASE', 0, 0, img.width, img.height)]]);
    if (frameSize) {
        const [fw, fh] = frameSize;
        let i = 0;
        for (let y = 0; y + fh <= img.height; y += fh) for (let x = 0; x + fw <= img.width; x += fw) { frames.set(String(i), frameObj(i, x, y, fw, fh)); i++; }
    }
    return {
        key, frames,
        getSourceImage: () => img,
        get: (n) => frames.get(String(n ?? '__BASE')),
        getFrameNames: () => [...frames.keys()].filter(n => n !== '__BASE'),
        add(name, _src, x, y, w, h) { const f = frameObj(name, x, y, w, h); frames.set(String(name), f); return f; },
    };
}

export function fakeScene() {
    const store = new Map();
    const listeners = {};
    const texListeners = {};
    const mapListeners = {};
    const counters = { created: 0, removed: [], reads: 0 };
    const mapCache = new Map();
    const scene = {
        sys: {}, counters, store,
        textures: {
            exists: (k) => store.has(k),
            get: (k) => store.get(k),
            createCanvas(key, w, h) {
                counters.created++;
                const img = { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
                const t = imageTexture(key, img, null);
                t.context = {
                    drawImage(src) { img.data.set(src.data); },
                    getImageData() { counters.reads++; return { data: new Uint8ClampedArray(img.data), width: w, height: h }; },
                    putImageData(d) { img.data.set(d.data); },
                };
                t.refresh = () => {}; t.setFilter = () => {};
                store.set(key, t);
                (texListeners.addtexture || []).forEach(fn => fn(key, t));
                return t;
            },
            remove(k) { counters.removed.push(k); store.delete(k); },
            on(ev, fn) { (texListeners[ev] ??= []).push(fn); },
            off(ev, fn) { texListeners[ev] = (texListeners[ev] || []).filter(f => f !== fn); },
        },
        cache: { tilemap: {
            get: (k) => mapCache.get(k),
            events: {
                on(ev, fn) { (mapListeners[ev] ??= []).push(fn); },
                off(ev, fn) { mapListeners[ev] = (mapListeners[ev] || []).filter(f => f !== fn); },
            },
        } },
        events: { once(ev, fn) { (listeners[ev] ??= []).push(fn); } },
        emit(ev) { const l = listeners[ev] || []; listeners[ev] = []; l.forEach(fn => fn()); },
        texListenerCount: () => (texListeners.addtexture || []).length,
        /** Load a sheet (as the loader would), firing addtexture. */
        loadTexture(key, rel, frameSize = null) {
            const t = imageTexture(key, png(rel), frameSize);
            store.set(key, t);
            (texListeners.addtexture || []).forEach(fn => fn(key, t));
        },
        loadMap(type) {
            mapCache.set(type, { json: map(type) });
            (mapListeners.add || []).forEach(fn => fn(scene.cache.tilemap, type, mapCache.get(type)));
        },
    };
    return scene;
}

/**
 * The test_wall_tops floor, placed as the engine places 11 x 10 rooms (stacking width 320, 64 px N/S overlap):
 *   vestry (tinted stone) above foyer (stone); cloakroom (none) east of foyer; library (plank) below foyer;
 *   hall (oak) west of library; taproom (stone) east of library.
 */
export function lodgeScenario(overrides = {}) {
    const rooms = {
        vestry: { type: 'room_eh_lodge_vestry', wallTop: { material: 'stone', tint: '#8a9a96' } },
        foyer: { type: 'room_eh_lodge_foyer', wallTop: 'stone' },
        cloakroom: { type: 'room_eh_lodge_cloakroom' },
        library: { type: 'room_eh_lodge_library', wallTop: 'plank' },
        hall: { type: 'room_eh_lodge_hall', wallTop: 'oak' },
        taproom: { type: 'room_eh_lodge_taproom', wallTop: 'stone' },
    };
    for (const [id, v] of Object.entries(overrides)) rooms[id] = { ...rooms[id], ...v };
    for (const r of Object.values(rooms)) if (r.wallTop === null) delete r.wallTop;
    return { rooms };
}
export const LODGE_RECTS = {
    vestry: { x: 0, y: 0, w: 352, h: 320 },
    foyer: { x: 0, y: 256, w: 352, h: 320 },
    cloakroom: { x: 320, y: 256, w: 352, h: 192 },
    library: { x: 0, y: 512, w: 352, h: 320 },
    hall: { x: -320, y: 512, w: 352, h: 320 },
    taproom: { x: 320, y: 512, w: 352, h: 320 },
};

/** A world: scene, scenario, WallTops, DoorCaps. load: room ids whose sheet and map are loaded now. */
export function makeWorld({ scenario = lodgeScenario(), rects = LODGE_RECTS, load = Object.keys(rects), warn = () => {} } = {}) {
    const scene = fakeScene();
    for (const [k, [rel, fs]] of Object.entries(DOOR_SHEETS)) scene.loadTexture(k, rel, fs);
    const loadRoom = (id) => { const t = scenario.rooms[id].type; scene.loadTexture(t, `tiles/rooms/${t}.png`); scene.loadMap(t); };
    for (const id of load) loadRoom(id);
    const wallTops = createWallTops({ getScene: () => scene, getScenario: () => scenario, warn: () => {} });
    const reader = () => (key, sx, sy, sw, sh) => {
        const img = scene.textures.get(key)?.getSourceImage?.();
        if (!img?.data) return null;
        const out = new Uint8ClampedArray(sw * sh * 4);
        for (let y = 0; y < sh; y++) out.set(img.data.subarray(((sy + y) * img.width + sx) * 4, ((sy + y) * img.width + sx + sw) * 4), y * sw * 4);
        return out;
    };
    const doorCaps = createDoorCaps({
        getScene: () => scene,
        getScenario: () => scenario,
        roomRects: () => rects,
        mapJson: (id, sc) => sc.cache.tilemap.get(scenario.rooms[id]?.type)?.json ?? null,
        drawList: wallCutDrawList,
        liveKey: (id, name, sc) => wallTops.textureFor(id, name, sc) ?? name,
        readPixels: reader,
        warn,
    });
    return { scene, scenario, rects, wallTops, doorCaps, loadRoom };
}

/** A door sprite: x, y centre, origin 0.5, flipX, texture/frame, anims.setCurrentFrame and setTexture as Phaser 3.60. */
export function doorSprite(scene, x, y, key, frame = undefined, { flip = false } = {}) {
    const s = {
        scene, x, y, originX: 0.5, originY: 0.5, flipX: flip, active: true,
        setTexture(k, f) { this.texture = scene.textures.get(k); this.frame = this.texture.get(f ?? '__BASE') ?? this.texture.get('__BASE'); return this; },
        setFrame(f) { this.frame = this.texture.get(f); return this; },
        once(ev, fn) { if (ev === 'destroy') (this.onDestroy ??= []).push(fn); },
        destroy() { (this.onDestroy || []).splice(0).forEach(fn => fn()); this.active = false; this.scene = undefined; },
    };
    s.setTexture(key, frame);
    s.anims = {
        parent: s,
        setCurrentFrame(af) { s.texture = scene.textures.get(af.textureKey); s.frame = s.texture.get(af.textureFrame); return s; },
        /** play an animation's frames as Phaser does: every step through setCurrentFrame */
        play(textureKey, frames) { for (const f of frames) this.setCurrentFrame({ textureKey, textureFrame: f }); },
    };
    return s;
}

/** RGBA of the frame the sprite shows, as drawn (flip applied, no tint). */
export function shownFrame(s) {
    const img = s.texture.getSourceImage(), f = s.frame;
    const out = new Uint8ClampedArray(f.cutWidth * f.cutHeight * 4);
    for (let y = 0; y < f.cutHeight; y++) for (let x = 0; x < f.cutWidth; x++) {
        const sx = s.flipX ? f.cutWidth - 1 - x : x;
        const i = ((f.cutY + y) * img.width + f.cutX + sx) * 4;
        out.set(img.data.subarray(i, i + 4), (y * f.cutWidth + x) * 4);
    }
    return { data: out, w: f.cutWidth, h: f.cutHeight };
}
