/**
 * LOCKPICK CATCH GATE
 * ===================
 *
 * One gate for every way a player starts picking a lock: the direct pick path
 * (no keys, lockpick only) and "Switch to Lockpicking" from the key minigame.
 * If an NPC in the room can see the player and has a lockpick_used_in_view
 * person-chat mapping that would fire now, the pick is stopped and the event
 * is emitted so the NPC's conversation opens.
 *
 * Returns the catching NPC, or null when nobody is watching (pick goes ahead).
 * `beforeEmit` runs after the decision and before the event, so a caller can
 * close an open minigame first (the conversation must not open on top of it).
 */
import KeyCutCalculator from '../utils/key-cut-calculator.js';

// A catch holds for a moment: a second attempt on the same lock straight after
// (one click reaching two handlers, before the catch conversation has opened)
// must not find the mapping on cooldown and let the pick through. The repeat
// gets the same catcher back and emits nothing.
export const CATCH_HOLD_MS = 1000;
const recentCatches = new WeakMap();

// The first catch of a game gets one plain line about the mechanic (never the answer):
// a watcher stops the pick, and looking away is the way round. Narrator text, shown as a
// toast; no NPC speaks it. Once per game (the page loads one game), then silent.
// A scenario can change it with the top-level field `catchHint`: absent keeps this line,
// false shows no toast, a string replaces the line (plain text: gameAlert sets text with textContent unless options.html is passed, and none is).
export const CATCH_HINT = "Someone's watching. Wait until they look away.";
// Chat for a catch opens after NPCManager.SCRIPTED_CALL_START_MS (500). Poll the
// real chat/hold state so a hint is not painted, then covered, when that chat arrives.
export const CATCH_HINT_WAIT_MS = 500;
// A stuck chat/hold must not keep the hint pending forever. Giving up does not spend
// the once-per-game flag, so a later catch can still show it.
export const CATCH_HINT_GIVE_UP_MS = 30000;
let catchHintShown = false;
let catchHintWaiting = false;
let catchHintTimer = null;
let catchHintOff = null;
let catchHintGen = 0;
// Opt-in top-level scenario field `catchFirstWarning` (non-empty string): the first time in a page load that someone
// would catch the pick, the pick is still stopped but only this warning shows ({name} is the watcher). No event, so no cost.
let catchWarningShown = false;

// Opt-in top-level scenario field `catchConfirm` (lodge follow-up 3): when a watcher's catch would cost
// influence right now (a lockpick_used_in_view scenario trigger for them with an influence action that
// would take something off: socialInfluence.previewAction), the pick is stopped and a small confirm asks
// first, saying what happens: the watcher stops the pick and trusts the player less. "Try it" goes through
// the caller's normal start again (its `retry`; without one, this gate again): if the watcher still sees,
// that is the catch exactly as without the question; if nobody sees by then the pick opens at no cost; if
// another watcher whose catch would cost sees, they are asked about. "Leave it", the X, Esc or a tap
// outside start nothing and cost nothing, and the next try asks again. A watcher whose catch costs nothing
// (staff, the catch window or cap) gets no question. After "Try it" the same lock and watcher are not asked
// again for CATCH_CONFIRM_REPEAT_MS: a try inside it goes straight to the catch. The words are the same for
// everyone ({name} is the watcher's display name), so they say nothing about guilt.
// true: these defaults; a non-empty string: its own text; { text?, confirm?, cancel? }: any of the three.
export const CATCH_CONFIRM_TEXT = "{name} can see you. They'll stop you and trust you less. Try anyway?";
export const CATCH_CONFIRM_YES = 'Try it';
export const CATCH_CONFIRM_NO = 'Leave it';
export const CATCH_CONFIRM_REPEAT_MS = 30000;
let confirmAskedAt = new WeakMap();   // lockable -> Map(npcId -> ms)
let catchConfirmOpen = false;

