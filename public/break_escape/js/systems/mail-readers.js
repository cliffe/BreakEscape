/**
 * People visibly read their email (PHONE_CALL_PLAN "Email reading", slice M1).
 *
 * A phish target with `inRoom: "<person NPC id>"` is seen reading what the
 * player sends: their phone buzzes, they read for up to 5 seconds on their own
 * desk computer or their phone, and any reply comes forward to the moment they
 * finish. A reply is only ever brought forward, never put back.
 *
 * An ordinary contact (`social.mailClient.contacts[]`) takes the same `inRoom` and
 * `readOn` (onSentToContact). A contact with no `inRoom` but a `targetId` takes that
 * phish target's link; with neither, nothing happens. Only what the player sends counts:
 * chasers, timed emails and `# send_email` are not read.
 *
 * An email sent while they are already reading gets its own buzz and read
 * afterwards, if there is still time before its reply is due. Nothing buzzes or
 * starts reading while the game menu has the game paused.
 *
 * Nothing here knows whether the email worked: onSent takes the target and the
 * message id (onSentToContact the contact, the id and the reply delay), and keeps
 * only the link, the reply time and the id. Nothing is
 * saved, so after a reload a waiting reply keeps its saved time.
 *
 * The person's state, the buzz, the hold, the pose and the bubble belong to the
 * shared phone moment (systems/npc-phone-moment.js, `window.npcPhoneMoment`:
 * stateOf, buzz, start, end). Without it this module does nothing and replies
 * arrive on today's timer.
 */

export const BUZZ_AFTER_CLOSE_MS = 1000;
export const BUZZ_AFTER_SEND_MS = 6000;
export const LEAD_MS = 1000;        // buzz, then this long before the read
export const BUZZ_SOUND = 'muffled_buzz';
export const READ_MS = 5000;
export const MIN_READ_MS = 3000;    // a shorter read is not shown
export const CHECK_MS = 250;        // the timer, which runs only while somebody has unread mail
export const BUSY_CHECK_MS = 1000;  // between looks at somebody due a buzz who cannot take it
export const NEAR_DESK_PX = 64;     // two tiles
const TILE = 32;
const TICK_SLACK_MS = 50;           // a timer tick this early still counts
const NO_END_EVENT_MS = 10000;      // forget a moment whose end was never heard

// 1 s after the mail app is closed, and no later than 6 s after the send
function buzzDueAt(sentAt, closedAt) {
    const latest = sentAt + BUZZ_AFTER_SEND_MS;
    return Number.isFinite(closedAt) ? Math.min(closedAt + BUZZ_AFTER_CLOSE_MS, latest) : latest;
}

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
    if (now < buzzDueAt(sentAt, closedAt)) return { action: 'wait' };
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
    if (world?.inChatWith?.(id)) return true;
    const mg = w.MinigameFramework?.currentMinigame;
    return !!mg && mg.npcId === id && w.currentConversationMinigameType === 'person-chat';
}

/**
 * What the shared stateOf can't be relied on for:
 * { state: 'free'|'busy'|'chat'|'gone', nearDesk, noPhone }.
 * 'chat' is a chat with the player, 'busy' a chase, a flight or a doorway, and
 * 'gone' a stopped mission. Knocked out, hostile, hidden, unloaded, desk-phone
 * calls and scripted holds come from npcPhoneMoment.stateOf.
 */
export function lookupPerson(npcId, w = typeof window !== 'undefined' ? window : {}) {
    const rec = w.npcManager?.getNPC?.(npcId) || null;
    const behaviour = w.npcBehaviorManager?.getBehavior?.(npcId) || null;
    const sprite = behaviour?.sprite || rec?._sprite || null;
    const needs = w.npcNeedsSystem?.states?.get?.(npcId) || null;
    const feet = sprite?.body?.center || sprite;
    let nearDesk = false;
    const deskId = typeof rec?.needsHome === 'string' ? rec.needsHome : null;
    const desk = deskId && feet ? ownDesk(w, deskId) : null;
    if (desk && !needs?.lockedOut?.has(deskId) && !w.npcNeedsSystem?._isOff?.(desk)
        && Math.hypot(desk.x - feet.x, desk.y - feet.y) <= NEAR_DESK_PX
        && (!behaviour?.roomId || behaviour.roomId === desk.roomId)
        && (w.npcSightOcclusion?.isClearBetween?.(feet, desk) ?? true)) {
        nearDesk = true;
    }

    let state = 'free';
    if (Number.isFinite(w.scenarioTimersStoppedSince?.())) state = 'gone';
    else if (inChat(w, npcId)) state = 'chat';
    else if (behaviour?.currentState === 'chase' || behaviour?.currentState === 'flee'
        || (feet && inDoorway(w, feet))) state = 'busy';
    return { state, nearDesk, noPhone: rec?.phone === false };
}

