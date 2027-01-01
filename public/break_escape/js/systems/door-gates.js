/**
 * GATE DOORS
 * ==========
 *
 * A gate door opens for listed NPCs as they near it, holds open for a while (the
 * tailgate window), then shuts and relocks. Opt-in per door in the scenario, on the
 * door entry that leads INTO the locked room (its connectedRoom is the secured room):
 *
 *   "doors": [{ "connectedRoom": "vault", "direction": "north",
 *               "gate": { "openFor": ["guard"], "openRadius": 56, "holdMs": 2500,
 *                         "playerMayPassIf": "disguised" } }]
 *
 * `noHold` (written by the server's loader from the guards' holdsDoors habit, slice 9.1
 * step 5; never with playerMayPassIf) lists the careful guards: a gate is careful while
 * every guard that counts is in it (those it opened for, lastGuards, while open; those
 * near, while shut). A careful gate bars the player as a false playerMayPassIf does.
 *
 * North/south and east/west doors. A side (east/west) doorway is two 1x1 sprites a tile
 * apart, one per room; both join one gate, grouped by the doorway's centre on the shared
 * wall boundary (g.cx, g.cy: east sprite x + 16, west sprite x - 16, same y). g.x and g.y
 * stay the registering sprite's own position. Every distance rule reads g.cx/g.cy. The
 * side body is the whole 32x32 tile of each sprite, the walk grid is carved with
 * markSideDoorCorridor, and the sprites animate with the side sheet.
 *
 * Live window (`activeIf`, either axis): an optional condition in the action-condition
 * grammar (utils/global-condition.js, read through window.parseActionCondition). Absent,
 * or a condition that does not parse, means always live. While it does not hold the gate
 * is INERT: the player is never barred and never keeps it shut, from either side, and his
 * click on the shut gate opens it for one hold window (the exitOpen path) with no credential and
 * no look at the room's lock; `openFor` NPCs still open it as they near; the events are
 * today's, with `inert: true` added to the payload. See isInert().
 *
 * - Opens when any `openFor` NPC's centre is within `openRadius` of the door centre.
 * - Stays open while one is, and for `holdMs` after the last one leaves.
 * - The body rule (blocksPlayer): a gate's door bodies block the player while it is
 *   shut, and while it is open but not open to him (openToPlayer) and he is outside the
 *   secured room. One writer, _applyBodies(), sets every body of the doorway; it never
 *   switches a body on under the player (the overlap exception): it waits until he has
 *   stepped off. So a guard holding the door does not hold it for a barred player: he
 *   is stopped at the strip, as at a shut door. The animation and the path grid follow
 *   `open` alone, so the guard sees and walks an open door.
 * - Never closes on a player crossing a doorway the gate lets him through
 *   (playerHoldsDoorway: he overlaps the door's body, +4px, and that body is off), nor
 *   while an `openFor` NPC stands in the doorway, nor (after holdMs) while an `openFor`
 *   NPC's remaining path still crosses the doorway. A barred player pressing on a solid
 *   body does not hold it open.
 * - When the gate opens, each `openFor` NPC is told (gateOpened), so one waiting on
 *   a path through it asks again at once. A routed guard who has been moved away
 *   from the door (pushed by the player, or ending a leg out of reach) walks back
 *   to it: npc-behavior.js asks approachPoint() when a route leg is unreachable.
 * - The barred rule (_playerBarred, computed once per gate per tick and read by both
 *   branches of update()): the room test comes first, so a player inside the secured
 *   room is never barred. Outside, `playerMayPassIf` names a global; while it is false,
 *   a player within `openRadius` keeps the shut gate shut, guard or no guard, and shuts
 *   the open gate as soon as nobody holds the doorway.
 * - A guard held at the shut gate (barred player or force-shut) for
 *   GUARD_TURN_BACK_MS while his route wants him across turns back: door-gates calls
 *   his behaviour's turnBackFromGate(), he resumes his route on his own side and
 *   tries again next cycle. A guard with a timed useObject (a PIN at a reader) just
 *   before the gate asks heldShutAgainst() there instead, waits up to
 *   USE_HELD_GRACE_MS (npc-behavior.js) and turns back without keying if it is still
 *   held. Both forms go through guardTurnedBack(), which emits
 *   door_gate_guard_turned_back { roomId, connectedRoom, direction, x, y, npcId,
 *   beforeUse } (beforeUse true for the reader form, false for the timer form).
 * - A guard who has just turned back does not open the gate as he walks away (code
 *   review R3, m1): until he leaves openRadius, wants to cross again, or keys at his
 *   reader (clearTurnedBack), his being near does not open it. He still counts as
 *   near for everything else (holding it open, the close timer, careful()).
 * - A bare player click never opens a gate from outside: doors.js handleDoorInteraction
 *   routes a gate click here and emits door_gate_denied. This holds regardless of the
 *   underlying room's server lock state (an NPC route may have server-unlocked the
 *   room only so its cross-room path could load; that must not grant the player
 *   passage): the gate is a client-side access control in its own right. Walking
 *   into an open gate that bars him is answered the same way (the bump, doors.js),
 *   at most once every BUMP_INTERVAL_MS.
 * - Leaving: a player inside the secured room is never blocked by an open gate and
 *   never keeps it shut. His click on a shut gate opens it for one player hold window
 *   (holdMs, at least PLAYER_OPEN_MIN_HOLD_MS)
 *   (exitOpen, door_gate_exit_opened); on an open gate it does nothing (he walks out).
 *   Neither asks for a credential, refuses, or emits the player-open event.
 * - Clone-as-entry: a player outside who presents a credential satisfying the locked
 *   room's `requires` (doors.js checks it, reusing the rfid clone path) calls
 *   playerOpen(), which opens the gate for one player hold window independent of
 *   `playerMayPassIf` and emits door_gate_player_opened. Each gate learns its
 *   `requires` from the door's doorProperties at register time (see register()).
 *
 * Open and close only toggle the door bodies and the pathfinding grid; they never go
 * through doors.js openDoor (which destroys the sprite) and never reload a room. Both
 * rooms create a sprite for one doorway, so sprites are grouped by position and
 * toggled together; the far room's sprite joins whichever loads first (pending).
 * Events: door_gate_opened / door_gate_closed / door_gate_denied, each with
 * { roomId, connectedRoom, direction }. door_gate_opened/closed carry `inert: true` when the
 * gate was outside its live window at the moment of that toggle (so the two can differ if the
 * window changes mid-hold). A gate also emits door_gate_closed once when it registers (each
 * load), with `initial: true` and no toggle behind it, so a global that mirrors the gate
 * resets to shut after a reload; a listener that means a real close tests `!data.initial`.
 * door_gate_guard_turned_back also carries x, y (the registering
 * sprite's position) and cx, cy (the doorway's centre, 16 px off for a side gate).
 *
 * NPCs and an inert gate: outside its window a gate stays openFor-only for NPC walkers (it
 * is an ordinary door for the player alone). A walker not on openFor is not routed through it.
 *
 * Sound: a gate whose door has an RFID lock plays the door release (`rfid_unlock`, the
 * same sound as any RFID lock) each time it opens, whoever it opens for, and when a
 * clone is presented at a gate that is already open. Heard only from the doorway's two
 * rooms, at gateSoundVolume of the player's distance. `"sound": "<key>"` in the gate
 * config plays another key; `"sound": false` silences it. Nothing sounds on close.
 *
 * A gate keeps a player out of a room; it does not keep a secret. The room's data is in
 * the browser once a guard's route has loaded it.
 */

import { isGone } from '../utils/phaser-alive.js';

export const DEFAULT_GATE_RADIUS = 56;
export const DEFAULT_GATE_HOLD_MS = 2500;
// A gate the PLAYER opened (playerOpen, exitOpen) stays open at least this long, since opening it
// no longer walks him through: time to tap it again. A gate's longer holdMs still applies; a
// gate an NPC opened keeps holdMs.
export const PLAYER_OPEN_MIN_HOLD_MS = 6000;
const playerHoldMs = (g) => Math.max(g.cfg.holdMs, PLAYER_OPEN_MIN_HOLD_MS);
// A gate opens for an openFor guard the moment he nears, UNLESS the player is
// barred there (undisguised) or it was just force-shut: the anti-tailgate rule,
// which has no guard override (staff don't badge through with a stranger at their
// shoulder). A routed guard who wants to cross but has been held at the shut gate
// this long turns back instead: his behaviour (NPCBehavior.turnBackFromGate)
// skips the leg and carries on with his route, so his patrol never stops and he
// tries the door again on his next cycle. See NPC_NEEDS_SYSTEM.md 12.3.
export const GUARD_TURN_BACK_MS = 5000;
// While a gate is held shut, a guard who wants to cross counts as waiting from this far beyond
// openRadius: the player's body can halt her short of the radius (live game 19884, 82 px out
// against a radius of 56), where the turn-back clock never ran. The gate still opens only within
// openRadius.
export const GUARD_REACH_EXTRA_PX = 48;
// _keepSides: how far outside the doorway rectangle a walker is put back, and how far beside it
// she may still be taken to be crossing it.
const SIDE_EDGE_PX = 3;
const SIDE_LATERAL_PX = 4;
// A put-back needs her last sample to be this recent (ms) and this near the doorway (px along
// the axis): a tile plus a long frame's step. Anything else is a placement, not a crossing.
const SIDE_MEMORY_MS = 500;
const SIDE_NEAR_PX = 64;
// One put-back log line per NPC per this many ms
const PUT_BACK_LOG_MS = 1000;
// Held-up cap: an undisguised player who keeps a gate shut against a guard (playerMayPassIf
// false, within openRadius) holds the guard up, and his turn-backs never end it while the
// player stays. After this long of continuous barring the gate opens for the guard anyway:
// the player is still barred (the bodies stay solid for him and the gate shuts again as soon
// as the guard has gone), so nobody tailgates. A careful gate (noHold) is a refusal by
// design and has no cap. Per gate: "heldUpCapMs" (a number of ms, or false for no cap).
export const HELD_UP_CAP_MS = 8000;
// A bar that lapses for less than this (a step across the radius edge) does not restart the clock
const HELD_UP_GAP_MS = 1500;
// The cap counts the time a guard spends waiting at the gate, added up over his laps (a held
// guard turns back and walks off, then returns a lap later). The count restarts once no guard
// has been near for this long: longer than a patrol lap, so a guard who has really gone does not
// leave a part-served hold behind for the next one.
const HELD_GUARD_ABSENT_MS = 25000;
// A tick gap longer than this (a hidden tab) adds nothing to the count
const HELD_TICK_MAX_MS = 500;
// The bump (doors.js): walking into an open gate that bars the player answers like a
// refused click, at most once this often per gate.
export const BUMP_INTERVAL_MS = 4000;
// How far from the door's centre a guard is sent to stand when he has to walk
// back to it (approachPoint): the tile in front of the doorway.
const APPROACH_PX = 48;
// How far inside the radius that spot is. A walker stops within 8 px of the end of
// his path (npc-behavior.js) and the spot is snapped to the centre of an 8 px grid
// cell (up to about 6 px off), so a spot only 8 px inside could leave him standing on
// the radius edge, just out of it, with nothing left to walk (seen at radius 56).
const APPROACH_MARGIN_PX = 16;
const TILE = 32;
// How far past the doorway's centre a click on an open gate walks the player
// (walkThroughTarget): clear of a north or south wall's depth, or of a side wall
const WALK_THROUGH_NS_PX = 2 * TILE;
// East and west: from the doorway's centre on the wall boundary, a tile and a half into the far
// room: the centre of the first floor tile past that room's wall column (one tile would stop on
// the door tile itself, inside the body footprint that holds a gate open)
const WALK_THROUGH_SIDE_PX = 1.5 * TILE;
const OPPOSITE = { north: 'south', south: 'north', east: 'west', west: 'east' };

