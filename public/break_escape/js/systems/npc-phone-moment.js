/**
 * The shared "phone moment": a person stops what they are doing, their phone is up (or they look
 * at their screen), and afterwards they carry on exactly as before. Calls, messages and email
 * reading all use it. Everything is in memory only: nothing is saved, no control() call, no
 * needs_hold_<id>. After a reload nobody is held.
 *
 * window.npcPhoneMoment (installNpcPhoneMoment, core/game.js):
 *
 *   stateOf(npcId) -> { state, why }
 *       state 'free'      why null
 *             'ko'        why 'ko'
 *             'gone'      why 'hidden'
 *             'hostile'   why 'hostile'
 *             'busy'      why 'moment' | 'desk-phone' | 'answering' | 'scripted' | 'chat' (with the
 *                         player) | 'talking' (with a colleague, pauses between lines included)
 *             'offscreen' why 'offstage' | 'not-loaded' | 'dormant'
 *       A call's 1.5 s hang-up tail does not count as busy: they can be rung again at once.
 *       'talking' only stops a moment from starting: it never ends one, and a buzz still goes through.
 *
 *   start(npcId, { kind: 'call' | 'read' = 'call', ms = null, sound = null, owner, where = 'phone',
 *                   ringing = false })
 *       sound 'phone_ringtone' | 'muffled_buzz' | null. where 'pc' | 'phone', 'read' only.
 *       ms a number: ends by itself (reason 'done'). ms null: lasts until end() or the safety cap.
 *       ringing: still and with the bubble, but no phone at their ear until answered(handle).
 *       -> handle { id, npcId, kind, owner, where }
 *        | { refused: why }     ko, gone, hostile or busy (why as above): no hold, no sound
 *        | { offscreen: true }  not loaded, dormant or offstage: no hold, no sound
 *
 *   buzz(npcId, { sound = 'muffled_buzz' }) -> { ok: true } | { refused: why } | { offscreen: true }
 *       Sound and phone bubble, no hold. Refused when gone or hostile. Knocked out: only
 *       'phone_ringtone' plays (a phone ringing by the body), with no bubble; otherwise refused.
 *
 *   answered(handle)          they picked up: stops the ringing, phone to their ear, keeps the hold
 *   end(handle, reason = 'ended') -> boolean. Only the live handle of that moment ends it. A 'call'
 *       keeps them still for HANG_UP_LINGER_MS more, then releases. Leave 'done' to a timed moment
 *       that ran in full: listeners take it to mean the message was read.
 *   endAll(reason)            release everyone at once
 *   owns(handle) -> boolean   that moment is still live (not ended, not in its hang-up tail)
 *   isActive(npcId), holds(npcId) -> boolean (holds includes the hang-up tail)
 *   bubbles() -> [{ npcId, picture }] for npc-world-bubbles.js
 *
 * Ended reasons: 'done', 'ended' or the owner's own word, 'ko', 'gone', 'hostile', 'unloaded', 'cap',
 * 'chat', 'desk-phone', 'answering', 'scripted', 'scene', 'reset'. Treat all but 'done' as cut short.
 *
 * Released also on: the safety cap (a call: CALL_NO_PANEL_MS with no panel open), KO, hostile, hidden, a chat with the player, a scripted hold,
 * the room unloading or going dormant, scene shutdown.
 *
 * Events: npc_phone_moment_started:<npcId> { npcId, kind, owner, where }
 *         npc_phone_moment_ended:<npcId>   { npcId, kind, owner, where, reason }  (at release)
 *
 * A minigame that leaves the room visible behind it (the "Calling..." banner) sets
 * `roomVisible = true` on itself while it does, so the bubble still draws.
 */
import { NpcOfficeVisuals, openDoorHearing } from './npc-office-visuals.js';
import { joinedByOpenJoin } from './room-hearing.js';
import { isGone } from '../utils/phaser-alive.js';

export const CALL_HOLD_CAP_MS = 120000;
export const CALL_NO_PANEL_MS = 4000;
export const HANG_UP_LINGER_MS = 1500;
export const BUZZ_BUBBLE_MS = 2000;
export const BUZZ_RATE = 0.8;
export const BUZZ_PULSE_S = 0.7;
export const LOWPASS_OPEN_HZ = 900;
export const LOWPASS_DOOR_HZ = 450;
export const PHONE_SOUND_SCALE = 0.8;
// A phone buzz or ring carries further than a use sound (playAt reach and openDoorLevel)
export const PHONE_REACH_TILES = 14;
export const PHONE_OPEN_DOOR_LEVEL = 0.7;
export const PICTURES = Object.freeze({ call: 'phone', read: 'icon:mail-new' });