// ── the runtime ─────────────────────────────────────────────────────────────

export class MailReaders {
    /**
     * @param {Object} deps
     * @param {Object} deps.scheduler      the mail scheduler (replyDelayMs, hastenReplies)
     * @param {Object} [deps.phoneMoment]  { stateOf, buzz, start, end }; default window.npcPhoneMoment
     * @param {function(string):Object} [deps.lookup]  lookupPerson
     * @param {function():number} [deps.now]
     * @param {Object} [deps.dispatcher]   default window.eventDispatcher
     * @param {function():boolean} [deps.isPaused]  default: the game menu is open (ui/game-menu.js)
     * @param {Object} [deps.timers]  { setInterval, clearInterval } for the check; without them
     *                                the caller runs check() itself
     */
    constructor({ scheduler, phoneMoment = null, lookup = lookupPerson, now = () => Date.now(), dispatcher = null,
        timers = null,
        isPaused = () => typeof window !== 'undefined' && window.gameMenuOpen === true } = {}) {
        this.isPaused = isPaused;
        this.scheduler = scheduler;
        this._phoneMoment = phoneMoment;
        this._dispatcher = dispatcher;
        this.lookup = lookup;
        this.now = now;
        this.waiting = new Map();   // person id -> entry (entry.next: sent mid-read); in memory only
        this.timers = timers;
        this._timer = null;
    }

    _startTimer() {
        if (this._timer !== null || !this.timers) return;
        this._timer = this.timers.setInterval(() => this.check(), CHECK_MS);
    }

    stopTimer() {
        if (this._timer === null) return;
        this.timers.clearInterval(this._timer);
        this._timer = null;
    }

    get phoneMoment() {
        const m = this._phoneMoment || (typeof window !== 'undefined' ? window.npcPhoneMoment : null);
        return typeof m?.stateOf === 'function' ? m : null;
    }

    get dispatcher() {
        return this._dispatcher || (typeof window !== 'undefined' ? window.eventDispatcher : null) || null;
    }

    /** The player has sent `msgId` to `target`. Anything else passed in is ignored. */
    onSent({ target, msgId } = {}) {
        if (!target) return;
        // The same rule the reply job uses (the two kinds of target differ), worked out here
        // because an unopened send has no job and must look the same as one that has.
        this._sent(target, msgId, () => this.scheduler.replyDelayMs(typeof target.character === 'string' && target.character
            ? { character: target.character } : { targetId: target.id }));
    }

    /**
     * The player has sent `msgId` to an ordinary contact. `delayMs` is the delay the reply
     * job was given; omit it for a contact nobody answers.
     */
    onSentToContact({ contact, msgId, delayMs } = {}) {
        const link = this._contactLink(contact);
        if (!link) return;
        this._sent(link, msgId, () => {
            if (Number.isFinite(delayMs)) return delayMs;
            const own = contact.replyDelaySeconds;
            return Number.isFinite(own) && own >= 0 ? own * 1000 : this.scheduler.replyDelayMs({});
        });
    }

    // The contact's own inRoom, else that of the phish target it is also, so one person
    // always behaves the same
    _contactLink(contact) {
        if (!contact) return null;
        if (contact.inRoom) return contact;
        if (!contact.targetId) return null;
        const targets = this.scheduler?.scenario?.social?.phishTargets;
        const list = Array.isArray(targets) ? targets : Object.values(targets || {});
        return list.find(t => t?.id === contact.targetId) || null;
    }

    // link: { inRoom, readOn }. delayOf() is asked only when a new read is queued.
    _sent(link, msgId, delayOf) {
        const npcId = link.inRoom;
        if (typeof npcId !== 'string' || !npcId || !msgId || !this.phoneMoment) return;
        const pending = this.waiting.get(npcId);
        // A read already under way is not joined: later sends queue behind it, together
        const joins = pending?.reading ? pending.next : pending;
        if (joins) { joins.msgIds.push(msgId); return; }
        const sentAt = this.now();
        const entry = {
            msgIds: [msgId], sentAt, D: sentAt + delayOf(), closedAt: null,
            phoneOnly: link.readOn === 'phone', buzzed: null, reading: null
        };
        if (pending) pending.next = entry;
        else {
            this.waiting.set(npcId, entry);
            this._startTimer();
        }
    }

    onMailClosed() {
        const now = this.now();
        for (const first of this.waiting.values()) {
            for (let entry = first; entry; entry = entry.next) if (entry.closedAt === null) entry.closedAt = now;
        }
    }

    /** The timer's check, every CHECK_MS while anybody is waiting. */
    check() {
        if (this.isPaused()) return this._pause();
        for (const [npcId, entry] of [...this.waiting]) {
            try {
                if (entry.reading) this._watch(npcId, entry);
                else if (entry.buzzed) this._startRead(npcId, entry);
                else this._consider(npcId, entry);
            } catch (e) {
                console.warn('[mail-readers] check failed', e);
                this._drop(npcId, entry);
            }
        }
    }

