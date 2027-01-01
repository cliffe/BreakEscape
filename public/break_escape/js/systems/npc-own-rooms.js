/**
 * Own rooms (BRIEF_ENGINE2b decisions 2-5): a guest NPC goes OFFSTAGE into a locked room it owns
 * (a bedroom, a bathroom) behind a gate with `ownRoom: true`, without the room ever being loaded.
 * Nothing of the room reaches the page: the guest walks to the door, the gate opens, they step into
 * the doorway and fade out, the gate shuts. Their needs are served by timers alone (gate.serves, or
 * bed/sink defaults), then the gate opens and they step back out. No server call, nothing granted
 * to the player.
 *
 * Hidden means body.enable = false: npc-needs treats that NPC as unavailable ('blocked'), aborts the
 * open_room job without a cooldown, keeps decaying, and sends them home once the body is back.
 * Visibility is never persisted (npc-behavior.setNPCVisible would sync it to the server).
 *
 * Every way out of offstage goes through _leave: it stops the fade, puts the sprite back whole
 * (alpha 1, visible, body on) and clears the record. Whoever wants the guest hidden hides them after.
 *
 * Events: npc_entered_own_room:<id> {npcId, roomId}; npc_left_own_room:<id> {npcId, roomId, how}
 * with how 'walked' | 'room_opened' | 'shown' | 'instant' | 'called'. A mission that wants a guest to
 * speak when the player opens the room on them maps npc_left_own_room:<id> with the condition
 * data.how === 'room_opened'.
 *
 * Saved: only that a guest is inside (the global own_room_in_<id>, "room|need|x|y|bodyX|bodyY", ''
 * once out). After a reload they are offstage again, for a full stay (the time left is not saved),
 * with no npc_entered_own_room; a story hold, a mapping that hides them or a knockout drops it.
 *
 * Calling a guest out (BRIEF_CALLOUT): the event `call_out:<npcId>` from any mapping (emitEvent with
 * emitEventData), action (emit_event with callOut) or knock, payload { to, staySeconds, urgent }:
 *   to          an object id, or { room, x, y } in room tiles (as patrol waypoints); absent: a floor
 *               tile of the outer room clear of their door (at least 1.5 tiles off, not in line with
 *               the doorway, a body's width from anyone else)
 *   staySeconds how long they stay there (default 40, 5-120), then their usual routine
 *   urgent      true: out at once. With no `to` they stand in the hall at once (no walk through the
 *               door) and their needs are suspended until a mapping resumes them (not saved: a reload
 *               puts them back at their usual spot, as any visit). A hold the mission had already
 *               saved is left alone: after a reload they are held again
 * An urgent call always wins (only knocked out or hidden by the mission refuse it). Otherwise
 * a guest inside comes out by the door within a few seconds and is sent there on a needs visit
 * (needsMinHomeS does not apply to visits). Answer: call_out_answered:<id> {npcId, roomId, urgent}
 * (not urgent: only as they step out, so a mission's "coming out" line is true) or call_out_no_answer:<id> {npcId, roomId, reason} with reason 'not_inside' | 'ko' | 'chat' |
 * 'held'. A second call to a guest who has already answered, or a knock while they are stepping or
 * walking out (by themselves too: the knock joins that trip), emits neither. Nothing about the room reaches the page:
 * the door shuts behind them.
 *
 * Coming out, ONE rule for every exit, called or not (_tickInside, _landing, _exit, passesPlayer). Every
 * distance is between body centres (_fromPlayer). Before the fade a landing is chosen: the doorstep if the
 * player's body is OWN_ROOM_LAND_CLEAR_PX off it, else the nearest walkable, reachable cell beside the door
 * that is (preferring one from which a known next place is not behind the player). With none the guest stays inside and looks again every tick: by themselves silently, for up to
 * OWN_ROOM_SELF_WAIT_MS; called, after one "Step back from the door.", for up to OWN_ROOM_CALLED_WAIT_MS;
 * then out anyway to the cell furthest from the player. From the start of the fade the guest and the player
 * pass through each other (no push, no block, and the guest does not stop, turn or back away for the player) until the
 * guest has walked OWN_ROOM_PASS_WALK_PX from the landing (or reached their next place) AND their bodies are
 * OWN_ROOM_PASS_APART_PX apart; the pass always ends (see passesPlayer). At the end of the fade
 * they are whole on the landing and their walk starts at once: a called guest's to their spot, anyone
 * else's from their needs.
 *
 * Knocking: gate.knock { event: true, label } on an own-room gate. A tap on the shut door arms a
 * one-shot offer (armKnock) that the lock screen it opens (lockpicking, pin, password: the minigame
 * manager calls offerKnockTo) or the door's refusal toast (locked-hint.js refusalOptions calls
 * knockToastAction) shows as a "Knock" button. A press sends call_out for the owner; one knock per
 * door every OWN_ROOM_KNOCK_GAP_MS.
 *
 * A knocked-for guest comes out only once the player is two tiles from the doorway and off the way they
 * will walk ("Step back from the door." until then); after 30 s unpaused the knock lapses with "No answer." (then the rule
 * above, as for any exit). A player who walks into the way later: _tickWalk's rule (wait 1.5 s, own_room_blocked:<id> once, then round the
 * player, a step aside, or back inside). It is the only place a trip reacts to the player once out.
 */

import { TILE_SIZE } from '../utils/constants.js';
import { placeBody, inRoomFloor } from './npc-walk.js';

export const OWN_ROOM_TICK_MS = 250;
export const OWN_ROOM_APPROACH_MS = 3000;    // wait this long at the door for the gate, then give up
export const OWN_ROOM_STEP_IN_PX = 2.5 * TILE_SIZE;   // no further than this from the doorway's centre to step in
export const OWN_ROOM_SELF_OPEN_MS = 1000;   // the gate has not opened by itself after this: open it
export const OWN_ROOM_FADE_MS = 450;
export const OWN_ROOM_DOORWAY_PX = 1.5 * TILE_SIZE;   // the player this near the doorway holds the door
export const OWN_ROOM_NPC_GAP_PX = 20;
export const OWN_ROOM_FADE_GRACE_MS = 3000;   // a fade not finished this long after it should have: let go
export const OWN_ROOM_HOLD_SLACK_MS = 500;   // the gate's hold over a step outlasts the fade by this much
export const OWN_ROOM_CALL_DELAY_MS = 2000;  // a called guest (not urgent) comes out this long after the call
export const OWN_ROOM_CALL_STAY_S = 40;      // default staySeconds
export const OWN_ROOM_CALL_STAY_MIN_S = 5;
export const OWN_ROOM_CALL_STAY_MAX_S = 120;
export const OWN_ROOM_KNOCK_GAP_MS = 10000;
export const OWN_ROOM_STEP_BACK_PX = 2 * TILE_SIZE;   // a knocked-for guest waits for the player to be this far off
export const OWN_ROOM_STEP_BACK_MS = 8000;   // "Step back" again no sooner than this
export const OWN_ROOM_KNOCK_LAPSE_MS = 30000;  // unpaused: then the knock is forgotten
export const OWN_ROOM_BLOCKED_MS = 1500;     // the player in the way of a trip's walk: wait this long, then _tickWalk's rule
export const OWN_ROOM_PASS_PX = 40;          // a trip's walk never heads nearer the player's centre than this
export const OWN_ROOM_IN_DOOR_PX = 0.75 * TILE_SIZE;   // this near the doorway's centre: in it, so no waiting there
export const OWN_ROOM_STEP_TRIES = 2;        // steps aside on one trip before going back in or ending it
export const OWN_ROOM_PUT_OFF_MS = 15000;    // back inside after being blocked: stay at least this long (needs clock)
export const OWN_ROOM_CLEAR_PX = 1.5 * TILE_SIZE;   // out of a call, they stand at least this far from the door
export const OWN_ROOM_BODY_PX = TILE_SIZE;   // ... and this far from anyone else; the player this near the way is in it
export const OWN_ROOM_KNOCK_OFFER_MS = 3000; // an armed knock is shown by a lock screen or toast raised this soon
// THE rule for every way out (_landing, passesPlayer): see the header
export const OWN_ROOM_LAND_CLEAR_PX = 40;    // a guest comes out no nearer the player's body than this
export const OWN_ROOM_PASS_APART_PX = 32;    // the guest and the player pass through each other until this far apart
export const OWN_ROOM_PASS_WALK_PX = 2 * TILE_SIZE;   // ... AND the guest is this far from the landing (or arrived)
export const OWN_ROOM_PASS_MAX_MS = 10000;   // ... or this long (time in a conversation uncounted), whatever
export const OWN_ROOM_CALLED_WAIT_MS = 6000; // a called guest with nowhere clear to come out: out anyway after this
export const OWN_ROOM_SELF_WAIT_MS = 30000;  // a guest leaving by themselves: the same, after this
export const OWN_ROOM_KNOCK_SCENES = Object.freeze(['lockpicking', 'pin', 'password']);

