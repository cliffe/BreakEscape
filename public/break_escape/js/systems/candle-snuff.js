/**
 * Candle-out (EH2 slice C). A hostile NPC walking over a snuffable candle puts it out; the player relights it with a tap.
 *
 * Scenario object keys (scenario-schema.json `snuffable`):
 *   "snuffable": { "by": "hostile", "relight": "tap" | "never", "relightOnRespawn": true }
 *   "spriteVariants": [ { "condition": "globalVars.<id>_snuffed", "value": "<key>_out" } ]
 * and an id-keyed emitter list in the room's lighting.emitters whose first entry reads the same global and has no
 * colour or radius (lighting.js then gives the candle no def: glow, flames and light-map stamp all stop). The
 * candle textures match no built-in lighting.js EMITTERS entry, so nothing else keeps the pool on.
 * tools/candle_snuff_snippets.rb prints all three snippets for one candle.
 *
 * Where the controller looks: the browser's window.gameScenario is the bootstrap, whose rooms keep `lighting` but no
 * `objects`. So the candle ids come from each room's lighting.emitters (an id-keyed list whose first entry reads
 * globalVars.<id>_snuffed), and the candles themselves from the live sprites in window.rooms[id].objects
 * (scenarioData.snuffable). A candle with nothing else to it is no tap target while lit (utils/inert-object.js,
 * core/rooms.js); it becomes one when out. The `_out` pictures load before a room is built (preloadRoom, called from
 * core/rooms.js and core/game.js), so a candle already out is built unlit.
 *
 * State is the global `<id>_snuffed`, written through writeGlobal (the sprite swaps through rooms.js's
 * spriteVariants listener and the value syncs as a delta). Cosmetic only: no lock, objective or clue reads it.
 *
 * Registered as an atmosphere ticker (registry.js registerTicker): runs every 100 ms whatever the player's atmosphere
 * level, and costs one comparison a frame in a scenario with no snuffable object (enabled() answers false).
 * A candle goes out when the feet of a hostile NPC (hostile, not KO, active, visible, physics on, not walking in or
 * out) come within SNUFF_MARGIN px of its footprint (the bottom FOOTPRINT_H px of the sprite). Nothing snuffs while the
 * player is knocked out. On player_ko every snuffed candle with relightOnRespawn (default true) is relit, so the
 * respawn's sync carries the relit state and a retry is not darker than the first try.
 */
import { writeGlobal } from './global-writer.js';
import { activeSceneOf } from './atmosphere/registry.js';

export const GLOBAL_SUFFIX = '_snuffed';
export const SNUFF_MARGIN = 14;          // px from the footprint rect to an NPC's feet
export const FOOTPRINT_H = 12;           // px: the bottom band of the candle sprite that counts as its base
export const RELIGHT_REACH = 64;         // px from the footprint rect to the player's feet (the tap already walked them there)
export const TICK_EVERY_MS = 100;
export const SNUFF_SOUND = { key: 'page_turn', volume: 0.25 };
export const RELIGHT_SOUND = { key: 'item_interact_1', volume: 0.4 };

export const globalName = (id) => `${id}${GLOBAL_SUFFIX}`;

/**
 * Whether a condition string reads globalVars.<name>, the whole name (candle_1 never matches candle_10). The validator
 * (scripts/validate_candle_snuff.rb) uses the same rule. Pure.
 */
export function readsGlobal(cond, name) {
    if (typeof cond !== 'string' || !name) return false;
    const at = cond.indexOf(`globalVars.${name}`);
    if (at < 0) return false;
    return new RegExp(`(?<![\\w.])globalVars\\.${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\w)`).test(cond);
}

/**
 * { roomId: [candle id, ...] } from what the browser's bootstrap keeps: a room's lighting.emitters list, keyed by the
 * candle's id, whose first entry reads globalVars.<id>_snuffed. (The bootstrap's rooms carry no `objects`, so the
 * scenario cannot name the candle objects themselves; the live sprites do that.) Pure.
 */
export function snuffIdsByRoom(scenario) {
    const out = {};
    const rooms = scenario?.rooms;
    if (!rooms || typeof rooms !== 'object') return out;
    for (const roomId of Object.keys(rooms)) {
        const emitters = rooms[roomId]?.lighting?.emitters;
        if (!emitters || typeof emitters !== 'object' || Array.isArray(emitters)) continue;
        for (const id of Object.keys(emitters)) {
            const first = Array.isArray(emitters[id]) ? emitters[id][0] : emitters[id];
            if (readsGlobal(first?.condition, globalName(id))) (out[roomId] || (out[roomId] = [])).push(id);
        }
    }
    return out;
}

