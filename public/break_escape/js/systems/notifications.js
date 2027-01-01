import { displayDashes } from '../utils/display-dashes.js';
import { registerModal } from '../ui/modal-stack.js';
import { fullScreenPanelOpen } from '../utils/overlay-open.js';
// Notification System
// Handles showing and managing notifications in the game

// Initialize the notification system
export function initializeNotifications() {
    // System is initialized through CSS and HTML structure
    console.log('Notification system initialized');
}

// Info and success toasts ("Task Complete", "Item Acquired", new aims) raised while
// a conversation, another minigame or a workstation popup is open wait until it
// closes: they stacked over the NPC portrait, the close button and the CyberChef
// panel (engine regression 2026-10-16: m04 F7, m05 E8, m08 R5). Warnings and
// errors are feedback on what the player just did, so they still show at once.
const HOLDABLE_TYPES = new Set(['info', 'success']);
const HOLD_POLL_MS = 300;
// The deduction icon art size. The source is minigames/intel-board/icon-art.js; this is a mirror because this module has no imports
// beyond three utils (many test harnesses load it as a data: URL). A test keeps it equal. The branch needs the 48 px art.
const ICON_ART_PX = 48;
const CLUE_ICON_PX = ICON_ART_PX * 2; // clue toast icon at 2x; body.hud-compact shows it at 1x (css/notifications.css)
const heldNotifications = [];
// Set while an owner re-raises a toast it already showed (asReplay): showNotification then marks the new
// toast seen and keeps the first raise time, so the replay is pulled back at most once and can age out
let replayOf = null;

/**
 * Runs raise() (a function that calls gameAlert/showNotification) as the replay of a toast first raised
 * at originAt: the toast it raises is seen, and carries that time.
 */
export function asReplay(originAt, raise) {
    const before = replayOf;
    replayOf = { originAt: typeof originAt === 'number' ? originAt : Date.now() };
    try { return raise(); } finally { replayOf = before; }
}
let holdTimer = null;
// True when a toast was queued while a chat was open (chatOpen), or a spaced release was cut short
// by a panel, so the release spaces the queue out (releaseSpaced). Other panels leave it false.
let heldDuringChat = false;

// ---- The knocked-out screen ----
// From the knockout until the page Respawn reloads, every toast waits, warnings and errors too: anything
// drawn then is dimmed behind the KNOCKED OUT card and times out unread. Toasts already up pause, hidden.
// Respawn reloads the page, so saveKnockoutToasts() carries them across in sessionStorage and
// restoreKnockoutToasts() puts them back in the hold. Without a reload the release poll resumes them.
const KO_TOASTS_KEY = 'break_escape_ko_toasts';
// Options that survive JSON. Action buttons and the staleIf/refresh functions cannot.
const KO_SAVED_OPTIONS = ['html', 'verbatim', 'whole', 'brief', 'immediate', 'hint', 'low', 'foldCount', 'itemId',
    'icon', 'neverWait', 'untilClose', 'overEpisode'];
let koHolding = false;
// After a restore, how long a fresh raise of the same words replaces the carried copy: the reload can
// send them again (a server effect whose ran mark missed the save, a mapping that fires on load)
const KO_REPEAT_MS = 10000;
let koRepeatUntil = 0;

// The fresh raise is the one to read: take the restored copy out of every line it can wait in
function dropRestoredCopy(message, title) {
    [heldNotifications, waitingToasts, deferredToasts].forEach((queue) => {
        for (let i = queue.length - 1; i >= 0; i--) {
            const q = queue[i];
            if (!q[5]?.koRestored || q[0] !== message || q[2] !== title) continue;
            clearTimeout(q.waitTimer);
            queue.splice(i, 1);
        }
    });
}

function knockedOut(win = (typeof window !== 'undefined' ? window : {})) {
    return win.playerHealth?.isKO?.() === true || win.breakEscapeRespawning === true
        || win.gameOverScreen?.isShowing === true;
}

function setKnockoutHold(on) {
    if (typeof document === 'undefined') return;
    const container = document.getElementById('notification-container');
    // Out of sight too: a paused toast would sit across the KNOCKED OUT title
    if (container?.style) container.style.visibility = on ? 'hidden' : '';
    container?.querySelectorAll('.notification').forEach((el) => {
        if (el._toast && !el._toast.closing) setHold(el, '_koHeld', on);
    });
}

/** The player has just gone down (ui/game-over-screen.js): pause what is up, hold what has not painted. */
export function holdToastsForKnockout() {
    koHolding = true;
    setKnockoutHold(true);
    holdForPanel(takeWaiting());
    holdForPanel(takeDeferred());
    if (!holdTimer) holdTimer = setInterval(releaseHeldNotifications, HOLD_POLL_MS);
}

// The screen has gone with the page still here: carry on, with every held toast's age starting again
function resumeAfterKnockout() {
    koHolding = false;
    setKnockoutHold(false);
    const now = Date.now();
    heldNotifications.forEach((q) => {
        q.heldAt = now;
        q[5] = { ...(q[5] || {}), originAt: now };
    });
}

function koGameId(win) {
    const id = win.breakEscapeConfig?.gameId;
    return id === undefined || id === null ? null : String(id);
}

/** Just before Respawn reloads the page: keep every toast still to be read, oldest first. */
export function saveKnockoutToasts(win = window) {
    const container = document.getElementById('notification-container');
    const shown = [...(container?.querySelectorAll('.notification') || [])]
        .map((el) => el._toast)
        .filter((t) => t && !t.closing && !t.pulled)
        .sort((a, b) => a.originAt - b.originAt)
        .map((t) => [t.message, t.type, t.title, t.duration, false, { ...t.options, html: t.html, verbatim: t.verbatim }]);
    holdForPanel(takeWaiting());
    holdForPanel(takeDeferred());
    dropStaleHeldNotifications();
    const list = [...shown, ...heldNotifications].map(([message, type, title, duration, , options]) =>
        [message, type, title, duration,
            Object.fromEntries(KO_SAVED_OPTIONS.filter((k) => options?.[k] !== undefined).map((k) => [k, options[k]]))]);
    try {
        const id = koGameId(win);
        if (id && list.length) win.sessionStorage.setItem(KO_TOASTS_KEY, JSON.stringify({ id, list }));
    } catch (e) { /* no storage: the toasts are lost, as a reload loses them */ }
}

/** On load (core/game.js): put back what saveKnockoutToasts kept for this game, once. */
export function restoreKnockoutToasts(win = window) {
    let saved = null;
    try {
        saved = JSON.parse(win.sessionStorage.getItem(KO_TOASTS_KEY));
        win.sessionStorage.removeItem(KO_TOASTS_KEY);
    } catch (e) { return 0; }
    if (!saved || saved.id !== koGameId(win) || !Array.isArray(saved.list)) return 0;
    // keep: never folded into "earlier updates". The release poll shows them once no screen is up.
    saved.list.forEach(([message, type, title, duration, options]) =>
        pushHeld([message, type, title, duration, false, { ...options, keep: true, koRestored: true, originAt: Date.now() }]));
    if (saved.list.length) koRepeatUntil = Date.now() + KO_REPEAT_MS;
    if (saved.list.length && !holdTimer) holdTimer = setInterval(releaseHeldNotifications, HOLD_POLL_MS);
    return saved.list.length;
}

if (typeof window !== 'undefined') {
    window.holdToastsForKnockout = holdToastsForKnockout;
    window.saveKnockoutToasts = saveKnockoutToasts;
    window.restoreKnockoutToasts = restoreKnockoutToasts;
}

export function shouldHoldNotification(type, panelOpen) {
    return !!panelOpen && HOLDABLE_TYPES.has(type);
}

// Person-chat (and a child screen that returns to one) keep HUD toasts queued until
// the conversation closes. A line flush used to dump them over the open chat (m02:
// "Note Added" for kim_statement during Sarah Kim). Kept for old tests: the engine now
// asks chatOpen() below. No extra import: this module is loaded as a data: URL by many tests.
export function conversationHoldsToasts(win = (typeof window !== 'undefined' ? window : {})) {
    const m = win.MinigameFramework?.currentMinigame;
    if (!m || m._ending) return false;
    if (m._sceneType === 'person-chat') return true;
    return m.params?.returnTo?.sceneType === 'person-chat';
}

/**
 * True while the player is reading a conversation: a person-chat, a phone call or thread (the
 * phone not on its contact list), or a child screen that returns to either. Toasts wait while it
 * is open and show spaced once it closes. This reverses m09 F10: a phone call used to flush held
 * toasts after every line (E5), and in m09 that painted every task toast of the identity call and
 * the threads after it over the text being read. A task with "toastDuringCall": true still shows
 * its Task Complete over a call or thread (showsDuringCall). Notes is left out on purpose: it is a
 * panel, so toasts wait there anyway, and it has no lines to read.
 */
export function chatOpen(win = (typeof window !== 'undefined' ? window : {})) {
    const m = win.MinigameFramework?.currentMinigame;
    if (!m || m._ending) return false;
    if (m._sceneType === 'person-chat') return true;
    if (m._sceneType === 'phone-chat') return !phoneListShowing(win);
    const back = m.params?.returnTo?.sceneType;
    return back === 'person-chat' || back === 'phone-chat';
}

/**
 * options.toastDuringCall (a task's "toastDuringCall": true): its toast paints at once over an open
 * phone call or thread, as overChat does, so the tick shows with the line that earned it. Over a
 * person-chat, any other minigame or a modal dialog it is held like any other toast.
 */
export function showsDuringCall(options, win = (typeof window !== 'undefined' ? window : {})) {
    if (!options || options.toastDuringCall !== true || modalDialogOpen()) return false;
    const m = win.MinigameFramework?.currentMinigame;
    return !!m && !m._ending && m._sceneType === 'phone-chat' && !phoneListShowing(win);
}

/**
 * Task and objective completions raised while an episode kiosk is the open minigame show at once
 * (options.overEpisode). The kiosk stays open from the brief to the debrief, so holding them until it
 * closes ticked the Write-half objectives about ten minutes after the send. Other panels, a modal
 * dialog or a second minigame on top still hold them, and so does the kiosk itself once its debrief
 * (the result page) is on screen: those toasts show when it closes.
 */
export function showsOverEpisode(options, win = (typeof window !== 'undefined' ? window : {})) {
    if (!options || options.overEpisode !== true) return false;
    const m = win.MinigameFramework?.currentMinigame;
    if (!m || m._ending || modalDialogOpen()) return false;
    // The debrief is the result page: a completion raised while it is up waits for the kiosk to close
    // (ca12 persona R1209: "Objective Complete!" sat over the result headline). It then shows once the
    // kiosk is gone, as any held toast does. Earlier stages still show it at once.
    if (m._sceneType === 'episode-runner') return m._debriefShown !== true;
    // The mail client opened from the kiosk (its returnTo is the kiosk) counts as the kiosk
    return m._sceneType === 'mail-client' && m.params?.returnTo?.sceneType === 'episode-runner';
}

/**
 * Feedback raised as a minigame hands back to the chat it came from (options.overChat): the RFID
 * cloner's "Card copied" shows at once over that chat instead of waiting for it to close, which
 * left the player in front of the chat's "chat again" option with no sign the copy had worked.
 * True only when the toast asks for it, a conversation return is pending (or a chat is the open
 * minigame) and no modal dialog is up. Anything else still holds.
 */
export function showsOverChat(options, win = (typeof window !== 'undefined' ? window : {})) {
    if (!options || options.overChat !== true) return false;
    if (modalDialogOpen()) return false;
    const m = win.MinigameFramework?.currentMinigame;
    return !!win.pendingConversationReturn
        || (!!m && !m._ending && (m._sceneType === 'person-chat' || m._sceneType === 'phone-chat'));
}

/** True while toasts are held: a panel is open or about to open, or the hold queue is not empty yet. */
export function toastsAreHeld() {
    return anyPanelOpen() || panelExpected() || heldNotifications.length > 0;
}

/**
 * options.after === 'held': a warning (or error) that must follow toasts already held (a doom mark after its cause)
 * queues in the same hold, keeping its type, style and lane. With nothing held it shows at once, as any warning does.
 */
export function shouldQueueBehindHeld(type, options) {
    return options?.after === 'held' && !HOLDABLE_TYPES.has(type) && toastsAreHeld();
}

// A panel the caller knows is about to open (a container that auto-opens 500 ms after
// the unlock toast). Info and success toasts raised in that window wait for the panel
// instead of being shown, pulled back when it opens and shown again when it closes: that
// glimpse-then-replay was the "Password Accepted", "Task Complete" and "has been noted"
// toasts appearing twice (m10 blind playtest F13, engine F24).
let panelExpectedUntil = 0;

export function expectPanelWithin(ms, now = Date.now()) {
    panelExpectedUntil = Math.max(panelExpectedUntil, now + ms);
}

export function panelExpected(now = Date.now()) {
    return now < panelExpectedUntil;
}

export function clearExpectedPanel() {
    panelExpectedUntil = 0;
}

/**
 * An unlocked container opens by itself 500 ms after the unlock toast (unlockTarget).
 * Call before that toast so it waits for the container instead of showing, being pulled
 * back when the container opens and showing again when it closes. Doors and locks with
 * nothing inside open no panel. Returns true when a panel is expected.
 */
export function expectContainerAfterUnlock(lockable, type) {
    if (type === 'door' || lockable?.doorProperties) return false;
    const contents = lockable?.scenarioData ? lockable.scenarioData.contents : lockable?.contents;
    if (!contents) {
        // A locked log terminal has no contents but opens its log after the unlock (unlockTarget),
        // unless it sits on a PC desktop. Hold the toast for that panel too.
        if (lockable?.scenarioData?.type === 'ops_log_terminal' && !lockable.pcScreen) {
            expectPanelWithin(1500);
            return true;
        }
        return false;
    }
    expectPanelWithin(1500);
    return true;
}

// A panel that closes often hands straight over to another one a tick later: a share or
// a desktop reopening the network screen it came from, a folder its desktop, the view
// its trip (container-minigame.js reportNetworkExit, network-links.js resume and landed).
// The release poll could fire in that gap when the close was slow, show the held toasts,
// and the reopened panel then pulled them back as a glimpse and replayed them at the end:
// every task toast twice (test_access_networks game 1750: P2, P3, N2, N3). The framework
// calls this when a minigame ends, and again once its close work is done, so held toasts
// wait until the screen has stayed clear this long. Starting a panel clears it at once.
export const PANEL_SETTLE_MS = 400;

export function settleAfterPanelClose(now = Date.now()) {
    expectPanelWithin(PANEL_SETTLE_MS, now);
}

if (typeof window !== 'undefined') {
    window.modalDialogOpened = modalDialogOpened;
    window.modalDialogClosed = modalDialogClosed;
    window.tutorialPromptOpened = tutorialPromptOpened;
    window.expectContainerAfterUnlock = expectContainerAfterUnlock;
    window.expectPanelWithin = expectPanelWithin;
    window.clearExpectedPanel = clearExpectedPanel;
    window.panelExpected = panelExpected; // scenario-timer-dispatcher.js waitForScreens: a panel about to open
    window.dropHeldUnlockFeedback = (itemId) => dropHeldUnlockFeedback(undefined, itemId);
    window.settleAfterPanelClose = settleAfterPanelClose;
}

// gameDisplay and gameConfirm dim the whole game with an overlay but are not minigames, so
// fullScreenPanelOpen() never saw them: a toast raised with or just before a note ("Note
// Added") or a once-only hint played out under the dimmed overlay and could expire unseen.
// They hold toasts the way a minigame does (same types, same hold queue and poll): info and
// success toasts wait until the last of them closes and then show for their full time, a toast
// barely on screen when one opens is pulled back, and older ones pause and carry on after.
// Errors and warnings are feedback on what the player just did, so they still show at once.
// Read from the page, not counted: an overlay removed by anything other than its own close
// (a test or a scene teardown wiping the body) must never leave toasts held for good.
export function modalDialogOpen() {
    return typeof document !== 'undefined' && typeof document.querySelector === 'function'
        && !!document.querySelector('.game-confirm-overlay');
}