// Mirrors office-presets.json bed and sink (need, restores, useSeconds).
export const OWN_ROOM_SERVE_PRESETS = Object.freeze({
    bed: Object.freeze({ need: 'rest', restores: 90, seconds: 30 }),
    sink: Object.freeze({ need: 'thirst', restores: 60, seconds: 8 })
});
export const OWN_ROOM_DEFAULT_SERVE = Object.freeze({ restores: 60, seconds: 30 });

export const ownRoomInGlobal = id => `own_room_in_${id}`;

/** gate.serves -> [{need, restores, seconds, officeType}]; unknown entries are dropped. */
export function normaliseServes(raw) {
    const out = [];
    for (const e of Array.isArray(raw) ? raw : []) {
        if (typeof e === 'string' && OWN_ROOM_SERVE_PRESETS[e]) { out.push({ ...OWN_ROOM_SERVE_PRESETS[e], officeType: e }); continue; }
        if (!e || typeof e !== 'object') continue;
        const p = e.officeType ? OWN_ROOM_SERVE_PRESETS[e.officeType] : null;
        const need = e.need || p?.need;
        if (!need) continue;
        const restores = Number.isFinite(Number(e.restores)) ? Number(e.restores) : (p?.restores ?? OWN_ROOM_DEFAULT_SERVE.restores);
        const seconds = Number.isFinite(Number(e.seconds)) ? Number(e.seconds) : (p?.seconds ?? OWN_ROOM_DEFAULT_SERVE.seconds);
        out.push({ need, restores: Math.max(0, restores), seconds: Math.max(0, seconds), officeType: e.officeType || null });
    }
    return out;
}

/** A call_out payload -> { to, staySeconds, urgent }; to is { objectId } | { room, x, y } | null. */
export function normaliseCallOut(raw) {
    const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    let to = null;
    if (typeof r.to === 'string' && r.to) to = { objectId: r.to };
    else if (r.to && typeof r.to === 'object' && typeof r.to.room === 'string' && r.to.room
        && Number.isFinite(Number(r.to.x)) && Number.isFinite(Number(r.to.y))) {
        to = { room: r.to.room, x: Number(r.to.x), y: Number(r.to.y) };
    }
    const n = Number(r.staySeconds);
    const staySeconds = r.staySeconds !== undefined && r.staySeconds !== null && Number.isFinite(n)
        ? Math.min(OWN_ROOM_CALL_STAY_MAX_S, Math.max(OWN_ROOM_CALL_STAY_MIN_S, n)) : OWN_ROOM_CALL_STAY_S;
    return { to, staySeconds, urgent: r.urgent === true };
}

function makeEnv(env = {}) {
    const W = () => (typeof window !== 'undefined' ? window : {});
    const behaviour = id => W().npcBehaviorManager?.getBehavior?.(id) || null;
    const base = {
        now: () => Date.now(),
        clock: () => W().npcNeedsSystem?.clockMs ?? 0,
        doorGates: () => W().doorGates || null,
        rooms: () => W().rooms || {},
        sprite: id => behaviour(id)?.sprite || null,
        player: () => W().player || null,
        isKO: id => !!W().npcHostileSystem?.isNPCKO?.(id),
        isHostile: id => !!W().npcHostileSystem?.isNPCHostile?.(id),
        inChat: id => !!W().npcNeedsSystem?.world?.inChatWith?.(id),
        minigameOpen: () => !!W().MinigameFramework?.currentMinigame,
        hiddenByMapping: id => !!W().npcManager?.isHiddenByMapping?.(id),
        // A short toast, low priority
        notice: (text, extra = {}) => W().gameAlert?.(text, 'info', '', 2500, { low: true, ...extra }),
        // The name the player knows them by; null while it is still hidden from them
        shownName: id => {
            const m = W().npcManager;
            const npc = m?.getNPC?.(id);
            if (!npc || m.contactNameHidden?.(npc)) return null;
            return m.contactShownName?.(npc) || npc.displayName || null;
        },
        // Would one of the mission's NPC eventMappings run for this event now?
        mapped: (name, data) => !!W().npcManager?.wouldReact?.(name, data),
        getGlobal: name => W().npcNeedsSystem?.world?.getGlobal?.(name),
        setGlobal: (name, value) => W().npcNeedsSystem?.world?.setGlobal?.(name, value),
        needsReady: id => !!W().npcNeedsSystem?.states?.has?.(id),
        ownGates: () => [...(W().doorGates?.groups?.values?.() || [])].filter(g => g.cfg?.ownRoom),
        stopWalk: id => W().npcBehaviorManager?.cancelMove?.(id),
        // Held by the story: needs suspended by a mapping, or on the way to such a hold
        storyHeld: id => { const st = W().npcNeedsSystem?.states?.get?.(id); return !!(st?.scriptSuspended || st?.holdPending); },
        // The called guest's walk: a needs visit, first in line (npc-needs callOutVisit)
        callVisit: (id, at, seconds, urgent, replace = false) => !!W().npcNeedsSystem?.callOutVisit?.(id, at, seconds, { urgent, replace }),
        // Is there a walk between two body centres? Unknown (no grid yet) counts as yes
        reachable: (id, from, to) => {
            const r = W().npcNeedsSystem?.world?.routeLength?.(from, to, { detail: true, passGatesFor: id });
            return !(r?.known && r.length === null);
        },
        // Drop the call-out visit and its walk (the player is in the way)
        dropVisit: id => W().npcNeedsSystem?.callOutDrop?.(id),
        // Is a body centre on the floor of the gate's outer room?
        onFloor: (g, c) => {
            const r = W().rooms?.[g.securedRoom === g.roomId ? g.connectedRoom : g.roomId];
            if (!r?.position || !r.map) return true;
            return inRoomFloor({ worldX: r.position.x, worldY: r.position.y,
                mapWidth: r.map.widthInPixels / TILE_SIZE, mapHeight: r.map.heightInPixels / TILE_SIZE }, c.x, c.y);
        },
        // Shut the own-room doors this guest opens, and keep them shut against them (urgent call)
        shutOut: id => W().doorGates?.shutOut?.(id),
        // An urgent call: stand where they are until the needs are resumed
        holdNeeds: id => W().npcNeedsSystem?.callOutHold?.(id),
        // { room, x, y } in room tiles -> a walkable world cell (room origin + x * TILE_SIZE, as waypoints)
        roomCell: (roomId, x, y) => {
            const r = W().rooms?.[roomId];
            if (!r?.position) return null;
            return base.cellAt(r.position.x + x * TILE_SIZE, r.position.y + y * TILE_SIZE, 1);
        },
        // Closed as its own X closes it: cancelled, so no "rejected" toast and no wrong try; a
        // success already decided still counts
        endMinigame: () => {
            const f = W().MinigameFramework;
            const open = f?.currentMinigame;
            if (!open) return;
            try {
                if (typeof open.closeByPlayer === 'function') open.closeByPlayer();
                else f.endMinigame(false, null);
            } catch (e) { console.warn('own rooms: closing the lock screen for a knock failed', e); }
        },
        dropPlayerHolds: id => behaviour(id)?.dropPlayerHolds?.(),
        unseat: id => {
            const b = behaviour(id);
            if (b && W().seating?.unseatNPC) { try { W().seating.unseatNPC(b, { instant: true }); } catch (e) { /* not seated */ } }
        },
        placeBody: (sprite, x, y) => {
            placeBody(sprite, x, y);
            if (sprite?.body) sprite.body.enable = true;
        },
        // delay (ms): the tween starts this much later (Phaser's own `delay`)
        tween: (sprite, props, ms, done, delay = 0) => {
            const scene = W().pathfindingManager?.scene || W().game?.scene?.scenes?.[0];
            if (scene?.tweens?.add) {
                scene.tweens.add({ targets: sprite, ...props, duration: ms, delay: Math.max(0, delay || 0), onComplete: () => done?.() });
                return;
            }
            if ('x' in props) sprite.x = props.x;
            if ('y' in props) sprite.y = props.y;
            if ('alpha' in props) sprite.setAlpha?.(props.alpha);
            done?.();
        },
        // When the gate's open animation has finished (env.now clock); 0 = already, or not known
        openSettledAt: g => W().doorGates?.openSettledAt?.(g) || 0,
        // Shut the gate at once behind the guest (door-gates.js shutBehind)
        shutBehind: (g, id) => W().doorGates?.shutBehind?.(g, id),
        holdOpen: (g, until) => W().doorGates?.holdOpenUntil?.(g, until),
        // Walk frames facing the way the step goes (as npc-walk's step off does)
        face: (id, dx, dy) => {
            const b = behaviour(id);
            if (!b || !(dx || dy) || typeof b.calculateDirection !== 'function') return;
            try { b.direction = b.calculateDirection(dx, dy); b.playAnimation?.('walk', b.direction); } catch (e) { /* no frames */ }
        },
        stopTween: sprite => {
            const scene = W().pathfindingManager?.scene || W().game?.scene?.scenes?.[0];
            scene?.tweens?.killTweensOf?.(sprite);
        },
        jobNeed: id => W().npcNeedsSystem?.getState?.(id)?.job?.need || null,
        needLevels: id => W().npcNeedsSystem?.getState?.(id)?.levels || {},
        urgentAt: (id, need) => W().npcNeedsSystem?.states?.get?.(id)?.needs?.[need]?.urgentAt ?? 0,
        setNeeds: (id, set) => W().npcNeedsSystem?.control?.(id, { set }),
        emit: (name, data) => W().eventDispatcher?.emit?.(name, data),
        otherNpcPositions: exceptId => {
            const out = [];
            for (const r of Object.values(W().rooms || {})) for (const sp of r?.npcSprites || []) {
                if (!sp?.active || sp.npcId === exceptId || sp.visible === false) continue;
                const c = sp.body?.center || sp;
                out.push({ x: c.x, y: c.y });
            }
            return out;
        },
        // A spot in the newly loaded room: by an object of the served officeType, else the room's middle.
        roomSpot: (roomId, officeTypes) => {
            const room = W().rooms?.[roomId];
            if (!room) return null;
            for (const o of Object.values(room.objects || {})) {
                const t = o?.scenarioData?.officeType || o?.officeType;
                if (!t || !officeTypes.includes(t)) continue;
                const c = base.cellAt(o.x, o.y + TILE_SIZE, 3);
                if (c) return c;
            }
            const p = room.position || { x: 0, y: 0 };
            const w = room.map?.widthInPixels || 10 * TILE_SIZE, h = room.map?.heightInPixels || 10 * TILE_SIZE;
            return base.cellAt(p.x + w / 2, p.y + h / 2, 3);
        },
        cellAt: (x, y, radius = 1) => W().pathfindingManager?.findNearestWalkableWorldCell?.(x, y, radius) || null
    };
    return { ...base, ...env };
}

