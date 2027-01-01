/**
 * Calling someone who is in the building: who can see the player, who picks up.
 *
 * A phone contact with `inRoom: "<person NPC id>"` is answered by that room NPC.
 * The result depends only on where the two are, what they can see and what the
 * person is doing. It never reads who they are, any global or past calls.
 *
 * Installs window.suspectCalls (contract shared with the phone UI):
 *   linked(contactId)               room NPC id, or null
 *   check(contactId)                at the Call press
 *   answersNow(contactId)           at the end of the dial
 *   onRinging(contactId)            starts the person's phone moment
 *   onConnected(contactId)          they have picked up
 *   release(contactId, reason)      ends the moment; safe to call twice
 *   takeLost(contactId)             true once if the person's moment was cut short during the open call
 *   onMessage(contactId)            judges a text and starts the read; { result, personId, handle? }
 * check and answersNow return { result: 'ok'|'seen'|'noAnswer'|'busy', personId, why }.
 * A contact with no `inRoom` is always 'ok' with personId null.
 *
 * The holding, sound and pose belong to window.npcPhoneMoment (npc-phone-moment.js).
 * Nothing here is saved.
 */
import { isInLineOfSight } from './npc-los.js';

/** Sight range for a call, about a room's width, when the NPC sets no `los.range`. World px. */
export const CALL_SIGHT_RANGE = 400;
export const CALL_SIGHT_ANGLE = 120;
/** How long a person takes to read a message. */
export const MESSAGE_READ_MS = 3000;

/** stateOf states in which the person cannot see the player. */
const BLIND = new Set(['ko', 'gone', 'offscreen']);
const RESULT_FOR = { free: 'ok', offscreen: 'ok', ko: 'noAnswer', gone: 'noAnswer', hostile: 'busy', busy: 'busy' };

/** contactId -> the moment handle this module started. In memory only. */
const held = new Map();
/** contactId -> the read moment of the last message, so a call can cut it short. */
const reading = new Map();
/** contactId -> { event, fn }: listening for the person's moment to end while the call is open. */
const watches = new Map();
/** Calls whose person was cut off (knocked out, led away...) and that the phone has yet to end. */
const lost = new Set();
/** Moment end reasons that end the call too. Any other ending is our own or an ordinary one. */
const CUTS_CALL = new Set(['ko', 'gone', 'hostile', 'scripted', 'unloaded']);

function unwatch(contactId) {
    const w = watches.get(contactId);
    if (!w) return;
    watches.delete(contactId);
    window.eventDispatcher?.off?.(w.event, w.fn);
}

function watch(contactId) {
    unwatch(contactId);
    const personId = linked(contactId);
    if (!personId || !held.has(contactId)) return;
    const event = `npc_phone_moment_ended:${personId}`;
    const fn = (data) => {
        if (data?.owner !== `call:${contactId}` || !CUTS_CALL.has(data.reason)) return;
        if (!held.has(contactId) || ours(contactId)) return; // not the hold of this call
        unwatch(contactId);
        lost.add(contactId);
        window.MinigameFramework?.currentMinigame?.endLostCall?.();
    };
    watches.set(contactId, { event, fn });
    window.eventDispatcher?.on?.(event, fn);
}

export function takeLost(contactId) {
    return lost.delete(contactId);
}

/** Our hold on this contact's person is still live. A moment can end by itself: drop that dead entry. */
function ours(contactId) {
    const handle = held.get(contactId);
    if (!handle) return false;
    if (window.npcPhoneMoment?.owns?.(handle) !== false) return true;
    held.delete(contactId);
    return false;
}

const record = (id) => window.npcManager?.getNPC?.(id) || null;
const spriteOf = (npc) => npc?._sprite || npc?.sprite || null;

/** True when the person's sprite is in the world now: room loaded and awake, not offstage. */
function present(npc) {
    if (!spriteOf(npc)) return false;
    if (window.roomDormancy?.isNpcDormant?.(npc.id) === true) return false;
    return window.npcOwnRooms?.isOffstage?.(npc.id) !== true;
}

/**
 * Can `person` see `player` from where both stand? Walls, closed doors and tall props block it;
 * darkness does not. `los.enabled: false` is forced on, or they would "see" everything.
 */
export function seenBy(person, player) {
    if (!person || !player || !present(person)) return false;
    return isInLineOfSight(person, player, sightSettings(person));
}

/** The cone `seenBy` tests, also what callee-sight-flash.js draws. */
export function sightSettings(person) {
    const los = person?.los || {};
    return {
        ...los,
        range: los.range ?? CALL_SIGHT_RANGE,
        angle: los.angle ?? CALL_SIGHT_ANGLE,
        enabled: true
    };
}

export function linked(contactId) {
    const contact = record(contactId);
    if (!contact || contact.npcType !== 'phone') return null;
    return typeof contact.inRoom === 'string' && contact.inRoom ? contact.inRoom : null;
}

