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
 * with how 'walked' | 'room_opened' | 'shown' | 'instant'. Nothing is saved: after a reload the NPC
 * respawns at its saved or home spot.
 */

import { TILE_SIZE } from '../utils/constants.js';
import { placeBody } from './npc-walk.js';

export const OWN_ROOM_TICK_MS = 250;
export const OWN_ROOM_APPROACH_MS = 3000;    // wait this long at the door for the gate, then give up
export const OWN_ROOM_SELF_OPEN_MS = 1000;   // the gate has not opened by itself after this: open it
export const OWN_ROOM_FADE_MS = 450;
export const OWN_ROOM_DOORWAY_PX = 1.5 * TILE_SIZE;   // the player this near the doorway holds the door
export const OWN_ROOM_NPC_GAP_PX = 20;
export const OWN_ROOM_FADE_GRACE_MS = 3000;  // a fade not finished this long after it should have: let go

// Mirrors office-presets.json bed and sink (need, restores, useSeconds).
export const OWN_ROOM_SERVE_PRESETS = Object.freeze({
    bed: Object.freeze({ need: 'rest', restores: 90, seconds: 30 }),
    sink: Object.freeze({ need: 'thirst', restores: 60, seconds: 8 })
});
export const OWN_ROOM_DEFAULT_SERVE = Object.freeze({ restores: 60, seconds: 30 });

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
        unseat: id => {
            const b = behaviour(id);
            if (b && W().seating?.unseatNPC) { try { W().seating.unseatNPC(b, { instant: true }); } catch (e) { /* not seated */ } }
        },
        placeBody: (sprite, x, y) => {
            placeBody(sprite, x, y);
            if (sprite?.body) sprite.body.enable = true;
        },
        tween: (sprite, props, ms, done) => {
            const scene = W().pathfindingManager?.scene || W().game?.scene?.scenes?.[0];
            if (scene?.tweens?.add) { scene.tweens.add({ targets: sprite, ...props, duration: ms, onComplete: () => done?.() }); return; }
            if ('x' in props) sprite.x = props.x;
            if ('y' in props) sprite.y = props.y;
            if ('alpha' in props) sprite.setAlpha?.(props.alpha);
            done?.();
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
                out.push({ x: sp.x, y: sp.y });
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
        this._timer = null;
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

    _playerInDoorway(g) {
        const p = this.env.player();
        if (!p || !Number.isFinite(p.x)) return false;
        return Math.hypot(p.x - g.cx, p.y - g.cy) < OWN_ROOM_DOORWAY_PX;
    }

    _refusal(id, g) {
        if (this.env.isKO(id)) return 'ko';
        if (this.env.isHostile(id)) return 'hostile';
        if (this.env.inChat(id) || this.env.minigameOpen()) return 'chat';
        if (this._playerInDoorway(g)) return 'blocked';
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
        for (const rec of [...this.records.values()]) this._tickRecord(rec);
    }

    _tickRecord(rec) {
        if (this.records.get(rec.id) !== rec) return;
        const sp = this.env.sprite(rec.id);
        if (!sp) { this._drop(rec); this._settle(rec.handle, 'gone'); return; }
        if (rec.phase === 'approach') return this._tickApproach(rec, sp);
        if (rec.phase === 'inside') return this._tickInside(rec, sp);
        // entering / exiting: the fade was killed or never completed
        if (this.env.now() - rec.fadeFrom >= OWN_ROOM_FADE_MS + OWN_ROOM_FADE_GRACE_MS) {
            const exiting = rec.phase === 'exiting';
            if (exiting) this._restore(rec, 1);
            this._leave(rec);
            this.env.emit(`npc_left_own_room:${rec.id}`, { npcId: rec.id, roomId: rec.roomId, how: exiting ? 'walked' : 'instant' });
        }
    }

    /**
     * THE way out. Stops the fade, shows the sprite whole at `at` (default: where it stood at the
     * door) and clears the record. An approaching guest was never touched, so only the record goes.
     */
    _leave(rec, { at = null, why = 'release' } = {}) {
        this._drop(rec);
        this._settle(rec.handle, why);
        const sp = this.env.sprite(rec.id);
        if (!sp || rec.phase === 'approach') return;
        const p = at || rec.back;
        this.env.stopTween(sp);
        sp.setPosition?.(p.x, p.y);
        sp.setAlpha?.(1);
        sp.setVisible?.(true);
        this.env.placeBody(sp, p.x, p.y);
    }

    /** Out of view again after _leave, for a caller that brings the guest back its own way. */
    _hide(id) {
        const sp = this.env.sprite(id);
        sp?.setVisible?.(false);
        if (sp?.body) sp.body.enable = false;
    }

    _tickApproach(rec, sp) {
        const why = this._refusal(rec.id, rec.g);
        if (why) { this._drop(rec); this._settle(rec.handle, why); return; }
        const dg = this.env.doorGates();
        const waited = this.env.now() - rec.startedAt;
        if (!rec.g.open && waited >= OWN_ROOM_SELF_OPEN_MS) dg?.open?.(rec.g, this.env.now(), 'door_gate_opened');
        if (!rec.g.open) {
            if (waited >= OWN_ROOM_APPROACH_MS) { this._drop(rec); this._settle(rec.handle, 'gate_shut'); }
            return;
        }
        // In: hide the body now (the needs blocked rule drops the job first, so the refused handle
        // below costs no cooldown), fade into the doorway, then park the hidden sprite back outside.
        rec.phase = 'entering';
        rec.fadeFrom = this.env.now();
        rec.back = { x: sp.x, y: sp.y };
        this.env.unseat(rec.id);
        if (sp.body) sp.body.enable = false;
        rec.serves = this._servesFor(rec);
        rec.enteredClock = this.env.clock();
        rec.totalMs = rec.serves.reduce((a, e) => a + e.seconds * 1000, 0);
        rec.untilClock = rec.enteredClock + rec.totalMs;
        rec.startLevels = { ...(this.env.needLevels(rec.id) || {}) };
        this._settle(rec.handle, 'offstage');
        this.env.emit(`npc_entered_own_room:${rec.id}`, { npcId: rec.id, roomId: rec.roomId });
        this.env.tween(sp, { x: rec.g.cx, y: rec.g.cy, alpha: 0 }, OWN_ROOM_FADE_MS, () => {
            if (this.records.get(rec.id) !== rec || rec.phase !== 'entering') return;
            sp.setVisible?.(false);
            sp.setPosition?.(rec.back.x, rec.back.y);
            rec.phase = 'inside';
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
        if (this.env.clock() < rec.untilClock) return;
        if (this._playerInDoorway(rec.g)) return;
        for (const o of this.records.values()) if (o !== rec && o.g === rec.g && o.phase === 'exiting') return;
        this._exit(rec, sp);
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

    _exit(rec, sp) {
        rec.phase = 'exiting';
        rec.fadeFrom = this.env.now();
        const dg = this.env.doorGates();
        if (!rec.g.open) dg?.open?.(rec.g, this.env.now(), 'door_gate_opened');
        sp.setPosition?.(rec.g.cx, rec.g.cy);
        sp.setAlpha?.(0);
        sp.setVisible?.(true);
        this.env.tween(sp, { x: rec.back.x, y: rec.back.y, alpha: 1 }, OWN_ROOM_FADE_MS, () => {
            if (this.records.get(rec.id) !== rec) return;
            this._restore(rec, 1);
            this._leave(rec);
            this.env.emit(`npc_left_own_room:${rec.id}`, { npcId: rec.id, roomId: rec.roomId, how: 'walked' });
        });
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
        const elapsed = Math.max(0, this.env.clock() - (rec.enteredClock || 0));
        const fraction = rec.totalMs > 0 ? Math.min(1, elapsed / rec.totalMs) : 1;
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
    sys.start();
    return sys;
}