export class OwnRooms {
    constructor(env = {}) {
        this.env = makeEnv(env);
        this.records = new Map();
        this.walking = new Map();    // called guests still on their way to their spot
        this._timer = null;
        this._knockAt = new Map();   // gate group -> env.now of its last knock
        this._knockOffer = null;     // { label, onPress, at } armed by a tap on a door with gate.knock
        this.passing = new Map();    // id -> { since, seen, armed }: passes through the player (passesPlayer)
    }

    start() {
        if (this._timer || typeof setInterval !== 'function') return;
        this._timer = setInterval(() => { try { this.tick(); } catch (e) { console.error('[own-rooms] tick error', e); } }, OWN_ROOM_TICK_MS);
    }

    stop() { if (this._timer) { clearInterval(this._timer); this._timer = null; } }

    _gate(door) {
        const dg = this.env.doorGates();
        return dg?.groupAtPosition?.(door.x, door.y, door.direction || null) || dg?.groupAtPosition?.(door.x, door.y) || null;
    }

    /**
     * Called first by the needs world's unlockRoomForNpc. Null unless the door's gate is an own-room
     * gate and the room is not loaded; then a handle in the needs shape that settles 'refused' with why
     * 'offstage' once the guest is inside (the blocked rule has dropped the job by then), or why
     * 'ko' | 'hostile' | 'chat' | 'blocked' | 'gate_shut' | 'busy' when they cannot go in.
     */
    enterFor(door, id) {
        if (!door || !id) return null;
        const g = this._gate(door);
        if (!g?.cfg?.ownRoom) return null;
        if (this.env.rooms()?.[door.roomId]) return null;
        const h = { state: 'pending', why: null, seqAtOpen: null, openedAt: null, npcId: id, ownRoom: true };
        if (this.records.has(id)) { this._settle(h, 'busy'); return h; }
        this.records.set(id, { id, roomId: door.roomId, door, g, handle: h, phase: 'approach', startedAt: this.env.now(), need: door.need || this.env.jobNeed(id) || null });
        this._tickRecord(this.records.get(id));
        return h;
    }

    _settle(h, why) {
        if (!h || h.state !== 'pending') return;
        h.state = 'refused';
        h.why = why;
    }

    /** A sprite's body centre (its own position if it has no body). */
    _centre(sp) {
        const c = sp?.body?.center;
        if (c && Number.isFinite(c.x) && Number.isFinite(c.y)) return c;
        return sp && Number.isFinite(sp.x) ? sp : null;
    }

    /** THE distance to the player: from the centre of the player's body; Infinity with no player. */
    _fromPlayer(c) {
        const p = this._playerAt();
        return p && c ? Math.hypot(p.x - c.x, p.y - c.y) : Infinity;
    }

    _refusal(id, g) {
        if (this.env.isKO(id)) return 'ko';
        if (this.env.isHostile(id)) return 'hostile';
        if (this.env.inChat(id) || this.env.minigameOpen()) return 'chat';
        if (this._fromPlayer({ x: g.cx, y: g.cy }) < OWN_ROOM_DOORWAY_PX) return 'blocked';
        return null;
    }

    _servesFor(rec) {
        const listed = normaliseServes(rec.g.cfg.serves);
        const levels = this.env.needLevels(rec.id) || {};
        let list = listed.filter(e => e.need === rec.need
            || (Number.isFinite(levels[e.need]) && levels[e.need] < this.env.urgentAt(rec.id, e.need)));
        if (!list.length && rec.need) list = [{ need: rec.need, ...OWN_ROOM_DEFAULT_SERVE, officeType: null }];
        return list;
    }

    tick() {
        for (const id of [...this.passing.keys()]) this.passesPlayer(id);   // ends the passes that are over
        this._restoreInside();
        for (const rec of [...this.records.values()]) this._tickRecord(rec);
        for (const w of [...this.walking.values()]) this._tickWalk(w);
    }

    _saveInside(id, value) {
        const key = ownRoomInGlobal(id);
        if ((this.env.getGlobal?.(key) || '') !== value) this.env.setGlobal?.(key, value);
    }