const win = () => (typeof window !== 'undefined' ? window : {});

/** Pure: the buzz's low-pass cutoff: same room or an open door 900 Hz, through a closed door 450. */
export function muffledCutoff({ npcRoom, playerRoom, openDoor = 0 }) {
    return npcRoom === playerRoom || openDoor > 0 ? LOWPASS_OPEN_HZ : LOWPASS_DOOR_HZ;
}

export class NpcPhoneMoment {
    constructor(scene = null) {
        this.scene = scene;
        this.active = new Map();   // npcId -> record
        this.buzzes = new Map();   // npcId -> ms of buzz bubble left
        this.seq = 0;
        this._visuals = null;
    }

    // ── state ────────────────────────────────────────────────────────────────

    /** The world's side of the state: everything except a moment of our own. */
    _worldState(npcId) {
        const w = win();
        const hs = w.npcHostileSystem;
        const out = (state, why = null) => ({ state, why });
        if (hs?.isNPCKO?.(npcId)) return out('ko', 'ko');
        if (w.npcOwnRooms?.isOffstage?.(npcId)) return out('offscreen', 'offstage');
        if (w.npcManager?.isHiddenByMapping?.(npcId)) return out('gone', 'hidden');
        if (hs?.isNPCHostile?.(npcId)) return out('hostile', 'hostile');
        const behavior = w.npcBehaviorManager?.getBehavior?.(npcId);
        const sprite = behavior?.sprite;
        if (!sprite || isGone(sprite)) return out('offscreen', 'not-loaded');
        if (w.roomDormancy?.isNpcDormant?.(npcId)) return out('offscreen', 'dormant');
        if (sprite.body && !sprite.body.enable) return out('gone', 'hidden');
        // A scripted walk in or out (npc-walk.js) has a real-time limit: never stop it half way
        if (behavior._walk && !behavior._walk.done) return out('busy', 'scripted');
        const needs = w.npcNeedsSystem;
        const s = needs?.states?.get?.(npcId);
        if (s) {
            if (s.call && !s.call.mobile) return out('busy', 'desk-phone');
            if (s.job?.phone) return out('busy', 'answering');
            if (s.scriptSuspended || s.holdPending) return out('busy', 'scripted');
        }
        if (this._inChat(npcId)) return out('busy', 'chat');
        return out('free');
    }

    /** The world's side alone, for a caller that treats our own moments separately (call-away.js). */
    worldStateOf(npcId) {
        return this._worldState(npcId);
    }

    _inChat(npcId) {
        const w = win();
        const world = w.npcNeedsSystem?.world;
        if (world?.inChatWith) return !!world.inChatWith(npcId);
        const mg = w.MinigameFramework?.currentMinigame;
        return !!mg && mg.npcId === npcId
            && (w.currentConversationMinigameType === 'person-chat' || /person/i.test(mg.constructor?.name || ''));
    }

    stateOf(npcId) {
        const st = this._worldState(npcId);
        const rec = this.active.get(npcId);
        if (st.state !== 'free') return st;
        if (rec) return rec.lingerMs === null ? { state: 'busy', why: 'moment' } : st;
        // Here and not in _worldState: update() ends a running moment on any busy state there
        if (win().npcNeedsSystem?._chatPartner?.(npcId)) return { state: 'busy', why: 'talking' };
        return st;
    }

    isActive(npcId) {
        const rec = this.active.get(npcId);
        return !!rec && rec.lingerMs === null;
    }

    owns(handle) {
        const rec = handle && this.active.get(handle.npcId);
        return !!rec && rec.handle === handle && rec.lingerMs === null;
    }

    holds(npcId) {
        return this.active.has(npcId);
    }

    // ── start, buzz, end ─────────────────────────────────────────────────────