function isSideProps(props) {
    return !!props && (props.isSideDoor === true || props.direction === 'east' || props.direction === 'west');
}

function W() { return typeof window !== 'undefined' ? window : {}; }

/** Normalised gate config, or null when the door is not a gate. */
export function normaliseGate(raw) {
    if (!raw || typeof raw !== 'object' || raw.enabled === false) return null;
    const r = Number(raw.openRadius);
    const h = Number(raw.holdMs);
    const openFor = Array.isArray(raw.openFor) ? raw.openFor.filter(s => typeof s === 'string')
        : (typeof raw.openFor === 'string' ? [raw.openFor] : []);
    return {
        openFor,
        openRadius: Number.isFinite(r) && r > 0 ? r : DEFAULT_GATE_RADIUS,
        holdMs: Number.isFinite(h) && h >= 0 ? h : DEFAULT_GATE_HOLD_MS,
        playerMayPassIf: typeof raw.playerMayPassIf === 'string' && raw.playerMayPassIf ? raw.playerMayPassIf : null,
        // The guards who do not hold the door for the player (holdsDoors false)
        noHold: Array.isArray(raw.noHold) ? raw.noHold.filter(s => typeof s === 'string') : [],
        // The held-up cap in ms; null for none (heldUpCapMs: false)
        heldUpCapMs: raw.heldUpCapMs === false ? null
            : raw.heldUpCapMs === true ? HELD_UP_CAP_MS
            : (Number.isFinite(Number(raw.heldUpCapMs)) && raw.heldUpCapMs !== null && raw.heldUpCapMs !== '' && Number(raw.heldUpCapMs) >= 0
                ? Number(raw.heldUpCapMs) : HELD_UP_CAP_MS),
        // The live window: a condition string, or null for a gate that is always live
        activeIf: typeof raw.activeIf === 'string' && raw.activeIf.trim() ? raw.activeIf : null,
        // The gate's own refusal sentence in place of the staff-only default (plain text, shown
        // by doors.js refuseAtGate through the toast's textContent path); null for the default
        deniedText: typeof raw.deniedText === 'string' && raw.deniedText.trim() ? raw.deniedText.trim() : null,
        // The open sound: undefined plays the door release when the door has an RFID lock,
        // a string plays that sound key, false silences the gate
        sound: raw.sound === false ? false : (typeof raw.sound === 'string' && raw.sound ? raw.sound : undefined),
        // An own room (a bedroom, a private office): the openFor people pass to use it, the
        // player never tailgates them; he earns it once by the room's own lock (key, pick,
        // password, PIN, card) and may then come and go. serves: the needs the room meets
        // for its guests (npc-own-rooms.js reads them), [] when none are named
        ownRoom: raw.ownRoom === true,
        serves: Array.isArray(raw.serves) ? raw.serves.filter(x => (typeof x === 'string' && x)
            || (x && typeof x === 'object' && !Array.isArray(x))) : [],
        // An own room's knock (BRIEF_CALLOUT): { event: true, label } adds a Knock to the shut
        // door's lock screen or refusal toast, calling the owner out (npc-own-rooms.js)
        knock: raw.ownRoom === true && raw.knock && typeof raw.knock === 'object' && raw.knock.event === true
            ? { label: typeof raw.knock.label === 'string' && raw.knock.label.trim() ? raw.knock.label.trim() : 'Knock' } : null
    };
}

/** Whether the scenario records the room as open to the player (unlocked by him, or never locked). */
function roomUnlockedInScenario(roomId) {
    const room = roomId && W().gameScenario?.rooms?.[roomId];
    return !!room && room.locked === false;
}

// The door release a gate plays when it opens (section 2 of
// PHYSICAL_PENTEST_FEEDBACK_PLAN_ENGINE.md): full volume near the door, falling linearly to
// silence, so Len's every-15-seconds door is the tailgate cue beside it and quiet across the room.
export const GATE_SOUND_NEAR_PX = 96;
export const GATE_SOUND_FAR_PX = 384;
export const GATE_SOUND_VOLUME = 0.9;

/** Pure: the volume of a gate's open sound for a listener `distancePx` from the door centre. */
export function gateSoundVolume(distancePx) {
    const d = Number(distancePx);
    if (!Number.isFinite(d)) return 0;
    if (d <= GATE_SOUND_NEAR_PX) return GATE_SOUND_VOLUME;
    if (d >= GATE_SOUND_FAR_PX) return 0;
    return GATE_SOUND_VOLUME * (GATE_SOUND_FAR_PX - d) / (GATE_SOUND_FAR_PX - GATE_SOUND_NEAR_PX);
}

/**
 * Pure: the sound key a gate plays on opening, or null. The gate's own `sound` wins (false is
 * silent); otherwise the door release, only for a door with an RFID lock.
 */
export function gateSoundKey(g) {
    const s = g?.cfg?.sound;
    if (s === false) return null;
    if (typeof s === 'string' && s) return s;
    return g?.lockType === 'rfid' ? 'rfid_unlock' : null;
}

/**
 * The door's collision body (doors.js): the 8px strip at the bottom of the N/S door's
 * 1x2-tile sprite (a side door's body is its whole tile, both tiles of the doorway).
 * Only this blocks the player, so only overlapping it means
 * "switching it on, or shutting now, would trap him".
 */
function doorBodyRect(g) {
    if (g.side) return doorRect(g);
    return { left: g.x - TILE / 2, right: g.x + TILE / 2, top: g.y + TILE - 8, bottom: g.y + TILE };
}

/** The doorway's footprint: the 1x2-tile N/S sprite, or the two side tiles. */
function doorRect(g) {
    // A side doorway: both 32x32 tiles, one per room, either side of the boundary
    if (g.side) return { left: g.cx - TILE, right: g.cx + TILE, top: g.cy - TILE / 2, bottom: g.cy + TILE / 2 };
    return { left: g.x - TILE / 2, right: g.x + TILE / 2, top: g.y - TILE, bottom: g.y + TILE };
}

// heldGateAhead: how far ahead of an NPC's feet a step is tested, and how far round the
// doorway rectangle she is stopped
const STEP_AHEAD_PX = 12;
const STEP_PAD_PX = 2;

function pointIn(p, r) {
    return p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
}

/** Does the segment a-b touch rectangle r (slab test)? */
function segmentHits(a, b, r) {
    let t0 = 0, t1 = 1;
    for (const [p, d, lo, hi] of [[a.x, b.x - a.x, r.left, r.right], [a.y, b.y - a.y, r.top, r.bottom]]) {
        if (d === 0) { if (p < lo || p > hi) return false; continue; }
        let u = (lo - p) / d, v = (hi - p) / d;
        if (u > v) [u, v] = [v, u];
        t0 = Math.max(t0, u); t1 = Math.min(t1, v);
        if (t0 > t1) return false;
    }
    return true;
}

function overlaps(a, b, pad = 0) {
    return a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
}

function npcSprite(npcId) {
    const w = W();
    const npc = w.npcManager?.npcs?.get?.(npcId) || w.npcManager?.getNPC?.(npcId);
    const s = npc?._sprite || npc?.sprite || w.npcBehaviorManager?.getBehavior?.(npcId)?.sprite;
    return s && !isGone(s) && s.active !== false ? s : null;
}

function centreOf(s) {
    const bc = s.body?.center;
    if (bc && Number.isFinite(bc.x) && Number.isFinite(bc.y)) return { x: bc.x, y: bc.y };
    if (typeof s.getCenter === 'function') { const c = s.getCenter(); return { x: c.x, y: c.y }; }
    return { x: s.x, y: s.y };
}

function playerRect() {
    const p = W().player;
    if (!p) return null;
    const b = p.body;
    if (b && Number.isFinite(b.left)) return { left: b.left, right: b.right, top: b.top, bottom: b.bottom };
    return { left: p.x - 9, right: p.x + 9, top: p.y - 5, bottom: p.y + 5 };
}

function currentPlayerRoom() {
    const w = W();
    return w.currentPlayerRoom || w.lastPlayerRoom || null;
}