/**
 * True while the phone is open on its contact list, with no thread showing (the player went back
 * from a thread, a call ended there, or the phone opened on the list). The list is not something
 * the player reads line by line, so toasts show over it instead of waiting for the whole phone to
 * close (EH toast-hold proof m1, 21 Dec). A phone opened on a contact (params.npcId, already
 * currentNPCId in the constructor) never counts as the list, even before start() shows the thread.
 * Kept here, not in overlay-open.js, because many toast tests stub that module with fixed exports.
 */
function phoneListShowing(win = (typeof window !== 'undefined' ? window : {})) {
    const m = win.MinigameFramework?.currentMinigame;
    if (!m || m._ending || m._sceneType !== 'phone-chat' || m.currentNPCId) return false;
    if (m.ui) return m.ui.getCurrentView?.() === 'contact-list';
    // Not started yet (the minigame manager's open-time toast hold runs before init() builds the
    // UI): with no contact named, start() shows the list
    return m.gameState?.isActive === false;
}

function anyPanelOpen() {
    // The phone on its contact list is not a panel toasts wait for (phoneListShowing)
    // (no minigame passed in, so fullScreenPanelOpen then asks only about the workstation popups)
    const panel = phoneListShowing()
        ? fullScreenPanelOpen({}, typeof document !== 'undefined' ? document : undefined)
        : fullScreenPanelOpen();
    return panel || modalDialogOpen() || tutorialPromptHolds();
}

// The "quick tutorial?" prompt is a question the player has to answer, and it sits below the toasts:
// one raised with it, or let go as the briefing before it closes, covered it (m10 release play).
// While it is on screen this reads the page, as modalDialogOpen does, so a prompt removed by
// anything else never holds toasts for good.
function tutorialPromptHolds() {
    try {
        if (typeof window !== 'undefined' && window.getTutorialManager?.()?.isPromptAboutToShow?.() === true) return true;
    } catch (e) { /* no tutorial */ }
    return typeof document !== 'undefined' && typeof document.querySelector === 'function'
        && !!document.querySelector('.tutorial-prompt-overlay');
}

function setModalHold(on) {
    if (typeof document === 'undefined') return;
    const container = document.getElementById('notification-container');
    if (!container) return;
    container.querySelectorAll('.notification').forEach((el) => {
        if (!el._toast || el._toast.closing || !HOLDABLE_TYPES.has(el._toast.type)) return;
        // time paused under the dialog is not reading time (glimpsedBatch); safe to call twice
        const t = el._toast;
        if (on) t.modalPausedAt ??= Date.now();
        else if (typeof t.modalPausedAt === 'number') {
            t.modalPausedMs = (t.modalPausedMs || 0) + Math.max(0, Date.now() - t.modalPausedAt);
            t.modalPausedAt = null;
        }
        setHold(el, '_modalHeld', on);
    });
}

// Backstop for the hold: while toasts are paused for a modal, look at the page every
// HOLD_POLL_MS and let them go once no .game-confirm-overlay is left, whichever code removed
// the last one (an overlay with that class that never calls the close hook, a teardown).
let modalPoll = null;

function modalDialogCount() {
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return 0;
    return document.querySelectorAll('.game-confirm-overlay').length;
}

function armModalPoll() {
    if (modalPoll || typeof setInterval !== 'function') return;
    modalPoll = setInterval(modalDialogClosed, HOLD_POLL_MS);
    if (modalPoll && typeof modalPoll.unref === 'function') modalPoll.unref();   // never keep a node test process alive
}

// The ending check (ending-check.js) has no imports and calls these two through window.
export function modalDialogOpened() {
    if (typeof document === 'undefined') return;
    armModalPoll();
    if (modalDialogCount() !== 1) return;   // already held by another
    holdRecentNotifications(Date.now(), { dismissStale: false });
    setModalHold(true);
}

export function modalDialogClosed() {
    if (modalDialogOpen()) return;   // another is still up: keep holding
    setModalHold(false);
    if (modalPoll) { clearInterval(modalPoll); modalPoll = null; }
}

/**
 * The tutorial prompt has just opened (tutorial-manager.js). The player did not open it, so an info or
 * success toast on its first showing goes back to the hold whatever its age and shows again once the
 * prompt is answered. A replay goes, as it does when any panel opens.
 */
export function tutorialPromptOpened(now = Date.now()) {
    if (typeof document === 'undefined') return;
    document.getElementById('notification-container')?.querySelectorAll('.notification').forEach((el) => {
        if (el._toast && el._toast.seen !== true) el._toast.raisedAt = now;   // counts as just shown (toastAgeBase)
    });
    holdRecentNotifications(now);
}

/**
 * options.staleIf: a function any toast may carry. A held toast whose staleIf() returns true when the
 * hold is next looked at (a release poll) is dropped unseen, not shown late. A throwing staleIf keeps
 * the toast. Returns how many were dropped.
 */
export function dropStaleHeldNotifications(queue = heldNotifications) {
    let dropped = 0;
    for (let i = queue.length - 1; i >= 0; i--) {
        const stale = queue[i][5]?.staleIf;
        let gone = false;
        if (typeof stale === 'function') {
            try { gone = stale() === true; } catch (e) { gone = false; }
        }
        if (gone || !refreshToastText(queue[i])) { queue.splice(i, 1); dropped++; }
    }
    return dropped;
}

/**
 * options.refresh: a function a toast built from several parts may carry (an objectives batch). Asked
 * when a held or waiting toast is about to show, it returns { title, message } as they read now, or
 * null when nothing is left to say, so a toast held through a call never shows a part that went stale
 * meanwhile. Rewrites the entry's message and title in place; false means drop it. A throwing refresh
 * keeps the toast as it was.
 */
export function refreshToastText(args) {
    const refresh = args?.[5]?.refresh;
    if (typeof refresh !== 'function') return true;
    let now;
    try { now = refresh(); } catch (e) { return true; }
    if (now === null) return false;
    if (typeof now?.message === 'string') args[0] = now.message;
    if (typeof now?.title === 'string') args[2] = now.title;
    // how many updates it holds now (a batch that shrank to one reads, and is held, as a single toast)
    if (typeof now?.count === 'number' && args[5]) args[5].batchCount = now.count;
    return true;
}

/**
 * options.kind === 'feedback': a short reaction to something the player just did ("PIN Accepted",
 * "Unlocked", "Note Added"). Set explicitly at the call sites; info and success only. Objective
 * toasts (task, aim, unlock), warnings and errors never carry it.
 */
export function isFeedbackToast(type, options) {
    return options?.kind === 'feedback' && HOLDABLE_TYPES.has(type);
}

// How long a held feedback toast stays worth showing. The moment has passed by then and the player
// already saw the result in the panel.
export const FEEDBACK_MAX_HELD_MS = 15000;
// Over this many held toasts at release, foldable ones fold by priority (see collapseHeldNotifications)
// until COLLAPSE_KEEP are left, into one "+N earlier updates (see Objectives)" info toast.
export const COLLAPSE_LIMIT = 4;
export const COLLAPSE_KEEP = 3;

// The "it is now unlocked" reactions (PIN, password, key, pick, card, biometric). Reopening an item that
// is already unlocked is not an unlock, so one still held from the first opening must not show late.
export const UNLOCK_FEEDBACK_TITLES = new Set([
    'PIN Accepted', 'Password Accepted', 'Unlock Successful', 'Lockpicking', 'Lock Picked',
    'Access Granted', 'Biometric Unlock Successful'
]);

/**
 * Drops the held unlock feedback toasts (see UNLOCK_FEEDBACK_TITLES) that belong to itemId, the item
 * being reopened. A toast tagged for another item, or not tagged at all, stays. Returns how many went.
 */
export function dropHeldUnlockFeedback(queue = heldNotifications, itemId = null) {
    let dropped = 0;
    if (itemId === null || itemId === undefined) return dropped;
    for (let i = queue.length - 1; i >= 0; i--) {
        if (!isFeedbackToast(queue[i][1], queue[i][5])) continue;
        if (queue[i][5]?.itemId !== itemId) continue;
        if (UNLOCK_FEEDBACK_TITLES.has(queue[i][2])) { queue.splice(i, 1); dropped++; }
    }
    return dropped;
}

/**
 * Drops held feedback toasts held longer than maxMs, and held replays (a toast a panel covered before it
 * could be read, seen = true) raised longer than maxMs ago: a replay shown after a long panel is a
 * stale repeat (m09 PX: "Talk to Sorensen" came back 46.7 s later, "Get into the tape room" 24 s after
 * it was done). A replay is shown once, and only while it is still recent; a toast the player must copy,
 * read or press (isFoldProtected) is kept. Returns how many went.
 */
export function dropAgedFeedback(queue, now = Date.now(), maxMs = FEEDBACK_MAX_HELD_MS) {
    let dropped = 0;
    for (let i = queue.length - 1; i >= 0; i--) {
        const q = queue[i];
        const agedFeedback = isFeedbackToast(q[1], q[5]) && typeof q.heldAt === 'number' && now - q.heldAt > maxMs;
        const agedReplay = q[4] === true && !isReplayKept(q[1], q[5])
            && typeof q[5]?.originAt === 'number' && now - q[5].originAt > maxMs;
        // A door's refusal taken down for a phone or a conversation (clearWarningsForChat)
        const agedRefusal = q[4] === true && q[5]?.refusal === true
            && typeof q.heldAt === 'number' && now - q.heldAt > maxMs;
        if (agedFeedback || agedReplay || agedRefusal) { queue.splice(i, 1); dropped++; }
    }
    return dropped;
}

// A fresh raise of a toast whose replay is held: it is news again, so unseen and raised now
function renewReplay(q, options) {
    if (q[4] !== true) return;
    q[4] = false;
    q[5] = { ...(q[5] || {}), originAt: typeof options?.originAt === 'number' ? options.originAt : Date.now() };
}

/**
 * True for a replay that has no other home and so is never aged out: a warning or error, or a toast
 * carrying something to read, copy or press. Not `immediate`: that only says "skip the waiting line"
 * (a "...Complete" toast released at a chat close gets it written in), so it must not keep a stale replay.
 */
function isReplayKept(type, options) {
    if (!HOLDABLE_TYPES.has(type)) return true;
    const o = options || {};
    return !!(validToastAction(o) || o.verbatim === true || o.whole === true || o.hint === true || o.keep === true);
}

/**
 * True for a held toast that must never fold: it carries something to read, copy or press (verbatim,
 * whole, hint, keep, immediate or an action button), or it is a warning or error. NPC item gifts
 * (immediate), overheard passwords (verbatim) and teaching lines (whole) are protected this way.
 */
export function isFoldProtected(type, options) {
    if (!HOLDABLE_TYPES.has(type)) return true;
    const o = options || {};
    return !!(validToastAction(o) || o.verbatim === true || o.whole === true || o.hint === true
        || o.keep === true || o.immediate === true);
}

// Fold order: an earlier fold toast, then feedback and low asides, other plain toasts next, task and objective completions last (the
// Objectives panel keeps those)
function foldRank(entry) {
    const o = entry[5] || {};
    // An earlier fold toast folds first, so one release draws at most one (its count joins the new one)
    if (o.foldCount > 0) return -1;
    if (isFeedbackToast(entry[1], o) || isLowPriorityToast(entry[1], entry[2], o)) return 0;
    if (o.overEpisode === true || o.brief === true || /\bComplete\b/.test(entry[2] || '')) return 2;
    return 1;
}

/**
 * The toasts to show for a held queue. Up to COLLAPSE_LIMIT entries pass unchanged. Over that, folding
 * goes by priority, not position: protected toasts (see isFoldProtected) never fold, then feedback
 * toasts fold first (oldest first), then other plain info and success, then completions, until
 * COLLAPSE_KEEP foldable toasts are left. The folded ones become one low-priority "+N earlier
 * updates (see Objectives)" info toast placed after the kept ones, so the newest real toasts show
 * first. Its options.foldCount keeps the count if a panel pulls it back and it folds again. Display
 * only: the objectives panel and game state were updated when each event happened.
 */
export function collapseHeldNotifications(entries) {
    entries = capSeriesRuns(entries);
    if (entries.length <= COLLAPSE_LIMIT) return entries.slice();
    const foldable = entries.map((e, i) => ({ e, i })).filter(({ e }) => !isFoldProtected(e[1], e[5]));
    const toFold = foldable.length - COLLAPSE_KEEP;
    if (toFold <= 0) return entries.slice();
    const chosen = foldable.slice().sort((x, y) => (foldRank(x.e) - foldRank(y.e)) || (x.i - y.i)).slice(0, toFold);
    const gone = new Set(chosen.map((c) => c.i));
    const folded = chosen.reduce((n, c) => n + (c.e[5]?.foldCount || c.e[5]?.batchCount || 1), 0);
    const kept = entries.filter((e, i) => !gone.has(i));
    const text = folded === 1 ? '+1 earlier update (see Objectives)' : `+${folded} earlier updates (see Objectives)`;
    // raised now, as old as the newest toast it folds: one old toast must not age a fold of fresh news
    // out of its replay (see dropAgedFeedback)
    const origins = chosen.map((c) => c.e[5]?.originAt).filter((n) => typeof n === 'number');
    return [...kept, [text, 'info', '', 3000, false, { low: true, foldCount: folded, ...(origins.length ? { originAt: Math.max(...origins) } : {}) }]];
}

// A series (options.series, see seriesShown) shows one toast at a time, so a long held run of one is cut
// to the newest SERIES_RUN_CAP at a release. The older ones fold into one toast made by the series'
// options.seriesMore(n) -> { message, title }, shown last in the same series; a series has one fold, which
// takes in the count of any fold held from before. The fold's staleIf is the
// series' options.seriesStaleIf (never one toast's own staleIf, which may be about that toast only).
// Friendface posts: every post stays in the feed, so a fold loses nothing.
export const SERIES_RUN_CAP = 3;

/** Cut each series in a held queue to its newest SERIES_RUN_CAP, plus one fold toast for the rest. */
export function capSeriesRuns(entries) {
    const bySeries = new Map();
    entries.forEach((e, i) => {
        const key = seriesOf(e[5]);
        if (key) bySeries.set(key, [...(bySeries.get(key) || []), i]);
    });
    const gone = new Set();
    const folds = [];
    const newestWith = (list, name) => [...list].reverse().map((i) => entries[i][5]?.[name]).find((f) => typeof f === 'function');
    for (const [key, idx] of bySeries) {
        // A fold from an earlier release is not a post: it takes no place under the cap, and its
        // count joins the one fold made here
        const old = idx.filter((i) => entries[i][5]?.seriesCount > 0);
        const posts = idx.filter((i) => !(entries[i][5]?.seriesCount > 0));
        const cut = posts.slice(0, Math.max(0, posts.length - SERIES_RUN_CAP));
        if (!cut.length && (!old.length || (old.length === 1 && old[0] === idx[idx.length - 1]))) continue;
        [...cut, ...old].forEach((i) => gone.add(i));
        const n = old.reduce((sum, i) => sum + entries[i][5].seriesCount, cut.length);
        const last = entries[posts.length ? posts[posts.length - 1] : idx[idx.length - 1]];
        const seriesMore = newestWith(idx, 'seriesMore');
        const seriesStaleIf = newestWith(idx, 'seriesStaleIf');
        let text = null;
        try { text = seriesMore?.(n); } catch (e) { text = null; }
        const message = typeof text?.message === 'string' ? text.message : `+${n} more`;
        const title = typeof text?.title === 'string' ? text.title : (last[2] || '');
        folds.push([message, last[1], title, 5000, false, { series: key, seriesCount: n, keep: true, verbatim: true,
            ...(seriesMore ? { seriesMore } : {}),
            ...(seriesStaleIf ? { staleIf: seriesStaleIf, seriesStaleIf } : {}) }]);
    }
    if (!gone.size) return entries;
    return [...entries.filter((e, i) => !gone.has(i)), ...folds];
}

