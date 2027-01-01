/**
 * People visibly read their email (PHONE_CALL_PLAN "Email reading", slice M1).
 *
 * A phish target with `inRoom: "<person NPC id>"` is seen reading what the
 * player sends: their phone buzzes, they read for up to 5 seconds on their own
 * desk computer or their phone, and any reply comes forward to the moment they
 * finish. A reply is only ever brought forward, never put back.
 *
 * Nothing here knows whether the email worked: onSent takes the target and the
 * message id, and keeps only the link, the reply time and the id. Nothing is
 * saved, so after a reload a waiting reply keeps its saved time.
 *
 * The hold, pose, bubble and buzz belong to the shared phone moment
 * (systems/npc-phone-moment.js, `window.npcPhoneMoment`). Without it this
 * module does nothing and replies arrive on today's timer.
 */

export const BUZZ_AFTER_CLOSE_MS = 1000;
export const BUZZ_AFTER_SEND_MS = 6000;
export const LEAD_MS = 1000;        // buzz, then this long before the read
export const READ_MS = 5000;
export const MIN_READ_MS = 3000;    // a shorter read is not shown
export const CHECK_MS = 1000;
export const NEAR_DESK_PX = 64;     // two tiles
const TILE = 32;
const END_EARLY_SLACK_MS = 250;     // an end this close to the planned one counts as finished
const NO_END_EVENT_MS = 10000;      // forget a moment whose end was never heard

/**
 * What to do about one person who has unread mail, now.
 * @param {Object} a
 * @param {number} a.D        when the reply is due (wall clock ms)
 * @param {number} a.sentAt
 * @param {?number} a.closedAt when the mail app was closed after the send, or null
 * @param {string} a.state    'free', 'busy', 'chat'; anything else means they cannot read
 * @param {boolean} a.nearDesk at or near their own desk computer
 * @param {boolean} a.phoneOnly the target says readOn: "phone"
 * @param {number} a.now
 * @returns {{action: 'wait'} | {action: 'skip', reason: string} |
 *           {action: 'buzz', on: 'pc'|'phone', readMs: number}}
 */
export function planRead({ D, sentAt, closedAt = null, state, nearDesk = false, phoneOnly = false, now }) {
    const latest = sentAt + BUZZ_AFTER_SEND_MS;
    const buzzAt = Number.isFinite(closedAt) ? Math.min(closedAt + BUZZ_AFTER_CLOSE_MS, latest) : latest;
    if (now < buzzAt) return { action: 'wait' };
    if (state !== 'free' && state !== 'busy' && state !== 'chat') return { action: 'skip', reason: 'away' };
    const readMs = Math.min(READ_MS, D - now - LEAD_MS);
    if (!(readMs >= MIN_READ_MS)) return { action: 'skip', reason: 'too_late' };
    if (state !== 'free') return { action: 'wait' };
    return { action: 'buzz', on: nearDesk && !phoneOnly ? 'pc' : 'phone', readMs };
}

// ── looking a person up in the running game ─────────────────────────────────

const isDeskData = (sd) => !!sd && (sd.workstation === true || sd.locksScreenOnLeave !== undefined
    || sd.lockChance !== undefined || sd.lockType === 'login');

function ownDesk(w, id) {
    const fromNeeds = w.npcNeedsSystem?.world?.getObject?.(id);
    if (fromNeeds) return fromNeeds.desk && fromNeeds._sprite?.visible !== false ? fromNeeds : null;
    for (const [roomId, room] of Object.entries(w.rooms || {})) {
        for (const sp of Object.values(room?.objects || {})) {
            const sd = sp?.scenarioData;
            if (sd?.id !== id) continue;
            if (!isDeskData(sd) || sp.active === false || sp.visible === false) return null;
            const c = sp.getCenter ? sp.getCenter() : sp;
            return { id, roomId, x: c.x, y: c.y };
        }
    }
    return null;
}

