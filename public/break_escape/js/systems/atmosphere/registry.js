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
 * they run whatever the level, each one throttles itself, and one that gives an `enabled(scenario)` check
 * costs nothing in a scenario that answers false.
 *
 * An effect is { label, cheap, build(roomId, cfg, ctx) -> state, update(time, dt, rooms), destroy(roomId, state, ctx) }.
 * It may also have light(state, api, ctx): lighting.js calls it through stampRoomLight(roomId, api) while it redraws a
 * room's light map (about 30 Hz), once per effect with an instance in that room, so the effect can brighten the map
 * (window daylight). `api` is one reused object from lighting.js: soft(x, y, radius, color,
 * alpha) and image(key, x, y, scaleX, scaleY, color, alpha), world px, ADD. A room with no lighting system never
 * calls it. hasRoomLight(roomId) says whether any such effect is live there (lighting skips the work when not).
 * `rooms` is a Map(roomId -> { state, ctx }) of the effect's live instances. ctx.track(sprite) and
 * ctx.trackTexture(key) hand objects to the registry, which destroys them with the instance and enforces the
 * 150-sprite room cap, so an effect needs a destroy function only for what it holds elsewhere. ctx.untrack(sprite)
 * gives one back early (the effect destroys it itself), freeing its slot under the cap.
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
 *   per room   lighting.atmosphere: false switches every effect off in that room
 * Player setting: level 'full' | 'reduced' | 'off', plus a list of effect ids switched off. It always wins,
 * over the frame-time governor too: setLevel (even to the value already set) and clearAutoCap lift its cap.
 *   reduced = effects registered cheap only; off = none. prefers-reduced-motion caps the level at reduced.
 */
import { ATMOSPHERE_KEYS } from './keys.js';

export const LEVELS = ['off', 'reduced', 'full'];

/**
 * The existing things the player's level may gate (A6 gates fog, shimmer and flame tongues in lighting.js).
 * For fog and shimmer, "reduced" means frozen and still visible; only "off" removes them.
 * It never removes glow, room emitters, their light-map stamps, panels, playerLantern, the phone torch or
 * NPC sprite styles: those keep a carved rune or a lit candle visible in the dark. "off" holds the ones that
 * move at their average level (lighting.js and npc-sprite-style.js read the level themselves).
 */
export const GATED_EXISTING = ['fog', 'shimmer', 'flames', 'grade'];

export const SPRITE_CAP = 150;            // atmosphere sprites a room may hold, all effects together
export const TICK_MS = 1000 / 30;         // effect updates run at 30 Hz from one shared accumulator
export const LEAVE_MARGIN = 128;          // px a built room may drift off screen before it is destroyed

const KEY_TABLE = new Map(ATMOSPHERE_KEYS.map(k => [k.id, k]));
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * The effect's config for a room, or null when it is not switched on by the scenario. Pure.
 * Top level true or an object turns it on everywhere. In a room, lighting.atmosphere: false switches every
 * effect off there, true leaves the top level as it is, and an object's entries merge over the top level
 * (false off, true on, an object merged; an effect it does not name keeps the top level).
 */
