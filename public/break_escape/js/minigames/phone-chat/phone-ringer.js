/**
 * The ringer: a pure state machine for incoming phone calls (phone calls plan 2.2, 2.3).
 *
 * No imports, so node tests load it on its own. Every effect goes through an injected
 * adapter and every timer through an injected clock. The module holds the offer queue,
 * the pause rule and the behaviour of the rows of the 2.3 state table that A2a and A2b
 * (slice column "A2a/b") and A2c build. Rows built later (A3 phone-in-phone, A4 thread
 * rows and reload, A5 outgoing, A6 callbacks and voicemail) are marked as such below.
 *
 * Clock (all of it injected):
 *   { now(): ms, setTimeout(fn, ms): id, clearTimeout(id), defer?(fn) }
 *   `defer` runs a hook's re-check after the swap in progress (the adapter passes
 *   queueMicrotask); without it a hook re-checks at once.
 *
 * Adapter (every method optional; a missing predicate is false, a missing effect a no-op,
 * except openCall, which must exist for a call to open):
 *   Predicates (the world half; the ringer adds its own state to them)
 *     ringBlocked()      a conversation is open, a scripted scene is starting or open or
 *                        queued, the player is knocked out (A2b: any minigame or popup)
 *     openBlocked(info)  a minigame is open, the scripted-scene term, knocked out. `info` is
 *                        { second: true } at the check after the 500 ms open delay: that check
 *                        must ignore the queued-scripted-beat term, because the call is already
 *                        answered and a beat queued during the delay waits behind it (2.1 P4).
 *                        `playerAnswer: true` while an Answer given over a yielding minigame is
 *                        still owed (pressed, or a forced call's auto-answer): only then may a
 *                        minigame that yields to a call be closed for it. An Answer given while
 *                        no minigame yielded never carries it.
 *     conversationOpen() a conversation minigame is open or the scripted-scene term is true
 *     minigameOpen()     a non-conversation minigame is open
 *     minigameYields(npcId)  the open minigame is one that yields to a call right now
 *                        (yieldsToCall). Missing: false.
 *     minigameHoldsCall(npcId)  the open minigame holds an answered call (banner: Answer
 *                        puts them on hold). Missing: fall back to minigameOpen.
 *     knockedOut()       the player is knocked out
 *     isPaused()         the session overlay, pause menu, a hidden tab or a visible
 *                        [data-blocks-ring] screen (the title screen, the Mission Brief).
 *                        While it is true a ringing call shows showPill({ held: true }) in place
 *                        of the banner (nothing to press, nothing lost).
 *     lastHitAt()        clock time of the last hit on the player, or null (the DOM adapter
 *                        also gives null once the fight is won, so the holds below end then)
 *     outgoingActive()   an outgoing call is dialling or connected (A5)
 *     callMinigameOpen() the connected call's minigame is the open minigame and not ending
 *     openCallId()       the open minigame's params.ringerCall.id, or null
 *     phoneHost(npcId)   (A3, row 10) true when the player's own phone is open and is the
 *                        caller's phone: the call rings inside it (view.inPhone) and opens over
 *                        it. ringBlocked(npcId), openBlocked({ npcId, second? }) and
 *                        minigameOpen(npcId) then treat that phone as no obstacle. Any other
 *                        open phone-chat (a desk phone, a DM app) is a minigame (row 12).
 *     phoneMenuHold(npcId, answeredByPlayer) true when that host phone is on a different
 *                        contact and a choice menu is showing or a line is still typing: an
 *                        answered call waits (PHONE_MENU_HOLD_MS of unpaused time at most)
 *                        instead of taking over. When the player pressed Answer
 *                        (answeredByPlayer) a menu does not hold it: only a typing line or a
 *                        reply in flight does (view.typingOnly on the strip).
     *                        Once the player picks a reply, the wait ends when that reply finishes
     *                        typing, even if a new menu then appears. The in-phone panel then
     *                        collapses to a strip (view.menuHold) so the choices stay clickable.
 *   Effects
 *     openCall(offer, info)  start the call's phone-chat; returns falsy when it did not open.
 *                            info = { ringerCall: {id, direction, callback}, resume,
 *                            answerSeconds, isCallback }
 *     putAside(npcId)    close an open workstation popup (row 11) or the player's phone (row 10),
 *                        returning a descriptor, else null
 *     reopen(descriptor) reopen what the call displaced (row 25)
 *     dropDisplaced(descriptor)  a descriptor that will not come back (a hit before End, row 32, a
 *                        queued beat, the ending, giveUp, a second descriptor): the adapter owes the
 *                        thread's skipped conversation_closed for a phone (A3 R1 M1). A display popup it
 *                        carried is restored, or closed when called with { closing: true } (the ending)
 *     showBanner(view) / hideBanner()   the ringing banner (also called to refresh it)
 *     showPill(view) / hidePill()       the hold pill
 *     ringtone(on)       start or stop the looped ringtone
 *     vibrate()          one vibrate (the untilAnswered nudge)
 *     toast(text, opts)  a short notification; opts { action: { label, onPress }, staleIf } adds a button
 *     callBack(npcId)    the toast's Call back: open the phone on the contact's thread if closed, then dial the
 *                        pending callback; nothing when the phone cannot open or the callback is gone
 *     displayName(npcId) the contact's name as the player sees it now (its shownName until the story
 *                        names it), for the toast
 *     nameKey(npcId)     optional: null for a contact without shownName, else a short string that changes
 *                        when the story names the contact, so the banner and pill redraw (render keys)
 *     emit(name, data)   an engine event, name complete ("phone_call_missed:ceo")
 *     setGlobal(map)     apply a `setGlobalOnStart`
 *     savePendingCall(npcId, slot|null)   the contact's saved pendingCall (A4 persists it): one
 *                        slot per contact, { forced: [record, ...], live: record }: every forced
 *                        offer in play order plus the most live non-forced one (see syncSave),
 *                        or null when the contact has no offer
 *     onOutcome(kind, offer, extra)   a call's outcome, for the thread rows (A4). kind: declined,
 *                                     missed, rang_off, ended, dropped, no_answer.
 *     voicemail(offer, { quiet })   (A6) run the offer's voicemail knot into the contact's thread;
 *                        `quiet` (a reload) shows no toast
 *     callbackChanged(npcId)   (A6) the contact's callback was set or cleared: refresh the call
 *                        button, the missed row's button and an open contact list's marks
 *     owesCallBack(npcId)   (optional) false when the callback just left no longer applies (its
 *                        callbackWhen fails): no "Missed call" toast, whose button would do nothing
 *     missedOnScreen(npcId)   (optional) true when the caller's phone is open on its list or this
 *                        contact's thread: the "Missed call" toast is left out
 *     authoredCallCovers(npcId, knot)   (optional) true when the contact has a visible hand-made `call`
 *                        entry on this knot that applies now: a story call ended early then leaves
 *                        no engine callback, that entry's "Call" is the way back
 *
 * The trigger (the mapping's onceOnly flag, plan 2.7) is NOT persisted here. The owner is
 * npc-manager's _handleEventMapping (A2b), which sets triggered.persist before it calls
 * offer(): it holds the mapping key, the ringer does not; and restore() (a reload) must
 * never persist a trigger a second time.
 *
 * One clock: lastHitAt() must be on the same clock as clock.now() (pass performance.now and
 * stamp hits with it; player-damage-interrupt.js's Date.now stamp must be converted in the
 * adapter). A hit stamped ahead of now() is ignored, never counted as a hit for ever.
 *
 * Every adapter call is guarded: a throw is logged and counts as "returned nothing". A throw
 * from openCall is therefore a refusal (row 19). The ringer is re-entrant: an adapter effect
 * may call offer, answer, decline, callEnded or close synchronously.
 *
 * The end hook (A2b): minigame-manager passes the ending minigame to onMinigameEnded; the
 * adapter reads params.ringerCall.id, _endedByCall and _callFinished off it and calls
 * callEnded(npcId, { id, endedByCall, callFinished, noReopen, hungUpEarly }). hungUpEarly: the player ended the
 * call before its story knot finished (it leaves a Call back, see finishCall). noReopen (ending "Keep going", either
 * direction) drops the popup the call put aside instead of reopening it. The ringer ignores a report whose id
 * is not the call it opened. callEnded does its bookkeeping at once and defers its re-check
 * (and any reopen) through clock.defer, because the end hook runs mid-swap (row 32).
 * minigame-manager must call the hook from a `finally`, so a throwing onComplete cannot skip
 * it. As a backstop, an opened call whose callMinigameOpen() stays false for
 * CALL_GONE_AFTER_MS is treated as ended without an own-path flag (row 26 if forced, else row 32).
 */