export class DoorGates {
    constructor() {
        this.groups = new Map();   // key -> group
        // key -> Set of unconfigured N/S sprites whose doorway has no gate yet (the far
        // room's sprite, created before the configured one). They join when it registers.
        this.pending = new Map();
        this._conds = new Map();   // activeIf string -> parsed function, or null
    }

    reset() { this.groups.clear(); this.pending.clear(); }

    _key(x, y) { return `${Math.round(x / 8)},${Math.round(y / 8)}`; }

    /**
     * Where a door sprite's doorway is: its group key, whether it is a side doorway, and the
     * doorway's centre. A N/S doorway is at the sprite. A side doorway is on the wall
     * boundary between the two tiles (east sprite x + 16, west sprite x - 16, same y).
     */
    _doorway(props, sprite) {
        const x = props.worldX ?? sprite.x;
        const y = props.worldY ?? sprite.y;
        if (!isSideProps(props)) return { key: this._key(x, y), side: false, cx: x, cy: y };
        // A shared doorway (an 11/16/21 wide sheet's last column) has both rooms' sprites at one x:
        // the doorway centre is that x, so both sprites fall into one group (R4 plan, section 5.x)
        const cx = props.shared ? x : props.direction === 'west' ? x - TILE / 2 : x + TILE / 2;
        return { key: `s${this._key(cx, y)}`, side: true, cx, cy: y };
    }

    /**
     * Register a door sprite as a gate (doors.js, on creation). `rawGate` may be null
     * for the second room's sprite of a doorway; if the doorway has no gate yet, that
     * sprite waits in `pending` and joins when the configured sprite registers. A gate
     * on an east or west door groups both side sprites by the doorway's centre.
     * @returns {boolean} whether the sprite is a gate now
     */
    register(sprite, rawGate, now = Date.now()) {
        const props = sprite?.doorProperties;
        if (!props) return false;
        const cfg = normaliseGate(rawGate);
        const { key, side, cx, cy } = this._doorway(props, sprite);
        let g = this.groups.get(key);
        const isNew = !g && !!cfg;
        if (!g) {
            if (!cfg) {
                if (!this.pending.has(key)) this.pending.set(key, new Set());
                this.pending.get(key).add(sprite);
                return false;
            }
            g = {
                key, cfg, sprites: new Set(), open: false, lastNpcNear: -Infinity, forcedUntil: 0,
                guardBlockedSince: -1, guardWaitLastSeen: -Infinity, heldMs: 0, heldTickAt: -Infinity, guardLastNear: -Infinity, barredLastSeen: -Infinity, heldYield: false,
                playerHoldUntil: 0, exitHoldUntil: 0, lastBumpAt: -Infinity,
                // The guards this open period belongs to (noHold): set by open(), added to
                // each tick while open, cleared by close()
                lastGuards: new Set(),
                // A new gate is shut, so its bodies are on
                bodyOff: false,
                requires: props.requires ?? null,
                lockType: props.lockType ?? null,
                x: props.worldX ?? sprite.x, y: props.worldY ?? sprite.y,
                // The doorway's centre: every distance rule reads this (a side gate's
                // g.x/g.y are the registering sprite's own position)
                side, cx, cy,
                // an E/W door in a wall column two stacked rooms share: one doorway, centred on the column
                shared: !!props.shared,
                roomId: props.roomId, connectedRoom: props.connectedRoom, direction: props.direction,
                // The room the gate guards: the connectedRoom of the door entry carrying the
                // config (the validator puts it on the entry into the locked room). Fixed here
                // and never read from `locked`, so it means the same after a reload.
                securedRoom: props.connectedRoom,
                // An own room the player has opened by its lock (doors.js markEarned), or one the
                // scenario already records as unlocked (a reload after he earned it)
                playerEarned: false
            };
            this.groups.set(key, g);
        } else if (cfg && !g.cfg) {
            g.cfg = cfg;
        }
        const joining = [sprite];
        const waiting = this.pending.get(key);
        if (waiting) {
            this.pending.delete(key);
            for (const s of waiting) if (s !== sprite && !(s?.active === false || isGone(s))) joining.push(s);
        }
        for (const s of joining) this._join(g, s);
        // An adopted sprite registered as no gate, so doors.js marked the doorway walkable
        // for it; a shut gate unmarks it, as close() does
        if (joining.length > 1 && !g.open) {
            const pm = W().pathfindingManager;
            if (pm) {
                this._unmarkAll(pm, g);
                pm.rebuildWorldGrid?.();
            }
        }
        this._applyBodies(g, now);
        if (isNew) this._announceInitialState(g);
        return true;
    }

    /**
     * A new gate is built shut. Say so once, as door_gate_closed with `initial: true`, so a
     * scenario global that mirrors the gate (set on door_gate_opened, saved with the game)
     * is put back in step when the room loads, with no game_loaded line of its own. Only
     * the event is sent: nothing toggled, so no sight-occlusion refresh. A listener that
     * means "the door just shut" can skip it with `!data.initial`.
     */
    _announceInitialState(g) {
        const data = { roomId: g.roomId, connectedRoom: g.connectedRoom, direction: g.direction, initial: true };
        if (this.isInert(g)) data.inert = true;
        W().eventDispatcher?.emit?.('door_gate_closed', data);
    }

    /** One sprite joins its doorway's gate: the shared fields, the config and the animation. */
    _join(g, sprite) {
        const props = sprite.doorProperties;
        const key = g.key;
        // The locked room's credential (clone-as-entry). Any sprite of the doorway may
        // carry it (the far room's door derives `requires` from the connected room too).
        if (g.requires == null && props.requires != null) g.requires = props.requires;
        if (g.lockType == null && props.lockType != null) g.lockType = props.lockType;
        // Likewise the locked room's lockedHint: only the sprite on the approach side of the
        // locked room carries it, but a click may land on either sprite of the doorway.
        if (!g.lockedHint && typeof props.lockedHint === 'string' && props.lockedHint) g.lockedHint = props.lockedHint;
        // And the locked room's door sign (a sprite's door_sign is the room it leads into),
        // which titles the refusal toast: taken from the sprite that carries the lock
        if (!g.doorSign && props.requires != null && typeof props.door_sign === 'string' && props.door_sign) g.doorSign = props.door_sign;
        if (g.cfg?.ownRoom && !g.playerEarned && roomUnlockedInScenario(g.securedRoom)) g.playerEarned = true;
        g.sprites.add(sprite);
        props.gate = g.cfg;
        props.gateKey = key;
        // A sprite created while its doorway is open (the far room loaded mid-hold)
        if (g.open) this._applySprite(sprite, true);
    }

    _prunePending() {
        for (const [key, set] of this.pending) {
            for (const s of [...set]) if (s?.active === false || isGone(s)) set.delete(s);
            if (!set.size) this.pending.delete(key);
        }
    }

    /**
     * A sprite that doors.js had treated as an ordinary door (it was still pending when the
     * click or NPC began) joined a gate while its room was loading: put the gate's bodies and
     * path grid back as they were (doors.js openDoor, before it would have destroyed the sprite).
     */
    reassert(sprite, now = Date.now()) {
        const g = sprite?.doorProperties?.gateKey && this.groups.get(sprite.doorProperties.gateKey);
        if (!g) return false;
        this._applyBodies(g, now);
        if (!g.open) {
            const pm = W().pathfindingManager;
            if (pm) {
                this._unmarkAll(pm, g);
                pm.rebuildWorldGrid?.();
            }
        }
        return true;
    }

    /**
     * Drop the doorway from the path grid at the group's centre and at every sprite of it.
     * doors.js stores a side corridor at the clicked sprite's own position, which can sit a
     * tile from the registering sprite's (g.x/g.y); unmarking only g.x/g.y would leave it
     * carved through a shut gate (E1 R2 m1).
     */
    _unmarkAll(pm, g) {
        pm.unmarkDoor?.(g.x, g.y, g.direction);
        for (const s of g.sprites || []) {
            const p = s?.doorProperties;
            if (p && typeof p.worldX === 'number' && typeof p.worldY === 'number') {
                pm.unmarkDoor?.(p.worldX, p.worldY, p.direction || g.direction);
            }
        }
    }

    isGate(sprite) { return !!sprite?.doorProperties?.gateKey && this.groups.has(sprite.doorProperties.gateKey); }

    /**
     * The gate group whose doorway sits at (x, y), or null. Robust to a door sprite
     * that never registered as a gate (a room reload dropped the `gate` field, or the
     * far room's sprite is still pending): doors.js uses it
     * so a gate click is still caught and denied even when `doorProperties.gate` is
     * absent, keeping player access decoupled from the room's server lock state.
     */
    groupAtPosition(x, y, direction = null) {
        if (direction) {
            const side = direction === 'east' || direction === 'west';
            return this.groups.get(side ? this._doorway({ direction, isSideDoor: true }, { x, y }).key : this._key(x, y))
                // a shared doorway's gate is centred on the door itself, not on a side of it
                || (side ? this.groups.get(this._doorway({ direction, isSideDoor: true, shared: true }, { x, y }).key) : null) || null;
        }
        return this.groups.get(this._key(x, y))
            || this.groups.get(this._doorway({ direction: 'east' }, { x, y }).key)
            || this.groups.get(this._doorway({ direction: 'west' }, { x, y }).key)
            || this.groups.get(this._doorway({ direction: 'east', shared: true }, { x, y }).key) || null;
    }

    /**
     * Whether the gate's live window is shut (activeIf does not hold). Read fresh each call
     * (cheap: the parsed condition is cached), so a tick and a click see the same globals.
     * No activeIf, no parser loaded, or a condition that does not parse: live, never inert.
     */
    isInert(g) {
        const src = g?.cfg?.activeIf;
        if (!src) return false;
        let fn = this._conds.get(src);
        if (fn === undefined) {
            const parse = W().parseActionCondition;
            if (typeof parse !== 'function') return false;   // not loaded: not cached, live
            try { fn = parse(src) || null; } catch (e) { fn = null; }
            this._conds.set(src, fn);
        }
        if (!fn) return false;
        let holds = false;
        try { holds = fn(W().gameState?.globalVariables || {}) === true; } catch (e) { holds = true; }
        return !holds;
    }