export function effectConfig(id, scenario, roomId) {
    const top = isObj(scenario?.atmosphere) ? scenario.atmosphere[id] : undefined;
    const roomBlock = scenario?.rooms?.[roomId]?.lighting?.atmosphere;
    if (roomBlock === false) return null;   // the whole room is switched off; true falls through (top level as is)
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
 * left alone. It ignores `settleMs` after each room entry (builds cost a frame or two). The baseline warm-up
 * starts only after `warmupSettleMs` from the first noteRoomEntry, so the start room's build and asset decode
 * spikes stay out of it. Nothing is allocated per frame: samples sit in preallocated rings, and the median is
 * worked out at most every `checkMs` (default 500 ms), not every frame. Pure; no timers.
 * restart(now) (the player restored a level) holds drops for `holdMs` (30 s), then re-takes the baseline with
 * effects on. The registry feeds it real frame time (deps.now() differences), never Phaser's smoothed delta.
 * `median(buf, n)` can be injected (tests count its calls).
 */
const RING = 1024;                       // samples kept; 3 s at 240 Hz fits, and a faster clock only loses the oldest

function medianOf(buf, n) {
    if (!n) return 0;
    const v = buf.subarray(0, n);
    v.sort();                            // typed arrays sort numerically
    return v[n >> 1];
}

export function createGovernor({ warmupFrames = 60, windowMs = 3000, settleMs = 5000, warmupSettleMs = 1500, overMs = 6, slowMs = 22, checkMs = 500, holdMs: holdMsDefault = 30000, median = medianOf } = {}) {
    const every = Math.min(checkMs, windowMs / 2);
    const times = new Float64Array(RING);
    const deltas = new Float64Array(RING);
    const scratch = new Float64Array(Math.max(RING, warmupFrames));
    let head = 0;
    let count = 0;
    let frames = 0;
    let baseline = null;
    let settleUntil = 0;
    let holdUntil = 0;                   // after the player lifts a cap: no drops, and a fresh baseline once it ends
    let rebasing = false;                // the baseline is being re-taken with effects on, so nothing is held back for it
    let nextCheck = 0;
    const clearWindow = () => { head = 0; count = 0; nextCheck = 0; };
    return {
        get warming() { return baseline === null && warmupFrames > 0 && !rebasing; },
        get baseline() { return baseline; },
        /**
         * The player restored a level: no drops for `holdMs`, then re-take the baseline at the restored level
         * (effects on), so the same cost is not judged against the old, lighter baseline. Before the first
         * baseline (start-up, or already re-basing) it only opens the usual settle window, so the first build is not held 30 s.
         */
        restart(now, holdMs = holdMsDefault) {
            if (baseline === null) { settleUntil = now + warmupSettleMs; clearWindow(); return; }
            baseline = null; rebasing = true; frames = 0;
            holdUntil = now + holdMs;
            clearWindow();
        },
        /** Record one frame. Returns 'drop' when the level should go down a step, else null. */
        sample(delta, now) {
            if (!(delta > 0)) return null;
            if (now < settleUntil || now < holdUntil) { clearWindow(); return null; }
            if (baseline === null) {
                if (warmupFrames > 0) {
                    scratch[frames] = delta;
                    if (++frames < warmupFrames) return null;
                    baseline = median(scratch, frames);
                    rebasing = false;
                } else {
                    baseline = 0;
                    rebasing = false;
                }
            }
            if (count === RING) { head = (head + 1) % RING; count--; }
            const at = (head + count) % RING;
            times[at] = now; deltas[at] = delta; count++;
            while (count && now - times[head] > windowMs) { head = (head + 1) % RING; count--; }
            if (!count || now - times[head] < windowMs * 0.9 || now < nextCheck) return null;
            nextCheck = now + every;
            for (let i = 0; i < count; i++) scratch[i] = deltas[(head + i) % RING];
            const on = median(scratch, count);
            if (on - baseline > overMs && on > slowMs) { clearWindow(); return 'drop'; }
            return null;
        },
        noteRoomEntry(now) { settleUntil = now + (baseline === null ? warmupSettleMs : settleMs); clearWindow(); },
    };
}

/**
 * The running Phaser scene. In the real game `window.game` IS the Scene (core/game.js replaces main.js's Game
 * object), which has `.sys` and `.cameras`; on a Phaser.Game it is found through the scene manager.
 */
export function activeSceneOf(w = typeof window !== 'undefined' ? window : {}) {
    const g = w.game;
    if (g && g.sys && g.cameras) return g;
    return g?.scene?.getScenes?.(true)?.[0] || g?.scene?.scenes?.[0] || null;
}

const openSidesSeen = new WeakMap();
const UNSEEN = Symbol('unseen');          // a ticker's enabled() has not been asked yet

function defaultDeps() {
    const w = typeof window !== 'undefined' ? window : {};
    let motionQuery;                     // made once: the per-frame check reads .matches and allocates nothing
    const motion = () => {
        if (motionQuery === undefined) {
            try { motionQuery = w.matchMedia?.('(prefers-reduced-motion: reduce)') || null; } catch (e) { motionQuery = null; }
        }
        return motionQuery;
    };
    return {
        getScenario: () => w.gameScenario,
        getScene: () => activeSceneOf(w),
        getRooms: () => w.rooms,
        getView: () => activeSceneOf(w)?.cameras?.main?.worldView || null,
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
        reducedMotion: () => motion()?.matches === true,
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
    let lastFrameAt = null;               // deps.now() at the previous update, for the governor's real frame time
    let lastVisible = new Set();
    let scratchVisible = new Set();       // filled by visibleRoomIds each tick, then swapped with lastVisible when it differs
    const mateScratch = [];
    let building = null;                  // the ctx of the instance being built (counts toward the sprite cap)
    let effectList = [];                  // effects in registration order (no iterator per tick)
    let lightList = [];                   // effects with a light() hook, for stampRoomLight
    const lightFailed = new Set();        // `${effectId}:${roomId}` whose light() threw: skipped until rebuilt or a setting changes
    const cfgCache = new Map();           // effect id -> Map(room id -> config or null), for cfgFor's scenario
    let cfgFor = null;
    let frameArg = null;                  // this frame's visibleRooms argument, for the persistent getVisible below
    let frameVisible = null;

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

    /** effectConfig, remembered per (effect, room) for one scenario object, so the 30 Hz pass spreads no new objects. */
    function configFor(id, scenario, roomId) {
        if (scenario !== cfgFor) { cfgCache.clear(); cfgFor = scenario; }
        let byRoom = cfgCache.get(id);
        if (!byRoom) { byRoom = new Map(); cfgCache.set(id, byRoom); }
        if (!byRoom.has(roomId)) byRoom.set(roomId, effectConfig(id, scenario, roomId));
        return byRoom.get(roomId);
    }

    /** Is the effect on for this room right now: scenario config present, and the player's setting allows it. */
    function effectOn(id, scenario, roomId) {
        return configFor(id, scenario, roomId) !== null && levelAllows(id);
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
            light: typeof def.light === 'function' ? def.light : null,
            redraw: typeof def.redraw === 'function' ? def.redraw : null,
        });
        effectList = [...effects.values()];
        lightList = effectList.filter(e => e.light);
        dirty = true;
    }

    /**
     * The effects Settings can show: those with a build function (so no dead switches), and, when a scenario is
     * given (null before one has loaded: nothing is listed), only those it configures at the top level or in some
     * room. The test marker (probe) is listed only when the scenario sets it.
     */
    function listEffects(scenario) {
        return [...effects.values()]
            .filter(e => e.build)
            .filter(e => {
                if (scenario === undefined) return e.id !== 'probe';
                if (isObj(scenario?.atmosphere) && (scenario.atmosphere[e.id] === true || isObj(scenario.atmosphere[e.id]))) return true;
                return Object.keys(scenario?.rooms || {}).some(r => effectConfig(e.id, scenario, r) !== null);
            })
            .map(e => ({ id: e.id, label: e.label, cheap: e.cheap }));
    }

    /**
     * A ticker is work that is not an effect (the candle-snuff check). `enabled(scenario)` says whether this scenario
     * needs it at all; the answer is kept per scenario object, and a ticker that is not enabled costs one comparison
     * a frame (no accumulator, no visible-room walk). Leave `enabled` out and it runs everywhere. `ready(time)` is for
     * answers that change during a game: it is asked each time the ticker is due, and false skips that run before the
     * visible rooms are worked out.
     */
    function registerTicker(id, def) {
        tickers.set(id, {
            everyMs: def.everyMs ?? 100, update: def.update, acc: 0,
            ready: typeof def.ready === 'function' ? def.ready : null,
            // enabledFor starts unseen (not undefined), so enabled() is asked even before the scenario loads
            enabled: typeof def.enabled === 'function' ? def.enabled : null, enabledFor: UNSEEN, enabledValue: false,
        });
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
                // Only awake rooms have atmosphere, but rain, fog and the flash image reach past their room's edge:
                // a sleeping neighbour must not hide them (systems/room-dormancy.js)
                obj.sceneWide = true;
                ctx._objs.push(obj);
                return true;
            },
            /** Take a sprite back off the registry's list (it no longer counts toward the cap). The caller destroys it. True if it was listed. */
            untrack(obj) {
                const i = ctx._objs.indexOf(obj);
                if (i < 0) return false;
                ctx._objs.splice(i, 1);
                return true;
            },
            /** Hand over a generated texture key, removed from the scene with the instance. */
            trackTexture(key) { ctx._textures.push(key); return key; },
        };
        return ctx;
    }

    function build(effect, roomId, cfg) {
        const ctx = makeCtx(effect, roomId, cfg);
        lightFailed.delete(`${effect.id}:${roomId}`);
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
        lightFailed.clear();
        lastVisible.clear();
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
            // The governor's baseline warm-up starts a moment after the game's first frames with effects on
            if (lastOpt) governor.noteRoomEntry(deps.now());
        }
        return lastOpt && effectiveLevel() !== 'off';
    }

    /**
     * The rooms effects should exist in: every loaded, awake room that overlaps the camera (a built room keeps
     * LEAVE_MARGIN px of slack, so a room on the edge does not rebuild every few frames), the room the player
     * is in, and the open-join mates of all of those.
     */
    function computeVisible() {
        const rooms = deps.getRooms();
        const set = scratchVisible;
        set.clear();
        if (!rooms) return set;
        const view = deps.getView();
        for (const id in rooms) {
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
        // Mates of the rooms found so far (not mates of mates); the list is reused
        mateScratch.length = 0;
        for (const id of set) mateScratch.push(id);
        for (let i = 0; i < mateScratch.length; i++) {
            let mates = null;
            try { mates = deps.joinMates(mateScratch[i]); } catch (e) { mates = null; }
            if (!mates) continue;
            for (const mate of mates) if (rooms[mate]?.map && !deps.isDormant(mate)) set.add(mate);
        }
        return set;
    }

    /** A fresh Set of the rooms effects should exist in now (callers may keep it). */
    function visibleRoomIds() { return new Set(computeVisible()); }

    function sameRooms(a, b) {
        if (a.size !== b.size) return false;
        for (const id of a) if (!b.has(id)) return false;
        return true;
    }

    function reconcile(visible, scenario) {
        for (const [effectId, byRoom] of [...instances]) {
            for (const roomId of [...byRoom.keys()]) {
                if (!visible.has(roomId) || !effectOn(effectId, scenario, roomId)) destroyInstance(effectId, roomId);
            }
        }
        for (const effect of effectList) {
            if (!effect.build) continue;
            for (const roomId of visible) {
                if (instances.get(effect.id)?.has(roomId) || failed.has(`${effect.id}:${roomId}`)) continue;
                const cfg = configFor(effect.id, scenario, roomId);
                if (cfg === null || !levelAllows(effect.id)) continue;
                build(effect, roomId, cfg);
            }
        }
    }

    const getVisible = () => frameVisible || (frameVisible = Array.isArray(frameArg)
        ? frameArg.map(r => (typeof r === 'string' ? r : r?.roomId)).filter(Boolean) : [...computeVisible()]);

    function tickerEnabled(t, scenario) {
        if (!t.enabled) return true;
        if (t.enabledFor !== scenario) {
            t.enabledFor = scenario;
            try { t.enabledValue = t.enabled(scenario) !== false; } catch (e) { t.enabledValue = false; }
        }
        return t.enabledValue;
    }

    function runTickers(time, delta, scenario) {
        for (const t of tickers.values()) {
            if (!tickerEnabled(t, scenario)) continue;
            t.acc += delta;
            if (t.acc < t.everyMs) continue;
            const dt = t.acc;
            t.acc = 0;
            try { if (t.ready && !t.ready(time)) continue; } catch (e) { console.warn('atmosphere ticker threw', e); continue; }
            try { t.update(time, dt, getVisible()); } catch (e) { console.warn('atmosphere ticker threw', e); }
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
        frameArg = visibleRooms;
        frameVisible = null;
        if (tickers.size) runTickers(time, delta || 0, scenario);

        if (!isActive(scenario)) {
            lastFrameAt = null;   // a gap while inactive is not a slow frame
            if (listening || instances.size) { stopListening(); destroyAll(); }
            return;
        }
        startListening();
        watchMotion();

        // The governor needs the real frame time. Phaser's `delta` is a mean of the last ten frames, so a few 33 ms
        // frames among 16.7 ms ones push it over slowMs although the median frame is fine.
        const now = deps.now();
        const frameMs = lastFrameAt === null ? (delta || 0) : now - lastFrameAt;
        lastFrameAt = now;
        if (governor.warming) {
            governor.sample(frameMs, now);
            if (governor.warming) return;
            dirty = true;
        } else if (governor.sample(frameMs, now) === 'drop') {
            dropLevel();
            if (effectiveLevel() === 'off') { stopListening(); destroyAll(); return; }
        }

        acc += delta || 0;
        if (!dirty && acc < TICK_MS) return;
        const dt = Math.min(acc, 250);
        acc = 0;
        let visible;
        if (Array.isArray(visibleRooms)) {
            visible = scratchVisible;
            visible.clear();
            for (const id of getVisible()) visible.add(id);
        } else {
            visible = computeVisible();
        }
        // Destroy and build passes run only when a flag was raised or the visible set changed
        if (dirty || !sameRooms(visible, lastVisible)) {
            reconcile(visible, scenario);
            const t = lastVisible; lastVisible = visible; scratchVisible = t;
        }
        dirty = false;
        stats.updates++;
        for (const effect of effectList) {
            const byRoom = instances.get(effect.id);
            if (!byRoom?.size || !effect.update) continue;
            try { effect.update(time, dt, byRoom); } catch (e) { console.warn(`atmosphere: ${effect.id} update threw`, e); }
        }
    }

    /** The player's word beats the governor: lift its cap, hold it off for 30 s, then re-take its baseline at the restored level. */
    function liftCap() {
        autoLevel = 'full';
        governor.restart(deps.now());
    }

    /** True when the scenario switches this effect off in the room the player is in (lighting.atmosphere false there). */
    function offInCurrentRoom(id) {
        const here = deps.getCurrentRoom();
        return !!here && effectConfig(id, deps.getScenario(), here) === null;
    }

    /**
     * Set the player's level. Any deliberate call, even with the value already set, lifts the governor's cap.
     * Takes effect at once: instances the new level does not allow are destroyed here.
     */
    function setLevel(next) {
        if (!LEVELS.includes(next)) return;
        level = next;
        liftCap();
        applyChange();
    }

    /** "Turn back up": lift the governor's cap without changing the player's level (Settings button, Reset). */
    function clearAutoCap() {
        liftCap();
        applyChange();
    }

    const sameList = (a, b) => a.size === b.size && [...a].every(i => b.has(i));

    function setOff(ids) {
        offList = new Set(Array.isArray(ids) ? ids.filter(i => typeof i === 'string') : []);
        applyChange();
    }

    function applyChange() {
        dirty = true;
        lightFailed.clear();
        const scenario = deps.getScenario();
        if (effectiveLevel() === 'off' || !scenarioOptsIn(scenario)) { stopListening(); destroyAll(); }
        else for (const [effectId, byRoom] of [...instances]) {
            for (const roomId of [...byRoom.keys()]) if (!levelAllows(effectId)) destroyInstance(effectId, roomId);
        }
        deps.onChange?.();
    }

    let lastMotion = null;                // prefers-reduced-motion at the previous active frame; null before the first

    /**
     * Apply a change of prefers-reduced-motion during a game on the next frame, not at the next room change.
     * Compared each frame, not listened for: Chromium sends no `change` event to a media query list whose
     * .matches is read every frame, and effectiveLevel() reads it that often.
     */
    function watchMotion() {
        const reduced = deps.reducedMotion();
        const changed = lastMotion !== null && reduced !== lastMotion;
        lastMotion = reduced;
        if (changed) applyChange();
    }

    /**
     * Apply the display settings object (atmosphereLevel, atmosphereOff) in one pass. The settings event fires for
     * every display change (HUD size too), so only a level or list that differs counts as the player's word here;
     * Reset lifts the cap itself (clearAutoCap); re-picking the level already set raises no event, so a player
     * capped at that level uses the menu's "Turn back up" button instead.
     */
    function applySettings(s) {
        if (!s) return;
        let changed = false;
        if (LEVELS.includes(s.atmosphereLevel) && s.atmosphereLevel !== level) {
            level = s.atmosphereLevel;
            liftCap();
            changed = true;
        }
        const next = new Set(Array.isArray(s.atmosphereOff) ? s.atmosphereOff.filter(i => typeof i === 'string') : []);
        if (!sameList(next, offList)) { offList = next; changed = true; }
        if (changed) applyChange();
    }

    /** True when an effect with a light() hook has an instance in the room (lighting.js skips the hook when not). */
    function hasRoomLight(roomId) {
        for (let i = 0; i < lightList.length; i++) if (instances.get(lightList[i].id)?.has(roomId)) return true;
        return false;
    }

    /** Called by lighting.js while it redraws a room's light map: each live effect there adds its light through `api`. */
    function stampRoomLight(roomId, api) {
        for (let i = 0; i < lightList.length; i++) {
            const e = lightList[i];
            const inst = instances.get(e.id)?.get(roomId);
            if (!inst) continue;
            const tag = `${e.id}:${roomId}`;
            if (lightFailed.size && lightFailed.has(tag)) continue;
            try { e.light(inst.state, api, inst.ctx); } catch (err) { lightFailed.add(tag); console.warn(`atmosphere: ${e.id} light threw`, err); }
        }
    }

    /** A display setting changed: an effect with redraw() shows it now, though the menu has the scene paused. */
    function redraw() {
        for (const effect of effectList) {
            const byRoom = instances.get(effect.id);
            if (!byRoom?.size || !effect.redraw) continue;
            try { effect.redraw(byRoom); } catch (e) { console.warn(`atmosphere: ${effect.id} redraw threw`, e); }
        }
    }

    return {
        registerEffect, redraw, registerTicker, hasRoomLight, stampRoomLight, listEffects, effectOn, effectConfig, effectiveLevel, offInCurrentRoom, setLevel, setOff, applySettings, clearAutoCap,
        update, activeCount, spriteCount, visibleRoomIds, governor,
        /** Called after the level, the off list or the governor changes (Settings redraws its note). */
        onChange(fn) { deps.onChange = fn; },
        get level() { return level; },
        get autoLevel() { return autoLevel; },
        get offList() { return [...offList]; },
        /** Whether the player switched this effect off in Settings (the chat backgrounds follow the same switches). */
        switchedOff: (id) => offList.has(id),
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