function releaseHeldNotifications() {
    if (knockedOut()) return;
    if (koHolding) resumeAfterKnockout();
    // Restored after a Respawn while the Mission Brief is about to open over them
    if (window.missionBriefPending === true && heldNotifications.some((a) => a[5]?.koRestored)) return;
    dropStaleHeldNotifications();
    if (!panelExpected() && anyPanelOpen() && heldNotifications.some((args) => showsOverEpisode(args[5]))) {
        // Task and objective completions show over the kiosk even while it is open; the rest keep waiting
        const ready = [];
        for (let i = heldNotifications.length - 1; i >= 0; i--) {
            if (showsOverEpisode(heldNotifications[i][5])) ready.unshift(...heldNotifications.splice(i, 1));
        }
        dropAgedFeedback(ready);
        ready.forEach((args) => renderNotification(...args));
        return;
    }
    if (anyPanelOpen() || panelExpected()) return;
    const waiting = takeWaitingForPhone();
    if (waiting.length && !heldNotifications.length) { heldNotifications.push(...waiting); return; }
    clearInterval(holdTimer);
    holdTimer = null;
    releaseHeldNow();
    putBackForPhone(waiting);
}

// A warning a call or thread took down waits for the whole phone to close, not for a look at its contact
// list: let go there, the next thread opened would take it down again, half read, for good.
function takeWaitingForPhone() {
    const waiting = [];
    if (!phoneListShowing()) return waiting;
    for (let i = heldNotifications.length - 1; i >= 0; i--) {
        if (heldNotifications[i].untilPhoneShut === true) waiting.unshift(...heldNotifications.splice(i, 1));
    }
    return waiting;
}

function putBackForPhone(waiting) {
    if (!waiting.length) return;
    heldNotifications.push(...waiting);
    heldDuringChat = true;
    if (!holdTimer) holdTimer = setInterval(releaseHeldNotifications, HOLD_POLL_MS);
}

function releaseHeldNow() {
    // A chat close: the earned Complete first, the rest TOAST_STAGGER_MS apart (releaseSpaced).
    // Other panels keep the waiting line, so four Task Completes still come out two at a time.
    if (heldDuringChat) {
        heldDuringChat = false;
        releaseSpaced(heldNotifications);
        return;
    }
    dropAgedFeedback(heldNotifications);
    collapseHeldNotifications(heldNotifications.splice(0)).forEach((args) => renderNotification(...args));
}

/**
 * Release a held queue now: drop what is stale or aged, fold a long queue, and render the rest in order.
 * The queue is emptied. releaseHeldNotifications() does this once no panel is open, for a queue held
 * by anything but a chat (a chat close goes through releaseSpaced).
 * @returns {number} how many toasts were rendered
 */
export function flushHeldEntries(queue, render, now = Date.now()) {
    if (!queue.length) return 0;
    dropStaleHeldNotifications(queue);
    dropAgedFeedback(queue, now);
    const list = collapseHeldNotifications(queue.splice(0));
    list.forEach((args) => render(...args));
    return list.length;
}

// A held success toast the player earned: options.completes (an objectives batch with a completion
// in it) or a "...Complete" title
function isEarnedComplete(args) {
    return args[1] === 'success' && (args[5]?.completes === true || /\bComplete\b/.test(args[2] || ''));
}

/**
 * Release a queue held over a chat (chatOpen), once it has closed. A replay's 15 s age restarts now:
 * a long call must not kill a glimpse it pulled back as it opened. Then stale, aged and folded toasts
 * go as in flushHeldEntries. The first earned Complete (isEarnedComplete) shows first, now, with
 * `immediate`; the rest keep their order and join the waiting line TOAST_STAGGER_MS apart (notBefore),
 * so each can be read before the next slides in.
 * @returns {number} how many toasts were rendered or lined up
 */
export function releaseSpaced(queue = heldNotifications, render = renderNotification, now = Date.now()) {
    if (!queue.length) return 0;
    queue.forEach((q) => {
        if (q[4] === true && q.keepOrigin !== true && !isReplayKept(q[1], q[5])) q[5] = { ...(q[5] || {}), originAt: now };
    });
    dropStaleHeldNotifications(queue);
    dropAgedFeedback(queue, now);
    const list = collapseHeldNotifications(queue.splice(0));
    const first = list.findIndex(isEarnedComplete);
    if (first > 0) list.unshift(...list.splice(first, 1));
    list.forEach((args, k) => {
        if (k === 0) {
            const opts = first >= 0 && args[5]?.immediate !== true ? { ...(args[5] || {}), immediate: true } : args[5];
            render(args[0], args[1], args[2], args[3], args[4], opts);
            return;
        }
        if (isQueuedDuplicate(waitingToasts, args[0], args[1], args[2], args[5])) return;
        const entry = [args[0], args[1], args[2], args[3], args[4], args[5]];
        entry.notBefore = now + k * TOAST_STAGGER_MS;
        if (args.untilPhoneShut) entry.untilPhoneShut = true;
        if (typeof args.heldAt === 'number') entry.heldAt = args.heldAt;
        addWaiting(entry);
    });
    return list.length;
}

/**
 * A line flush (phone-chat, after each line). While a chat is open (chatOpen) it does nothing: the
 * queue waits for the close, so no toast paints over the text being read. With a panel open or
 * expected it also does nothing, and the hold poll releases later. Otherwise (the phone closing,
 * say) it releases now: spaced when the queue was held over a chat, else as flushHeldEntries.
 * The hold itself stays for later toasts either way.
 */
export function flushHeldNotifications() {
    if (knockedOut()) return 0;
    if (chatOpen()) return 0;
    if (anyPanelOpen() || panelExpected()) return 0;
    const waiting = takeWaitingForPhone();
    let shown;
    if (heldDuringChat) {
        heldDuringChat = false;
        shown = releaseSpaced(heldNotifications);
    } else shown = flushHeldEntries(heldNotifications, renderNotification);
    putBackForPhone(waiting);
    return shown;
}
if (typeof window !== 'undefined') window.flushHeldNotifications = flushHeldNotifications;

/**
 * A warning or error already on screen when a phone call, thread or conversation opens. It is never
 * placed clear of the words there on a phone held sideways (m10 release play: a door's refusal over
 * the open phone), so it goes: for good once it has had its reading time, 250 ms a word and at least
 * TOAST_MIN_READ_MS; otherwise into the hold, to show once more after the close. One already shown
 * again (seen) never comes back a second time, and one that stays until closed always waits for its
 * close. Left up: an answer to a tap in the open screen (answersTap), a toast meant for the chat
 * (overChat, toastDuringCall), and one still waiting for a place over a panel. An alarm raised once the
 * screen is open shows over it as before.
 * A door's refusal (options.refusal) is old news after 15 s (dropAgedFeedback).
 * @returns {number} how many went into the hold
 */
export function clearWarningsForChat(now = Date.now(), container = document.getElementById('notification-container')) {
    if (!container || !chatOpen()) return 0;
    let held = 0;
    [...container.querySelectorAll('.notification')].forEach((el) => {
        const t = el._toast;
        if (!t || t.pulled || t.closing || t.pending || HOLDABLE_TYPES.has(t.type)) return;
        const o = t.options || {};
        if (t.answersTap || t.overChat || t.toastDuringCall || typeof t.shownAt !== 'number') return;
        const paused = (t.modalPausedMs || 0)
            + (typeof t.modalPausedAt === 'number' ? Math.max(0, now - t.modalPausedAt) : 0);
        const words = String(t.message || '').trim().split(/\s+/).filter(Boolean).length;
        // One that stepped aside for something in its lane was hidden: only its time in view counts
        const aside = (t.asideMs || 0) + (t.asideAt ? now - t.asideAt : 0);
        const inView = now - t.shownAt - paused - aside;
        const read = t.duration > 0 && inView >= Math.max(TOAST_MIN_READ_MS, words * 250);
        const again = !read && t.seen !== true;
        t.pulled = true;
        removeNotification(el);
        if (!again) return;
        const entry = [t.message, t.type, t.title, t.duration, true, { ...o }];
        entry.untilPhoneShut = true;
        pushHeld(entry, now);
        held++;
    });
    if (held && !holdTimer) holdTimer = setInterval(releaseHeldNotifications, HOLD_POLL_MS);
    return held;
}

// heldAt: toasts moved back from the waiting line or pulled back by a panel get a fresh clock, so
// their 15 s restarts (harmless)
function pushHeld(entry, heldAt = Date.now()) {
    entry.heldAt = heldAt;
    heldNotifications.push(entry);
    if (chatOpen()) heldDuringChat = true;
}

// A toast raised just before a minigame opens (the task that completes on an unlock,
// then the container opening 500 ms later) slipped past the hold and sat over the
// panel (m07 confirmation N1, Cascade Control). When a minigame starts, info and
// success toasts that have barely been on screen (under RECENT_TOAST_MS) go back into
// the held queue, once. Older ones were on screen long enough to read, so they are
// dismissed at once: left to fade, a room's task and objective toasts sat over the
// portrait of a conversation opened 1.5 to 2 s after entering (m06 confirmation F2,
// Satoshi).
//
// The window used to be 1.5 s and a toast could be pulled back again each time it was
// shown, so a task, objective or unlock toast the player had already read came back
// after the next panel closed (m09/m10 phase 5: "fires twice", "three times"). Now only
// a glimpse is replayed, and a toast that has been replayed once is never held again.
//
// A glimpse is now under 0.3 s (m07 blind playtest: relay closed, the NFS "Task Complete"
// toast slid in, the phone opened 0.3 to 0.7 s later, the toast vanished and came back when
// the phone closed). A toast that has been up for 0.3 s has finished sliding in and its title
// has been read, so one that old is dismissed when a panel opens, never replayed. Only a toast
// the panel covered before it could be read is shown again. A batch of several updates has a longer
// window from its paint (glimpsedBatch, below).
export const RECENT_TOAST_MS = 300;

// A batch of more than one update (options.batchCount, objectives-manager.js) is held to a longer
// window, TOAST_MIN_READ_MS of time in view since its paint: several lines take longer to read than
// a title. In m09 "Same hand" the batch had been on screen 313 and 414 ms when the identity call
// opened, and counted from the raise it was dismissed as read: two updates gone at once. Time paused
// under a modal dialog is not time in view, and a toast already closing is left alone
// (holdRecentNotifications). A single toast keeps the 300 ms rule from the raise, and a replay (seen)
// is never pulled again. batchWindowMs 0 turns this off (a modal, which pauses toasts in place).
function glimpsedBatch(e, now, batchWindowMs) {
    if (!(e.batchCount > 1) || typeof e.shownAt !== 'number') return false;
    const paused = (e.modalPausedMs || 0)
        + (typeof e.modalPausedAt === 'number' ? Math.max(0, now - e.modalPausedAt) : 0);
    return now - e.shownAt - paused < batchWindowMs;
}

/** Shown info/success toasts not to hold again: dismissed when a panel opens. */
export function pickStaleHoldable(entries, now, windowMs = RECENT_TOAST_MS, batchWindowMs = TOAST_MIN_READ_MS) {
    return entries.filter((e) => e && HOLDABLE_TYPES.has(e.type)
        && (e.seen === true || (typeof e.shownAt === 'number' && now - toastAgeBase(e) >= windowMs
            && !glimpsedBatch(e, now, batchWindowMs))));
}

// A toast painted after its deferral counts its age from when it was raised: the deferral already
// covered the glimpse window, so a panel opening soon after the late paint dismisses it rather
// than pulling it back and showing it a second time (code review R1 B1).
function toastAgeBase(e) {
    return typeof e.raisedAt === 'number' ? e.raisedAt : e.shownAt;
}

/** Which shown toasts to pull back when a panel opens. entries: [{ type, shownAt, seen? }] */
export function pickRecentHoldable(entries, now, windowMs = RECENT_TOAST_MS, batchWindowMs = TOAST_MIN_READ_MS) {
    return entries.filter((e) => e && HOLDABLE_TYPES.has(e.type) && e.seen !== true
        && typeof e.shownAt === 'number' && (now - toastAgeBase(e) < windowMs || glimpsedBatch(e, now, batchWindowMs)));
}

/**
 * How a toast's text is drawn: html (built markup) or plain text, and in plain text
 * verbatim (no dash display) or not. Two toasts with the same words but a different
 * mode are not duplicates.
 */
export function toastRenderMode(options) {
    const html = options?.html === true;
    return { html, verbatim: !html && options?.verbatim === true };
}

function sameRenderMode(a, b) {
    return a.html === b.html && a.verbatim === b.verbatim;
}

/** True when an identical info/success toast (same text and render mode) is already waiting in the hold. */
export function isQueuedDuplicate(queue, message, type, title, options = {}) {
    const mode = toastRenderMode(options);
    return queue.some((q) => q[0] === message && q[1] === type && q[2] === title
        && sameRenderMode(toastRenderMode(q[5]), mode)
        && (q[5]?.itemId ?? null) === (options?.itemId ?? null));
}

// A toast that has stepped aside (laneYieldHandler) counts only its time in view, not its age. True while
// that is under the glimpse window, or a batch's reading window on its first showing. False for a toast
// that never stepped aside: the age rules above decide for it.
function barelyInView(e, now) {
    const { _inViewMs: ms, _inViewFrom: from } = e.el;
    if (typeof ms !== 'number') return false;
    const windowMs = e.batchCount > 1 && e.seen !== true ? TOAST_MIN_READ_MS : RECENT_TOAST_MS;
    return ms + (typeof from === 'number' ? now - from : 0) < windowMs;
}

