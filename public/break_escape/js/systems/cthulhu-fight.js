/**
 * The Cthulhu fight (eh04's finale): one rule, shown by the picture. He can only be rammed while he is low in the
 * water. He moves high -> sinking -> low -> rising -> high on his own rhythm; a ram started once he began to sink, or
 * landing while he is low, hits. Three hits end it. While he is low his tentacles slam the deck: a 64x64 shadow, then
 * the slam on that spot. The first landed slam only shoves the player; four landed slams knock them out.
 *
 * Loaded only when the scenario has a top-level `cthulhuFight` block (core/game.js imports this module then). The
 * block names the room, the wheel event and every word the captain and posts say; all timings have the plan's
 * defaults (FIGHT_DEFAULTS) and are starting values for human playtests.
 *
 * Browser globals (saved, never owned): v_turned (the fight starts when it is true and the player is in the room),
 * v_rise_seen (set when the rise starts), v_rams (written at impact), v_cthulhu_down (set once the ending has played
 * to its end). The controller never concludes the mission: at the end it emits cfg.endEvent and sets v_cthulhu_down
 * for the scenario. A load with three rams but no v_cthulhu_down plays the ending again from its first beat; a load
 * with v_cthulhu_down shows the calm sea at once.
 *
 * Post helps come from owned lamp globals (v_lamp_<post> == 'green'): sonar (early call before each sinking),
 * lookout (side call for an off-screen slam), engine (shorter run-up), wheel (shorter coming about), radio (the
 * foghorn drives back the first slam that would land, once per fight). Obeying the sonar call always works: a ram
 * begun in the high after this cycle's call counts as begun once he began to sink (it waits for the low, and slams
 * are called off the same way). A ram before the call is judged as before.
 *
 * Opt-in postLamps ({ <post>: object id or { object, dx, dy } }) draws a small lamp on each named post, lit while
 * that post helps (systems/post-lamps.js, loaded only then). Without it nothing is drawn.
 *
 * Time: the fight keeps its own clock. It stands still while anything covers the screen (isCovered below) and for
 * COVER.graceMs after, and slams already warned are called off, so nothing lands behind a chat, the brief or a menu.
 *
 * The drawing is behind a small interface (systems/cthulhu-view.js, createCthulhuView): this file only says which
 * state and height to show. The clock, globals, health, DOM and view are injected (env), so the tests run it on a
 * fake clock without Phaser. Pure maths at the top.
 *
 * Callout keys (cthulhuFight.callouts, each a string or { speaker, text }; a missing key is silent): miss, sonar,
 * lookout_port, lookout_starboard, foghorn, run_up (a Full ahead run-up starts), hit1, hit2, hit3, respawn (the cycle starts again after a knock-out: in the
 * page, or on the load a KO Respawn makes, once), and in the ending ending_mist (beat 2 starts: the fog
 * goes back into the doorway), ending_reform (beat 3 starts: he re-forms) and ending_shut (beat 3 at BEAT3.shut: the
 * pillars have closed on him). Each ending line is said once per page load, though leaving the room replays the ending.
 *
 * The lost ram (opt-in: cthulhuFight.lost, LOST_DEFAULTS): for a route with no fight. lost.startEvent starts it and
 * saves lost.startedGlobal; in the room he rises (tap skips only that), the ship runs up by herself, hits, he recoils
 * and stands at full height; lost.ms.standing later lost.doneGlobal is saved and lost.endEvent sent once. No wheel, no
 * slams, no damage, and the engine writes no fight global. The first of the fight and the lost ram to start wins. A
 * load with startedGlobal but not doneGlobal plays it again without the rise; a load with doneGlobal does nothing, so
 * the mission also needs a game_loaded mapping on doneGlobal. Callout keys (lost.callouts): run_up, hit, standing.
 */
import { BEAT3, SCENERY, DOOR_FEEL, createDoorFeel } from './cthulhu-scenery.js';

export const FIGHT_DEFAULTS = Object.freeze({
    room: null,
    wheelEvent: 'cthulhu_wheel',
    // Sent once, when the ending finishes, and not re-sent on a reload: a mission whose closing depends on it also
    // needs a mapping on game_loaded, conditioned on the down global (globals.down).
    endEvent: 'cthulhu_down',
    rams: 3,
    waterlineY: 24,          // room-local px: the water line behind the bow (where the room picture's sea starts)
    pictureX: 256,           // room-local px: the picture's centre
    // Picture rows above the water. low 250 keeps both eyes (rows 226-237) 8 px clear of the foam; high is 60 above it.
    heights: Object.freeze({ low: 250, lowAfterHit2: 250, high: 310, recoil: 330 }),
    ms: Object.freeze({
        rise: 12000, flat: 1000, surfacing: 1500,
        high: 8000, highAfterHit: Object.freeze([6500, 5000]), highFirst: 10000,
        sinking: 2000, low: 6000, lowStory: 8000, rising: 2000, recoil: 3000,
        runUp: 2000, runUpEngine: 1500, comeAbout: 7000, comeAboutWheel: 4000,
        slamFirst: 1000, slamEvery: 2000, slamWarn: 1500, sonarEarly: 1000,
        beats: Object.freeze([2500, 3000, 5000])
    }),
    slam: Object.freeze({ size: 64, perWindow: 3, damageFrac: 0.25, damageFracStory: 0.125, koAfter: 4, koAfterStory: 0 }),
    wheelLeavePx: 40,        // the player is off the wheel once this far from where they took it
    // The recoil's look-up; the view (systems/cthulhu-view.js) owns the camera follow offset and applies it.
    camera: Object.freeze({ recoilLookUpPx: 60, recoilEaseMs: 600 }),
    globals: Object.freeze({ turned: 'v_turned', riseSeen: 'v_rise_seen', rams: 'v_rams', down: 'v_cthulhu_down' }),
    lamps: Object.freeze({ sonar: 'v_lamp_sonar', lookout: 'v_lamp_lookout', engine: 'v_lamp_engine', wheel: 'v_lamp_wheel', radio: 'v_lamp_radio' }),
    lampGreen: 'green',
    // Opt-in: a lamp drawn on each named post (systems/post-lamps.js), lit while that post helps. By post: { object, dx, dy }.
    postLamps: Object.freeze({}),
    // Words: all from the scenario. { speaker, text } or a plain string; a missing one says nothing.
    callouts: Object.freeze({}),
    labels: Object.freeze({ fullAhead: 'Full ahead', comingAbout: 'Coming about' }),
    sounds: Object.freeze({})   // groan, drip, slam, roar, hit, shriek, horn, splash, masonry: SoundManager keys
});

/** The lost ram's defaults; it is off unless the block has a `lost` object. Its events and globals are its own. */
export const LOST_DEFAULTS = Object.freeze({
    startEvent: 'cthulhu_lost_start', endEvent: 'cthulhu_lost', startedGlobal: 'v_lost_started', doneGlobal: 'v_lost_done',
    ms: Object.freeze({ standing: 4000 })
});
/** After the lost ram's end event the combat buttons stay hidden and the HUD faded this long, so the mission's ending
 * (the credits come about 0.3 s after it) does not open on a flash of the fight HUD; then they come back as before. */