/** The scenario's catchConfirm as { text, confirm, cancel }, or null when it is off. */
export function catchConfirmSetting(setting) {
    const str = (v, d) => (typeof v === 'string' && v.trim() ? v : d);
    if (setting === true) return { text: CATCH_CONFIRM_TEXT, confirm: CATCH_CONFIRM_YES, cancel: CATCH_CONFIRM_NO };
    if (typeof setting === 'string' && setting.trim()) return { text: setting, confirm: CATCH_CONFIRM_YES, cancel: CATCH_CONFIRM_NO };
    if (setting && typeof setting === 'object' && !Array.isArray(setting)) {
        return { text: str(setting.text, CATCH_CONFIRM_TEXT), confirm: str(setting.confirm, CATCH_CONFIRM_YES), cancel: str(setting.cancel, CATCH_CONFIRM_NO) };
    }
    return null;
}

/** Would this watcher's catch of this lock cost influence now? Dry runs only: nothing is written. */
export function catchWouldCost(npc, lockable) {
    const triggers = window.scenarioTriggers;
    const svc = window.socialInfluence;
    if (!npc || typeof triggers?.wouldFire !== 'function' || typeof svc?.previewAction !== 'function') return false;
    const data = { npcId: npc.id, roomId: npc.roomId, lockable, timestamp: Date.now() };
    try {
        return triggers.wouldFire('lockpick_used_in_view', data).some((t) =>
            t.actions.some((a) => a && a.type === 'influence' && (Number(svc.previewAction(a)) || 0) < 0));
    } catch {
        return false;
    }
}

function askedRecently(lockable, npcId, now) {
    if (!lockable || typeof lockable !== 'object') return false;
    const at = confirmAskedAt.get(lockable)?.get(npcId);
    return typeof at === 'number' && now - at < CATCH_CONFIRM_REPEAT_MS;
}
function markAsked(lockable, npcId, now) {
    if (!lockable || typeof lockable !== 'object') return;
    if (!confirmAskedAt.has(lockable)) confirmAskedAt.set(lockable, new Map());
    confirmAskedAt.get(lockable).set(npcId, now);
}
/** The next catch shows only the catchFirstWarning and costs nothing (so catchConfirm does not ask). */
function firstWarningDue() {
    const warning = window.gameScenario?.catchFirstWarning;
    return !catchWarningShown && typeof warning === 'string' && !!warning.trim() && typeof window.gameAlert === 'function';
}