export function holdRecentNotifications(now = Date.now(), { dismissStale = true } = {}) {
    if (typeof document === 'undefined') return 0;
    if (dismissStale) clearWarningsForChat(now);
    // A phone opening on its contact list (not started yet, so no UI) does not hold toasts, so
    // pulling one back would only replay it a moment later. Once the list is built, other callers
    // (a confirm dialog, a scripted conversation) pull back as usual (code review R1 m1).
    if (phoneListShowing() && !window.MinigameFramework?.currentMinigame?.ui) return 0;
    const container = document.getElementById('notification-container');
    if (!container) return holdDeferred();
    const shown = [...container.querySelectorAll('.notification')]
        .filter((el) => el._toast && !el._toast.pulled && !el._toast.closing)
        .map((el) => ({ el, ...el._toast }));
    // A toast raised over a chat (options.overChat) or over a call (options.toastDuringCall) is meant
    // to be read there: a screen opening a moment later neither pulls it back nor dismisses it
    const readHere = (e) => e.overChat !== true && e.toastDuringCall !== true;
    // A modal dialog pauses older toasts in place rather than dismissing them, so a batch it covers
    // stays on screen and carries on after; only the 300 ms glimpse rule applies there
    const batchWindowMs = dismissStale ? TOAST_MIN_READ_MS : 0;
    // Held sideways on a short phone, a toast that would cover the speech line waits hidden from its first
    // pass (ui/hud-lanes.js sets el._speechWaiting). It was never read, so a panel replays it after the
    // close whatever its age, and it keeps its own seen. A modal leaves it in place, as it leaves every
    // older toast (fight view review R2-2). The same goes for a toast the lanes stepped aside before it
    // had its time in view: in sis02 "Ofgem clock started" gave way to a finished task's line in its first
    // frame, and the workstation reopening 1.8 s later dismissed it as read.
    const waitingUnseen = (e) => HOLDABLE_TYPES.has(e.type) && (e.el._speechWaiting === true || barelyInView(e, now));
    const recent = pickRecentHoldable(shown.filter((e) => !waitingUnseen(e)), now, RECENT_TOAST_MS, batchWindowMs);
    const pulled = shown.filter((e) => readHere(e) && (recent.includes(e) || (dismissStale && waitingUnseen(e))));
    pulled.forEach((e) => {
        const { el, message, type, title, duration, html, verbatim, whole, brief, immediate, neverWait, action, staleIf, refresh, kind, itemId, foldCount, hint, keep, overEpisode, untilClose, toastDuringCall, low, originAt, series, seriesMore, seriesStaleIf, seriesCount, answersTap } = e;
        el._toast.pulled = true;
        if (el.parentNode) el.parentNode.removeChild(el);
        // seen = true: already on screen once, so it is replayed once and never pulled again
        // brief, whole and immediate go with it: a replayed toast keeps its styling and its place in the queue
        pushHeld([message, type, title, duration, waitingUnseen(e) ? e.seen === true : true, {
            html: html === true, verbatim: verbatim === true,
            ...(kind === 'feedback' ? { kind } : {}),
            ...(itemId !== null && itemId !== undefined ? { itemId } : {}),
            ...(foldCount > 0 ? { foldCount, low: true } : (low === true ? { low } : {})),
            whole: whole === true, brief: brief === true, immediate: immediate === true,
            ...(answersTap === true ? { answersTap } : {}),
            ...(neverWait === true ? { neverWait } : {}),
            ...(hint === true ? { hint } : {}), ...(keep === true ? { keep } : {}),
            ...(overEpisode === true ? { overEpisode } : {}),
            ...(untilClose === true ? { untilClose } : {}),
            ...(toastDuringCall === true ? { toastDuringCall } : {}),
            ...(action ? { action } : {}),
            ...(typeof staleIf === 'function' ? { staleIf } : {}),
            ...(typeof refresh === 'function' ? { refresh } : {}),
            ...(typeof originAt === 'number' ? { originAt } : {}),
            ...(series ? { series } : {}),
            ...(typeof seriesMore === 'function' ? { seriesMore } : {}),
            ...(typeof seriesStaleIf === 'function' ? { seriesStaleIf } : {}),
            ...(seriesCount > 0 ? { seriesCount } : {}),
        }]);
    });
    // Toasts still waiting for a place go behind the pulled ones now, so they keep their
    // order ahead of toasts raised while the panel is open (code review R1 n2).
    holdForPanel(takeWaiting());
    // Toasts still deferred were never painted: they go in behind, and show once after the close
    const moved = holdDeferred();
    if (pulled.length && !holdTimer) holdTimer = setInterval(releaseHeldNotifications, HOLD_POLL_MS);
    if (dismissStale) pickStaleHoldable(shown.filter((e) => !waitingUnseen(e)), now, RECENT_TOAST_MS, batchWindowMs).filter(readHere).forEach(({ el }) => {
        el._toast.pulled = true;
        removeNotification(el);
    });
    return pulled.length + moved;
}
if (typeof window !== 'undefined') {
    window.holdRecentNotifications = holdRecentNotifications;
    // objectives-manager asks this (window.chatOpen?.()) to show a toastDuringCall task at once; no import there
    window.chatOpen = chatOpen;
}

// An error never flashes: a timed error toast lasts at least this long, whatever its caller
// asked (PHYSICAL_PENTEST_FEEDBACK_PLAN_ENGINE.md 7; the riser refusal read as gone too soon).
// A duration of 0 (stay until closed) and longer times are kept; other types are unchanged.
export const ERROR_TOAST_MIN_MS = 5000;

export function toastDuration(type, duration) {
    const d = Number(duration);
    if (type === 'error' && Number.isFinite(d) && d > 0 && d < ERROR_TOAST_MIN_MS) return ERROR_TOAST_MIN_MS;
    return duration;
}

// A toast that carries an action button (the "Crack" button on "Hash collected") stays at least this
// long, so the player can reach the button (playtest: it faded twice before it could be pressed). It
// still waits while the pointer is over it or focus is inside it. A duration of 0 (until closed) is kept.
export const ACTION_TOAST_MIN_MS = 12000;

export function actionToastDuration(duration, options = {}) {
    const d = Number(duration);
    if (validToastAction(options) && Number.isFinite(d) && d > 0 && d < ACTION_TOAST_MIN_MS) return ACTION_TOAST_MIN_MS;
    return duration;
}

// Show a notification instead of using alert()
// The title and message are plain text (textContent) by default: callers pass scenario
// names, observations, task titles and server text, none of which may become markup.
// options.html === true: the caller built the title and message as HTML on purpose and has
// escaped every piece of author text in it. options.plainText is accepted and changes nothing.
// options.after = 'held': a warning or error waits behind toasts already held (same hold queue, order kept, still a warning).
// options.kind: 'feedback' marks a short reaction to the player's action; one held over 15 s is dropped at release.
// options.immediate: skip the queue behind other toasts (action feedback that must not arrive late).
// options.answersTap: a warning or error that is the direct answer to a tap paints at once over a panel.
// options.neverWait: urgent (attack advice). Up before a panel or popup opened, it never waits for the close (hud-lanes).
// options.whole: lift the phone's line limit (two, or three for a warning or error) for this toast and nothing else.
// options.action = { label, onPress }: one optional button after the message. label is a non-empty
// string (shown as text), onPress a function; it runs once on a press (errors caught) and the toast goes.
// options.verbatim: the message exactly as given, with no " -- " dash display,
// for text the player must copy character for character (an overheard password).
export function showNotification(message, type = 'info', title = '', duration = 5000, options = {}) {
    duration = toastDuration(type, duration);
    duration = actionToastDuration(duration, options);
    // When it was first raised: carried through the hold, a pull-back and the replay, so a replay can age out.
    // A replay raised again by its owner (see asReplay) keeps the original time and counts as seen.
    const seen = replayOf !== null;
    if (seen) options = { ...options, originAt: replayOf.originAt };
    else if (typeof options?.originAt !== 'number') options = { ...options, originAt: Date.now() };
    if (!seen && Date.now() < koRepeatUntil) dropRestoredCopy(message, title);
    // overChat, or a toastDuringCall toast over an open call or thread: painted now, no deferral
    const overChat = showsOverChat(options) || showsDuringCall(options);
    const panelOpen = !overChat && ((anyPanelOpen() && !showsOverEpisode(options)) || panelExpected());
    // type 'objective' (NPCGameBridge.setObjective) is not in HOLDABLE_TYPES, so it used to
    // paint over an open chat. Hold it while any chat is open (chatOpen: a person-chat, a phone
    // call or thread); elsewhere it still shows at once, as before.
    const holdForChat = !overChat && chatOpen() && type === 'objective';
    if (knockedOut() || shouldHoldNotification(type, panelOpen) || holdForChat || shouldQueueBehindHeld(type, options)) {
        // Toasts still waiting for a place go into the hold first, so they stay ahead of
        // this one: a workstation popup (CyberChef, a lab sheet) holds toasts without
        // calling holdRecentNotifications (code review R2 n1).
        holdForPanel(takeWaiting());
        holdForPanel(takeDeferred());
        // The same toast raised twice while a panel is open (two code paths announcing one
        // event) shows once
        if (isQueuedDuplicate(heldNotifications, message, type, title, options)) {
            // repeating the same action restarts the 15 s clock of the held copy
            heldNotifications.forEach((q) => {
                if (q[0] === message && q[1] === type && q[2] === title && (q[5]?.itemId ?? null) === (options?.itemId ?? null)) {
                    q.heldAt = Date.now();
                    if (!seen) renewReplay(q, options);   // a second replay is not news
                }
            });
            return null;
        }
        pushHeld([message, type, title, duration, seen, options]);
        if (!holdTimer) holdTimer = setInterval(releaseHeldNotifications, HOLD_POLL_MS);
        return null;
    }
    // Info and success paint RECENT_TOAST_MS late, so a panel that opens in that gap takes the toast
    // straight into the hold, unseen, and it shows once after the close (see deferFirstPaint).
    // A toast raised over a chat is meant to be read there and paints at once.
    if (HOLDABLE_TYPES.has(type) && !overChat && typeof setTimeout === 'function') {
        return deferFirstPaint([message, type, title, duration, seen, options]);
    }
    // The same warning raised again while its taken-down copy waits: this one is it
    for (let i = heldNotifications.length - 1; i >= 0; i--) {
        const q = heldNotifications[i];
        if (q.untilPhoneShut === true && q[0] === message && q[1] === type && q[2] === title) heldNotifications.splice(i, 1);
    }
    return renderNotification(message, type, title, duration, seen, options);
}

// Info and success toasts raised through showNotification wait here, unpainted, for
// RECENT_TOAST_MS. A panel that opens meanwhile (holdRecentNotifications, a second held toast)
// moves them into the hold with no paint: the player never saw them, so they show once, after
// the close. With no panel the timer paints them. Before this they were drawn at once and a
// panel opening within 300 ms pulled them back and replayed them (m09 cage unlock: "Password
// Accepted" and "Task Complete" twice).
const deferredToasts = [];

function deferFirstPaint(args) {
    // A quick repeat of a toast still waiting is the same toast
    if (isQueuedDuplicate(deferredToasts, args[0], args[1], args[2], args[5])) return null;
    // Raised with no panel open while a copy is still in the hold: this one is drawn, so the held copy
    // must not show a second time on release
    if (!anyPanelOpen() && !panelExpected()) {
        for (let i = heldNotifications.length - 1; i >= 0; i--) {
            if (isQueuedDuplicate([heldNotifications[i]], args[0], args[1], args[2], args[5])) heldNotifications.splice(i, 1);
        }
    }
    args.raisedAt = Date.now();
    setTimeout(() => paintDeferred(args), RECENT_TOAST_MS);
    deferredToasts.push(args);
    // A handle, not an element: objectives-manager cuts the toast it just raised through
    // removeNotification(handle), which cancels it before it is ever painted
    return args;
}

function toastIsStale(options) {
    if (typeof options?.staleIf !== 'function') return false;
    try { return options.staleIf() === true; } catch (e) { return false; }
}

function paintDeferred(args) {
    const i = deferredToasts.indexOf(args);
    if (i < 0) return;
    deferredToasts.splice(i, 1);
    if (typeof document === 'undefined' || toastIsStale(args[5]) || !refreshToastText(args)) return;
    const options = args[5];
    const panelOpen = (anyPanelOpen() && !showsOverEpisode(options)) || panelExpected();
    if (knockedOut() || shouldHoldNotification(args[1], panelOpen)) {
        holdForPanel(takeWaiting());
        args.heldAt = args.raisedAt;
        holdForPanel([args]);
        return;
    }
    args.element = renderNotification(args[0], args[1], args[2], args[3], args[4] === true, options, false, false, args);
    if (args.element?._toast) args.element._toast.raisedAt = args.raisedAt;
}

// Take every deferred toast out (timers cleared), in order.
function takeDeferred() {
    const all = deferredToasts.splice(0);
    // The timers are left to fire: paintDeferred ignores a toast that is no longer in the queue
    all.forEach((args) => { args.heldAt = args.raisedAt; });
    return all;
}

// A panel took over: the deferred toasts go into the hold unpainted. Returns how many.
function holdDeferred() {
    const list = takeDeferred();
    holdForPanel(list);
    return list.length;
}

/**
 * The toast still on screen with the same message, type, title, render mode and itemId, or null.
 * A toast that is on its way out (closing, or pulled back behind a panel) does not count.
 */
export function findShownDuplicate(container, message, type, title, options = {}) {
    return findSameToast(container, message, type, title, options, false);
}

// pending true: the same toast still waiting to show over a panel (toast-pending, plan 2.5)
function findSameToast(container, message, type, title, options, pending) {
    const mode = toastRenderMode(options);
    const shown = container?.querySelectorAll ? [...container.querySelectorAll('.notification')] : [];
    return shown.find((el) => el._toast && !el._toast.pulled && !el._toast.closing
        && (el._toast.pending === true) === pending
        && el._toast.message === message && el._toast.type === type && el._toast.title === title
        && sameRenderMode(toastRenderMode(el._toast), mode)
        && (el._toast.itemId ?? null) === (options?.itemId ?? null)) || null;
}

// Start (or restart) a toast's countdown: the progress bar and the removal timer.
// total: the length the bar was drawn for (a resumed countdown starts part way along it).
function startCountdown(notification, duration, total = duration) {
    clearTimeout(notification._hideTimer);
    notification._countdownAt = Date.now();
    notification._countdownMs = duration;
    notification._barTotal = total;
    const progress = notification.querySelector('.notification-progress');
    const pct = `${Math.max(0, Math.min(100, (duration / total) * 100))}%`;
    // Under the pointer or with keyboard focus inside: the time waits, nothing runs down
    // (WCAG 2.2.1). It starts when the pointer leaves or the focus goes (resumeCountdown).
    if (isHeld(notification)) {
        notification._pausedLeft = duration;
        if (progress?.style) {
            progress.style.transition = 'none';
            progress.style.width = pct;
        }
        return;
    }
    notification._pausedLeft = null;
    if (progress?.style) {
        progress.style.transition = 'none';
        progress.style.width = pct;
        void progress.offsetWidth;   // restart the bar from where it is
        progress.style.transition = `width ${duration}ms linear`;
        setTimeout(() => { progress.style.width = '0%'; }, 10);
    }
    notification._hideTimer = setTimeout(() => removeNotification(notification), duration);
}

// ---- Hover and focus pause (toast R1 B2) ----
// Every timed toast stops its countdown while the pointer is over it or focus is inside it,
// and carries on with the time it had left when both are gone.
function isHeld(notification) {
    return notification._hoverHeld === true || notification._focusHeld === true || notification._modalHeld === true
        || notification._koHeld === true;
}

function pauseCountdown(notification) {
    const t = notification._toast;
    if (!t || t.closing || !(t.duration > 0) || notification._pausedLeft != null) return;
    if (notification._yieldLeft != null || !notification._countdownAt) return;   // stepped aside / not started
    clearTimeout(notification._hideTimer);
    const total = notification._barTotal || notification._countdownMs || t.duration;
    const left = Math.max(0, (notification._countdownMs || t.duration) - (Date.now() - notification._countdownAt));
    notification._pausedLeft = left;
    const progress = notification.querySelector?.('.notification-progress');
    if (progress?.style) {
        progress.style.transition = 'none';
        progress.style.width = `${Math.max(0, Math.min(100, (left / total) * 100))}%`;
    }
}

function resumeCountdown(notification) {
    const left = notification._pausedLeft;
    if (left == null || isHeld(notification)) return;
    notification._pausedLeft = null;
    if (notification._toast?.closing) return;
    startCountdown(notification, Math.max(left, 500), notification._barTotal || left);
}

function setHold(notification, flag, on) {
    if ((notification[flag] === true) === on) return;
    notification[flag] = on;
    if (on) pauseCountdown(notification); else resumeCountdown(notification);
}