export const LOST_HUD_HOLD_MS = 2000;

export const STATES = Object.freeze({
    IDLE: 'idle', RISE: 'rise', FLAT: 'flat', SURFACING: 'surfacing', HIGH: 'high', SINKING: 'sinking', LOW: 'low',
    RISING: 'rising', RECOIL: 'recoil', ENDING: 'ending', DOWN: 'down', KO: 'ko', LOST: 'lost', LOST_DONE: 'lost_done'
});
/** The lost ram's steps after the rise: he surfaces and rises, the run-up, the hit and recoil, then he stands. */
const LOST_STEPS = ['flat', 'surfacing', 'rising', 'runup', 'recoil', 'standing'];
/** Straight after its own rise (which ends with him up): he stays up, then the run-up, the hit, and he stands. */
const LOST_STEPS_RISEN = ['up', 'runup', 'recoil', 'standing'];
const S = STATES;
/** States in which the cycle runs (the wheel works, the button can show). */
const CYCLE = new Set([S.FLAT, S.SURFACING, S.HIGH, S.SINKING, S.LOW, S.RISING, S.RECOIL]);
const POSTS = ['sonar', 'lookout', 'engine', 'wheel', 'radio'];

// ---- pure maths --------------------------------------------------------------------------------------------------

const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

/** postLamps entries: a post's object id, or { object, dx, dy } (world px from the post's top centre). Unknown posts drop. */
function postLampsOf(raw) {
    const out = {};
    for (const [post, v] of Object.entries(obj(raw))) {
        if (!POSTS.includes(post)) continue;
        const e = typeof v === 'string' ? { object: v } : obj(v);
        if (typeof e.object !== 'string' || !e.object) continue;
        out[post] = { object: e.object, dx: Math.round(num(e.dx, 0)), dy: Math.round(num(e.dy, 0)) };
    }
    return out;
}

/** The block merged over the defaults, numbers checked. Null when the block has no room. */
export function resolveFightConfig(raw) {
    const r = obj(raw);
    if (typeof r.room !== 'string' || !r.room) return null;
    const D = FIGHT_DEFAULTS;
    const ms = { ...D.ms };
    for (const [k, v] of Object.entries(obj(r.ms))) {
        if (Array.isArray(D.ms[k])) { if (Array.isArray(v) && v.every((x) => Number.isFinite(x) && x >= 0)) ms[k] = v.slice(); }
        else if (k in D.ms) ms[k] = Math.max(0, num(v, D.ms[k]));
    }
    const pick = (base, over) => { const o = { ...base }; for (const k of Object.keys(base)) o[k] = num(obj(over)[k], base[k]); return o; };
    const strs = (base, over) => { const o = { ...base }; for (const [k, v] of Object.entries(obj(over))) if (typeof v === 'string' && v) o[k] = v; return o; };
    return {
        room: r.room,
        wheelEvent: typeof r.wheelEvent === 'string' && r.wheelEvent ? r.wheelEvent : D.wheelEvent,
        endEvent: typeof r.endEvent === 'string' && r.endEvent ? r.endEvent : D.endEvent,
        rams: Math.max(1, Math.round(num(r.rams, D.rams))),
        waterlineY: num(r.waterlineY, D.waterlineY),
        pictureX: num(r.pictureX, D.pictureX),
        heights: pick(D.heights, r.heights),
        ms,
        slam: pick(D.slam, r.slam),
        wheelLeavePx: num(r.wheelLeavePx, D.wheelLeavePx),
        camera: pick(D.camera, r.camera),
        globals: strs(D.globals, r.globals),
        lamps: strs(D.lamps, r.lamps),
        lampGreen: typeof r.lampGreen === 'string' ? r.lampGreen : D.lampGreen,
        postLamps: postLampsOf(r.postLamps),
        callouts: { ...obj(r.callouts) },
        labels: strs(D.labels, r.labels),
        sounds: strs(D.sounds, r.sounds),
        lost: resolveLost(r.lost, [r.endEvent, D.endEvent, r.wheelEvent, D.wheelEvent, ...Object.values(strs(D.globals, r.globals))])
    };
}

/** The lost block over LOST_DEFAULTS, or null (absent, naming one of the fight's own events or globals, or one global for both started and done). */
function resolveLost(raw, fightNames) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const D = LOST_DEFAULTS;
    const s = (k) => (typeof raw[k] === 'string' && raw[k] ? raw[k] : D[k]);
    const L = { startEvent: s('startEvent'), endEvent: s('endEvent'), startedGlobal: s('startedGlobal'), doneGlobal: s('doneGlobal'),
        ms: { standing: Math.max(0, num(obj(raw.ms).standing, D.ms.standing)) }, callouts: { ...obj(raw.callouts) } };
    if (L.startedGlobal === L.doneGlobal || [L.startEvent, L.endEvent, L.startedGlobal, L.doneGlobal].some((n) => fightNames.includes(n))) {
        console.warn('[cthulhu-fight] lost reuses one of the fight\'s own events or globals, or one global for started and done; the lost ram is off');
        return null;
    }
    return L;
}

/** Smoothstep 0..1. */
export function ease(k) { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); }

/** A ram's result: a hit when it was started once he began to sink, or when it lands while he is low. */
export function ramHits(startState, impactState) {
    return startState === S.SINKING || startState === S.LOW || impactState === S.LOW;
}

/** How long he stays high: longer on the first cycle after a respawn or reload, shorter after each hit. */
export function highMsFor(ms, rams, first) {
    if (first) return ms.highFirst;
    if (rams <= 0) return ms.high;
    return ms.highAfterHit[Math.min(rams, ms.highAfterHit.length) - 1] ?? ms.high;
}

/** When, from the start of a low window, each slam's warning begins (at most perWindow, all inside the window). */
export function slamWarnTimes(ms, lowMs, perWindow) {
    const out = [];
    for (let t = ms.slamFirst; t < lowMs && out.length < perWindow; t += Math.max(1, ms.slamEvery)) out.push(t);
    return out;
}

/** Whether a point (the player's feet) is under a square shadow of side `size` centred on (x, y). */
export function underShadow(px, py, x, y, size) {
    const h = size / 2;
    return Math.abs(px - x) <= h && Math.abs(py - y) <= h;
}

/**
 * What a landed slam does: 'horn' (driven back), 'shove' (the free one), 'ko' (the koAfter-th) or 'hurt', with the
 * damage. landedBefore counts landed slams since the last knock-out (the horn's does not count).
 */
export function slamOutcome({ landedBefore, freeUsed, hornReady, story, hp, maxHP, slam }) {
    if (hornReady) return { kind: 'horn', damage: 0 };
    if (!freeUsed) return { kind: 'shove', damage: 0 };
    if (story) {   // never the last hit point
        return { kind: 'hurt', damage: Math.max(0, Math.min(Math.max(1, Math.round(maxHP * slam.damageFracStory)), Math.floor(hp - 1))) };
    }
    const koAfter = slam.koAfter;
    if (koAfter > 0 && landedBefore + 1 >= koAfter) return { kind: 'ko', damage: Math.max(1, hp) };
    return { kind: 'hurt', damage: Math.max(1, Math.round(maxHP * slam.damageFrac)) };
}