/** True when some room's lighting names a snuffable candle. Pure. */
export function scenarioHasSnuffable(scenario) {
    return Object.keys(snuffIdsByRoom(scenario)).length > 0;
}

/** The `_out` texture keys of the snuffable objects in a list of scenario objects (a room payload or live data). Pure. */
export function outKeysOf(objects) {
    const keys = [];
    for (const o of Array.isArray(objects) ? objects : []) {
        if (!o || typeof o !== 'object' || !o.snuffable || typeof o.id !== 'string' || !o.id) continue;
        for (const v of Array.isArray(o.spriteVariants) ? o.spriteVariants : []) {
            if (typeof v?.value === 'string' && readsGlobal(v.condition, globalName(o.id)) && !keys.includes(v.value)) keys.push(v.value);
        }
    }
    return keys;
}

/** Squared distance from point (px, py) to the rect (l, t, r, b); 0 inside. Pure. */
export function distSqToRect(px, py, l, t, r, b) {
    const dx = px < l ? l - px : (px > r ? px - r : 0);
    const dy = py < t ? t - py : (py > b ? py - b : 0);
    return dx * dx + dy * dy;
}

/** Whether a point lies within `margin` px of a sprite's footprint (its bottom FOOTPRINT_H px, full width). Pure. */
export function nearFootprint(sprite, px, py, margin) {
    const w = sprite.displayWidth ?? sprite.width ?? 0;
    const h = sprite.displayHeight ?? sprite.height ?? 0;
    const l = sprite.x - w * (sprite.originX ?? 0.5);
    const b = sprite.y + h * (1 - (sprite.originY ?? 0.5));
    const t = b - Math.min(h, FOOTPRINT_H);
    return distSqToRect(px, py, l, t, l + w, b) <= margin * margin;
}

/** An NPC sprite's feet: the bottom centre of its physics body, else of the sprite. Writes into `out`. */
export function feetOf(sprite, out) {
    const body = sprite.body;
    if (body && Number.isFinite(body.bottom)) {
        out.x = body.center?.x ?? (body.x + body.width / 2);
        out.y = body.bottom;
    } else {
        out.x = sprite.x;
        out.y = sprite.y + (sprite.displayHeight ?? 0) * (1 - (sprite.originY ?? 0.5));
    }
    return out;
}

/**
 * Take the hand off the canvas when `sprite` has just stopped being a target and is why the hand is showing. Phaser
 * 3.60 cannot do it: InputManager.resetCursor does nothing once `input.cursor` is undefined, so the hand would stick.
 * Call after the state change, with the mouse anywhere; returns true when the cursor was reset. If another hand-cursor
 * object is also under the mouse the hand stays, and goes when the mouse leaves this sprite (Phaser's topOnly list
 * does not hold the lower object, so nothing else would clear it). `_over` is the plugin's own per-pointer list.
 */
export function releaseHandCursor(sprite) {
    const plugin = sprite?.scene?.input;
    const manager = plugin?.manager;
    const canvas = manager?.canvas;
    const pointer = manager?.mousePointer;
    if (!canvas || !pointer || sprite.input?.cursor || canvas.style.cursor !== 'pointer') return false;
    if (!plugin._over?.[pointer.id]?.includes(sprite)) return false;
    const reset = () => { canvas.style.cursor = manager.defaultCursor; };
    if (plugin.hitTestPointer(pointer).some(o => o !== sprite && o.input?.enabled && o.input.cursor)) {
        sprite.once('pointerout', reset);
        return false;
    }
    reset();
    return true;
}

/**
 * The candle-snuff controller. Every outside dependency comes through `deps`, so the tests drive it without a browser:
 *   getScenario(), getRooms() (window.rooms), getGlobals(), writeGlobal(name, value),
 *   isHostile(npcId), isNPCKO(npcId), isWalking(npcId), isPlayerKO(), getPlayer() -> feet { x, y } or null,
 *   playSound(key, opts), preload(keys), on(event, fn), off(event, fn), releaseCursor(sprite)
 */