// A toast's body takes no pointer events (it is click-through, so it never blocks the game
// under it), which means mouseenter never fires over it. The pointer is tested against each
// toast's box instead, from one mousemove listener on the document.
export function updateHoverFromPointer(x, y, doc = (typeof document === 'undefined' ? null : document)) {
    const list = doc?.querySelectorAll ? [...doc.querySelectorAll('#notification-container .notification')] : [];
    list.forEach((el) => {
        if (!el._toast || el._toast.closing) return;
        const r = el.getBoundingClientRect();
        // A toast lying over the dock (ui/hud-lanes.js setDockOverlap marks it with the class
        // toast-dock-overlap, and it passes taps through) is never hovered: a pointer there is aimed at the dock.
        const overDock = el.classList?.contains('toast-dock-overlap');
        const inside = !overDock && r.width > 0 && r.height > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
        setHold(el, '_hoverHeld', inside);
    });
}
let pointerWatched = false;
// Where the pointer last was. A toast above closing slides the rest up while the pointer
// stays still, so holds are worked out again from here after every layout change (R2 M1).
let lastPointerX = -1;
let lastPointerY = -1;
function refreshHover() {
    try { updateHoverFromPointer(lastPointerX, lastPointerY); } catch (e) { /* a hold must never break a toast */ }
}
// ui/hud-lanes.js calls this (window.refreshToastHover) after a pass that moved a toast, so a
// hold taken at the old spot is worked out again at the new one. No pointer known: nothing held.
export function refreshToastHover() { refreshHover(); }
function watchPointer() {
    if (pointerWatched || typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
    pointerWatched = true;
    // A tap makes a compatibility mousemove on plain HTML, which must not set a hover point
    // (R3 m2): pointer events say what made the move, mousemove is the fallback without them.
    const hoverAt = (e) => {
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        updateHoverFromPointer(lastPointerX, lastPointerY);
    };
    const hasPointerEvents = typeof window !== 'undefined' && typeof window.PointerEvent === 'function';
    if (hasPointerEvents) {
        document.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') hoverAt(e); }, true);
    } else {
        document.addEventListener('mousemove', (e) => { if (!e.sourceCapabilities?.firesTouchEvents) hoverAt(e); }, true);
    }
    // mouseleave does not bubble: on the root element it fires only when the pointer leaves the page
    document.documentElement?.addEventListener?.('mouseleave', () => {
        lastPointerX = -1;
        lastPointerY = -1;
        updateHoverFromPointer(-1, -1);
    });
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('resize', refreshHover);
        window.addEventListener('scroll', refreshHover, true);
    }
}

function wireHoldHandlers(notification) {
    if (typeof notification.addEventListener !== 'function') return;   // a test stub
    watchPointer();
    const hold = (flag, on) => setHold(notification, flag, on);
    notification.addEventListener('focusin', () => hold('_focusHeld', true));
    notification.addEventListener('focusout', (e) => {
        // focus moving between the toast's own controls is not leaving it
        if (e?.relatedTarget && notification.contains?.(e.relatedTarget)) return;
        hold('_focusHeld', false);
    });
}

// A toast that steps aside for a finished-task line (ui/hud-lanes.js, review R2 M4) keeps the
// time it had left and gets it back when it shows again (at least TOAST_RESUME_MIN_MS).
export const TOAST_RESUME_MIN_MS = 1500;
function laneYieldHandler(notification) {
    return (hidden) => {
        const t = notification._toast;
        if (!t || t.closing) return;
        // Time in view, for a panel opening later (barelyInView): kept for a toast with no timeout too
        const now = Date.now();
        if (hidden) {
            const from = notification._inViewMs == null ? t.shownAt : notification._inViewFrom;
            notification._inViewMs = (notification._inViewMs || 0) + (typeof from === 'number' ? now - from : 0);
            notification._inViewFrom = null;
        } else if (notification._inViewMs != null && notification._inViewFrom == null) {
            notification._inViewFrom = now;
        }
        // Gone stale while it stood aside or was held ("Fight or run" after the fight): dropped, never
        // shown late. A timed toast checks below, once its countdown is due back; one with no timeout here.
        if (!hidden && !(t.duration > 0) && toastIsStale(t)) { removeNotification(notification); return; }
        if (!(t.duration > 0)) return;
        if (hidden) {
            if (notification._yieldLeft != null) return;
            clearTimeout(notification._hideTimer);
            const used = Date.now() - (notification._countdownAt || Date.now());
            t.asideAt = Date.now();
            notification._yieldLeft = notification._pausedLeft != null ? notification._pausedLeft
                : Math.max(0, (notification._countdownMs || t.duration) - used);
            notification._pausedLeft = null;
        } else if (notification._yieldLeft != null) {
            const left = Math.max(TOAST_RESUME_MIN_MS, notification._yieldLeft);
            notification._yieldLeft = null;
            if (t.asideAt) t.asideMs = (t.asideMs || 0) + Date.now() - t.asideAt;
            t.asideAt = null;
            // Gone stale while it stood aside ("turns on you" once they are down): never shown again
            if (toastIsStale(t)) { removeNotification(notification); return; }
            startCountdown(notification, left);
        }
    };
}

// ---- Warnings and errors over an open panel (toast plan 2.5 to 2.7) ----
// ui/hud-lanes.js alone can measure the panel, so it decides when a waiting warning or error
// shows (its answers come in through el._onReplace); this file owns every timer, so no toast
// waits on hud-lanes answering well. Without hud-lanes, toasts show at once as before.
export const TOAST_WATCHDOG_MS = 500;        // no answer at all by then: show it
export const TOAST_HARD_RELEASE_MS = 5500;   // shown by then whatever the answers (D6)
export const WARNING_WAIT_MS = 5000;         // a warning behind errors is answered again by then
const PANEL_TOAST_TYPES = new Set(['warning', 'error']);

function hudLanesActive() {
    return typeof window !== 'undefined' && typeof window.hudLanesRelayout === 'function' && !window.__hudLanesDisabled;
}

function relayoutLanes() {
    try { if (hudLanesActive()) window.hudLanesRelayout(); } catch (e) { /* the hard release stands behind it */ }
    refreshHover();
}

// Errors first: with hud-lanes present an error goes before the first toast in the container
// that is not an error (pending and closing ones included), so a cut at the bottom of the block
// never falls on an error. A toast already in the right place is not moved.
function placeInOrder(container, notification) {
    if (notification._toast?.type !== 'error' || typeof container?.insertBefore !== 'function') {
        if (notification.parentNode !== container) container.appendChild(notification);
        return;
    }
    const all = [...container.querySelectorAll('.notification')];
    const at = all.indexOf(notification);
    if (at >= 0 && all.slice(0, at).every((el) => el._toast?.type === 'error')) return;
    const firstOther = all.find((el) => el !== notification && el._toast?.type !== 'error');
    if (firstOther) container.insertBefore(notification, firstOther);
    else if (at < 0) container.appendChild(notification);
}

// Every shown error wakes the lanes when its floor is reached, so a toast told to wait behind
// it is answered again then (plan 2.6 item 6). Re-armed by a duplicate restart.
function armErrorFloor(notification) {
    clearTimeout(notification._floorTimer);
    notification._floorTimer = null;
    const t = notification._toast;
    if (!t || t.type !== 'error' || t.pending || !hudLanesActive()) return;
    const due = (t.shownAt || Date.now()) + ERROR_TOAST_MIN_MS - Date.now();
    notification._floorTimer = setTimeout(() => { notification._floorTimer = null; relayoutLanes(); }, Math.max(0, due));
}

function cancelSwap(notification) {
    clearTimeout(notification._swapTimer);
    notification._swapTimer = null;
    notification._swap = null;
}

function clearPendingTimers(notification) {
    for (const k of ['_watchdogTimer', '_hardTimer', '_deadlineTimer']) {
        clearTimeout(notification[k]);
        notification[k] = null;
    }
    cancelSwap(notification);
}

// When a shown toast may be replaced: up 1.5 s for a warning, 5 s for an error
function floorOf(older) {
    const o = older._toast;
    return (o.shownAt || 0) + (o.type === 'error' ? ERROR_TOAST_MIN_MS : TOAST_STAGGER_MS);
}

// A waiting toast shows: its countdown starts now, the lanes place it, and only then it slides in
function releaseToast(notification) {
    const t = notification._toast;
    if (!t || !t.pending || t.closing) return;
    clearPendingTimers(notification);
    t.pending = false;
    notification.classList.remove('toast-pending');
    if (notification.parentNode) placeInOrder(notification.parentNode, notification);
    t.shownAt = Date.now();
    if (t.duration > 0) startCountdown(notification, t.duration);
    armErrorFloor(notification);
    // The relayout's frame is queued first, so the toast is placed before its slide-in starts
    relayoutLanes();
    const show = () => { if (!t.closing) notification.classList.add('show'); };
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        window.requestAnimationFrame(show);
        // rAF does not run in a hidden tab: the backstop keeps the toast from expiring unseen (R1 n2)
        setTimeout(show, 50);
    } else setTimeout(show, 10);
}

// Replace `older` once it has been up its floor, keyed on the pair (older, floor time)
function scheduleSwap(notification, older) {
    const floor = floorOf(older);
    if (notification._swap && notification._swap.older === older && notification._swap.floor === floor) return;
    cancelSwap(notification);
    notification._swap = { older, floor };
    notification._swapTimer = setTimeout(() => runSwap(notification), Math.max(0, floor - Date.now()));
}

function runSwap(notification) {
    const swap = notification._swap;
    notification._swapTimer = null;
    if (!swap || !notification._toast?.pending) return;
    const { older } = swap;
    if (older._toast && !older._toast.closing) {
        // A duplicate restart moved its floor after the swap was set: wait for the new one
        if (floorOf(older) > Date.now()) {
            notification._swap = null;
            scheduleSwap(notification, older);
            return;
        }
        removeNotification(older);
    }
    notification._swap = null;
    releaseToast(notification);
}

// hud-lanes' answer for a waiting toast: 'stack' (show now), 'wait', or a shown toast to replace
function replaceHandler(notification) {
    return (answer) => {
        const t = notification._toast;
        if (!t || !t.pending || t.closing) return;
        clearTimeout(notification._watchdogTimer);
        notification._watchdogTimer = null;
        if (answer === 'stack') releaseToast(notification);
        else if (answer && typeof answer === 'object' && answer._toast) scheduleSwap(notification, answer);
        else cancelSwap(notification);
    };
}

// hud-lanes: two warnings shown over a panel with no clear place for both; the older one goes
// once it has been up TOAST_STAGGER_MS (plan 2.5, "Panel opens with toasts shown")
function supersedeHandler(notification) {
    return (on = true) => {
        const t = notification._toast;
        if (!on) {   // the panel closed or room appeared: the older warning stays (review R1 m2)
            clearTimeout(notification._supersedeTimer);
            notification._supersedeTimer = null;
            return;
        }
        if (!t || t.closing || t.pending || notification._supersedeTimer) return;
        notification._supersedeTimer = setTimeout(() => {
            notification._supersedeTimer = null;
            if (!t.closing) removeNotification(notification);
        }, Math.max(0, floorOf(notification) - Date.now()));
    };
}

// At most one warning waits: a newer one replaces it (it was announced when it arrived)
function dropWaitingWarnings(container, keep) {
    const all = container?.querySelectorAll ? [...container.querySelectorAll('.notification')] : [];
    all.forEach((el) => {
        const t = el._toast;
        if (el === keep || !t || !t.pending || t.closing || t.type !== 'warning') return;
        clearPendingTimers(el);
        t.pending = false;
        t.closing = true;
        if (el.parentNode) el.parentNode.removeChild(el);
    });
}

// Screen readers hear every toast once (plan 2.7): errors in an alert region, the rest in a
// polite one. The regions sit on body (never in the toast container, which the lanes measure)
// and are looked up by id on each use. Nothing here may break a toast.
//
// Toasts raised in one tick (the held queue after a panel, a burst of drops) used to overwrite
// each other in the region, so a screen reader heard only the last (R2 B1). Texts are now
// collected per region and written once, a tick later, joined: important ones first in the
// order raised, then low-priority ones, then dropped asides folded into one "Also: ..." line.
// The region is emptied first, so the same text twice is read twice.
// A screen reader has read the text long before ANNOUNCE_CLEAR_MS. Left in place it stays in
// the page text for the rest of the game (a "Fingerprint Reader" refusal was found long after
// its toast closed). Both regions are emptied that long after each write; a token stops an
// older timer wiping a newer announcement.
export const ANNOUNCE_CLEAR_MS = 8000;
export const ANNOUNCE_FALLBACK_MS = 100;   // flush anyway when no frame comes (hidden tab)
let announceSerial = 0;
const announceSerials = {};   // region id -> token of its latest write
const pendingAnnouncements = { 'toast-live-alert': [], 'toast-live-polite': [] };
const sentencePunct = (t) => (/[.!?]$/.test(t) ? t : `${t}.`);
// A verbatim item (a password, a code) is joined exactly as given, never with a full stop added.
const VERBATIM_SEP = ' \u2014 ';

export function composeAnnouncement(items) {
    if (items.length === 1) return items[0].text;   // one toast: its text exactly as spoken
    const main = items.filter((i) => !i.dropped);
    const ordered = [...main.filter((i) => !i.low), ...main.filter((i) => i.low)];
    const dropped = items.filter((i) => i.dropped).map((i) => i.text.replace(/[.!?]$/, ''));
    let out = '';
    ordered.forEach((i, n) => {
        const piece = i.verbatim ? i.text : sentencePunct(i.text);
        if (n === 0) out = piece;
        else out += (i.verbatim || ordered[n - 1].verbatim) ? VERBATIM_SEP + piece : ` ${piece}`;
    });
    if (dropped.length) {
        const tail = `Also: ${dropped.join('; ')}.`;
        out = main.length ? `${out} ${tail}` : dropped.join('; ') + '.';   // all asides: no "Also:" with nothing before it
    }
    return out;
}

function flushAnnouncements(id) {
    const items = pendingAnnouncements[id].splice(0);
    if (!items.length) return;
    try {
        const r = document.getElementById(id);
        if (r) r.textContent = composeAnnouncement(items);
    } catch (e) { /* not announced */ }
    const token = ++announceSerial;
    announceSerials[id] = token;
    setTimeout(() => {
        try {
            if (announceSerials[id] !== token) return;
            const r = document.getElementById(id);
            if (r) r.textContent = '';
        } catch (e) { /* nothing to clear */ }
    }, ANNOUNCE_CLEAR_MS);
}

export function announceToast(type, text, flags = {}) {
    try {
        if (typeof document === 'undefined') return;
        const body = document.body;
        if (!body?.appendChild) return;
        const id = type === 'error' ? 'toast-live-alert' : 'toast-live-polite';
        let region = typeof document.getElementById === 'function' ? document.getElementById(id) : null;
        if (!region) {
            region = document.createElement('div');
            region.id = id;
            region.className = 'toast-live-region';
            if (type === 'error') {
                region.setAttribute?.('role', 'alert');
            } else {
                region.setAttribute?.('aria-live', 'polite');
                region.setAttribute?.('aria-atomic', 'true');
            }
            body.appendChild(region);
        }
        const queue = pendingAnnouncements[id];
        queue.push({ text: String(text ?? ''), low: flags.low === true, dropped: flags.dropped === true, verbatim: flags.verbatim === true });
        if (queue.length === 1) region.textContent = '';
        // The flush waits two frames (then a tick), so announcements raised in separate tasks of
        // one frame join instead of overwriting each other (R3 m1). One flush per announcement
        // (a later one finds the queue already empty and does nothing), so a timer that never
        // ran cannot leave the queue stuck; a hidden tab never runs rAF, so a plain timer backs it.
        const flush = () => flushAnnouncements(id);
        const win = typeof window !== 'undefined' ? window : null;
        if (win && typeof win.requestAnimationFrame === 'function') {
            // two frames: the engine can render one toast a frame after the one before it
            win.requestAnimationFrame(() => win.requestAnimationFrame(() => setTimeout(flush, 0)));
            setTimeout(flush, ANNOUNCE_FALLBACK_MS);
        } else {
            setTimeout(flush, 0);
        }
    } catch (e) { /* not announced */ }
}

function spokenText(notification, title, message, plainText, verbatim) {
    const plainOf = (sel, raw) => {
        const t = notification?.querySelector?.(sel)?.textContent;
        return typeof t === 'string' && t ? t : String(raw).replace(/<[^>]*>/g, ' ');
    };
    const head = !title ? '' : (plainText ? displayDashes(title) : plainOf('.notification-title', title));
    const body = plainText ? (verbatim ? String(message) : displayDashes(message)) : plainOf('.notification-message', message);
    return (head ? `${head}: ${body}` : body).replace(/\s+/g, ' ').trim();
}