export function resetCatchHint() {
    catchWarningShown = false;
    confirmAskedAt = new WeakMap();
    catchConfirmOpen = false;
    catchHintShown = false;
    catchHintWaiting = false;
    catchHintGen += 1;
    if (catchHintTimer) { clearTimeout(catchHintTimer); catchHintTimer = null; }
    if (catchHintOff) { catchHintOff(); catchHintOff = null; }
}
function catchChatOpen() {
    const m = window.MinigameFramework?.currentMinigame;
    if (!m || m._ending) return false;
    return m._sceneType === 'person-chat' || m._sceneType === 'phone-chat'
        || m.params?.returnTo?.sceneType === 'person-chat';
}
/** True while a catch chat is open, queued, or held (combat, VM, call queue, ending modal). */
function catchChatPending() {
    if (catchChatOpen()) return true;
    const npc = window.npcManager;
    if (npc) {
        try { if (npc.scriptedConversationActive?.()) return true; } catch { /* ignore */ }
        if (npc._scriptedCall) return true;
        if (npc._scriptedCallQueue?.length) return true;
        if (npc._scriptedCallTimer) return true;
        try { if (npc._combatHold?.()) return true; } catch { /* ignore */ }
        try { if (npc._vmHold?.()) return true; } catch { /* ignore */ }
        try { if (npc._endingModalOpen?.()) return true; } catch { /* ignore */ }
    }
    try { if (window.playerInCombat?.()) return true; } catch { /* ignore */ }
    try { if (window.isVmContextActive?.()) return true; } catch { /* ignore */ }
    return false;
}
function catchHintDispatcher() {
    return window.eventDispatcher || window.npcManager?.eventDispatcher || null;
}
function presentCatchHint(text) {
    window.gameAlert?.(text, 'info', '', 6000);
}
function showCatchHintOnce(caughtAt) {
    if (catchHintShown || catchHintWaiting) return;
    try {
        const setting = window.gameScenario?.catchHint;
        if (setting === false) { catchHintShown = true; return; }
        const text = typeof setting === 'string' && setting.length > 0 ? setting : CATCH_HINT;
        const roomAtCatch = window.currentPlayerRoom;
        const disp = catchHintDispatcher();
        const gen = catchHintGen;
        const startedAt = Date.now();
        let settled = false;
        catchHintWaiting = true;
        const finish = (show) => {
            if (settled || gen !== catchHintGen) return;
            settled = true;
            catchHintWaiting = false;
            if (catchHintTimer) { clearTimeout(catchHintTimer); catchHintTimer = null; }
            if (catchHintOff) { catchHintOff(); catchHintOff = null; }
            if (!show) return;
            // A second catch may already have painted the hint.
            if (catchHintShown) return;
            // Left the room: drop the hint without spending the once-per-game flag
            if (roomAtCatch && window.currentPlayerRoom && window.currentPlayerRoom !== roomAtCatch) return;
            catchHintShown = true;
            // The "Seen" cue (apply-actions.js) has already announced this catch
            if (window.catchCueAt >= caughtAt) return;
            presentCatchHint(text);
        };
        const consider = () => {
            catchHintTimer = null;
            if (gen !== catchHintGen || settled) return;
            if (catchChatPending()) {
                if (Date.now() - startedAt >= CATCH_HINT_GIVE_UP_MS) {
                    finish(false);
                    return;
                }
                catchHintTimer = setTimeout(consider, CATCH_HINT_WAIT_MS);
                catchHintTimer?.unref?.();
                return;
            }
            finish(true);
        };
        const onEnded = () => { consider(); };
        if (disp?.on) {
            disp.on('minigame_ended', onEnded);
            catchHintOff = () => disp.off?.('minigame_ended', onEnded);
        }
        // Always wait the scripted-call delay: a catch chat opens 500 ms later, and an
        // immediate paint would land under it. If nothing is pending then, show.
        catchHintTimer = setTimeout(consider, CATCH_HINT_WAIT_MS);
        catchHintTimer?.unref?.();
    } catch {
        catchHintWaiting = false;
        /* a toast must never undo the catch */
    }
}

export function catchLockpickInView(lockable, { beforeEmit, retry } = {}) {
    const now = Date.now();
    const npcManager = window.npcManager;
    const roomIds = lockpickWatchRooms(lockable);
    if (!npcManager || roomIds.length === 0) return null;

    const recent = lockable && typeof lockable === 'object' ? recentCatches.get(lockable) : null;
    if (recent && now - recent.at < CATCH_HOLD_MS && recent.manager === npcManager &&
        npcManager.npcs?.get?.(recent.npc.id) === recent.npc && roomIds.includes(recent.npc.roomId) &&
        !window.roomDormancy?.isNpcDormant?.(recent.npc.id)) {
        console.log(`🚫 LOCKPICKING STILL BLOCKED: "${recent.npc.id}" caught this lock ${now - recent.at}ms ago`);
        return recent.npc;
    }

    const player = window.player;
    const playerPos = player?.sprite?.getCenter
        ? player.sprite.getCenter()
        : { x: player?.x || 0, y: player?.y || 0 };

    const npc = npcManager.shouldInterruptLockpickingWithPersonChat(roomIds, playerPos, lockable);
    if (!npc) return null;

    // catchConfirm (see the top): ask before a catch that would cost, once per lock and watcher in 30 s
    const confirm = catchConfirmSetting(window.gameScenario?.catchConfirm);
    if (confirm && typeof window.gameConfirm === 'function') {
        if (catchConfirmOpen) return npc;   // the question is already up: this tap does nothing
        if (!askedRecently(lockable, npc.id, now) && !firstWarningDue() && catchWouldCost(npc, lockable)) {
            catchConfirmOpen = true;
            const text = confirm.text.split('{name}').join(npc.displayName || 'Someone');
            Promise.resolve(window.gameConfirm(text, confirm.confirm, confirm.cancel, { dismissable: true, armMs: 500 }))
                .then((yes) => {
                    catchConfirmOpen = false;
                    // "Leave it": nothing, and no quiet period (the next try asks again). Another game loaded: nothing.
                    if (yes !== true || window.npcManager !== npcManager) return;
                    // "Try it": this watcher is not asked again for a while, then the normal start runs again,
                    // so only a watcher who still sees is charged
                    markAsked(lockable, npc.id, Date.now());
                    if (typeof retry === 'function') retry();
                    else catchLockpickInView(lockable, { beforeEmit });
                }, () => { catchConfirmOpen = false; });
            return npc;
        }
    }
    return emitCatch(npcManager, npc, lockable, beforeEmit);
}

