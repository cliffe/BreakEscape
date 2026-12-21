/**
 * Atmosphere registry (EH2 slice A1): the one place effects are registered, built, updated and destroyed.
 *
 * An effect is registered once (registerEffect) and built per room. The registry builds an effect for every
 * room in the visible set (the entered room, its open-join mates, and every room on screen, which covers
 * stacked rooms) and destroys it only when its room leaves that set, the player switches it off, or the level
 * drops. It does not read lighting.js: scenarios with no lighting block get effects too.
 *
 * Off means nothing runs. A scenario with no `atmosphere` key, or a player level of "off", leaves no
 * room_entered listener, no effect instance, no texture and no update work: update() returns at once.
 * Tickers (registerTicker) are the one exception, since they are not effects (the candle-snuff check is one);
 * they run whatever the level, and each one throttles itself.
 *
 * An effect is { label, cheap, build(roomId, cfg, ctx) -> state, update(time, dt, rooms), destroy(roomId, state, ctx) }.
 * `rooms` is a Map(roomId -> { state, ctx }) of the effect's live instances. ctx.track(sprite) and
 * ctx.trackTexture(key) hand objects to the registry, which destroys them with the instance and enforces the
 * 150-sprite room cap, so an effect needs a destroy function only for what it holds elsewhere.
 *
 * Per-frame hook, called by core/game.js after the lighting block:
 *   window.atmosphere.update(time, delta, visibleRooms?)
 * visibleRooms is an optional array of room ids; left out, the registry works the set out itself.
 *
 * Reached through window (systems/atmosphere/index.js), so no engine file imports this one.
 *
 * Scenario shape (see scenario-schema.json definitions.atmosphere):
 *   top level  "atmosphere": { "dust": { ... }, "vignette": true }
 *   per room   lighting.atmosphere: { "dust": false, "vignette": { "strength": 0.5 } }   (false off, object merges)
 * Player setting: level 'full' | 'reduced' | 'off', plus a list of effect ids switched off. It always wins.
 *   reduced = effects registered cheap only; off = none. prefers-reduced-motion caps the level at reduced.
 */
import { ATMOSPHERE_KEYS } from './keys.js';

export const LEVELS = ['off', 'reduced', 'full'];

/**
 * The existing things the player's level may gate (A6 gates fog, shimmer and flame tongues in lighting.js).
 * For fog and shimmer, "reduced" means frozen and still visible; only "off" removes them.
 * It never gates glow, room emitters, their light-map stamps, panels, playerLantern or the phone torch:
 * those keep a carved rune or a lit candle visible in the dark.
 */
export const GATED_EXISTING = ['fog', 'shimmer', 'flames', 'grade'];

export const SPRITE_CAP = 150;            // atmosphere sprites a room may hold, all effects together
export const TICK_MS = 1000 / 30;         // effect updates run at 30 Hz from one shared accumulator
export const LEAVE_MARGIN = 128;          // px a built room may drift off screen before it is destroyed

const KEY_TABLE = new Map(ATMOSPHERE_KEYS.map(k => [k.id, k]));
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * The effect's config for a room, or null when it is not switched on by the scenario. Pure.
 * Top level true or an object turns it on everywhere; a room's lighting.atmosphere entry false turns it off
 * there, true turns it on there, and an object merges over the top level (or stands alone).
 */
export function effectConfig(id, scenario, roomId) {
    const top = isObj(scenario?.atmosphere) ? scenario.atmosphere[id] : undefined;
    const roomBlock = scenario?.rooms?.[roomId]?.lighting?.atmosphere;
    const own = isObj(roomBlock) ? roomBlock[id] : undefined;
    if (own === false) return null;
    const topOn = top === true || isObj(top);
    const ownOn = own === true || isObj(own);
    if (!topOn && !ownOn) return null;
    return { ...(isObj(top) ? top : {}), ...(isObj(own) ? own : {}) };
}

/** True when the scenario sets `atmosphere` at the top level or in any room's lighting block. */
export function scenarioOptsIn(scenario) {
    if (isObj(scenario?.atmosphere)) return true;
    const rooms = scenario?.rooms;
    if (!isObj(rooms)) return false;
    return Object.values(rooms).some(r => isObj(r?.lighting?.atmosphere));
}