    /** The gate groups for a door named by the room it leads to (or comes from). */
    groupsFor(roomId) {
        const all = [...this.groups.values()];
        const into = all.filter(g => g.connectedRoom === roomId || g.roomId === roomId);
        return into;
    }

    /** State of the gate(s) into `roomId`, for tests and playtests (window.doorGates.state). */
    state(roomId) {
        return this.groupsFor(roomId).map(g => ({
            key: g.key, open: g.open, x: g.x, y: g.y, cx: g.cx, cy: g.cy, side: !!g.side, inert: this.isInert(g), roomId: g.roomId, connectedRoom: g.connectedRoom,
            direction: g.direction, sprites: g.sprites.size, forcedUntil: g.forcedUntil,
            playerHoldUntil: g.playerHoldUntil || 0, requires: g.requires ?? null,
            securedRoom: g.securedRoom ?? null, exitHoldUntil: g.exitHoldUntil || 0, bodyOff: !!g.bodyOff,
            lastGuards: [...(g.lastGuards || [])], careful: this.careful(g),
            ownRoom: !!g.cfg?.ownRoom, playerEarned: !!g.playerEarned
        }));
    }

    /**
     * Whether `roomId` is the secured room of an own-room gate. Reads the registered gates,
     * then (the doorway not built yet: the room is not loaded) the scenario's door entries.
     */
    isOwnRoom(roomId) {
        if (!roomId) return false;
        for (const g of this.groups.values()) {
            if (g.securedRoom === roomId && g.cfg?.ownRoom) return true;
        }
        return this._scenarioOwnRooms().has(roomId);
    }

    /**
     * The own-room ids named by the scenario's door entries, read once per loaded scenario (the
     * needs world asks for every candidate object). A new `rooms` object starts a new set.
     */
    _scenarioOwnRooms() {
        const rooms = W().gameScenario?.rooms;
        if (this._ownRoomsFrom === rooms && this._ownRoomIds) return this._ownRoomIds;
        const ids = new Set();
        for (const room of rooms && typeof rooms === 'object' ? Object.values(rooms) : []) {
            for (const d of Array.isArray(room?.doors) ? room.doors : []) {
                if (d?.connectedRoom && d.gate && typeof d.gate === 'object'
                    && d.gate.enabled !== false && d.gate.ownRoom === true) ids.add(d.connectedRoom);
            }
        }
        this._ownRoomsFrom = rooms;
        this._ownRoomIds = ids;
        return ids;
    }

    /** Whether the player has earned the own room `roomId` (always true for a room that is not one). */
    isEarned(roomId) {
        if (!this.isOwnRoom(roomId)) return true;
        for (const g of this.groups.values()) {
            if (g.securedRoom === roomId && g.cfg?.ownRoom && g.playerEarned) return true;
        }
        return roomUnlockedInScenario(roomId);
    }

    /** The player opened the own room `roomId` by its lock: he may come and go from now on. */
    markEarned(roomId) {
        let any = false;
        // Recorded as a reload would record it, so every own gate of the room (built or not yet) sees it
        const recorded = W().gameScenario?.rooms?.[roomId];
        if (recorded && this.isOwnRoom(roomId)) recorded.locked = false;
        for (const g of this.groups.values()) {
            if (g.securedRoom === roomId && g.cfg?.ownRoom) { g.playerEarned = true; any = true; }
        }
        return any;
    }

    _prune(g) {
        for (const s of [...g.sprites]) {
            if (s?.active === false || isGone(s)) g.sprites.delete(s);
        }
    }

    /**
     * The body rule: whether the gate's door bodies should block the player. Shut, they
     * do; open, they do unless the gate is open to him (openToPlayer) or he is inside the
     * secured room. `playerRoom` defaults to the room the game has him in.
     */
    blocksPlayer(g, { playerRoom = currentPlayerRoom(), now = Date.now() } = {}) {
        if (!g.open) return true;
        return !this.openToPlayer(g, now) && playerRoom !== g.securedRoom;
    }

    /**
     * The one writer of a gate's door bodies. Follows blocksPlayer, except that it never
     * switches the bodies on under the player (the overlap exception): that would trap
     * him, or Phaser would push him out, maybe into the secured room. They switch on at
     * the first call after he has stepped off.
     */
    _applyBodies(g, now = Date.now()) {
        const want = this.blocksPlayer(g, { now });
        if (!(want && g.bodyOff && this.playerInDoorway(g))) g.bodyOff = !want;
        for (const s of g.sprites) {
            if (s.body) s.body.enable = !g.bodyOff;
        }
    }

    /** The animation and doorProperties.open; the body is _applyBodies's. */
    _applySprite(sprite, open) {
        const props = sprite.doorProperties;
        if (props) props.open = open;
        const side = isSideProps(props);
        // Keys, frames and animations come from the door's style (systems/door-styles.js, via
        // window); without it the default parts apply, which are the original hard-coded names.
        const ds = W().DoorStyles;
        const parts = ds ? ds.doorParts(props?.doorStyle, side ? 'side' : 'ns')
            : (side ? { closed: 'door_side_sheet_32', closedFrame: 0, openAnim: 'door_side_open' }
                : { closed: 'door_32', openAnim: 'door_open' });
        const sheet = parts.closed;
        const tint = parts.tint ? parseInt(parts.tint.slice(1), 16) : null;
        if (tint !== null) sprite._restTint = tint;   // the proximity highlight restores this (interactions.js)
        const wx = props?.worldX ?? sprite.x, wy = props?.worldY ?? sprite.y;
        // "through" (doors.js): the doorway's black stays behind the leaf while it swings
        const swinging = () => { if (props?.sloped) W().holdSlopedVoidBehindLeaf?.(wx, wy, sprite); };
        try {
            // A sloped doorway's square is the threshold while the gate is open, the shut square otherwise
            if (props?.sloped) {
                if (open) W().markSlopedDoorwayOpen?.(wx, wy);
                else W().markSlopedDoorwayClosed?.(wx, wy);
            }
            if (open) {
                // A gate's sprite stays in place and its open frames are partly transparent over the cut floor cell
                if (side && !sprite.doorProperties?.sloped) {
                    W().ensureSideDoorBacking?.(sprite, [props?.roomId, props?.connectedRoom].filter(Boolean));
                }
                if (!side) W().ensureNsDoorBacking?.(sprite, parts);
                sprite.sdBacking?.setVisible?.(sprite.visible !== false);
                const anim = parts.openAnim;
                if (sprite.scene?.anims?.exists?.(anim)) {
                    sprite.play(anim);
                    swinging();
                }
                if (tint !== null) sprite.setTint?.(tint);
            } else if (sprite.anims && typeof sprite.playReverse === 'function' && sprite.anims.currentAnim) {
                sprite.playReverse(sprite.anims.currentAnim.key);
                sprite.once?.('animationcomplete', () => {
                    if (!props?.open && sprite.scene) {
                        if (!side) sprite.sdBacking?.setVisible?.(false);
                        if (sprite.texture?.key !== sheet) {
                            sprite.setTexture?.(sheet, parts.closedFrame || 0);
                            // re-apply: the style's tint must survive the texture swap
                            if (tint !== null) sprite.setTint?.(tint);
                        }
                        // The side sheet stays loaded, and door_side_open runs frames 1-4, so the
                        // reverse ends on frame 1 (ajar). The closed frame is the shut door.
                        else if (side) sprite.setFrame?.(parts.closedFrame || 0);
                    }
                });
                swinging();
            } else {
                sprite.setFrame?.(parts.closedFrame || 0);
                if (!side) sprite.sdBacking?.setVisible?.(false);
            }
        } catch (e) {
            console.warn('door-gates: door animation failed', e);
        }
    }

    _afterToggle(g, eventName) {
        const w = W();
        w.npcSightOcclusion?.invalidate?.();
        const data = { roomId: g.roomId, connectedRoom: g.connectedRoom, direction: g.direction };
        if (this.isInert(g)) data.inert = true;
        w.eventDispatcher?.emit?.(eventName, data);
    }

    /**
     * Play the gate's open sound (gateSoundKey) for a player standing in one of the doorway's
     * two rooms, at gateSoundVolume of their distance from the door. Returns
     * `{ key, volume }` when something was played, else null.
     */
    playOpenSound(g) {
        const w = W();
        const key = gateSoundKey(g);
        if (!key) return null;
        const room = w.currentPlayerRoom || w.lastPlayerRoom;
        if (!room || (room !== g.roomId && room !== g.connectedRoom)) return null;
        const p = w.player;
        if (!p) return null;
        const c = centreOf(p);
        const volume = gateSoundVolume(Math.hypot(c.x - g.cx, c.y - g.cy));
        if (volume <= 0) return null;
        try {
            if (typeof w.playUISound === 'function') w.playUISound('door_release', { key, volume });
            else w.soundManager?.play?.(key, { volume });
        } catch (e) { /* a sound never breaks a door */ }
        g.lastSound = { key, volume, at: Date.now() };
        return { key, volume };
    }

