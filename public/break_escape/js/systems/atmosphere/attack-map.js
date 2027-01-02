/**
 * attack-map: the wall attack map (picture `threat_map1`) comes alive wherever it hangs. A dot runs along one of
 * the picture's own arcs and the place it reaches pulses. One dot at a time, a second only while the first pulses.
 *
 * No scenario setting: the picture switches it on, in missions with or without an `atmosphere` block. So it is a
 * registry ticker (an effect would need the scenario to opt in), and it builds and drops its own overlays.
 * It moves only at the player's atmosphere level "full" (not Reduced, Off or under reduced motion); otherwise, and
 * in a room switched off with lighting.atmosphere: false or not on screen, there is no overlay, just the picture.
 * Below full, or with no map in any loaded room, the ticker is not ready and the visible rooms are never worked out.
 *
 * Each overlay is a 48x35 canvas laid on the map sprite (same origin and scale, no input), redrawn only when a
 * pixel changes. The arcs use the picture's own reds; the dot is a pale warm light, so it can be told from them on a
 * small screen. All positions are whole picture pixels.
 */
import { registry, activeSceneOf } from './registry.js';

export const MAP_KEY = 'threat_map1';
export const MAP_W = 48;
export const MAP_H = 35;
export const STEP_MS = 100;                // one picture pixel per step: 10 px a second
export const PULSE_MS = 700;
export const GAP_MS = [400, 1800];         // from a dot's arrival to the next one leaving
export const HEAD = '#fff1c4';              // the dot, and the start of its pulse
export const GLOW = '#e8a070';              // the pixel behind the dot, and the pulse cooling
export const TRAIL = '#d62427';
export const PAST = '#bc1c2c';
export const FAINT = '#ac1231';
export const AHEAD = '#72434e';
const TRAIL_PX = 3;                         // behind the dot: one GLOW, then TRAIL up to here
const SCAN_MS = 1000;                      // how often loaded rooms are searched while none has a map
let serial = 0;                            // every overlay gets its own texture key

/** Arc pixels traced from threat_map1.png (picture px, origin to target). */
export const ARCS = [
    '12,12 13,11 14,10 15,9 16,9 17,8 18,8 19,8 20,8 21,8 22,8 23,8 24,9 25,9 26,9 26,10 26,12 26,13',
    '12,14 13,13 14,13 15,12 16,12 17,12 17,11 18,11 19,11 20,11 21,12 22,12 23,13 24,13',
    '28,13 28,12 29,11 30,11 31,11 32,11 33,11 34,12 35,13 36,13 36,14 37,15 38,16 39,17 39,18 40,19 40,20 40,21 40,22 39,23 39,24',
    '22,14 21,15 20,15 19,16 18,17 18,18 17,19 17,20 17,21',
    '23,15 24,16 25,17 25,18',
    '28,13 29,14 30,15 30,16',
].map(a => a.split(' ').map(p => p.split(',').map(Number)));

const between = ([lo, hi], rnd) => lo + rnd() * (hi - lo);

export function newMapState(rnd = Math.random) {
    return { packets: [], wait: between(GAP_MS, rnd), last: -1 };
}

const travelMs = (arc) => ARCS[arc].length * STEP_MS;

/** Move the dots on by dt ms, and start the next one when its wait is over. */
export function advance(state, dt, rnd = Math.random) {
    for (const p of state.packets) {
        const was = p.age;
        p.age += dt;
        if (was < travelMs(p.arc) && p.age >= travelMs(p.arc)) state.wait = between(GAP_MS, rnd);
    }
    state.packets = state.packets.filter(p => p.age < travelMs(p.arc) + PULSE_MS);
    if (state.packets.some(p => p.age < travelMs(p.arc))) return;
    state.wait -= dt;
    if (state.wait > 0 || state.packets.length > 1) return;
    let arc = Math.floor(rnd() * ARCS.length) % ARCS.length;
    if (arc === state.last) arc = (arc + 1) % ARCS.length;
    state.last = arc;
    state.packets.push({ arc, age: 0 });
}

/** The pixels to paint now, as [x, y, colour]. Empty while nothing moves: the picture shows as it is. */
export function pixelsOf(state) {
    const out = [];
    // Pulses first, so a dot that has just left is drawn over an old pulse
    const pulsing = (p) => p.age >= travelMs(p.arc);
    for (const p of [...state.packets].sort((a, b) => pulsing(b) - pulsing(a))) {
        const path = ARCS[p.arc];
        if (!pulsing(p)) {
            const head = Math.floor(p.age / STEP_MS);
            path.forEach(([x, y], i) => out.push([x, y, i > head ? AHEAD : i === head ? HEAD : head - i === 1 ? GLOW : head - i <= TRAIL_PX ? TRAIL : PAST]));
            continue;
        }
        const [x, y] = path[path.length - 1];
        const quarter = Math.min(3, Math.floor((p.age - travelMs(p.arc)) / (PULSE_MS / 4)));
        const r = quarter < 2 ? 1 : 2;
        const colour = [HEAD, GLOW, TRAIL, FAINT][quarter];
        out.push([x, y, colour], [x - r, y, colour], [x + r, y, colour], [x, y - r, colour], [x, y + r, colour]);
    }
    return out;
}