function inDoorway(w, feet) {
    for (const room of Object.values(w.rooms || {})) {
        for (const d of room?.doorSprites || []) {
            if (d && Math.abs(d.x - feet.x) < TILE && Math.abs(d.y - feet.y) < TILE) return true;
        }
    }
    return false;
}

function inChat(w, id) {
    const world = w.npcNeedsSystem?.world;
    if (world?.inChatWith) return !!world.inChatWith(id);
    const mg = w.MinigameFramework?.currentMinigame;
    return !!mg && mg.npcId === id && w.currentConversationMinigameType === 'person-chat';
}

/**
 * One person now: { state: 'free'|'busy'|'chat'|'gone', nearDesk, noPhone, faceAt }.
 * 'gone' covers knocked out, left, hidden, hostile, a room that is not loaded,
 * and a stopped mission.
 */
export function lookupPerson(npcId, w = typeof window !== 'undefined' ? window : {}) {
    const gone = { state: 'gone', nearDesk: false, noPhone: false, faceAt: null };
    const rec = w.npcManager?.getNPC?.(npcId);
    if (!rec) return gone;
    const behaviour = w.npcBehaviorManager?.getBehavior?.(npcId) || null;
    const sprite = behaviour?.sprite || rec._sprite;
    if (!sprite || sprite.active === false || sprite.visible === false || !sprite.body?.enable) return gone;
    if (w.roomDormancy?.isNpcDormant?.(npcId) === true) return gone;
    if (w.npcHostileSystem?.isNPCKO?.(npcId) || w.npcHostileSystem?.isNPCHostile?.(npcId)) return gone;
    if (Number.isFinite(w.scenarioTimersStoppedSince?.())) return gone;

    const needs = w.npcNeedsSystem?.states?.get?.(npcId) || null;
    const feet = sprite.body.center || sprite;
    let nearDesk = false;
    let faceAt = null;
    const deskId = typeof rec.needsHome === 'string' ? rec.needsHome : null;
    const desk = deskId ? ownDesk(w, deskId) : null;
    if (desk && !needs?.lockedOut?.has(deskId) && !w.npcNeedsSystem?._isOff?.(desk)
        && Math.hypot(desk.x - feet.x, desk.y - feet.y) <= NEAR_DESK_PX
        && (!behaviour?.roomId || behaviour.roomId === desk.roomId)
        && (w.npcSightOcclusion?.isClearBetween?.(feet, desk) ?? true)) {
        nearDesk = true;
        faceAt = { x: desk.x, y: desk.y };
    }

    let state = 'free';
    if (inChat(w, npcId)) state = 'chat';
    else if (needs?.call || needs?.job?.phone || needs?.scriptSuspended || needs?.holdPending
        || behaviour?.currentState === 'chase' || behaviour?.currentState === 'flee'
        || inDoorway(w, feet)) state = 'busy';
    return { state, nearDesk, noPhone: rec.phone === false, faceAt };
}

// ── the runtime ─────────────────────────────────────────────────────────────

export class MailReaders {
    /**
     * @param {Object} deps
     * @param {Object} deps.scheduler      the mail scheduler (replyDelayMs, hastenReplies)
     * @param {Object} [deps.phoneMoment]  { start, end }; default window.npcPhoneMoment
     * @param {function(string):Object} [deps.lookup]  lookupPerson
     * @param {function():number} [deps.now]
     * @param {Object} [deps.dispatcher]   default window.eventDispatcher
     */
    constructor({ scheduler, phoneMoment = null, lookup = lookupPerson, now = () => Date.now(), dispatcher = null } = {}) {
        this.scheduler = scheduler;
        this._phoneMoment = phoneMoment;
        this._dispatcher = dispatcher;
        this.lookup = lookup;
        this.now = now;
        this.waiting = new Map();   // person id -> entry; in memory only
    }

    get phoneMoment() {
        return this._phoneMoment || (typeof window !== 'undefined' ? window.npcPhoneMoment : null) || null;
    }

    get dispatcher() {
        return this._dispatcher || (typeof window !== 'undefined' ? window.eventDispatcher : null) || null;
    }