// Plain text into an element: textContent per line, a <br> element between lines.
function setPlainLines(el, text) {
    String(text).split('\n').forEach((line, i) => {
        if (i > 0) el.appendChild(document.createElement('br'));
        el.appendChild(document.createTextNode(line));
    });
}

// Toasts on screen at once; info and success toasts past this wait (renderNotification).
export const MAX_SHOWN_TOASTS = 2;
// On a phone the toast lane holds one toast at a time (UI decision H1 option A); the rest queue.
// ui/hud-lanes.js marks the phone layout with body.hud-compact.
export const MAX_SHOWN_TOASTS_COMPACT = 1;
export function maxShownToasts(doc = (typeof document === 'undefined' ? null : document)) {
    const cl = doc?.body?.classList;
    return typeof cl?.contains === 'function' && cl.contains('hud-compact') ? MAX_SHOWN_TOASTS_COMPACT : MAX_SHOWN_TOASTS;
}
// The head of the waiting line shows after this long even if both places are still taken
// (going over the limit by one for a moment), so it never lands long after the event it is
// about. The rest follow it a TOAST_STAGGER_MS apart.
export const MAX_TOAST_WAIT_MS = 4000;
// (HARD_MAX_SHOWN_TOASTS, the backlog dwells and MAX_WAITING_TOASTS are with the pile-up code below)
const waitingToasts = [];

/**
 * Toasts on screen that count towards the limit: not closing, not pulled back behind a
 * panel, not waiting to show over one (toast-pending), and timed. A toast that stays until closed (duration 0: the Key Ring, the Mission
 * Brief fallback) is left out, or one the player leaves open would halve the limit for good.
 */
export function shownToasts(container) {
    const all = container?.querySelectorAll ? [...container.querySelectorAll('.notification')] : [];
    return all.filter((el) => el._toast && !el._toast.pulled && !el._toast.closing && !el._toast.pending && el._toast.duration > 0);
}

/** Forget every toast waiting for a place (tests only: nothing in the engine calls it). */
export function clearWaitingToasts() { takeWaiting(); takeDeferred(); }

/** Number of info and success toasts waiting for a free place. */
export function waitingToastCount() { return waitingToasts.length; }

// After one waiting toast has gone over the limit, the next may follow no sooner than this.
export const TOAST_STAGGER_MS = 1500;
let lastOverLimitAt = 0;

// Put a toast in the waiting line. Only the head of the line has a timer (armHead), so a
// burst goes over the limit one toast at a time instead of all at once at 4 s (code
// review R2 m1: six toasts raised together put six on screen at 4.1 s).
function addWaiting(args, handle = null) {
    // handle: the deferred toast's handle, so the toast that shows later is linked back to it
    if (handle) args.handle = handle;
    args.waitingSince = Date.now();
    waitingToasts.push(args);
    dropLowPriorityWaiting();
    speedUpShown();
    armHead();
}

// ---- Pile-up control (m09 blind run: four or five toasts stacked over the view) ----
// A soft ceiling on timed toasts on screen, counting the ones that skip the waiting line
// (brief task lines, immediate feedback). The waiting line limit is MAX_SHOWN_TOASTS (above);
// a toast that skips it may take the count to this. Only a toast raised with options.low
// (an aside: "Dropped X", "Someone's in the way") is ever closed early, dropped from the
// line or given a shorter dwell. Teaching lines, hints, verbatim and whole toasts, titled
// toasts, errors, warnings and toasts that stay until closed always get their full time and
// wait their turn instead. Warnings, errors and a fresh toast can still pass the ceiling, so
// it is soft.
export const HARD_MAX_SHOWN_TOASTS = 3;
// A toast is not evicted before it has been on screen this long.
export const TOAST_MIN_READ_MS = 1500;
// With this many toasts waiting, the ones on screen and the ones raised now get a shorter dwell.
export const BACKLOG_SHORT = 2;
export const BACKLOG_LONG = 4;
export const SHORT_DWELL_MS = 2500;
export const SHORTEST_DWELL_MS = 2000;
// More than this many waiting: the oldest low-priority ones are dropped.
export const MAX_WAITING_TOASTS = 4;

/**
 * Dwell for a low-priority (options.low) timed info or success toast given how many are waiting
 * for a place. Anything else is returned unchanged: errors, warnings, toasts that stay until
 * closed, hints, teaching lines and every toast not marked low. A shortened dwell is never less
 * than 250 ms a word of the message.
 */
export function dwellForBacklog(type, duration, backlog, low = false, message = '') {
    const d = Number(duration);
    if (low !== true || !HOLDABLE_TYPES.has(type) || !(d > 0) || !(backlog >= BACKLOG_SHORT)) return duration;
    const words = String(message || '').trim().split(/\s+/).filter(Boolean).length;
    const floor = words * 250;
    const target = backlog >= BACKLOG_LONG ? SHORTEST_DWELL_MS : SHORT_DWELL_MS;
    return Math.min(d, Math.max(target, floor));
}

/**
 * Low priority: only a plain info or success toast raised with options.low (an aside). Never
 * one that is brief, immediate, whole, verbatim, a hint (options.hint) or kept (options.keep),
 * whatever else is set: those carry something to read or copy and are not dropped, cut short
 * or closed early. (title is accepted for the old signature and not used.)
 */
/** The toast's action ({ label, onPress }) when both parts are valid, else null. */
export function validToastAction(options) {
    const a = options?.action;
    return a && typeof a.label === 'string' && a.label !== '' && typeof a.onPress === 'function' ? a : null;
}

export function isLowPriorityToast(type, title, options = {}) {
    if (!HOLDABLE_TYPES.has(type) || options?.low !== true) return false;
    return !(validToastAction(options) || options.brief === true || options.immediate === true || options.whole === true
        || options.verbatim === true || options.hint === true || options.keep === true);
}

/** Indexes (in a waiting line of toast args) to drop so at most `max` wait: oldest low-priority first. */
export function pickLowPriorityDrops(queue, max = MAX_WAITING_TOASTS) {
    const drops = [];
    for (let i = 0; i < queue.length && queue.length - drops.length > max; i++) {
        const q = queue[i];
        if (isLowPriorityToast(q[1], q[2], q[5])) drops.push(i);
    }
    return drops;
}

/**
 * The shown toast to close so one more fits under `cap`, or null. entries: [{ el?, type, shownAt,
 * duration, low, held?, yieldLeft? }] oldest first. Only a low-priority timed toast that has
 * been up TOAST_MIN_READ_MS goes, never one under the pointer or focus or one hud-lanes has
 * stepped aside (it is due back).
 */
export function pickEvictable(entries, now, cap = HARD_MAX_SHOWN_TOASTS) {
    if (entries.length < cap) return null;
    return entries.find((e) => e.low === true && HOLDABLE_TYPES.has(e.type) && e.duration > 0
        && !e.held && e.yieldLeft == null
        && typeof e.shownAt === 'number' && now - e.shownAt >= TOAST_MIN_READ_MS) || null;
}

function dropLowPriorityWaiting() {
    const drops = pickLowPriorityDrops(waitingToasts);
    for (let k = drops.length - 1; k >= 0; k--) {
        const [gone] = waitingToasts.splice(drops[k], 1);
        clearTimeout(gone.waitTimer);
        console.debug('[toasts] dropped, low priority and the line is long:', gone[0]);
        // Never shown, so it is announced here instead (once): a screen reader still hears it
        announceToast(gone[1], spokenText(null, gone[2], gone[0], gone[5]?.html !== true, gone[5]?.verbatim === true), { dropped: true });
    }
}

// With a backlog, shown low-priority toasts that would outstay SHORT_DWELL_MS close sooner.
function speedUpShown() {
    if (typeof document === 'undefined' || waitingToasts.length < BACKLOG_SHORT) return;
    const container = document.getElementById('notification-container');
    const target = waitingToasts.length >= BACKLOG_LONG ? SHORTEST_DWELL_MS : SHORT_DWELL_MS;
    shownToasts(container).forEach((el) => {
        const t = el._toast;
        if (t.low !== true || !HOLDABLE_TYPES.has(t.type) || el._yieldLeft != null || !el._countdownAt || isHeld(el)) return;
        const left = (el._countdownMs || t.duration) - (Date.now() - el._countdownAt);
        if (left > target) startCountdown(el, target);
    });
}

// Close the oldest readable low-priority toast so a toast that skips the waiting line fits.
function makeRoomForImmediate(container, options = {}) {
    const shown = shownToasts(container);
    const entries = shown.map((el) => ({ el, ...el._toast, held: isHeld(el), yieldLeft: el._yieldLeft }));
    const pick = pickEvictable(entries, Date.now());
    if (pick) { removeNotification(pick.el); return; }
    // Feedback on the player's own action (options.immediate) skips the waiting line, so the
    // stack needs a ceiling of its own: at IMMEDIATE_STACK_CAP the oldest toast that can go does.
    if (options?.immediate === true) {
        const over = pickImmediateOverflow(entries);
        if (over) removeNotification(over.el);
    }
}

// Most toasts on screen when action feedback (options.immediate) arrives; the oldest closable one makes room.
export const IMMEDIATE_STACK_CAP = HARD_MAX_SHOWN_TOASTS + 1;

/**
 * The shown toast to close so action feedback fits under IMMEDIATE_STACK_CAP, or null: the oldest
 * timed info or success toast that is not under the pointer or focus, not stepped aside, and not
 * one the player must copy or press (verbatim, whole, with an action). entries as for pickEvictable.
 */
export function pickImmediateOverflow(entries, cap = IMMEDIATE_STACK_CAP) {
    if (entries.length < cap) return null;
    return entries.find((e) => HOLDABLE_TYPES.has(e.type) && e.duration > 0 && !e.held && e.yieldLeft == null
        && e.verbatim !== true && e.whole !== true && !e.action) || null;
}

// options.series: a string key. A toast of a series does not show while another toast of the same
// series is on screen (Friendface posts after a long chat: one at a time, each with its own Open). It
// waits in the line, and the line skips past it, so a toast behind it is never held up by the series.
function seriesOf(options) {
    return typeof options?.series === 'string' && options.series ? options.series : null;
}

/** True when a toast of this series is on screen (painted, not closing, not pulled back). */
export function seriesShown(container, series) {
    if (!series) return false;
    const all = container?.querySelectorAll ? [...container.querySelectorAll('.notification')] : [];
    return all.some((el) => el._toast && el._toast.series === series && !el._toast.closing && !el._toast.pulled);
}

// On a short screen a phone text steps aside while a toast is up (ui/hud-lanes.js laneYields), so a run
// of posts kept a handler's text hidden until the last one had gone. A text that has stepped aside gets
// its turn before the next toast of a series: until it goes, or SERIES_TEXT_TURN_MS after the series
// first waited for it (a text held up by a resting pointer never stops the posts for good).
export const SERIES_TEXT_TURN_MS = 20000;
const SERIES_TEXT_POLL_MS = 300;
let seriesTextTimer = null;

function textHasTurn(now = Date.now()) {
    if (typeof document === 'undefined' || !document.querySelectorAll) return false;
    let waits = false;
    for (const el of document.querySelectorAll('#npc-bark-container .npc-bark')) {
        // One waiting under the open objectives sheet cannot take a turn until the sheet closes (hud-lanes.js)
        if (el._removing || !el._laneWaited || el._sheetWait) continue;
        if (typeof el._seriesTurnFrom !== 'number') el._seriesTurnFrom = now;
        if (now - el._seriesTurnFrom < SERIES_TEXT_TURN_MS) waits = true;
    }
    return waits;
}

// Nothing tells this file that a text has gone, so look again while a toast of a series waits for one.
// Not while a toast of that series is still up: its going looks again, and the text's turn starts then.
function watchSeriesText() {
    if (seriesTextTimer || typeof document === 'undefined') return;
    const container = document.getElementById('notification-container');
    const waits = waitingToasts.some((args) => seriesOf(args[5]) && !seriesShown(container, seriesOf(args[5])));
    if (!waits || !textHasTurn()) return;
    seriesTextTimer = setTimeout(() => { seriesTextTimer = null; showNextWaiting(); }, SERIES_TEXT_POLL_MS);
}

function seriesBusy(args, container = typeof document === 'undefined' ? null : document.getElementById('notification-container')) {
    const series = seriesOf(args?.[5]);
    return !!series && (seriesShown(container, series) || textHasTurn());
}

// The line's head for showing: its first toast whose series is not on screen, or -1
function readyIndex() {
    const container = typeof document === 'undefined' ? null : document.getElementById('notification-container');
    return waitingToasts.findIndex((args) => !seriesBusy(args, container));
}

// Arm the wait limit on the head of the line: due MAX_TOAST_WAIT_MS after it joined, and no
// sooner than TOAST_STAGGER_MS after the last toast shown over the limit. A head stamped by a
// spaced release (notBefore, see releaseSpaced) is due at its stamp instead. A toast waiting for its
// series to clear is passed over; its turn comes from showNextWaiting when that toast goes.
function armHead(now = Date.now()) {
    watchSeriesText();
    const i = readyIndex();
    const head = i >= 0 ? waitingToasts[i] : null;
    if (!head || head.waitTimer) return;
    const due = typeof head.notBefore === 'number' ? head.notBefore
        : Math.max(head.waitingSince + MAX_TOAST_WAIT_MS, lastOverLimitAt + TOAST_STAGGER_MS);
    head.waitTimer = setTimeout(() => headDue(head), Math.max(0, due - now));
}

// A stamped toast (notBefore) whose time has not come yet
function notYet(args, now = Date.now()) {
    return typeof args?.notBefore === 'number' && args.notBefore > now;
}

// The head has waited its limit. It shows over the limit unless a toast is already over it,
// in which case it tries again a stagger later: at most MAX_SHOWN_TOASTS + 1 timed info or
// success toasts on screen.
function headDue(head) {
    if (!head || !waitingToasts.includes(head)) return;
    head.waitTimer = null;
    if (notYet(head)) {
        head.waitTimer = setTimeout(() => headDue(head), head.notBefore - Date.now());
        return;
    }
    const container = typeof document === 'undefined' ? null : document.getElementById('notification-container');
    // Its series took the screen meanwhile: it waits for that toast to go; the next one gets the timer
    if (seriesBusy(head, container)) { armHead(); return; }
    const shown = shownToasts(container).length;
    if (shown > maxShownToasts()) {
        head.waitTimer = setTimeout(() => headDue(head), TOAST_STAGGER_MS);
        return;
    }
    waitingToasts.splice(waitingToasts.indexOf(head), 1);
    if (shown >= maxShownToasts()) lastOverLimitAt = Date.now();
    showWaitingToast(head, true);
    armHead();
}

// Take every waiting toast out of the line (timers cleared), in order.
function takeWaiting() {
    const all = waitingToasts.splice(0);
    all.forEach((args) => { clearTimeout(args.waitTimer); args.waitTimer = null; });
    return all;
}

// Show a toast taken from the waiting line, or hold it for a panel that is open.
// Returns false when it could not be shown and went back in the line.
function showWaitingToast(args, overLimit) {
    clearTimeout(args.waitTimer);
    args.waitTimer = null;
    // a replay that waited in the line past the age limit is stale news: drop it, and so is a
    // toast gone stale or (a batch) with nothing left in it since it joined the line
    if (dropAgedFeedback([args]) || toastIsStale(args[5]) || !refreshToastText(args)) return true;
    if (knockedOut() || shouldHoldNotification(args[1], anyPanelOpen() || panelExpected()) || (args.untilPhoneShut && (chatOpen() || phoneListShowing()))) {
        // The rest of the line goes into the hold behind it, in order, and loses its stamps
        // (holdForPanel copies the entries): the next close spaces them afresh
        holdForPanel([args, ...takeWaiting()]);
        return true;
    }
    const el = renderNotification(args[0], args[1], args[2], args[3], args[4], args[5], overLimit, true, args.handle || null);
    // objectives-manager reads the handle's element to time the read; link the late paint back to it
    if (el && args.handle) args.handle.element = el;
    return !!el;
}