    start(npcId, { kind = 'call', ms = null, sound = null, owner = 'unknown', where = 'phone', ringing = false } = {}) {
        const st = this.stateOf(npcId);
        if (st.state === 'offscreen') return { offscreen: true };
        if (st.state !== 'free') return { refused: st.why };
        const old = this.active.get(npcId);
        if (old) this._release(old, old.endReason);   // still in its hang-up tail
        const read = kind === 'read';
        const handle = Object.freeze({
            id: ++this.seq, npcId, kind: read ? 'read' : 'call', owner,
            where: read && where === 'pc' ? 'pc' : 'phone'
        });
        const rec = {
            handle, sound: null, lingerMs: null, endReason: null, capMs: 0, noPanelMs: 0,
            leftMs: Number.isFinite(ms) && ms !== null ? Math.max(0, ms) : null
        };
        this.active.set(npcId, rec);
        this.buzzes.delete(npcId);
        win().npcNeedsSystem?.phoneHold?.(npcId, true,
            { kind: handle.kind, pose: handle.where !== 'pc' && !ringing });
        if (sound) this._play(npcId, sound, rec);
        this._emit('started', handle);
        return handle;
    }

    buzz(npcId, { sound = 'muffled_buzz' } = {}) {
        const st = this._worldState(npcId);
        if (st.state === 'offscreen') return { offscreen: true };
        if (st.state === 'gone' || st.state === 'hostile') return { refused: st.why };
        if (st.state === 'ko') {
            if (sound !== 'phone_ringtone') return { refused: st.why };
            this._play(npcId, sound);
            return { ok: true };
        }
        if (sound) this._play(npcId, sound);
        this.buzzes.set(npcId, BUZZ_BUBBLE_MS);
        return { ok: true };
    }

    answered(handle) {
        const rec = handle && this.active.get(handle.npcId);
        if (!rec || rec.handle !== handle) return false;
        this._stopSound(rec);
        // Picked up: only now the phone goes to their ear, so the player sees it happen
        if (rec.lingerMs === null) win().npcNeedsSystem?.phoneHold?.(handle.npcId, true, { kind: handle.kind, pose: handle.where !== 'pc' });
        return true;
    }

    end(handle, reason = 'ended') {
        const rec = handle && this.active.get(handle.npcId);
        if (!rec || rec.handle !== handle || rec.lingerMs !== null) return false;
        this._finish(rec, reason);
        return true;
    }

    /** A normal end: a call has its hang-up tail, a read releases at once. */
    _finish(rec, reason) {
        this._stopSound(rec);
        if (rec.handle.kind !== 'call') { this._release(rec, reason); return; }
        rec.endReason = reason;
        rec.lingerMs = HANG_UP_LINGER_MS;
    }

    _release(rec, reason) {
        const { npcId } = rec.handle;
        if (this.active.get(npcId) !== rec) return;
        this.active.delete(npcId);
        this._stopSound(rec);
        win().npcNeedsSystem?.phoneHold?.(npcId, false);
        this._emit('ended', rec.handle, { reason });
    }

    endAll(reason = 'reset') {
        for (const rec of [...this.active.values()]) this._release(rec, rec.endReason || reason);
        this.buzzes.clear();
    }

    /** Per frame (postupdate): interruptions, timed reads, the hang-up tail and the safety cap. */
    update(delta = 0) {
        const dt = Math.max(0, Number(delta) || 0);
        for (const [id, left] of [...this.buzzes]) {
            if (left <= dt) this.buzzes.delete(id); else this.buzzes.set(id, left - dt);
        }
        if (!this.active.size) return;
        const mg = win().MinigameFramework?.currentMinigame;
        const panelOpen = !!(mg && !mg._ending);
        for (const rec of [...this.active.values()]) {
            const st = this._worldState(rec.handle.npcId);
            if (st.state !== 'free') {
                this._release(rec, st.state === 'busy' ? st.why : st.state === 'offscreen' ? 'unloaded' : st.state);
                continue;
            }
            if (rec.lingerMs !== null) {
                rec.lingerMs -= dt;
                if (rec.lingerMs <= 0) this._release(rec, rec.endReason);
            } else if (rec.leftMs !== null) {
                rec.leftMs -= dt;
                if (rec.leftMs <= 0) this._finish(rec, 'done');
            } else if (panelOpen) {
                rec.noPanelMs = 0;
            } else {
                // Only while neither the call nor a panel opened from it is open. A call can't be
                // running then, so it ends after a short gap; the long cap is for an untimed read
                rec.capMs += dt;
                rec.noPanelMs += dt;
                if (rec.capMs >= CALL_HOLD_CAP_MS
                    || (rec.handle.kind === 'call' && rec.noPanelMs >= CALL_NO_PANEL_MS)) this._release(rec, 'cap');
            }
        }
    }

    _emit(what, handle, extra = {}) {
        const { npcId, kind, owner, where } = handle;
        try {
            win().eventDispatcher?.emit?.(`npc_phone_moment_${what}:${npcId}`, { npcId, kind, owner, where, ...extra });
        } catch (e) { if (typeof console !== 'undefined') console.error('[phone moment] listener error', e); }
    }