    open(g, now = Date.now(), eventName = 'door_gate_opened') {
        if (g.open) return false;
        this._prune(g);
        g.open = true;
        g.openedAt = now;
        g.guardBlockedSince = -1;
        // Before the body rule below reads it: who this open period belongs to
        g.lastGuards = new Set(this.nearGuardIds(g));
        for (const s of g.sprites) this._applySprite(s, true);
        // When the leaf has finished swinging: the longest open animation among its sprites
        g.openSettledAt = now + this._openAnimMs(g);
        // The body rule before it returns: solid at once for a player it does not let through
        this._applyBodies(g, now);
        const pm = W().pathfindingManager;
        if (pm && g.side) {
            // One corridor through both tiles of the side doorway
            if (g.shared) pm.markSideDoorCorridor?.(g.x, g.y, g.direction, true);
            else pm.markSideDoorCorridor?.(g.x, g.y, g.direction);
            pm.rebuildWorldGrid?.();
        } else if (pm) {
            pm.markDoorWalkable?.(g.roomId, g.x, g.y, g.direction);
            pm.markDoorWalkable?.(g.connectedRoom, g.x, g.y, OPPOSITE[g.direction]);
            // Synchronously: the NPC's next path request must see the open doorway
            pm.rebuildWorldGrid?.();
        }
        console.log(`🚪 Gate opened: ${g.roomId} ↔ ${g.connectedRoom}`);
        this.playOpenSound(g);
        // A guard waiting on a path through this door asks again now, not at the end
        // of his retry back-off (by which time the gate may have shut again).
        const bm = W().npcBehaviorManager;
        for (const id of g.cfg?.openFor || []) bm?.getBehavior?.(id)?.gateOpened?.();
        this._afterToggle(g, eventName);
        return true;
    }

    /**
     * The shut gates that `npcId` is on the `openFor` of: the doorways that would open
     * for him on approach but are blocking the walk grid right now. npc-pathfinding.js
     * reads this so a needs NPC can PLAN a route through his own gate (the walk itself
     * still heads for the approachPoint and the gate opens for him there). Open gates are
     * already walkable (gateShowsOpen), so only shut ones are listed.
     * @param {string} npcId
     * @returns {{roomId:string,connectedRoom:string,direction:string,side:boolean,x:number,y:number}[]}
     */
    shutGatesFor(npcId) {
        const out = [];
        for (const g of this.groups.values()) {
            if (!g.cfg || g.open || !g.cfg.openFor.includes(npcId)) continue;
            out.push({
                roomId: g.roomId, connectedRoom: g.connectedRoom, direction: g.direction,
                side: !!g.side, x: g.x, y: g.y
            });
        }
        return out;
    }

    /**
     * Where an `openFor` NPC should walk to get his own shut gate to open: the spot
     * just in front of the doorway, on his side of it. npc-behavior.js asks when a
     * route leg is unreachable. Returns null when no shut gate of his joins one of
     * `roomIds` (when given), or when he is already inside the nearest one's radius
     * (it opens for him without his moving, or he turns back: update()).
     * @param {string} npcId
     * @param {{x:number,y:number}} from - the NPC's feet
     * @param {string[]} [roomIds] - only gates that join one of these rooms
     * @returns {{x:number,y:number,roomId:string,connectedRoom:string}|null}
     */
    approachPoint(npcId, from, roomIds = null) {
        if (!from || !Number.isFinite(from.x) || !Number.isFinite(from.y)) return null;
        let best = null;
        for (const g of this.groups.values()) {
            if (!g.cfg || g.open || !g.cfg.openFor.includes(npcId)) continue;
            if (Array.isArray(roomIds) && roomIds.length &&
                !roomIds.includes(g.roomId) && !roomIds.includes(g.connectedRoom)) continue;
            const d = Math.hypot(from.x - g.cx, from.y - g.cy);
            if (!best || d < best.d) best = { g, d };
        }
        if (!best) return null;
        const g = best.g;
        const reach = Math.min(APPROACH_PX, Math.max(g.cfg.openRadius - APPROACH_MARGIN_PX, TILE / 2));
        // Inside the radius the gate opens for him where he stands (update()), or he is
        // turned back after GUARD_TURN_BACK_MS: a guard held at his badge reader does not
        // walk up to the door.
        if (best.d <= g.cfg.openRadius) return null;
        // N/S: in front of the doorway along y. Side: along x, on the doorway's centre row
        const pt = g.side
            ? { x: g.cx + (from.x >= g.cx ? reach : -reach), y: g.cy }
            : { x: g.cx, y: g.cy + (from.y >= g.cy ? reach : -reach) };
        return { ...pt, roomId: g.roomId, connectedRoom: g.connectedRoom };
    }

    /**
     * Open the gate(s) leading to/from `roomId` for the PLAYER and hold them open for
     * holdMs (at least PLAYER_OPEN_MIN_HOLD_MS), independent of `playerMayPassIf`. doors.js calls this when the player
     * presents a credential that satisfies the gate's `requires` (clone-as-entry — the
     * alternative to tailgating). Reuses open()/holdMs/the grid rebuild. Emits
     * door_gate_player_opened (not door_gate_opened, so NPC-proximity mappings such as
     * len_at_door are not triggered by the player's own entry).
     * @returns {boolean} true when at least one gate was opened or held
     */
    playerOpen(roomId, { now = Date.now() } = {}) {
        const groups = this.groupsFor(roomId);
        if (!groups.length) {
            console.warn(`door-gates: playerOpen "${roomId}" is not a gate door`);
            return false;
        }
        let any = false;
        for (const g of groups) {
            this._prune(g);
            if (!g.cfg) continue;
            g.playerHoldUntil = now + playerHoldMs(g);
            if (g.open) {
                // Already open (an NPC is passing): the reader still releases for the clone,
                // and the body is off for him on the click, not a tick later
                this._applyBodies(g, now);
                this.playOpenSound(g);
                this._afterToggle(g, 'door_gate_player_opened');
            } else this.open(g, now, 'door_gate_player_opened');
            any = true;
        }
        return any;
    }

    /**
     * An open gate the player may walk through as things stand: the clone window is
     * running, or the gate has no playerMayPassIf, or that global is set. doors.js
     * asks before refusing a click, so a door that is letting the player in never
     * says "Access denied" (playtest E2). An undisguised player gets the refusal even
     * while the gate is open for a guard, and the door is solid for him (blocksPlayer).
     * exitHoldUntil is not read here: a player who steps out and turns round is outside.
     */
    openToPlayer(g, now = Date.now()) {
        if (!g?.open) return false;
        if (this.isInert(g)) return true;   // outside its live window a gate is an ordinary door
        if (now < (g.playerHoldUntil || 0)) return true;
        // An own room: a guest passing never lets the player in; once he has earned it, it is his too
        if (g.cfg?.ownRoom && !g.cfg.playerMayPassIf) return !!g.playerEarned;
        const name = g.cfg?.playerMayPassIf;
        if (name) return !!W().gameState?.globalVariables?.[name];
        // A careful guard's open period (noHold) is not open to the player
        return !this.careful(g);
    }

    /**
     * Open one gate for a player leaving the secured room, for one holdMs window (at least
     * PLAYER_OPEN_MIN_HOLD_MS)
     * (door_gate_exit_opened: not the clone's event, and not door_gate_opened, which
     * scenarios map to a guard at the door). Only the clicked gate, never every gate of
     * the room. update() holds it open until exitHoldUntil.
     */
    exitOpen(g, now = Date.now()) {
        if (!g?.cfg) return false;
        this._prune(g);
        g.exitHoldUntil = now + playerHoldMs(g);
        if (!g.open) this.open(g, now, 'door_gate_exit_opened');
        return true;
    }

    /**
     * What a player's click on a gate door comes to (doors.js handleDoorInteraction,
     * asked once, before the credential test):
     *   'exit'    - he is inside the secured room and the gate is shut: exitOpen() now
     *   'leave'   - he is inside and the gate is open: he walks out; nothing to do
     *   'granted' - he holds a credential the gate takes; it is opened for him now
     *   'pass'    - the gate is open and he may walk through; nothing to say
     *   'denied'  - refuse, with the door's hint
 *   'inert_enter' - outside its live window, the player clicks from outside: nothing is
 *               opened here. doors.js makes sure the secured room is loaded (an unlocked
 *               one goes through the ordinary 'unlocked' handshake), then exitOpen()s the gate
     * Inside answers first, so leaving never presents a credential or refuses. Outside,
     * the credential answers first, so a clone opens (and is credited) even while the
     * gate happens to be open for a guard.
     * @param {object|null} g - the gate group clicked, when known
     * @param {{holdsCredential?: boolean, connectedRoom?: string, playerRoom?: string, now?: number}} click
     */
    clickOutcome(g, { holdsCredential = false, connectedRoom = null, playerRoom = currentPlayerRoom(), now = Date.now() } = {}) {
        // Outside its live window the gate is an ordinary door, from either side. From inside
        // the secured room the click opens it as the leaving click does (below). From outside
        // nothing is opened here: the room behind it may never have loaded, and the server may
        // refuse it, so doors.js loads it first and calls exitOpen() once it exists
        if (g && g.cfg && this.isInert(g) && !(playerRoom && playerRoom === g.securedRoom)) return 'inert_enter';
        if (g && playerRoom && playerRoom === g.securedRoom) {
            if (g.open) return 'leave';
            this.exitOpen(g, now);
            return 'exit';
        }
        if (holdsCredential && this.playerOpen(connectedRoom, { now })) return 'granted';
        return g && this.openToPlayer(g, now) ? 'pass' : 'denied';
    }