    /**
     * After a reload: a guest saved as inside goes offstage again, parked at the doorstep, once their
     * sprite, their needs and the door's gate are there.
     */
    _restoreInside(only = null) {
        for (const g of this.env.ownGates?.() || []) {
            for (const id of Array.isArray(g.cfg.openFor) ? g.cfg.openFor : []) {
                if ((only && id !== only) || this.records.has(id)) continue;
                const saved = this.env.getGlobal?.(ownRoomInGlobal(id));
                if (typeof saved !== 'string' || !saved) continue;
                const [roomId, need, ...at] = saved.split('|');
                if (roomId !== g.securedRoom) continue;
                // Elsewhere by the story, or the room is there to stand in: forget it
                if (this.env.getGlobal?.(`needs_hold_${id}`) === true || this.env.storyHeld?.(id) || this.env.hiddenByMapping(id)
                    || this.env.isKO(id) || this.env.isHostile(id) || this.env.rooms()?.[roomId]) { this._saveInside(id, ''); continue; }
                const sp = this.env.sprite(id);
                const [x, y, bx, by] = at.map(Number);
                if (!sp || !this.env.needsReady?.(id) || ![x, y].every(Number.isFinite)) continue;
                const rec = { id, roomId, g, handle: null, phase: 'inside', need: need || null,
                    back: { x, y }, backBody: Number.isFinite(bx) && Number.isFinite(by) ? { x: bx, y: by } : null };
                this.records.set(id, rec);
                this.env.stopWalk?.(id);
                this.env.unseat(id);
                if (sp.body) sp.body.enable = false;
                sp.setVisible?.(false);
                sp.setPosition?.(x, y);
                this._startStay(rec);
            }
        }
    }

    /** The stay's needs and clock, from now. */
    _startStay(rec) {
        rec.serves = this._servesFor(rec);
        rec.enteredClock = this.env.clock();
        rec.totalMs = rec.serves.reduce((a, e) => a + e.seconds * 1000, 0);
        rec.untilClock = rec.enteredClock + rec.totalMs;
        rec.startLevels = { ...(this.env.needLevels(rec.id) || {}) };
    }

    _tickRecord(rec) {
        if (this.records.get(rec.id) !== rec) return;
        const sp = this.env.sprite(rec.id);
        if (!sp) { this._drop(rec); this._settle(rec.handle, 'gone'); return; }
        if (rec.phase === 'approach') return this._tickApproach(rec, sp);
        if (rec.phase === 'inside') return this._tickInside(rec, sp);
        // entering / exiting: the fade was killed or never completed
        if (this.env.now() - rec.fadeFrom >= OWN_ROOM_FADE_MS + OWN_ROOM_FADE_GRACE_MS) {
            if (rec.phase === 'exiting') return this._out(rec);
            this._leave(rec);
            this.env.emit(`npc_left_own_room:${rec.id}`, { npcId: rec.id, roomId: rec.roomId, how: 'instant' });
        }
    }

    /**
     * THE way out. Stops the fade, shows the sprite whole at `at` (default: where it stood at the
     * door) and clears the record. An approaching guest was never touched, so only the record goes.
     */
    _leave(rec, { at = null, why = 'release' } = {}) {
        this._drop(rec);
        this._settle(rec.handle, why);
        // A reset (the scene going) keeps what was saved, for the next load
        if (rec.phase !== 'approach' && why !== 'reset') this._saveInside(rec.id, '');
        const sp = this.env.sprite(rec.id);
        if (!sp || rec.phase === 'approach') return;
        // `at` is a cell (where the body's centre goes); rec.back is the sprite's own position at the
        // door and rec.backBody its body centre there. Putting the body centre on the sprite position
        // raised the guest by the body offset (~27 px) on every trip, into the wall row (BRIEF_FIX3 3).
        const p = at || rec.back;
        const body = at || rec.backBody || null;
        this.env.stopTween(sp);
        sp.setPosition?.(p.x, p.y);
        sp.setAlpha?.(1);
        sp.setVisible?.(true);
        if (body) this.env.placeBody(sp, body.x, body.y);
        else if (sp.body) sp.body.enable = true;
    }

    /** Out of view again after _leave, for a caller that brings the guest back its own way. */
    _hide(id) {
        const sp = this.env.sprite(id);
        sp?.setVisible?.(false);
        if (sp?.body) sp.body.enable = false;
    }

    _tickApproach(rec, sp) {
        // Going back in because the player blocked their way out: the player by the door is the reason
        const why = this._refusal(rec.id, rec.g);
        if (why && !(rec.retreat && why === 'blocked')) { this._drop(rec); this._settle(rec.handle, why); return; }
        const dg = this.env.doorGates();
        const waited = this.env.now() - rec.startedAt;
        // The door opens only once she is in front of it: from further off she would slide into it
        const at = sp.body?.center || sp;
        if (Math.hypot(at.x - rec.g.cx, at.y - rec.g.cy) > OWN_ROOM_STEP_IN_PX) {
            if (waited >= OWN_ROOM_APPROACH_MS) { this._drop(rec); this._settle(rec.handle, 'not_at_door'); }
            return;
        }
        if (!rec.g.open && waited >= OWN_ROOM_SELF_OPEN_MS) dg?.open?.(rec.g, this.env.now(), 'door_gate_opened');
        if (!rec.g.open) {
            if (waited >= OWN_ROOM_APPROACH_MS) { this._drop(rec); this._settle(rec.handle, 'gate_shut'); }
            return;
        }
        // The leaf swings first; she steps only into a doorway that shows open (BRIEF_FIX4 C). Her
        // approach cell can be outside the gate's radius: hold it open through the swing and step.
        const settled = this.env.openSettledAt?.(rec.g) || 0;
        this.env.holdOpen?.(rec.g, Math.max(settled, this.env.now()) + OWN_ROOM_FADE_MS + OWN_ROOM_HOLD_SLACK_MS);
        if (this.env.now() < settled) return;
        // In: hide the body now (the needs blocked rule drops the job first, so the refused handle
        // below costs no cooldown), fade into the doorway, then park the hidden sprite back outside.
        rec.phase = 'entering';
        rec.fadeFrom = this.env.now();
        rec.back = { x: sp.x, y: sp.y };
        const c = sp.body?.center;
        rec.backBody = c && Number.isFinite(c.x) && Number.isFinite(c.y) ? { x: c.x, y: c.y } : null;
        this.env.unseat(rec.id);
        if (sp.body) sp.body.enable = false;
        this._startStay(rec);
        if (rec.retreat) rec.untilClock = Math.max(rec.untilClock, rec.enteredClock + OWN_ROOM_PUT_OFF_MS);
        const b = rec.backBody || {};
        this._saveInside(rec.id, [rec.roomId, rec.need || '', rec.back.x, rec.back.y, b.x ?? '', b.y ?? ''].join('|'));
        this._settle(rec.handle, 'offstage');
        this.env.emit(`npc_entered_own_room:${rec.id}`, { npcId: rec.id, roomId: rec.roomId });
        this.env.face?.(rec.id, rec.g.cx - sp.x, rec.g.cy - sp.y);
        this.env.tween(sp, { x: rec.g.cx, y: rec.g.cy, alpha: 0 }, OWN_ROOM_FADE_MS, () => {
            if (this.records.get(rec.id) !== rec || rec.phase !== 'entering') return;
            sp.setVisible?.(false);
            sp.setPosition?.(rec.back.x, rec.back.y);
            rec.phase = 'inside';
            // Gone through: the door shuts at once, not holdMs later over an empty doorway
            this.env.shutBehind?.(rec.g, rec.id);
        });
    }

    _tickInside(rec, sp) {
        if (this.env.hiddenByMapping(rec.id)) { this._leave(rec); this._hide(rec.id); return; }
        if (sp.visible !== false || sp.body?.enable) {
            this._leave(rec);
            this.env.emit(`npc_left_own_room:${rec.id}`, { npcId: rec.id, roomId: rec.roomId, how: 'shown' });
            return;
        }
        if (this.env.rooms()?.[rec.roomId]) return this._showInRoom(rec, sp);
        const k = rec.knock;
        if (k) {
            const now = this.env.now(), paused = this._paused(rec.id);
            if (!paused) k.waited += now - k.seen;
            k.seen = now;
            if (paused) return;
            if (k.waited >= OWN_ROOM_KNOCK_LAPSE_MS) { this._endKnock(rec); this.env.notice?.('No answer.'); return; }
        }
        if (this.env.clock() < rec.untilClock) return;
        const from = rec.backBody || rec.back;
        rec.spot = null;
        if (k) {
            const spots = rec.called.to ? [] : this._spots(rec.id, rec.g, from);
            if (!rec.called.to && !spots.some(c => this._reachable(rec.id, from, c))) {
                this._endKnock(rec);
                this.env.notice?.('No answer.');
                return;
            }
            rec.spot = spots.find(c => this._wayClear(rec.g, from, c) && this._reachable(rec.id, from, c)) || null;
            if (rec.called.to ? !this._wayClear(rec.g, from) : !rec.spot) return this._askStepBack(rec, k);
        }
        for (const o of this.records.values()) if (o !== rec && o.g === rec.g && o.phase === 'exiting') return;
        // THE rule, every exit: somewhere clear of the player, else wait (a limited time) inside
        const now = this.env.now();
        let land = this._landing(rec);
        if (!land) {
            rec.waitFrom ??= now;
            if (rec.called && !rec.waitSaid) { rec.waitSaid = true; this._sayStepBack(rec); }
            if (now - rec.waitFrom < (rec.called ? OWN_ROOM_CALLED_WAIT_MS : OWN_ROOM_SELF_WAIT_MS)) return;
            land = this._landing(rec, true);
        }
        rec.waitFrom = null;
        rec.waitSaid = false;
        this._exit(rec, sp, land);
    }