/** The person's state from the phone moment, or what can be told without it. */
function stateOf(personId) {
    const moment = window.npcPhoneMoment;
    if (moment?.stateOf) return moment.stateOf(personId) || { state: 'free', why: null };
    const hostile = window.npcHostileSystem;
    if (hostile?.isNPCKO?.(personId)) return { state: 'ko', why: 'ko' };
    const npc = record(personId);
    if (!npc || !present(npc)) return { state: 'offscreen', why: 'offscreen' };
    if (spriteOf(npc).visible === false) return { state: 'gone', why: 'hidden' };
    if (hostile?.isNPCHostile?.(personId)) return { state: 'hostile', why: 'hostile' };
    return { state: 'free', why: null };
}

function judge(contactId) {
    const personId = linked(contactId);
    if (!personId) return { result: 'ok', personId: null, why: null };
    let { state, why } = stateOf(personId);
    // Our own moment reads as 'busy'; that is the ringing itself, not a reason to fail
    if (state === 'busy' && why === 'moment' && ours(contactId)) state = 'free';
    if (!BLIND.has(state) && seenBy(record(personId), window.player)) {
        return { result: 'seen', personId, why: 'seen' };
    }
    const result = RESULT_FOR[state] || 'ok';
    return { result, personId, why: state === 'free' ? null : (why || state) };
}

export function check(contactId) {
    if (linked(contactId)) {
        window.stopPlayerWalk?.(); // a tap-walk under way would carry on behind the phone
        release(contactId, 'newCall'); // one left from an earlier call must not read as this one
        endReading(contactId);         // still reading our text: they can be rung at once
    }
    return judge(contactId);
}

export function answersNow(contactId) {
    const answer = judge(contactId);
    if (answer.result !== 'ok') release(contactId, answer.result);
    return answer;
}

function startMoment(contactId, personId, sound) {
    const handle = window.npcPhoneMoment?.start?.(personId, {
        kind: 'call', ms: null, sound, owner: `call:${contactId}`, ringing: !!sound
    });
    if (handle && !handle.refused && !handle.offscreen) held.set(contactId, handle);
}

/** `willAnswer` false (the call's `when` doesn't hold): their phone only buzzes, with no hold. */
export function onRinging(contactId, { willAnswer = true } = {}) {
    const personId = linked(contactId);
    if (!personId || ours(contactId)) return;
    const { state } = stateOf(personId);
    if (state === 'free' && !willAnswer) window.npcPhoneMoment?.buzz?.(personId, { sound: 'muffled_buzz' });
    else if (state === 'free') startMoment(contactId, personId, 'phone_ringtone');
    // No hold: the phone rings beside someone out cold, and buzzes on someone busy
    else if (state === 'ko') window.npcPhoneMoment?.buzz?.(personId, { sound: 'phone_ringtone' });
    else if (state === 'busy') window.npcPhoneMoment?.buzz?.(personId, { sound: 'muffled_buzz' });
}

export function onConnected(contactId) {
    const personId = linked(contactId);
    if (!personId) return;
    // Picked up: the ringing stops and the hold stays
    if (ours(contactId)) window.npcPhoneMoment?.answered?.(held.get(contactId));
    // Their room may have loaded since the ring started
    else if (stateOf(personId).state === 'free') startMoment(contactId, personId, null);
    watch(contactId);
}

export function release(contactId, reason = 'ended') {
    unwatch(contactId);
    lost.delete(contactId);
    const handle = held.get(contactId);
    if (!handle) return;
    held.delete(contactId);
    window.npcPhoneMoment?.end?.(handle, reason);
}

function endReading(contactId) {
    const handle = reading.get(contactId);
    if (!handle) return;
    reading.delete(contactId);
    window.npcPhoneMoment?.end?.(handle, 'newCall'); // false if it has already ended
}

/** A text, judged as a call is. 'seen' and 'noAnswer' mean nothing is sent. */
export function onMessage(contactId) {
    if (linked(contactId)) window.stopPlayerWalk?.();
    const { result, personId } = judge(contactId);
    if (!personId || result === 'seen' || result === 'noAnswer') return { result, personId };
    if (result === 'busy') {
        window.npcPhoneMoment?.buzz?.(personId, { sound: 'muffled_buzz' });
        return { result, personId };
    }
    const handle = window.npcPhoneMoment?.start?.(personId, {
        kind: 'read', ms: MESSAGE_READ_MS, sound: 'muffled_buzz', owner: `message:${contactId}`
    });
    if (!handle || handle.refused || handle.offscreen) return { result, personId };
    reading.set(contactId, handle);
    return { result, personId, handle };
}

export function installSuspectCalls() {
    for (const id of [...watches.keys()]) unwatch(id);
    lost.clear();
    held.clear();
    reading.clear();
    window.suspectCalls = { linked, check, answersNow, onRinging, onConnected, release, onMessage, takeLost };
    return window.suspectCalls;
}