    // Paused: no buzz, no read. A buzz not yet followed by its read is planned again
    // afterwards, and a running read (frozen with the scene) is not given up on.
    _pause() {
        const now = this.now();
        for (const entry of this.waiting.values()) {
            entry.buzzed = null;
            entry.nextLook = null;
            if (entry.reading) entry.reading.endsAt = Math.max(entry.reading.endsAt, now);
        }
    }

    // One person now: the shared module's state, plus what only this module checks
    _person(npcId) {
        const shared = this.phoneMoment?.stateOf(npcId)?.state;
        const own = this.lookup(npcId);
        let state = own.state;
        if (shared !== 'free' && shared !== 'busy') state = 'gone';
        else if (state === 'free') state = shared;
        return { ...own, state };
    }

    // No phone: only their own computer will do
    _stateToRead(person, entry) {
        if (person.state === 'free' && person.noPhone && (!person.nearDesk || entry.phoneOnly)) return 'busy';
        return person.state;
    }

    // Waiting: buzz once they are free and there is time left
    _consider(npcId, entry) {
        const moment = this.phoneMoment;
        if (!moment) return this._drop(npcId, entry);
        const now = this.now();
        if (now < buzzDueAt(entry.sentAt, entry.closedAt)) return;
        if (now < entry.nextLook - TICK_SLACK_MS) return;
        const person = this._person(npcId);
        const state = this._stateToRead(person, entry);
        const plan = planRead({
            D: entry.D, sentAt: entry.sentAt, closedAt: entry.closedAt,
            state,
            nearDesk: person.nearDesk, phoneOnly: entry.phoneOnly, now
        });
        if (plan.action === 'skip') return this._drop(npcId, entry);
        if (plan.action !== 'buzz') return this._lookLater(entry);
        moment.buzz(npcId, { sound: BUZZ_SOUND });
        entry.buzzed = { readAt: now + LEAD_MS, ms: plan.readMs };
    }

    _lookLater(entry) {
        entry.nextLook = this.now() + BUSY_CHECK_MS;
    }

    // A second after the buzz: read, or go back to waiting
    _startRead(npcId, entry) {
        const moment = this.phoneMoment;
        if (!moment) return this._drop(npcId, entry);
        const now = this.now();
        const { readAt, ms } = entry.buzzed;
        if (now < readAt - TICK_SLACK_MS) return;
        entry.buzzed = null;
        const person = this._person(npcId);
        if (this._stateToRead(person, entry) !== 'free') return this._lookLater(entry);

        const owner = `mail:${entry.msgIds[0]}`;
        const handle = moment.start(npcId, {
            kind: 'read', where: person.nearDesk && !entry.phoneOnly ? 'pc' : 'phone',
            ms, sound: null, owner
        });
        if (!handle || handle.refused) return this._lookLater(entry);   // back to waiting
        if (handle.offscreen) return this._drop(npcId, entry);
        const event = `npc_phone_moment_ended:${npcId}`;
        const heard = data => {
            if (data?.kind !== 'read' || data.owner !== owner) return;
            this._drop(npcId, entry);
            // 'done' only when the read ran its whole time; any other reason cut it short
            if (data.reason === 'done') for (const id of entry.msgIds) this.scheduler.hastenReplies(id, this.now());
        };
        entry.reading = { handle, endsAt: now + ms, event, heard };
        this.dispatcher?.on?.(event, heard);
    }

    // A chat, a knock-out, a stop and the like end the read quietly: nothing has moved yet.
    // stateOf says 'busy' while our own moment runs, so only its 'gone' states count here.
    _watch(npcId, entry) {
        const { state } = this._person(npcId);
        if (state === 'gone' || state === 'chat') {
            const { handle } = entry.reading;
            this._drop(npcId, entry);
            this.phoneMoment?.end?.(handle, state);
        } else if (this.now() > entry.reading.endsAt + NO_END_EVENT_MS) {
            this._drop(npcId, entry);
        }
    }

    _drop(npcId, entry) {
        if (entry.reading) this.dispatcher?.off?.(entry.reading.event, entry.reading.heard);
        if (this.waiting.get(npcId) !== entry) return;
        if (entry.next) this.waiting.set(npcId, entry.next);
        else this.waiting.delete(npcId);
        if (!this.waiting.size) this.stopTimer();
    }
}

/** Set window.mailReaders. Its timer starts with the first email to somebody here. */
export function installMailReaders(deps) {
    window.mailReaders?.stopTimer?.();
    const timers = {
        setInterval: (fn, ms) => setInterval(fn, ms),
        clearInterval: id => clearInterval(id)
    };
    const readers = new MailReaders({ timers, ...deps });
    window.mailReaders = readers;
    return readers;
}