    /**
     * Where a click on an open gate walks the player (game.js scene pointerdown): through
     * the doorway to the floor beyond it, as a click on an open ordinary door does (that
     * door's sprite is gone, so the click lands on the floor). Null when the click should
     * keep its present answer: no gate here, a shut gate, or an open gate that bars the
     * player (the refusal, doors.js). A player inside the secured room may always leave.
     * @param {object} doorSprite - the door sprite clicked (either room's)
     * @param {{x:number, y:number}} feet - the player's feet (interaction-walls.js playerFeet)
     */
    walkThroughTarget(doorSprite, feet, { playerRoom = currentPlayerRoom(), now = Date.now() } = {}) {
        const props = doorSprite?.doorProperties;
        if (!props || !feet || !Number.isFinite(feet.x) || !Number.isFinite(feet.y)) return null;
        const g = (props.gateKey && this.groups.get(props.gateKey))
            || this.groupAtPosition(props.worldX ?? doorSprite.x, props.worldY ?? doorSprite.y, props.direction);
        if (!g?.open) return null;
        const inside = !!playerRoom && playerRoom === g.securedRoom;
        if (!inside && !this.openToPlayer(g, now)) return null;
        const dir = g.direction || props.direction;
        // The far side is the other room: g.direction points from g.roomId into
        // g.connectedRoom. Only when the player's room is neither is it read from his feet
        // against the doorway's centre line, which walks a player standing in the doorway
        // past that line back the way he came (review R1 n4).
        const towards = playerRoom === g.roomId ? dir : (playerRoom === g.connectedRoom ? OPPOSITE[dir] : null);
        // East and west: from the doorway's centre on the wall boundary, one tile into the far
        // room, on the centre row of the carved corridor, whichever sprite was clicked
        if (g.side) {
            const east = towards ? towards === 'east' : feet.x < g.cx;
            return { x: east ? g.cx + WALK_THROUGH_SIDE_PX : g.cx - WALK_THROUGH_SIDE_PX, y: g.cy };
        }
        const south = towards ? towards === 'south' : feet.y < g.cy;
        return { x: g.cx, y: south ? g.cy + WALK_THROUGH_NS_PX : g.cy - WALK_THROUGH_NS_PX };
    }

    /**
     * The bump (doors.js): whether walking into this open, barring gate should be answered
     * now (the refusal toast and door_gate_denied), at most once every BUMP_INTERVAL_MS.
     */
    bumpDue(g, now = Date.now()) {
        if (!g) return false;
        if (now - (g.lastBumpAt ?? -Infinity) < BUMP_INTERVAL_MS) return false;
        g.lastBumpAt = now;
        return true;
    }

    /** How long the gate's open animation runs (ms): frames / frameRate, the longest sprite; 0 with none. */
    _openAnimMs(g) {
        let ms = 0;
        for (const s of g.sprites || []) {
            const a = s?.anims?.currentAnim;
            const n = a?.frames?.length, rate = a?.frameRate;
            if (n > 0 && rate > 0) ms = Math.max(ms, (n * 1000) / rate);
        }
        return ms;
    }

    /**
     * When the open leaf is fully swung (Date.now() clock). A shut gate, or one opened before this
     * was recorded, counts as settled at 0, so a caller never waits on it.
     */
    openSettledAt(g) {
        return g?.open ? (g.openSettledAt || 0) : 0;
    }

    /**
     * Shut the gate at once behind an own-room guest who has just stepped through (in or out),
     * instead of holding it holdMs. `npcId` is marked as turned back WITHOUT the event, so her
     * standing in the radius does not reopen it; _pruneTurnedBack frees her once she leaves the
     * radius (or wants to cross again). Never shuts on a player crossing or a guard in the doorway.
     * @returns {boolean} whether it shut
     */
    /**
     * Keep an open gate open until `until` (Date.now() clock) whoever is near: an own-room guest
     * stepping through from outside the radius (npc-own-rooms.js). shutBehind ends it.
     */
    holdOpenUntil(g, until) {
        if (!g || !Number.isFinite(until)) return;
        g.npcHoldUntil = Math.max(g.npcHoldUntil || 0, until);
    }

    shutBehind(g, npcId, now = Date.now()) {
        if (!g) return false;
        // Marked first: if it cannot shut now (someone in the doorway), her standing by must
        // not hold it open afterwards
        if (npcId) (g.turnedBack ||= new Set()).add(npcId);
        if (!g.open) return false;
        g.npcHoldUntil = 0;
        if (this.playerHoldsDoorway(g)) return false;
        if (now < (g.playerHoldUntil || 0) || now < (g.exitHoldUntil || 0)) return false;
        if (this.npcInDoorway(g)) return false;
        return this.close(g, now);
    }

    /** An urgent call_out: every own-room gate `npcId` opens is shut behind them, and stays shut. */
    shutOut(npcId, now = Date.now()) {
        for (const g of this.groups.values()) {
            if (g.cfg?.ownRoom && g.cfg.openFor.includes(npcId)) this.shutBehind(g, npcId, now);
        }
    }

    close(g, now = Date.now()) {
        if (!g.open) return false;
        this._prune(g);
        g.open = false;
        g.lastGuards = new Set();
        // A gate that opened for a guard past the held-up cap starts the next hold afresh
        if (g.heldYield) { g.heldYield = false; g.heldMs = 0; }
        for (const s of g.sprites) this._applySprite(s, false);
        this._applyBodies(g, now);
        const pm = W().pathfindingManager;
        if (pm) {
            this._unmarkAll(pm, g);
            pm.rebuildWorldGrid?.();
        }
        console.log(`🚪 Gate closed: ${g.roomId} ↔ ${g.connectedRoom}`);
        this._afterToggle(g, 'door_gate_closed');
        return true;
    }

    /** The player overlaps the door's body (+4px), solid or not. */
    playerInDoorway(g) {
        const pr = playerRect();
        return !!pr && overlaps(pr, doorBodyRect(g), 4);
    }

    /**
     * The player is crossing a doorway the gate lets him through: he overlaps the door's
     * body (+4px) and that body is off (he is permitted, inside, or held by the overlap
     * exception). Shutting now would trap him. A barred player pressed against a solid
     * body does not count.
     */
    playerHoldsDoorway(g) {
        return !!g.bodyOff && this.playerInDoorway(g);
    }