    /**
     * Where the guest's body comes out (a body centre): the doorstep if the player's body is at least
     * OWN_ROOM_LAND_CLEAR_PX from it, else the nearest walkable, reachable cell beside the door (on the
     * doorstep's side, no nearer the doorway, nobody else on it) that is. Of the clear ones, first those
     * with a straight way past the player to a next place already known (a called guest's). None: null, or with `anyway`
     * the cell furthest from the player.
     */
    _landing(rec, anyway = false) {
        const door = rec.backBody || rec.back;
        const g = rec.g, to = rec.called?.to;
        const next = rec.spot ? [rec.spot] : to?.room ? [this.env.roomCell(to.room, to.x, to.y)].filter(Boolean)
            : rec.called && !to ? this._spots(rec.id, g, door) : [];
        const through = c => next.length > 0 && next.every(n => this._inWay(c, n));
        if (this._fromPlayer(door) >= OWN_ROOM_LAND_CLEAR_PX && !through(door)) return door;
        const toDoor = c => Math.hypot(c.x - g.cx, c.y - g.cy);
        const minDoor = Math.min(toDoor(door), OWN_ROOM_DOORWAY_PX) - 1;
        const others = this.env.otherNpcPositions(rec.id);
        const cells = [];
        for (let ring = 1; ring <= 2; ring++) {
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
                const c = this.env.cellAt(door.x + dx * ring * TILE_SIZE, door.y + dy * ring * TILE_SIZE);
                if (!c || cells.some(o => o.x === c.x && o.y === c.y) || !this.env.onFloor(g, c) || toDoor(c) < minDoor
                    || (c.x - g.cx) * (door.x - g.cx) + (c.y - g.cy) * (door.y - g.cy) <= 0
                    || others.some(o => Math.hypot(o.x - c.x, o.y - c.y) < OWN_ROOM_NPC_GAP_PX)
                    || !this._reachable(rec.id, door, c)) continue;
                cells.push(c);
            }
        }
        const d = c => Math.hypot(c.x - door.x, c.y - door.y);
        const clear = [door, ...cells].filter(c => this._fromPlayer(c) >= OWN_ROOM_LAND_CLEAR_PX)
            .sort((a, b) => through(a) - through(b) || d(a) - d(b));
        if (clear.length || !anyway) return clear[0] || null;
        return [door, ...cells].sort((a, b) => this._fromPlayer(b) - this._fromPlayer(a))[0];
    }

    /**
     * Does this guest pass through the player now (no push, no block: npc-sprites' collider and
     * npc-behavior's blockers ask)? From the start of their fade out until they have walked
     * OWN_ROOM_PASS_WALK_PX from the landing (or arrived: onArrived) and the bodies are
     * OWN_ROOM_PASS_APART_PX apart; ended for good by a knockout, the sprite going, hidden again, or
     * OWN_ROOM_PASS_MAX_MS (time in a conversation with them not counted). reset and release end it too.
     */
    passesPlayer(id) {
        const p = this.passing.get(id);
        if (!p) return false;
        const end = () => { this.passing.delete(id); return false; };
        const sp = this.env.sprite(id), now = this.env.now();
        if (!sp || this.env.isKO(id)) return end();
        if (this.env.inChat(id)) p.since += now - p.seen;
        p.seen = now;
        if (now - p.since >= OWN_ROOM_PASS_MAX_MS) return end();
        if (!p.armed) return this.records.get(id)?.phase === 'exiting' || end();
        if (sp.visible === false || sp.body?.enable === false) return end();
        const c = this._centre(sp);
        if (p.from && Math.hypot(c.x - p.from.x, c.y - p.from.y) >= OWN_ROOM_PASS_WALK_PX) p.walked = true;
        return !p.walked || this._fromPlayer(c) < OWN_ROOM_PASS_APART_PX || end();
    }

    /** A passing guest is where they were going: the walking half of the pass is done. */
    onArrived(id) {
        const p = this.passing.get(id);
        if (p?.armed) p.walked = true;
    }

    /** call_out_answered: a mission's "someone is coming out" is true from now. */
    _tellOut(rec) {
        rec.tellOut = false;
        this.env.emit(`call_out_answered:${rec.id}`, { npcId: rec.id, roomId: rec.roomId, urgent: !!rec.called?.urgent });
    }

    _askStepBack(rec, k) {
        if (k.saidAt !== null && k.waited - k.saidAt < OWN_ROOM_STEP_BACK_MS) return;
        k.saidAt = k.waited;
        this._sayStepBack(rec);
    }

    _sayStepBack(rec) {
        // Still queued once they are out: dropped unseen
        this.env.notice?.('Step back from the door.', { staleIf: () => this.records.get(rec.id) !== rec || rec.phase !== 'inside' });
    }

    /** The knock is forgotten: back to the stay they were having. */
    _endKnock(rec) {
        rec.tellOut = false;
        rec.called = null;
        rec.knock = null;
        rec.untilClock = rec.enteredClock + rec.totalMs;
    }

    /** An open screen or a conversation. */
    _paused(id) { return this.env.minigameOpen() || this.env.inChat(id); }

    _playerAt() {
        const p = this.env.player();
        const at = p?.body?.center || p;
        return at && Number.isFinite(at.x) ? at : null;
    }

    _reachable(id, from, to) { return this.env.reachable?.(id, from, to) !== false; }

    /** Is the player on the straight line from a to b (b itself included, nothing behind a)? */
    _inWay(a, b) {
        const p = this._playerAt();
        if (!p) return false;
        const dx = b.x - a.x, dy = b.y - a.y;
        const t = Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1));
        return t > 0 && Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy) < OWN_ROOM_BODY_PX;
    }

    /** Two tiles from the doorway's outer middle, and off the way out: doorway, doorstep `from`, then `spot`. */
    _wayClear(g, from, spot = null) {
        const p = this._playerAt();
        if (!p) return true;
        const ns = g.direction ? g.direction === 'north' || g.direction === 'south' : Math.abs(from.y - g.cy) >= Math.abs(from.x - g.cx);
        const mid = ns ? { x: g.cx, y: g.cy + TILE_SIZE * Math.sign(from.y - g.cy) }
            : { x: g.cx + TILE_SIZE * Math.sign(from.x - g.cx), y: g.cy };
        return Math.hypot(p.x - mid.x, p.y - mid.y) >= OWN_ROOM_STEP_BACK_PX
            && !this._inWay(mid, from) && !(spot && this._inWay(from, spot));
    }

    /**
     * Where a called guest may go, nearest to `pos` first: floor of the outer room on the doorstep's side,
     * well off the door, not in line with the doorway and not on top of anyone else.
     */
    _spots(id, g, from, pos = from) {
        const clear = Math.max(OWN_ROOM_CLEAR_PX, (g.cfg.openRadius || 0) + 8);   // and past the gate's openRadius
        const axis = g.direction === 'north' || g.direction === 'south' ? 'y' : g.direction ? 'x' : null;
        const along = axis === 'y' ? 'x' : 'y';
        const mid = { x: g.cx, y: g.cy };
        const others = this.env.otherNpcPositions(id);
        const found = [];
        for (let dx = -4; dx <= 4; dx++) {
            for (let dy = -4; dy <= 4; dy++) {
                const c = this.env.cellAt(g.cx + dx * TILE_SIZE, g.cy + dy * TILE_SIZE);
                if (!c || !this.env.onFloor(g, c) || Math.hypot(c.x - g.cx, c.y - g.cy) < clear) continue;
                if (axis ? (c[axis] - mid[axis]) * (from[axis] - mid[axis]) <= 0 || Math.abs(c[along] - mid[along]) < TILE_SIZE
                    : (c.x - g.cx) * (from.x - g.cx) + (c.y - g.cy) * (from.y - g.cy) <= 0) continue;
                if (!others.some(o => Math.hypot(o.x - c.x, o.y - c.y) < OWN_ROOM_BODY_PX)) found.push(c);
            }
        }
        const d = c => Math.hypot(c.x - pos.x, c.y - pos.y);
        return found.sort((a, b) => d(a) - d(b));
    }

    /**
     * THE rule for a guest on a private-room trip (out of their door on a call or knock, walking to
     * their spot) whom the player blocks. They stop; once the player is still in the way after
     * OWN_ROOM_BLOCKED_MS (at once in the doorway itself) they emit own_room_blocked:<id> once (a
     * mission may give it a bark) and take the first of: a route round the player; a step back or
     * aside, then a new try (OWN_ROOM_STEP_TRIES); back inside with the door shut and the trip put off,
     * if they are in or just behind their own doorway; else the trip ends where they stand. No path
     * they choose comes nearer the player than OWN_ROOM_PASS_PX (or than they already are). Only guests
     * in `walking` come here: no other movement in the game uses it.
     */
    _tickWalk(w) {
        const id = w.id;
        const sp = this.env.sprite(id);
        const now = this.env.now();
        if (!sp || sp.visible === false || this.records.has(id) || this.env.isKO(id)
            || this.env.hiddenByMapping(id) || this.env.storyHeld?.(id)
            || now - w.sentAt >= w.o.staySeconds * 1000) { this.walking.delete(id); return; }
        if (this._paused(id)) return;
        const at = sp.body?.center || sp;
        const pos = { x: at.x, y: at.y };
        const goal = w.via || w.target;
        const heading = w.prev ? { x: pos.x - w.prev.x, y: pos.y - w.prev.y } : null;   // the route may bend
        w.prev = pos;
        if (Math.hypot(pos.x - goal.x, pos.y - goal.y) <= TILE_SIZE / 2) {
            if (!w.via) { this.walking.delete(id); return; }
            w.via = null;   // stepped clear: a new try for the spot
            if (!this._walkTo(w, w.target)) this.walking.delete(id);
            return;
        }
        // Still passing through the player from the way out: nothing blocks
        const blocked = !this.passesPlayer(id) && this._blockedOn(pos, goal, heading);
        if (w.stoppedAt === null) {
            if (blocked) { w.stoppedAt = now; this.env.dropVisit?.(id); }
            return;
        }
        if (!blocked) { if (!this._walkTo(w, goal)) this.walking.delete(id); return; }   // the player moved off
        const doorD = Math.hypot(pos.x - w.g.cx, pos.y - w.g.cy);
        if (doorD > OWN_ROOM_IN_DOOR_PX && now - w.stoppedAt < OWN_ROOM_BLOCKED_MS) return;
        if (!w.said) { w.said = true; this.env.emit(`own_room_blocked:${id}`, { npcId: id, roomId: w.g.securedRoom ?? null }); }
        const ok = c => !this._blockedOn(pos, c) && this._clearPath(pos, c) && this._reachable(id, pos, c);
        const round = [w.target, ...this._spots(id, w.g, w.from, pos)].find(ok);
        if (round) { w.via = null; w.target = round; if (!this._walkTo(w, round)) this.walking.delete(id); return; }
        const step = (w.steps || 0) < OWN_ROOM_STEP_TRIES ? this._stepClear(w, pos, ok) : null;
        if (step) { w.steps = (w.steps || 0) + 1; w.via = step; if (!this._walkTo(w, step)) this.walking.delete(id); return; }
        this.walking.delete(id);
        this.env.dropVisit?.(id);
        if (doorD <= OWN_ROOM_DOORWAY_PX) this._backInside(w);
    }

    /** On to `c` by the needs visit; false if the needs system will not take it. */
    _walkTo(w, c) {
        w.stoppedAt = null;
        return this.env.callVisit(w.id, { cell: { x: c.x, y: c.y } }, w.o.staySeconds, w.o.urgent, true);
    }

    /**
     * Walking from `pos` to `goal`: the player on the straight way there, or close and ahead; or (by
     * `heading`, the last tick's move) one more such move would bring them within OWN_ROOM_PASS_PX.
     */
    _blockedOn(pos, goal, heading = null) {
        const p = this._playerAt();
        if (!p) return false;
        const rx = p.x - pos.x, ry = p.y - pos.y;
        const ahead = (goal.x - pos.x) * rx + (goal.y - pos.y) * ry > 0;
        if (this._inWay(pos, goal) || (ahead && Math.hypot(rx, ry) < OWN_ROOM_PASS_PX)) return true;
        return !!heading && heading.x * rx + heading.y * ry > 0
            && Math.hypot(rx - heading.x, ry - heading.y) < OWN_ROOM_PASS_PX;
    }

    /** The straight walk a -> b keeps OWN_ROOM_PASS_PX from the player, or at least never gets nearer. */
    _clearPath(a, b) {
        const p = this._playerAt();
        if (!p) return true;
        const dx = b.x - a.x, dy = b.y - a.y;
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
        const near = Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
        return near >= Math.min(OWN_ROOM_PASS_PX, Math.hypot(p.x - a.x, p.y - a.y) - 0.5);
    }

    /** A free cell one or two tiles off, further from the player, out of the doorway, nearest first. */
    _stepClear(w, pos, ok) {
        const p = this._playerAt();
        if (!p) return null;
        const d0 = Math.hypot(p.x - pos.x, p.y - pos.y);
        const others = this.env.otherNpcPositions(w.id);
        const cells = [];
        for (let ring = 1; ring <= 2; ring++) {
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
                const c = this.env.cellAt(pos.x + dx * ring * TILE_SIZE, pos.y + dy * ring * TILE_SIZE);
                if (!c || !this.env.onFloor(w.g, c) || Math.hypot(c.x - w.g.cx, c.y - w.g.cy) < OWN_ROOM_DOORWAY_PX) continue;
                if (Math.hypot(p.x - c.x, p.y - c.y) < Math.max(OWN_ROOM_PASS_PX, d0 + TILE_SIZE / 4)) continue;
                if (others.some(o => Math.hypot(o.x - c.x, o.y - c.y) < OWN_ROOM_NPC_GAP_PX) || !ok(c)) continue;
                cells.push(c);
            }
        }
        return cells.sort((a, b) => Math.hypot(a.x - pos.x, a.y - pos.y) - Math.hypot(b.x - pos.x, b.y - pos.y))[0] || null;
    }

    /** Blocked at their own door: back in through it (the approach's step), door shut, the trip put off. */
    _backInside(w) {
        this.env.stopWalk?.(w.id);
        this.records.set(w.id, { id: w.id, roomId: w.g.securedRoom, g: w.g, handle: null, phase: 'approach', need: null,
            startedAt: this.env.now() - OWN_ROOM_SELF_OPEN_MS, retreat: true });
    }

    /** What a tap on the open door says while somebody holds it; null if nobody does. */
    heldDoorLine(g) {
        const id = this.env.doorGates()?.holderOf?.(g);
        return id ? `The door's open, but ${this.env.shownName?.(id) || 'someone'} is standing in it.` : null;
    }

    _restore(rec, fraction) {
        const levels = this.env.needLevels(rec.id) || {};
        const set = {};
        for (const e of rec.serves || []) {
            const cur = Number.isFinite(levels[e.need]) ? levels[e.need] : (rec.startLevels?.[e.need] ?? 0);
            set[e.need] = Math.min(100, (Number.isFinite(set[e.need]) ? set[e.need] : cur) + e.restores * fraction);
        }
        if (Object.keys(set).length) this.env.setNeeds(rec.id, set);
    }

    /** Out by the door to `land` (a body centre, from _landing): a fade, passing through the player. */
    _exit(rec, sp, land) {
        rec.phase = 'exiting';
        rec.land = land;
        if (rec.tellOut) this._tellOut(rec);
        const dg = this.env.doorGates();
        if (!rec.g.open) dg?.open?.(rec.g, this.env.now(), 'door_gate_opened');
        // Visible at alpha 0 in the doorway (keeps the gate open: npcInDoorway), but she only
        // steps out once the leaf has swung, never through a panel still drawn shut.
        const delay = Math.max(0, (this.env.openSettledAt?.(rec.g) || 0) - this.env.now());
        this.env.holdOpen?.(rec.g, this.env.now() + delay + OWN_ROOM_FADE_MS + OWN_ROOM_HOLD_SLACK_MS);
        rec.fadeFrom = this.env.now() + delay;   // the watchdog counts from the tween's start
        this._startPass(rec.id);
        sp.setPosition?.(rec.g.cx, rec.g.cy);
        sp.setAlpha?.(0);
        sp.setVisible?.(true);
        const to = this._spriteAt(rec, land);
        // facing out, not backing out with the pose she went in with
        this.env.face?.(rec.id, to.x - rec.g.cx, to.y - rec.g.cy);
        this.env.tween(sp, { x: to.x, y: to.y, alpha: 1 }, OWN_ROOM_FADE_MS, () => this._out(rec), delay);
    }

    /** The end of the fade out (or the watchdog's): whole at the landing, and on their way. */
    _out(rec) {
        if (this.records.get(rec.id) !== rec) return;
        this._restore(rec, rec.called ? this._servedFraction(rec) : 1);
        this._leave(rec, { at: this._bodyAt(rec, rec.land) });
        this._armPass(rec.id);
        this.env.emit(`npc_left_own_room:${rec.id}`, { npcId: rec.id, roomId: rec.roomId, how: 'walked' });
        // Out and clear of the doorway: shut at once behind her
        this.env.shutBehind?.(rec.g, rec.id);
        if (rec.called) this._sendCalled(rec);
    }

    /** Where the sprite stands for a body centre `c` (the offset seen at the door). */
    _spriteAt(rec, c) {
        if (!c || c === rec.back || !rec.backBody) return c || rec.back;
        return { x: c.x + rec.back.x - rec.backBody.x, y: c.y + rec.back.y - rec.backBody.y };
    }

    /** _leave's `at` for a landing: null (rec.back, rec.backBody) for the doorstep itself. */
    _bodyAt(rec, c) { return !c || c === rec.back || c === rec.backBody ? null : c; }

    _startPass(id) { const now = this.env.now(); this.passing.set(id, { since: now, seen: now, armed: false }); }

    /** Whole on the landing: the walk is measured from here. */
    _armPass(id) {
        const p = this.passing.get(id), sp = this.env.sprite(id);
        if (!p) return;
        p.armed = true;
        this.env.dropPlayerHolds?.(id);
        if (sp) p.from = { ...this._centre(sp) };
    }

    /** How much of the stay was had (a called guest comes out early): 0-1 on the needs clock. */
    _servedFraction(rec) {
        const elapsed = Math.max(0, this.env.clock() - (rec.enteredClock || 0));
        return rec.totalMs > 0 ? Math.min(1, elapsed / rec.totalMs) : 1;
    }

    /** Out of the door: off to `to` (default just outside the door) for staySeconds, by a needs visit. */
    _sendCalled(rec) {
        this._sendTo(rec.id, rec.called, rec);
    }

    /** `rec` null: not coming out of a door, so there is no doorstep to default to. */
    _sendTo(id, o, rec) {
        let at = null;
        if (o.to?.objectId) at = { objectId: o.to.objectId };
        else if (o.to?.room) {
            const c = this.env.roomCell(o.to.room, o.to.x, o.to.y);
            if (c) at = { cell: { x: c.x, y: c.y, roomId: o.to.room } };
        }
        if (!at && rec) {
            // the spot the knock was cleared for, else the nearest the player is not in the way of
            const from = rec.land || rec.backBody || rec.back;
            if (!from) return;
            const spots = rec.spot ? [rec.spot] : this._spots(id, rec.g, from).filter(c => this._reachable(id, from, c));
            const target = spots.find(c => !this._inWay(from, c)) || spots[0];
            if (target && this.env.callVisit(id, { cell: { x: target.x, y: target.y } }, o.staySeconds, o.urgent, true)) {
                this.walking.set(id, { id, g: rec.g, o, from, target, sentAt: this.env.now(), stoppedAt: null });
            }
            return;
        }
        if (at) this.env.callVisit(id, at, o.staySeconds, o.urgent);
        else if (o.urgent) this.env.holdNeeds(id);
    }

    /** Urgent, no `to`: in the hall at once, by the door, needs held until a mapping resumes them. */
    _outAtOnce(rec) {
        const fraction = rec.phase === 'entering' ? 0 : this._servedFraction(rec);   // exiting by the clock: 1
        const land = this._landing(rec, true);
        this._startPass(rec.id);
        this._leave(rec, { at: this._bodyAt(rec, land), why: 'called' });
        this._armPass(rec.id);
        this.onArrived(rec.id);   // no `to`: the landing is where they stay
        if (fraction > 0) this._restore(rec, fraction);
        this.env.emit(`npc_left_own_room:${rec.id}`, { npcId: rec.id, roomId: rec.roomId, how: 'called' });
        this.env.holdNeeds(rec.id);
    }

    /**
     * call_out:<npcId>. A guest inside answers and comes out (see the header); anyone else does not
     * move. Returns { answered, reason? } and emits call_out_answered / call_out_no_answer.
     */
    callOut(id, raw = {}) {
        const o = normaliseCallOut(raw);
        this._restoreInside(id);   // a call in the first moment after a reload
        const rec = this.records.get(id) || null;
        const no = reason => {
            const event = { npcId: id, roomId: rec?.roomId ?? null, reason };
            // asked before the emit: firing spends a once-only or cooldown mapping
            const said = !!this.env.mapped?.(`call_out_no_answer:${id}`, event);
            this.env.emit(`call_out_no_answer:${id}`, event);
            // A knock is never silent: nobody is coming, and the mission has no line of its own for it
            if (raw?.source === 'knock' && !said) {
                this.env.notice?.('No answer.');
            }
            return { answered: false, reason };
        };
        if (o.urgent) { this.walking.delete(id); return this._callUrgent(id, rec, o, no); }
        // Out of the door and still walking: they are plainly there, so nothing to say
        if (raw?.source === 'knock' && !rec && this.walking.has(id)) return { answered: false, reason: 'leaving' };
        // A knock while they walk up to their door: they are about to go in, so nothing to say
        if (raw?.source === 'knock' && rec?.phase === 'approach') return { answered: false, reason: 'arriving' };
        if (!rec || rec.phase === 'approach') return no('not_inside');
        // A knock as they step out by themselves joins that trip: plainly there, nothing to say, no second trip
        if (raw?.source === 'knock' && rec.phase === 'exiting' && !rec.called) return { answered: false, reason: 'leaving' };
        // A knock on someone still to come out; a second one does not restart its 30 s
        const knocked = () => { if (raw?.source === 'knock' && rec.phase !== 'exiting') rec.knock ||= { waited: 0, seen: this.env.now(), saidAt: null }; };
        // They have answered: nothing more to say, and no 'no answer' for a mission to speak
        if (rec.called) { knocked(); return { answered: false, reason: 'already_called' }; }
        if (this.env.isKO(id)) return no('ko');
        if (this.env.inChat(id)) return no('chat');
        if (this.env.hiddenByMapping(id) || this.env.storyHeld?.(id)) return no('held');
        this.walking.delete(id);
        rec.called = o;
        knocked();
        if (rec.phase === 'exiting') { this._tellOut(rec); return { answered: true }; }
        rec.tellOut = true;   // call_out_answered once they really step out (_exit), not while they wait   // on the way out already: sent on from the step
        // entering or inside: out by the door at the next tick past this (an entering guest finishes the step first)
        rec.untilClock = Math.min(rec.untilClock ?? Infinity, this.env.clock() + OWN_ROOM_CALL_DELAY_MS);
        return { answered: true };
    }

    /**
     * An urgent call always wins, wherever the guest is: walking to the door or waiting at it,
     * stepping in, inside, out on an earlier call, another call pending, needs held by a script.
     * Only knocked out and hidden by the mission refuse it.
     */
    _callUrgent(id, rec, o, no) {
        if (this.env.isKO(id)) return no('ko');
        if (this.env.hiddenByMapping(id)) return no('held');
        if (rec?.phase === 'approach') { this._drop(rec); this._settle(rec.handle, 'called'); rec = null; }
        this.env.emit(`call_out_answered:${id}`, { npcId: id, roomId: rec?.roomId ?? null, urgent: true });
        if (rec) {
            rec.called = o;
            rec.knock = null;
            rec.spot = null;
            if (!o.to) { this._outAtOnce(rec); this.env.shutOut?.(id); return { answered: true }; }
            // By the door at the next tick (stepping in: after the step; stepping out: sent on from it)
            if (rec.phase !== 'exiting') rec.untilClock = Math.min(rec.untilClock ?? Infinity, this.env.clock());
            return { answered: true };
        }
        // Not in the room: the door shuts, and they go from where they stand
        this._saveInside(id, '');
        this.env.shutOut?.(id);
        if (o.to) this._sendTo(id, o, null);
        else this.env.holdNeeds(id);
        return { answered: true };
    }

    // ── knocking ──

    /** The owner a knock calls: the first openFor guest inside, else one arriving, else the first openFor. */
    _knockOwner(g) {
        const list = Array.isArray(g?.cfg?.openFor) ? g.cfg.openFor : [];
        for (const id of list) {
            const r = this.records.get(id);
            if (r && r.g === g && r.phase !== 'approach') return id;
        }
        return list.find(id => this.records.get(id)?.g === g) || list[0] || null;
    }

    canKnock(g) {
        if (!g?.cfg?.ownRoom || !g.cfg.knock) return false;
        return this.env.now() - (this._knockAt.get(g) ?? -Infinity) >= OWN_ROOM_KNOCK_GAP_MS;
    }

    /** A knock on g: call_out for its owner (through the dispatcher, as a mission's would be). */
    knock(g) {
        if (!this.canKnock(g)) return false;
        const owner = this._knockOwner(g);
        if (!owner) return false;
        this._knockAt.set(g, this.env.now());
        this.env.notice?.('You knock.');
        this.env.emit(`door_knocked:${g.securedRoom ?? ''}`, { roomId: g.securedRoom ?? null, npcId: owner });
        this.env.emit(`call_out:${owner}`, { source: 'knock' });
        return true;
    }

    /** doors.js, before the lock opens its screen: offer Knock on whatever that screen is. */
    armKnock(g) {
        if (!this.canKnock(g)) { this._knockOffer = null; return false; }
        const label = typeof g.cfg.knock.label === 'string' && g.cfg.knock.label.trim() ? g.cfg.knock.label.trim() : 'Knock';
        this._knockOffer = { label, at: this.env.now(), onPress: () => { this.env.endMinigame(); this.knock(g); } };
        return true;
    }

    _takeKnock() {
        const o = this._knockOffer;
        this._knockOffer = null;
        return o && this.env.now() - o.at <= OWN_ROOM_KNOCK_OFFER_MS ? o : null;
    }

    /** The minigame manager, once a scene has started: a lock screen gets the armed Knock button. */
    offerKnockTo(scene, sceneType) {
        if (!this._knockOffer || !OWN_ROOM_KNOCK_SCENES.includes(sceneType)) return false;
        const o = this._takeKnock();
        const row = o && scene?.ensureControlsRow?.();
        if (!row || typeof document === 'undefined') return false;
        const btn = document.createElement('button');
        btn.className = 'minigame-button minigame-knock-button';
        btn.type = 'button';
        btn.textContent = o.label;
        btn.addEventListener('click', e => { e?.preventDefault?.(); o.onPress(); });
        row.appendChild(btn);
        return true;
    }

    /** locked-hint.js refusalOptions: a door's refusal toast carries the armed Knock as its action. */
    knockToastAction() {
        const o = this._takeKnock();
        return o ? { action: { label: o.label, onPress: o.onPress } } : {};
    }

    /** A spot in the loaded room that no other shown NPC stands on; null if there is none. */
    _freeSpot(rec) {
        const types = (rec.serves || []).map(e => e.officeType).filter(Boolean);
        const others = this.env.otherNpcPositions(rec.id);
        const free = c => c && !others.some(o => Math.hypot(o.x - c.x, o.y - c.y) < OWN_ROOM_NPC_GAP_PX);
        const served = this.env.roomSpot(rec.roomId, types);
        if (free(served)) return served;
        const middle = this.env.roomSpot(rec.roomId, []);
        if (free(middle)) return middle;
        const from = served || middle;
        if (!from) return null;
        for (let ring = 1; ring <= 3; ring++) {
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
                const c = this.env.cellAt(from.x + dx * ring * TILE_SIZE, from.y + dy * ring * TILE_SIZE);
                if (free(c)) return c;
            }
        }
        return null;
    }

    _showInRoom(rec, sp) {
        const at = this._freeSpot(rec) || rec.back;
        const fraction = this._servedFraction(rec);
        this._leave(rec, { at });
        this._restore(rec, fraction);
        this.env.emit(`npc_left_own_room:${rec.id}`, { npcId: rec.id, roomId: rec.roomId, how: 'room_opened' });
    }

    _drop(rec) { if (this.records.get(rec.id) === rec) this.records.delete(rec.id); }

    /**
     * A walkIn, walkOut or visibility change takes the guest over. A walk-in starts from out of
     * view, so an offstage guest is hidden again for it (whole: alpha 1).
     */
    release(id, why = 'release') {
        this.walking.delete(id);
        this.passing.delete(id);
        const rec = this.records.get(id);
        if (!rec) return null;
        const offstage = this.isOffstage(id);
        this._leave(rec, { why });
        if (why === 'walk_in' && offstage) this._hide(id);
        return { roomId: rec.roomId, phase: rec.phase };
    }

    /** NPCBehaviorManager.setNPCVisible calls this before it touches the sprite. */
    onSetVisible(id, visible) {
        const phase = this.records.get(id)?.phase;
        if (!phase || (visible && phase === 'approach')) return;
        const rec = this.release(id, visible ? 'shown' : 'hidden');
        if (visible) this.env.emit(`npc_left_own_room:${id}`, { npcId: id, roomId: rec.roomId, how: 'shown' });
    }

    /** The scene is going: everyone back on stage, nothing pending. */
    reset() {
        this.walking.clear();
        this.passing.clear();
        for (const rec of [...this.records.values()]) this._leave(rec, { why: 'reset' });
    }

    isOffstage(id) {
        const p = this.records.get(id)?.phase;
        return p === 'entering' || p === 'inside';
    }

    occupants(roomId) {
        return [...this.records.values()].filter(r => r.roomId === roomId && r.phase !== 'approach').map(r => r.id).sort();
    }

    where(id) {
        const r = this.records.get(id);
        return r && r.phase !== 'approach' ? { offstage: true, room: r.roomId, phase: r.phase } : null;
    }

    state() {
        return [...this.records.values()].map(r => ({
            id: r.id, roomId: r.roomId, phase: r.phase,
            untilClock: r.untilClock ?? null, serves: (r.serves || []).map(e => e.need)
        })).sort((a, b) => (a.id < b.id ? -1 : 1));
    }
}

export function installOwnRooms(env = {}) {
    const w = typeof window !== 'undefined' ? window : null;
    if (w?.npcOwnRooms) return w.npcOwnRooms;
    const sys = new OwnRooms(env);
    if (w) w.npcOwnRooms = sys;
    // call_out:<npcId> from a mapping, an action or a knock
    w?.eventDispatcher?.on?.('call_out:*', (data, name) => {
        const id = typeof name === 'string' && name.startsWith('call_out:') ? name.slice('call_out:'.length) : null;
        if (id) sys.callOut(id, data || {});
    });
    // A guest still passing through the player who has arrived
    w?.eventDispatcher?.on?.('npc_arrived:*', (data, name) => {
        sys.onArrived(data?.npcId ?? String(name || '').split(':')[1]);
    });
    sys.start();
    return sys;
}