export function createCandleSnuff(deps) {
    let scenarioSeen;                  // the scenario `idsByRoom` was built for
    let idsByRoom = {};                // roomId -> candle ids named by the room's lighting
    const spriteCache = new Map();     // roomId -> { objects, count, list }: the room's live candle sprites
    let attached = false;
    let preloaded = false;             // the `_out` images of the loaded rooms are queued
    const feet = { x: 0, y: 0 };

    const isSnuffed = (id) => deps.getGlobals()?.[globalName(id)] === true;

    function refreshScenario() {
        const s = deps.getScenario();
        if (s === scenarioSeen) return;
        scenarioSeen = s;
        idsByRoom = snuffIdsByRoom(s);
        spriteCache.clear();
    }

    /** The room's live snuffable sprites, rebuilt when the room's objects map is replaced or changes size. */
    function candleSprites(roomId) {
        if (!idsByRoom[roomId]) return null;
        const objects = deps.getRooms()?.[roomId]?.objects;
        if (!objects) return null;
        let c = spriteCache.get(roomId);
        let count = 0;
        for (const k in objects) count++;
        if (c && c.objects === objects && c.count === count) return c.list;
        const list = [];
        for (const k in objects) {
            const s = objects[k];
            if (s?.scenarioData?.snuffable && typeof s.scenarioData.id === 'string') list.push(s);
        }
        c = { objects, count, list };
        spriteCache.set(roomId, c);
        return list;
    }

    /** A hostile that can put a candle out: hostile, not KO, on screen, physics on, not mid walk-in or walk-out. */
    function canSnuff(npc) {
        const id = npc?.npcId;
        if (!id || !npc.active || !npc.visible) return false;
        if (npc.body && npc.body.enable === false) return false;
        if (!deps.isHostile(id) || deps.isNPCKO(id)) return false;
        return !deps.isWalking(id);
    }

    function relight(id, sprite) {
        if (!isSnuffed(id)) return false;
        deps.writeGlobal(globalName(id), false);
        if (sprite) deps.releaseCursor?.(sprite);
        return true;
    }

    /** A tap on a snuffed candle with relight "tap" (the default) relights it when the player stands near it. */
    function onInteracted(evt) {
        const objectId = evt?.objectId;
        const roomId = evt?.roomId;
        if (!objectId || !roomId) return;
        refreshScenario();
        const list = candleSprites(roomId);
        if (!list) return;
        for (let i = 0; i < list.length; i++) {
            const s = list[i];
            if (s.scenarioData.id !== objectId) continue;
            if (s.scenarioData.snuffable.relight === 'never' || !isSnuffed(objectId)) return;
            const p = deps.getPlayer();
            if (p && !nearFootprint(s, p.x, p.y, RELIGHT_REACH)) return;
            relight(objectId, s);
            deps.playSound(RELIGHT_SOUND.key, { volume: RELIGHT_SOUND.volume });
            return;
        }
    }

    /**
     * Relight every snuffed candle the lighting names, in every room, unless its loaded sprite says
     * snuffable.relightOnRespawn is false. A candle whose room is not loaded has no sprite: the default (true) applies.
     */
    function onPlayerKO() {
        refreshScenario();
        const rooms = deps.getRooms();
        for (const roomId of Object.keys(idsByRoom)) {
            for (const id of idsByRoom[roomId]) {
                const sprite = rooms?.[roomId]?.objects?.[id];
                if (sprite?.scenarioData?.snuffable?.relightOnRespawn !== false) relight(id, sprite);
            }
        }
    }

    /** The `_out` keys of every loaded room's candles. */
    function liveOutKeys() {
        const keys = [];
        const rooms = deps.getRooms();
        for (const roomId of Object.keys(idsByRoom)) {
            const objs = rooms?.[roomId]?.objects;
            if (!objs) continue;
            const data = [];
            for (const k in objs) if (objs[k]?.scenarioData) data.push(objs[k].scenarioData);
            for (const key of outKeysOf(data)) if (!keys.includes(key)) keys.push(key);
        }
        return keys;
    }

    /** Queue the loaded rooms' `_out` images; stays pending (retried next tick) until the preload finds a scene. */
    function preloadLive() {
        if (preloaded) return;
        const keys = liveOutKeys();
        if (!keys.length) return;
        if (deps.preload(keys) !== null) preloaded = true;
    }

    /**
     * Called before a room is built (rooms.js, game.js): load its candles' `_out` images first, so a candle that is
     * already out is built with the unlit picture and the first snuff swaps with no wait. Resolves when loaded.
     */
    function preloadRoom(roomData) {
        const keys = outKeysOf(roomData?.objects);
        if (!keys.length) return Promise.resolve();
        return deps.preload(keys) || Promise.resolve();
    }

    function attach() {
        if (attached) return;
        attached = true;
        deps.on('object_interacted', onInteracted);
        deps.on('player_ko', onPlayerKO);
    }

    function detach() {
        if (!attached) return;
        attached = false;
        deps.off('object_interacted', onInteracted);
        deps.off('player_ko', onPlayerKO);
    }

    function update(time, dt, visibleRooms) {
        attach();
        refreshScenario();
        preloadLive();
        if (deps.isPlayerKO()) return;
        const rooms = deps.getRooms();
        if (!rooms || !visibleRooms) return;
        for (let r = 0; r < visibleRooms.length; r++) {
            const roomId = visibleRooms[r];
            const list = candleSprites(roomId);
            if (!list || !list.length) continue;
            const npcs = rooms[roomId]?.npcSprites;
            if (!Array.isArray(npcs) || !npcs.length) continue;
            for (let n = 0; n < npcs.length; n++) {
                const npc = npcs[n];
                if (!canSnuff(npc)) continue;
                feetOf(npc, feet);
                for (let i = 0; i < list.length; i++) {
                    const s = list[i];
                    if (!s.active || isSnuffed(s.scenarioData.id)) continue;
                    if (nearFootprint(s, feet.x, feet.y, SNUFF_MARGIN)) {
                        deps.writeGlobal(globalName(s.scenarioData.id), true);
                        deps.playSound(SNUFF_SOUND.key, { volume: SNUFF_SOUND.volume });
                    }
                }
            }
        }
    }

    return {
        enabled: (scenario) => scenarioHasSnuffable(scenario),
        update, onInteracted, onPlayerKO, attach, detach, preloadRoom,
        get attached() { return attached; },
    };
}