    /** The player has sent `msgId` to `target`. Anything else passed in is ignored. */
    onSent({ target, msgId } = {}) {
        const npcId = target?.inRoom;
        if (typeof npcId !== 'string' || !npcId || !msgId || !this.phoneMoment) return;
        const pending = this.waiting.get(npcId);
        if (pending) { pending.msgIds.push(msgId); return; }
        const sentAt = this.now();
        // The same rule the reply job uses (the two kinds of target differ), worked out here
        // because an unopened send has no job and must look the same as one that has.
        const delay = this.scheduler.replyDelayMs(typeof target.character === 'string' && target.character
            ? { character: target.character } : { targetId: target.id });
        this.waiting.set(npcId, {
            msgIds: [msgId], sentAt, D: sentAt + delay, closedAt: null,
            phoneOnly: target.readOn === 'phone', reading: null
        });
    }

    onMailClosed() {
        const now = this.now();
        for (const entry of this.waiting.values()) if (entry.closedAt === null) entry.closedAt = now;
    }

    /** The one-second check. */
    check() {
        for (const [npcId, entry] of [...this.waiting]) {
            try {
                if (entry.reading) this._watch(npcId, entry);
                else this._consider(npcId, entry);
            } catch (e) {
                console.warn('[mail-readers] check failed', e);
                this._drop(npcId, entry);
            }
        }
    }

    _consider(npcId, entry) {
        const moment = this.phoneMoment;
        if (!moment) return this._drop(npcId, entry);
        const now = this.now();
        const person = this.lookup(npcId);
        let state = person.state;
        // No phone: only their own computer will do, so wait for them to be at it
        if (state === 'free' && person.noPhone && (!person.nearDesk || entry.phoneOnly)) state = 'busy';
        const plan = planRead({
            D: entry.D, sentAt: entry.sentAt, closedAt: entry.closedAt, state,
            nearDesk: person.nearDesk, phoneOnly: entry.phoneOnly, now
        });
        if (plan.action === 'skip') return this._drop(npcId, entry);
        if (plan.action !== 'buzz') return;

        const ms = LEAD_MS + plan.readMs;
        const owner = `mail:${entry.msgIds[0]}`;
        const handle = moment.start(npcId, {
            kind: 'read', ms, leadMs: LEAD_MS, sound: 'muffled_buzz', owner,
            screen: plan.on, faceAt: plan.on === 'pc' ? person.faceAt : null
        });
        if (!handle || handle.refused) return;          // try again next second
        if (handle.offscreen) return this._drop(npcId, entry);
        const event = `npc_phone_moment_ended:${npcId}`;
        const heard = data => {
            if (data?.owner && data.owner !== owner) return;
            const finished = this.now() >= entry.reading.endsAt - END_EARLY_SLACK_MS;
            this._drop(npcId, entry);
            if (finished) for (const id of entry.msgIds) this.scheduler.hastenReplies(id, this.now());
        };
        entry.reading = { handle, endsAt: now + ms, event, heard };
        this.dispatcher?.on?.(event, heard);
    }

    // A chat, a knock-out, a stop and the like end the read quietly: nothing has moved yet
    _watch(npcId, entry) {
        const { state } = this.lookup(npcId);
        if (state === 'gone' || state === 'chat') {
            const { handle } = entry.reading;
            this._drop(npcId, entry);
            this.phoneMoment?.end?.(handle);
        } else if (this.now() > entry.reading.endsAt + NO_END_EVENT_MS) {
            this._drop(npcId, entry);
        }
    }

    _drop(npcId, entry) {
        if (entry.reading) this.dispatcher?.off?.(entry.reading.event, entry.reading.heard);
        if (this.waiting.get(npcId) === entry) this.waiting.delete(npcId);
    }
}

let timer = null;

/** Set window.mailReaders and start the one-second check. */
export function installMailReaders(deps) {
    if (timer !== null) clearInterval(timer);
    const readers = new MailReaders(deps);
    window.mailReaders = readers;
    timer = setInterval(() => readers.check(), CHECK_MS);
    return readers;
}