// Into the held queue (shown when the panel closes), skipping copies already there.
function holdForPanel(list) {
    list.forEach((args) => {
        // Part of a spaced release cut short (a panel or a thread opened): released spaced again
        const stamped = typeof args.notBefore === 'number';
        if (stamped) heldDuringChat = true;
        if (!isQueuedDuplicate(heldNotifications, args[0], args[1], args[2], args[5])) {
            const entry = [args[0], args[1], args[2], args[3], args[4], args[5]];
            // A replay whose age already restarted at the chat close that stamped it: held now by
            // anything but a chat (notes, say), it keeps that age, so it still drops 15 s on. A thread
            // opened from the list is a chat, and restarts it again at its own close (plan: Replay age).
            if (stamped && args[4] === true && !chatOpen()) entry.keepOrigin = true;
            if (args.untilPhoneShut) entry.untilPhoneShut = true;
            pushHeld(entry, args.heldAt);
        } else if (args[4] !== true) {
            // a fresh raise of a toast whose replay is already held: it is the news now
            heldNotifications.forEach((q) => {
                if (q[0] === args[0] && q[1] === args[1] && q[2] === args[2] && (q[5]?.itemId ?? null) === (args[5]?.itemId ?? null)) {
                    renewReplay(q, args[5]);
                    q.heldAt = args.heldAt ?? Date.now();
                }
            });
        }
    });
    if (heldNotifications.length && !holdTimer) holdTimer = setInterval(releaseHeldNotifications, HOLD_POLL_MS);
}

// Show the next waiting toast once a place is free. With a panel open it joins the held
// queue instead, like any info or success toast raised then.
function showNextWaiting() {
    if (typeof document === 'undefined') return;
    const container = document.getElementById('notification-container');
    while (waitingToasts.length && shownToasts(container).length < maxShownToasts()) {
        // A toast waiting for its series is passed over; a stamped head waits for its time (armHead sets the timer for it)
        const i = readyIndex();
        if (i < 0 || notYet(waitingToasts[i])) break;
        if (!showWaitingToast(waitingToasts.splice(i, 1)[0], false)) break;
    }
    armHead();
}

function renderNotification(message, type, title, duration, seen = false, options = {}, overLimit = false, waited = false, handle = null) {
    const low = isLowPriorityToast(type, title, options);
    const plainText = options?.html !== true;
    const verbatim = plainText && options?.verbatim === true;
    const notificationContainer = document.getElementById('notification-container');

    // The same toast raised again while it is still on screen (a refusal hint clicked
    // three times) restarts its countdown instead of stacking a copy.
    // (A timed toast and one that stays until closed are not the same toast.)
    // A repeat of a toast still waiting over a panel only refreshes its time: its countdown has
    // not started (toast plan 2.5, "Duplicates")
    const waiting = findSameToast(notificationContainer, message, type, title, options, true);
    if (waiting && (duration > 0) === (waiting._toast.duration > 0)) {
        waiting._toast.duration = duration;
        return waiting;
    }
    const same = findShownDuplicate(notificationContainer, message, type, title, options);
    if (same && (duration > 0) === (same._toast.duration > 0)) {
        same._toast.shownAt = Date.now();
        // the reading time starts again with it
        same._toast.modalPausedMs = 0;
        same._toast.asideMs = 0;
        if (same._toast.asideAt) same._toast.asideAt = Date.now();
        if (typeof same._toast.modalPausedAt === 'number') same._toast.modalPausedAt = Date.now();
        // An error seen again keeps its 5 s floor from now; the lanes answer again with it
        armErrorFloor(same);
        relayoutLanes();
        if (duration > 0) {
            if (low && !waited) duration = dwellForBacklog(type, duration, waitingToasts.length, true, message);
            same._toast.duration = duration;
            if (same._yieldLeft != null) {
                // Stepped aside for a finished-task line: the fresh time waits with it (review R3 m3)
                same._yieldLeft = duration;
            } else {
                startCountdown(same, duration);
            }
        }
        return same;
    }

    // UX access R2 (finding 12): at most MAX_SHOWN_TOASTS on screen. A further info or
    // success toast waits its turn and shows as one goes; warnings and errors answer
    // what the player just did, so they still show at once.
    // A toast that stays until closed takes no place and never waits for one.
    // A finished task or aim (options.brief) does not wait: the pill blinks now, and the lanes
    // step the other toasts aside for it (review R2 M4). options.immediate does the same for
    // feedback on something the player just did ("Card copied"), without the brief styling.
    // A toast of a series (options.series) waits while another of it is on screen, or a phone text has its
    // turn (textHasTurn), limit or not
    const seriesWait = HOLDABLE_TYPES.has(type) && seriesBusy([message, type, title, duration, seen, options], notificationContainer);
    if (seriesWait || (!overLimit && HOLDABLE_TYPES.has(type) && duration > 0 && options?.brief !== true
        && options?.immediate !== true
        && shownToasts(notificationContainer).length >= maxShownToasts())) {
        if (!isQueuedDuplicate(waitingToasts, message, type, title, options)) {
            addWaiting([message, type, title, duration, seen, options], handle);
        }
        return null;
    }

    // A long line shortens the dwell of a low-priority toast raised now, unless it has already
    // waited its turn (it would lose time twice)
    if (!waited) duration = dwellForBacklog(type, duration, waitingToasts.length, low, message);

    // Skipping the waiting line (brief, immediate) still keeps to the hard ceiling
    if (HOLDABLE_TYPES.has(type) && duration > 0 && (options?.brief === true || options?.immediate === true)) {
        makeRoomForImmediate(notificationContainer, options);
    }

    // A warning or error over an open panel waits, unshown, until hud-lanes has a place for it
    // or one of the timers below shows it (toast plan 2.6). One raised with options.answersTap (a post
    // toast's Open refused while a screen is up) shows at once.
    const overPanel = PANEL_TOAST_TYPES.has(type) && options?.answersTap !== true && hudLanesActive() && fullScreenPanelOpen();

    // Create notification element
    const notification = document.createElement('div');
    notification.className = overPanel ? `notification ${type} toast-pending` : `notification ${type}`;
    
    // Create notification content
    let notificationContent = '';
    if (title) {
        notificationContent += plainText ? '<div class="notification-title"></div>'
            : `<div class="notification-title">${displayDashes(title)}</div>`;
    }
    notificationContent += plainText ? '<div class="notification-message"></div>'
        : `<div class="notification-message">${displayDashes(message).replace(/\n/g, "<br>")}</div>`;
    const action = validToastAction(options);
    if (action) notificationContent += '<button type="button" class="notification-action"></button>';
    notificationContent += `<button type="button" class="notification-close" aria-label="Close">×</button>`;
    
    if (duration > 0) {
        notificationContent += `<div class="notification-progress"></div>`;
    }
    
    notification.innerHTML = notificationContent;
    if (plainText) {
        // Author text in, plain text out: textContent, never innerHTML.
        if (title) notification.querySelector('.notification-title').textContent = displayDashes(title);
        setPlainLines(notification.querySelector('.notification-message'), verbatim ? message : displayDashes(message));
        // review R2 n1: a password's doubled, leading or trailing spaces are kept on screen
        if (verbatim) notification.querySelector('.notification-message').style.whiteSpace = 'pre-wrap';
        // Never cut short on a phone (the two-line limit, css/notifications.css): it is copied
        if (verbatim) notification.classList.add('verbatim');
    }
    // options.icon: a small clue icon beside the message, built with DOM calls (never options.html). alt="" because
    // the label beside it says the same thing.
    if (typeof options?.icon === 'string' && options.icon) {
        const msgEl = notification.querySelector('.notification-message');
        if (msgEl) {
            const img = document.createElement('img');
            img.className = 'notification-icon';
            img.alt = '';
            img.setAttribute('aria-hidden', 'true');
            img.width = CLUE_ICON_PX;
            img.height = CLUE_ICON_PX;
            img.style.cssText = 'image-rendering: pixelated; vertical-align: middle; margin-right: 6px;';
            img.style.setProperty('--clue-art-px', `${ICON_ART_PX}px`); // the compact HUD shows it at 1x (css/notifications.css)
            img.src = options.icon;
            msgEl.insertBefore(img, msgEl.firstChild);
        }
    }
    // A short line with no title (a finished task on a phone, objectives-manager.js): its text
    // is never cut, so the task's name can always be read (review R1 M2)
    if (options?.brief === true) notification.classList.add('brief');
    // options.whole only lifts the phone's two-line limit: a long sentence (a keyring find, a
    // teaching line) is read whole, with none of brief's push-aside or skipped limit (K3b R1 m2)
    if (options?.whole === true) notification.classList.add('whole');
    notification._toast = { message, type, title, duration, options: options || {}, shownAt: overPanel ? null : Date.now(), seen, html: !plainText, verbatim,
        whole: options?.whole === true, low, brief: options?.brief === true, immediate: options?.immediate === true,
        // ui/hud-lanes.js waitsBehindPanel: never waits behind a panel or popup that opened after it
        neverWait: options?.neverWait === true,
        overChat: options?.overChat === true, action: action || null,
        staleIf: typeof options?.staleIf === 'function' ? options.staleIf : null,
        refresh: typeof options?.refresh === 'function' ? options.refresh : null,
        kind: options?.kind === 'feedback' ? 'feedback' : null,
        answersTap: options?.answersTap === true,
        itemId: options?.itemId ?? null,
        hint: options?.hint === true, keep: options?.keep === true, overEpisode: options?.overEpisode === true,
        untilClose: options?.untilClose === true, toastDuringCall: options?.toastDuringCall === true,
        originAt: typeof options?.originAt === 'number' ? options.originAt : Date.now(),
        foldCount: options?.foldCount > 0 ? options.foldCount : null,
        series: seriesOf(options), seriesMore: typeof options?.seriesMore === 'function' ? options.seriesMore : null,
        seriesStaleIf: typeof options?.seriesStaleIf === 'function' ? options.seriesStaleIf : null,
        seriesCount: options?.seriesCount > 0 ? options.seriesCount : null,
        batchCount: options?.batchCount > 1 ? options.batchCount : null };
    // Marks the toast for hud-lanes, which steps the others aside for it as for a brief one (no styling)
    if (options?.immediate === true) notification.classList.add('immediate');
    notification._onLaneYield = laneYieldHandler(notification);
    wireHoldHandlers(notification);
    if (hudLanesActive()) notification._onSupersede = supersedeHandler(notification);

    // Add to container: errors first while hud-lanes places the block, else at the end
    if (hudLanesActive()) placeInOrder(notificationContainer, notification);
    else notificationContainer.appendChild(notification);

    // A newer warning over a panel, waiting or a tap's answer, replaces one still waiting
    if (type === 'warning' && (overPanel || options?.answersTap === true)) dropWaitingWarnings(notificationContainer, notification);

    if (overPanel) {
        notification._toast.pending = true;
        notification._toast.arrivedAt = Date.now();
        notification._onReplace = replaceHandler(notification);
        notification._watchdogTimer = setTimeout(() => {
            notification._watchdogTimer = null;
            releaseToast(notification);
        }, TOAST_WATCHDOG_MS);
        notification._hardTimer = setTimeout(() => releaseToast(notification), TOAST_HARD_RELEASE_MS);
        if (type === 'warning') notification._deadlineTimer = setTimeout(relayoutLanes, WARNING_WAIT_MS);
        relayoutLanes();
    } else {
        // Show notification with animation
        setTimeout(() => {
            notification.classList.add('show');
        }, 10);
        // Progress bar and removal after the duration, if one is set
        if (duration > 0) startCountdown(notification, duration);
        armErrorFloor(notification);
    }
    announceToast(type, spokenText(notification, title, message, plainText, verbatim), { low: options?.low === true, verbatim });
    refreshHover();

    // The X is a real button. Enter and Space stop at it: the PIN pad's document handler
    // would cancel the click on Enter and submit the PIN. Click is added last (some test
    // stubs keep only the last listener) and takes no event.
    const closeBtn = notification.querySelector('.notification-close');
    // Over a popup, a press on the X or the action must not take focus off the popup's buttons
    // (a tap sends mousedown too)
    const keepDialogFocus = (e) => { if (modalDialogOpen()) e?.preventDefault?.(); };
    closeBtn.addEventListener('mousedown', keepDialogFocus);
    closeBtn.addEventListener('keydown', (e) => {
        if (e?.key === 'Enter' || e?.key === ' ') e?.stopPropagation?.();
    });
    closeBtn.addEventListener('keyup', (e) => {
        if (e?.key === ' ') e?.stopPropagation?.();
    });
    closeBtn.addEventListener('click', () => {
        removeNotification(notification);
    });

    // The action button: same key handling as the X. A press runs onPress once (errors caught)
    // and the toast goes.
    const actionBtn = action ? notification.querySelector('.notification-action') : null;
    if (actionBtn) {
        actionBtn.textContent = action.label;
        actionBtn.addEventListener('mousedown', keepDialogFocus);
        actionBtn.addEventListener('keydown', (e) => {
            if (e?.key === 'Enter' || e?.key === ' ') e?.stopPropagation?.();
        });
        actionBtn.addEventListener('keyup', (e) => {
            if (e?.key === ' ') e?.stopPropagation?.();
        });
        let pressed = false;
        actionBtn.addEventListener('click', () => {
            if (pressed) return;
            pressed = true;
            try { action.onPress(); } catch (err) { console.error('[toasts] action failed:', err); }
            removeNotification(notification);
        });
    }

    return notification;
}

// Remove a notification with animation
export function removeNotification(notification) {
    if (Array.isArray(notification) && 'raisedAt' in notification) {   // a deferred toast's handle
        const wait = deferredToasts.indexOf(notification);
        if (wait >= 0) {
            deferredToasts.splice(wait, 1);
            return;
        }
        if (!notification.element) return;   // held or never painted: nothing on screen to close
        notification = notification.element;
    }
    clearTimeout(notification._hideTimer);
    clearTimeout(notification._floorTimer);
    clearTimeout(notification._supersedeTimer);
    clearPendingTimers(notification);
    if (notification._toast) {
        notification._toast.closing = true;
        notification._toast.pending = false;
    }
    notification.classList.remove('show');
    // The toast is whole or gone (no fade), so it leaves the stack flow at once: no empty slot
    // holds the toasts below for 300 ms. It also takes no click meant for a control under it
    // (the close X is pointer-events: auto in the stylesheet, so it needs its own).
    if (notification.style) {
        notification.style.pointerEvents = 'none';
        notification.style.display = 'none';
    }
    const closeBtn = notification.querySelector?.('.notification-close');
    if (closeBtn?.style) closeBtn.style.pointerEvents = 'none';
    const actionBtn = notification.querySelector?.('.notification-action');
    if (actionBtn?.style) actionBtn.style.pointerEvents = 'none';

    // Take the node out of the DOM after 300 ms; the timer now only paces refreshHover and
    // showNextWaiting, it is not an animation
    setTimeout(() => {
        if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
        }
        refreshHover();
        showNextWaiting();
    }, 300);
}

// Replace alert with our custom notification system
export function gameAlert(message, type = 'info', title = '', duration = 5000, options = {}) {
    return showNotification(message, type, title, duration, options);
}