/** The recoil's extra look-up at t ms into a recoil of recoilMs: eased up, held, eased back before it ends. */
export function recoilLookUp(t, recoilMs, px, easeMs) {
    if (t <= 0 || t >= recoilMs) return 0;
    const e = Math.max(1, Math.min(easeMs, recoilMs / 2));
    if (t < e) return Math.round(px * ease(t / e));
    if (t > recoilMs - e) return Math.round(px * ease((recoilMs - t) / e));
    return px;
}

/** Which posts help: those whose lamp global is green. */
export function lampHelps(read, lamps, green) {
    const out = {};
    for (const p of POSTS) out[p] = read(lamps[p]) === green;
    return out;
}

/** The side of the ship (from the bow, facing forward) a room-local x is on. */
export function sideOf(localX, roomW) { return localX < roomW / 2 ? 'port' : 'starboard'; }

// ---- covers ------------------------------------------------------------------------------------------------------

/** maxStepMs: the most one frame advances the fight. A gap over gapMs (scene paused, tab hidden) counts as a cover. */
export const COVER = Object.freeze({ graceMs: 1000, maxStepMs: 250, gapMs: 500 });

const shownEl = (el) => {
    if (el.isConnected === false) return false;
    if (typeof el.checkVisibility === 'function') return el.checkVisibility({ checkVisibilityCSS: true });
    return typeof el.getClientRects === 'function' ? el.getClientRects().length > 0 : true;
};

/** What covers the game now (null: nothing). Every cover the fight waits for is listed here. */
export function isCovered(w = typeof window !== 'undefined' ? window : {}, doc = typeof document !== 'undefined' ? document : null, scene = null) {
    const m = w.MinigameFramework?.currentMinigame;
    if (m && !m._ending) return 'minigame';   // conversations, the phone, the "Start?" title screen, the Mission Brief
    if (w.missionBriefPending === true) return 'brief';
    if (w.breakEscapeSessionOverlayShowing) return 'session';   // "Resume session?"
    if (w.gameMenuOpen === true) return 'menu';
    if (w.isVmContextActive?.()) return 'vm';
    if ((w.openModalCount?.() || 0) > 0 || w.gameConfirmOpen?.()) return 'modal';
    if (scene?.scene?.isPaused?.()) return 'paused';
    if (!doc) return null;
    if (doc.hidden) return 'hidden';
    if (doc.querySelector?.('.game-menu-overlay.visible')) return 'menu';
    if (doc.querySelector?.('.game-confirm-overlay, .rite-overlay, .tutorial-prompt-overlay, .tutorial-overlay')) return 'dialog';
    if (doc.querySelector?.('.title-screen-container')) return 'title';
    for (const id of ['laptop-popup', 'lab-popup']) {
        const display = doc.getElementById?.(id)?.style?.display;
        if (display && display !== 'none') return 'popup';
    }
    for (const el of doc.querySelectorAll?.('[data-blocks-ring]') || []) {
        if (el.id !== 'cthulhu-rise-skip' && shownEl(el)) return 'screen';   // the rise's own tap layer is no cover
    }
    return null;
}

/**
 * The lost ram only: stands the held player with their y at (x, y), sprite and arcade body together, facing up at him,
 * unless their body there would overlap one of `solids` (the bodies the player collides with: props, people, walls).
 * Returns whether they moved. Whole pixels.
 */