/**
 * Frame-time governor. Holds the first build for `warmupFrames` frames to record a baseline median frame time
 * with no effects, then keeps a `windowMs` median. It suggests a lower level when (median minus baseline) is
 * over `overMs` AND the median is over `slowMs`, so a laptop that already runs at 30 fps with effects off is
 * left alone. It ignores `settleMs` after each room entry (builds cost a frame or two). Pure; no timers.
 */
export function createGovernor({ warmupFrames = 60, windowMs = 3000, settleMs = 5000, overMs = 6, slowMs = 22 } = {}) {
    let frames = 0;
    let baseSamples = [];
    let baseline = null;
    let window_ = [];
    let settleUntil = 0;
    const median = (list) => {
        if (!list.length) return 0;
        const s = list.slice().sort((a, b) => a - b);
        return s[s.length >> 1];
    };
    return {
        get warming() { return baseline === null && warmupFrames > 0; },
        get baseline() { return baseline; },
        /** Record one frame. Returns 'reduced' or 'off' when the level should drop a step, else null. */
        sample(delta, now) {
            if (!(delta > 0)) return null;
            if (baseline === null) {
                if (warmupFrames > 0) {
                    baseSamples.push(delta);
                    if (++frames < warmupFrames) return null;
                    baseline = median(baseSamples);
                } else {
                    baseline = 0;
                }
                baseSamples = [];
            }
            if (now < settleUntil) { window_.length = 0; return null; }
            window_.push({ t: now, d: delta });
            while (window_.length && now - window_[0].t > windowMs) window_.shift();
            if (!window_.length || now - window_[0].t < windowMs * 0.9) return null;
            const on = median(window_.map(w => w.d));
            if (on - baseline > overMs && on > slowMs) { window_.length = 0; return 'drop'; }
            return null;
        },
        noteRoomEntry(now) { settleUntil = now + settleMs; window_.length = 0; },
    };
}

const openSidesSeen = new WeakMap();

function defaultDeps() {
    const w = typeof window !== 'undefined' ? window : {};
    return {
        getScenario: () => w.gameScenario,
        getScene: () => w.game?.scene?.getScenes?.(true)?.[0] || w.game?.scene?.scenes?.[0] || null,
        getRooms: () => w.rooms,
        getView: () => (w.game?.scene?.getScenes?.(true)?.[0] || w.game?.scene?.scenes?.[0])?.cameras?.main?.worldView || null,
        getCurrentRoom: () => w.currentPlayerRoom,
        isDormant: (id) => w.roomDormancy?.isDormant?.(id) === true,
        joinMates: (id) => {
            // Most scenarios have no openSides: answer without asking outdoorRooms (cached per rooms object)
            const sc = w.gameScenario?.rooms;
            if (!sc || !w.outdoorRooms?.joinsOf) return [];
            if (openSidesSeen.get(sc) === undefined) {
                openSidesSeen.set(sc, Object.values(sc).some(r => Array.isArray(r?.outdoor?.openSides) && r.outdoor.openSides.length));
            }
            return openSidesSeen.get(sc) ? w.outdoorRooms.joinsOf(id).map(j => j.to) : [];
        },
        dispatcher: () => w.eventDispatcher,
        reducedMotion: () => { try { return w.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true; } catch (e) { return false; } },
        now: () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
        onChange: null,
    };
}