    // ── what is seen and heard ───────────────────────────────────────────────

    bubbles() {
        const out = [];
        for (const [npcId, rec] of this.active) out.push({ npcId, picture: PICTURES[rec.handle.kind] });
        for (const npcId of this.buzzes.keys()) {
            if (!this.active.has(npcId)) out.push({ npcId, picture: PICTURES.call });   // a buzz never changes what they're seen doing
        }
        return out;
    }

    _officeVisuals() {
        const w = win();
        if (w.npcOfficeVisuals) return w.npcOfficeVisuals;
        if (!this._visuals) this._visuals = new NpcOfficeVisuals(this.scene);
        return this._visuals;
    }

    /** One sound at the person, through playAt: room hearing, effects volume and mute apply. */
    _play(npcId, sound, rec = null) {
        const w = win();
        const b = w.npcBehaviorManager?.getBehavior?.(npcId);
        const sprite = b?.sprite;
        if (!sprite) return 0;
        const visuals = this._officeVisuals();
        const scene = visuals.scene || this.scene;
        const carry = { scale: PHONE_SOUND_SCALE, reach: PHONE_REACH_TILES, openDoorLevel: PHONE_OPEN_DOOR_LEVEL };
        if (sound === 'muffled_buzz') {
            const playerRoom = w.currentPlayerRoom;
            const openDoor = openDoorHearing(b.roomId, playerRoom, w.rooms, w.gameScenario?.rooms?.[playerRoom]?.connections);
            const cutoff = muffledCutoff({ npcRoom: b.roomId, playerRoom,
                openDoor: joinedByOpenJoin(playerRoom, b.roomId) ? 1 : openDoor });
            return visuals.playAt('phone_vibrate', sprite.x, sprite.y, b.roomId, { npcId, sound, cutoff, rate: BUZZ_RATE },
                { channel: 'buzz', ...carry, synth: volume => this._muffled(scene, volume, cutoff) });
        }
        return visuals.playAt(sound, sprite.x, sprite.y, b.roomId, { npcId, sound },
            { channel: 'phone', ...carry, synth: volume => {
                // An own instance, so answering can stop the ring
                const snd = scene.sound.add?.(sound);
                if (!snd) { scene.sound.play(sound, { volume }); return true; }
                snd.once?.('complete', () => snd.destroy());
                snd.play({ volume });
                if (rec) rec.sound = snd;
                return true;
            } });
    }

    _stopSound(rec) {
        const snd = rec.sound;
        rec.sound = null;
        if (!snd) return;
        try { snd.stop(); snd.destroy(); } catch (e) { /* already gone */ }
    }

    /** One short, slowed, low-passed pulse of the player's phone_vibrate file. */
    _muffled(scene, volume, cutoff) {
        const ctx = scene?.sound?.context;
        const buffer = scene?.cache?.audio?.get?.('phone_vibrate');
        if (!ctx?.createBufferSource || !ctx.createBiquadFilter || !buffer || typeof buffer.duration !== 'number') {
            scene.sound.play('phone_vibrate', { volume: volume * 0.6, rate: BUZZ_RATE });   // HTML5 audio: no filter
            return true;
        }
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.playbackRate.value = BUZZ_RATE;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = cutoff;
        const gain = ctx.createGain();
        gain.gain.value = Math.max(0, Math.min(1, volume));
        src.connect(filter);
        filter.connect(gain);
        gain.connect(scene.sound.destination || ctx.destination);
        src.start();
        src.stop(ctx.currentTime + BUZZ_PULSE_S);
        return true;
    }
}

export function installNpcPhoneMoment(scene) {
    const w = win();
    if (!w.npcPhoneMoment) w.npcPhoneMoment = new NpcPhoneMoment(scene);
    const inst = w.npcPhoneMoment;
    if (scene && inst.hooked !== scene) {
        inst.endAll('scene');
        inst.scene = scene;
        inst.hooked = scene;
        inst._visuals = null;
        const tick = (time, delta) => { try { inst.update(delta); } catch (e) { /* never break a frame */ } };
        scene.events?.on?.('postupdate', tick);
        // scene.events outlives a restart, so the listener must go too
        scene.events?.once?.('shutdown', () => {
            scene.events.off?.('postupdate', tick);
            inst.endAll('scene');
            inst.hooked = null;
        });
    }
    return inst;
}