/** Browser wiring: window.* dependencies; the `_out` images are awaited through their key-specific filecomplete events. */
export function browserDeps(w = window) {
    return {
        getScenario: () => w.gameScenario,
        getRooms: () => w.rooms,
        getGlobals: () => w.gameState?.globalVariables,
        writeGlobal: (name, value) => writeGlobal(name, value),
        isHostile: (id) => w.npcHostileSystem?.isNPCHostile?.(id) === true,
        isNPCKO: (id) => w.npcHostileSystem?.isNPCKO?.(id) === true,
        isWalking: (id) => w.npcBehaviorManager?.walks?.has?.(id) === true,
        isPlayerKO: () => w.playerHealth?.isKO?.() === true,
        getPlayer: () => {
            const p = w.player;
            if (!p) return null;
            return p.body && Number.isFinite(p.body.bottom) ? { x: p.body.center.x, y: p.body.bottom } : { x: p.x, y: p.y };
        },
        playSound: (key, opts) => { try { w.soundManager?.play?.(key, opts); } catch (e) { /* cosmetic */ } },
        // null: no scene yet (retry later). Otherwise a promise that resolves when the missing images have loaded or
        // failed (per-key events), or after 3 s, so a stalled fetch never holds a room build.
        preload: (keys) => {
            const sc = activeSceneOf(w);
            if (!sc?.load || !sc.textures) return null;
            const missing = keys.filter(k => !sc.textures.exists(k));
            if (!missing.length) return Promise.resolve();
            return new Promise((resolve) => {
                const pending = new Set(missing);
                const handlers = [];
                let timer = null;
                const finish = () => {
                    clearTimeout(timer);
                    for (const [ev, fn] of handlers) sc.load.off?.(ev, fn);
                    resolve();
                };
                const settle = (key) => { pending.delete(key); if (!pending.size) finish(); };
                const watch = (ev, fn) => { handlers.push([ev, fn]); sc.load.on(ev, fn); };
                // Only this room's own pictures are waited for, not the loader's whole queue (a file that fails
                // to load settles through loaderror).
                for (const key of missing) watch(`filecomplete-image-${key}`, () => settle(key));
                watch('loaderror', (file) => settle(file?.key));
                for (const key of missing) sc.load.image(key, `objects/${key}.png`);
                timer = setTimeout(finish, 3000);
                if (!sc.load.isLoading()) sc.load.start();
            });
        },
        releaseCursor: releaseHandCursor,
        on: (ev, fn) => w.eventDispatcher?.on?.(ev, fn),
        off: (ev, fn) => w.eventDispatcher?.off?.(ev, fn),
    };
}

if (typeof window !== 'undefined') {
    const ctl = createCandleSnuff(browserDeps());
    window.candleSnuff = ctl;
    window.atmosphere?.registerTicker?.('candleSnuff', { everyMs: TICK_EVERY_MS, enabled: ctl.enabled, update: ctl.update });
}
