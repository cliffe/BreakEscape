/**
 * The ringer's adapter: wires the pure state machine (phone-ringer.js) to the window.
 * Phone calls plan 2.2 (checks), 2.4 (layer, banner), 2.9 (hooks), 2.11 (call VARs).
 *
 * `installPhoneRinger(win)` is called once, right after window.npcManager exists
 * (js/main.js), and leaves the ringer on `win.phoneRinger`. Everything it touches is read
 * from `win` when it is used, so tests can pass a fake window.
 *
 * Slice A2c: a non-conversation minigame or a workstation popup no longer blocks ringing. The
 * call rings over it; Answer over a minigame holds the call (the hold pill) until it closes, and
 * Answer over a popup puts the popup aside and restores it when the call ends (rows 11 to 16).
 * A person-chat, a video call, a voiced or forced phone-chat and a scripted scene are
 * conversations and still block ringing.
 *
 * Slice A3 (row 10): the player's own phone (a text phone-chat that registers itself through
 * `registerPhone`) is not an obstacle. A call for a contact on that phone rings inside it, as a
 * panel over the phone's content, and Answer closes the phone (no `conversation_closed` for the
 * thread it was on) and reopens it on the same screen when the call ends. Any other open
 * phone-chat (a desk phone, a DM app) is a non-conversation minigame, as before (row 12).
 */
import { createPhoneRinger } from './phone-ringer.js';
import { normaliseRing, normaliseCall, pickButtonCall, pickPlacedCall } from './phone-ring-config.js';

const POPUP_IDS = ['laptop-popup', 'lab-popup'];
const SLOT_SYNC_DEBOUNCE_MS = 500;

/**
 * Why a call to someone in the building is refused at the press, before any dial or call row:
 * 'fighting' (the player is in a fight), 'angry' (they are hostile but calm down on their own,
 * behavior.hostile.calmAfterLeashMs with leash) or 'angryForGood'. Null: nothing of the kind.
 * Anger comes before being seen: moving out of sight would not help. A contact who isn't in the
 * building (no personId) is never refused here, not even in a fight.
 * @param {{ personId?: string|null }|null} answer - suspectCalls.check's answer
 */
export function callRefusal(win, answer) {
    const id = answer?.personId;
    if (!id) return null;
    if (win.playerInFight?.() === true) return 'fighting';
    // Knocked out, hidden or gone: nobody is there to be angry, so it rings out as before
    if (answer.result === 'noAnswer') return null;
    const hostiles = win.npcHostileSystem;
    if (!hostiles?.isNPCHostile?.(id) || hostiles.isNPCKO?.(id)) return null;
    // Nobody calms down in a room that isn't running yet
    if (win.roomDormancy?.isNpcDormant?.(id)) return 'angryForGood';
    const cfg = win.npcBehaviorManager?.getBehavior?.(id)?.config?.hostile || win.npcManager?.getNPC?.(id)?.behavior?.hostile;
    return cfg?.leash === true && cfg.calmAfterLeashMs > 0 ? 'angry' : 'angryForGood';
}

