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

export const GLOBAL_SUFFIX = '_snuffed';
export const SNUFF_MARGIN = 14;          // px from the footprint rect to an NPC's feet
export const FOOTPRINT_H = 12;           // px: the bottom band of the candle sprite that counts as its base
export const RELIGHT_REACH = 64;         // px from the footprint rect to the player's feet (the tap already walked them there)
export const TICK_EVERY_MS = 100;
export const SNUFF_SOUND = { key: 'page_turn', volume: 0.25 };
export const RELIGHT_SOUND = { key: 'item_interact_1', volume: 0.4 };

export const globalName = (id) => `${id}${GLOBAL_SUFFIX}`;

/** { roomId: [scenario object, ...] } for every snuffable object with an id. Pure. */
export function snuffablesByRoom(scenario) {
    const out = {};
    const rooms = scenario?.rooms;
    if (!rooms || typeof rooms !== 'object') return out;
    for (const roomId of Object.keys(rooms)) {
        const objs = rooms[roomId]?.objects;
        if (!Array.isArray(objs)) continue;
        for (const o of objs) {
            if (o && typeof o === 'object' && o.snuffable && typeof o.id === 'string' && o.id) {
                (out[roomId] || (out[roomId] = [])).push(o);
            }
        }
    }
    return out;
}

/** True when some object in the scenario is snuffable. Pure. */
export function scenarioHasSnuffable(scenario) {
    return Object.keys(snuffablesByRoom(scenario)).length > 0;
}

/** The `_out` texture keys the scenario's snuffable objects swap to. Pure. */
export function outKeys(scenario) {
    const keys = [];
    const byRoom = snuffablesByRoom(scenario);
    for (const roomId of Object.keys(byRoom)) {
        for (const o of byRoom[roomId]) {
            const name = globalName(o.id);
            for (const v of Array.isArray(o.spriteVariants) ? o.spriteVariants : []) {
                if (typeof v?.value === 'string' && typeof v.condition === 'string' && v.condition.includes(`globalVars.${name}`)
                    && !keys.includes(v.value)) keys.push(v.value);
            }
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
 * The candle-snuff controller. Every outside dependency comes through `deps`, so the tests drive it without a browser:
 *   getScenario(), getRooms() (window.rooms), getGlobals(), writeGlobal(name, value),
 *   isHostile(npcId), isNPCKO(npcId), isWalking(npcId), isPlayerKO(), getPlayer() -> feet { x, y } or null,
 *   playSound(key, opts), preload(keys), on(event, fn), off(event, fn)
 */
export function createCandleSnuff(deps) {
    let scenarioSeen;                  // the scenario `byRoom` was built for
    let byRoom = {};                   // roomId -> snuffable scenario objects
    const spriteCache = new Map();     // roomId -> { objects, count, list }: the room's live candle sprites
    let attached = false;
    const feet = { x: 0, y: 0 };

    const isSnuffed = (id) => deps.getGlobals()?.[globalName(id)] === true;

    function refreshScenario() {
        const s = deps.getScenario();
        if (s === scenarioSeen) return;
        scenarioSeen = s;
        byRoom = snuffablesByRoom(s);
        spriteCache.clear();
    }

    /** The room's live snuffable sprites, rebuilt when the room's objects map is replaced or changes size. */
    function candleSprites(roomId) {
        if (!byRoom[roomId]) return null;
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

    function relight(id) {
        if (!isSnuffed(id)) return false;
        deps.writeGlobal(globalName(id), false);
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
            relight(objectId);
            deps.playSound(RELIGHT_SOUND.key, { volume: RELIGHT_SOUND.volume });
            return;
        }
    }

    /** Relight every snuffed candle whose snuffable.relightOnRespawn is not false, in every room. */
    function onPlayerKO() {
        refreshScenario();
        for (const roomId of Object.keys(byRoom)) {
            for (const o of byRoom[roomId]) {
                if (o.snuffable.relightOnRespawn !== false) relight(o.id);
            }
        }
    }

    function attach() {
        if (attached) return;
        attached = true;
        deps.on('object_interacted', onInteracted);
        deps.on('player_ko', onPlayerKO);
        const keys = outKeys(deps.getScenario());
        if (keys.length) deps.preload(keys);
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
        update, onInteracted, onPlayerKO, attach, detach,
        get attached() { return attached; },
    };
}

/** Browser wiring: window.* dependencies; the `_out` images load through the key-specific filecomplete event. */
function browserDeps() {
    return {
        getScenario: () => window.gameScenario,
        getRooms: () => window.rooms,
        getGlobals: () => window.gameState?.globalVariables,
        writeGlobal: (name, value) => writeGlobal(name, value),
        isHostile: (id) => window.npcHostileSystem?.isNPCHostile?.(id) === true,
        isNPCKO: (id) => window.npcHostileSystem?.isNPCKO?.(id) === true,
        isWalking: (id) => window.npcBehaviorManager?.walks?.has?.(id) === true,
        isPlayerKO: () => window.playerHealth?.isKO?.() === true,
        getPlayer: () => {
            const p = window.player;
            if (!p) return null;
            return p.body && Number.isFinite(p.body.bottom) ? { x: p.body.center.x, y: p.body.bottom } : { x: p.x, y: p.y };
        },
        playSound: (key, opts) => { try { window.soundManager?.play?.(key, opts); } catch (e) { /* cosmetic */ } },
        preload: (keys) => {
            const sc = window.game?.scene?.scenes?.[0];
            if (!sc?.load || !sc.textures) return;
            let queued = 0;
            for (const key of keys) {
                if (sc.textures.exists(key)) continue;
                sc.load.image(key, `objects/${key}.png`);
                queued++;
            }
            if (queued && !sc.load.isLoading()) sc.load.start();
        },
        on: (ev, fn) => window.eventDispatcher?.on?.(ev, fn),
        off: (ev, fn) => window.eventDispatcher?.off?.(ev, fn),
    };
}

if (typeof window !== 'undefined') {
    const ctl = createCandleSnuff(browserDeps());
    window.candleSnuff = ctl;
    window.atmosphere?.registerTicker?.('candleSnuff', { everyMs: TICK_EVERY_MS, enabled: ctl.enabled, update: ctl.update });
}