export function createRegistry(options = {}) {
    const deps = { ...defaultDeps(), ...(options.deps || {}) };
    const governor = createGovernor(options.governor);
    const effects = new Map();            // id -> { id, label, cheap, build, update, destroy }
    const tickers = new Map();            // id -> { everyMs, update, acc }
    const instances = new Map();          // effect id -> Map(roomId -> { state, ctx })
    const failed = new Set();             // `${effectId}:${roomId}` whose build threw: not retried
    const stats = { updates: 0, tickerRuns: 0, builds: 0, destroys: 0 };
    let level = 'full';                   // the player's choice
    let autoLevel = 'full';               // the governor's cap; never overwrites the player's choice
    let offList = new Set();
    let listening = null;                 // the dispatcher the room_entered listener is on
    let dirty = true;
    let acc = 0;
    let lastScenario = null;
    let lastOpt = false;
    let lastVisible = new Set();
    let building = null;                  // the ctx of the instance being built (counts toward the sprite cap)

    const minLevel = (a, b) => (LEVELS.indexOf(a) <= LEVELS.indexOf(b) ? a : b);
    const isCheap = (id) => effects.get(id)?.cheap ?? KEY_TABLE.get(id)?.cheap ?? false;

    /** The level that applies now: the player's choice, capped by the governor and by prefers-reduced-motion. */
    function effectiveLevel() {
        let l = minLevel(level, autoLevel);
        if (deps.reducedMotion()) l = minLevel(l, 'reduced');
        return l;
    }

    function levelAllows(id) {
        const l = effectiveLevel();
        if (l === 'off') return false;
        if (offList.has(id)) return false;
        return l === 'full' || isCheap(id);
    }

    /** Is the effect on for this room right now: scenario config present, and the player's setting allows it. */
    function effectOn(id, scenario, roomId) {
        return effectConfig(id, scenario, roomId) !== null && levelAllows(id);
    }

    function registerEffect(id, def = {}) {
        const key = KEY_TABLE.get(id);
        effects.set(id, {
            id,
            label: def.label ?? key?.label ?? id,
            cheap: def.cheap ?? key?.cheap ?? false,
            build: typeof def.build === 'function' ? def.build : null,
            update: typeof def.update === 'function' ? def.update : null,
            destroy: typeof def.destroy === 'function' ? def.destroy : null,
        });
    }

    /**
     * The effects Settings can show: those with a build function (so no dead switches), and, when a scenario is
     * given, only those it configures at the top level or in some room.
     */
    function listEffects(scenario) {
        return [...effects.values()]
            .filter(e => e.build)
            .filter(e => {
                if (scenario === undefined) return true;
                if (isObj(scenario?.atmosphere) && (scenario.atmosphere[e.id] === true || isObj(scenario.atmosphere[e.id]))) return true;
                return Object.keys(scenario?.rooms || {}).some(r => effectConfig(e.id, scenario, r) !== null);
            })
            .map(e => ({ id: e.id, label: e.label, cheap: e.cheap }));
    }

    function registerTicker(id, def) {
        tickers.set(id, { everyMs: def.everyMs ?? 100, update: def.update, acc: 0 });
    }

    function spriteCount(roomId) {
        let n = 0;
        for (const byRoom of instances.values()) n += byRoom.get(roomId)?.ctx._objs.length || 0;
        if (building && building.roomId === roomId) n += building._objs.length;
        return n;
    }

    function activeCount() {
        let n = 0;
        for (const byRoom of instances.values()) n += byRoom.size;
        return n;
    }

    function makeCtx(effect, roomId, cfg) {
        const ctx = {
            scene: deps.getScene(),
            roomId,
            cfg,
            scenario: deps.getScenario(),
            get level() { return effectiveLevel(); },
            get reduced() { return effectiveLevel() !== 'full'; },
            _objs: [],
            _textures: [],
            /** Hand a sprite or image to the registry, which destroys it with the instance. False (and destroyed) over the room cap. */
            track(obj) {
                if (!obj) return false;
                if (spriteCount(roomId) >= SPRITE_CAP) { try { obj.destroy?.(); } catch (e) { /* gone */ } return false; }
                ctx._objs.push(obj);
                return true;
            },
            /** Hand over a generated texture key, removed from the scene with the instance. */
            trackTexture(key) { ctx._textures.push(key); return key; },
        };
        return ctx;
    }

    function build(effect, roomId, cfg) {
        const ctx = makeCtx(effect, roomId, cfg);
        let state;
        building = ctx;
        try {
            state = effect.build(roomId, cfg, ctx);
        } catch (e) {
            failed.add(`${effect.id}:${roomId}`);
            console.warn(`atmosphere: ${effect.id} failed to build in ${roomId}`, e);
            building = null;
            teardown(ctx);
            return;
        }
        building = null;
        if (!instances.has(effect.id)) instances.set(effect.id, new Map());
        instances.get(effect.id).set(roomId, { state, ctx });
        stats.builds++;
    }

    function teardown(ctx) {
        for (const o of ctx._objs) { try { o.destroy?.(); } catch (e) { /* already gone */ } }
        ctx._objs.length = 0;
        const textures = ctx.scene?.textures;
        for (const k of ctx._textures) { try { if (textures?.exists?.(k)) textures.remove(k); } catch (e) { /* gone */ } }
        ctx._textures.length = 0;
    }

    function destroyInstance(effectId, roomId) {
        const byRoom = instances.get(effectId);
        const inst = byRoom?.get(roomId);
        if (!inst) return;
        try { effects.get(effectId)?.destroy?.(roomId, inst.state, inst.ctx); } catch (e) { console.warn(`atmosphere: ${effectId} destroy threw`, e); }
        teardown(inst.ctx);
        byRoom.delete(roomId);
        if (!byRoom.size) instances.delete(effectId);
        stats.destroys++;
    }

    function destroyAll() {
        for (const [effectId, byRoom] of [...instances]) for (const roomId of [...byRoom.keys()]) destroyInstance(effectId, roomId);
        failed.clear();
        lastVisible = new Set();
        acc = 0;
    }

    const onRoomEntered = () => { dirty = true; governor.noteRoomEntry(deps.now()); };

    function startListening() {
        const d = deps.dispatcher();
        if (!d?.on || listening === d) return;
        stopListening();
        d.on('room_entered', onRoomEntered);
        listening = d;
    }

    function stopListening() {
        try { listening?.off?.('room_entered', onRoomEntered); } catch (e) { /* dispatcher gone */ }
        listening = null;
    }

    /** True when the scenario opts in and the level is not off. Cached per scenario object. */
    function isActive(scenario) {
        if (scenario !== lastScenario) {
            if (instances.size) destroyAll();   // a new game: the old rooms and their sprites are gone
            lastScenario = scenario; lastOpt = scenarioOptsIn(scenario); dirty = true;
        }
        return lastOpt && effectiveLevel() !== 'off';
    }

    /**
     * The rooms effects should exist in: every loaded, awake room that overlaps the camera (a built room keeps
     * LEAVE_MARGIN px of slack, so a room on the edge does not rebuild every few frames), the room the player
     * is in, and the open-join mates of all of those.
     */
    function visibleRoomIds() {
        const rooms = deps.getRooms();
        const set = new Set();
        if (!rooms) return set;
        const view = deps.getView();
        for (const id of Object.keys(rooms)) {
            const r = rooms[id];
            if (!r?.map || !r.position || deps.isDormant(id)) continue;
            if (!view) continue;
            const m = lastVisible.has(id) ? LEAVE_MARGIN : 0;
            const x = r.position.x, y = r.position.y, w = r.map.widthInPixels, h = r.map.heightInPixels;
            if (x > view.right + m || y > view.bottom + m || x + w < view.x - m || y + h < view.y - m) continue;
            set.add(id);
        }
        const here = deps.getCurrentRoom();
        if (here && rooms[here]?.map) set.add(here);
        for (const id of [...set]) {
            let mates = [];
            try { mates = deps.joinMates(id) || []; } catch (e) { mates = []; }
            for (const mate of mates) if (rooms[mate]?.map && !deps.isDormant(mate)) set.add(mate);
        }
        return set;
    }

    function reconcile(visible, scenario) {
        for (const [effectId, byRoom] of [...instances]) {
            for (const roomId of [...byRoom.keys()]) {
                if (!visible.has(roomId) || !effectOn(effectId, scenario, roomId)) destroyInstance(effectId, roomId);
            }
        }
        for (const effect of effects.values()) {
            if (!effect.build) continue;
            for (const roomId of visible) {
                if (instances.get(effect.id)?.has(roomId) || failed.has(`${effect.id}:${roomId}`)) continue;
                const cfg = effectConfig(effect.id, scenario, roomId);
                if (cfg === null || !levelAllows(effect.id)) continue;
                build(effect, roomId, cfg);
            }
        }
        lastVisible = visible;
    }

    function runTickers(time, delta, visibleRooms) {
        for (const t of tickers.values()) {
            t.acc += delta;
            if (t.acc < t.everyMs) continue;
            const dt = t.acc;
            t.acc = 0;
            try { t.update(time, dt, visibleRooms()); } catch (e) { console.warn('atmosphere ticker threw', e); }
            stats.tickerRuns++;
        }
    }

    function dropLevel() {
        autoLevel = effectiveLevel() === 'full' ? 'reduced' : 'off';
        dirty = true;
        deps.onChange?.();
    }

    /** The per-frame hook. Cheap to call: with the scenario off or the level off and no tickers, it is one comparison. */
    function update(time, delta, visibleRooms) {
        const scenario = deps.getScenario();
        let visibleCache = null;
        const getVisible = () => visibleCache || (visibleCache = Array.isArray(visibleRooms)
            ? visibleRooms.map(r => (typeof r === 'string' ? r : r?.roomId)).filter(Boolean) : [...visibleRoomIds()]);
        if (tickers.size) runTickers(time, delta || 0, getVisible);

        if (!isActive(scenario)) {
            if (listening || instances.size) { stopListening(); destroyAll(); }
            return;
        }
        startListening();

        if (governor.warming) {
            governor.sample(delta, deps.now());
            if (governor.warming) return;
            dirty = true;
        } else if (governor.sample(delta, deps.now()) === 'drop') {
            dropLevel();
            if (effectiveLevel() === 'off') { stopListening(); destroyAll(); return; }
        }

        acc += delta || 0;
        if (!dirty && acc < TICK_MS) return;
        const dt = Math.min(acc, 250);
        acc = 0;
        const visible = Array.isArray(visibleRooms) ? new Set(getVisible()) : visibleRoomIds();
        // A cheap diff: rebuild only when the set changed, a flag was raised, or an instance is missing
        reconcile(visible, scenario);
        dirty = false;
        stats.updates++;
        for (const effect of effects.values()) {
            const byRoom = instances.get(effect.id);
            if (!byRoom?.size || !effect.update) continue;
            try { effect.update(time, dt, byRoom); } catch (e) { console.warn(`atmosphere: ${effect.id} update threw`, e); }
        }
    }

    /** Set the player's level. Takes effect at once: instances the new level does not allow are destroyed here. */
    function setLevel(next) {
        if (!LEVELS.includes(next) || next === level) return;
        level = next;
        if (next === 'full') autoLevel = 'full';   // a deliberate choice clears the governor's cap
        applyChange();
    }

    function setOff(ids) {
        offList = new Set(Array.isArray(ids) ? ids.filter(i => typeof i === 'string') : []);
        applyChange();
    }

    function applyChange() {
        dirty = true;
        const scenario = deps.getScenario();
        if (effectiveLevel() === 'off' || !scenarioOptsIn(scenario)) { stopListening(); destroyAll(); }
        else for (const [effectId, byRoom] of [...instances]) {
            for (const roomId of [...byRoom.keys()]) if (!levelAllows(effectId)) destroyInstance(effectId, roomId);
        }
        deps.onChange?.();
    }

    /** Apply the display settings object (atmosphereLevel, atmosphereOff). */
    function applySettings(s) {
        if (!s) return;
        if (LEVELS.includes(s.atmosphereLevel)) setLevel(s.atmosphereLevel);
        setOff(s.atmosphereOff);
    }

    return {
        registerEffect, registerTicker, listEffects, effectOn, effectConfig, effectiveLevel, setLevel, setOff, applySettings,
        update, activeCount, spriteCount, visibleRoomIds, governor,
        /** Called after the level, the off list or the governor changes (Settings redraws its note). */
        onChange(fn) { deps.onChange = fn; },
        get level() { return level; },
        get autoLevel() { return autoLevel; },
        get offList() { return [...offList]; },
        get listening() { return listening !== null; },
        stats: () => ({ ...stats, active: activeCount(), level, autoLevel, effectiveLevel: effectiveLevel() }),
        /** Room ids that currently hold an instance of the effect. */
        roomsOf: (id) => [...(instances.get(id)?.keys() || [])],
        /** The state an effect's build returned for a room (test and proof hook). */
        stateOf: (id, roomId) => instances.get(id)?.get(roomId)?.state,
        destroyAll,
    };
}

export const registry = createRegistry();
export const registerEffect = (id, def) => registry.registerEffect(id, def);