    /** Whether an openFor NPC's remaining path crosses the doorway. */
    npcCrossing(g) {
        const rect = doorRect(g);
        const bm = W().npcBehaviorManager;
        for (const id of g.cfg.openFor) {
            const b = bm?.getBehavior?.(id);
            const path = b?.currentPath;
            if (!Array.isArray(path) || !path.length) continue;
            const from = Math.max(0, (b.pathIndex || 0) - 1);
            for (let i = from; i < path.length; i++) {
                const p = path[i];
                if (p && p.x >= rect.left - 8 && p.x <= rect.right + 8 && p.y >= rect.top - 8 && p.y <= rect.bottom + 8) {
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * An openFor guard physically in the doorway (his centre inside the door's
     * footprint). Shutting now would wall him into the door, so neither the barred-
     * player close nor closeNow({force}) does it: he finishes the crossing first. A
     * path merely planned through the door does not count, or a barred player could
     * follow a guard who is still walking towards it.
     */
    npcInDoorway(g) {
        return !!this._doorwayNpc(g);
    }

    /** Who holds an open gate: the openFor NPC in the doorway, else one near enough to keep it open. */
    holderOf(g) {
        if (!g?.open || !g.cfg) return null;
        return this._doorwayNpc(g) || this._openers(g)[0] || null;
    }

    /** holderOf for a door sprite, on an own-room gate only. */
    ownRoomHolder(doorSprite) {
        const key = doorSprite?.doorProperties?.gateKey;
        const g = key ? this.groups.get(key) : null;
        return g?.cfg?.ownRoom ? this.holderOf(g) : null;
    }

    _doorwayNpc(g) {
        const rect = doorRect(g);
        for (const id of g.cfg.openFor) {
            const s = npcSprite(id);
            if (!s || s.visible === false) continue;
            const c = centreOf(s);
            if (c.x >= rect.left && c.x <= rect.right && c.y >= rect.top && c.y <= rect.bottom) return id;
        }
        return null;
    }

    _gateInfo(g) {
        return { roomId: g.roomId, connectedRoom: g.connectedRoom, direction: g.direction, x: g.x, y: g.y, cx: g.cx, cy: g.cy };
    }

    /** openFor guards near the shut gate whose route wants to take them across it. */
    _guardsWaiting(g, reach = g.cfg.openRadius) {
        const bm = W().npcBehaviorManager;
        const info = this._gateInfo(g);
        const ids = [];
        for (const id of g.cfg.openFor) {
            const s = npcSprite(id);
            if (!s || s.visible === false) continue;
            const c = centreOf(s);
            if (Math.hypot(c.x - g.cx, c.y - g.cy) > reach) continue;
            const b = bm?.getBehavior?.(id);
            if (b?.wantsToCrossGate?.(info)) ids.push(id);
        }
        return ids;
    }

    /**
     * The gate is shut against a guard who wants through (a barred player or a recent
     * force-shut). After GUARD_TURN_BACK_MS of that, each waiting guard turns back
     * (door_gate_guard_turned_back) and the timer restarts for his next attempt.
     */
    _holdGuards(g, now, held = now < g.forcedUntil || (this._playerBarred(g) && !this._heldUpCapped(g, now))) {
        // While the gate is held shut a guard just beyond the radius still counts (see
        // GUARD_REACH_EXTRA_PX); otherwise only one within it. update() passes the tick's one
        // barred value in `held`.
        const waiting = this._guardsWaiting(g, g.cfg.openRadius + (held ? GUARD_REACH_EXTRA_PX : 0));
        if (!waiting.length) { this._guardWaitGap(g, now); return; }
        g.guardWaitLastSeen = now;
        if (g.guardBlockedSince < 0) { g.guardBlockedSince = now; return; }
        if (now - g.guardBlockedSince < GUARD_TURN_BACK_MS) return;
        g.guardBlockedSince = -1;
        const bm = W().npcBehaviorManager;
        const info = this._gateInfo(g);
        for (const id of waiting) {
            if (!bm?.getBehavior?.(id)?.turnBackFromGate?.(info)) continue;
            console.log(`↩️ Gate ${g.roomId} ↔ ${g.connectedRoom} held shut: ${id} turns back`);
            this._turnedBack(g, id, false);
        }
    }

    /**
     * No guard is waiting this tick (she is lapping round the player's body, or out of
     * the radius). The turn-back clock survives a gap of up to HELD_UP_GAP_MS, the same
     * rule _trackHeldUp uses, so the two clocks agree and the turn-back wins over the cap;
     * a longer gap starts it over.
     */
    _guardWaitGap(g, now) {
        if (g.guardBlockedSince >= 0 && now - g.guardWaitLastSeen > HELD_UP_GAP_MS) g.guardBlockedSince = -1;
    }

    /**
     * A guard has turned back from this gate (either form): mark him so his walking away
     * does not open it, and emit door_gate_guard_turned_back with one set of fields.
     */
    _turnedBack(g, npcId, beforeUse) {
        (g.turnedBack ||= new Set()).add(npcId);
        W().eventDispatcher?.emit?.('door_gate_guard_turned_back', { ...this._gateInfo(g), npcId, beforeUse: !!beforeUse });
    }

    /**
     * NPCBehavior, after turning back at a timed useObject because heldShutAgainst()
     * returned `info`: the same marking and event as the timer form.
     * @returns {boolean} whether the gate was found
     */
    guardTurnedBack(npcId, info, { beforeUse = true } = {}) {
        for (const g of this.groups.values()) {
            if (g.roomId !== info?.roomId || g.connectedRoom !== info?.connectedRoom) continue;
            if (Number.isFinite(info.x) && (g.x !== info.x || g.y !== info.y)) continue;
            this._turnedBack(g, npcId, beforeUse);
            return true;
        }
        W().eventDispatcher?.emit?.('door_gate_guard_turned_back', { ...info, npcId, beforeUse: !!beforeUse });
        return false;
    }

    /** NPCBehavior, as the guard starts keying at his reader: his gates open for him again. */
    clearTurnedBack(npcId) {
        for (const g of this.groups.values()) g.turnedBack?.delete(npcId);
    }

    /**
     * Each tick: a guard who turned back from this gate is unmarked once he has left its
     * radius or wants to cross it again.
     */
    _pruneTurnedBack(g) {
        const tb = g.turnedBack;
        if (!tb?.size) return;
        const near = this.nearGuardIds(g);
        const bm = W().npcBehaviorManager;
        const info = this._gateInfo(g);
        for (const id of [...tb]) {
            if (!near.includes(id) || bm?.getBehavior?.(id)?.wantsToCrossGate?.(info)) tb.delete(id);
        }
    }

    /** The near guards that may open this shut gate: not one who has just turned back. */
    _openers(g) {
        const near = this.nearGuardIds(g);
        return g.turnedBack?.size ? near.filter(id => !g.turnedBack.has(id)) : near;
    }

    /**
     * Is a shut gate between roomA and roomB held against this openFor guard now: he is
     * within its openRadius and a barred player or a recent force-shut keeps it shut? The
     * same rule as the turn-back timer. NPCBehavior asks it at a timed useObject (a PIN at
     * the reader) just before a leg across the gate, so a held guard turns back there
     * instead of keying with the door shut (code review R2, m4).
     * @returns {object|null} the gate info, or null
     */
    heldShutAgainst(npcId, roomA, roomB, now = Date.now()) {
        for (const g of this.groups.values()) {
            if (!g.cfg || g.open || !g.sprites.size || !g.cfg.openFor.includes(npcId)) continue;
            const rooms = [g.roomId, g.connectedRoom];
            if (!rooms.includes(roomA) || !rooms.includes(roomB)) continue;
            const s = npcSprite(npcId);
            if (!s || s.visible === false) continue;
            const c = centreOf(s);
            if (Math.hypot(c.x - g.cx, c.y - g.cy) > g.cfg.openRadius) continue;
            if (now < g.forcedUntil || (this._playerBarred(g) && !this._heldUpCapped(g, now))) return this._gateInfo(g);
        }
        return null;
    }

    /**
     * Does this step take an openFor NPC onto the doorway of a gate that is shut and held
     * against her (the heldShutAgainst rule)? NPCBehavior asks before each step along a
     * path. A needs walker plans straight through the carved doorway (npc-pathfinding
     * passGatesFor) and nothing else stops her: no collider joins an NPC to a door, and the
     * guard clocks only count her waiting. So she halts at the doorway's edge here, where
     * those clocks can run out and turn her back, and walks on once the gate is no longer
     * held (or opens). Only the step ahead (at most STEP_AHEAD_PX) is tested, and not from
     * inside the doorway or its pad only until she is past the centre line, so one half way
     * through it is never trapped.
     * @param {string} npcId
     * @param {{x:number,y:number}} from - the NPC's feet
     * @param {{x:number,y:number}} to - the waypoint she is walking to
     * @returns {object|null} the gate info, or null
     */
    heldGateAhead(npcId, from, to, now = Date.now()) {
        if (!from || !to) return null;
        const dx = to.x - from.x, dy = to.y - from.y;
        const dist = Math.hypot(dx, dy);
        if (!(dist > 0)) return null;
        const k = Math.min(dist, STEP_AHEAD_PX) / dist;
        const end = { x: from.x + dx * k, y: from.y + dy * k };
        for (const g of this.groups.values()) {
            if (!g.cfg || g.open || !g.sprites.size || !g.cfg.openFor.includes(npcId)) continue;
            if (Math.hypot(from.x - g.cx, from.y - g.cy) > g.cfg.openRadius) continue;
            if (!(now < g.forcedUntil || (this._playerBarred(g) && !this._heldUpCapped(g, now)))) continue;
            const r = doorRect(g);
            const pad = { left: r.left - STEP_PAD_PX, right: r.right + STEP_PAD_PX, top: r.top - STEP_PAD_PX, bottom: r.bottom + STEP_PAD_PX };
            if (!pointIn(from, pad) && !segmentHits(from, end, pad)) continue;
            // Halt until she is more than half way through: a walker who creeps onto the pad or
            // into the doorway (a one-frame step, a bump) is still held, and only one already
            // past the doorway's centre line, or heading away from it, walks on and is never
            // trapped in it. (Live game 19857: a creep into the 2 px pad lost the old
            // "never from inside the pad" exemption and she crossed a shut gate.)
            const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
            if ((cx - from.x) * dx + (cy - from.y) * dy <= 0) continue;
            return this._gateInfo(g);
        }
        return null;
    }

    /**
     * Is a shut gate held against this openFor NPC within reach of `at` (openRadius plus
     * GUARD_REACH_EXTRA_PX, the reach the guard clocks use)? NPCBehavior asks when it has no
     * path to follow, to stand rather than glide on its last velocity.
     * @returns {boolean}
     */
    heldGateNear(npcId, at, now = Date.now()) {
        if (!at) return false;
        for (const g of this.groups.values()) {
            if (!g.cfg || g.open || !g.sprites.size || !g.cfg.openFor.includes(npcId)) continue;
            if (Math.hypot(at.x - g.cx, at.y - g.cy) > g.cfg.openRadius + GUARD_REACH_EXTRA_PX) continue;
            if (now < g.forcedUntil || (this._playerBarred(g) && !this._heldUpCapped(g, now))) return true;
        }
        return false;
    }

    /**
     * Held-up clock, once per tick: how long the undisguised player has kept this gate barred
     * (playerMayPassIf false, not a careful guard's refusal) with a guard waiting. A bar that lapses for more than
     * HELD_UP_GAP_MS starts over.
     */
    _trackHeldUp(g, barred, now, guardNear = true) {
        const name = g.cfg?.playerMayPassIf;
        const byDisguise = barred && !!name && !W().gameState?.globalVariables?.[name];
        const dt = Number.isFinite(g.heldTickAt) ? Math.min(Math.max(now - g.heldTickAt, 0), HELD_TICK_MAX_MS) : 0;
        g.heldTickAt = now;
        if (!byDisguise) {
            if (g.heldMs > 0 && now - g.barredLastSeen > HELD_UP_GAP_MS) g.heldMs = 0;
            return;
        }
        g.barredLastSeen = now;
        // The clock times a guard being held, not the player loitering: it only runs while an
        // openFor guard is within the radius
        if (guardNear) {
            g.heldMs += dt;
            g.guardLastNear = now;
        } else if (now - g.guardLastNear > HELD_GUARD_ABSENT_MS) {
            g.heldMs = 0;
        }
    }

    /** Has the player held a guard up at this gate for the cap (see HELD_UP_CAP_MS)? */
    _heldUpCapped(g, now = Date.now()) {
        const cap = g?.cfg?.heldUpCapMs;
        if (cap === null || cap === undefined || !(g.heldMs > 0)) return false;
        const name = g.cfg.playerMayPassIf;
        if (!name || W().gameState?.globalVariables?.[name]) return false;
        return g.heldMs >= cap;
    }

    /** Whether any openFor NPC is within openRadius (one distance rule: nearGuardIds). */
    _npcNear(g) {
        return this.nearGuardIds(g).length > 0;
    }

    /** The ids of the openFor NPCs within openRadius. */
    nearGuardIds(g) {
        const ids = [];
        for (const id of g.cfg?.openFor || []) {
            const s = npcSprite(id);
            if (!s || s.visible === false) continue;
            const c = centreOf(s);
            if (Math.hypot(c.x - g.cx, c.y - g.cy) <= g.cfg.openRadius) ids.push(id);
        }
        return ids;
    }

    /**
     * A careful gate (noHold, slice 9.1 step 5): no playerMayPassIf, a non-empty noHold,
     * and every guard that counts is in it: lastGuards while open, the guards near while
     * shut. One guard who holds doors among them is enough for not careful, and with
     * nobody counting (an exit opening, a clone with no guard near) it is not careful.
     */
    careful(g) {
        const cfg = g?.cfg;
        if (!cfg || cfg.playerMayPassIf || !cfg.noHold?.length) return false;
        if (this.isInert(g)) return false;
        const guards = g.open ? [...(g.lastGuards || [])] : this.nearGuardIds(g);
        return guards.length > 0 && guards.every(id => cfg.noHold.includes(id));
    }

    /**
     * Whether the player's presence keeps this gate shut, turns its guard back, and shuts
     * it at once while open. update() asks once per gate per tick and both branches read
     * the answer. The room test is first: a player inside the secured room is never
     * barred. Then only a player within openRadius. Each later clause is one reason the
     * gate does not let him through; add any new reason below the last of them.
     */
    _playerBarred(g) {
        if (currentPlayerRoom() === g.securedRoom) return false;
        // Outside its live window the gate bars nobody (an ordinary door)
        if (this.isInert(g)) return false;
        const p = W().player;
        if (!p) return false;
        const c = centreOf(p);
        if (Math.hypot(c.x - g.cx, c.y - g.cy) > g.cfg.openRadius) return false;
        // Undisguised: the gate's playerMayPassIf global is false
        const name = g.cfg.playerMayPassIf;
        if (name && !W().gameState?.globalVariables?.[name]) return true;
        // A careful guard (noHold): she will not open with him at her shoulder
        if (this.careful(g)) return true;
        return false;
    }

    /**
     * Shut the gate(s) into `roomId` now. `force` skips the "an NPC is still crossing"
     * hold, never the doorway hold (playerHoldsDoorway). Keeps it shut for at least
     * holdMs (an NPC standing by would reopen it on the next tick otherwise).
     * @returns {boolean} true when at least one gate is shut afterwards; false if none
     *   is a gate or the player is crossing the doorway
     */
    closeNow(roomId, { force = false, now = Date.now() } = {}) {
        const groups = this.groupsFor(roomId);
        if (!groups.length) {
            console.warn(`door-gates: closeDoor "${roomId}" is not a gate door`);
            return false;
        }
        let any = false;
        for (const g of groups) {
            if (g.open) {
                this._applyBodies(g, now);
                if (this.playerHoldsDoorway(g)) continue;
                if (this.npcInDoorway(g)) continue;   // even forced: never wall the guard in
                if (!force && this.npcCrossing(g)) continue;
                this.close(g, now);
            }
            g.forcedUntil = now + Math.max(g.cfg.holdMs, 3000);
            any = true;
        }
        return any;
    }

    /**
     * Side check, once per tick after physics: nothing collides an NPC with a door, so any
     * mover (a glide on a stale velocity, a squeeze, a shove, a back-away, one long frame) can
     * put an openFor walker into or across the doorway of a gate that is shut and held. Each
     * tick remembers { side, a, at } while she is clear of the doorway (and, inside it, the
     * side of the centre line she is on, the rule heldGateAhead uses). While the gate is held,
     * one who is in the doorway goes back to the edge on her side of the centre line, and one
     * who has jumped to its other side goes back to her remembered side, but only when that
     * memory is recent and was taken near the doorway and she is now within openRadius +
     * GUARD_REACH_EXTRA_PX of the gate: a teleport from elsewhere (a placement in the room)
     * is only recorded. Scripted walkers (npc-walk) are not kept back. A walker seen for the
     * first time inside the doorway is only recorded.
     * @param {object} g - the gate group
     * @param {boolean} held - the gate is shut and held now (barred player or a recent force-shut)
     * @param {number} now - clock, ms
     */
    _keepSides(g, held, now = Date.now()) {
        const rect = doorRect(g);
        const alongY = rect.bottom - rect.top > rect.right - rect.left;   // crossed north-south
        const lo = alongY ? rect.top : rect.left, hi = alongY ? rect.bottom : rect.right;
        const mid = (lo + hi) / 2;
        const llo = (alongY ? rect.left : rect.top) - SIDE_LATERAL_PX, lhi = (alongY ? rect.right : rect.bottom) + SIDE_LATERAL_PX;
        const sides = (g.walkerSide ||= new Map());
        const bm = W().npcBehaviorManager;
        for (const id of g.cfg.openFor) {
            const s = npcSprite(id);
            if (!s || s.visible === false || bm?.getBehavior?.(id)?._walk) { sides.delete(id); continue; }
            const c = centreOf(s);
            const a = alongY ? c.y : c.x, lat = alongY ? c.x : c.y;
            const inLine = lat >= llo && lat <= lhi;
            const remembered = sides.get(id);
            const edgeFor = (side) => (side < 0 ? lo - SIDE_EDGE_PX : hi + SIDE_EDGE_PX);
            if (a < lo || a > hi) {
                const side = a < lo ? -1 : 1;
                // A held gate is not crossed: a jump to the far side along the doorway's line goes
                // back, if she was just seen beside the doorway and is still close to the gate
                const wasNear = remembered && now - remembered.at <= SIDE_MEMORY_MS
                    && Math.abs(remembered.a - (remembered.side < 0 ? lo : hi)) <= SIDE_NEAR_PX;
                const closeNow = Math.hypot(c.x - g.cx, c.y - g.cy) <= g.cfg.openRadius + GUARD_REACH_EXTRA_PX;
                if (held && remembered && remembered.side !== side && inLine && wasNear && closeNow) {
                    this._putBack(g, s, c, alongY, edgeFor(remembered.side), now);
                    sides.set(id, { side: remembered.side, a: edgeFor(remembered.side), at: now });
                } else sides.set(id, { side, a, at: now });
                continue;
            }
            const side = a < mid ? -1 : 1;
            // No memory (first sight, or a scripted walk just ended here): record only; if the
            // gate is held she is put out on her centre-line side from the next tick
            if (!remembered) { sides.set(id, { side, a, at: now }); continue; }
            if (held && inLine) {
                this._putBack(g, s, c, alongY, edgeFor(side), now);
                sides.set(id, { side, a: edgeFor(side), at: now });
            } else sides.set(id, { side, a, at: now });   // not held: follow the centre line (m1)
        }
    }

    /** Move a walker's body centre to `a` along the crossing axis (the sprite follows), and stop her. */
    _putBack(g, s, c, alongY, a, now = Date.now()) {
        const dx = alongY ? 0 : a - c.x, dy = alongY ? a - c.y : 0;
        const body = s.body;
        s.x += dx; s.y += dy;
        if (body && typeof body.reset === 'function') {
            // Phaser 3.60 body.reset puts the body at the sprite's top-left, ignoring the offset,
            // until the next physics step: reset, re-sync, then reset to the corrected spot (the
            // same pattern as npc-walk.js placeBody; not imported so this file stays standalone)
            const sync = () => {
                if (typeof body.updateFromGameObject !== 'function') return;
                body.updateFromGameObject();
                body.prev?.copy?.(body.position);
                body.prevFrame?.copy?.(body.position);
                body.updateCenter?.();
            };
            const tx = c.x + dx, ty = c.y + dy;
            // As placeBody: re-enables the body. Hidden sprites are skipped before this, and no
            // path is known that leaves a visible openFor NPC with a disabled body in a doorway
            body.enable = true;
            body.reset(s.x, s.y);
            sync();
            const ox = s.x - (body.center?.x ?? s.x), oy = s.y - (body.center?.y ?? s.y);
            body.reset(tx + ox, ty + oy);
            sync();
        } else if (body?.center) { body.center.x += dx; body.center.y += dy; }
        body?.setVelocity?.(0, 0);
        g.putBacks = (g.putBacks || 0) + 1;
        const log = (g.putBackLogAt ||= new Map());
        const id = s.npcId || 'a guard';
        if (!(now - (log.get(id) ?? -Infinity) < PUT_BACK_LOG_MS)) {
            log.set(id, now);
            console.log(`door-gates: ${id} put back from a held doorway`);
        }
    }

    /** Game-loop tick. */
    update(now = Date.now()) {
        this._prunePending();
        for (const g of this.groups.values()) {
            this._prune(g);
            if (!g.sprites.size || !g.cfg) continue;
            this._pruneTurnedBack(g);
            // An own-room door: a guest it was shut behind does not hold it open by standing there
            const npcNear = g.cfg.ownRoom ? this._openers(g).length > 0 : this._npcNear(g);
            if (npcNear) g.lastNpcNear = now;
            if (g.open) for (const id of this.nearGuardIds(g)) g.lastGuards.add(id);
            // Once per tick; both branches below read this one value
            const playerBarred = this._playerBarred(g);
            this._trackHeldUp(g, playerBarred, now, npcNear);
            // Past the held-up cap the bar no longer keeps the gate shut for a guard (the bodies
            // still stop the player: _applyBodies and blocksPlayer read the bar itself)
            const capped = playerBarred && this._heldUpCapped(g, now);
            const barred = playerBarred && !capped;
            this._applyBodies(g, now);
            this._keepSides(g, !g.open && (barred || now < g.forcedUntil), now);

            if (!g.open) {
                // A barred player close by keeps it shut, even beside the guard.
                // No override but the cap: a guard held here long enough turns back instead.
                if (npcNear && !barred && now >= g.forcedUntil && this._openers(g).length) {
                    if (capped) {
                        g.heldYield = true;
                        for (const id of this._openers(g)) {
                            W().eventDispatcher?.emit?.('npc_held_up_released', { npcId: id, source: 'gate', roomId: g.roomId, connectedRoom: g.connectedRoom });
                        }
                    }
                    this.open(g, now);
                }
                else if (npcNear || barred || now < g.forcedUntil) this._holdGuards(g, now, barred || now < g.forcedUntil);
                else this._guardWaitGap(g, now);
                continue;
            }
            if (this.playerHoldsDoorway(g)) continue;      // never shut on a player crossing
            if (now < (g.playerHoldUntil || 0)) continue;  // clone-as-entry: hold open through the window
            if (now < (g.exitHoldUntil || 0)) continue;    // leaving by a click: likewise
            if (now < (g.npcHoldUntil || 0) && !barred) continue;   // an own-room guest mid step (holdOpenUntil)
            if (this.npcInDoorway(g)) continue;            // never shut on a guard mid-crossing
            if (barred) { this.close(g, now); continue; }  // barred player: shut at once
            if (npcNear) continue;
            if (now - g.lastNpcNear < g.cfg.holdMs) continue;
            if (this.npcCrossing(g)) continue;
            this.close(g, now);
        }
    }
}

export const doorGates = new DoorGates();

if (typeof window !== 'undefined') {
    window.doorGates = doorGates;
}