export function installPhoneRinger(win = window) {
    // The slot last handed to savePendingCall per contact, and the pending debounced sync (m1)
    const slotSent = new Map();
    let syncTimer = null;
    const doc = win.document;

    // ---- the layer ---------------------------------------------------------------
    let layer = doc.getElementById('phone-ring-layer');
    if (!layer) {
        layer = doc.createElement('div');
        layer.id = 'phone-ring-layer';
        layer.setAttribute('role', 'region');
        layer.setAttribute('aria-live', 'assertive');
        layer.setAttribute('aria-label', 'Incoming calls');
        layer.setAttribute('data-focus-trap-include', '');
        doc.body.appendChild(layer);
    }

    const fw = () => win.MinigameFramework;
    // Shown = no element from el up to the body is display:none (cheap: the ringer polls)
    const shownOnScreen = (el) => {
        for (let n = el; n && n !== doc.body; n = n.parentElement) {
            if (win.getComputedStyle(n).display === 'none') return false;
        }
        return true;
    };
    const nm = () => win.npcManager;
    // The name the player sees for a contact now (its shownName until the story names it), and
    // whether its face is hidden with the name. Through npcManager, so contacts without the
    // setting (and adapters without the method) read displayName || id exactly as before.
    const shownName = (npc, id) => {
        const m = nm();
        return npc?.shownName && typeof m?.contactShownName === 'function' ? m.contactShownName(npc) : (npc?.displayName || id);
    };
    const faceHidden = (npc) => {
        const m = nm();
        return !!(npc && typeof m?.contactNameHidden === 'function' && m.contactNameHidden(npc));
    };
    // A withheld number shows no name, face or caption, unless the story has since named a shownName contact
    const numberHidden = (view, npc) => {
        const m = nm();
        return !!view.withheld && !(npc && typeof m?.contactNamed === 'function' && m.contactNamed(npc));
    };
    // Display popups a call set aside, and which descriptor owns each (a newer descriptor takes them over)
    let asidePopups = [];
    const popupOwner = new WeakMap();
    const openMinigame = () => {
        const m = fw()?.currentMinigame;
        return m && !m._ending ? m : null;
    };
    const popupOpen = () => POPUP_IDS.some((id) => {
        const el = doc.getElementById(id);
        return !!el && !!el.style && el.style.display !== '' && el.style.display !== 'none';
    });
    /** A call the player has answered: on hold, or connecting. */
    const answeredCall = () => ['held', 'connected'].includes(ringer?.current?.()?.state);
    /**
     * A scripted voiced call the player has ended, its phone still open (the contact list, or a thread opened
     * from it). NPCManager still counts the scene until that phone closes, so scripted scenes, held texts and
     * the Mission Brief go on waiting for it. Only calls stop waiting, whichever phone they ring on. A scripted
     * scene already queued still goes before a new call, but not before one the player has answered: that
     * scene waits for this phone to close anyway, and the call would sit on Connecting until then.
     */
    const scriptedCallOver = () => {
        const m = openMinigame();
        return m?.scriptedCallOver === true && nm()?._scriptedCall?.minigame === m && (!queuedBeats() || answeredCall());
    };
    const sceneActive = () => !!nm()?.scriptedConversationActive?.() && !scriptedCallOver();
    const queuedBeats = () => (nm()?._scriptedCallQueue?.length || 0) > 0;
    const knockedOut = () => !!win.playerIsKnockedOut?.();
    /** The tutorial manager, or null if it is missing or throws. */
    const tutorialManager = () => {
        try { return win.getTutorialManager?.() || null; } catch (e) { return null; }
    };
    /**
     * The opening accept/skip modal is up or about to show: hold the ring fully until it is answered
     * (sweep item 9). Not while the prompt waits behind an opening screen (isPromptDue): that wait can
     * be long, and a minigame already holds the ring itself.
     */
    const tutorialPromptOpen = () => {
        const t = tutorialManager();
        return t ? (typeof t.isPromptDue === 'function' ? t.isPromptDue() === true : t.promptOpen === true) : false;
    };
    /**
     * A token for the active tutorial step panel, or null when none shows (sweep item 9). The token
     * changes when the step completes (TutorialManager.nextStep bumps currentStep), so the ring can be
     * held for at most 20 s of unpaused time from the offer, or until the step completes / the tutorial
     * ends, whichever first. Null while the opening modal is up (that is a full hold, not a timed one).
     */
    const tutorialStep = () => {
        const t = tutorialManager();
        if (!t || t.active !== true || t.promptOpen === true) return null;
        return typeof t.currentStep === 'number' ? t.currentStep : 0;
    };
    /** A conversation minigame: a person-chat (a video call is one: conversationMode "video-call"), or a phone-chat showing a call (2.2). */
    const isConversation = (m) => !!m && (m._sceneType === 'person-chat'
        || (m._sceneType === 'phone-chat' && (m.params?.voiced === true || m.params?.disableClose === true)));
    /**
     * A minigame that opts in to closing for a call (`yieldsToCall` true, e.g. the launch device
     * in launch-abort mode): Answer closes it, the call opens, and it reopens in the same state
     * after the call. Any other open minigame still holds the call until it closes (row 12).
     */
    const yieldsToCall = (m) => !!m && !isConversation(m) && m.yieldsToCall === true;

    // ---- the player's phone (A3) -------------------------------------------------
    /** The text phone-chat that registered itself (phone-chat-minigame.js `init`), or null. */
    let registeredPhone = null;
    const callerPhoneId = (npcId) => nm()?.getNPC?.(npcId)?.phoneId || 'player_phone';
    /** The open minigame when it is the registered phone and the caller's own phone (row 10), else null. */
    /** Toasts offering to call a contact back: { npcId, seen, handle, staleIf }. */
    const owedToasts = new Set();
    const hostPhone = (npcId) => {
        const m = openMinigame();
        if (!m || m !== registeredPhone || m._sceneType !== 'phone-chat') return null;
        if (!m.gameState?.isActive) return null;
        return (m.phoneId || 'player_phone') === callerPhoneId(npcId) ? m : null;
    };
    /**
     * Host phone open on a different contact, with a choice menu showing or a line still typing.
     * The call still rings inside the phone; opening waits (phone-ringer.js PHONE_MENU_HOLD_MS).
     * Once the player has picked a reply during the hold, wait only while that reply is typing:
     * a new menu after the reply does not keep the call held. A call the player answered
     * (answeredByPlayer) is never held by a menu, only by a typing line or a reply in flight.
     */
    const phoneMenuHold = (npcId, answeredByPlayer) => {
        const phone = hostPhone(npcId);
        if (!phone) return false;
        const thread = phone.currentNPCId;
        if (!thread || thread === npcId) return false;
        try {
            if (answeredByPlayer || phone.incomingCallHoldChose?.() === true) {
                if (typeof phone.incomingCallReplyBusy === 'function') {
                    return phone.incomingCallReplyBusy() === true;
                }
            }
            return phone.incomingCallShouldWait?.() === true;
        } catch (e) { return false; }
    };

    // ---- banner and pill ---------------------------------------------------------
    let ownedCallId = null;
    /** True while putAside() runs: the popup's close hook must not nudge the ringer (plan 2.9). */
    let settingAside = false;

    function clearLayer() {
        while (layer.firstChild) layer.removeChild(layer.firstChild);
        layer.classList.remove('ring-held');   // set again by showPill for a held pill
    }

    /** What the ring layer's focused control was, or null when focus is not inside the layer. */
    function captureLayerFocus() {
        const a = doc.activeElement;
        if (!a || a === doc.body || !layer.contains(a)) return null;
        // Same rule as the minigame manager's opener restore: only keyboard focus is carried over,
        // because a button focused by a mouse click makes Space and Enter count as a press on it.
        // Where :focus-visible is not supported (old Safari) the selector throws: assume keyboard, so
        // a keyboard user keeps focus. A mouse user on such a browser gets a harmless focus move.
        let kb = true;
        try { kb = !!a.matches?.(':focus-visible'); } catch (e) { /* selector unsupported: keep true */ }
        const box = a.closest?.('.incoming-call');
        return {
            kb,
            // Hang up (the pill) shares the incoming-call-decline class with Decline, so moving from the
            // pill to the banner for the same caller restores Decline. That is intended: Decline is the safe control.
            which: a.classList?.contains('incoming-call-decline') ? 'decline' : 'answer',
            npcId: box?.dataset?.npcId ?? null,
        };
    }

    // The ringer takes the banner down and then shows the pill (or the reverse) in one render, so
    // a removal that held keyboard focus is remembered for the show that follows it in the same tick.
    let focusLost = null;

    /** The focus record for a show: the layer's own focus now, else a pending loss while nothing else has focus. */
    function takeLostFocus() {
        const now = captureLayerFocus();
        const a = doc.activeElement;
        const pending = (!a || a === doc.body) ? focusLost : null;
        focusLost = null;
        return now || pending;
    }

    /**
     * A held Enter (or Space) would fire the button again on every repeat: ignore those repeats.
     * Other keys are left alone: a held walk key's repeats must still reach the game (core/player.js
     * keysBelongToUi reads a cancelled key as the button's own, and the walk would stop).
     */
    function guardRepeat(btn) {
        btn.addEventListener('keydown', (e) => {
            if (e.repeat && (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar')) e.preventDefault();
        });
    }

    /**
     * After focus hops to a new control while Enter or Space is still held, the next auto-repeat keydown
     * would activate that control over and over. Swallow repeats of those keys until the key is released
     * (or about 1 s passes). One listener at a time; a fresh, non-repeat keydown is never touched.
     */
    let repeatSwallow = null;
    function swallowHeldKeys() {
        if (repeatSwallow) repeatSwallow();
        const onKeydown = (e) => {
            if (!(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar')) return;
            // A fresh press means the old hold is over (Space activates on keyup, so a Space hop has no
            // further keyup coming; this also covers a keyup lost to a blur): disarm and let it through
            if (!e.repeat) { done(); return; }
            e.preventDefault();
            e.stopPropagation();
        };
        const onKeyup = (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') done(); };
        let timer = null;
        function done() {
            doc.removeEventListener('keydown', onKeydown, true);
            doc.removeEventListener('keyup', onKeyup, true);
            if (timer !== null) { try { win.clearTimeout(timer); } catch (e) { /* ignore */ } }
            if (repeatSwallow === done) repeatSwallow = null;
        }
        doc.addEventListener('keydown', onKeydown, true);
        doc.addEventListener('keyup', onKeyup, true);
        try { timer = win.setTimeout(done, 1000); } catch (e) { /* no timers: the keyup removes it */ }
        repeatSwallow = done;
    }

    /** The layer lost its focused control with no pill to take over: hand focus to the open minigame, if any. */
    function focusOpenMinigame() {
        const m = openMinigame();
        const root = m?.container;
        if (!root || root.isConnected === false) return;
        try {
            const items = fw()?._trapFocusables?.(root, false)
                || Array.from(root.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
                    .filter((n) => !n.disabled);
            // The X is the last thing to land on: Enter there would close the panel
            const target = items.find((n) => n.id !== 'minigame-close') || items[0];
            if (target) { target.focus?.(); swallowHeldKeys(); }
        } catch (e) { /* no focus in this environment */ }
    }

    /** Take the in-phone panel down, wherever it is (the phone it was in may be gone already). */
    function hidePhonePanel() {
        try { registeredPhone?.hideIncomingCall?.(); } catch (e) { /* the phone is being torn down */ }
    }

    function el(tag, className, text) {
        const e = doc.createElement(tag);
        if (className) e.className = className;
        if (text !== undefined) e.textContent = text;
        return e;
    }

    function avatarSrc(npc) {
        // A relative asset path is served under /break_escape/ (as npc-barks.js resolves it)
        const a = String(npc.avatar);
        return (a.startsWith('/') || a.startsWith('http')) ? a : `/break_escape/${a.replace(/^\/+/, '')}`;
    }

    /** The ring's caption: the offer's own callLabel, else the contact's (as the call screen does, M5 R3 n1). */
    function ringCaption(view, npc) {
        if (view.callLabel) return view.callLabel;
        return (npc && typeof npc.callLabel === 'string') ? npc.callLabel : '';
    }

    /** Row 10: the same call, drawn inside the open phone instead of the top-centre layer. */
    function showPhonePanel(view, npc, name) {
        const phone = hostPhone(view.npcId);
        if (!phone?.showIncomingCall) return false;
        clearLayer();
        phone.showIncomingCall({
            npcId: view.npcId,
            name,
            caption: numberHidden(view, npc) ? '' : ringCaption(view, npc),
            avatar: (!numberHidden(view, npc) && !faceHidden(npc) && npc?.avatar) ? avatarSrc(npc) : null,
            withheld: numberHidden(view, npc),
            forced: !!view.forced,
            connecting: !!view.connecting,
            menuHold: !!view.menuHold,
            typingOnly: !!view.typingOnly,
            onAnswer: () => win.phoneRinger?.answer(view.npcId),
            onDecline: () => win.phoneRinger?.decline(view.npcId),
            // A3 R1 m3: an answered call that has not opened yet can still be hung up from hold
            ...(view.connecting && view.canHangUp ? { onHangUp: () => win.phoneRinger?.hangUp(view.npcId) } : {}),
        });
        return true;
    }

    function showBanner(view) {
        const npc = nm()?.getNPC?.(view.npcId);
        if (view.inPhone) {
            const phoneName = numberHidden(view, npc) ? 'No caller ID' : shownName(npc, view.npcId);
            if (showPhonePanel(view, npc, phoneName)) return;
        }
        hidePhonePanel();
        const lost = takeLostFocus();
        // A mouse-focused button is dropped to the body before it is removed (blurring afterwards does nothing)
        if (lost && !lost.kb && layer.contains(doc.activeElement)) {
            try { doc.activeElement.blur?.(); } catch (e) { /* ignore */ }
        }
        clearLayer();
        // Sweep item 9: when the banner rings while a tutorial step panel is up, drop it clear of
        // SKIP TUTORIAL and the step counter (CSS moves the top-centre layer to the bottom).
        layer.classList.toggle('under-tutorial', tutorialStep() !== null);
        const name = numberHidden(view, npc) ? 'No caller ID' : shownName(npc, view.npcId);
        const box = el('div', 'incoming-call');
        box.dataset.npcId = view.npcId;
        const avatar = el('div', 'incoming-call-avatar');
        if (!numberHidden(view, npc) && !faceHidden(npc) && npc?.avatar) {
            const img = doc.createElement('img');
            img.alt = '';
            img.src = avatarSrc(npc);
            avatar.appendChild(img);
        } else {
            avatar.textContent = '☎';   // a plain handset glyph
        }
        box.appendChild(avatar);
        const body = el('div', 'incoming-call-body');
        body.appendChild(el('div', 'incoming-call-name', name));
        const caption = numberHidden(view, npc) ? '' : ringCaption(view, npc);
        if (caption) body.appendChild(el('div', 'incoming-call-caption', caption));
        body.appendChild(el('div', 'incoming-call-status',
            view.overMinigame ? 'Incoming call · Answer puts them on hold until you close this' : 'Incoming call'));
        box.appendChild(body);
        const buttons = el('div', 'incoming-call-buttons');
        const answer = el('button', 'incoming-call-answer', 'Answer');
        answer.type = 'button';
        answer.setAttribute('aria-label', `Answer call from ${name}`);
        answer.addEventListener('click', () => win.phoneRinger?.answer(view.npcId));
        guardRepeat(answer);
        buttons.appendChild(answer);
        if (!view.forced) {
            const decline = el('button', 'incoming-call-decline', 'Decline');
            decline.type = 'button';
            decline.setAttribute('aria-label', 'Decline call');
            decline.addEventListener('click', () => win.phoneRinger?.decline(view.npcId));
            guardRepeat(decline);
            buttons.appendChild(decline);
        }
        box.appendChild(buttons);
        layer.appendChild(box);
        if (lost?.kb) {
            // The same control again for the same caller; a different caller gets the safe one, Decline
            const target = (lost.npcId === view.npcId && lost.which === 'answer') ? answer : (buttons.querySelector('.incoming-call-decline') || answer);
            try { target.focus(); } catch (e) { /* no focus in this environment */ }
        }
    }

    function showPill(view) {
        hidePhonePanel();
        const lost = takeLostFocus();
        clearLayer();
        const npc = nm()?.getNPC?.(view.npcId);
        const name = numberHidden(view, npc) ? 'Caller' : shownName(npc, view.npcId);
        // A held pill (an overlay is up over a ringing call) says the same as the waiting one and sits above
        // the overlay (phone-ring.css .ring-held); it takes no clicks and has no buttons.
        layer.classList.toggle('ring-held', !!view.held);
        const box = el('div', view.held ? 'incoming-call incoming-call-hold incoming-call-held'
            : view.waiting ? 'incoming-call incoming-call-hold incoming-call-waiting' : 'incoming-call incoming-call-hold');
        box.dataset.npcId = view.npcId;
        box.appendChild(el('div', 'incoming-call-status',
            (view.waiting || view.held) ? `${name} · call waiting`
                : view.owed ? `${name} · connecting` : `${name} · on hold · close this to talk`));
        if (view.canHangUp) {
            const hang = el('button', 'incoming-call-decline', 'Hang up');
            hang.type = 'button';
            hang.setAttribute('aria-label', 'Hang up');
            hang.addEventListener('click', () => win.phoneRinger?.hangUp(view.npcId));
            guardRepeat(hang);
            box.appendChild(hang);
        }
        layer.appendChild(box);
        // A call falling due behind a chat gets one short buzz, so the pill is not the only cue
        // (the ringtone proper starts when the block lifts). The ringer sets view.buzz only when the call changed.
        if (view.buzz) { try { win.soundManager?.play?.('phone_vibrate'); } catch (e) { /* a missing sound must never break a call */ } }
        // The focused Answer or Hang up button was just removed: keep keyboard focus in the ring
        if (lost?.kb) {
            const hang = box.querySelector('button');
            if (hang) { try { hang.focus(); swallowHeldKeys(); } catch (e) { /* no focus in this environment */ } }
            else if (!view.held) focusOpenMinigame();   // never pull focus out of the modal that holds the call
        }
    }

    /** Take the ring down (banner or pill); focus moves on if the removed control had it. */
    function hideLayer() {
        const lost = captureLayerFocus();
        if (lost) {
            // A mouse-focused button just drops to the body; only keyboard focus is carried on
            if (lost.kb) {
                focusLost = lost;
                // Nothing took the ring's place: give focus to the open minigame, unless it went elsewhere
                Promise.resolve().then(() => {
                    if (focusLost !== lost) return;
                    focusLost = null;
                    const a = doc.activeElement;
                    if (!a || a === doc.body) focusOpenMinigame();
                });
            } else {
                try { doc.activeElement?.blur?.(); } catch (e) { /* ignore */ }
            }
        }
        clearLayer();
    }

    // ---- sound -------------------------------------------------------------------
    // phone_ringtone (A8) loops through the sound manager's notification volume while the call
    // rings. If it failed to load, fall back to phone_vibrate every 2 s as before.
    let ringTimer = null;
    let ringtonePlaying = false;
    function startRingtone() {
        const sm = win.soundManager;
        if (!sm?.play) return;
        try {
            if (sm.sounds?.phone_ringtone) {
                sm.play('phone_ringtone', { loop: true });
                ringtonePlaying = true;
            } else {
                sm.play('phone_vibrate');
                ringTimer = win.setInterval(() => { try { sm.play('phone_vibrate'); } catch (e) { /* ignore */ } }, 2000);
            }
        } catch (e) { /* a missing sound must never break a call */ }
    }
    function stopRingtone() {
        if (ringTimer) { win.clearInterval(ringTimer); ringTimer = null; }
        if (ringtonePlaying) {
            ringtonePlaying = false;
            try { win.soundManager?.stop?.('phone_ringtone'); } catch (e) { /* ignore */ }
        }
    }

    // The contacts already told that a call waits out the fight, and when (ms). ringBlocked runs
    // many times a second; the toast is once per contact per HELD_TOAST_AGAIN_MS.
    const heldRingToasted = new Map();
    const HELD_TOAST_AGAIN_MS = 30000;
    function noteHeldRing(npcId) {
        if (typeof npcId !== 'string' || !npcId) return;
        const t = Date.now();
        const last = heldRingToasted.get(npcId);
        if (last !== undefined && t - last < HELD_TOAST_AGAIN_MS) return;
        heldRingToasted.set(npcId, t);
        try {
            const nameOf = (id) => shownName(nm()?.getNPC?.(id), id);
            const name = nameOf(npcId);
            // Stale once no call from a contact shown under this name is waiting in the queue (it rang, was
            // answered or went): a toast held behind a panel is then dropped, not replayed after the call
            // (notifications.js staleIf). Matched by name, not id: the hold keeps one toast for identical
            // text, which two contacts with one display name share (m08's two agent_0x99 records), so it
            // stays until neither is queued. Read lazily: `ringer` is set up below.
            const staleIf = () => {
                const ids = new Set([npcId]);
                for (const id of (nm()?.npcs?.keys?.() || [])) if (nameOf(id) === name) ids.add(id);
                for (const id of ids) if (ringer.hasQueued(id)) return false;
                return true;
            };
            const npc = nm()?.getNPC?.(npcId);
            // A shownName contact: a toast held behind a panel shows the name as it is when drawn
            const refresh = npc?.shownName ? { refresh: () => ({ message: `${nameOf(npcId)} is calling. It rings when the fight is over.` }) } : {};
            win.showNotification?.(`${name} is calling. It rings when the fight is over.`, 'info', 'Incoming', 4000, { staleIf, ...refresh });
        } catch (e) { /* cosmetic */ }
    }

    // ---- the adapter -------------------------------------------------------------
    let endingBusy = false;   // the call ending now was refused as busy (onOutcome)
    const adapter = {
        // A non-conversation minigame or a popup does not block: the call rings over it
        // The player's own phone does not block either: the call rings inside it (row 10)
        // The tutorial hold is timed, so it is not here: the ringer consults tutorialPromptOpen /
        // tutorialStep and holds per offer (sweep item 9).
        ringBlocked(npcId) {
            // A fight in progress holds a new ring: it rings once the fight is over (a ringing or
            // forced call is requeued, row 23). The player is told once per contact per fight.
            if (win.playerInCombat?.()) {
                noteHeldRing(npcId);
                return true;
            }
            return isConversation(openMinigame()) || sceneActive() || queuedBeats() || knockedOut();
        },
        tutorialPromptOpen,
        tutorialStep,
        // A popup does not block opening either: row 11 puts it aside; the caller's own phone is
        // closed for the call (row 10). A minigame that yields to a call is put aside only for
        // an Answer given over it that is still owed (info.playerAnswer); any other held call
        // waits for it to close.
        openBlocked(info) {
            const open = openMinigame();
            if (open && open !== hostPhone(info?.npcId) && !(info?.playerAnswer && yieldsToCall(open))) return true;
            if (sceneActive() || knockedOut()) return true;
            return !(info && info.second) && queuedBeats() && !scriptedCallOver();
        },
        phoneHost: (npcId) => !!hostPhone(npcId),
        phoneMenuHold,
        answering() { try { win.playerPoses?.phoneLead?.(); } catch (e) { /* cosmetic */ } },
        conversationOpen() {
            return isConversation(openMinigame()) || sceneActive();
        },
        minigameOpen(npcId) {
            const m = openMinigame();
            return !!m && !isConversation(m) && m !== hostPhone(npcId);
        },
        // R2 M1: the open minigame yields to a call right now (an Answer given now is owed to it)
        minigameYields(npcId) {
            return adapter.minigameOpen(npcId) && yieldsToCall(openMinigame());
        },
        // Banner only: Answer holds the call when a minigame is open and does not yield to it.
        minigameHoldsCall(npcId) {
            return adapter.minigameOpen(npcId) && !yieldsToCall(openMinigame());
        },
        // The ringing banner is hidden by hud-lanes over any panel or popup (not the caller's own
        // phone, and not a minigame that yields to a call: the banner shows over it, so the ring
        // times out as usual)
        ringHidden(npcId) {
            if (popupOpen()) return true;
            // A confirm question (two named buttons) covers the ring: the ring waits for the answer
            // instead of timing out behind it. A display popup does not: the banner shows over it.
            if (doc.querySelector('.game-confirm-overlay:not(.game-display-overlay)')) return true;
            return adapter.minigameOpen(npcId) && !yieldsToCall(openMinigame());
        },
        knockedOut,
        isPaused() {
            if (win.breakEscapeSessionOverlayShowing) return true;
            if (doc.hidden) return true;
            if (doc.querySelector('.game-menu-overlay.visible')) return true;
            // A screen that must hold the ring carries data-blocks-ring on its root: the title
            // screen (both forms) and the Mission Brief popup. Other minigames don't block.
            for (const el of doc.querySelectorAll('[data-blocks-ring]')) {
                if (el.isConnected && shownOnScreen(el)) return true;
            }
            return false;
        },
        // player-damage-interrupt.js stamps every hit on the performance clock, the ringer's clock
        // The quiet time after a hit only stands in for a fight still going. Within the hit window
        // playerInCombat is false only when the fight is won (nothing chasing anywhere, no awake
        // hostile in the room, every recent chaser down); then the last hit no longer holds a ring or
        // re-ring, so a call held by a fight comes back as soon as the last attacker is down. The
        // 1.5 s chaser linger never ends the hold early: a lingering chaser keeps the 4 s rule. Every hit on the player comes from an NPC
        // (player-health.js damage callers), and with no hostile system to ask it stays in combat.
        lastHitAt: () => {
            const t = win.lastPlayerHitAt?.();
            if (typeof t !== 'number') return null;
            if (typeof win.playerInCombat === 'function' && !win.playerInCombat()) return null;
            return t;
        },
        outgoingActive: () => false,             // the ringer owns the outgoing call as its active offer (A5)
        callMinigameOpen() {
            const m = fw()?.currentMinigame;
            if (!m || m._ending || !ownedCallId) return false;
            if (m.params?.ringerCall?.id === ownedCallId) return true;
            // The call is suspended under a form it opened (a #helpdesk_request, #trigger_minigame):
            // the form is the open minigame and the call's phone waits in its returnTo
            return m.params?.returnTo?._parentParams?.ringerCall?.id === ownedCallId;
        },
        openCallId() {
            const m = fw()?.currentMinigame;
            return m?.params?.ringerCall?.id || null;
        },
        openCall(offer, info) {
            const npc = nm()?.getNPC?.(offer.npcId);
            if (!npc || !fw()?.startMinigame) return false;
            // The same toast hold that _queueScriptedConversation puts up (F24)
            win.holdRecentNotifications?.();
            win.expectPanelWithin?.(1000);
            const id = info.ringerCall.id;
            ownedCallId = id;
            let started = null;
            // The call knot is the contact's position only while the call is open; the thread
            // reads currentKnot, so a ring that is declined or missed never moved it (R2 M1)
            // (put back if the open is refused or throws, so a refusal leaves no moved knot)
            // An outgoing call moves it at the connect (goToKnot), after the dial has decided
            // whether anyone answers (A5).
            const outgoing = info.ringerCall.direction === 'outgoing';
            const previousKnot = npc.currentKnot;
            if (offer.knot && !outgoing) npc.currentKnot = offer.knot;
            try {
                started = fw().startMinigame('phone-chat', null, {
                    npcId: offer.npcId,
                    phoneId: npc.phoneId || 'player_phone',
                    // resume: a re-ring of an unfinished call restores the saved story. The phone
                    // falls back to resumeKnot when that story is parked on a finished call's end
                    // (a second call must not open on the first call's last choice). Only a
                    // mapping-level resume carries the fallback: a forced call that re-rings
                    // after a hit (resumeCall) keeps restoring its saved story as before.
                    startKnot: (!outgoing && info.resume && npc.storyState) ? null : offer.knot,
                    ...((!outgoing && info.resume && npc.storyState) ? { resume: true, ...(offer.resume ? { resumeKnot: offer.knot } : {}) } : {}),
                    title: shownName(npc, null) || 'Phone',
                    theme: npc.inRoom ? undefined : npc.phoneTheme,   // inRoom: always the call screen
                    disableClose: !!offer.disableClose,
                    voiced: true,
                    callLabel: offer.callLabel || null,
                    showCancel: false,
                    ringerCall: { id, direction: info.ringerCall.direction, callback: !!info.ringerCall.callback,
                        // cutReplay: an authored Call replaying a call cut short (the ringer's cutAttempts)
                        knot: offer.knot || null, replay: !!offer.heldByHit || !!offer.cutReplay,
                        attempts: Array.isArray(offer.attempts) ? offer.attempts : [] },
                    // An outgoing call: the entry's `when` is checked as it connects (A5)
                    ...(outgoing ? { dial: { when: info.dial?.when || null, callback: !!info.ringerCall.callback,
                        ...(info.dial?.suspect ? { suspect: info.dial.suspect } : {}) } } : {})
                });
            } catch (err) {
                console.error('phone ringer: the call failed to open', err);
                // startMinigame installs the minigame before init/start: end a half-built call
                const half = fw().currentMinigame;
                if (half && half.params?.ringerCall?.id === id && !half._ending) {
                    try { fw().endMinigame(false, null); } catch (e) { /* nothing more to do */ }
                }
                ownedCallId = null;
                npc.currentKnot = previousKnot;
                return false;
            }
            if (!started) { ownedCallId = null; npc.currentKnot = previousKnot; }
            return !!started;
        },
        // Row 11: close the open workstation popup with its own close function (state kept,
        // plan 1.3) and say which one it was. The lab frame's `src` property is saved, never the
        // attribute: openLabWorkstation compares the property, and a different string would reload
        // the sheet and lose its scroll position.
        putAside(npcId) {
            // Read-only gameDisplay popups (a note, an observation, a panel hint) are set aside, not closed:
            // hidden and inert with their state, and back when the call ends (reopen, restorePopups). A
            // confirm question is not one (no game-display-overlay class) and is never touched here.
            const fresh = [];
            for (const o of Array.from(doc.querySelectorAll('.game-display-overlay:not([data-call-aside])'))) {
                try { if (o._gameDisplayAside?.()) fresh.push(o); } catch (err) { console.error('phone ringer: setting a display popup aside failed', err); }
            }
            const d = adapter.putAsideRest(npcId);
            if (!fresh.length && !d) return null;
            // Popups still aside from an earlier descriptor move to this newer one (the older is given up)
            const all = [...asidePopups.filter((el) => el.isConnected && !fresh.includes(el)), ...fresh];
            const out = d || { kind: 'popups' };
            out.popups = all;
            asidePopups = all;
            for (const el of all) popupOwner.set(el, out);
            return out;
        },
        // Put back the display popups a descriptor set aside (only those it still owns), in their original order.
        restorePopups(d) {
            if (!d?.popups) return;
            for (const el of d.popups) {
                if (popupOwner.get(el) !== d) continue;
                popupOwner.delete(el);
                asidePopups = asidePopups.filter((x) => x !== el);
                try { if (el.isConnected) el._gameDisplayRestore?.(); } catch (err) { console.error('phone ringer: restoring a display popup failed', err); }
            }
        },
        // The call will not return them (the ending started): close what the descriptor still owns.
        closePopups(d) {
            if (!d?.popups) return;
            for (const el of d.popups) {
                if (popupOwner.get(el) !== d) continue;
                popupOwner.delete(el);
                asidePopups = asidePopups.filter((x) => x !== el);
                try { el._gameDisplayClose?.(); } catch (err) { console.error('phone ringer: closing a display popup failed', err); }
            }
        },
        putAsideRest(npcId) {
            // Row 10: close the player's phone with _closingForCall (its cleanup then emits no
            // conversation_closed for the thread it was on) and remember its screen
            const phone = hostPhone(npcId);
            if (phone) {
                const state = phone.callReopenState?.() || { params: { ...phone.params }, thread: null };
                phone.params = phone.params || {};
                phone.params._closingForCall = true;
                try {
                    fw().endMinigame(false, null);
                } catch (err) {
                    console.error('phone ringer: closing the phone for a call failed', err);
                }
                // The close threw and the phone is still open (A3 R1 n2): it must not keep the flag, or a
                // later real close would skip its thread's conversation_closed. Nothing was put aside.
                if (fw().currentMinigame === phone && !phone._ending) {
                    delete phone.params._closingForCall;
                    return null;
                }
                // Remember which contact the call is to: when it is the thread the phone was on,
                // the call's own phone-chat emits conversation_closed for that contact, so
                // dropDisplaced must not emit a second one (sweep item 1).
                return { kind: 'phone', callNpcId: npcId, ...state };
            }
            // An opted-in minigame (yieldsToCall) closes for the call and comes back after it. Its
            // callReopenState() says how; null means close it but do not bring it back.
            const yielding = openMinigame();
            if (yieldsToCall(yielding)) {
                const sceneType = yielding._sceneType;
                const state = typeof yielding.callReopenState === 'function'
                    ? yielding.callReopenState()
                    : { params: { ...(yielding.params || {}) } };
                try {
                    fw().endMinigame(false, null);
                } catch (err) {
                    console.error('phone ringer: closing a minigame for a call failed', err);
                }
                if (fw().currentMinigame === yielding && !yielding._ending) return null;
                return state ? { kind: 'minigame', sceneType, params: { ...(state.params || {}) } } : null;
            }
            if (yielding) return null;
            const laptop = doc.getElementById('laptop-popup');
            const lab = doc.getElementById('lab-popup');
            const shown = (e) => !!e && !!e.style && e.style.display !== '' && e.style.display !== 'none';
            let d = null;
            settingAside = true;
            try {
                if (shown(laptop)) {
                    d = { kind: 'laptop' };
                    win.closeLaptop?.();
                } else if (shown(lab)) {
                    d = { kind: 'lab', src: doc.getElementById('lab-frame')?.src || null };
                    win.closeLabWorkstation?.();
                }
            } finally { settingAside = false; }
            return d;
        },
        // A3 R1 M1: a descriptor that will not come back. A phone closed for a call skipped its thread's
        // conversation_closed; it is emitted here, once, for the thread it was on (not for the list).
        dropDisplaced(d, { closing = false } = {}) {
            // Only the ending closes the note; any other drop (a hit, something else open) gives it back
            if (closing) adapter.closePopups(d); else adapter.restorePopups(d);
            if (d?.kind !== 'phone' || !d.thread) return;
            // A call placed from, or answered over, the same contact's own thread: when that call
            // actually opened its own phone-chat, it already emitted conversation_closed for this
            // contact, so emitting here would fire it twice (plan 2.5 says once). The ringer marks
            // `callOpened` when the call's conversation opens. A call for the same contact that never
            // opened (giveUp, the ending closing over a held offer, an outgoing dial that rang out)
            // emits nothing, so the displaced thread is still owed its event (R1 m1). A different
            // thread is always owed it (row 10: a call to Y answered over X's thread). Sweep item 1.
            if (d.callNpcId && d.thread === d.callNpcId && d.callOpened) return;
            win.eventDispatcher?.emit?.(`conversation_closed:${d.thread}`, { npcId: d.thread, timestamp: Date.now() });
        },
        // Rows 11, 25: the popup comes back as it was, unless something else is open by then
        reopen(d) {
            if (!d) return;
            adapter.reopenSurface(d);
            // After the reopen, so the note is on top of the phone, lab or laptop and holds the focus (its X)
            adapter.restorePopups(d);
        },
        reopenSurface(d) {
            if (d.kind === 'popups') return;
            if (openMinigame() || popupOpen()) { adapter.dropDisplaced(d); return; }
            if (d.kind === 'laptop') win.openCryptoWorkstation?.();
            else if (d.kind === 'lab') win.openLabWorkstation?.(d.src);
            else if (d.kind === 'minigame') {
                // A yieldsToCall minigame, with the params it had (its own state restore does the rest)
                try { fw()?.startMinigame(d.sceneType, null, { ...(d.params || {}) }); } catch (err) { console.error('phone ringer: reopening a minigame failed', err); }
            }
            else if (d.kind === 'phone') {
                // The phone as it was opened, on the thread it was on (or its contact list). A
                // reopen is not the first open: no startKnot, nothing re-run (as returnToPhoneAfterNotes).
                const params = { ...(d.params || {}) };
                delete params.startKnot;
                delete params._closingForCall;
                if (d.thread) params.npcId = d.thread; else delete params.npcId;
                let started = null;
                try { started = fw()?.startMinigame('phone-chat', null, params); } catch (err) { console.error('phone ringer: reopening the phone failed', err); }
                if (!started) adapter.dropDisplaced(d);
            }
        },
        showBanner,
        hideBanner() { hidePhonePanel(); hideLayer(); layer.classList.remove('under-tutorial'); },
        showPill,
        hidePill: hideLayer,
        ringtone(on) {
            stopRingtone();
            if (on) startRingtone();
        },
        vibrate() {
            try { win.soundManager?.play?.('phone_vibrate'); } catch (e) { /* ignore */ }
        },
        // opts (an action button, a staleIf) go to the notification; without them the call keeps its 3 args
        /** `owedBy`: the contact this toast offers to call back; it goes once their phone shows them (seenOnPhone). */
        toast(text, opts, owedBy) {
            if (!opts) { win.showNotification?.(text, 'info', 'Phone'); return; }
            if (!owedBy) { win.showNotification?.(text, 'info', 'Phone', 5000, opts); return; }
            const rec = { npcId: owedBy, seen: false, handle: null };
            rec.staleIf = () => rec.seen || opts.staleIf?.() === true;
            rec.handle = win.showNotification?.(text, 'info', 'Phone', 5000,
                { ...opts, staleIf: rec.staleIf });
            owedToasts.add(rec);
        },
        /**
         * The toast's "Call back" (MI2): dial the contact's pending callback from wherever the player is.
         * The phone open on any screen that is not a call (this contact's thread, another's, the contact
         * list) dials: the ringer sets that screen aside and reopens it when the call ends. A closed phone
         * opens on the thread first (the way a bark tap opens it) and dials once it is up. Does nothing
         * when the callback is gone, a live call, another minigame, a popup, scene or knock-out stands in
         * the way.
         */
        callBack(npcId) {
            if (!liveCallback(npcId)) return;
            const open = openMinigame();
            if (open) {
                if (hostPhone(npcId) === open && !isConversation(open) && !popupOpen() && !sceneActive() && !knockedOut()) win.phoneRinger?.placeCall?.(npcId, {});
                return;
            }
            const npc = nm()?.getNPC?.(npcId);
            if (!npc || npc.callId || popupOpen() || sceneActive() || knockedOut() || !fw()?.startMinigame) return;
            // Once: the ringer reopens this thread with the params it had (onInit included) when the call
            // ends, and a second dial would ring the callback the hang-up just left, so End call did nothing
            let dialled = false;
            const dial = () => { if (liveCallback(npcId)) win.phoneRinger?.placeCall?.(npcId, {}); };
            const go = () => {
                fw().startMinigame('phone-chat', null, {
                    npcId,
                    npcName: shownName(npc, npcId),
                    avatar: faceHidden(npc) ? null : npc.avatar,
                    inkStoryPath: npc.storyPath,
                    startKnot: null,
                    phoneId: npc.phoneId,
                    theme: npc.inRoom ? undefined : npc.phoneTheme,   // inRoom: always the call screen
                    onInit: () => { if (dialled) return; dialled = true; setTimeout(dial, 0); },
                });
            };
            try {
                if (win.playerPoses?.openWithPhoneLead) win.playerPoses.openWithPhoneLead(go); else go();
            } catch (err) { console.error('phone ringer: opening the phone for a callback failed', err); }
        },
        // A story call ended early leaves no engine callback when a visible hand-made `call` entry on the
        // same knot applies now: that entry's "Call" is the way back (a different knot does not count)
        authoredCallCovers(npcId, knot) {
            const npc = nm()?.getNPC?.(npcId);
            if (!npc || !knot) return false;
            return normaliseCall(npc.call).some((e) => e.button !== false && e.knot === knot
                && (!e.when || !!nm()?.callConditionHolds?.(e.when)));
        },
        displayName: (npcId) => { const npc = nm()?.getNPC?.(npcId); return npc ? (shownName(npc, null) || null) : null; },
        // null without a shownName setting (render keys unchanged); else hidden or named, so the
        // banner and pill redraw when the story names the contact
        nameKey: (npcId) => {
            const npc = nm()?.getNPC?.(npcId);
            if (!npc?.shownName || typeof nm()?.contactNameHidden !== 'function') return null;
            return nm().contactNameHidden(npc) ? 'hidden' : 'named';
        },
        // Re-check a queued or ringing offer's opt-in `ring.ringWhile`. Returns false (stale, drop)
        // only when npcManager can confidently say so (a globalVars-only condition that now fails);
        // otherwise true (keep ringing). Missing npcManager keeps the offer.
        ringConditionHolds: (cond) => { const m = nm(); return m?.ringConditionHolds ? m.ringConditionHolds(cond) : true; },
        emit(name, data) { win.eventDispatcher?.emit?.(name, data); },
        setGlobal(map) {
            const globals = win.gameState?.globalVariables;
            if (!globals || !map) return;
            // Every key is written before any is announced: jsonb sorts the keys, so a row
            // on one key must already see the others.
            const announce = [];
            for (const [name, value] of Object.entries(map)) {
                const oldValue = globals[name];
                globals[name] = value;
                win.npcConversationStateManager?.broadcastGlobalVariableChange?.(name, value, null);
                announce.push({ name, value, oldValue });
            }
            // A key a listener has since changed is skipped: that write announced itself.
            announce.forEach(data => {
                if (Object.is(globals[data.name], data.value)) win.eventDispatcher?.emit?.(`global_variable_changed:${data.name}`, data);
            });
        },
        // R2: put a dropped `ringWhile` ring's own setGlobal latch back. The map is { name: { wrote,
        // prev } }. Restore only a key still holding `wrote`, so a write after the offer stands (n2),
        // and do NOT emit global_variable_changed: a dropped ring never happened, so no event mapping
        // should react, and a mapping that listens on its own latch's change cannot loop (n1). The ink
        // VAR sync (broadcast) still runs so loaded stories stay in step; it does not re-enter mappings.
        restoreGlobals(map) {
            const globals = win.gameState?.globalVariables;
            if (!globals || !map) return;
            for (const [name, rec] of Object.entries(map)) {
                if (!rec || typeof rec !== 'object') continue;
                if (globals[name] !== rec.wrote) continue;
                globals[name] = rec.prev;
                win.npcConversationStateManager?.broadcastGlobalVariableChange?.(name, rec.prev, null);
                // The open chat's story took the latch when the ring was offered (npc-manager writes it there):
                // put it back too. deferEmit drops the event, so nothing reacts to the undo.
                win.stateSync?.writeGlobal?.(name, rec.prev, { openChat: true, deferEmit: true });
            }
        },
        // Kept on the NPC; exportPhoneState saves it with the thread (plan 2.7)
        savePendingCall(npcId, slot) {
            const npc = nm()?.getNPC?.(npcId);
            if (npc) npc.pendingCall = slot || null;
            // A changed slot goes to the server at once (debounced). The unload flush can drop
            // phoneState when it is over its size limit while the trigger or timed mark that
            // belongs to the call still goes, which would strand the call (A4 R1 m1)
            const key = JSON.stringify(slot || null);
            if (slotSent.get(npcId) === key) return;
            slotSent.set(npcId, key);
            if (syncTimer) win.clearTimeout(syncTimer);
            syncTimer = win.setTimeout(() => {
                syncTimer = null;
                try { Promise.resolve(win.stateSync?.sync?.()).catch(() => {}); } catch (e) { /* ignore */ }
            }, SLOT_SYNC_DEBOUNCE_MS);
        },
        // A6: run the offer's voicemail knot into the contact's thread
        voicemail(offer, { quiet } = {}) {
            try {
                Promise.resolve(nm()?.runVoicemail?.(offer.npcId, offer.voicemailKnot,
                    { withheld: offer.withheld === true, quiet: !!quiet })).catch(() => {});
            } catch (e) { console.error('phone ringer: voicemail failed', e); }
        },
        // A6: a callback was set or cleared: the open thread's call button and the missed row's button follow
        callbackChanged(npcId) {
            const m = fw()?.currentMinigame;
            if (m && m._sceneType === 'phone-chat' && m.currentNPCId === npcId && !m._ending) {
                try { m._refreshCallButton?.(npcId); } catch (e) { /* the thread is going */ }
            }
            refreshOpenList();
        },
        owesCallBack: (npcId) => phoneRinger.owesCallBack(npcId),
        /** The caller's own phone is open on its contact list or the caller's thread, so the missed call shows there. */
        missedOnScreen(npcId) {
            const phone = hostPhone(npcId);
            return !!phone && (phone.ui?.currentView === 'contact-list' || phone.currentNPCId === npcId);
        },
        // The thread rows (A4, plan 2.6)
        onOutcome(kind, offer, extra) {
            const mgr = nm();
            if (!mgr?.addCallRow || !offer) return;
            const withheld = offer.withheld === true;
            if (kind === 'declined' || kind === 'missed' || kind === 'rang_off'
                || (kind === 'dropped' && extra && extra.missed)) {
                mgr.addCallRow(offer.npcId, 'missed', { withheld, attempt: extra && extra.attempt });
            } else if (kind === 'no_answer') {
                mgr.addCallRow(offer.npcId, 'no_answer', { busy: endingBusy });
            } else if (kind === 'ended') {
                mgr.addCallRow(offer.npcId, offer.direction === 'outgoing' ? 'outgoing' : 'incoming',
                    { seconds: extra && extra.seconds, withheld, attempt: extra && extra.attempt, fold: extra && extra.fold });
            }
        },
    };

    const clock = {
        now: () => win.performance.now(),
        setTimeout: (fn, ms) => win.setTimeout(fn, ms),
        clearTimeout: (id) => win.clearTimeout(id),
        defer: (fn) => (win.queueMicrotask || queueMicrotask)(fn),
    };

    const ringer = createPhoneRinger({ adapter, clock });

    // Item 7: a pending callback is still worth offering only while its ring's callbackWhen condition
    // holds. The adapter evaluates it (it owns the globals via callConditionHolds); a failing one is
    // cleared quietly so the "Call back" button never dials an out-of-date knot. A reload restores a
    // callback without its condition (the save is unchanged), so the re-check applies only this session.
    function liveCallback(npcId) {
        const cb = ringer.callbackFor(npcId);
        if (!cb) return null;
        if (cb.callbackWhen && !nm()?.callConditionHolds?.(cb.callbackWhen)) {
            ringer.clearStaleCallback(npcId);
            return null;
        }
        return cb;
    }

    /**
     * An open contact list redraws its "Call back" marks. Deferred to a microtask, one for any number of
     * changes: building a row reads liveCallback, which can itself clear a stale callback and land here.
     */
    let listRefreshQueued = false;
    function refreshOpenList() {
        if (listRefreshQueued) return;
        listRefreshQueued = true;
        clock.defer(() => {
            listRefreshQueued = false;
            const m = openMinigame();
            if (!m || m._sceneType !== 'phone-chat' || m._ending) return;
            try { m.ui?.refreshContactList?.(); } catch (e) { /* the list redraws on its next open */ }
        });
    }

    // A callbackWhen that stops holding clears its callback only when something asks (liveCallback): with the
    // contact list open, ask on every variable change, so the mark goes at once. The clearing redraws the list.
    win.eventDispatcher?.on?.('global_variable_changed:*', () => {
        const m = openMinigame();
        if (!m || m._sceneType !== 'phone-chat' || m._ending || m.ui?.currentView !== 'contact-list') return;
        for (const id of nm()?.npcs?.keys?.() || []) liveCallback(id);
    });

    /** Ask the HUD lanes to place again (they hide the ringing banner while a panel is open). */
    function relayoutLanes() {
        try { win.hudLanesRelayout?.(); } catch (e) { /* cosmetic */ }
    }

    const phoneRinger = {
        ...ringer,
        /** An offer as npc-manager builds it: `ring` (true or an object) is normalised here. */
        offer(raw) {
            const ring = normaliseRing(raw?.ring, { forced: !!raw?.disableClose });
            return ringer.offer({
                ...raw,
                onMissed: ring ? ring.onMissed : raw?.onMissed,
                voicemailKnot: ring ? ring.voicemailKnot : raw?.voicemailKnot,
                withheld: ring ? ring.withheld : raw?.withheld,
                untilAnswered: ring ? ring.untilAnswered : raw?.untilAnswered,
                callbackWhen: ring ? ring.callbackWhen : raw?.callbackWhen,
                // ring.onHangUp is undefined when unset, so a mapping-level one still reaches a ring built
                // without the key (a call held by a fight, `ring: true`)
                onHangUp: ring?.onHangUp ?? raw?.onHangUp,
                // The opt-in `ring.ringWhile` is the ringer's re-check condition while queued or ringing.
                ringCondition: ring ? (ring.ringWhile ?? raw?.ringCondition ?? null) : (raw?.ringWhile ?? raw?.ringCondition ?? null),
            });
        },
        /** Whether a call to this contact is still owed (missed, declined or ended early): the contact list marks its row. */
        owesCallBack(npcId) {
            if (ringer.isClosed()) return false;
            const npc = nm()?.getNPC?.(npcId);
            return !!npc && !npc.callId && !!liveCallback(npcId);
        },
        /**
         * The phone now shows its contact list (`phoneId`) or one contact's thread (`npcId`). Call back is
         * offered there, so the toast offering the same goes: on a phone in landscape it covers the row.
         * One held behind the open phone is dropped too, not replayed after it closes.
         */
        seenOnPhone({ phoneId, npcId } = {}) {
            for (const rec of [...owedToasts]) {
                if (npcId ? rec.npcId !== npcId : callerPhoneId(rec.npcId) !== (phoneId || 'player_phone')) continue;
                owedToasts.delete(rec);
                rec.seen = true;
                // One held behind a panel (the call's own screen) gave no handle, and is a new element once
                // it shows: found by its staleIf, which the shown toast keeps
                const shown = [...(doc.querySelectorAll?.('#notification-container .notification') || [])]
                    .filter((el) => el._toast?.staleIf === rec.staleIf);
                for (const target of new Set([rec.handle, ...shown])) {
                    if (!target) continue;
                    try { win.removeNotification?.(target); } catch (e) { /* cosmetic: it goes on its timer */ }
                }
            }
        },
        /**
         * The header button's state for `npcId` in this phone (A5, plan 2.5): `{ label, ariaLabel }`
         * or null when the button is hidden. Only the caller's own phone shows it, never a pretext
         * contact (`callId`) or a phone opened with `disableClose`; the contact needs a `call` entry
         * that applies now, or a pending callback ("Call back", A6).
         */
        callButtonFor(npcId, phone) {
            if (ringer.isClosed()) return null;
            const npc = nm()?.getNPC?.(npcId);
            if (!npc || npc.callId || !phone || phone.params?.disableClose || phone.params?.ringerCall) return null;
            if (hostPhone(npcId) !== phone) return null;
            const entries = normaliseCall(npc.call);
            const callback = liveCallback(npcId);
            // A pending callback shows the button even when the contact has no `call` block (A6, 2.6)
            if (!entries.length && !callback) return null;
            const pick = pickButtonCall(entries, (w) => !!nm()?.callConditionHolds?.(w), callback);
            if (!pick) return null;
            const name = shownName(npc, npc.id);
            if (pick.kind === 'callback') return { label: 'Call back', ariaLabel: `Call ${name} back`, kind: 'callback' };
            return { label: 'Call', ariaLabel: `Call ${name}`, kind: pick.kind };
        },
        /**
         * Place a call to `npcId` from the open thread: the header button (no knot) or `#place_call`
         * (`knot` null or the entry's knot). Returns true when the call is dialling. Not callable: a
         * `callId` contact, a phone opened with `disableClose`, a call screen.
         */
        placeCall(npcId, { knot = null } = {}) {
            const npc = nm()?.getNPC?.(npcId);
            if (!npc || npc.callId) return false;
            const open = openMinigame();
            if (!open || open.params?.disableClose || open.params?.ringerCall) return false;
            const entries = normaliseCall(npc.call);
            const holds = (w) => !!nm()?.callConditionHolds?.(w);
            const callback = liveCallback(npcId);
            const pick = knot ? pickPlacedCall(entries, holds, knot, callback) : pickButtonCall(entries, holds, callback);
            if (!pick) return false;
            // Someone in the building: no dial while they can see the player; a busy one is told to the dial
            const answer = win.suspectCalls?.check?.(npcId);
            const suspect = answer?.result;
            const refusal = callRefusal(win, answer);
            if (refusal) { open.showCallRefusal?.(npcId, refusal); return false; }
            if (suspect === 'seen') { open.showSeenNotice?.(npcId); return false; }
            const result = ringer.dial(npcId,
                { knot: pick.entry.knot,
                    callLabel: (pick.kind === 'callback' && callback?.callLabel) || (typeof npc.callLabel === 'string' ? npc.callLabel : null) },
                { callback: pick.kind === 'callback', dial: { when: pick.kind === 'callback' ? null : pick.entry.when, ...(suspect === 'busy' ? { suspect } : {}) } });
            return result === 'dialling';
        },
        /** A minigame opened: the HUD lanes hide a ringing banner while it is open. */
        onMinigameStarted(...args) {
            relayoutLanes();
            return ringer.onMinigameStarted(...args);
        },
        /** minigame-manager's end hook: report a ringer call's end, then re-check (row 25, 32). */
        onMinigameEnded(ending) {
            relayoutLanes();   // the ringing banner is hidden while a panel is open: show it again if still ringing
            const rc = ending?.params?.ringerCall;
            if (rc && rc.id) {
                endingBusy = ending._busy === true;   // read by onOutcome, inside callEnded
                try {
                    ringer.callEnded(ending.params.npcId, {
                        id: rc.id,
                        endedByCall: ending._endedByCall === true,
                        callFinished: ending._callFinished === true,
                        noAnswer: ending._noAnswer === true,
                        noReopen: ending._noReopen === true,
                        hungUpEarly: ending._hungUpEarly === true,
                    });
                } finally {
                    endingBusy = false;
                }
            }
            // However a call closed (goodbye, Hang up, X, Esc, forced), the person called is let go
            if (rc) win.suspectCalls?.release?.(ending.params.npcId, 'callEnded');
            ringer.onMinigameEnded();
        },
        /** The workstation popups' close hook; the ringer's own close for row 11 is not a player close. */
        onPopupClosed() {
            relayoutLanes();
            // Keeps a refused open's retry wait: without the guard the put-aside's deferred nudge zeroes
            // retryAt and a second open follows at once (test/js/phone-ring-aside.test.mjs, A2c R2 m3).
            if (settingAside) return;
            ringer.onPopupClosed();
        },
        /**
         * A text phone-chat opened as a phone (phone-chat-minigame.js `init`) registers here and
         * unregisters in `cleanup`. The ringer then rings inside it when it is the caller's phone.
         */
        registerPhone(minigame) { registeredPhone = minigame || null; },
        unregisterPhone(minigame) {
            if (registeredPhone === minigame) registeredPhone = null;
        },
        // Exposed for the sweep item 1 test: the adapter owes a displaced thread's conversation_closed,
        // but not when the call that displaced it was to the same contact (it already emitted).
        dropDisplaced: adapter.dropDisplaced,
        layer,
    };
    win.phoneRinger = phoneRinger;

    // ---- engine VARs (2.11) and the load hook -----------------------------------
    let writerRegistered = false;
    function registerWriter() {
        if (writerRegistered) return;
        const mgr = win.npcConversationStateManager;
        if (!mgr?.registerEngineVariableWriter) return;
        mgr.registerEngineVariableWriter('phone-call', ({ npcId, channel }) => win.phoneRinger.callVariablesFor(npcId, channel));
        writerRegistered = true;
    }
    registerWriter();
    win.eventDispatcher?.on?.('game_loaded', () => {
        registerWriter();
        // A reload (row 27): forced calls ring again, other saved calls are missed
        try { win.npcManager?.resumePendingCalls?.(); } catch (e) { console.error('[phone-ringer] resumePendingCalls failed', e); }
        phoneRinger.onGameLoaded();
    });
    // The manager may be created later than the ringer: keep trying until it is there
    if (!writerRegistered) {
        const retry = win.setInterval(() => {
            registerWriter();
            if (writerRegistered) win.clearInterval(retry);
        }, 500);
    }
    return phoneRinger;
}

export default installPhoneRinger;