export const RING_TIMEOUT_MS = 20000;
export const UNTIL_ANSWERED_NUDGE_MS = 10000;
export const AUTO_ANSWER_MS = 6000;
export const RERING_AFTER_LOAD_MS = 3000;
/** At most this many queued onceOnly offers per contact go into the save slot (synced state stays bounded). */
export const ONCE_SAVE_MAX = 8;
// A saved ringWhile string the server keeps (Game#clean_phone_call_record, PHONE_CALL_CONDITION_FORMAT and
// PHONE_CALL_CONDITION_MAX: keep these two in step with it). The value is never rendered, so angle brackets
// are allowed for the comparison grammar. A condition outside this is not saved: the ring takes main's
// missed-on-reload path, because the server would strip the condition and the ring would re-ring for ever.
export const RING_CONDITION_MAX = 400;
export const RING_CONDITION_FORMAT = /^[A-Za-z0-9_$.!&|=<>'" ()-]+$/;
/** R3 m1: once callbacks kept per contact (the head one included). */
export const CALLBACK_ONCE_MAX = 8;
/** Knots per contact whose cut attempts are kept for an authored Call (the server keeps as many, MAX_PHONE_CUT_KNOTS). */
export const CUT_KNOTS_MAX = 4;
export const HIT_QUIET_MS = 4000;
/** The hit-cut latch (noteHitCut) counts for a call end this soon after it was set; a stale one is ignored. */
export const HIT_CUT_MS = 1000;
export const HOLD_MAX_MS = 90000;
/** Sweep item 9: the longest a queued or ringing offer is held by an active tutorial step, in unpaused time. */
export const TUTORIAL_HOLD_MS = 20000;
/** Longest an answered call waits while the player's phone is mid-choice or still typing on another contact, in unpaused time. */
export const PHONE_MENU_HOLD_MS = 20000;
export const DIAL_MS = 2500;
export const RING_OUT_MS = 6000;
export const SCRIPTED_CALL_START_MS = 500;
/** After startMinigame refused a call, the tick waits this long before trying again (a hook retries at once). */
export const RETRY_OPEN_MS = 2000;
/** How often the backstop tick re-checks and advances the timers. */
export const TICK_MS = 250;
/** Longest span advance() credits to one step. A longer gap (hidden-tab timer throttling, sleep, a clock change) is dropped as paused time. */
export const MAX_ADVANCE_MS = 4 * TICK_MS;
/** A refused open is given up on after this many refusals and this long since the first (row 19, M3). */
export const MAX_OPEN_REFUSALS = 5;
export const GIVE_UP_AFTER_MS = 4 * RETRY_OPEN_MS;
/** A call that has opened, but whose minigame the adapter has reported gone for this long with no end report, is treated as ended (M2 backstop). */
export const CALL_GONE_AFTER_MS = 6 * TICK_MS;

const DEFAULT_VARS = Object.freeze({ call_answer_seconds: 0, call_is_callback: false });

export function createPhoneRinger({ adapter, clock } = {}) {
    const a = adapter || {};
    const c = clock || {};
    const call = (name, ...args) => {
        if (typeof a[name] !== 'function') return undefined;
        try {
            return a[name](...args);
        } catch (err) {
            if (typeof console !== 'undefined' && console.error) console.error(`phone-ringer: adapter.${name} threw`, err);
            return undefined;
        }
    };
    const now = () => c.now();

    let closed = false;
    /** A3 R1 m5: an ending's conclude is pending. Nothing starts ringing or opens; offers stay as they are and the tick runs. */
    let suspended = false;
    /** Descriptors whose call ended during a suspension (A3 R2 n1), waiting for the server's answer. */
    let keptDisplaced = [];
    /** The one offer that is ringing, held or connected, or null. */
    let active = null;
    /** Offers in `queued` state, first in first out. */
    let queue = [];
    /** { id, npcId, answerSeconds, isCallback } from just before startMinigame to the call's end (2.11). */
    let connecting = null;
    /**
     * Pending callbacks, one per contact (A6, plan 2.6): { knot, callLabel, once?, callbackWhen? }. What a missed call
     * leaves when onMissed is "callback". The ringer owns them so every slot it saves carries them
     * (A4 R2 n5) and a reload hands them back through restoreCallback.
     */
    const callbacks = new Map();
    /** How many earlier call ids a callback remembers (a call hung up and called back again and again). */
    const ATTEMPTS_KEPT = 8;
    /** The shape of a call id (call-<nonce>-<n>); the server keeps the same (PHONE_CALL_ATTEMPT_FORMAT). */
    const CALL_ATTEMPT_FORMAT = /^[A-Za-z0-9_-]{1,32}$/;
    /**
     * R3 m1: once callbacks queued behind the head one, per contact, earliest first: { knot, callLabel, once, callbackWhen? }.
     * Only ever holds entries while the head in `callbacks` is a once callback (a repeatable one never displaces
     * a once one). Head plus these stay within CALLBACK_ONCE_MAX. Dialling or clearing the head promotes the next.
     */
    const onceMore = new Map();
    /**
     * Cut attempts with no callback to carry them: npcId -> Map(knot -> call ids), oldest knot first. A story
     * call cut short whose way back is a visible authored `call` entry on its knot (authoredCallCovers) leaves
     * no callback, so its ids wait here for that entry's dial, which then replaces the cut rows as a Call back
     * would. Saved in the slot as `cutAttempts`; cleared when a call on the knot is heard to its end.
     */
    const cutAttempts = new Map();
    // A voicemail that has not run yet (held behind the contact's open thread, or loading): npcId -> [{ knot, withheld }].
    // Saved in the slot as a missed call that owes a voicemail, so a reload still delivers it (A6 R1 M1).
    const voicemails = new Map();
    let callSeq = 0;
    // Call ids repeat after a reload if they are only a counter: rows a finished call tagged "call-1" would
    // match a new call-1 on the same knot, and a replay would remove them (R2 m1). The nonce is made once
    // per ringer, so ids are unique per page load: "call-<nonce>-<n>" (well inside the server's 32 characters).
    const callNonce = Math.floor(Math.random() * 36 ** 4).toString(36).padStart(4, '0');
    let lastAdvance = c.now ? c.now() : 0;
    let tickId = null;
    let running = false;
    let again = false;
    let ui = { kind: null, key: null };
    let ringtoneOn = false;

    // ---- small helpers -------------------------------------------------------------

    // Set by noteHitCut just before the damage close ends a ringer call (player-damage-interrupt.js)
    let hitCutAt = null;
    function noteHitCut() { hitCutAt = now(); }

    const isPaused = () => !!call('isPaused');
    const hitWithin = (ms) => {
        const t = call('lastHitAt');
        if (typeof t !== 'number') return false;
        // A timestamp ahead of the clock (another clock, a clock change) is not a hit (R2 m3).
        const d = now() - t;
        return d >= 0 && d < ms;
    };

    /** The world's half of "a call may not open now" (2.2): the adapter and the hit quiet time. */
    function worldOpenBlocked(second, npcId, playerAnswer) {
        // `npcId` (A3): which contact is calling, so the adapter can tell the player's own phone
        // (the call opens over it, row 10) from a desk phone or a DM app (a minigame, row 12).
        // `playerAnswer`: an Answer given over a yielding minigame is still owed (o.answerOwed), so
        // that minigame may close for it. Any other held call waits for the minigame to close.
        const info = {};
        if (second) info.second = true;
        if (npcId) info.npcId = npcId;
        if (playerAnswer) info.playerAnswer = true;
        return !!call('openBlocked', Object.keys(info).length ? info : undefined) || hitWithin(HIT_QUIET_MS);
    }

    /** Everything that stops a call opening, the ringer's own state included (2.2). */
    function openBlocked() {
        return closed || suspended || worldOpenBlocked(false);
    }

    /** The check the ringer itself uses before it opens: also holds while paused (the pause menu is no minigame). */
    function cannotOpenNow(second, npcId, playerAnswer) {
        return suspended || isPaused() || worldOpenBlocked(second, npcId, playerAnswer);
    }

    /** Everything that stops an offer starting to ring (2.2). */
    function ringBlocked() {
        if (closed || suspended) return true;
        if (active) return true;
        if (call('outgoingActive')) return true;
        return !!call('ringBlocked', queue[0] && queue[0].npcId);
    }

    /**
     * Sweep item 9: should this offer still be held by the tutorial? Full hold while the opening
     * accept/skip modal is up (no timer runs). While a step panel shows, hold for at most
     * TUTORIAL_HOLD_MS of unpaused time from when the offer first met the step, or until the step
     * completes (its token changes) or the tutorial ends (no step), whichever first. advance() accrues
     * the unpaused time while `tutHolding` is set. Forced calls follow the same rule.
     */
    function tutorialHold(o) {
        if (call('tutorialPromptOpen') === true) { o.tutHolding = false; return true; }
        const step = call('tutorialStep');
        const hasStep = step !== null && step !== undefined && step !== false;
        if (!hasStep) { o.tutStep = undefined; o.tutHoldMs = 0; o.tutHolding = false; return false; }
        if (o.tutStep === undefined) o.tutStep = step;          // anchor on the first active step met
        if (step !== o.tutStep) { o.tutHolding = false; return false; }   // the step completed: ring
        if (o.tutHoldMs >= TUTORIAL_HOLD_MS) { o.tutHolding = false; return false; }   // 20 s up: ring
        o.tutHolding = true;
        return true;
    }

    /**
     * The host phone is on another contact and mid-choice or still typing (a call the player
     * answered waits for typing only). Hold an answered call for at most PHONE_MENU_HOLD_MS of unpaused time, then open even if the menu is still up.
     * After the player picks a reply, the adapter drops the hold once that reply has typed, even
     * if a new menu is showing. The call still rings (in-phone panel); this only delays opening.
     */
    function phoneMenuHold(o) {
        if (!o) return false;
        if (o.menuHoldMs >= PHONE_MENU_HOLD_MS) { o.menuHolding = false; return false; }
        if (call('phoneMenuHold', o.npcId, !!o.answeredByPlayer) !== true) { o.menuHolding = false; return false; }
        o.menuHolding = true;
        return true;
    }

    function pillShowing(o) {
        return !!o && o.state === 'held' && !!call('minigameOpen', o.npcId)
            && !call('conversationOpen') && !call('knockedOut');
    }

    /**
     * A3 R1 m3, m4: an answered call on the player's own phone that has not opened yet (held, or
     * connected and waiting out SCRIPTED_CALL_START_MS). The phone is still the open minigame, so
     * the panel stays up in a "Connecting" state rather than leaving a live phone with no call on it.
     * While a menu hold is (or was) in force, view.menuHold asks the phone to collapse that panel.
     */
    function connectingInPhone(o) {
        return !!o && (o.state === 'held' || (o.state === 'connected' && !o.opened))
            && !!call('phoneHost', o.npcId);
    }

    function record(o) {
        // A non-forced ringWhile ring nobody has picked up is saved as one to ring again, not to miss: a reload
        // re-queues it (npc-manager liveQueuedOnce) and the run loop drops it quietly once ringWhile is false.
        const ringAgain = !o.keep && typeof o.ringCondition === 'string' && o.ringCondition.length <= RING_CONDITION_MAX
            && RING_CONDITION_FORMAT.test(o.ringCondition) && ['ringing', 'queued'].includes(o.saveAs || o.state);
        return {
            knot: o.knot,
            state: ringAgain ? 'queued' : (o.saveAs || o.state),
            // Only for the ring-again case: a forced, held, connected or missed record keeps main's shape, so a
            // reload never gives it a condition that could drop it quietly (a hit-held call is restored as non-forced)
            ringCondition: ringAgain ? o.ringCondition : undefined,
            // { name: { wrote, prev } } plain data, so a quiet drop after the reload puts the mapping's latch
            // back as it does without one. Only for a ring saved to ring again; a ring that is missed on
            // load keeps its latch, as today. An unset prev comes back as null after a reload, which every
            // condition reads the same as undefined. A setGlobal that writes null, or a string over 200
            // characters, loses its entry at the server (clean_phone_ring_restore), so its latch is not restored.
            ringSetGlobalRestore: ringAgain && o.ringSetGlobalRestore ? o.ringSetGlobalRestore : undefined,
            disableClose: o.disableClose,
            resume: o.resume,
            onMissed: o.onMissed,
            // Written only for the opt-out, so a default offer's save is unchanged
            onHangUp: o.onHangUp === 'none' ? 'none' : undefined,
            voicemailKnot: o.voicemailKnot,
            withheld: o.withheld,
            untilAnswered: o.untilAnswered,
            callLabel: o.callLabel,
            opening: o.opening,   // kept on the saved record; no runtime reader since hasOpeningOffer went
            answerSeconds: o.answerSeconds,
            once: o.once || undefined,
            // A repeatable that never rang: a reload keeps it queued (npc-manager liveQueuedOnce) instead of missing it.
            // For a ringAgain repeatable, fresh likewise means "re-queue on load, do not miss".
            fresh: (!o.once && !o.started && o.state === 'queued') || (ringAgain && !o.once) ? true : undefined,
            // A call that never rang has not applied this yet; a restored one must (R5 M2).
            setGlobalOnStart: o.started ? undefined : o.setGlobalOnStart || undefined,
            // A call on the line (row 27 after a reload): its id, after any cut attempts it replays, so the
            // reload's Missed row is tagged and the callback it leaves folds it (call-log proof F4)
            attempts: connectedAttempts(o),
        };
    }
    function connectedAttempts(o) {
        if (o !== active || o.state !== 'connected' || !connecting || connecting.npcId !== o.npcId) return undefined;
        return [...(o.attempts || []), connecting.id].slice(-ATTEMPTS_KEPT);
    }
    /** Higher is more live. A connected call (or a forced one waiting to re-ring) outranks the rest. */
    // A forced call that has been connected (o.keep, R3 M1) outranks everything, a connected
    // non-forced call included, so a restored one keeps the save slot (R3 m1).
    const rank = (o) => (o.keep ? 4 : (o.state === 'connected' || o.saveAs === 'connected') ? 3
        : (o.state === 'ringing' || o.state === 'held') ? 2 : 1);

    /**
     * One saved slot per contact (2.7). R5 M2: the slot is
     *   { forced: [record, ...], live: record, queuedOnce: [record, ...] }
     * `forced` holds every forced (`keep`) offer of the contact in play order (the active one,
     * then the queue), so nothing is lost across a reload with two forced calls queued. `live` is
     * the contact's single most live non-forced offer (connected, then ringing or held, then
     * queued) and is left out when there is none. A non-forced ringWhile ring that is ringing or queued is saved
     * as queued with `ringCondition` (its ringWhile string) and, when the mapping has a setGlobal,
     * `ringSetGlobalRestore` ({ name: { wrote, prev } }), so a reload rings it again and a quiet drop puts the
     * latch back. `queuedOnce` holds the contact's other non-forced
     * onceOnly offers (a second one waiting behind the first, row 4), in play order and capped at
     * ONCE_SAVE_MAX: their trigger is already persisted, so a reload must not lose them; an old save
     * without it loads as before. The whole slot is null when the contact has
     * no offer. Plain JSON. restore() re-queues the forced entries; A4 turns `live` into a
     * missed call; restoreQueuedOnce() rings the `queuedOnce` entries again, in order.
     */
    /**
     * The callback record of a connected Call back dial, saved as the callback it came from until its
     * story finishes (a reload mid-call then brings back one quiet Call back, not a stranded story). Null
     * before the connect (`callbacks` still holds it), after the story is done, and for any other call.
     * Its attempts carry this call's id, so the replay of the callback removes this call's rows.
     */
    function inFlightCallback(npcId) {
        const o = active;
        if (!o || o.npcId !== npcId || o.direction !== 'outgoing' || !o.callbackDial
            || !o.connectedAt || o.storyDone || !connecting || connecting.npcId !== npcId) return null;
        return {
            knot: o.knot, callLabel: o.callLabel, once: o.once === true,
            attempts: [...(o.attempts || []), connecting.id].slice(-ATTEMPTS_KEPT),
        };
    }
    function syncSave(npcId) {
        const mine = [];
        // An outgoing call is the player's own and never saved: a reload mid-call is no missed call (A5)
        // (a connected Call back is saved as the callback it came from, see inFlightCallback, until it finishes)
        // Nor is an answered call whose story is done: it is only open for its read beat (callStoryDone)
        if (active && active.npcId === npcId && active.direction !== 'outgoing' && !active.storyDone) mine.push(active);
        for (const q of queue) if (q.npcId === npcId) mine.push(q);
        const forced = mine.filter((o) => o.keep);
        const vms = voicemails.get(npcId) || [];
        let best = null;
        for (const o of mine) if (!o.keep && (!best || rank(o) > rank(best))) best = o;
        let slot = null;
        // The in-flight callback first, then the callbacks held in memory, one record per knot
        const cbList = [];
        for (const r of [inFlightCallback(npcId), callbacks.get(npcId), ...(onceMore.get(npcId) || [])]) {
            // (the knot de-dup guards a same-knot setCallback made during the call)
            if (r && !cbList.some((x) => x.knot === r.knot)) cbList.push(r);
        }
        const cb = cbList[0];
        const cuts = [...(cutAttempts.get(npcId) || new Map())].map(([knot, ids]) => ({ knot, attempts: [...ids] }));
        if (forced.length || best || cb || vms.length || cuts.length) {
            slot = { forced: forced.map(record) };
            if (best) slot.live = record(best);
            // Every queued, never-rung, non-forced offer behind the best one, once or repeatable, in play order
            // (R3: a repeatable behind a ringing once call was lost on reload). The field keeps its old name.
            const queuedMore = mine.filter((o) => !o.keep && o !== best
                && (o.once || (!o.started && o.state === 'queued'))
                && !(o === active && o.state === 'connected'));
            if (queuedMore.length) slot.queuedOnce = queuedMore.slice(0, ONCE_SAVE_MAX).map(record);
            // Every voicemail still to run, in arrival order, beside whatever else the contact has (A6 R2 M1).
            if (vms.length) slot.voicemails = vms.map((v) => ({ knot: v.knot, withheld: v.withheld || undefined }));
            // A pending callback is saved as a live record with state "missed" (2.7) when it is alone. With
            // a live offer or a held voicemail it is saved beside them as `callback` (A6 R2 M1); a reload
            // turns the offer into its own outcome (row 7 and 27) and hands the callback back.
            if (cb) {
                const rec = { knot: cb.knot, state: 'missed', onMissed: 'callback', callLabel: cb.callLabel || undefined, once: cb.once || undefined, attempts: cb.attempts || undefined };
                if (best || vms.length) slot.callback = rec; else slot.live = rec;
                // R3 m1: the later once callbacks, rebuilt each save and capped; an old save has none
                const more = cbList.slice(1, CALLBACK_ONCE_MAX);
                // always once: a repeatable callback behind a once in-flight call has no route (a repeatable for a contact on the line is not stored), so every later one came from onceMore
                if (more.length) slot.callbackMore = more.map((m) => ({ knot: m.knot, callLabel: m.callLabel || undefined, once: true, attempts: m.attempts || undefined }));
            }
            // Never a call: a slot holding only these is { forced: [], cutAttempts }, which a reload reads as no
            // missed call (npc-manager's _resumePendingCall finds no live record) and hands back to restoreCutAttempts
            if (cuts.length) slot.cutAttempts = cuts;
        }
        call('savePendingCall', npcId, slot);
    }
    const save = (o) => syncSave(o.npcId);

    function eventData(o, extra) {
        return { npcId: o.npcId, knot: o.knot, ...(extra || {}) };
    }

    function ringtone(on) {
        if (on === ringtoneOn) return;
        ringtoneOn = on;
        call('ringtone', on);
    }

    // ---- time ----------------------------------------------------------------------

    /** Bring the unpaused timers up to date. Runs first in every entry point. */
    function advance() {
        const t = now();
        const dt = t - lastAdvance;
        lastAdvance = t;
        if (dt <= 0 || dt > MAX_ADVANCE_MS || isPaused()) return;
        if (active) {
            // An unforced call does not run out while its banner is hidden behind a panel or popup
            // (hud-lanes placeRingLayer): it comes back on close with the time it had left.
            if (active.state === 'ringing') {
                if (active.disableClose || !call('ringHidden', active.npcId)) active.ringMs += dt;
            }
            else if (active.state === 'held' && (pillShowing(active) || connectingInPhone(active))) active.holdMs += dt;
            // Menu-hold budget: only while the call is actually waiting on the menu.
            // Combat, a knock-out or pause (cannotOpenNow) must not spend it.
            if (active.menuHolding) {
                const menuWait = active.state === 'held' || (active.state === 'connected' && !active.opened);
                if (!menuWait || cannotOpenNow(active.state === 'connected', active.npcId)) {
                    active.menuHolding = false;
                } else {
                    active.menuHoldMs += dt;
                }
            }
        }
        // Sweep item 9: a queued head (or a ringing offer requeued behind the tutorial step) accrues its
        // tutorial-hold time while runOnce says it is holding. Only one offer holds at a time.
        const held = (!active ? queue[0] : (active.state === 'ringing' ? active : null));
        if (held && held.tutHolding) held.tutHoldMs += dt;
    }

    function ensureTick() {
        if (tickId !== null || (closed && !active)) return;
        if (!active && queue.length === 0) return;
        tickId = c.setTimeout(() => {
            tickId = null;
            try {
                advance();
                run();
            } finally {
                ensureTick();
            }
        }, TICK_MS);
    }

    // ---- rendering -----------------------------------------------------------------

    function view(o, extra) {
        return {
            npcId: o.npcId,
            knot: o.knot,
            callLabel: o.callLabel,
            withheld: o.withheld,
            forced: o.disableClose,
            untilAnswered: o.untilAnswered,
            ...(extra || {}),
        };
    }

    /**
     * The queue head is a ring that is due and still blocked: sent back by row 23 or 24, or one that
     * fell due while a conversation was already open (it never rang, so `waiting` was never set and
     * the player saw nothing until the chat closed). A ring still inside its own delay is not owed yet.
     */
    function waitingBehindBlock() {
        const head = queue[0];
        if (!head || closed || suspended || now() < head.notBefore || !call('ringBlocked', head.npcId)) return false;
        // A ring whose ringWhile condition has gone false (or a forced recheckOnStart one) is about to be
        // dropped quietly: the pill must not promise a call that will not ring. Read-only here.
        if (ringStale(head)) return false;
        if (head.disableClose && head.recheckOnStart && head.ringCondition
            && call('ringConditionHolds', head.ringCondition) === false) return false;
        return true;
    }

    /**
     * The queue head is a call the player should know is waiting but that neither rings nor is blocked
     * (waitingBehindBlock covers that): a restored call counting down its RERING_AFTER_LOAD_MS, or a due
     * one held under a paused screen or the tutorial's opening prompt (which holds the ring for as long as
     * it stays up). Read-only, so it asks tutorialPromptOpen and never tutorialHold, which counts time. The
     * short hold under a tutorial step gets no pill: the step panel's own buttons are where it would sit.
     */
    function heldInQueue() {
        const head = queue[0];
        if (!head || closed || suspended || ringStale(head)) return false;
        if (head.disableClose && head.recheckOnStart && head.ringCondition
            && call('ringConditionHolds', head.ringCondition) === false) return false;
        return !!head.restored || (now() >= head.notBefore && (isPaused() || call('tutorialPromptOpen') === true));
    }

    function render() {
        const o = active;
        let want = null;
        if (o && o.state === 'ringing') {
            // Banner text follows whether Answer holds the call. A minigame that yields to the
            // call is still "open" for the pill and ringHidden; the banner stays plain.
            // Missing minigameHoldsCall falls back to minigameOpen (older adapters).
            const over = typeof a.minigameHoldsCall === 'function'
                ? !!call('minigameHoldsCall', o.npcId)
                : !!call('minigameOpen', o.npcId);
            // A3: the call rings inside the player's own phone when it is open (row 10)
            const inPhone = !!call('phoneHost', o.npcId);
            if (isPaused()) {
                // A screen the player cannot see past (a modal, the pause menu, a lock pane) is up: Answer
                // cannot be pressed, so a button-less pill says a call is waiting. The ring itself is
                // frozen (advance, the ringtone and the auto-answer all follow isPaused()).
                want = { kind: 'pill', key: `h:${o.npcId}:${o.knot}${nameKeyPart(o.npcId)}`, v: view(o, { held: true, canHangUp: false }) };
            } else {
                want = { kind: 'banner', key: `b:${o.npcId}:${o.knot}:${over}:${inPhone}${nameKeyPart(o.npcId)}`, v: view(o, { overMinigame: over, inPhone }) };
            }
        } else if (connectingInPhone(o)) {
            // Menu hold: keep the strip up from Answer until the call opens (menuHoldMs stays
            // after the menu clears, so the Connecting panel does not cover the thread again).
            const menuHold = !!(o.menuHolding || o.menuHoldMs);
            want = { kind: 'banner', key: `c:${o.npcId}:${o.knot}:${o.state}:${menuHold ? 1 : 0}${nameKeyPart(o.npcId)}`,
                v: view(o, { overMinigame: false, inPhone: true, connecting: true, menuHold,
                    typingOnly: !!o.answeredByPlayer,
                    canHangUp: o.state === 'held' && !o.disableClose }) };
        } else if (o && pillShowing(o)) {
            // R3 m2: an owed Answer opens by itself once the hit quiet or pause ends; the pill says so
            const owed = !!o.answerOwed;
            want = { kind: 'pill', key: `p:${o.npcId}:${o.knot}:${owed}${nameKeyPart(o.npcId)}`, v: view(o, { canHangUp: !o.disableClose, owed }) };
        } else if (!o && waitingBehindBlock()) {
            // A ring sent back behind a conversation, a fight or a knock-out (rows 23, 24) is still owed:
            // the same pill look says so, with no buttons, until it rings again or goes.
            const head = queue[0];
            // (under a paused screen too, e.g. the KO screen: then it is lifted above it, as a held pill)
            const paused = isPaused();
            want = { kind: 'pill', key: `w:${head.npcId}:${head.knot}${paused ? ':held' : ''}${nameKeyPart(head.npcId)}`,
                v: view(head, paused ? { held: true, canHangUp: false } : { waiting: true, canHangUp: false }) };
        } else if (!o && heldInQueue()) {
            // A restored call (a reload) or a due call under a paused screen: the same pill, held when the
            // player cannot see the game. Keyed on the pause so it redraws when that changes.
            const head = queue[0];
            const paused = isPaused();
            want = { kind: 'pill', key: `q:${head.npcId}:${head.knot}:${paused}${nameKeyPart(head.npcId)}`,
                v: view(head, paused ? { held: true, canHangUp: false } : { waiting: true, canHangUp: false }) };
        }
        // ui is updated before the adapter is called, so a re-entrant render sees the new state.
        const prev = ui;
        if (!want) {
            // The call left the pill, so a later return is a new wait and buzzes again.
            ui = { kind: null, key: null };
            if (prev.kind === 'banner') call('hideBanner');
            else if (prev.kind === 'pill') call('hidePill');
        } else if (want.key !== prev.key) {
            // One buzz per call, at the first waiting pill. `buzzed` is the call that has buzzed, carried
            // across held, waiting, owed and banner redraws of the same call. A held pill never buzzes and
            // does not count as the buzz. A restored call buzzes on the first render after a reload; the
            // browser may mute that until the player has made a gesture.
            const callKey = `${want.v.npcId}:${want.v.knot}`;
            let buzzed = prev.buzzed === callKey ? callKey : null;
            if (want.v.waiting && buzzed !== callKey) {
                want.v.buzz = true;
                buzzed = callKey;
            }
            ui = { kind: want.kind, key: want.key, call: callKey, buzzed };
            if (prev.kind && prev.kind !== want.kind) call(prev.kind === 'banner' ? 'hideBanner' : 'hidePill');
            call(want.kind === 'banner' ? 'showBanner' : 'showPill', want.v);
        }
        // Ringtone: loops while ringing and not paused; an untilAnswered call stops looping
        // after RING_TIMEOUT_MS (its nudges are vibrations, run()).
        const loud = !!o && o.state === 'ringing' && !isPaused()
            && !(o.untilAnswered && o.ringMs >= RING_TIMEOUT_MS);
        ringtone(loud);
    }

    // ---- the state machine ---------------------------------------------------------

    function startRinging(o) {
        o.state = 'ringing';
        o.waiting = false;
        o.answeredByPlayer = false;
        active = o;
        if (o.rering) {
            // Row 26: a forced call rings again after a hit; answerSeconds is kept.
            o.rering = false;
            o.ringMs = 0;
            o.nextNudge = RING_TIMEOUT_MS;
            // A call cut by a hit starts again from its knot (its story was reset in the close)
            o.resumeCall = !o.heldByHit;
        }
        o.saveAs = null;
        if (!o.started) {
            o.started = true;
            if (o.setGlobalOnStart) call('setGlobal', o.setGlobalOnStart);
        }
        // Rows 1 and 7: a new offer ringing clears the contact's callback, so the call button never
        // dials a stale knot and a contact never has two callbacks. A callback left by a onceOnly call
        // stays (it is the only way back to that content); it goes when this offer is on its knot.
        const cb = callbacks.get(o.npcId);
        if (!cb || !cb.once) dropCallback(o.npcId);
        else dropCallbackKnot(o.npcId, o.knot);
        save(o);
    }

    /**
     * `ring.ringWhile`: the author's opt-in condition no longer holds. A global that changed since the
     * ring was offered can make it stale (m04: the ESD goes live while HaX's dial ring is queued or
     * ringing). Only a queued or ringing offer is re-checked — once answered or on hold the player has
     * picked up, so it is never dropped. A forced call is never dropped. The adapter re-checks the
     * condition (it owns the globals).
     */
    function ringStale(o) {
        return !o.disableClose && !!o.ringCondition && call('ringConditionHolds', o.ringCondition) === false;
    }

    /** R3 m1: the one-off read of a forced held call's condition as it leaves the queue. */
    function ringStaleOnce(o) {
        o.recheckOnStart = false;
        return !!o.ringCondition && call('ringConditionHolds', o.ringCondition) === false;
    }

    /**
     * Drop a stale `ringWhile` offer quietly, like a held bark dropped on release: no "Missed call"
     * row, no phone_call_missed, no callback or voicemail. A popup it had put aside comes back.
     */
    function dropQuietly(o) {
        const d = o.displaced;
        o.displaced = null;
        finishOffer(o);
        // R1 m2: the mapping's own setGlobal (its latch) ran at offer time. Put those globals back to
        // their pre-offer values, so a twin mapping, or the same trigger later, is not blocked by a
        // latch for a ring that never happened. The adapter owns the globals; restoreGlobals puts back
        // only a key still holding what the ring wrote (a later write wins, R2 n2) and does not emit
        // global_variable_changed, so a mapping listening on its own latch cannot loop on the drop (R2 n1).
        if (o.ringSetGlobalRestore) call('restoreGlobals', o.ringSetGlobalRestore);
        call('onOutcome', 'dropped', o);
        if (d) reopenDisplaced(d);
    }

    /** Back to the head of the queue with its elapsed time kept (rows 23, 24, 26). */
    function requeueHead(o, saveAs) {
        o.state = 'queued';
        o.saveAs = saveAs || null;
        o.menuHoldMs = 0;
        o.menuHolding = false;
        active = null;
        queue.unshift(o);
        save(o);
    }

    /** The offer is over. The slot goes to the contact's other live offer, if it has one (M7). */
    function finishOffer(o) {
        if (active === o) active = null;
        queue = queue.filter((x) => x !== o);
        if (o.openTimer) { c.clearTimeout(o.openTimer); o.openTimer = null; }
        o.answerOwed = false;     // R2 M1: ended, declined or missed
        syncSave(o.npcId);
    }

    /**
     * A displaced descriptor that will not come back (A3 R1 M1). A phone closed for a call skipped
     * its thread's conversation_closed (row 10: the reopen would fire it at the real close), so the
     * adapter owes that event now. Every place that gives a descriptor up goes through here.
     */
    function dropDisplaced(d) {
        // The popups it carried come back unless the ending started: nothing the player is reading is lost to a hit
        if (d) call('dropDisplaced', d, { closing: closed });
    }

    // ---- callbacks and voicemail (A6, plan 2.6) ----------------------------------------

    /** Forget a contact's callback without saving (the caller saves). Tells the adapter when one was there. */
    function dropCallback(npcId) {
        if (!callbacks.delete(npcId)) return false;
        // R3 m1: the next once callback, if any, becomes the callback
        const more = onceMore.get(npcId);
        if (more && more.length) callbacks.set(npcId, more.shift());
        if (!more || !more.length) onceMore.delete(npcId);
        call('callbackChanged', npcId);
        return true;
    }

    /**
     * R3 m1: forget the contact's callback entries on one knot (the head or a later once one). The head going
     * promotes the next. A later entry going leaves the head alone. Returns whether anything went.
     */
    function dropCallbackKnot(npcId, knot) {
        const cb = callbacks.get(npcId);
        if (!cb) return false;
        if (cb.knot === knot) return dropCallback(npcId);
        const more = onceMore.get(npcId);
        const i = more ? more.findIndex((m) => m.knot === knot) : -1;
        if (i < 0) return false;
        more.splice(i, 1);
        if (!more.length) onceMore.delete(npcId);
        return true;
    }

    /** A saved callback's attempts, trusted no further than the server's check: at most ATTEMPTS_KEPT call-id strings. */
    function cleanAttempts(list) {
        if (!Array.isArray(list)) return undefined;
        return list.filter((a) => typeof a === 'string' && CALL_ATTEMPT_FORMAT.test(a)).slice(-ATTEMPTS_KEPT);
    }

    /** Two id lists as one, each id once, the latest ATTEMPTS_KEPT. */
    function mergeAttempts(a, b) {
        return [...new Set([...(a || []), ...(b || [])])].slice(-ATTEMPTS_KEPT);
    }

    /**
     * Keep `ids` as the cut attempts of `knot` (replacing what it held: the caller passes the full list) and save.
     * The knot moves to the newest place; past CUT_KNOTS_MAX the oldest knot goes, its rows then stay unfolded.
     */
    function noteCut(npcId, knot, ids) {
        const list = cleanAttempts(ids);
        if (!npcId || !knot || !list || !list.length) return;
        const per = cutAttempts.get(npcId) || new Map();
        per.delete(knot);
        per.set(knot, list);
        while (per.size > CUT_KNOTS_MAX) per.delete(per.keys().next().value);
        cutAttempts.set(npcId, per);
        syncSave(npcId);
    }

    /** A call on `knot` was heard to its end: its cut attempts are folded or no longer owed. */
    function clearCut(npcId, knot) {
        const per = cutAttempts.get(npcId);
        if (!per || !per.delete(knot)) return;
        if (!per.size) cutAttempts.delete(npcId);
        syncSave(npcId);
    }

    /** Returns true when a callback was set (or queued), false when it quietly refused. */
    function setCallback(npcId, knot, callLabel, callbackWhen, once, attempts) {
        // callbackWhen is kept in memory only, and only when set: syncSave writes just
        // { knot, state, onMissed, callLabel } (2.7), so the save is unchanged and a reload restores
        // the callback with no condition (the re-check then passes, as before item 7).
        const rec = { knot, callLabel: typeof callLabel === 'string' && callLabel ? callLabel : null };
        if (typeof callbackWhen === 'string' && callbackWhen) rec.callbackWhen = callbackWhen;
        // The call ids whose thread rows the callback's replay replaces. Saved with the callback (syncSave), so a
        // replay after a reload still finds them: ids carry a per-load nonce, so a restored id never matches a later
        // load's call. A callback left by a missed ring, or an older save, has none.
        if (Array.isArray(attempts) && attempts.length) rec.attempts = attempts.slice(-ATTEMPTS_KEPT);
        // A callback left by a onceOnly call is kept by later calls (startRinging) and not overwritten
        // by a repeatable missed call, nor by a later once callback: the earlier one wins (its content is
        // still unheard; the later one's offer was never answered either, but only one callback fits).
        if (once === true) rec.once = true;
        const prev = callbacks.get(npcId);
        if (prev && prev.once && !rec.once) return false;
        if (prev && prev.once && prev.knot !== knot) {
            // R3 m1: a second once call missed: queue it behind the head (earliest first, deduped by knot, capped)
            const more = onceMore.get(npcId) || [];
            const at = more.findIndex((m) => m.knot === knot);
            if (at >= 0) more[at] = rec;
            else if (more.length + 1 < CALLBACK_ONCE_MAX) more.push(rec);
            else return false;
            onceMore.set(npcId, more);
            syncSave(npcId);
            return true;
        }
        if (!prev || !prev.once) onceMore.delete(npcId);
        callbacks.set(npcId, rec);
        syncSave(npcId);
        call('callbackChanged', npcId);
        return true;
    }

    /** True while an offer of this contact is ringing, held or connected: a callback would be stale beside it
     *  (a onceOnly call's callback is the exception: startRinging keeps it, see rows 1 and 7). */
    function contactLive(npcId) {
        return !!active && active.npcId === npcId;
    }

    /**
     * What a missed call leaves (plan 2.6): a voicemail (onMissed "voicemail", with a knot, for a call
     * that was never answered) or a callback on the call's own knot. `answered` is a call that was on
     * the line when it dropped (row 32, a call given up on after Answer): a voicemail makes no sense
     * there, so it is always a callback. A withheld caller can't be rung back, so a withheld call that
     * leaves no voicemail leaves nothing. A forced call is never missed. `quiet` (a reload) shows no toast.
     * Returns true only when a callback was set.
     */
    function leaveMissed(o, { answered = false, quiet = false, attempts } = {}) {
        if (!o || !o.npcId || !o.knot || o.disableClose) return false;
        if (!answered && o.onMissed === 'voicemail' && o.voicemailKnot) {
            if (!(callbacks.get(o.npcId) || {}).once) dropCallback(o.npcId);
            syncSave(o.npcId);
            call('voicemail', o, { quiet });
            return false;
        }
        if (o.withheld || contactLive(o.npcId)) return false;
        return setCallback(o.npcId, o.knot, o.callLabel, o.callbackWhen, o.once, attempts);
    }

    /**
     * The toast for a call that was declined or rang out and left a Call back. Not shown while the
     * caller's phone already has the missed call on screen (its contact list or the caller's thread).
     */
    function toastMissed(o) {
        const gone = () => !callbacks.get(o.npcId) || call('owesCallBack', o.npcId) === false;
        if (gone() || call('missedOnScreen', o.npcId)) return;
        const text = () => {
            const name = call('displayName', o.npcId);
            return name ? `Missed call from ${name}.` : 'Missed call.';
        };
        call('toast', text(), withNameRefresh(o.npcId,
            { action: { label: 'Call back', onPress: () => { call('callBack', o.npcId); } },
                staleIf: gone }, text), o.npcId);
    }

    /** ':<key>' for a contact with a shownName setting (adapter nameKey), else '': render keys only. */
    function nameKeyPart(npcId) {
        const k = call('nameKey', npcId);
        return k ? `:${k}` : '';
    }

    /**
     * A toast naming a contact with a shownName setting gets a refresh, so a toast held behind a
     * panel shows the name as it is when it is drawn. Other contacts' toasts keep their opts as before.
     */
    function withNameRefresh(npcId, opts, build) {
        if (!call('nameKey', npcId)) return opts;
        return { ...(opts || {}), refresh: () => ({ message: build() }) };
    }

    /** The toast for a call ended early that left a Call back; only shown when a callback was set. */
    function toastCallEndedEarly(o) {
        const text = () => {
            const name = call('displayName', o.npcId);
            return name
                ? `Call ended early. Call ${name} back from the phone.`
                : 'Call ended early. Call back from the phone.';
        };
        call('toast', text(),
        // The phone has usually closed itself by now: the button opens it on the thread and dials
        withNameRefresh(o.npcId, { action: { label: 'Call back', onPress: () => { call('callBack', o.npcId); } },
            staleIf: () => !callbacks.get(o.npcId) }, text), o.npcId);
    }

    /** A voicemail is waiting to run for this contact (held or loading): the slot carries it until releaseVoicemail. */
    function holdVoicemail(npcId, { knot, withheld } = {}) {
        if (typeof npcId !== 'string' || !npcId || typeof knot !== 'string' || !knot) return null;
        const rec = { knot, withheld: withheld === true };
        voicemails.set(npcId, [...(voicemails.get(npcId) || []), rec]);
        syncSave(npcId);
        return rec;
    }

    /** The voicemail ran (or failed): forget it and save the slot again. */
    function releaseVoicemail(npcId, rec) {
        const left = (voicemails.get(npcId) || []).filter((r) => r !== rec);
        if (left.length) voicemails.set(npcId, left); else voicemails.delete(npcId);
        syncSave(npcId);
    }

    /** The call it displaced comes back, if the world allows it now (row 25; never once the ending has started, choice 2). */
    function reopenDisplaced(d) {
        if (!d) return;
        // An ending's conclude is pending: keep it until the server answers, so the phone does
        // not come back over the credits. suspend(false) reopens it, close() drops it (A3 R2 n1)
        if (suspended && !closed) { keptDisplaced.push(d); return; }
        // The adapter restores a display popup set aside for the call after it reopens the phone, lab or laptop
        // (so the popup ends up on top, with focus), or at once when the reopen is blocked; only the ending closes it
        if (!closed && !call('openBlocked') && !hitWithin(HIT_QUIET_MS)) call('reopen', d);
        else dropDisplaced(d);
    }

    /** A popup the offer put aside comes back when the offer ends without the call (hang-up, rang off; R2 m2). */
    function takeDisplacedBack(o) {
        const d = o.displaced;
        o.displaced = null;
        reopenDisplaced(d);
    }

    /** Run a re-check after the swap in progress. */
    function afterSwap(fn) {
        if (typeof c.defer === 'function') c.defer(fn); else fn();
    }

    /** Rows 20, 17: declined, or hung up from hold. */
    function decline(npcId) {
        advance();
        const o = active;
        if (!o || o.npcId !== npcId || o.state !== 'ringing' || o.disableClose) return false;
        declineOffer(o);
        return true;
    }

    function hangUp(npcId) {
        advance();
        const o = active;
        if (!o || o.npcId !== npcId || o.state !== 'held' || o.disableClose) return false;
        declineOffer(o);
        return true;
    }

    function declineOffer(o) {
        finishOffer(o);
        call('emit', `phone_call_declined:${o.npcId}`, eventData(o));
        call('onOutcome', 'declined', o);
        if (leaveMissed(o)) toastMissed(o);
        takeDisplacedBack(o);
        run();
    }

    /** Row 21 (ring timeout) and row 18 (rang off after the hold limit). */
    function miss(o, cause) {
        finishOffer(o);
        call('emit', `phone_call_missed:${o.npcId}`, eventData(o));
        if (cause === 'rang_off') {
            if (o.onMissed !== 'voicemail' || !o.voicemailKnot) {
                // With a voicemail to leave the voicemail toast (A6) replaces this one.
                const text = () => {
                    const name = call('displayName', o.npcId);
                    return o.withheld || !name
                        ? 'The caller rang off.'
                        : `${name} rang off. Call back from the thread.`;
                };
                const opts = o.withheld ? undefined : withNameRefresh(o.npcId, undefined, text);
                if (opts) call('toast', text(), opts);
                else call('toast', text());
            }
            call('onOutcome', 'rang_off', o);
        } else {
            call('onOutcome', 'missed', o);
        }
        // A ring-out says so too; "rang off" has its own toast above
        if (leaveMissed(o) && cause !== 'rang_off') toastMissed(o);
        takeDisplacedBack(o);
        run();
    }

    /** Answer: rows 9, 11, 12, 22 (and the A3 phone cases by what the adapter reports). */
    function answerOffer(o, auto) {
        advance();
        o.answeredByPlayer = !auto;   // unset again when the call next rings (startRinging)
        if (o.answerSeconds == null) {
            // answerMs is ringing carried over from calls this one replaced (row 4).
            const total = o.answerMs + o.ringMs;
            o.answerSeconds = Math.floor((auto ? Math.min(total, AUTO_ANSWER_MS) : total) / 1000);
        }
        ringtone(false);
        // R2 M1/m1: an Answer given while a minigame yields to the call (a press, or a forced
        // call's auto-answer) is owed until the call opens, the minigame closes, or the offer
        // ends. It survives a hold for hit quiet or pause, so the call opens over the yielding
        // minigame once that block lifts. An Answer given while nothing yielded (a code being
        // checked, a confirm dialog up) is a plain hold until the minigame closes.
        o.answerOwed = !!call('minigameYields', o.npcId);
        if (cannotOpenNow(false, o.npcId, o.answerOwed)) {
            // Row 12: held. The ring has stopped for good. Combat, KO or pause wins: drop a
            // stale menu-hold flag so the 20 s cap does not run.
            o.menuHolding = false;
            o.state = 'held';
            save(o);
            render();
            return;
        }
        if (phoneMenuHold(o)) {
            // Row 12: held. The ring has stopped for good. A host phone mid-choice on another
            // contact holds the same way: the in-phone panel stays, the thread is not displaced.
            o.state = 'held';
            save(o);
            render();
            return;
        }
        beginOpen(o);
    }

    function answer(npcId) {
        advance();
        const o = active;
        if (!o || o.npcId !== npcId || o.state !== 'ringing') return false;
        answerOffer(o, false);
        return true;
    }

    /** Rows 9 and 13: connected, opening after SCRIPTED_CALL_START_MS. */
    function beginOpen(o) {
        o.state = 'connected';
        o.opened = false;
        // o.answerOwed (set by answerOffer) is carried to the second check in finishOpen
        save(o);
        render();
        o.openTimer = c.setTimeout(() => finishOpen(o), SCRIPTED_CALL_START_MS);
        call('answering', o);   // the player's phone comes up during the wait
        // Emit last, once the state is settled: a handler may re-enter the ringer.
        if (!o.answeredEmitted) {
            o.answeredEmitted = true;
            call('emit', `phone_call_answered:${o.npcId}`,
                eventData(o, { answerSeconds: o.answerSeconds, callback: false }));
        }
    }

    /** Back to held with the call never on screen (row 19). */
    function backToHeld(o) {
        if (o.displaced) call('restorePopups', o.displaced);
        o.state = 'held';
        o.opened = false;
        connecting = null;
        save(o);
        render();
    }

    /** An offer that can't be opened any more. Silent once the ending has started (row 28), else missed. */
    function giveUp(o) {
        finishOffer(o);
        connecting = null;
        const d = o.displaced;
        o.displaced = null;
        if (!closed) {
            call('emit', `phone_call_missed:${o.npcId}`, eventData(o));
            call('onOutcome', 'dropped', o, { missed: true });
            leaveMissed(o, { answered: true });
        }
        reopenDisplaced(d);         // drops it (and owes the thread's event) when the ending has started
        run();
    }

    function finishOpen(o) {
        o.openTimer = null;
        if (active !== o || o.state !== 'connected') return;
        advance();
        // The second check, after the wait (rows 13, 19). It ignores the queued-scripted-beat
        // term and the ringer's own `closed`: the call is answered, so it is connected
        // (opening included, 2.2) and a beat or the ending waits for it. It does hold
        // while paused (m8).
        if (cannotOpenNow(true, o.npcId, o.answerOwed)) {
            o.menuHolding = false;
            // A hit or a pause in the wait keeps the owed Answer. The minigame no longer yielding
            // (the player pressed Submit during the wait) turns it into a plain hold.
            if (call('minigameOpen', o.npcId) && !call('minigameYields', o.npcId)) o.answerOwed = false;
            if (closed) giveUp(o); else backToHeld(o);
            return;
        }
        if (phoneMenuHold(o)) {
            if (closed) giveUp(o); else backToHeld(o);
            return;
        }
        o.answerOwed = false;
        const d = call('putAside', o.npcId);
        if (d) {
            // A second descriptor (a forced call re-ringing into a phone the player opened again, row 26):
            // keep the newer, the screen the player was last on; the older one is given up (A3 R1 M1)
            if (o.displaced) dropDisplaced(o.displaced);
            o.displaced = d;
        }
        const id = `call-${callNonce}-${++callSeq}`;
        connecting = { id, npcId: o.npcId, answerSeconds: o.answerSeconds || 0, isCallback: false };
        const opened = call('openCall', o, {
            ringerCall: { id, direction: 'incoming', callback: false },
            resume: !!(o.resume || o.resumeCall),
            answerSeconds: o.answerSeconds || 0,
            isCallback: false,
        });
        // openCall may have re-entered (the call ended, the offer was dropped): act only if still ours.
        if (active !== o || o.state !== 'connected' || !connecting || connecting.id !== id) return;
        if (!opened) {
            // The call never came up: the popups set aside for it come back at once (the retry sets them aside again)
            if (o.displaced && !closed) call('restorePopups', o.displaced);
            // Row 19; a throw counts as a refusal. Give up on one that never clears (M3).
            if (!o.firstRefusalAt) o.firstRefusalAt = now();
            o.refusals += 1;
            if (closed || (o.refusals >= MAX_OPEN_REFUSALS && now() - o.firstRefusalAt >= GIVE_UP_AFTER_MS)) {
                giveUp(o);
                return;
            }
            o.retryAt = now() + RETRY_OPEN_MS;
            backToHeld(o);
            return;
        }
        o.opened = true;
        o.openedAt = now();
        // R1 m1: the call's own phone-chat is now open, so it will emit conversation_closed for this
        // contact itself. Mark a displaced phone descriptor, so the adapter skips the duplicate emit
        // only for a call that actually opened (not giveUp / the ending over a held offer / a ring-out).
        if (o.displaced && o.displaced.kind === 'phone') o.displaced.callOpened = true;
        o.refusals = 0;
        o.firstRefusalAt = 0;
        // Saved again now the call has its id (record's attempts): a reload mid-call tags its Missed row (proof F4)
        save(o);
        run();
    }

    /**
     * The call's minigame has ended. The adapter's end hook reports which path it took:
     * endedByCall (End, back arrow, #exit_conversation, the story's end) and callFinished
     * (a ringer call's story had ended before the close). noReopen: the call closed the phone on purpose
     * (ending "Keep going"), so the displaced popup is dropped, not reopened. Rows 25, 26, 32.
     */
    function callEnded(npcId, info) {
        advance();
        // The one-shot hit-cut latch: read and cleared by every end report, so it cannot reach a later call
        const hitCut = hitCutAt !== null && now() - hitCutAt >= 0 && now() - hitCutAt < HIT_CUT_MS;
        hitCutAt = null;
        const o = active;
        if (!o || o.npcId !== npcId || o.state !== 'connected') return false;
        // Only the end of the call this ringer opened counts (M6): a stale or duplicate
        // report, or one for another phone-chat of the contact, is ignored.
        if (!info || !connecting || info.id !== connecting.id) return false;
        if (o.direction === 'outgoing') o.noAnswer = !!info.noAnswer;
        return finishCall(o, !!(info.endedByCall || info.callFinished), info.noReopen === true, hitCut,
            info.hungUpEarly === true);
    }

    /**
     * The connected call is over (an end report, or the M2 backstop with own = false).
     * Own-path: row 25. Not own: row 26 for a forced call, row 32 otherwise.
     */
    function finishCall(o, own, noReopen = false, hitCut = false, hungUpEarly = false) {
        // This call's id (read before `connecting` is cleared), added to the attempts a replay of its knot
        // would replace: the ones this call was itself a replay of, then this call's own rows
        const callId = connecting ? connecting.id : null;
        // Only the last ATTEMPTS_KEPT ids are kept: the rows of older cut attempts are not folded
        const attempts = (callId ? [...(o.attempts || []), callId] : [...(o.attempts || [])]).slice(-ATTEMPTS_KEPT);
        connecting = null;
        o.goneSince = 0;
        // The call's log row carries its id, so a later replay of the knot can fold it away. A replay that
        // ran to its end (not hung up early, and for an outgoing one not cut off by something else) folds
        // the rows of the attempts it replayed into its own: one story call reads as one call.
        const rowTags = { attempt: callId || undefined };
        if (!hungUpEarly && (own || o.storyDone === true) && o.attempts && o.attempts.length) rowTags.fold = [...o.attempts];
        let reopenWhat = null;
        let dropWhat = null;
        if (o.direction === 'outgoing') {
            // The player's own call (rows 25, 32 and A5): its row says how it went; no event, no callback
            const connectedFor = o.connectedAt ? Math.max(0, Math.floor((now() - o.connectedAt) / 1000)) : 0;
            // noReopen: the call closed the phone on purpose ("Keep going" on an ending question), so the
            // thread it was placed from does not come back and the player can walk at once. The hub's
            // choice is still there the next time they open the phone.
            if (own && !noReopen) { reopenWhat = o.displaced; } else { dropWhat = o.displaced; }
            o.displaced = null;
            finishOffer(o);
            // A callback that connected and was then cut off by something else is left again (A6)
            if (!own && o.callbackDial && o.connectedAt && !o.storyDone && !o.noAnswer && !contactLive(o.npcId)) setCallback(o.npcId, o.knot, o.callLabel, o.callbackWhen, o.once, attempts);
            // A callback dial the player ended before its story finished leaves the callback again
            // (the event fires for every such hang-up, as for a first call, whatever onHangUp says)
            else if (own && hungUpEarly && o.callbackDial && o.connectedAt && !o.noAnswer) {
                call('emit', `phone_call_hung_up:${o.npcId}`, eventData(o));
                if (!contactLive(o.npcId) && setCallback(o.npcId, o.knot, o.callLabel, o.callbackWhen, o.once, attempts)) toastCallEndedEarly(o);
            }
            // A plain dial (an authored Call) that replayed a cut call (cutReplay) has no callback to carry its
            // ids: cut short again, by the player or by something else, its ids join the knot's cut attempts.
            // Any dial heard to its end clears them. A plain dial with nothing cut before it is never noted: the
            // player may have asked one-time questions on it, and a later dial must not remove those lines.
            // A dial with no answer heard nothing and changes nothing.
            if (o.connectedAt && !o.noAnswer) {
                if (!hungUpEarly && (own || o.storyDone === true)) clearCut(o.npcId, o.knot);
                else if (!o.callbackDial && o.cutReplay && !closed) noteCut(o.npcId, o.knot, attempts);
            }
            if (o.noAnswer) call('onOutcome', 'no_answer', o);
            else if (o.connectedAt) call('onOutcome', 'ended', o, { displaced: !!reopenWhat, seconds: connectedFor, ...rowTags });
        } else if (own || o.storyDone === true) {
            // (a call heard to its end is an ended call whatever closed the phone)
            // Row 25: the story position was reset inside the call already. noReopen (ending "Keep going")
            // drops the displaced popup instead, as for an outgoing call; so does the M2 backstop.
            if (noReopen || !own) { dropWhat = o.displaced; } else { reopenWhat = o.displaced; }
            o.displaced = null;
            finishOffer(o);
            // Seconds on the line, from the call opening to its end (the thread row, A4)
            call('onOutcome', 'ended', o, {
                displaced: !!reopenWhat,
                seconds: o.openedAt ? Math.max(0, Math.floor((now() - o.openedAt) / 1000)) : 0,
                ...rowTags,
            });
            // A story call the player ended before its knot finished: the call is still owed, so the
            // header "Call back" stays. An authored `call` entry on the same knot is that button already.
            if (hungUpEarly && !o.disableClose) {
                call('emit', `phone_call_hung_up:${o.npcId}`, eventData(o));
                if (!closed && call('authoredCallCovers', o.npcId, o.knot)) {
                    // No callback, so the ids wait for that entry's dial (noteCut), which replaces this call's rows
                    noteCut(o.npcId, o.knot, mergeAttempts(cutAttempts.get(o.npcId)?.get(o.knot), attempts));
                } else if (o.onHangUp !== 'none' && !closed && leaveMissed(o, { answered: true, attempts })) {
                    toastCallEndedEarly(o);
                }
            } else if (!hungUpEarly) {
                // Heard to its end: an authored Call on this knot later is a new call, not a replay
                clearCut(o.npcId, o.knot);
            }
        } else if (o.disableClose && !closed) {
            // Row 26: rings again once there has been no hit for HIT_QUIET_MS, or at once when the
            // fight is won (lastHitAt goes null). The popup it put
            // aside stays in o.displaced, so it comes back when the call finally ends (R2 m2).
            o.rering = true;
            o.keep = true;
            o.opened = false;
            requeueHead(o, 'connected');
        } else if (!o.disableClose && !closed && hitCut) {
            // M1: an answered call cut by a hit on the player (the phone closes on the first hit so the
            // player can fight or run). Not missed: no event, no row, no callback. Held like a forced call
            // (row 26): it rings again once there has been no hit for HIT_QUIET_MS (or the fight is won), from its knot. The popup it
            // put aside stays in o.displaced and comes back when the call ends or is missed, as ever. If
            // the player ignores the re-ring, the ordinary missed rules apply. `keep` saves it with the
            // forced calls, so a reload brings it back (disableClose false marks it as this kind).
            o.rering = true;
            o.keep = true;
            o.heldByHit = true;
            o.attempts = attempts;   // the re-ring replaces this call's rows
            o.opened = false;
            requeueHead(o, 'connected');
        } else if (o.disableClose) {
            // A forced call hit after the ending began: it never rings again (row 28).
            dropWhat = o.displaced;
            o.displaced = null;
            finishOffer(o);
            call('onOutcome', 'dropped', o);
        } else {
            // Row 32: closed by something else. Missed, no toast; a callback on its own knot (it was
            // answered, so never a voicemail; a withheld caller can't be rung back and leaves nothing).
            dropWhat = o.displaced;
            o.displaced = null;
            finishOffer(o);
            call('emit', `phone_call_missed:${o.npcId}`, eventData(o));
            // The row carries the call id: it was answered, so it is one attempt of this story call and a
            // finished replay folds it (a ring never answered keeps its plain Missed row)
            call('onOutcome', 'dropped', o, { missed: true, attempt: callId || undefined });
            leaveMissed(o, { answered: true, attempts });
        }
        render();
        // The end hook runs inside another minigame's start (row 32): the re-check, and the
        // reopen decision, wait until that swap is done (M5).
        afterSwap(() => {
            reopenDisplaced(reopenWhat);
            dropDisplaced(dropWhat);
            advance();
            run();
        });
        return true;
    }

    /** Re-check everything; the body of every hook and of the tick. */
    function run() {
        if (running) { again = true; return; }
        running = true;
        try {
            do {
                again = false;
                runOnce();
            } while (again);
        } finally {
            running = false;
        }
        render();
        ensureTick();
    }

    /**
     * M2 backstop: an opened call whose minigame the adapter says is gone, and stays gone, had its
     * end report lost (a throwing onComplete, the stray guard). Treated as ended without an
     * own-path flag: row 26 for a forced call (the player did not choose to close it, so it must
     * come back), row 32 otherwise (we cannot know the story position was reset, so no row 25 and
     * no popup reopen). A call whose story had finished (storyDone) is an ended call, still with no popup reopen. CALL_GONE_AFTER_MS spares the swap between two minigames.
     */
    function checkCallGone() {
        const o = active;
        if (!o || o.state !== 'connected' || !o.opened) return false;
        if (call('callMinigameOpen') !== false) { o.goneSince = 0; return false; }
        if (!o.goneSince) { o.goneSince = now(); return false; }
        if (now() - o.goneSince < CALL_GONE_AFTER_MS) return false;
        finishCall(o, false);
        return true;
    }

    function runOnce() {
        if (checkCallGone()) again = true;
        if (closed) return;
        const o = active;
        if (o && o.state === 'ringing') {
            if (ringStale(o)) {
                // ringWhile: the author's condition stopped holding while it rang. Drop it quietly.
                dropQuietly(o);
                again = true;
            } else if (call('ringBlocked', o.npcId) || tutorialHold(o)) {
                // Rows 23 and 24: a conversation opened, or the player was knocked out. Sweep item 9:
                // a tutorial step that came up while it rang holds it too (it rings again within 20 s).
                // `waiting` (memory only) lets render() show the waiting pill while the block lasts.
                o.waiting = !!call('ringBlocked', o.npcId);
                requeueHead(o);
            } else if (!o.disableClose && o.untilAnswered && queue.some((x) => x.disableClose)) {
                // R3 m2: a forced offer waiting in the queue pre-empts an unforced call that rings until
                // answered (which would otherwise hold the slot indefinitely). The unforced one goes back
                // to the head of the queue behind the forced one, elapsed ring time kept; it is not lost.
                const forcedWaiting = queue.find((x) => x.disableClose);
                requeueHead(o);
                queue.splice(queue.indexOf(forcedWaiting), 1);
                queue.unshift(forcedWaiting);
                again = true;
            } else if (o.disableClose) {
                // Row 22: a forced call answers itself.
                if (!isPaused() && o.ringMs >= AUTO_ANSWER_MS && !hitWithin(HIT_QUIET_MS)) {
                    answerOffer(o, true);
                    again = true;
                }
            } else if (!o.untilAnswered) {
                // Row 21.
                if (o.ringMs >= RING_TIMEOUT_MS) { miss(o, 'timeout'); again = true; }
            } else if (o.ringMs >= o.nextNudge) {
                // Row 21, untilAnswered: the ringtone stops looping; vibrate every nudge.
                while (o.ringMs >= o.nextNudge) o.nextNudge += UNTIL_ANSWERED_NUDGE_MS;
                call('vibrate');
            }
        } else if (o && o.state === 'connected') {
            // R3 m1: the minigame an owed Answer was given over closed during the open wait; a
            // minigame opened again before finishOpen is a new one and holds the call as usual.
            if (o.answerOwed && !call('minigameOpen', o.npcId)) o.answerOwed = false;
        } else if (o && o.state === 'held') {
            // ringWhile is never re-checked once answered or on hold (the player has picked up): a held
            // call is not dropped, only missed on the hold limit or opened.
            // Row 18: the hold limit, only while the pill shows (advance() counts only then).
            if (!o.disableClose && o.holdMs >= HOLD_MAX_MS) { miss(o, 'rang_off'); again = true; return; }
            // R2 M1: an owed Answer ends when the minigame it was given over closes.
            if (o.answerOwed && !call('minigameOpen', o.npcId)) o.answerOwed = false;
            // Rows 13 to 16: open once nothing blocks it; row 19 and the second check follow. An
            // owed Answer lets it open over a yielding minigame (only while it yields).
            if (cannotOpenNow(false, o.npcId, o.answerOwed)) {
                o.menuHolding = false;
            } else if (!phoneMenuHold(o) && now() >= o.retryAt) { beginOpen(o); }
        }
        // Row 8: the head of the queue starts ringing.
        if (!active && queue.length > 0) {
            const head = queue[0];
            if (ringStale(head)) {
                // ringWhile: its condition went stale while it waited in the queue; drop it, don't ring.
                dropQuietly(head);
                again = true;
            } else if (head.disableClose && head.recheckOnStart && !ringBlocked() && !tutorialHold(head)
                && now() >= head.notBefore && ringStaleOnce(head)) {
                // R3 m1: a forced call held by a fight, about to ring for the first time, whose condition
                // went false meanwhile: drop it quietly. Read once; after this it is exempt again.
                dropQuietly(head);
                again = true;
            } else if (tutorialHold(head)) {
                // Sweep item 9: the tutorial's opening modal (full hold) or an active step (up to 20 s of
                // unpaused time, or until the step completes / the tutorial ends) is holding the ring.
            } else if (!ringBlocked() && !(head.rering && hitWithin(HIT_QUIET_MS)) && now() >= head.notBefore) {
                queue.shift();
                startRinging(head);
                again = true;
            }
        }
    }

    // ---- offers (rows 1 to 8) ------------------------------------------------------

    function makeOffer(raw) {
        const forced = !!raw.disableClose;
        return {
            npcId: raw.npcId,
            knot: raw.knot,
            disableClose: forced,
            resume: raw.resume || false,
            onMissed: raw.onMissed === 'voicemail' ? 'voicemail' : 'callback',
            // What ending the call early (End, back arrow, X, Esc) leaves: a callback unless the offer opts out
            onHangUp: raw.onHangUp === 'none' ? 'none' : 'callback',
            voicemailKnot: typeof raw.voicemailKnot === 'string' ? raw.voicemailKnot : null,
            callbackWhen: typeof raw.callbackWhen === 'string' && raw.callbackWhen ? raw.callbackWhen : null,
            ringCondition: typeof raw.ringCondition === 'string' && raw.ringCondition ? raw.ringCondition : null,
            // R1 m2: saved only with a ring saved to ring again (record(): ringCondition and
            // ringSetGlobalRestore), otherwise in memory only. Per key, { wrote, prev } for the mapping's own
            // setGlobal, put back if the `ringWhile` re-check drops this ring quietly, so its latch
            // does not block a twin for a ring that never happened.
            ringSetGlobalRestore: raw.ringSetGlobalRestore && typeof raw.ringSetGlobalRestore === 'object'
                ? raw.ringSetGlobalRestore : null,
            withheld: !!raw.withheld,
            untilAnswered: !!raw.untilAnswered && !forced,
            // A forced voiced call held by a fight: its ringCondition is read once, as it leaves the
            // queue to ring, and the call is dropped quietly if it no longer holds (R3 m1). After that
            // a forced call is exempt from ringWhile, as ever.
            recheckOnStart: !!raw.recheckOnStart && forced,
            callLabel: typeof raw.callLabel === 'string' ? raw.callLabel : null,
            opening: !!raw.opening,
            setGlobalOnStart: raw.setGlobalOnStart && typeof raw.setGlobalOnStart === 'object'
                ? raw.setGlobalOnStart : null,
            ringMs: Number.isFinite(raw.ringMs) ? raw.ringMs : 0,
            answerSeconds: Number.isFinite(raw.answerSeconds) ? raw.answerSeconds : null,
            state: 'queued',
            holdMs: 0,
            // Sweep item 9: unpaused time this offer has been held by an active tutorial step, the step
            // token it was anchored to, and whether advance() should keep accruing that time.
            tutHoldMs: 0,
            tutStep: undefined,
            tutHolding: false,
            menuHoldMs: 0,
            menuHolding: false,
            answeredByPlayer: false,
            started: false,
            rering: false,
            resumeCall: false,
            displaced: null,
            nextNudge: RING_TIMEOUT_MS,
            openTimer: null,
            opened: false,
            retryAt: 0,
            answeredEmitted: false,
            answerMs: 0,
            refusals: 0,
            firstRefusalAt: 0,
            notBefore: 0,
            goneSince: 0,
            saveAs: null,
            restored: false,
            direction: 'incoming',
            connectedAt: 0,
            once: !!raw.once,   // from a onceOnly trigger: row 4 never replaces it
            keep: forced,       // R4 M1: a forced offer is protected from the moment it is offered, until it ends
        };
    }

    /**
     * Offer a call. Returns 'ringing', 'queued', 'dropped' (row 3), 'replaced' (row 4)
     * or 'refused' (closed, or malformed). `raw.once` marks an offer from a onceOnly trigger:
     * row 4 never replaces it, and a later offer for the contact queues behind it.
     */
    function offer(raw) {
        if (!raw || typeof raw.npcId !== 'string' || typeof raw.knot !== 'string' || !raw.npcId || !raw.knot) {
            return 'refused';
        }
        if (closed) return 'refused';
        advance();
        // The trigger is persisted by the caller before this (see the header), not here.
        // A forced offer is never replaced, from the moment it is offered until it ends (R4 M1):
        // a new offer for the contact queues behind it (row 5) and the same knot is dropped
        // (row 3). Row 4 replaces only the contact's ringing, held or queued repeatable non-forced offer.
        // The protection is the `keep` flag, set in makeOffer for a forced offer and in restore(),
        // whatever state the call is in (queued, ringing, held, connected, requeued by rows 23/24).
        // R5 M1: a knot already forced for this contact (any of its live offers, first or not) is
        // dropped. R5 m2: so is a non-forced offer for the knot that is connected right now.
        const mine = [active, ...queue].filter((x) => x && x.npcId === raw.npcId);
        if (mine.some((x) => x.keep && x.knot === raw.knot)) return 'dropped';
        if (!raw.disableClose && active && active.npcId === raw.npcId && active.state === 'connected'
            && active.knot === raw.knot) return 'dropped';
        // The contact's offers row 4 may act on: not forced, and not the call on the line right now.
        const open = mine.filter((x) => !x.keep && !(x === active && x.state === 'connected'));
        if (open.some((x) => x.knot === raw.knot)) return 'dropped';    // row 3
        // Row 4 replaces only an offer from a repeatable trigger, which comes round again. An offer
        // from a onceOnly trigger has no later chance (its trigger is already persisted), so it is
        // never replaced: the new offer queues behind it instead (m10: two HaX calls due at once).
        const existing = open.find((x) => !x.once);
        if (existing) {
            // R1 m2: the replaced offer never rang to its end: put its mapping's latch back, as the
            // quiet ringWhile drop does, so a self-latching call can fire again. restoreGlobals writes
            // back only a key still holding what that ring wrote.
            // N4: not a key the new offer writes to the same value (a latch shared by twin mappings): the
            // caller wrote the new latch before offering, so restoring it would undo the new call's own.
            if (existing.ringSetGlobalRestore) {
                const mineNew = raw.ringSetGlobalRestore && typeof raw.ringSetGlobalRestore === 'object' ? raw.ringSetGlobalRestore : {};
                const undo = {};
                for (const [k, v] of Object.entries(existing.ringSetGlobalRestore)) {
                    if (!(mineNew[k] && v && mineNew[k].wrote === v.wrote)) undo[k] = v;
                }
                if (Object.keys(undo).length) call('restoreGlobals', undo);
            }
            replace(existing, makeOffer(raw));                           // row 4
            run();
            return 'replaced';
        }
        const o = makeOffer(raw);
        queue.push(o);                                                   // rows 2, 5, 6 by ringBlocked
        save(o);
        run();
        return o.state;
    }

    /**
     * Row 4: the new offer takes the old one's place and state. A ringing call restarts
     * its ring; a held call keeps its hold and its answerSeconds. No row, no event.
     */
    function replace(old, next) {
        // Ringing the player has already sat through still counts towards call_answer_seconds (2.11, m4).
        next.answerMs = old.answerMs + old.ringMs;
        if (old.state === 'queued') {
            queue[queue.indexOf(old)] = next;
            save(next);
            return;
        }
        if (old.state === 'ringing') {
            next.state = 'ringing';
            next.started = true;
            if (next.setGlobalOnStart) call('setGlobal', next.setGlobalOnStart);
            active = next;
            save(next);
            return;
        }
        // held
        next.state = 'held';
        next.holdMs = old.holdMs;
        next.answerSeconds = old.answerSeconds;
        next.answeredEmitted = old.answeredEmitted;
        next.displaced = old.displaced;
        next.started = true;
        if (next.setGlobalOnStart) call('setGlobal', next.setGlobalOnStart);
        active = next;
        save(next);
    }

    // ---- outgoing calls (A5, plan 2.5) --------------------------------------------------

    /**
     * The player places a call to `npcId` on `entry` ({ knot, callLabel? }): the header button,
     * `#place_call` or a callback. Opens the call's minigame at once (it shows "Calling..." and
     * decides at the end of the dial whether the call connects). `opts.callback` marks a callback
     * (2.11), `opts.dial` is passed to the minigame (the entry's `when`, whether the call rings out).
     * Returns 'dialling' or 'refused'.
     *
     * A call that is connected or on hold, the ending, a paused scene or a knockout refuse it. A
     * ringing offer (any contact's) goes back to the head of the queue and rings again afterwards
     * (row 23). Row 31 is at the connect: see outgoingConnected().
     */
    function dial(npcId, entry, opts) {
        const o_ = opts || {};
        if (closed || suspended || typeof npcId !== 'string' || !npcId
            || !entry || typeof entry.knot !== 'string' || !entry.knot) return 'refused';
        advance();
        if (active && (active.state === 'connected' || active.state === 'held')) return 'refused';
        if (cannotOpenNow(true, npcId)) return 'refused';
        const ringing = active && active.state === 'ringing' ? active : null;
        if (ringing) requeueHead(ringing);
        const o = makeOffer({ npcId, knot: entry.knot, callLabel: entry.callLabel });
        o.direction = 'outgoing';
        o.callbackDial = !!o_.callback;
        // N5: a dialled callback keeps what the stored one was, so a cut-off call leaves it as it was
        const cbRec = o.callbackDial ? callbacks.get(npcId) : null;
        if (cbRec && cbRec.knot === entry.knot) {
            o.once = cbRec.once === true;
            if (cbRec.callbackWhen) o.callbackWhen = cbRec.callbackWhen;
            if (cbRec.attempts) o.attempts = cbRec.attempts;
        }
        // An authored Call on a knot whose earlier call was cut short replays it: it carries those ids, so its
        // lines replace the cut ones and its log row folds theirs (cutReplay marks it a replay for the phone)
        const cut = (cutAttempts.get(npcId) || new Map()).get(entry.knot);
        if (cut && cut.length) {
            o.attempts = mergeAttempts(o.attempts, cut);
            o.cutReplay = true;
        }
        o.state = 'connected';
        o.opened = true;
        o.started = true;
        o.answeredEmitted = true;
        o.answerSeconds = 0;
        active = o;
        const d = call('putAside', npcId);
        if (d) o.displaced = d;
        const id = `call-${callNonce}-${++callSeq}`;
        connecting = { id, npcId, answerSeconds: 0, isCallback: !!o_.callback };
        const opened = call('openCall', o, {
            ringerCall: { id, direction: 'outgoing', callback: !!o_.callback },
            resume: false,
            answerSeconds: 0,
            isCallback: !!o_.callback,
            dial: o_.dial || null,
        });
        if (active !== o || !connecting || connecting.id !== id) return 'dialling';   // re-entered: already ended
        if (!opened) {
            // Row 19: an outgoing call that can't open goes back to the thread's return state, no row
            active = null;
            connecting = null;
            o.displaced = null;
            reopenDisplaced(d);
            run();
            return 'refused';
        }
        render();
        return 'dialling';
    }

    /**
     * The dialled call has connected (the dial ended with `when` holding, or a callback). Row 31:
     * an incoming offer of this contact, queued or ringing-and-requeued, on the knot the call opened
     * on is dropped with no row and no event, because the player rang first. Another knot's offer
     * stays queued (row 5). Returns whether the id was the live outgoing call.
     */
    function outgoingConnected(npcId, id) {
        const o = active;
        if (!o || o.direction !== 'outgoing' || o.npcId !== npcId || !connecting || connecting.id !== id) return false;
        o.connectedAt = now();
        o.openedAt = o.connectedAt;
        // R1 m1: an outgoing call that connects opens its conversation, so it emits conversation_closed
        // for this contact itself; a dial that rings out never gets here and the displaced thread is
        // still owed its event.
        if (o.displaced && o.displaced.kind === 'phone') o.displaced.callOpened = true;
        // A callback connecting clears it (2.6) and counts as answered (3.4)
        // R3 m1: the call's own knot is answered, so any callback entry on it is stale (the head promotes the next)
        const staleGone = dropCallbackKnot(npcId, o.knot);
        if (o.callbackDial) {
            if (!staleGone) dropCallback(npcId);
            call('emit', `phone_call_answered:${npcId}`, eventData(o, { answerSeconds: 0, callback: true }));
        }
        for (const q of queue.slice()) {
            if (q.npcId === npcId && q.knot === o.knot && !q.keep) {
                queue = queue.filter((x) => x !== q);
                if (q.openTimer) { c.clearTimeout(q.openTimer); q.openTimer = null; }
            }
        }
        syncSave(npcId);
        return true;
    }

    /**
     * The story of an answered call or a connected Call back dial has finished (the call is still open for
     * its read beat or hold). What is saved for it goes now, so a reload in that gap restores nothing: no
     * missed row, no second ring, no Call back. Only a CONNECTED call with this id counts; anything else
     * (a stale id, the player's own plain dial, which is never saved, a dial still connecting, whose
     * callback is still held in memory) returns false and changes nothing. Takes the call id only: the caller may have lost its contact id (closeConversation).
     * A story that sits on hub choices outside the call knots while the call stays open is not seen here
     * until the player ends the call (the minigame's closeConversation); a reload in that window counts
     * the call as cut: a Call back leaves one quiet Call back that replays the call (the attempts remove its
     * rows), an answered call a missed row and its onMissed, a forced one rings again. Never a stall.
     */
    function callStoryDone(id) {
        advance();
        const o = active;
        if (!o || o.storyDone || !connecting || !id || connecting.id !== id) return false;
        if (o.direction === 'outgoing' ? !(o.callbackDial && o.connectedAt) : o.state !== 'connected') return false;
        o.storyDone = true;
        syncSave(o.npcId);
        return true;
    }

    // ---- row 28 --------------------------------------------------------------------

    /** The ending starts: queued, ringing and held offers go with no rows and no events. */
    function close() {
        advance();
        closed = true;
        // What a call that ended during the suspension displaced will not come back (A3 R2 n1)
        const kept = keptDisplaced;
        keptDisplaced = [];
        for (const d of kept) dropDisplaced(d);
        // A call that is connected, opening included (2.2), finishes normally (choice 3).
        const gone = queue.slice();
        queue = [];
        if (active && active.state !== 'connected') gone.push(active);
        for (const o of gone) {
            if (active === o) active = null;
            if (o.openTimer) { c.clearTimeout(o.openTimer); o.openTimer = null; }
            // A held offer's phone was put aside already and will not come back (A3 R1 M1)
            const d = o.displaced;
            o.displaced = null;
            dropDisplaced(d);
        }
        for (const o of gone) syncSave(o.npcId);
        if (!active) connecting = null;
        render();
        if (!active && tickId !== null) { c.clearTimeout(tickId); tickId = null; }
    }

    /**
     * A reload (row 27, forced calls; A4 makes non-forced ones missed before it gets here).
     * Re-queues a saved pendingCall record to ring again RERING_AFTER_LOAD_MS from now, opening
     * with `resume` and the saved answerSeconds. It never applies setGlobalOnStart, never emits
     * phone_call_answered a second time once answerSeconds is set, and never persists a trigger.
     */
    function restore(npcId, rec) {
        if (closed || typeof npcId !== 'string' || !npcId || !rec || typeof rec !== 'object') return 'refused';
        // R5 M2: the saved slot is { forced: [...], live }. The old single-record shape (a record
        // with a knot) is one forced entry.
        const entries = (Array.isArray(rec.forced) ? rec.forced : [rec])
            .filter((e) => e && typeof e.knot === 'string' && e.knot);
        if (!entries.length) return 'refused';
        // A contact's connected call, or an earlier restore, is the one a reload brings back: a
        // second restore is dropped (R2 m1). A fresh forced offer on another knot does not block it
        // (R5 m1); it just waits behind the restored calls.
        const mine = () => [active, ...queue].filter((x) => x && x.npcId === npcId);
        if (mine().some((x) => x.restored || (x.state === 'connected' && x.npcId === npcId))) return 'dropped';
        advance();
        // Restored calls go ahead of any other offer queued for the contact, in saved order.
        let at = queue.findIndex((x) => x.npcId === npcId);
        let first = null;
        for (const e of entries) {
            if (mine().some((x) => x.knot === e.knot)) continue;
            // disableClose false in the record: an answered ordinary call held by a hit (finishCall)
            const heldByHit = e.disableClose === false;
            const o = makeOffer({ ...e, disableClose: !heldByHit, npcId, ringMs: 0 });
            o.keep = true;
            o.heldByHit = heldByHit;
            o.restored = true;
            o.notBefore = now() + RERING_AFTER_LOAD_MS;
            if (e.state !== 'queued') {
                // It was on the line (or ringing or held): it rings again with resume, no second
                // answered event, no setGlobalOnStart. A call that never rang is a fresh offer.
                o.started = true;
                o.answeredEmitted = o.answerSeconds != null;
                o.rering = true;
                o.saveAs = 'connected';
                o.setGlobalOnStart = null;
            }
            if (at >= 0) queue.splice(at++, 0, o); else queue.push(o);
            first = first || o;
        }
        if (!first) return 'dropped';
        save(first);
        run();
        return first.state;
    }

    // ---- hooks ---------------------------------------------------------------------

    /**
     * Hold the ringer while an ending's conclude is pending (A2c R3 m1, A3 R1 m5): ringBlocked() and
     * openBlocked() are true, so a queued offer does not start ringing and an answered or held one does
     * not open over the credits. Offers stay as they are and the tick keeps running. `suspend(false)`
     * (the server refused the ending) lets them go on; `close()` (it agreed) removes them.
     */
    function suspend(on) {
        const next = !!on;
        if (next === suspended) return;
        suspended = next;
        if (!suspended) {
            const kept = keptDisplaced;
            keptDisplaced = [];
            for (const d of kept) reopenDisplaced(d);
            run();
        }
    }

    function nudge() {
        const go = () => {
            advance();
            if (active) active.retryAt = 0;     // a hook retries a refused open at once
            run();
        };
        if (typeof c.defer === 'function') c.defer(go); else go();
    }

    // ---- queries -------------------------------------------------------------------

    /**
     * True while a call the ringer owns is connected: from the moment it decides to open
     * the call until the call's minigame has ended. Read live from the adapter once the
     * minigame has opened (2.2).
     */
    function callActive() {
        if (!!call('outgoingActive')) return true;
        const o = active;
        if (!o || o.state !== 'connected') return false;
        if (!o.opened) return true;
        const open = call('callMinigameOpen');
        return open === undefined ? true : !!open;
    }

    /**
     * True while phone texts should wait for a call that rings, so a text about a call never lands before
     * the player has picked it up or let it go. Counts the next call in the queue too when nothing blocks
     * it (two calls in a row, a call restored by a reload), but not one waiting behind a conversation, a
     * fight or a tutorial step, nor one on hold. Ends after RING_TIMEOUT_MS of ringing, so a call that
     * rings until answered cannot keep a text back for good. Read-only; callActive() covers the call itself.
     */
    function ringHoldsTexts() {
        if (closed || suspended) return false;
        if (active) return active.state === 'ringing' && active.ringMs < RING_TIMEOUT_MS;
        const head = queue[0];
        return !!head && !head.tutHolding && head.ringMs < RING_TIMEOUT_MS && !ringStale(head)
            && call('tutorialPromptOpen') !== true && !call('ringBlocked', head.npcId);
    }

    /** The two engine VARs for the caller's ink (2.11). */
    function callVariablesFor(npcId, channel) {
        if (channel === 'phone-chat' && connecting && connecting.npcId === npcId
            && call('openCallId') === connecting.id) {
            return { call_answer_seconds: connecting.answerSeconds, call_is_callback: connecting.isCallback };
        }
        return { ...DEFAULT_VARS };
    }

    /** The contact's pending callback `{ knot, callLabel, callbackWhen }`, or null (A6, plan 2.6). */
    function callbackFor(npcId) {
        const cb = callbacks.get(npcId);
        return cb ? { ...cb } : null;
    }

    /**
     * Item 7: a callback whose `ring.callbackWhen` no longer holds is cleared and the empty slot is
     * saved, so the "Call back" button never dials an out-of-date knot. The adapter evaluates the
     * condition (it owns the globals); the ringer only forgets and persists. Returns true when one went.
     */
    function clearStaleCallback(npcId) {
        if (!dropCallback(npcId)) return false;
        syncSave(npcId);
        return true;
    }

    /**
     * A saved callback comes back after a reload (state "missed", 2.7). A newer live offer outranks it.
     * Item 7 follow-up: the save never carried `callbackWhen` (the format is unchanged), so a restored
     * callback would lose its stale-clear condition. The caller (npc-manager) looks the ring config up
     * by knot and hands it back on `rec.callbackWhen`, so a stale callback still clears after a reload.
     */
    function restoreCallback(npcId, rec) {
        if (closed || typeof npcId !== 'string' || !npcId || !rec || typeof rec.knot !== 'string' || !rec.knot) return 'refused';
        if (contactLive(npcId) || queue.some((q) => q.npcId === npcId)) return 'dropped';
        setCallback(npcId, rec.knot, rec.callLabel,
            typeof rec.callbackWhen === 'string' && rec.callbackWhen ? rec.callbackWhen : undefined,
            rec.once === true, cleanAttempts(rec.attempts));
        return 'kept';
    }

    /**
     * A reload: the contact's saved `queuedOnce` offers (onceOnly calls that were waiting behind
     * another, never rung) are offered again in saved order, RERING_AFTER_LOAD_MS from now. Call
     * restoreCallback first (it refuses while the contact has a queued offer). Not forced, so row 3
     * drops a repeat knot and nothing is persisted. Returns how many were queued.
     */
    function restoreQueuedOnce(npcId, recs) {
        if (closed || typeof npcId !== 'string' || !npcId || !Array.isArray(recs)) return 0;
        advance();
        let n = 0;
        for (const e of recs.slice(0, ONCE_SAVE_MAX)) {
            if (!e || typeof e.knot !== 'string' || !e.knot) continue;
            if ([active, ...queue].some((x) => x && x.npcId === npcId && x.knot === e.knot)) continue;
            const o = makeOffer({ ...e, disableClose: false, npcId, once: e.once !== false && e.fresh !== true, ringMs: 0 });
            o.notBefore = now() + RERING_AFTER_LOAD_MS;
            queue.push(o);
            n++;
        }
        if (n) { syncSave(npcId); run(); }
        return n;
    }

    /**
     * A call that was live when the game was saved is missed on load (row 27): the adapter has
     * written the row; this runs `onMissed` for it. `rec` is the saved record
     * ({ knot, state, onMissed, voicemailKnot, withheld, callLabel }). A call that was on the line
     * (state "connected") leaves a callback, as row 32 does. No toast unless `notify` (the boot pass of
     * any load, plain reload or KO Respawn): then one "Missed call" toast, with a Call back button when a callback was set.
     */
    function missedOffline(npcId, rec, { notify = false } = {}) {
        if (closed || typeof npcId !== 'string' || !npcId || !rec || typeof rec.knot !== 'string' || !rec.knot) return false;
        const callbackSet = leaveMissed({
            npcId, knot: rec.knot, onMissed: rec.onMissed === 'voicemail' ? 'voicemail' : 'callback',
            voicemailKnot: typeof rec.voicemailKnot === 'string' ? rec.voicemailKnot : null,
            withheld: !!rec.withheld, callLabel: typeof rec.callLabel === 'string' ? rec.callLabel : null,
            callbackWhen: typeof rec.callbackWhen === 'string' && rec.callbackWhen ? rec.callbackWhen : undefined,
            once: rec.once === true,
            disableClose: false,
        }, { answered: rec.state === 'connected', quiet: true,
            // An answered call's ids (record), so the replay folds the reload's Missed row; a missed ring keeps its row
            attempts: rec.state === 'connected' ? cleanAttempts(rec.attempts) : undefined });
        if (notify) {
            const build = () => {
                const name = rec.withheld ? null : call('displayName', npcId);
                return name ? `Missed call from ${name}.` : 'Missed call.';
            };
            const text = build();
            const named = (opts) => (rec.withheld ? opts : withNameRefresh(npcId, opts, build));
            if (callbackSet) {
                call('toast', text,
                    named({ action: { label: 'Call back', onPress: () => { call('callBack', npcId); } },
                        staleIf: () => !callbacks.get(npcId), untilClose: true }));
            } else {
                call('toast', text, named({ untilClose: true }));
            }
        }
        return true;
    }

    /**
     * A reload: the slot's `cutAttempts` ([{ knot, attempts }]) come back, trusted no further than the server's
     * check (knot a string, ids cleaned, at most CUT_KNOTS_MAX knots). The caller saves (refreshSave).
     * Returns how many knots were kept.
     */
    function restoreCutAttempts(npcId, list) {
        if (closed || typeof npcId !== 'string' || !npcId || !Array.isArray(list)) return 0;
        const per = cutAttempts.get(npcId) || new Map();
        for (const e of list.slice(0, CUT_KNOTS_MAX * 4)) {
            const ids = e && typeof e.knot === 'string' && e.knot ? cleanAttempts(e.attempts) : null;
            if (!ids || !ids.length) continue;
            per.delete(e.knot);
            per.set(e.knot, mergeAttempts(per.get(e.knot), ids));
        }
        while (per.size > CUT_KNOTS_MAX) per.delete(per.keys().next().value);
        if (per.size) cutAttempts.set(npcId, per); else cutAttempts.delete(npcId);
        return per.size;
    }

    /** The cut attempts kept for an authored Call on `knot`, or null (for the adapter and tests). */
    function cutAttemptsFor(npcId, knot) {
        const ids = (cutAttempts.get(npcId) || new Map()).get(knot);
        return ids ? [...ids] : null;
    }

    /** Write the contact's slot out again (the reload resume changed what it holds, A4 R2 m1). */
    function refreshSave(npcId) { syncSave(npcId); }

    function stateOf(npcId) {
        if (active && active.npcId === npcId) return active.state;
        const q = queue.find((o) => o.npcId === npcId);
        return q ? q.state : null;
    }

    return {
        offer,
        dial,
        outgoingConnected,
        callStoryDone,
        restore,
        answer,
        decline,
        hangUp,
        callEnded,
        noteHitCut,
        close,
        suspend,
        tick() { advance(); run(); },
        onMinigameStarted: nudge,
        onMinigameEnded: nudge,
        onPopupClosed: nudge,
        onGameLoaded: nudge,
        callActive,
        ringHoldsTexts,
        ringBlocked,
        openBlocked,
        callVariablesFor,
        callbackFor,
        clearStaleCallback,
        restoreCallback,
        restoreQueuedOnce,
        holdVoicemail,
        releaseVoicemail,
        missedOffline,
        restoreCutAttempts,
        cutAttemptsFor,
        refreshSave,
        stateOf,
        isClosed: () => closed,
        isSuspended: () => suspended,
        queueLength: () => queue.length,
        /** True while an offer from npcId waits in the queue (not ringing, held or connected yet). */
        hasQueued: (npcId) => queue.some((o) => o.npcId === npcId),
        /** The current offer (ringing, held or connected), for the adapter and tests. */
        current: () => (active ? { ...active, openTimer: undefined } : null),
    };
}

export default createPhoneRinger;