/** The catch itself: stop the pick, run beforeEmit, then the warning or the lockpick_used_in_view event. */
function emitCatch(npcManager, npc, lockable, beforeEmit) {
    const now = Date.now();
    // The catcher's room, so a handler can tell which watcher this event is for
    const roomId = npc.roomId;

    console.log(`🚫 LOCKPICKING INTERRUPTED: Triggering person-chat with NPC "${npc.id}"`);
    if (lockable && typeof lockable === 'object') recentCatches.set(lockable, { npc, manager: npcManager, at: now });
    if (beforeEmit) beforeEmit(npc);
    const warning = window.gameScenario?.catchFirstWarning;
    if (firstWarningDue()) {
        catchWarningShown = true;
        window.gameAlert(warning.split('{name}').join(npc.displayName || 'Someone'), 'info', '', 6000);
        return npc;
    }
    npcManager.eventDispatcher?.emit('lockpick_used_in_view', {
        npcId: npc.id,
        roomId,
        lockable,
        timestamp: Date.now()
    });
    showCatchHintOnce(now);
    return npc;
}

/**
 * Rooms whose NPCs may catch a pick of this lockable: the player's room
 * (window.currentPlayerRoom; window.currentRoomId is never set) and the room the
 * lock belongs to (a door's roomId, or the room a container sprite was loaded
 * in). Line of sight then decides who actually sees the player.
 */
export function lockpickWatchRooms(lockable) {
    const rooms = [
        window.currentPlayerRoom,
        lockable?.doorProperties?.roomId,
        lockable?.roomId
    ].filter(r => typeof r === 'string' && r.length > 0);
    return [...new Set(rooms)];
}

/**
 * The lock's pin heights as key mode reads them (startKeySelectionMinigame): the
 * door's keyPins, else the item's scenarioData.keyPins, else keyPins on the lockable
 * itself. Undefined when none is set (the minigame then falls back to a preset).
 */
export function lockKeyPinsOf(lockable) {
    const pins = lockable?.doorProperties?.keyPins || lockable?.scenarioData?.keyPins || lockable?.keyPins;
    return Array.isArray(pins) ? pins : undefined;
}

/**
 * Could any key the player holds open a lock with these pin heights? Mirrors the key
 * minigame exactly: a key's cuts are its `cuts`, else its keyPins (or key.keyPins)
 * run through KeyCutCalculator.calculateCutDepthsRounded; the lock's cuts come from
 * the same call on the lock's pins; the cut lists must be the same length and each
 * cut equal (exact fit). A key that carries no cut or pin data is
 * treated as "might fit" offline only (we cannot tell), so only a hand that is provably all wrong keys returns false.
 * Used to open a key-holding player straight in lockpicking mode when no held
 * key matches (m01 blind playtest, item 4).
 */
export function anyKeyMightFitLock(playerKeys, lockKeyPins) {
    if (!Array.isArray(lockKeyPins) || lockKeyPins.length === 0) return true;
    if (!Array.isArray(playerKeys) || playerKeys.length === 0) return false;
    const TOL = 0;
    const lockCuts = KeyCutCalculator.calculateCutDepthsRounded(lockKeyPins);
    const close = (a) => Array.isArray(a) && a.length === lockCuts.length &&
        a.every((v, i) => Math.abs(v - lockCuts[i]) <= TOL);
    return playerKeys.some(key => {
        const d = key?.scenarioData || {};
        if (Array.isArray(d.cuts)) return close(d.cuts);
        const pins = d.keyPins || key?.keyPins;
        if (Array.isArray(pins)) return close(KeyCutCalculator.calculateCutDepthsRounded(pins));
        // No data at all: the server resolves every key online, so only offline can it still fit
        return !window.breakEscapeConfig?.gameId;
    });
}