export function placeHeldPlayer(p, x, y, solids = []) {
    if (!p || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    const tx = Math.round(x), ty = Math.round(y), b = p.body;
    if (b) {
        const l = b.x + tx - p.x, t = b.y + ty - p.y, r = l + b.width, bt = t + b.height;
        for (const o of solids) {
            if (!o || o === b || o.enable === false || o.checkCollision?.none === true) continue;
            if (o.x < r && o.x + o.width > l && o.y < bt && o.y + o.height > t) return false;
        }
    }
    if (typeof b?.reset === 'function') {
        b.reset(tx, ty);   // Phaser 3.60 leaves the body offset out until the next step: re-sync as seating.js does
        if (typeof b.updateFromGameObject === 'function') {
            b.updateFromGameObject(); b.prev?.copy?.(b.position); b.prevFrame?.copy?.(b.position); b.updateCenter?.();
        }
    } else if (typeof p.setPosition === 'function') p.setPosition(tx, ty);
    else { p.x = tx; p.y = ty; }
    p.direction = 'up'; p.lastDirection = 'up';
    try { if (p.scene?.anims?.exists?.('idle-up')) p.anims?.play?.('idle-up', true); } catch (e) { /* the facing only */ }
    return true;
}

/** The bodies the player collides with (not overlap-only): each collider's other side, a sprite, a group or a list. */
export function playerSolids(scene, player) {
    const out = [];
    const add = (o) => {
        if (!o || o === player) return;
        if (Array.isArray(o)) { o.forEach(add); return; }
        if (typeof o.getChildren === 'function') { o.getChildren().forEach(add); return; }
        if (o.body) out.push(o.body);
    };
    try {
        for (const c of scene?.physics?.world?.colliders?.getActive?.() || []) {
            if (c.overlapOnly) continue;
            if (c.object1 === player) add(c.object2); else if (c.object2 === player) add(c.object1);
        }
    } catch (e) { /* none */ }
    return out;
}

// ---- runtime -----------------------------------------------------------------------------------------------------

/** The live game's side of the fight (exported for tests). */
export function defaultEnv(scene) {
    const w = typeof window !== 'undefined' ? window : {};
    return {
        scene,
        now: () => scene?.time?.now ?? Date.now(),
        covered: () => isCovered(w, typeof document !== 'undefined' ? document : null, scene),
        byKey: () => false,
        room: () => w.currentPlayerRoom,
        roomInfo: (id) => { const r = w.rooms?.[id]; return r?.position ? { x: r.position.x, y: r.position.y, w: (r.map?.widthInPixels ?? (r.map?.width ?? 16) * 32) } : null; },
        player: () => w.player,
        readGlobal: (n) => w.gameState?.globalVariables?.[n],
        writeGlobal: () => {},
        on: (ev, cb) => w.eventDispatcher?.on?.(ev, cb),
        off: (ev, cb) => w.eventDispatcher?.off?.(ev, cb),
        emit: (ev, data) => w.eventDispatcher?.emit?.(ev, data),
        hp: () => w.playerHealth?.getHP?.() ?? 100,
        maxHP: () => w.playerHealth?.getMaxHP?.() ?? 100,
        isKO: () => w.playerHealth?.isKO?.() === true,
        damage: (amount, name) => w.playerHealth?.damage?.(amount, { name }),
        knockback: () => {},
        hold: (on) => {
            if (!w.player) return;
            w.player.disableMovement = !!on;
            if (on) { try { w.cancelClickToMove?.(); } catch (e) { /* none */ } }
        },
        // the difficulty the rest of combat uses (the Story toggle, else the scenario's)
        story: () => (w.npcHostileSystem?.fightDifficulty ? w.npcHostileSystem.fightDifficulty() === 'story' : w.beStoryMode === true),
        reducedMotion: () => { try { return w.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true; } catch (e) { return false; } },
        respawned: () => w.loadIsRespawn === true,   // this page load is a KO Respawn's
        playSound: (key) => { try { w.soundManager?.play?.(key); } catch (e) { /* no sound */ } },
        shake: () => {},
        // Drops a walk tapped while the player was held, and its use on arrival (the lost ram's release only).
        cancelWalk: () => { try { w.cancelClickToMove?.(); w.__clearPendingTapUse?.(); } catch (e) { /* none */ } },
        // The lost ram only, under the rise picture: the held player to the wheel's spot (false: the spot is taken, or
        // they are seated or knocked out, when a move would fight the seat or the KO pose).
        placeHeld: (x, y) => {
            const p = w.player;
            if (!p || p.isSeated === true || w.playerHealth?.isKO?.() === true) return false;
            if (!placeHeldPlayer(p, x, y, playerSolids(scene, p))) return false;
            try { w.updatePlayerDepth?.(p.x, p.y); } catch (e) { /* depth follows on the next walk */ }
            return true;
        },
        onScreen: () => true,
        ui: null,
        view: null
    };
}

/**
 * The fight for one scene. tick() runs it (the scene's update event); onWheel and onFullAhead come from the wheel
 * object's event and the button; onTap skips the rise. Never throws out of tick.
 */
export function createCthulhuFight(cfg, envOverrides = {}, scene = null) {
    const env = { ...defaultEnv(scene), ...envOverrides };
    const ui = env.ui || { showButton() {}, hideButton() {}, callout() {}, hideCombatButtons() {}, riseOverlay() {} };
    const L = cfg.lost || null;
    // With the lost ram on, a view call that throws is skipped, so the scene still ends on time and sends its event.
    let viewWarned = false;   // once per run: tells a tester the picture is broken without flooding the console
    const view = env.view && L ? new Proxy(env.view, { get: (o, k) => (typeof o[k] !== 'function' ? o[k]
        : (...a) => {
            try { return o[k](...a); } catch (e) {
                if (!viewWarned) { viewWarned = true; console.warn(`[cthulhu-fight] view.${String(k)} failed:`, e); }
                return undefined;
            }
        }) }) : env.view;

    let clock = 0;          // fight time: stands still while the screen is covered
    let lastRaw = null;     // now() at the last tick
    let graceUntil = 0;     // now() until which the fight still waits after a cover
    let frozen = false;
    const now = () => clock;

    let state = S.IDLE;
    let stateAt = 0;        // when the state began
    let stateMs = 0;        // how long it lasts (0: until told)
    let hFrom = 0;          // height at the state's start
    let height = 0;         // rows above water now
    let firstHigh = false;  // the next high is the long one (after a respawn or reload)
    let rams = 0;
    let helps = {};
    let atWheel = null;     // { x, y } where the wheel was taken
    let pendingWheel = null; // a wheel tap between the turn and the cycle's start, taken when it starts
    let runUp = null;       // { at, ms, startState }
    let comeAboutUntil = 0;
    let slams = [];         // { warnAt, x, y, side }
    let lowSlamsWarned = 0;
    let landed = 0;         // landed slams since the last knock-out
    let freeUsed = false;
    let hornUsed = false;
    let sonarCalled = false;
    let respawnSeen = false;  // the Respawn load's callout is said once
    let endEmitted = false;
    let beat = 0;
    let combatHidden = false;
    let shown = false;      // the view was told setVisible(true) and not since hidden
    const log = [];         // what happened, for tests and the test bridge
    const endingSaid = new Set();   // ending lines already said: a replayed ending stays quiet
    let mode = null;        // 'fight' or 'lost': the first to start wins
    let lostRise = false;   // the lost ram's rise is still to play (only when its start event came on this page)
    let lostIdx = 0;        // the lost ram's step (in lostSteps)
    let lostSteps = LOST_STEPS;   // LOST_STEPS_RISEN straight after the lost ram's own rise
    let lostEnded = false;
    let lostDoneAt = -1;    // when the lost ram ended on this page (the HUD hold, LOST_HUD_HOLD_MS)
    let lostPlaced = false; // the lost ram has started on this page, or the page was seen out of the room (a reload's first start in the room stands the player at the wheel)

    const say = (key, extra, from = cfg.callouts) => {
        const c = from[key];
        if (!c) return;
        const line = typeof c === 'string' ? { speaker: '', text: c } : { speaker: c.speaker || '', text: c.text || '' };
        if (!line.text) return;
        log.push({ t: now(), what: 'callout', key, ...extra });
        try { ui.callout(line); } catch (e) { /* words only */ }
    };
    const sayEnding = (key) => { if (!endingSaid.has(key)) { endingSaid.add(key); say(key); } };
    const sound = (key) => { const k = cfg.sounds[key]; if (k) env.playSound(k); };
    const story = () => env.story() === true;
    const reduced = () => env.reducedMotion() === true;
    const lowHeight = () => (rams >= 2 ? cfg.heights.lowAfterHit2 : cfg.heights.low);

    const setCombatHidden = (on) => { if (combatHidden !== on) { combatHidden = on; try { ui.hideCombatButtons(on); } catch (e) { /* none */ } } };

    const enter = (next, ms = 0) => {
        state = next;
        stateAt = now();
        stateMs = ms;
        hFrom = height;
        log.push({ t: stateAt, what: 'state', state: next });
        view?.setState?.(next);
        if (next === S.HIGH) sonarCalled = false;
        if (next === S.SINKING) sound('groan');
        if (next === S.LOW) lowSlamsWarned = 0;
        if (next === S.RECOIL) { slams = []; view?.recoil?.(); sound('shriek'); }
    };

    const lowMs = () => (story() ? cfg.ms.lowStory : cfg.ms.low);
    const runUpMs = () => (helps.engine ? cfg.ms.runUpEngine : cfg.ms.runUp);
    const comeAboutMs = () => (helps.wheel ? cfg.ms.comeAboutWheel : cfg.ms.comeAbout);

    const readRams = () => Math.max(0, Math.round(Number(env.readGlobal(cfg.globals.rams)) || 0));

    /** The cycle starts on the deck: flat water, he surfaces close and low, rises, and the long high follows. */
    const resume = () => {
        slams = [];
        runUp = null;
        comeAboutUntil = 0;
        atWheel = null;
        height = 0;
        firstHigh = true;
        helps = lampHelps(env.readGlobal, cfg.lamps, cfg.lampGreen);
        view?.damage?.(Math.min(2, rams));
        setCombatHidden(true);
        enter(S.FLAT, cfg.ms.flat);
    };

    const toEnding = () => {
        slams = [];
        runUp = null;
        atWheel = null;
        pendingWheel = null;
        env.hold(false);
        try { ui.hideButton(); } catch (e) { /* none */ }
        beat = 1;
        view?.beat?.(1);
        enter(S.ENDING, cfg.ms.beats[0] ?? 0);
    };

    const finish = () => {
        env.writeGlobal(cfg.globals.down, true);
        enter(S.DOWN, 0);
        view?.beat?.(3);
        setCombatHidden(false);
        env.hold(false);
        if (!endEmitted) { endEmitted = true; env.emit(cfg.endEvent, { rams }); log.push({ t: now(), what: 'end' }); }
    };

    const start = () => {
        mode = 'fight';
        rams = readRams();
        if (rams >= cfg.rams) {   // the third ram landed but the ending never finished: play it again from the start
            view?.damage?.(2);
            setCombatHidden(true);
            toEnding();
            return;
        }
        if (env.readGlobal(cfg.globals.riseSeen) !== true && rams === 0) {
            env.writeGlobal(cfg.globals.riseSeen, true);   // set when it starts: a reload or knock-out skips it
            helps = lampHelps(env.readGlobal, cfg.lamps, cfg.lampGreen);
            setCombatHidden(true);
            env.hold(true);
            try { ui.riseOverlay(true); } catch (e) { /* none */ }
            view?.rise?.(0);
            enter(S.RISE, cfg.ms.rise);
            return;
        }
        const back = !respawnSeen && env.respawned?.() === true;
        respawnSeen = true;
        resume();
        takePendingWheel();
        if (back) say('respawn');
    };

    /** A wheel tap made before the cycle started counts if the player is still there. */
    const takePendingWheel = () => {
        const tap = pendingWheel;
        pendingWheel = null;
        const p = env.player();
        if (!tap || !p || Math.hypot(p.x - tap.x, p.y - tap.y) > cfg.wheelLeavePx) return;
        atWheel = tap;
        log.push({ t: now(), what: 'wheel' });
    };

    const endRise = () => {
        try { ui.riseOverlay(false); } catch (e) { /* none */ }
        view?.rise?.(null);
        if (mode === 'lost') {   // the lost ram keeps the player held; one rise: he is already up when the deck shows
            height = cfg.heights.high; view?.setHeight?.(height);   // now, or the room draws no rows for a frame
            lostSteps = LOST_STEPS_RISEN; lostStep(0); return;
        }
        env.hold(false);
        height = 0;
        firstHigh = false;   // after the rise the normal high follows
        enter(S.FLAT, cfg.ms.flat);
        takePendingWheel();
    };

    // ---- the lost ram (cfg.lost) ----------------------------------------------------------------------------------

    /** The fight has begun, on this page or before a reload: the lost ram may not start. */
    const fightBegun = () => mode === 'fight' || env.readGlobal(cfg.globals.down) === true || readRams() > 0
        || env.readGlobal(cfg.globals.riseSeen) === true;

    /** The lost ram has this mission's ship (begun or done): there is no wheel to keep a tap for. */
    const lostHasShip = () => !!L && mode !== 'fight'
        && (mode === 'lost' || env.readGlobal(L.startedGlobal) === true || env.readGlobal(L.doneGlobal) === true);

    const onLostStart = () => {
        if (!L || mode === 'lost' || env.readGlobal(L.doneGlobal) === true) return false;   // a second start event does nothing
        if (fightBegun()) { log.push({ t: now(), what: 'lost_refused' }); return false; }
        mode = 'lost';
        if (env.readGlobal(L.startedGlobal) !== true) { lostRise = true; env.writeGlobal(L.startedGlobal, true); }
        log.push({ t: now(), what: 'lost_start' });
        return true;
    };

    const startLost = () => {
        mode = 'lost';
        shown = true;
        view?.setVisible?.(true);
        view?.wheelFraming?.(true);   // framed as at the wheel wherever the held player stands, so he is in view
        view?.damage?.(0);
        setCombatHidden(true);
        env.hold(true);
        height = 0;
        const first = !lostPlaced;
        lostPlaced = true;
        if (lostRise) {
            lostRise = false;   // seen once: back in the room or after a reload it starts on the deck
            try { ui.riseOverlay(true); } catch (e) { /* none */ }
            // The rise picture covers the whole view from this frame: the held player is stood at the wheel under it,
            // facing him, so the player and his eyes both fit (a tap or reduced motion changes nothing; a taken spot
            // leaves them where they are). No picture, no move.
            if (view?.rise?.(0, true) === true) placeAtWheel();
            enter(S.RISE, cfg.ms.rise);
            return;
        }
        // No rise on this page (a reload, back in the room): he is already up when the deck shows, as after the rise.
        height = cfg.heights.high; view?.setHeight?.(height);
        // A reload partway (the first start on this page): the held player is stood at the wheel as the deck first shows,
        // so his eyes and the whole player fit (held below it, a 360-row view keeps only their head and shoulders).
        // Back in the room on the same page they walked in, so they stay where they are.
        if (first) placeAtWheel();
        lostSteps = LOST_STEPS_RISEN;
        lostStep(0);
    };

    const placeAtWheel = () => {
        const r = env.roomInfo?.(cfg.room);
        if (!r) return;
        const moved = env.placeHeld?.(r.x + (cfg.pictureX ?? 256), r.y + SCENERY.framing.wheelPlayerY) === true;
        log.push({ t: now(), what: 'lost_place', moved });
    };

    const lostStep = (i) => {
        lostIdx = i;
        const k = lostSteps[i];
        const ms = { up: cfg.ms.rising, flat: cfg.ms.flat, surfacing: cfg.ms.surfacing, rising: cfg.ms.rising, runup: cfg.ms.runUp, recoil: cfg.ms.recoil, standing: L.ms.standing }[k];
        state = S.LOST; stateAt = now(); stateMs = ms; hFrom = height;
        log.push({ t: stateAt, what: 'lost', step: k });
        view?.setState?.(lostLook());
        if (k === 'runup') { sound('roar'); if (!reduced()) env.shake(2, ms); view?.runUp?.(true, { at: stateAt, ms }); say('run_up', undefined, L.callouts); }
        if (k === 'recoil') {
            view?.runUp?.(false); sound('hit'); view?.hit?.(1); view?.recoil?.();
            if (!reduced()) env.shake(3, 250, true);   // the jolt of the hit, over the end of the run-up's shake
            say('hit', undefined, L.callouts);
        }
        if (k === 'standing') { sound('groan'); say('standing', undefined, L.callouts); }
    };
    /** The state the view draws for the lost ram's step: he is high after his rise, in the run-up and once he stands. */
    const lostLook = () => { const k = lostSteps[lostIdx]; return k === 'up' || k === 'runup' || k === 'standing' ? S.HIGH : k; };

    const finishLost = () => {
        state = S.LOST_DONE;
        log.push({ t: now(), what: 'state', state: S.LOST_DONE });
        env.writeGlobal(L.doneGlobal, true);
        lostDoneAt = now();   // the combat buttons come back after LOST_HUD_HOLD_MS (syncUi), not under the ending's start
        view?.wheelFraming?.(false);   // eases back to the normal framing
        env.hold(false);
        env.cancelWalk();   // a tap made while held does not walk the player now
        if (!lostEnded) { lostEnded = true; env.emit(L.endEvent, {}); log.push({ t: now(), what: 'lost_end' }); }
    };

    const suspend = () => {
        if (state === S.RISE) { try { ui.riseOverlay(false); } catch (e) { /* none */ } view?.rise?.(null); }
        if (state === S.LOST) view?.runUp?.(false);
        if (runUp || state === S.RISE || state === S.RECOIL || state === S.LOST) env.hold(false);
        if (mode === 'lost' && (state === S.RISE || state === S.LOST)) env.cancelWalk();
        slams = [];
        runUp = null;
        atWheel = null;
        pendingWheel = null;
        if (state !== S.DOWN) state = S.IDLE;
        shown = false;
        view?.setVisible?.(false);
        try { ui.hideButton(); } catch (e) { /* none */ }
        setCombatHidden(false);
    };

    // ---- the ram --------------------------------------------------------------------------------------------------

    const onWheel = () => {
        if (env.room() !== cfg.room) return false;
        const p = env.player();
        if (!p) return false;
        // The turn is in but the fight has not started (the grace after the captain's chat): keep the tap.
        if (state === S.IDLE && env.readGlobal(cfg.globals.turned) === true && env.readGlobal(cfg.globals.down) !== true && !lostHasShip()) {
            pendingWheel = { x: p.x, y: p.y };
            return true;
        }
        if (!CYCLE.has(state)) return false;
        if (atWheel && env.byKey() === true) return onFullAhead();   // E again at the wheel: the keyboard's Full ahead
        atWheel = { x: p.x, y: p.y };
        log.push({ t: now(), what: 'wheel' });
        return true;
    };

    // Not while he rears or rises: that ram could only miss, and would hold the player under a slam already warned.
    const canRam = () => !frozen && !!atWheel && !runUp && CYCLE.has(state) && state !== S.RECOIL && state !== S.RISING && now() >= comeAboutUntil;

    /** The state a ram counts as begun in: a ram begun in the high after this cycle's sonar call counts as sinking. */
    const startOf = (r) => (r.startState === S.HIGH && r.cued ? S.SINKING : r.startState);

    const onFullAhead = () => {
        if (!canRam()) return false;
        const ms = runUpMs();
        runUp = { at: now(), ms, startState: state, cued: state === S.HIGH && sonarCalled };
        env.hold(true);
        // Committing once he began to sink (or on the sonar's call) throws off every slam already telegraphed.
        const from = startOf(runUp);
        if (from === S.SINKING || from === S.LOW) { for (const s of slams) view?.slamCancel?.(s); slams = []; }
        sound('roar');
        say('run_up');
        if (!reduced()) env.shake(2, ms);
        view?.runUp?.(true, { at: runUp.at, ms });   // the streaming sea follows the real run-up, on the fight clock
        log.push({ t: now(), what: 'runup', state, ms, cued: runUp.cued });
        return true;
    };

    const resolveRam = () => {
        const r = runUp;
        runUp = null;
        view?.runUp?.(false);
        if (ramHits(startOf(r), state)) {
            rams += 1;
            env.writeGlobal(cfg.globals.rams, rams);
            log.push({ t: now(), what: 'hit', rams });
            sound('hit');
            view?.hit?.(rams);
            view?.damage?.(Math.min(2, rams));
            say(`hit${rams}`);
            if (rams >= cfg.rams) { toEnding(); return; }
            enter(S.RECOIL, cfg.ms.recoil);   // the player stays held through it
            return;
        }
        env.hold(false);
        log.push({ t: now(), what: 'miss' });
        sound('splash');
        view?.miss?.();
        say('miss');
        comeAboutUntil = now() + comeAboutMs();
        // A miss draws him straight into a low window.
        if (state !== S.SINKING && state !== S.LOW) enter(S.SINKING, cfg.ms.sinking);
    };

    // ---- slams ----------------------------------------------------------------------------------------------------

    const warnSlam = () => {
        const p = env.player();
        if (!p) return;
        const info = env.roomInfo(cfg.room);
        const localX = info ? p.x - info.x : p.x;
        const side = sideOf(localX, info?.w ?? 512);
        const s = { warnAt: now(), x: Math.round(p.x), y: Math.round(p.y), side };
        slams.push(s);
        lowSlamsWarned += 1;
        sound('drip');
        view?.slamWarn?.(s);
        log.push({ t: s.warnAt, what: 'warn', x: s.x, y: s.y, side });
        const half = cfg.slam.size / 2;
        if (helps.lookout && !env.onScreen({ x0: s.x - half, y0: s.y - half, x1: s.x + half, y1: s.y + half })) say(`lookout_${side}`, { side });
    };

    const landSlam = (s) => {
        view?.slam?.(s);
        sound('slam');
        const p = env.player();
        if (!p || !underShadow(p.x, p.y, s.x, s.y, cfg.slam.size)) { log.push({ t: now(), what: 'dodged' }); return; }
        const out = slamOutcome({ landedBefore: landed, freeUsed, hornReady: helps.radio && !hornUsed, story: story(), hp: env.hp(), maxHP: env.maxHP(), slam: cfg.slam });
        log.push({ t: now(), what: 'slam', kind: out.kind, damage: out.damage });
        if (out.kind === 'horn') { hornUsed = true; sound('horn'); view?.horn?.(s); say('foghorn'); return; }
        landed += 1;
        if (out.kind === 'shove') freeUsed = true;
        if (out.damage > 0) env.damage(out.damage, 'tentacle');
        // A held player (the run-up) is not shoved off the wheel; the knock-out takes over anyway.
        if (!runUp) env.knockback(s.x, s.y - cfg.slam.size);
    };

    // ---- the frame ------------------------------------------------------------------------------------------------

    const heightNow = (t, look = state) => {
        const H = cfg.heights;
        const k = stateMs > 0 ? t / stateMs : 1;
        switch (look) {
            case S.FLAT: return 0;
            case S.SURFACING: return Math.round(hFrom + (lowHeight() - hFrom) * ease(k));
            case S.RISING: return Math.round(hFrom + (H.high - hFrom) * ease(k));
            case S.HIGH: return H.high;
            case S.SINKING: return Math.round(hFrom + (lowHeight() - hFrom) * ease(k));
            case S.LOW: return lowHeight();
            case S.RECOIL: {
                // A jerk up (a fifth of it), a hold, a drop to high in the last fifth.
                const up = Math.min(1, k * 5), down = Math.max(0, (k - 0.8) * 5);
                const h = hFrom + (H.recoil - hFrom) * ease(up);
                return Math.round(h + (H.high - H.recoil) * ease(down));
            }
            default: return height;
        }
    };

    const button = () => {
        if (!atWheel || !CYCLE.has(state)) { try { ui.hideButton(); } catch (e) { /* none */ } return; }
        const coming = now() < comeAboutUntil;
        const enabled = canRam();
        try { ui.showButton({ enabled, label: coming ? cfg.labels.comingAbout : cfg.labels.fullAhead }); } catch (e) { /* none */ }
    };

    const cancelSlams = () => { for (const s of slams) view?.slamCancel?.(s); slams = []; };

    /** Advances the fight clock; true while the fight must wait (covered, or the grace after). */
    const waiting = () => {
        const raw = env.now();
        const gap = lastRaw === null ? 0 : Math.max(0, raw - lastRaw);
        lastRaw = raw;
        const cover = env.covered();
        if (cover || gap > COVER.gapMs) {
            if (!frozen) log.push({ t: now(), what: 'freeze', cover: cover || 'gap' });
            cancelSlams();
            graceUntil = raw + COVER.graceMs;
        }
        frozen = raw < graceUntil;
        if (!frozen) clock += Math.min(gap, COVER.maxStepMs);
        return frozen;
    };

    const step = () => {
        const wait = waiting();
        ui?.tick?.();
        const t0 = now();
        const inRoom = env.room() === cfg.room;
        if (!inRoom) {
            // A page that starts in another room: whoever walks in later is never moved (only a page that starts in
            // the room, a reload there, stands the player at the wheel). No room name yet is a page still loading, not another room.
            if (env.room()) lostPlaced = true;
            pendingWheel = null;
            try { ui.hideCallout?.(); } catch (e) { /* none */ }   // no line lies over what opens next
            if (state !== S.IDLE && state !== S.DOWN) suspend();
            else if (state === S.DOWN && shown) { shown = false; view?.setVisible?.(false); }   // the view puts the camera back
            return;
        }
        if (state === S.IDLE && env.readGlobal(cfg.globals.down) === true) {
            // A load after he went down: the calm view at once, even behind a cover or in the grace after it (nothing
            // in it moves or lands), and no end event: it was sent when he went down.
            rams = Math.max(readRams(), cfg.rams);
            enter(S.DOWN, 0);
            shown = true;
            view?.setVisible?.(true);
            view?.beat?.(4);
            setCombatHidden(false);
            return;
        }
        if (state === S.IDLE && L && mode !== 'fight') {
            if (env.readGlobal(L.doneGlobal) === true) return;   // the lost ram played before: nothing, and no fight
            if (mode === 'lost' || env.readGlobal(L.startedGlobal) === true) { if (!wait) startLost(); return; }
        }
        if (state === S.IDLE) {
            // Nothing starts (no rise, no end event) behind the "Start?" screen or the brief.
            if (wait || env.readGlobal(cfg.globals.turned) !== true) return;
            shown = true;
            view?.setVisible?.(true);
            start();
            return;
        }
        if (state === S.DOWN) { if (!shown) { shown = true; view?.setVisible?.(true); } return; }
        if (state === S.LOST_DONE) return;   // he stands at full height until the player leaves the room
        if (state === S.LOST) {
            if (wait) return;
            if (t0 - stateAt >= stateMs) {
                height = heightNow(stateMs, lostLook());
                if (lostIdx + 1 >= lostSteps.length) { finishLost(); return; }
                lostStep(lostIdx + 1);
            }
            height = heightNow(now() - stateAt, lostLook());
            view?.setHeight?.(height);
            return;
        }
        if (env.isKO() && mode !== 'lost') {
            if (state !== S.KO) {
                if (runUp) { runUp = null; view?.runUp?.(false); }   // a run-up cut short counts no ram
                slams = [];
                atWheel = null;
                landed = 0;
                env.hold(false);
                try { ui.hideButton(); } catch (e) { /* none */ }
                height = 0;
                enter(S.KO, 0);
            }
            return;
        }
        if (wait) { try { ui.hideButton(); } catch (e) { /* none */ } return; }
        if (state === S.KO) {
            // All rams landed before the knock-out: play the ending, never a new cycle.
            if (rams >= cfg.rams) { view?.damage?.(2); setCombatHidden(true); toEnding(); return; }
            resume();
            say('respawn');
            return;
        }

        // Off the wheel once the player has walked away from it.
        const p = env.player();
        if (atWheel && !runUp && state !== S.RECOIL && p && Math.hypot(p.x - atWheel.x, p.y - atWheel.y) > cfg.wheelLeavePx) atWheel = null;

        const t = t0 - stateAt;
        if (state === S.RISE) {
            view?.rise?.(stateMs > 0 ? Math.min(1, t / stateMs) : 1, mode === 'lost');   // the lost ram's rise ends up
            if (t >= stateMs) endRise();
            return;
        }
        if (state === S.ENDING) {
            if (t >= stateMs) {
                beat += 1;
                if (beat > cfg.ms.beats.length) { finish(); return; }
                view?.beat?.(beat);
                sound(beat === 2 ? 'groan' : 'masonry');
                sayEnding(beat === 2 ? 'ending_mist' : 'ending_reform');
                state = S.ENDING; stateAt = t0; stateMs = cfg.ms.beats[beat - 1] ?? 0;
            } else if (beat === 3 && t >= stateMs * (BEAT3.shut / BEAT3.ms)) sayEnding('ending_shut');   // scaled as the view draws it
            return;
        }

        // The run-up's impact.
        // A ram begun as he sinks (or on the sonar's call, still high) counts only once he is low: the impact waits.
        const from = runUp ? startOf(runUp) : null;
        const holding = from === S.SINKING && (state === S.SINKING || state === S.HIGH);
        if (runUp && !holding && t0 - runUp.at >= runUp.ms) resolveRam();
        if (state === S.ENDING) return;

        // Slams: warnings in the low window, each landing slamWarn ms later (a telegraphed one still lands after it).
        const tNow = t0 - stateAt;
        const hitBound = runUp && (from === S.SINKING || from === S.LOW);
        if (state === S.LOW && !hitBound) {
            const times = slamWarnTimes(cfg.ms, stateMs, cfg.slam.perWindow);
            if (lowSlamsWarned < times.length && tNow >= times[lowSlamsWarned]) warnSlam();
        }
        if (slams.length) {
            const due = slams.filter((s) => t0 - s.warnAt >= cfg.ms.slamWarn);
            if (due.length) { slams = slams.filter((s) => !due.includes(s)); for (const s of due) landSlam(s); }
            if (env.isKO()) return;
        }

        // The cycle.
        const tt = t0 - stateAt;
        if (state === S.HIGH && helps.sonar && !sonarCalled && tt >= stateMs - cfg.ms.sonarEarly) { sonarCalled = true; say('sonar'); }
        if (stateMs > 0 && tt >= stateMs) {
            height = heightNow(stateMs);
            switch (state) {
                case S.FLAT: enter(S.SURFACING, cfg.ms.surfacing); break;
                case S.SURFACING: enter(S.RISING, cfg.ms.rising); break;
                case S.RISING: case S.RECOIL: {
                    const first = firstHigh; firstHigh = false;
                    if (state === S.RECOIL) env.hold(false);
                    enter(S.HIGH, highMsFor(cfg.ms, rams, first));
                    break;
                }
                case S.HIGH: enter(S.SINKING, cfg.ms.sinking); break;
                case S.SINKING: enter(S.LOW, lowMs()); break;
                case S.LOW: enter(S.RISING, cfg.ms.rising); break;
                default: break;
            }
        }
        height = heightNow(now() - stateAt);
        view?.setHeight?.(height);
        button();
    };

    /**
     * The page parts that follow the state: on short views the item tray moves aside while the fight or ending is on;
     * the bottom HUD fades out for the ending's beats and back in with the calm view (or on leaving the room); in the
     * lost ram the objectives bar fades with it (lost).
     */
    const syncUi = () => {
        const here = shown && env.room() === cfg.room;
        const hold = state === S.LOST_DONE && lostDoneAt >= 0 && now() - lostDoneAt < LOST_HUD_HOLD_MS;
        if (state === S.LOST_DONE && !hold) setCombatHidden(false);
        const fightOn = here && state !== S.IDLE && state !== S.DOWN && state !== S.KO && state !== S.LOST_DONE && !env.isKO();
        ui?.sync?.({ fight: fightOn, ending: here && (state === S.ENDING || state === S.LOST || hold), lost: here && (state === S.LOST || hold) });
    };

    const tick = () => {
        try { step(); } catch (e) { console.warn('[cthulhu-fight] tick failed:', e); }
        try { syncUi(); } catch (e) { /* the page parts only */ }
    };

    const onTap = () => {
        if (state !== S.RISE) return false;
        log.push({ t: now(), what: 'skip' });
        endRise();
        return true;
    };

    const wheelHandler = () => onWheel();
    env.on(cfg.wheelEvent, wheelHandler);
    const lostHandler = () => onLostStart();
    if (L) env.on(L.startEvent, lostHandler);

    const destroy = () => {
        env.off(cfg.wheelEvent, wheelHandler);
        if (L) env.off(L.startEvent, lostHandler);
        if (runUp || state === S.RISE || state === S.RECOIL || state === S.LOST) env.hold(false);   // never leave the player held
        if (mode === 'lost' && (state === S.RISE || state === S.LOST)) env.cancelWalk();
        setCombatHidden(false);
        try { ui.hideButton(); } catch (e) { /* none */ }
        try { ui.destroy?.(); } catch (e) { /* none */ }
        view?.destroy?.();
    };

    return {
        tick, onWheel, onFullAhead, onTap, onLostStart, destroy,
        now,
        /** Whether the E label for a world object should be hidden: all of them in the rise and the lost ram, the wheel's at the end. */
        hidesPrompt: (target) => {
            if (state === S.RISE || state === S.LOST) return true;
            const over = state === S.ENDING || state === S.DOWN || state === S.LOST_DONE || (!!L && env.readGlobal(L.doneGlobal) === true);
            if (!over) return false;
            return !!target?.scenarioData?.triggerOnInteract?.some?.((a) => a?.event_name === cfg.wheelEvent);
        },
        state: () => state,
        height: () => height,
        rams: () => rams,
        atWheel: () => !!atWheel,
        helps: () => ({ ...helps }),
        slams: () => slams.map((s) => ({ ...s })),
        log: () => log.slice(),
        config: () => cfg
    };
}

/** Wires the fight into a running scene. Called by core/game.js only when the scenario has a cthulhuFight block. */
export async function installCthulhuFight(scene) {
    const cfg = resolveFightConfig(window.gameScenario?.cthulhuFight);
    if (!cfg) { console.warn('[cthulhu-fight] cthulhuFight has no room; nothing loads'); return null; }
    let shutDown = false;
    let cleanup = null;
    scene.events.once('shutdown', () => { shutDown = true; cleanup?.(); });
    const wantLamps = Object.keys(cfg.postLamps).length > 0;
    // With the lost ram on, a view that fails to load leaves the controller running without it, so the mission can close.
    const viewMod = import('./cthulhu-view.js');
    const [viewLib, { createFightUi }, gw, kb, lampMod] = await Promise.all([
        cfg.lost ? viewMod.catch((e) => { console.warn('[cthulhu-fight] view failed to load:', e); return null; }) : viewMod,
        import('./cthulhu-fight-ui.js'), import('./global-writer.js'), import('../utils/knockback.js'),
        wantLamps ? import('./post-lamps.js') : null
    ]);
    if (shutDown) return null;   // the scene closed while the modules loaded
    let fight = null;
    let keyAt = -Infinity;   // the last fresh E press (a tap on the wheel must not count as one)
    const onKey = (e) => { if (e.key === 'e' || e.key === 'E') keyAt = e.repeat ? -Infinity : performance.now(); };
    const ui = createFightUi({ onFullAhead: () => fight?.onFullAhead(), onSkip: () => fight?.onTap(), now: () => fight?.now() ?? 0,
        scene, view: () => view });
    const makeView = () => viewLib.createCthulhuView(scene, cfg, { now: () => fight?.now() ?? 0, viewMetrics: () => ui.viewMetrics(scene), player: () => window.player });
    let view = null;
    if (!cfg.lost) view = makeView();
    else if (viewLib) { try { view = makeView(); } catch (e) { console.warn('[cthulhu-fight] view failed:', e); } }
    fight = createCthulhuFight(cfg, {
        writeGlobal: (n, v) => gw.writeGlobal(n, v),
        readGlobal: (n) => gw.readGlobal(n),
        knockback: (fx, fy) => { if (window.player) kb.applyKnockback(window.player, fx, fy); },
        shake: (strength, ms, force) => { try { scene.cameras.main.shake(ms, 0.002 * strength, force === true); } catch (e) { /* none */ } },
        onScreen: (rect) => ui.onScreen(scene, rect),
        byKey: () => performance.now() - keyAt < 100,
        ui,
        view
    }, scene);
    const lamps = lampMod ? lampMod.createPostLamps(scene, cfg, { readGlobal: (n) => gw.readGlobal(n) }) : null;
    // RY36: a short shake as the Door passes into a wider band while the player is on the Door Steps (createDoorFeel).
    // It plays through screen_shake, which waits for an open chat or panel, drops it if the player has left the room
    // by then or the page has only just loaded, and skips it under reduced motion.
    let shakeAction = null;
    import('./apply-actions.js').then((m) => { shakeAction = m.screenShakeAction; }).catch((e) => console.warn('[cthulhu-fight] door shake off:', e));
    const doorFeel = createDoorFeel({
        room: () => window.currentPlayerRoom,
        level: () => gw.readGlobal('doom_level'),
        reduced: () => { try { return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true; } catch (e) { return false; } },
        shake: (strength, durationMs) => shakeAction?.({ type: 'screen_shake', strength, durationMs, inRooms: [DOOR_FEEL.room] })
    });
    const onUpdate = () => { fight.tick(); try { lamps?.tick(); } catch (e) { /* the lamps only */ } try { doorFeel.tick(); } catch (e) { /* the shake only */ } };
    scene.events.on('update', onUpdate);
    document.addEventListener('keydown', onKey, true);
    const hides = (target) => fight.hidesPrompt(target);
    window.__worldPromptHidden = hides;
    window.cthulhuFight = fight;
    cleanup = () => {
        scene.events.off('update', onUpdate);
        document.removeEventListener('keydown', onKey, true);
        if (window.__worldPromptHidden === hides) delete window.__worldPromptHidden;
        if (window.cthulhuFight === fight) delete window.cthulhuFight;
        fight.destroy();
        lamps?.destroy();
    };
    return fight;
}