// Show an in-game display modal with a title and scrollable body. Returns a Promise that resolves when closed.
// The title and body are plain text by default, newlines kept. options.html === true: both
// were built as HTML on purpose, with every piece of author text already escaped and the
// " -- " dash display already applied to the text before the escape: the HTML is inserted
// as given (newlines become <br>), never rewritten.
export function gameDisplay(message, title = '', options = {}) {
    // The same text opened again while it is already up (a second tap, a far-tap use arriving as
    // the first read opens) is that note, not a new layer: two stacked copies put the lower X
    // under the upper backdrop, so a tap on it did nothing and only Escape closed them (sis02
    // NIS form). A different text still stacks, newest on top (game-display-escape test).
    const key = `${options?.html === true ? 'h' : 't'}\u0000${title}\u0000${message}`;
    for (const open of document.querySelectorAll('.game-display-dialog')) {
        const shown = open.closest('.game-display-overlay');
        if (shown && shown._gameDisplayKey === key && shown._gameDisplayDone) return shown._gameDisplayDone;
    }
    let settle;
    const shownPromise = new Promise(resolve => { settle = resolve; });
    new Promise(resolve => {
        const html = options?.html === true;
        const overlay = document.createElement('div');
        // game-display-overlay marks the read-only popup: the incoming-call layer rises above it
        // (phone-ring.css) and a call that opens sets it aside (phone-ringer-dom.js putAside)
        overlay.className = 'game-confirm-overlay game-display-overlay';
        overlay._gameDisplayKey = key;
        overlay._gameDisplayDone = shownPromise;
        overlay.innerHTML = `
            <div class="game-confirm-dialog game-display-dialog">
                <button class="game-modal-close" aria-label="Close">&times;</button>
                ${title ? `<div class="game-display-title">${html ? title : ''}</div>` : ''}
                <div class="game-display-body pixel-scroll">${html ? String(message).replace(/\n/g, '<br>') : ''}</div>
            </div>`;
        if (typeof options?.className === 'string') overlay.querySelector('.game-display-dialog').classList.add(...options.className.split(/\s+/).filter(Boolean));
        if (!html) {
            // Author text in, plain text out: textContent, never innerHTML.
            if (title) overlay.querySelector('.game-display-title').textContent = displayDashes(title);
            setPlainLines(overlay.querySelector('.game-display-body'), displayDashes(message));
        }

        // The X is the only close control (UX design language: no Close button beside it),
        // and Esc closes through the modal stack. Focus starts on the X so Enter or Space
        // closes it from the keyboard, and goes back to whatever had it on close.
        const closeBtn = overlay.querySelector('.game-modal-close');
        const previousFocus = document.activeElement;
        let done = false;
        const register = () => registerModal(() => finish());
        let unregister = register();
        let moreBelow = null;
        const finish = () => {
            if (done) return;
            done = true;
            unregister();
            moreBelow?.destroy();
            overlay.remove();
            try { modalDialogClosed(); } catch (e) { /* a hold fault must never keep a dialog open */ }
            try { if (previousFocus && previousFocus.isConnected && previousFocus.focus) previousFocus.focus(); } catch (e) { /* best effort */ }
            resolve();
        };
        closeBtn.addEventListener('click', finish);
        // The popup's own close path (modal stack, hold release, focus restore), for a popup that is dropped
        overlay._gameDisplayClose = finish;
        // A call opening sets the popup aside: hidden and inert, out of the modal stack (Esc acts on the
        // call) and no longer a .game-confirm-overlay (holds, the bark lanes and the focus trap ignore
        // it), with its text and state kept. _gameDisplayRestore puts it back when the call ends.
        overlay._gameDisplayAside = () => {
            if (done || overlay.hasAttribute('data-call-aside')) return false;
            unregister();
            overlay.classList.remove('game-confirm-overlay');
            overlay.setAttribute('data-call-aside', '');
            overlay.setAttribute('inert', '');
            overlay.setAttribute('aria-hidden', 'true');
            overlay.style.display = 'none';
            try { modalDialogClosed(); } catch (e) { /* a hold fault must never break the call */ }
            relayoutLanes();   // a class change the lanes' observer does not see
            return true;
        };
        overlay._gameDisplayRestore = () => {
            if (done || !overlay.hasAttribute('data-call-aside')) return false;
            overlay.removeAttribute('data-call-aside');
            overlay.removeAttribute('inert');
            overlay.removeAttribute('aria-hidden');
            overlay.style.display = '';
            // It opens again now: a warning raised during the call was up before it, so must not cover it
            // (hud-lanes.js; its observer stamps added nodes only, so the stamp is set here)
            overlay._hudOpenedAt = Date.now();
            overlay.classList.add('game-confirm-overlay');
            unregister = register();
            try { modalDialogOpened(); } catch (e) { /* a hold fault must never break the dialog */ }
            relayoutLanes();
            try { closeBtn.focus(); } catch (e) { /* best effort */ }
            return true;
        };
        document.body.appendChild(overlay);
        // A long coded string gets a Copy button (utils/note-markdown.js, published by main.js), before
        // the cue below adds its own line
        try { window.wireCodedCopy?.(overlay.querySelector('.game-display-body')); } catch (e) { /* the text still reads */ }
        // Phone screens: "MORE BELOW" while text lies under the fold (utils/scroll-cue.js, published by
        // main.js, so this module takes no import). Notice paper draws its own cue (notifications.css).
        if (!overlay.querySelector('.game-display-dialog').matches('.notice-paper, .notice-aged')) {
            moreBelow = window.attachMoreBelowCue?.(overlay.querySelector('.game-display-body'));
        }
        window.displayPopupKeys?.(overlay, finish);   // Tab and Enter (ui/popup-keys.js)
        try { modalDialogOpened(); } catch (e) { /* a hold fault must never break the dialog */ }
        try { closeBtn.focus(); } catch (e) { /* best effort */ }
    }).then(settle);
    return shownPromise;
}

// Show an in-game confirmation modal. Returns a Promise that resolves true (confirm) or false (cancel).
// By default no close X: the two named buttons answer it, and Esc picks the cancel choice (options.closeX below swaps in one named button plus the X). Callers name both
// buttons for what they do ("Switch off" and "Leave it"), never a bare Confirm or Cancel.
// The message and both button labels are plain text (textContent) by default, newlines kept, so
// author-written scenario text (an interactionWarning, a confirm action's text) is never markup.
// options.html === true: all three were built as HTML on purpose, author text already escaped.
// options.plainText is accepted and changes nothing.
// options.closeX === true: the confirm carries one named button (confirmLabel) and the corner X
// is the way out (resolves false); cancelLabel is ignored. For a confirm whose only other
// answer is "never mind", so the dialog follows the one-X rule (sis02 blind playtest m8).
// options.safeFirst === true: the cancel (safe) button is placed first, before the confirm button
// (the deduction first-punch confirm, "Not yet" first; lodge plan §8.1). Focus is on it either way.
// options.dismissable === true: both named buttons plus a corner X, and a tap on the dimmed backdrop; the X,
// the backdrop and Esc all resolve false, the same as the cancel button (the quest hand-over warning, B2).
// options.armMs: for this long after opening, clicks (and so Enter/Space) on the buttons, the X and the
// backdrop do nothing, so a tap already on its way cannot answer it. Esc still cancels. Default 0.
// options.signal (an AbortSignal): the thing that asked has gone (the quest hand-over's chat closed). An abort
// closes the dialog and resolves null, which is no answer: neither yes nor no. Already aborted, it never opens.
export function gameConfirm(message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', options = {}) {
    const signal = options && options.signal;
    if (signal && signal.aborted) return Promise.resolve(null);
    return new Promise(resolve => {
        const plainText = !(options && options.html === true);
        const closeX = plainText && !!(options && options.closeX === true);
        const dismissable = plainText && !closeX && !!(options && options.dismissable === true);
        const overlay = document.createElement('div');
        overlay.className = 'game-confirm-overlay';
        if (plainText) {
            overlay.innerHTML = closeX ? `
            <div class="game-confirm-dialog game-confirm-scroll game-confirm-has-x">
                <button type="button" class="game-modal-close" aria-label="Close">&times;</button>
                <div class="game-confirm-message" style="white-space: pre-wrap;"></div>
                <div class="game-confirm-buttons">
                    <button class="game-confirm-btn game-confirm-ok"></button>
                </div>
            </div>` : `
            <div class="game-confirm-dialog game-confirm-scroll${dismissable ? ' game-confirm-has-x' : ''}">${dismissable ? `
                <button type="button" class="game-modal-close" aria-label="Close">&times;</button>` : ''}
                <div class="game-confirm-message" style="white-space: pre-wrap;"></div>
                <div class="game-confirm-buttons">
                    <button class="game-confirm-btn game-confirm-ok"></button>
                    <button class="game-confirm-btn game-confirm-cancel"></button>
                </div>
            </div>`;
            // Author text in, plain text out: textContent, never innerHTML.
            overlay.querySelector('.game-confirm-message').textContent = displayDashes(message);
            overlay.querySelector('.game-confirm-ok').textContent = confirmLabel;
            const cancelEl = overlay.querySelector('.game-confirm-cancel');
            if (cancelEl) cancelEl.textContent = cancelLabel;
            if (cancelEl && options && options.safeFirst === true) cancelEl.parentNode.insertBefore(cancelEl, cancelEl.parentNode.firstChild);
        } else {
            overlay.innerHTML = `
            <div class="game-confirm-dialog game-confirm-scroll">
                <div class="game-confirm-message">${displayDashes(message).replace(/\n/g, '<br>')}</div>
                <div class="game-confirm-buttons">
                    <button class="game-confirm-btn game-confirm-ok">${confirmLabel}</button>
                    <button class="game-confirm-btn game-confirm-cancel">${cancelLabel}</button>
                </div>
            </div>`;
        }

        // No X unless options.closeX (UX q99): the two named buttons answer it, or with closeX
        // the one named button plus the X (the X is then the cancel control). Esc means the
        // cancel choice (resolve false), the safe one.
        const okBtn = overlay.querySelector('.game-confirm-ok');
        const cancelBtn = overlay.querySelector(closeX ? '.game-modal-close' : '.game-confirm-cancel') || okBtn;
        const previousFocus = document.activeElement;
        let done = false;
        // Keys already down when the dialog opened (an arrow the player was walking with):
        // their keydowns are swallowed until the key comes up, so a held arrow can't move
        // focus to the yes button (UX slice 16 R2 M1).
        const staleKeys = new Set(heldKeys);
        const onKeyUp = (e) => { staleKeys.delete(e.key); };
        let unregister = () => {};
        const armMs = Number(options && options.armMs) || 0;
        const openedAt = Date.now();
        const tooSoon = () => Date.now() - openedAt < armMs;
        const finish = (result) => {
            if (done) return;
            done = true;
            openConfirms--;
            countText(message, -1);
            // Stamp the close, as the minigame manager does: a second press of a double tap on a
            // button must not act on the world under the dialog (core/world-click-guard.js)
            globalThis.__minigameClosedAt = (typeof performance !== 'undefined' ? performance.now() : Date.now());
            if (typeof window.removeEventListener === 'function') window.removeEventListener('keyup', onKeyUp, true);
            unregister();
            overlay.remove();
            try { modalDialogClosed(); } catch (e) { /* a hold fault must never break the dialog */ }
            // Give focus back to whatever had it (the game canvas, a minigame field).
            try { if (previousFocus && previousFocus.isConnected && previousFocus.focus) previousFocus.focus(); } catch (e) { /* best effort */ }
            resolve(result);
        };

        const press = (result) => { if (!tooSoon()) finish(result); };
        okBtn.addEventListener('click', () => press(true));
        cancelBtn.addEventListener('click', () => press(false));
        if (dismissable) {
            overlay.querySelector('.game-modal-close')?.addEventListener('click', () => press(false));
            // A tap on the dimmed backdrop itself (never one inside the dialog) closes it as the safe choice
            overlay.addEventListener('click', (e) => { if (e.target === overlay) press(false); });
        }

        // Keyboard (UX slice 16 R1 m10): Enter or Space presses the focused button, Tab and the
        // arrows move between the two, and none of these keys reach the game underneath.
        // A repeat (a held key) or a key held since before the dialog opened does nothing: a
        // held arrow flipped focus on every repeat and left it on yes (R2 M1).
        overlay.addEventListener('keydown', (e) => {
            const key = e.key;
            if (e.repeat || staleKeys.has(key)) {
                if (key === 'Enter' || key === ' ' || key === 'Tab' || String(key).startsWith('Arrow')) {
                    e.preventDefault();
                    e.stopPropagation();
                }
                return;
            }
            if (key === 'Enter' || key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                if (!e.repeat && (e.target === okBtn || e.target === cancelBtn)) e.target.click();
            } else if (key === 'Tab' || key === 'ArrowLeft' || key === 'ArrowRight' ||
                       key === 'ArrowUp' || key === 'ArrowDown') {
                e.preventDefault();
                e.stopPropagation();
                (document.activeElement === okBtn ? cancelBtn : okBtn).focus();
            }
        });

        // A click on the dimmed backdrop keeps focus on the buttons (R2 m2): without this the
        // click moved focus to body, Enter did nothing and Tab walked the HUD.
        overlay.addEventListener('mousedown', (e) => {
            if (!e.target.closest || !e.target.closest('.game-confirm-btn')) e.preventDefault();
        });
        if (typeof window.addEventListener === 'function') window.addEventListener('keyup', onKeyUp, true);

        // Count and register only once the dialog is wired, so a throw while building it
        // can't leave the open count stuck (R2 m3).
        unregister = registerModal(() => finish(false));
        if (signal && typeof signal.addEventListener === 'function') {
            const onAbort = () => finish(null);
            signal.addEventListener('abort', onAbort, { once: true });
            const dropFromStack = unregister;
            unregister = () => { signal.removeEventListener?.('abort', onAbort); dropFromStack(); };
        }
        openConfirms++;
        countText(message, 1);
        document.body.appendChild(overlay);
        try { modalDialogOpened(); } catch (e) { /* a hold fault must never break the dialog */ }
        // Focus the safe choice, so a stray Enter or Space never says yes. preventScroll: on a short screen the
        // whole card scrolls (notifications.css), and focusing a button below the fold would open it scrolled
        // past the start of the message.
        try { cancelBtn.focus({ preventScroll: true }); } catch (e) { /* best effort */ }
    });
}

// How many gameConfirm dialogs are open. The interaction warning and confirm_action read it
// (window.gameConfirmOpen) so a second copy of a confirm never opens over the first.
// gameConfirmOpen(text) asks whether a confirm with that exact message is open, so
// confirm_action drops only a second copy of the same confirm, not a different one (R2 m3).
let openConfirms = 0;
const openTexts = new Map();
function countText(message, delta) {
    const key = String(message);
    const n = (openTexts.get(key) || 0) + delta;
    if (n > 0) openTexts.set(key, n); else openTexts.delete(key);
}
export function gameConfirmOpen(text) {
    if (text === undefined) return openConfirms > 0;
    return openTexts.has(String(text));
}

// Keys down right now, for the confirm's held-key guard. Capture phase on window, so a
// handler that stops propagation can't hide a key; a blur forgets them all (the keyup goes
// to another window).
const heldKeys = new Set();
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', (e) => { if (e.key) heldKeys.add(e.key); }, true);
    window.addEventListener('keyup', (e) => { heldKeys.delete(e.key); }, true);
    window.addEventListener('blur', () => heldKeys.clear());
}

// The bark lane (npc-barks.js) reads the count of timed toasts on screen through this
window.shownToastCount = () => shownToasts(document.getElementById('notification-container')).length;

// Export for global access
window.showNotification = showNotification;
window.removeNotification = removeNotification;
window.refreshToastHover = refreshToastHover;
window.gameAlert = gameAlert;
window.asToastReplay = asReplay;
window.gameDisplay = gameDisplay;
window.gameConfirm = gameConfirm;
window.gameConfirmOpen = gameConfirmOpen;