export function createAttackMap({ getScene, getRooms, getScenario, level, rnd = Math.random }) {
    const overlays = new Map();            // map sprite -> overlay
    let hooked = null;
    let found = null;                      // [roomId, object id] of a loaded map
    let scanAt = -Infinity;

    const isMap = (s) => s?.texture?.key === MAP_KEY && s.active !== false;

    /** Is there anything to animate: level full, and a map in some loaded room. Takes overlays down when not. */
    function ready(time) {
        if (level() !== 'full') { clear(); return false; }
        const rooms = getRooms() || {};
        if (found && isMap(rooms[found[0]]?.objects?.[found[1]])) return true;
        if (!found && time >= scanAt && time < scanAt + SCAN_MS) return false;
        scanAt = time;
        found = null;
        for (const roomId in rooms) {
            const objects = rooms[roomId]?.objects;
            for (const id in objects) {
                if (!isMap(objects[id])) continue;
                found = [roomId, id];
                return true;
            }
        }
        clear();
        return false;
    }

    function drop(sprite) {
        const o = overlays.get(sprite);
        if (!o) return;
        overlays.delete(sprite);
        try { o.img.destroy(); } catch (e) { /* gone with the scene */ }
        try { if (o.scene.textures.exists(o.key)) o.scene.textures.remove(o.key); } catch (e) { /* gone */ }
    }

    function clear() { for (const s of [...overlays.keys()]) drop(s); }

    function make(scene, roomId, id, sprite) {
        const key = `attack_map:${roomId}:${id}:${++serial}`;
        const tex = scene.textures.createCanvas(key, MAP_W, MAP_H);
        if (!tex) return null;
        const img = scene.add.image(sprite.x, sprite.y, key).setOrigin(sprite.originX, sprite.originY).setVisible(false);
        const o = { scene, key, tex, img, drawn: '', state: newMapState(rnd) };
        overlays.set(sprite, o);
        return o;
    }

    /** Keep the overlay on its picture: a picture that is hidden, moved or faded takes the overlay with it. */
    function step(o, sprite, dt) {
        const img = o.img;
        const shown = sprite.visible !== false;
        img.setVisible(shown);
        if (!shown) return;                // held as it was until the picture shows again
        img.setPosition(sprite.x, sprite.y).setScale(sprite.scaleX ?? 1, sprite.scaleY ?? 1)
            .setDepth(sprite.depth + 0.001).setAlpha(sprite.alpha ?? 1)
            .setFlip(!!sprite.flipX, !!sprite.flipY).setRotation(sprite.rotation ?? 0);
        if (sprite.isTinted) {
            img.setTint(sprite.tintTopLeft, sprite.tintTopRight, sprite.tintBottomLeft, sprite.tintBottomRight);
        } else img.clearTint();
        img.tintFill = !!sprite.tintFill;   // Phaser 3.60: setTint and clearTint both reset it
        advance(o.state, dt, rnd);
        const pixels = pixelsOf(o.state);
        const drawn = pixels.join(';');
        if (drawn === o.drawn) return;
        o.drawn = drawn;
        const g = o.tex.getContext();
        g.clearRect(0, 0, MAP_W, MAP_H);
        for (const [x, y, colour] of pixels) { g.fillStyle = colour; g.fillRect(x, y, 1, 1); }
        o.tex.refresh();
    }

    function update(time, dt, visibleRooms) {
        const scene = getScene();
        if (!scene || level() !== 'full') { clear(); return; }
        if (hooked !== scene) { hooked = scene; scene.events?.once?.('shutdown', () => { clear(); hooked = null; }); }
        const rooms = getRooms() || {};
        const scenario = getScenario();
        const seen = new Set();
        for (const roomId of visibleRooms) {
            if (scenario?.rooms?.[roomId]?.lighting?.atmosphere === false) continue;
            const objects = rooms[roomId]?.objects;
            for (const id in objects) {
                const sprite = objects[id];
                if (!isMap(sprite)) continue;
                const o = overlays.get(sprite) || make(scene, roomId, id, sprite);
                if (!o) continue;
                seen.add(sprite);
                step(o, sprite, Math.min(dt, STEP_MS * 2));
            }
        }
        for (const s of [...overlays.keys()]) if (!seen.has(s)) drop(s);
    }

    return { ready, update, clear, overlays };
}

const attackMap = createAttackMap({
    getScene: () => activeSceneOf(window),
    getRooms: () => window.rooms,
    getScenario: () => window.gameScenario,
    level: () => registry.effectiveLevel(),
});

registry.registerTicker('attackMap', { everyMs: STEP_MS, ready: attackMap.ready, update: attackMap.update });
