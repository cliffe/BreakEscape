// Container Minigame
import { MinigameScene } from '../framework/base-minigame.js';
import { addToInventory, removeFromInventory, inventoryImageKey } from '../../systems/inventory.js';
import { containerImageUrl, containerImageChain, onContainerImageError, containerImageHtml, takeStandIn, SHARE_ICON, shareLabelParts, desktopNames, fitWholeScale, objectIconUrl, onIconError, HELPDESK_FORM_TYPE } from './container-item-image.js';
import { makeDraggable } from '../../utils/helpers.js';
import { displayDashes } from '../../utils/display-dashes.js';
import { resolveObjectField } from '../../utils/conditional-text.js';
import { escapeHtml } from '../../utils/escape-html.js';
import { escapeHtmlKeepWords } from '../../utils/escape-html.js';
import { readWaitsForOpen, setPendingRead } from '../../utils/read-action.js';
import { isBagType, mentionsComputer, computerDevice } from '../../utils/computer-keywords.js';
import { mountPcMonitor, bindPcWindowCloses, cssZoomOf, postitNotebookEntry, pcPostitButtonHtml, addPostitInPlace } from '../../utils/pc-monitor.js';
import { RELAY_FOLDER_UNAVAILABLE_TEXT, sessionEndedMessage, notRespondingMessage, unreachableMessage, tokenExpiredMessage, remoteViewLine } from '../../utils/remote-host-text.js';
import { createBoltCanvas } from '../../utils/compromise-bolt.js';
import { handedNoteWording } from '../../utils/note-read-on-open.js';
import { syncBeforeFetch } from '../../utils/sync-before-fetch.js';
import { applyContainerItemRead } from '../../utils/container-read.js';
import { desktopRouteQuery, containerAnswerUrl } from '../../utils/desktop-answer.js';
import { MORE_BELOW_TEXT } from '../../utils/more-below.js';
import { scrollOnWhenTapped } from '../../utils/scroll-cue.js';
import { mountCachedAccountsPanel } from './cached-accounts-panel.js';
import { mountPcTaskbar, pcTaskbarModel, credentialSessionLine, credentialLineHtml, refreshTokenLines, titleCredentialLabels, lockSupported, lockPcSession, rememberDesktop, rememberedDesktop, findPcData, RELAY_HEADER_TEXT, RELAY_NO_SHARES_TEXT, RELAY_DISCONNECTED_TEXT, relayAccountText } from '../../utils/pc-taskbar.js';



/**
 * The route a folder under a sign-in PC names (keyring K3c, K2 m4): relay=1 for a relay
 * session, foothold= for a remote one, nothing at the keyboard (no-route folder opens under
 * a foothold session keep today's rule on the server). pcId is the folder's source PC.
 */
export function folderRouteQuery(pcId, sessions = (typeof window !== 'undefined' ? window.pcSessions : null)) {
    if (!pcId) return '';
    const s = sessions?.get?.(pcId);
    if (!s) return '';
    if (s.relay === true) return '?relay=1';
    if (s.remote === true && s.footholdId) return `?foothold=${encodeURIComponent(s.footholdId)}`;
    // K4: a folder under a desktop reached from another PC names that PC
    if (s.remote === true && s.fromPcId) return `?from=${encodeURIComponent(s.fromPcId)}`;
    return '';
}

/** "{displayName} ended the remote assist.", from pc-sessions.js (K3c, 8.3). */
function relayEndedText(displayName) {
    const line = typeof window !== 'undefined' ? window.pcSessions?.relayEndedLine?.(displayName) : null;
    return line || 'Signed out';
}

/**
 * A relay desktop's header block (K3c, 8.3): "Remote assist session", the account in the claim
 * bar's form, one Disconnect in place of Switch user and Sign out, no link line, and the line
 * where share folders would be.
 */
export function relayAccountBarHtml(session = {}) {
    const name = session.displayName || session.username;
    return `
                    <div class="desktop-remote-line">${escapeHtml(RELAY_HEADER_TEXT)}</div>
                    <div class="desktop-account-bar">
                        <span class="desktop-account-name">Using ${escapeHtml(displayDashes(name || 'the account holder'))}'s session${session.username ? ` (${escapeHtml(session.username)})` : ''}</span>
                        <span class="desktop-account-actions">
                            <button type="button" class="minigame-button desktop-account-btn" id="desktop-disconnect">Disconnect</button>
                        </span>
                    </div>
                    <div class="desktop-claim-line desktop-relay-noshares">${escapeHtml(RELAY_NO_SHARES_TEXT)}</div>`;
}

/**
 * The line a claimed session's desktop shows above the account bar (UX access R1 finding 5):
 * the player is on someone else's open screen, and it ends without warning. An owner claim
 * ends when the owner comes back to the desk; a guest claim (a screen a borrowing colleague
 * left open, 9.2 H) ends when the screen locks itself. Null for any other session.
 */
export function claimLineText(session) {
    if (!session || session.via !== 'claim') return null;
    const name = session.displayName || session.username || 'someone';
    return session.guest
        ? `You're on the screen ${name} left open. It ends when the screen locks.`
        : `You're on ${name}'s open screen. It ends when they come back or the screen locks.`;
}

/**
 * The choices a takeable file on a sign-in desktop offers (access model 5.1): Open,
 * Copy to inventory, Move to inventory, Cancel; only Open (and Cancel) once it is held.
 * `"transfer": "copy" | "move" | "both"` (default both) restricts the two takes.
 */
export function transferChoices(item, held, { connect = false } = {}) {
    // K4: a saved connection on a desktop also offers Connect (it takes the file first if not held)
    if (held) return connect ? ['open', 'connect', 'cancel'] : ['open', 'cancel'];
    const transfer = ['copy', 'move', 'both'].includes(item?.transfer) ? item.transfer : 'both';
    const out = ['open'];
    if (connect) out.push('connect');
    if (transfer !== 'move') out.push('copy');
    if (transfer !== 'copy') out.push('move');
    out.push('cancel');
    return out;
}

/**
 * True when a container lockable is one of the network screens (slice 9.3a, 4.3): a
 * remote desktop (scenarioData.remote), a share opened from the network view
 * (scenarioData.networkShare, or a folder in one: sourceResourceId), a mapped share on a
 * remote desktop, or a folder opened from a remote session's desktop. A reader opened from
 * one of these reopens it when it closes (text-file-minigame.js cleanup).
 */
export function isNetworkScreenContainer(item) {
    if (!item || typeof item !== 'object') return false;
    const data = item.scenarioData || {};
    if (data.remote && data.remote.footholdId) return true;
    if (data.networkShare && data.networkShare.footholdId) return true;
    if (item.sourceResourceId && !item.sourcePcId) return true;
    if (item.parentLockable) return isNetworkScreenContainer(item.parentLockable);
    const pcId = item.sourcePcId;
    // A session reached from another desktop (K4) has no foothold and is no network screen
    const s = pcId && typeof window !== 'undefined' ? window.pcSessions?.get?.(pcId) : null;
    return !!(s?.remote === true && s.footholdId);
}
if (typeof window !== 'undefined') window.isNetworkScreenContainer = isNetworkScreenContainer;

/**
 * What the world looked like when a reader (text file, notes) closed and armed its
 * return to the container: the time and the player's room.
 */
export function containerReturnArm() {
    const w = typeof window !== 'undefined' ? window : {};
    return { at: Date.now(), room: w.currentPlayerRoom || '' };
}

/**
 * Why a reader's return to its container must not happen, or null when it may (lab UX
 * review M1). The reader closed some way other than the player's own Close, Cancel or
 * Esc (a hit, the knockout screen, a conversation starting: `ownClose` false); the player
 * is knocked out or was hit since the reader closed; something else has opened; or the
 * player is in another room now.
 * @param {{at:number, room:string}} arm - containerReturnArm() at the close
 * @param {boolean} ownClose - the player closed the reader, or it finished on its own
 */
export function containerReturnBlocked(arm, ownClose = true) {
    const w = typeof window !== 'undefined' ? window : {};
    if (!ownClose) return 'not_own_close';
    try { if (w.playerIsKnockedOut?.()) return 'knocked_out'; } catch (e) { /* no health system */ }
    if (w.minigameClosedByDamage?.()) return 'hit';
    const hitAt = w.lastPlayerHitAtWall?.();
    if (arm && Number.isFinite(hitAt) && hitAt >= arm.at) return 'hit';
    if (w.MinigameFramework?.currentMinigame) return 'busy';
    if (arm && (w.currentPlayerRoom || '') !== arm.room) return 'room_changed';
    return null;
}
if (typeof window !== 'undefined') {
    window.containerReturnArm = containerReturnArm;
    window.containerReturnBlocked = containerReturnBlocked;
}

/**
 * Which network screen a container is, for networkLinks.landed (4.3): 'desktop' for a remote
 * desktop or anything opened below one, 'share' for a share opened from the view or anything
 * opened below it, null for any other container.
 */
export function networkScreenKind(item) {
    if (!item || typeof item !== 'object') return null;
    const data = item.scenarioData || {};
    if (data.remote && data.remote.footholdId) return 'desktop';
    if (data.networkShare && data.networkShare.footholdId) return 'share';
    if (item.parentLockable) return networkScreenKind(item.parentLockable);
    if (item.sourceResourceId && !item.sourcePcId) return 'share';
    const pcId = item.sourcePcId;
    const s = pcId && typeof window !== 'undefined' ? window.pcSessions?.get?.(pcId) : null;
    return s?.remote === true && s.footholdId ? 'desktop' : null;
}
// The text-file reader's bezel X (UI PC 2, E08) lands a network trip with this, without
// importing this module
if (typeof window !== 'undefined') window.networkScreenKind = networkScreenKind;

// Set when a relay folder 403 closes the folder; the reopened relay desktop reads and clears it
let pendingRelayFolderNote = null;
// The same for a folder under a foothold or `from` desktop: the reopened desktop says its own
// line on a refusal, so the folder's line waits for it to answer 200
let pendingRouteFolderNote = null;
const FOLDER_LOCKED_TEXT = 'Container is locked';

/**
 * A remote session reached through a link or filed in the capture log (findings 34): drop the
 * observations' "Open it from the capture log." sentence, as it is open now. Any other sentence,
 * an instruction to open something else included, stays.
 */
export function openSessionObservations(text) {
    if (typeof text !== 'string' || !text) return text || '';
    const sentences = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
    return sentences.filter((s) => !/^\s*open (it|this|them) (from|in) the capture log\s*[.!?]*\s*$/i.test(s)).join('').trim();
}

/**
 * A session's title cut short by a small screen ("Remote session: drop b...") is hidden: the
 * taskbar names the session in full and the line under the bezel says what it is (review c).
 * Checked again as the frame resizes and once the pixel font has loaded. Returns the resize
 * observer (null without one) for the screen to disconnect.
 */
export function hideCutSessionName(root) {
    const nameEl = root?.querySelector?.('.pc-monitor-name');
    if (!nameEl) return null;
    const check = () => root.classList.toggle('pc-monitor-name-cut', nameEl.scrollWidth > nameEl.clientWidth + 1);
    check();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(check) : null;
    observer?.observe(nameEl);
    document.fonts?.ready?.then?.(check);
    return observer;
}

// The keyboard refusal at a switched-off PC (user decision q72), if the server sends no text
export const PC_OFF_TEXT = 'This PC is off.';

/**
 * Does a sign-in PC's object-level `offWhen` hold on these globals? The same reading as
 * unlock-system.js pcSwitchedOff and the server's host_service_off? (a global name, or
 * { name: value } all to match). Kept here so this module imports nothing more.
 */
export function offWhenHolds(pcData, globals = (typeof window !== 'undefined' && window.gameState?.globalVariables) || {}) {
    const cond = pcData?.offWhen;
    if (cond === undefined || cond === null || cond === false || cond === '') return false;
    const g = globals || {};
    if (typeof cond === 'string') return !!g[cond];
    if (typeof cond === 'object') {
        // An empty object is "no condition" (matches Ruby off_when_present?), so it never holds.
        const pairs = Object.entries(cond);
        return pairs.length > 0 && pairs.every(([name, value]) => g[name] === value);
    }
    return false;
}

/** The globals an offWhen reads, for the global_variable_changed listeners. */
export function offWhenGlobals(pcData) {
    const cond = pcData?.offWhen;
    if (typeof cond === 'string' && cond) return [cond];
    if (cond && typeof cond === 'object') return Object.keys(cond);
    return [];
}

/**
 * The way back from a hand-over to something that is neither a reader nor a container
 * (slice 9.3a, 4.3): a lock screen (a PIN pad, a password, a key or a lockpick), a key
 * alert, a lockout, a phone or a workstation opened from a network screen. Such a screen
 * reports `item` (no landing) and nothing else would bring the player back, so the network
 * screen arms one return, like the capture log's armReturn. It is spent when:
 *   - a container opens (init: a locked folder that opened after its lock, or the screen
 *     itself reopened by a reader), with nothing to do;
 *   - a minigame ends without success and, one tick later, none is open: the network screen
 *     reopens (a cancelled PIN pad, a lockout, a closed phone);
 *   - a minigame ends with success and nothing has opened NETWORK_RETURN_GRACE_MS later
 *     (an unlock opens its folder after a server answer and a short delay; a workstation
 *     closed with success opens nothing): the network screen reopens;
 *   - the hand-over opened nothing at all (a key-locked folder without the key: an alert):
 *     the screen reopens one tick later.
 * A minigame that ends while another is open (a key pad handing over to a lockpick) leaves
 * it armed. Reopening clears pendingContainerReturn when it is still this hand-over's.
 */
export const NETWORK_RETURN_GRACE_MS = 2500;
// A folder opened from a plain local desktop carries its way back with it (the opener sprite's
// desktopBackFrom), so no fixed wait decides whether it opened: the opener says when it has
// settled (onOpenSettled: refused, failed or nothing to show) and the desktop returns at once.
// This is only the net for a silent failure (a verify that never answers).
export const NETWORK_RETURN_SAFETY_MS = 15000;
let networkReturn = null; // { handler, dispatcher, state, timer }

export function disarmNetworkReturn() {
    if (!networkReturn) return;
    const { handler, dispatcher, timer } = networkReturn;
    networkReturn = null;
    if (timer) clearTimeout(timer);
    dispatcher?.off?.('minigame_completed', handler);
    dispatcher?.off?.('minigame_failed', handler);
}

export function networkReturnArmed() {
    return !!networkReturn;
}

function reopenNetworkScreen(state) {
    disarmNetworkReturn();
    if (window.pendingContainerReturn === state) window.pendingContainerReturn = null;
    // The X of an app opened from the laptop closes the laptop too
    if (state.laptopApp === true && window.laptopHome?.closingLaptop?.()) return false;
    if (window.MinigameFramework?.currentMinigame) return false;
    if (typeof window.startContainerMinigame !== 'function') return false;
    if (state.roomReturn === true) {
        // A room container (a safe, a briefcase) keeps its own layout and the player's place in it
        window.startContainerMinigame(state.containerItem, null, !!state.isTakeable, null, null, {
            fromReturn: true, focusReturn: state.focusReturn || null, slotReturn: state.slotReturn || null,
            scrollTop: state.scrollTop || 0, desktopBack: state.desktopBack || null
        });
        return true;
    }
    window.startContainerMinigame(state.containerItem, null, !!state.isTakeable, true,
        ...(state.laptopNotice ? [null, { laptopNotice: state.laptopNotice }] : []));
    return true;
}

// The reader screens spend pendingContainerReturn on their own close (returnToContainerAfterNotes)
const READER_MINIGAMES = new Set(['NotesMinigame', 'TextFileMinigame']);

/** Drop a room hand-off's return: nothing reopens, and no later close can spend it. */
function dropRoomReturn(state) {
    disarmNetworkReturn();
    if (window.pendingContainerReturn === state) window.pendingContainerReturn = null;
}

// Further than this from where the item was clicked, the player has walked off (about a tile and a half)
const ROOM_RETURN_WALKED_PX = 48;

// The room containers a nested container (a briefcase in a safe) was opened from, with that
// container's own way back: the nested one's close reopens it in its room layout, not a desktop's
const roomBacks = new WeakMap();
// A desktop's scroll position, kept while a file from it is open
const desktopScrolls = new WeakMap();

/** Whether a minigame is the room hand-off's own screen (its lock screen, or its item's reader). */
function ownsHandOff(mg, state) {
    const sprite = state?.handOffSprite;
    const p = mg?.params;
    return !!sprite && !!p && (p.lockable === sprite || p.sprite === sprite || p.item === sprite || p.rfidLockTarget === sprite);
}

/**
 * Whether a room hand-off's return must not happen now (containerReturnBlocked since the click:
 * a hit, the knockout screen, a room change, something else open), or null. `ownScreen`: the
 * open minigame is the hand-off's own lock screen (a key pad handed to a lockpick), which keeps it.
 */
function roomReturnBlocked(state) {
    const cur = window.MinigameFramework?.currentMinigame;
    if (cur && ownsHandOff(cur, state)) return 'own_screen';
    // A slow or missing server answer: the player has walked off since the click
    const p = window.player;
    if (p && state.from && Math.hypot(p.x - state.from.x, p.y - state.from.y) > ROOM_RETURN_WALKED_PX) return 'walked_off';
    if (typeof window.isInteractionMenuOpen === 'function' && window.isInteractionMenuOpen()) return 'busy';
    // A dialog is up (one already open at the click, or an alert): never reopen under it
    if ((window.openModalCount?.() || 0) > 0) return 'busy';
    return containerReturnBlocked(state.arm || null, true);
}

/**
 * An armed room hand-off sees a minigame end. Only the hand-off's own screen counts: anything
 * else ending (a conversation that displaced the pad, an unrelated object) drops the return, so
 * it can never fire later. The player's own close, and a pad that locked itself out, come back;
 * a forced close (a hit, a knockout) does not.
 */
function roomHandOffEnded(state, data) {
    const cur = window.MinigameFramework?.currentMinigame;
    if (!ownsHandOff(cur, state)) { dropRoomReturn(state); return; }
    // The item's own reader (a warning passed): its close returns through pendingContainerReturn
    if (READER_MINIGAMES.has(data?.minigameName)) { disarmNetworkReturn(); return; }
    const success = data?.success === true;
    networkReturn.lastSuccess = success;
    if (!success && cur.closedByPlayer !== true && cur.gameResult?.maxAttemptsReached !== true) {
        dropRoomReturn(state);
        return;
    }
    // A nested container opens after a short delay and its init spends the return; the opener's
    // onOpenSettled says at once when it did not; the long net only gives up a silent failure.
    // Anything else (a note after its PIN) is unlocked by the time a 0 ms check runs.
    scheduleNetworkReturnCheck(success && state.opensAsContainer === true ? NETWORK_RETURN_SAFETY_MS : 0);
}

/**
 * A room hand-off whose item has opened up since the click (a correct PIN, a warning passed): open
 * the item now, once, with the return still pending, so its own close comes back. False when it
 * still waits, was opened already, or the screen that ended was no success.
 */
function openHandOffItem(mine) {
    const state = mine.state;
    const sprite = state.handOffSprite;
    if (!sprite || state.itemReopened || mine.lastSuccess !== true) return false;
    const data = sprite.scenarioData || {};
    if (readWaitsForOpen(data) || state.opensAsContainer === true) return false;
    if (typeof window.handleObjectInteraction !== 'function') return false;
    state.itemReopened = true;
    // A reader spends the pending return itself. A phone's screen is not the hand-off's own, so
    // closing it leaves the player in the room
    const reader = data.type === 'text_file' || (/^notes\d*$/.test(data.type || '') && !!data.readable);
    if (reader) disarmNetworkReturn();
    window.handleObjectInteraction(sprite);
    return true;
}

/** Check the armed return after `ms`: reopen the network screen if nothing is open by then. */
function scheduleNetworkReturnCheck(ms) {
    const mine = networkReturn;
    if (!mine) return;
    if (mine.timer) clearTimeout(mine.timer);
    mine.timer = setTimeout(() => {
        if (networkReturn !== mine) return;
        mine.timer = null;
        // The handed-over item is still fetching its clue's text (interactions.js): its reader is to come
        if (window.readerClaimPending?.()) { scheduleNetworkReturnCheck(Math.max(ms, 100)); return; }
        if (mine.state.roomReturn === true) {
            const why = roomReturnBlocked(mine.state);
            if (why === 'own_screen') return; // stays armed
            if (why) { dropRoomReturn(mine.state); return; }
            if (openHandOffItem(mine)) return;
            // The long net ran out with no word from the opener: give up rather than spring it late
            if (ms >= NETWORK_RETURN_SAFETY_MS) { dropRoomReturn(mine.state); return; }
            // A success whose unlock answers after the screen closed (a key, a server round
            // trip): one grace for the item to open before the container comes back
            const sprite = mine.state.handOffSprite;
            if (mine.lastSuccess === true && !mine.state.waitedForOpen && sprite
                && readWaitsForOpen(sprite.scenarioData || {})) {
                mine.state.waitedForOpen = true;
                scheduleNetworkReturnCheck(NETWORK_RETURN_GRACE_MS);
                return;
            }
            reopenNetworkScreen(mine.state);
            return;
        }
        if (window.MinigameFramework?.currentMinigame) return; // stays armed
        if (typeof window.isInteractionMenuOpen === 'function' && window.isInteractionMenuOpen()) return;
        reopenNetworkScreen(mine.state);
    }, ms);
}

/**
 * The opener's "settled" call for a room hand-off (a declined warning, a refused or failed open,
 * a lock refused during a fight): one check at once. It may come late (after a server round trip)
 * or twice: only the first, while this hand-off's return is still armed, does anything.
 */
function settleRoomHandOff(state) {
    if (!networkReturn || networkReturn.state !== state) return;
    networkReturn.lastSuccess = false;
    scheduleNetworkReturnCheck(0);
}

/**
 * Arm the return for an item handed off from a room container (owner) that waits (locked, or
 * behind an unanswered warning) or opens as a container itself: a cancel, a decline or a refusal
 * reopens the owner; a nested container that opens carries the owner as its way back.
 */
function armRoomHandOff(owner, state, sprite, opensAsContainer) {
    state.roomReturn = true;
    state.arm = containerReturnArm();
    state.from = window.player ? { x: window.player.x, y: window.player.y } : null;
    state.handOffSprite = sprite;
    state.opensAsContainer = opensAsContainer;
    if (state.desktopBack === undefined) state.desktopBack = owner.desktopBack || null;
    if (opensAsContainer) {
        // handleContainerInteraction hands desktopBackFrom to the nested container (interactions.js)
        sprite.desktopBackFrom = owner.containerItem;
        roomBacks.set(owner.containerItem, owner.desktopBack || null);
        desktopTakeable.set(owner.containerItem, !!owner.isTakeable);
    }
    sprite.onOpenSettled = () => settleRoomHandOff(state);
    armNetworkReturn(state, { playerCloseOnly: true });
}

/** Arm the one return for a hand-over from a network screen (state: its pendingContainerReturn). */
export function armNetworkReturn(state, { playerCloseOnly = false } = {}) {
    disarmNetworkReturn();
    if (!state?.containerItem) return;
    const dispatcher = window.eventDispatcher;
    const handler = (data) => {
        if (!networkReturn || networkReturn.handler !== handler) return;
        if (state.roomReturn === true) { roomHandOffEnded(state, data); return; }
        // playerCloseOnly (a sign-in desktop at the keyboard): the ending screen is still
        // the current minigame while it emits, so its closedByPlayer says whose close it was
        if (playerCloseOnly && data?.success !== true
            && window.MinigameFramework?.currentMinigame?.closedByPlayer !== true) {
            disarmNetworkReturn();
            if (window.pendingContainerReturn === state) window.pendingContainerReturn = null;
            return;
        }
        // The plain X of a social overlay (its requestClose sets playerCloseNoFollowUp) opens
        // nothing after it: the desktop comes back at once. Any other success, and any close
        // while a success is held, keeps the grace: a lock screen opens its folder after a server
        // answer, a mail sent may be followed by a conversation, a phone or a reward.
        const cur = window.MinigameFramework?.currentMinigame;
        const noFollowUp = playerCloseOnly && cur?.playerCloseNoFollowUp === true && cur._successPending !== true;
        // A hand-over that carries its way back (state.handedBack) waits for its opener's own
        // "settled" call, not a fixed grace; the long net is only for a silent failure
        const graceMs = state.handedBack === true ? NETWORK_RETURN_SAFETY_MS : NETWORK_RETURN_GRACE_MS;
        scheduleNetworkReturnCheck(data?.success === true && !noFollowUp ? graceMs : 0);
    };
    networkReturn = { handler, dispatcher, state, timer: null };
    if (dispatcher && typeof dispatcher.on === 'function') {
        dispatcher.on('minigame_completed', handler);
        dispatcher.on('minigame_failed', handler);
    }
}

/**
 * How often a session token's bar line is looked at against pc-sessions.js's own timer (keyring K5,
 * plan 10). refreshTokenLines rewrites only when the text changed, so a step shows within this many
 * ms of its real minute (K5 R1 m1), not a mount-relative minute later.
 */
export const TOKEN_LINE_REFRESH_MS = 10 * 1000;

const TRANSFER_LABELS = {
    open: 'Open',
    copy: 'Copy to inventory',
    move: 'Move to inventory',
    connect: 'Connect',
    cancel: 'Cancel'
};

/** The desktop's scroll cue, the network view's words (utils/more-below.js). */
export const DESKTOP_MORE_BELOW_TEXT = MORE_BELOW_TEXT;

/**
 * A share's file names are as wide as their text and centred under the file by -50%, so an
 * odd width puts the text on a half pixel (UX slice 2c R1 live check at x1). Round each
 * name's width up to an even number of pixels once it is laid out, and again when the
 * pixel font arrives.
 */

export function evenShareLabels(grid, selector = '.container-content-label') {
    if (!grid?.querySelectorAll) return;
    const even = () => {
        for (const label of grid.querySelectorAll(selector)) {
            label.style.width = '';
            const w = label.getBoundingClientRect?.().width || 0;
            const z = cssZoomOf(label);
            const local = w / z;
            if (!(local > 0)) continue;
            const target = Math.ceil(local - 1e-6) + (Math.ceil(local - 1e-6) % 2);
            if (Math.abs(target - local) > 1e-6) label.style.width = `${target}px`;
        }
    };
    even();
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(even);
    if (typeof document !== 'undefined') document.fonts?.ready?.then?.(even);
}

/**
 * Room under each item of a safe or cabinet for its whole name: the label hangs below the
 * slot, so each slot's bottom margin is the label's height plus its 6px offset and the row
 * (and the frame) is exactly as tall as the contents need. Again once the pixel font arrives.
 */
export function fitContentLabels(grid) {
    if (!grid?.querySelectorAll) return;
    const fit = () => {
        for (const slot of grid.querySelectorAll('.container-content-slot')) {
            const label = slot.querySelector('.container-content-label');
            const h = label?.offsetHeight || 0;
            slot.style.marginBottom = h > 0 ? `${h + 6}px` : '0px';
        }
    };
    fit();
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(fit);
    // Load the face itself: fonts.ready can already be resolved before GNF is requested
    if (typeof document !== 'undefined' && document.fonts?.load) document.fonts.load('16px GNF').then(fit, () => {});
}

/**
 * The element that actually scrolls a container's contents: the nearest ancestor of the
 * grid that overflows and scrolls (the framed game container or the minigame container; the
 * grid itself has no overflow). Found at run time so a layout change cannot break it.
 */
export function scrollingAncestor(el) {
    if (!el || typeof getComputedStyle !== 'function') return null;
    for (let node = el.parentElement; node; node = node.parentElement) {
        const oy = getComputedStyle(node).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && node.scrollHeight > node.clientHeight) return node;
    }
    return null;
}

/**
 * The Notepad as it stands before a note's reader opens: how many notes it holds. Compared
 * afterwards by noteWasRepeat, so "already held" is decided from what the reader actually
 * did (it adds the resolved textVariants text, not the raw item.text), not predicted.
 */
export function notepadCount() {
    const notes = window.gameState?.notes;
    return Array.isArray(notes) ? notes.length : null;
}

/**
 * Whether the reader added nothing for the taken note: the Notepad has the same count as
 * before it opened and holds a note with the item's title (addNote returned the existing
 * one). A reader that never ran (no matching note) is not a repeat, so it is announced.
 */
export function noteWasRepeat(containerState) {
    const notes = window.gameState?.notes;
    const before = containerState?.notesBefore;
    if (!Array.isArray(notes) || !Number.isFinite(before) || notes.length !== before) return false;
    const title = containerState.itemToTake?.name || 'Note';
    return notes.some(n => n && n.title === title);
}

/**
 * Whether a note read on pickup was the last thing in an ordinary container, so closing the
 * note ends in the world instead of an empty list. Desktops, shares, folders, sign-in PCs,
 * NPC containers and takeable containers (the Take Container button) keep their own return.
 */
export function lastNoteClosesToWorld(containerState) {
    if (!containerState || !(containerState.itemToTake || containerState.takenAtOpen)) return false;
    if (!Array.isArray(containerState.contents) || containerState.contents.length !== 0) return false;
    const ci = containerState.containerItem;
    return !containerState.npcOptions
        && !containerState.desktopBack
        && !containerState.isTakeable
        && !isNetworkScreenContainer(ci)
        && ci?.scenarioData?.lockType !== 'login'
        && !shouldUseDesktopModeForContainer(ci)
        && !ci?.parentLockable
        && !ci?.sourcePcId
        && !ci?.scenarioData?.networkShare;
}

if (typeof window !== 'undefined') window.lastNoteClosesToWorld = lastNoteClosesToWorld;

/**
 * Whether a click on this item would open it in the notes reader and nothing else: a notes-family
 * item with text that is not locked (a lock runs its own flow) and not shown in the game display.
 * Kept and filed notes count, they open in the same reader.
 */
export function isPageableNote(item) {
    return !!item && /^notes\d*$/.test(item.type) && !!item.readable
        && typeof item.text === 'string' && item.text !== ''
        && item.locked !== true && item.readDisplay !== 'gameDisplay';
}

/**
 * Whether a click on this item would open it in the text-file reader and nothing else: a
 * text_file with text (variants resolved) that is not locked, not shown in the game display,
 * not withheld by an NPC give-gate and not a minigame object.
 */
export function isPageableFile(item) {
    const text = item ? resolveObjectField(item, 'text', null) : null;
    return !!item && item.type === 'text_file' && typeof text === 'string' && text !== ''
        && item.locked !== true && item.readDisplay !== 'gameDisplay'
        && item.textWithheld !== true && !item.minigameId;
}

// The read moved to utils/container-read.js (the console's session shell applies it too); exported here as before
export { applyContainerItemRead };

/** A note or a file that pages. */
export function isPageableItem(item) {
    return isPageableNote(item) || isPageableFile(item);
}

// The title of the toast for a file taken as it opened (a note's is "Note Added")
const FILE_NOTICE_TITLE = 'Item Added';

/** A stable key for a note in a paging session: its id, else type, name and place among its twins. */
export function pagerKey(item, ordinal) {
    return item.id || `${item.type}:${item.name}:${ordinal}`;
}

/**
 * The paging session for a click on `item`: the pageable notes this container lists now, in
 * display order. Null when the clicked item is not pageable or fewer than two are.
 */
export function startPagerSession(contents, item, owner) {
    if (!isPageableItem(item)) return null;
    const seen = new Map();
    const entries = [];
    for (const it of contents || []) {
        const twin = `${it.type}:${it.name}`;
        const ordinal = seen.get(twin) || 0;
        seen.set(twin, ordinal + 1);
        if (!isPageableItem(it)) continue;
        const isFile = it.type === 'text_file';
        entries.push({
            key: pagerKey(it, ordinal), item: it, name: it.name,
            text: isFile ? resolveObjectField(it, 'text', '') : it.text,
            observations: isFile ? String(resolveObjectField(it, 'observations', '') || '') : '',
            kind: isFile ? 'file' : 'note', takeable: isFile ? it.takeable === true : undefined,
            kept: !isFile && (it.addToNotes === false || !!it.storeIn), read: false
        });
    }
    if (entries.length < 2 || !entries.some(e => e.item === item)) return null;
    return {
        owner, containerName: owner?.containerItem?.scenarioData?.name || owner?.params?.title || 'container',
        entries, scrollTop: 0, focusReturn: null, slotReturn: null
    };
}

/**
 * Whether a container's notes may page. Network screens, share folders, sign-in desktops and
 * folders that came from a PC or share keep today's behaviour: their returns go through session
 * and server checks that paging must not skip or repeat.
 */
export function pagerAllowed(cm) {
    if (!cm) return false;
    if (cm.mode === 'npc') return true;
    const ci = cm.containerItem;
    return !isNetworkScreenContainer(ci) && !cm.shareFolder && !cm.loginPcId
        && !cm.sourcePcId && !cm.sourceResourceId && !ci?.sourcePcId && !ci?.sourceResourceId;
}

/**
 * The entry to open next when the reader asked for one (pageTo): only for a reopen that is
 * allowed, an unread entry that the container still lists and that still pages. Otherwise null,
 * and the return runs as an ordinary one.
 */
export function pagerHandoff(containerState, reopen) {
    if (!reopen || !containerState?.pageTo) return null;
    const session = containerState.pager?.session;
    if (!session?.owner) return null;
    const entry = session.entries.find(e => e.key === containerState.pageTo);
    if (!entry || entry.read) return null;
    if (!Array.isArray(containerState.contents) || !containerState.contents.includes(entry.item)) return null;
    return isPageableItem(entry.item) ? entry : null;
}

/**
 * Whether a desktop is a plain local one, whose folders remember it for their own close
 * (desktopBack). A relay desktop (K3c), a desktop reached from another desktop (K4) and a
 * remote one have their own way back (openRelayDesktop, openFromDesktop, openRemoteDesktop),
 * which re-checks the session, so their folders keep it (reportNetworkExit).
 */
function isPlainLocalDesktop(desk) {
    const data = desk?.scenarioData;
    if (!data || data.remote) return false;
    const session = data.id ? window.pcSessions?.get?.(data.id) : null;
    return !(session?.relay === true || session?.remote === true);
}

// Whether the desktop was opened takeable, kept for the raw reopen from a folder's close
const desktopTakeable = new WeakMap();

/**
 * The desktop a folder returns to once its last note was taken (so the empty folder is not
 * reopened for a second close), or null when the folder stays: no desktop to go back to, an
 * NPC container, or a takeable container (its Take Container button).
 */
function emptiedFolderDesktop(containerState) {
    if (!(containerState?.itemToTake || containerState?.takenAtOpen) || !containerState.desktopBack) return null;
    if (!Array.isArray(containerState.contents) || containerState.contents.length !== 0) return null;
    if (containerState.npcOptions || containerState.isTakeable) return null;
    return containerState.desktopBack;
}

const LABEL_SEP = /[_.\-\/]/;
const LABEL_TRAIL = /[_.\-\/\s]+$/;
const LABEL_LINES = 3;
const LABEL_ELLIPSIS = '…';

// The icon whose file was opened in a reader: when the reader closes and this desktop
// reopens, that icon takes the focus again (if it is still there). The mark travels on the
// hand-over (window.pendingContainerReturn.focusReturn, then the reopen's params), so a
// return that never happens leaves nothing behind. byKey: a key opened the file.
const iconKeyOf = (item) => String(item?.id ?? item?.name ?? '');
export function iconFocusMark(item, byKey) {
    return item ? { key: iconKeyOf(item), byKey: byKey === true } : null;
}

// A held Enter or Space keeps firing keydown (e.repeat) after a take has moved the focus to
// Take Container, the X or a note viewer's button. Enter would click it on every repeat; Space
// clicks a native button on keyup. After a take started by key, one document-level capture
// listener swallows that key's repeats (and, for Space, the keyup that ends the hold) until the
// key is let go. One at a time, always removed: on the armed key's keyup, a fresh (non-repeat)
// press of it, window blur, a 2s safety timeout, or the minigame closing (unless the close
// hands over to a note viewer, which needs it to live on).
const HELD_ENTER_TIMEOUT_MS = 2000;
let heldEnterGuard = null;
export function releaseHeldEnter() {
    if (!heldEnterGuard) return;
    const g = heldEnterGuard;
    heldEnterGuard = null;
    document.removeEventListener('keydown', g.down, true);
    document.removeEventListener('keyup', g.up, true);
    window.removeEventListener?.('blur', g.up);
    clearTimeout(g.timer);
}
export function swallowHeldKey(armed = 'Enter') {
    releaseHeldEnter();
    const stop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
    };
    const g = {
        down: (e) => {
            if (e.isComposing || e.key !== armed) return;
            if (e.repeat) {
                stop(e);
                // Still held: restart the timeout, so a long hold never leaks a repeat
                // (the timeout only covers a keyup that never arrives)
                clearTimeout(g.timer);
                g.timer = setTimeout(() => { if (heldEnterGuard === g) releaseHeldEnter(); }, HELD_ENTER_TIMEOUT_MS);
                g.timer?.unref?.();
                return;
            }
            // A fresh press: the keyup of the held one never came (focus left the window)
            releaseHeldEnter();
        },
        up: (e) => {
            if (e && e.type === 'blur') { releaseHeldEnter(); return; }
            if (!e || e.isComposing || e.key !== armed) return;
            // A native button clicks on Space keyup: this one belongs to the take, not the button
            if (armed === ' ') stop(e);
            releaseHeldEnter();
        },
        timer: setTimeout(() => { if (heldEnterGuard === g) releaseHeldEnter(); }, HELD_ENTER_TIMEOUT_MS)
    };
    g.timer?.unref?.();
    heldEnterGuard = g;
    document.addEventListener('keydown', g.down, true);
    document.addEventListener('keyup', g.up, true);
    window.addEventListener?.('blur', g.up);
}
export function swallowHeldEnter() { swallowHeldKey('Enter'); }

/**
 * Break opportunities inside a file name: after each of _ . - / (the separator stays on the
 * line it ends), except a leading run of separators (".config") and the first of two in a
 * row ("a__b"). The break before an extension ("REVENUE." / "xlsx") is kept.
 */
export function splitLabelName(part) {
    const chars = Array.from(String(part ?? ''));
    const out = [];
    let cur = '';
    let onlySeps = true;
    chars.forEach((ch, i) => {
        cur += ch;
        const sep = LABEL_SEP.test(ch);
        if (!sep) onlySeps = false;
        if (sep && !onlySeps && i < chars.length - 1 && !LABEL_SEP.test(chars[i + 1])) {
            out.push(cur);
            cur = '';
        }
    });
    if (cur) out.push(cur);
    return out;
}

const LABEL_SEP_ONE = new RegExp(`^${LABEL_SEP.source}$`);

/**
 * Split a fragment into { head, tail } where tail is its trailing separator run plus the
 * whole grapheme before it (a surrogate pair, a letter with a combining mark or a VS16
 * emoji stays in one piece). Null when there is no trailing separator, or no letter before it.
 */
const GRAPHEMES = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

// segmenter: the grapheme segmenter to use; null falls back to code points (Array.from)
export function splitLabelTail(frag, segmenter = GRAPHEMES) {
    const text = String(frag ?? '');
    if (!text || !LABEL_SEP_ONE.test(Array.from(text).pop())) return null;
    const g = segmenter
        ? Array.from(segmenter.segment(text), s => s.segment)
        : Array.from(text);
    let i = g.length;
    while (i > 0 && LABEL_SEP_ONE.test(g[i - 1])) i--;
    if (i === g.length || i === 0) return null;
    const letter = i - 1;
    return { head: g.slice(0, letter).join(''), tail: g.slice(letter).join('') };
}

/** Fill a label with one span per fragment (text nodes and createElement only, no HTML parsing of the name). */
function buildLabelFragments(label, full) {
    const doc = label.ownerDocument;
    label.textContent = '';
    full.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) { label.appendChild(doc.createTextNode(' ')); return; }
        splitLabelName(part).forEach((frag, i) => {
            if (i > 0) label.appendChild(doc.createElement('wbr'));
            const word = doc.createElement('span');
            word.className = 'desktop-icon-word';
            // A fragment wider than the label breaks anywhere when the label is open: the
            // last letter and the separator after it go in a nowrap span so the separator
            // never lands alone on a line (the text reads the same)
            const parts = splitLabelTail(frag);
            if (parts) {
                if (parts.head) word.appendChild(doc.createTextNode(parts.head));
                const tail = doc.createElement('span');
                tail.className = 'desktop-icon-tail';
                tail.textContent = parts.tail;
                word.appendChild(tail);
            } else {
                word.textContent = frag;
            }
            label.appendChild(word);
        });
    });
}

function labelMetrics(label) {
    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(label) : null;
    const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
    return {
        lineHeight: num(cs?.lineHeight) || 18,
        padTop: num(cs?.paddingTop),
        z: cssZoomOf(label) || 1
    };
}

/** Which text line (0-based) a fragment sits on, from its box against the label's content top. */
function lineOf(label, el, m) {
    const top = el.getBoundingClientRect().top - label.getBoundingClientRect().top;
    // A fragment's border box starts above its text by its own padding-top (2px on the plain
    // desktop, where a matching negative margin keeps the margin box on the line, 0 on the
    // monitor); add it back so the result is the line box top, not one pixel pair short
    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
    const fragPad = parseFloat(cs?.paddingTop) || 0;
    const rel = top / m.z - (label.clientTop || 0) - m.padTop + fragPad;
    return Math.floor((rel + 1) / m.lineHeight);
}

/**
 * Fit one desktop icon label. A name wraps at spaces and after _ . - / (fragments in spans),
 * to three lines at most. A name that would run past three lines ends its third line in an
 * ellipsis character, and a fragment still wider than the box ends in the CSS ellipsis; in
 * either case the whole name goes in the title and the label's data-full-name. The font stays
 * at its 16px base: GNF is crisp only at whole multiples of its 8px grid. Returns 'fits' (as
 * plain text), 'wraps' (split, and every character is visible) or 'ellipsis' (something is hidden).
 */
export function fitIconLabel(label) {
    if (!label?.style) return 'fits';
    const full = String(label.dataset?.fullName ?? label.textContent ?? '');
    if (label.dataset) label.dataset.fullName = full;
    label.style.fontSize = '';
    label.style.width = '';
    label.style.marginBottom = '';
    label.style.top = '';
    label.removeAttribute?.('title');
    label.classList?.remove('desktop-icon-label-cut', 'desktop-icon-label-open');
    if (label.firstElementChild) label.textContent = full;
    const sideways = () => (label.scrollWidth || 0) - (label.clientWidth || 0) > 0;
    const tooTall = () => (label.scrollHeight || 0) - (label.clientHeight || 0) > 1;
    if (!sideways() && !tooTall()) return 'fits';
    buildLabelFragments(label, full);
    const m = labelMetrics(label);
    const spans = () => Array.from(label.querySelectorAll('.desktop-icon-word'));
    let clipped = false;
    // First fragment on a line past the third: drop it and everything after it
    const all = spans();
    const past = all.findIndex(el => lineOf(label, el, m) >= LABEL_LINES);
    if (past > 0) {
        clipped = true;
        for (let n = all[past - 1].nextSibling; n;) { const next = n.nextSibling; n.remove(); n = next; }
        let cur = all[past - 1];
        // The longest start of the fragment that, with the ellipsis, stays inside three lines
        // and its box: a binary search on the kept length (a fragment of any size is about
        // nine layouts, not one per character)
        for (let removals = 0; cur && removals <= all.length; removals++) {
            const chars = Array.from(cur.textContent);
            const baseOf = n => chars.slice(0, n).join('').replace(LABEL_TRAIL, '');
            const fitsAt = n => {
                const base = baseOf(n);
                if (!base) return false;
                cur.textContent = base + LABEL_ELLIPSIS;
                return lineOf(label, cur, m) < LABEL_LINES && cur.scrollWidth <= cur.clientWidth;
            };
            let lo = 0;
            let hi = chars.length;
            while (lo < hi) {
                const mid = Math.ceil((lo + hi) / 2);
                if (fitsAt(mid)) lo = mid; else hi = mid - 1;
            }
            if (lo > 0) { fitsAt(lo); break; }
            // Not even one character and the ellipsis fit on line 3: drop this fragment and
            // end the one before it instead
            const prev = spans().filter(el => el !== cur).pop();
            for (let n = cur.previousSibling; n && n !== prev; n = cur.previousSibling) n.remove();
            cur.remove();
            cur = prev || null;
        }
    }
    if (!clipped && spans().some(el => el.scrollWidth > el.clientWidth)) clipped = true;
    if (!clipped && tooTall()) clipped = true; // backstop: the CSS clamp hides something
    if (!clipped) return 'wraps';
    label.setAttribute?.('title', full);
    label.classList?.add('desktop-icon-label-cut');
    return 'ellipsis';
}

/**
 * Show a clipped label's whole name (hover or focus): it grows over the icons below with a
 * negative bottom margin, so the row does not move. Returns false when nothing is clipped.
 */
export function expandIconLabel(label) {
    if (!label?.classList?.contains('desktop-icon-label-cut')) return false;
    const full = label.dataset?.fullName;
    if (!full) return false;
    if (label.classList.contains('desktop-icon-label-open')) return true;
    const z = cssZoomOf(label) || 1;
    const h0 = label.getBoundingClientRect().height / z;
    label.classList.add('desktop-icon-label-open');
    buildLabelFragments(label, full);
    const h1 = label.getBoundingClientRect().height / z;
    if (h1 > h0) label.style.marginBottom = `${h0 - h1}px`;
    return true;
}

/**
 * After a label has opened: if it runs past the bottom of the area it sits in, keep it
 * whole. A scrolling area (the monitor) scrolls by the overshoot, itself only (so it moves
 * only as far as needed); the plain desktop clips, so the label is raised instead, by the
 * overshoot, and grows over its own picture. Returns 'scrolled', 'raised' or null.
 */
export function keepLabelInView(label, area) {
    if (!label?.isConnected || !area?.getBoundingClientRect) return null;
    const z = cssZoomOf(label) || 1;
    const over = (label.getBoundingClientRect().bottom - area.getBoundingClientRect().bottom) / z;
    if (!(over > 0)) return null;
    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(area) : null;
    if (cs && /^(auto|scroll)$/.test(cs.overflowY)) {
        // Only the area scrolls: scrollIntoView would move the page and the host frame too
        area.scrollTop += Math.ceil(over);
        return 'scrolled';
    }
    label.style.top = `${-Math.ceil(over)}px`;
    return 'raised';
}

/** Put a label back to its fitted (clipped) form. */
export function collapseIconLabel(label) {
    if (!label?.classList?.contains('desktop-icon-label-open')) return false;
    const width = label.style.width;
    fitIconLabel(label);
    label.style.width = width;
    return true;
}

/** fitIconLabel for every label in a grid, again once laid out and once the pixel font arrives. */
export function fitIconLabels(grid, selector = '.desktop-icon-label') {
    if (!grid?.querySelectorAll) return;
    // A label that was open (hovered, or the focus the reader returned to) stays open through
    // a refit while its icon still holds it open; a label whose pointer left is not reopened
    const fit = () => {
        for (const label of grid.querySelectorAll(selector)) {
            const wasOpen = !!label.classList?.contains('desktop-icon-label-open');
            fitIconLabel(label);
            if (wasOpen) {
                const icon = label.closest?.('.desktop-icon');
                if (icon?.labelWanted?.()) icon.openLabel?.();
            }
        }
    };
    fit();
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(fit);
    if (typeof document !== 'undefined') document.fonts?.ready?.then?.(fit);
}

/**
 * Centre an absolutely placed box in its host on whole pixels (R4 m3): left and top are
 * the spare width and height halved and rounded down, never below 0.
 */
export function centreOnWholePixels(box, host) {
    if (!box?.style || !host) return;
    const left = Math.max(0, Math.floor(((host.clientWidth || 0) - (box.offsetWidth || 0)) / 2));
    const top = Math.max(0, Math.floor(((host.clientHeight || 0) - (box.offsetHeight || 0)) / 2));
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
}

export class ContainerMinigame extends MinigameScene {
    // The X sits inside the frame (MinigameScene.closeInsideFrame)
    static closeInsideFrame = true;
    constructor(container, params) {
        super(container, params);
        this.containerItem = params.containerItem;
        // Don't set contents here - let init() load from server if available
        // Only use passed contents as fallback for locked containers or local games
        this.contents = [];
        this.isTakeable = params.isTakeable || false;
        // A laptop desktop (laptopDesktop: true) is carried, never taken: no Take Container
        this.laptopDesktop = params.containerItem?.scenarioData?.laptopDesktop === true;
        if (this.laptopDesktop) this.isTakeable = false;
        
        // NPC mode support
        this.mode = params.mode || 'container'; // 'container', 'pc', or 'npc'
        this.npcId = params.npcId || null;
        this.npcDisplayName = params.npcDisplayName || null;
        this.npcAvatar = params.npcAvatar || null;
        
        // Auto-detect desktop mode for PC/tablet containers (not used in NPC mode)
        this.desktopMode = (this.mode !== 'npc') && (params.desktopMode || this.shouldUseDesktopMode());

        // A sign-in PC's desktop (access model 5.3): its contents come from the session, and
        // a folder opened from it (a locked archive) keeps the PC as the source of its files.
        const data = this.containerItem?.scenarioData || {};
        this.loginPcId = this.mode !== 'npc' && data.lockType === 'login' && data.id ? data.id : null;
        this.sourcePcId = this.mode === 'npc' ? null
            : (params.sourcePcId || this.containerItem?.sourcePcId || this.loginPcId || null);
        if (this.loginPcId) this.desktopMode = true;
        // A network share (mapped on a desktop, or opened from the network view) opens as a
        // folder window: a title bar with its UNC path and a file list, no wallpaper, so it
        // never reads as another PC's desktop (UX feedback slice 2a, main3-08). Its return
        // paths (parentLockable, the remote desktop) are unchanged.
        this.shareFolder = this.mode !== 'npc' && !this.loginPcId && data.type === 'network_share';
        if (this.shareFolder) this.desktopMode = false;
        this._unregisterDesktop = null;
        this.transferDialog = null;

        // The network screens (slice 9.3a, 4.3 and 4.5). A remote desktop: its lockable
        // carries remote: { footholdId }. A share opened from the view: networkShare, and
        // what is taken from it (or from a folder in it) carries sourceResourceId. A mapped
        // share on a desktop keeps the desktop's lockable (parentLockable) and reopens it.
        this.remote = this.loginPcId && data.remote && data.remote.footholdId ? data.remote : null;
        // A relay desktop (keyring K3c, 8.3): remote: { relay: true }. It is no network screen
        // (no foothold, no view to land on): its fetches say relay=1 and its end closes to the world.
        this.relay = this.loginPcId && !this.remote && data.remote && data.remote.relay === true ? data.remote : null;
        // A desktop reached from another PC's desktop (keyring K4, 3.7): remote: { fromPcId, fromHost }.
        // Its fetches say from=; it is no network screen and never reopens itself on close.
        this.fromRoute = this.loginPcId && !this.remote && !this.relay && data.remote && typeof data.remote.fromPcId === 'string' && data.remote.fromPcId
            ? data.remote : null;
        this.parentLockable = this.mode === 'npc' ? null : (this.containerItem?.parentLockable || null);
        this.sourceResourceId = this.mode === 'npc' || this.sourcePcId ? null
            : (params.sourceResourceId || this.containerItem?.sourceResourceId
                || (data.networkShare && data.networkShare.footholdId ? data.id : null) || null);
        // Why this screen closed, reported to networkLinks.landed from cleanup (4.3)
        this.exitReason = 'close';
        // A PC's desktop and a share's folder window sit in the one PC monitor frame (UX
        // slice 2c, utils/pc-monitor.js), the same frame as the PC's sign-in screen
        this.pcView = this.mode !== 'npc' && (this.desktopMode || this.shareFolder);
        this.pcMonitor = null;
        // The PC desktop this folder was opened from (a locked folder that opened after its PIN
        // or password, or a folder reopened after a note was read in it): the player's own close
        // of the folder comes back to that desktop, as the apps' do. init() fills it from the
        // desktop's hand-over; a reopen carries it in the params.
        this.desktopBack = this.mode !== 'npc' ? (params.desktopBack || null) : null;
    }

    /** The name on the monitor's top strip: the PC's (a share opened from a desktop keeps that PC's). */
    monitorName() {
        if (this.shareFolder && this.parentLockable?.scenarioData?.name) return this.parentLockable.scenarioData.name;
        if (this.shareFolder) return shareLabelParts(this.containerItem?.scenarioData?.name).name || '';
        return this.containerItem?.scenarioData?.name || '';
    }

    /**
     * The frame's look (computer-keywords.js computerDevice): the PC's, so a share opened from
     * a desktop keeps that PC's server or kiosk frame, as monitorName() keeps its name.
     */
    monitorDevice() {
        if (this.shareFolder) return computerDevice(this.parentLockable?.scenarioData || findPcData(this.sourcePcId));
        return computerDevice(this.containerItem?.scenarioData);
    }

    /** Put the game area in the PC monitor frame (after super.init()). */
    mountMonitor() {
        const raw = this.monitorPostit();
        const note = raw ? escapeHtmlKeepWords(displayDashes(raw), { joinPunctuation: true }) : '';
        this.pcMonitor = mountPcMonitor(this, { name: displayDashes(this.monitorName()), postitHtml: note, pcId: this.monitorPcId(), device: this.monitorDevice(), laptop: !!this.laptopDesktop });
        if (this.pcMonitor?.postit) makeDraggable(this.pcMonitor.postit);
        // The laptop's own title: its picture and name (laptop-home.js)
        if (this.laptopDesktop) window.laptopHome?.dressFrame?.(this, this.pcMonitor);
        // A filed or link-reached session: its title at 16px (finding 34)
        if (this.isFiledOrLinkedSession()) {
            this.pcMonitor?.root?.classList?.add?.('pc-monitor-remote-session');
            this._nameObserver?.disconnect();
            this._nameObserver = hideCutSessionName(this.pcMonitor?.root);
        }
        // A technique session's screen is a remote view: the red frame (core plan 5.4)
        if (this.isRemoteView(window.pcSessions?.get?.(this.monitorPcId()))) this.pcMonitor?.screen?.classList?.add('desktop-frame--remote-view');
    }

    /**
     * True for a technique session's copy: its desktop is a remote view, however it was opened. Not one
     * that became admin at the machine's own keyboard: that carries admin and no route (`remote`).
     */
    isRemoteView(session) { return session?.via === 'technique' && (session.remote === true || session.access !== 'admin'); }

    /** The remote-view line: the bolt, then "Remote view: <account> through <link>" as text. */
    remoteViewLineHtml(session) {
        const id = this.remote?.footholdId || session?.footholdId || null;
        const link = id ? (window.networkLinks?.get?.(id)?.name || null) : null;
        const text = remoteViewLine(session.displayName || session.username, link ? displayDashes(link) : null);
        return `
                    <div class="desktop-remote-line desktop-remote-view-line"><span class="desktop-remote-bolt" aria-hidden="true"></span>${escapeHtml(displayDashes(text))}</div>`;
    }

    /** After a render: draw the bolt into each remote-view line and start the stepped wipe once. */
    decorateRemoteView(session) {
        if (!this.isRemoteView(session)) return;
        const root = this.gameContainer;
        for (const slot of root?.querySelectorAll?.('.desktop-remote-bolt') || []) {
            if (slot.firstChild) continue;
            const canvas = createBoltCanvas(document, 1);
            if (canvas) slot.appendChild(canvas);
        }
        const area = root?.querySelector?.('.pc-desktop');
        if (!area || this._wipeDone) return;
        this._wipeDone = true;
        let reduced = false;
        try { reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true; } catch (e) { reduced = false; }
        if (reduced) return;
        area.classList.add('desktop-wipe');
        const end = () => area.classList.remove('desktop-wipe');
        this.addEventListener(area, 'animationend', end);
    }

    /**
     * The post-it stuck on this PC's monitor, as raw text, or null (R4 m2). The note is on
     * the monitor, not the desktop: a share window opened from a desktop shows that PC's
     * note too. A share opened from the network view has no PC monitor of its own.
     */
    monitorPostit() {
        if (this.mode === 'npc') return null;
        const data = this.desktopMode ? this.containerItem?.scenarioData
            : (this.shareFolder ? this.parentLockable?.scenarioData : null);
        return data && data.showPostit && typeof data.postitNote === 'string' && data.postitNote.trim()
            ? data.postitNote : null;
    }

    /** The PC whose frame this is (the share's PC for a folder window), for its kept post-it height. */
    monitorPcId() {
        if (this.shareFolder) return this.parentLockable?.scenarioData?.id || this.sourcePcId || null;
        return this.loginPcId || this.containerItem?.scenarioData?.id || null;
    }

    // Footer buttons (Add to Notepad) go in the monitor's chin
    controlsHost() {
        return this.pcMonitor?.controls || null;
    }

    // In the monitor the X lives in the bezel's top strip (css/pc-monitor.css)
    placeCloseButton() {
        if (this.pcMonitor) return;
        super.placeCloseButton();
    }

    /** The session this sign-in desktop shows (pc-sessions.js), or null. */
    loginSession() {
        return this.loginPcId ? (window.pcSessions?.get?.(this.loginPcId) || null) : null;
    }

    /** True when the player already holds this item (by id). */
    isHeld(item) {
        if (!item?.id) return false;
        return (window.inventory?.items || []).some(i => i?.scenarioData?.id === item.id);
    }
        /**
     * Test bridge state (see MinigameScene.getTestState).
     *
     * Containers NEST. Clicking an item does one of two things:
     *   - `kind: "take"` — the item goes straight into the inventory and the
     *     container stays open.
     *   - `kind: "view"` — the item is taken AND a viewer opens on top (notes,
     *     text-file, …). Closing that viewer RE-OPENS this container, via
     *     window.pendingContainerReturn.
     *
     * So an agent that closes a viewer must expect to land back here, not in
     * the overworld. `returnsToContainer` on the viewer's own state says so.
     *
     * Items are read from the live DOM because the markup differs by mode:
     * `.container-content-item` for bins and safes, `.desktop-icon` for PCs.
     * Use minigame.take(nameOrIndex) rather than matching those classes yourself.
     */
    getTestState() {
        const root = this.container;
        const nodes = root
            ? Array.from(root.querySelectorAll('.container-content-item, .desktop-icon'))
                  .filter(el => el.offsetParent !== null)
            : [];

        const items = nodes.map((el, i) => {
            const isDesktop = el.classList.contains('desktop-icon');
            const iconLabel = el.querySelector('.desktop-icon-label');
            const name = (el.title || el.alt ||
                          iconLabel?.dataset?.fullName || iconLabel?.textContent || '').trim();
            // scenarioData for this entry, matched by name — tells us whether
            // clicking opens a viewer or just pockets the item.
            const data = (this.contents || []).find(c => displayDashes(c?.name || '') === name) || {};
            const opensViewer = !!(data.readable || data.noteContent || data.text ||
                                   ['notes', 'note', 'text-file', 'document'].includes(data.type));
            return {
                index: i,
                name,
                type: data.type ?? null,
                kind: opensViewer ? 'view' : 'take',
                selector: isDesktop ? '.desktop-icon' : '.container-content-item'
            };
        });

        return {
            ...super.getTestState(),
            mode: this.mode,
            npcId: this.npcId || null,
            containerName: this.containerItem?.scenarioData?.name || null,
            // A sign-in desktop: the account shown, and the Copy / Move dialog when open
            signedInAs: this.loginSession() ? { username: this.loginSession().username, displayName: this.loginSession().displayName } : null,
            // The taskbar (UX slice 6): computer name, the account shown, the panel's state
            taskbar: this.taskbarModel ? {
                host: this.taskbarModel.host,
                account: this.taskbarModel.account ? { kind: this.taskbarModel.account.kind, name: this.taskbarModel.account.name } : null,
                panelOpen: !!this.taskbar?.isOpen?.(),
                places: ['Desktop', ...this.taskbarModel.places.map(p => p.name)],
                actions: this.taskbarModel.actions
            } : null,
            sourcePcId: this.sourcePcId || null,
            transferDialog: this.transferDialog ? { item: this.transferDialog.item?.name || null, choices: this.transferDialog.choices.map(c => TRANSFER_LABELS[c]) } : null,
            items,
            // Still listed for reference; `items` is what you act on.
            contents: (this.contents || []).map(item => ({
                id: item?.id ?? null,
                name: item?.name ?? null,
                type: item?.type ?? null
            })),
            takeHint: 'take("<item name>") — handles both container and desktop markup.'
        };
    }

    /** The header's observations, with observationVariants resolved (m08 E5). */
    headerObservations() {
        const text = resolveObjectField(this.containerItem?.scenarioData, 'observations', '') || '';
        return this.isFiledOrLinkedSession?.() ? openSessionObservations(text) : text;
    }

    /** A remote session filed in the capture log (storeIn) or reached through a link (34). */
    isFiledOrLinkedSession() {
        return !!(this.containerItem?.scenarioData?.storeIn || this.remote?.footholdId);
    }

    getContainerImageUrl() {
        return containerImageUrl(this.containerItem, inventoryImageKey);
    }

    /** The header picture; nothing when the container has none to show. */
    containerImageHtml(extraClass = '') {
        return containerImageHtml(this.getContainerImageUrl(), this.containerItem?.scenarioData?.name, extraClass);
    }

    /** A header picture that fails to load tries the next one (containerImageChain), then goes. */
    bindHeaderImage() {
        const img = this.gameContainer?.querySelector?.('.container-image-section img.container-image');
        onContainerImageError(img, containerImageChain(this.containerItem, inventoryImageKey));
    }

    shouldUseDesktopMode() {
        // Check if the container is a PC, tablet, or computer-related device
        const containerName = this.containerItem?.scenarioData?.name?.toLowerCase() || '';
        const containerType = this.containerItem?.scenarioData?.type?.toLowerCase() || '';
        const containerImage = this.containerItem?.name?.toLowerCase() || '';

        if (isBagType(containerType) && this.containerItem?.scenarioData?.lockType !== 'login') return false;

        // A keyword anywhere in the name, type or sprite name (the list is shared with the
        // password screen: utils/computer-keywords.js)
        return mentionsComputer(`${containerName} ${containerType} ${containerImage}`);
    }

    /** A laptop desktop whose app list is on the held item, so nothing is fetched for it. */
    ownsAppList() {
        const d = this.containerItem?.scenarioData;
        return !!this.laptopDesktop && d?.locked !== true && Array.isArray(d?.contents);
    }

    async loadContainerContents() {
        // Try multiple sources for gameId
        const gameId = window.gameId || window.breakEscapeConfig?.gameId;
        const containerId = this.containerItem.scenarioData.id ||
                           this.containerItem.scenarioData.name ||
                           this.containerItem.objectId;

        if (!gameId) {
            console.error('No gameId available for container loading. Checked window.gameId and window.breakEscapeConfig?.gameId');
            return [];
        }

        // The player's own laptop: its app list came with the item (interactions.js opens it the
        // same way) and GET /container refuses a laptop with no authored `locked`
        if (this.ownsAppList()) {
            this._loadStatus = 200;
            return [...this.containerItem.scenarioData.contents];
        }

        console.log(`Loading contents for container: ${containerId} (gameId: ${gameId})`);

        try {
            // A folder under a sign-in PC names the route its session went by (K3c, K2 m4)
            // (a share is its own scope, which the server judges without a route)
            const query = this.shareFolder ? '' : folderRouteQuery(this.sourcePcId);
            // A share is judged on the server's copy of the globals too (9.3b plan 5.2)
            if (this.shareFolder) await syncBeforeFetch();
            const response = await fetch(`/break_escape/games/${gameId}/container/${containerId}${query}`, {
                headers: { 'Accept': 'application/json' }
            });
            this._loadStatus = response.status;

            if (!response.ok) {
                // Each branch that closes this window at once sends a note notice it carries to the
                // toast first (take-toast R3 m1). A 500 or 502 leaves the window open with the notice
                // in it, so it queues no toast (R4 m1)
                // A folder from a relay desktop: any 403 only closes the folder. The server sends no
                // reason for a locked or powered-off folder, so the reopened relay desktop decides
                // whether the assist ended or the PC is off (K3c R2 m1)
                if (response.status === 403 && this.sourcePcId && window.pcSessions?.isRelay?.(this.sourcePcId)) {
                    // Said only if the reopened desktop answers 200 (a really locked folder)
                    pendingRelayFolderNote = this.sourcePcId;
                    this.noticeToToast();
                    this.complete(false);
                    return [];
                }
                // A folder or share from a desktop whose PC is now off (review R3 nit 2): say so,
                // rather than open it empty with a generic error
                if (offWhenHolds(this.powerPcData())) {
                    this.noticeToToast();
                    this.closeForPowerOff({ evenIfNotCurrent: true });
                    return [];
                }
                if (response.status === 403) {
                    this.noticeToToast();
                    const route = this.shareFolder ? null : window.pcSessions?.get?.(this.sourcePcId);
                    // No error toast for a screen the player already left (R2 n5)
                    if (route?.remote === true && (route.footholdId || route.fromPcId) && !this.screenGone()) {
                        // Said only if the reopened desktop answers 200 (a really locked folder)
                        pendingRouteFolderNote = this.sourcePcId;
                    } else if (window.gameAlert && !this.screenGone()) {
                        window.gameAlert(FOLDER_LOCKED_TEXT, 'error', 'Locked', 2000);
                    }
                    this.complete(false);
                    return [];
                }
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const data = await response.json();
            console.log(`Loaded ${data.contents?.length || 0} items from container ${containerId}:`, data.contents);
            return data.contents || [];
        } catch (error) {
            console.error('Failed to load container contents:', error);
            if (window.gameAlert && !this.screenGone()) {
                window.gameAlert('Could not load container contents', 'error', 'Error', 3000);
            }
            return [];
        }
    }

    /**
     * Fetch a sign-in desktop for the current session. A 403 means the server holds no
     * session here (a reset, or one ended elsewhere): pc-sessions.js drops its copy with
     * no request, the desktop closes and the sign-in screen opens. Resolves null then.
     */
    async loadLoginDesktop() {
        const gameId = window.gameId || window.breakEscapeConfig?.gameId;
        const pcId = this.loginPcId;
        // A remote desktop names its foothold on every fetch (slice 9.3a, 4.4)
        // A relay desktop says relay=1 on every fetch (K3c, 8.3)
        // A desktop reached from another desktop says from= on every fetch (K4)
        const query = desktopRouteQuery({ remote: this.remote, relay: this.relay, fromRoute: this.fromRoute });
        try {
            // A remote or routed desktop is judged on the server's copy of the globals: send
            // the latest first (9.3b plan 5.2). A walk-up desktop and a relay need no sync.
            if (this.remote || this.fromRoute) await syncBeforeFetch();
            const response = await fetch(containerAnswerUrl(gameId, pcId, query), {
                headers: { 'Accept': 'application/json' }
            });
            const folderNote = pendingRelayFolderNote === pcId;
            pendingRelayFolderNote = null;
            const routeFolderNote = pendingRouteFolderNote === pcId;
            pendingRouteFolderNote = null;
            let refusal = null;
            if (response.status === 403) {
                try { refusal = await response.json(); } catch (e) { /* no body */ }
                // Every 403 below closes this window at once, so a note notice it carries
                // would be gone before it was read: it goes to the toast instead
                this.noticeToToast();
            }
            if (response.status === 403 && refusal?.reason === 'expired') {
                // Keyring K5: the session token ran out (at a foothold, a `from` route or the keyboard). The copy goes with no request, the screen
                // closes, and the player reads which token it was (never a sign-in screen).
                const label = window.pcSessions?.get?.(pcId)?.label;
                window.pcSessions?.dropLocal?.(pcId);
                this.exitReason = 'expired';
                this.complete(false);
                window.gameAlert?.(tokenExpiredMessage(label), 'info', this.containerItem?.scenarioData?.name || 'PC', 3000);
                return null;
            }
            if (response.status === 403 && this.remote) {
                // Back to the network view, never the physical sign-in screen (4.3): with
                // no_session the client drops its copy; with unreachable or not_responding (the
                // host's own service is off, 9.3b plan 5.2) it keeps it
                const reason = ['unreachable', 'not_responding'].includes(refusal?.reason) ? refusal.reason : 'no_session';
                if (reason === 'no_session') window.pcSessions?.dropLocal?.(pcId);
                window.pcSessions?.noteDesktopRefused?.(pcId, refusal?.reason);
                this.exitReason = reason;
                this.complete(false);
                return null;
            }
            if (response.status === 403 && this.fromRoute) {
                // Same reasons as a foothold desktop (K3b R1 m4, K3c): unreachable and not_responding
                // keep the session and close with the route line; any other 403 means no session
                // is held, so the copy is dropped. Never the keyboard sign-in screen. A running trip
                // says the line itself (landed); with none the line is said here.
                const reason = ['unreachable', 'not_responding'].includes(refusal?.reason) ? refusal.reason : 'no_session';
                if (reason === 'no_session') window.pcSessions?.dropLocal?.(pcId);
                window.pcSessions?.noteDesktopRefused?.(pcId, refusal?.reason);
                this.exitReason = reason;
                this.complete(false);
                if (!window.networkLinks?.trip) {
                    const host = this.networkDetail().host;
                    const line = reason === 'unreachable' ? unreachableMessage(host)
                        : (reason === 'not_responding' ? notRespondingMessage(host) : sessionEndedMessage(host));
                    window.gameAlert?.(line, 'info', this.containerItem?.scenarioData?.name || 'PC', 3000);
                }
                return null;
            }
            if (response.status === 403 && this.relay && ['off', 'not_responding'].includes(refusal?.reason)) {
                // A powered-off PC is not an end: the relay is kept for when it comes back (R1 m1)
                window.pcSessions?.noteDesktopRefused?.(pcId, refusal?.reason);
                this.complete(false);
                window.gameAlert?.(refusal.error || PC_OFF_TEXT, 'info', this.containerItem?.scenarioData?.name || 'PC', 3000);
                return null;
            }
            if (response.status === 403 && this.relay) {
                // The relay ended (its sync answer was lost, or the holder ended it first): drop
                // the copy and close to the world, never the sign-in screen (K3c, 8.3). Connect's
                // GET /keyring answers ended from then on.
                const name = window.pcSessions?.get?.(pcId)?.displayName;
                window.pcSessions?.dropLocal?.(pcId);
                this.exitReason = 'no_session';
                this.complete(false);
                window.gameAlert?.(relayEndedText(name), 'info', this.containerItem?.scenarioData?.name || 'PC', 3000);
                return null;
            }
            if (response.status === 403 && refusal?.reason === 'off') {
                // At the keyboard of a switched-off PC (q72): the session is kept for when it
                // comes back on, and no sign-in screen opens
                window.pcSessions?.noteDesktopRefused?.(pcId, refusal?.reason);
                this.complete(false);
                window.gameAlert?.(refusal.error || PC_OFF_TEXT, 'info', this.containerItem?.scenarioData?.name || 'PC', 3000);
                return null;
            }
            if (response.status === 403 && this.params?.fromReturn) {
                // Reopened after a reader: the session ended meanwhile. Back to the world
                // with the reason, never the sign-in screen (lab UX review M2)
                window.pcSessions?.dropLocal?.(pcId);
                const ended = window.pcSessions?.takeEndedMessage?.(pcId);
                this.complete(false);
                window.gameAlert?.(ended?.message || 'Signed out', 'info', this.containerItem?.scenarioData?.name || 'PC', 3000);
                return null;
            }
            if (response.status === 403) {
                window.pcSessions?.dropLocal?.(pcId);
                this.complete(false);
                const lockable = this.containerItem;
                setTimeout(() => window.openLoginSignIn?.(lockable), 50);
                return null;
            }
            if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            const data = await response.json();
            // The answer carries the session: a keyboard fetch settles a remote one (4.4)
            if (data.session) window.pcSessions?.settle?.(pcId, data.session);
            this.desktopRecords = data.records || null; // H7b R1: only an admin at a staff desk gets it
            if (window.pcSessions?.registerDesktop) {
                this._unregisterDesktop = window.pcSessions.registerDesktop(pcId, (message, reason) => this.closeForSessionEnd(message, reason));
            }
            window.pcSessions?.desktopOpened?.(pcId);
            if (folderNote && this.relay) window.gameAlert?.(RELAY_FOLDER_UNAVAILABLE_TEXT, 'info', this.containerItem?.scenarioData?.name || 'PC', 2500);
            if (routeFolderNote && (this.remote || this.fromRoute)) window.gameAlert?.(FOLDER_LOCKED_TEXT, 'error', 'Locked', 2000);
            return data.contents || [];
        } catch (error) {
            console.error('Failed to load the sign-in desktop:', error);
            this.noticeToToast();
            window.gameAlert?.('Could not load the desktop', 'error', 'Error', 3000);
            this.complete(false);
            return null;
        }
    }

    /** The session ended while this desktop was open: close it with a one-line message. */
    closeForSessionEnd(message, reason = null) {
        this._unregisterDesktop = null;
        if (reason) this.exitReason = reason;
        const name = this.containerItem?.scenarioData?.name || 'PC';
        if (window.MinigameFramework?.currentMinigame === this) this.complete(false);
        if (message) window.gameAlert?.(message, 'info', name, 3000);
    }

    /** The sign-in PC this screen shows or came from, as the scenario defines it, or null. */
    powerPcData() {
        const pcId = this.loginPcId || this.sourcePcId;
        if (!pcId) return null;
        if (this.loginPcId) return this.containerItem?.scenarioData || null;
        const parent = this.parentLockable?.scenarioData;
        if (parent?.id === pcId) return parent;
        const rooms = window.gameScenario?.rooms || {};
        for (const room of Object.values(rooms)) {
            const found = (Array.isArray(room?.objects) ? room.objects : []).find(o => o?.id === pcId);
            if (found) return found;
        }
        return null;
    }

    /**
     * A desktop (or a folder or share opened from one) left open when its PC is switched
     * off closes (review R3 nit 2): at the keyboard with "This PC is off.", remotely back to
     * the network view as "not responding". The session itself is kept, as the server keeps it.
     */
    watchPcPower() {
        if (this.mode === 'npc' || this._unwatchPower) return;
        const pc = this.powerPcData();
        const names = offWhenGlobals(pc);
        const d = window.eventDispatcher;
        if (!names.length || typeof d?.on !== 'function') return;
        const handler = () => { if (offWhenHolds(pc)) this.closeForPowerOff(); };
        names.forEach(n => d.on(`global_variable_changed:${n}`, handler));
        this._unwatchPower = () => names.forEach(n => d.off?.(`global_variable_changed:${n}`, handler));
    }

    closeForPowerOff({ evenIfNotCurrent = false } = {}) {
        if (this._unwatchPower) { this._unwatchPower(); this._unwatchPower = null; }
        if (!evenIfNotCurrent && window.MinigameFramework?.currentMinigame !== this) return;
        const pcId = this.loginPcId || this.sourcePcId;
        const remote = !!this.remote || window.pcSessions?.get?.(pcId)?.remote === true;
        if (remote) {
            this.exitReason = 'not_responding';
            this.complete(false);
            return;
        }
        // 'off': a share or folder does not reopen the desktop it came from (reportNetworkExit)
        this.exitReason = 'off';
        this.complete(false);
        window.gameAlert?.(PC_OFF_TEXT, 'info', this.powerPcData()?.name || 'PC', 3000);
    }

    cleanup() {
        // Closed to open a file, with this desktop due back: keep how far it was scrolled
        if (this.desktopScrollArea && window.pendingContainerReturn?.containerItem === this.containerItem) {
            desktopScrolls.set(this.containerItem, this.desktopScrollArea.scrollTop);
        }
        this.stopTokenLineTimer();
        if (this._unwatchLaptop) {
            this._unwatchLaptop();
            this._unwatchLaptop = null;
        }
        if (this._unwatchPower) {
            this._unwatchPower();
            this._unwatchPower = null;
        }
        if (this._unregisterDesktop) {
            this._unregisterDesktop();
            this._unregisterDesktop = null;
        }
        this.cachedAccounts?.destroy?.();
        this.records?.destroy?.();
        this.desktopRecords = null;
        this.taskbar?.destroy?.();
        this.pcMonitor?.destroy?.();
        this._nameObserver?.disconnect();
        this._nameObserver = null;
        if (this.exitReason !== 'item') releaseHeldEnter();
        if (typeof super.cleanup === 'function') super.cleanup();
        this.reportNetworkExit();
    }

    /** The bezel X on a share window: the player's own close of the whole PC (UI PC 2, E08). */
    closePc() {
        this.closeWholePc = true;
        this.closeByPlayer();
    }

    /** The PC this screen works through (the desktop's own, or the session a folder came from). */
    networkDetail() {
        const pcId = this.loginPcId || this.sourcePcId || null;
        const host = this.containerItem?.scenarioData?.host || window.pcSessions?.get?.(pcId)?.host || null;
        return { pcId, host };
    }

    /**
     * A network screen says why it closed (4.3, "Getting back"): exitReason is close unless
     * the closing path set another (handover, switch, item, share, no_session, unreachable,
     * or a session end: sign_out, link_dropped, token_expired, displaced). A container opened from another
     * (a mapped share, or a folder opened below a network screen: parentLockable) reopens
     * that container when closed by its Close; a folder from a remote desktop with no parent
     * recorded reopens that desktop; every other network screen hands the pair to
     * networkLinks.landed.
     * Other containers report nothing.
     */
    reportNetworkExit() {
        if (this._networkReported || this.mode === 'npc') return;
        this._networkReported = true;
        const reason = this.exitReason || 'close';
        const links = window.networkLinks;
        const minigameOpen = () => !!window.MinigameFramework?.currentMinigame
            && window.MinigameFramework.currentMinigame !== this;
        if (this.parentLockable) {
            const parent = this.parentLockable;
            if (reason === 'close' && this.closeWholePc === true) {
                // The bezel X: the PC closes with nothing reopened; a remote desktop's trip lands as its own close would
                const kind = networkScreenKind(parent);
                if (kind) links?.landed?.(kind, 'close', kind === 'desktop' ? this.networkDetail() : {});
            } else if (reason === 'close') {
                setTimeout(() => {
                    if (!minigameOpen() && typeof window.startContainerMinigame === 'function') {
                        window.startContainerMinigame(parent, null, false, true);
                    }
                }, 0);
            } else {
                const kind = networkScreenKind(parent);
                if (kind) links?.landed?.(kind, reason, kind === 'desktop' ? this.networkDetail() : {});
            }
            return;
        }
        // A folder opened from a local PC desktop: the player's own close (its X or Esc) comes
        // back to that desktop, like a mail or file window. The bezel X closes the whole PC, and
        // a forced close (a hit, a session end) stays in the world.
        if (this.desktopBack) {
            const desk = this.desktopBack;
            if (reason === 'close' && this.closeWholePc !== true && this.closedByPlayer === true) {
                setTimeout(() => {
                    if (!minigameOpen() && typeof window.startContainerMinigame === 'function') {
                        // fromReturn: an ended session shows "Signed out", never the sign-in screen
                        // A room container (a safe a briefcase was opened from) keeps its room layout and its own way back
                        window.startContainerMinigame(desk, null, desktopTakeable.get(desk) === true,
                            roomBacks.has(desk) ? null : true, null,
                            { fromReturn: true, desktopBack: roomBacks.get(desk) || null });
                    }
                }, 0);
            }
            return;
        }
        if (this.remote) {
            links?.landed?.('desktop', reason, this.networkDetail());
            return;
        }
        if (this.sourceResourceId) {
            links?.landed?.('share', reason, {});
            return;
        }
        // The relay desktop itself closes to the world (K3c, 8.3). Its sourcePcId falls back to
        // its own loginPcId, so without this its Close met the folder branch below and reopened
        // the desktop, which reopened on every close (a loop).
        if (this.relay) return;
        // A desktop reached from another desktop (K4): its sourcePcId is its own loginPcId too,
        // so it must not meet the folder branch below (it would reopen itself on every close).
        // A running trip lands as a desktop close; with none it closes to the world.
        if (this.fromRoute) {
            links?.landed?.('desktop', reason, this.networkDetail());
            return;
        }
        const session = this.sourcePcId ? window.pcSessions?.get?.(this.sourcePcId) : null;
        if (session?.remote === true && !session.footholdId && session.fromPcId && !this.loginPcId) {
            // A folder opened from a desktop reached from another desktop: closed, that desktop again (K4)
            if (reason === 'close' && this.closeWholePc !== true && typeof window.openFromDesktop === 'function') {
                const pcId = this.sourcePcId;
                const fromPcId = session.fromPcId;
                setTimeout(() => { if (!minigameOpen()) window.openFromDesktop(pcId, fromPcId); }, 0);
            }
            return;
        }
        if (session?.relay === true && !this.loginPcId) {
            // A folder opened from a relay desktop: closed, the relay desktop again (K3c)
            if (reason === 'close' && this.closeWholePc !== true && typeof window.openRelayDesktop === 'function') {
                const pcId = this.sourcePcId;
                setTimeout(() => { if (!minigameOpen()) window.openRelayDesktop(pcId); }, 0);
            }
            return;
        }
        if (session?.remote === true) {
            // A folder opened from a remote desktop: closed, the desktop again
            if (reason === 'close' && this.closeWholePc !== true && typeof window.openRemoteDesktop === 'function') {
                const pcId = this.sourcePcId;
                setTimeout(() => { if (!minigameOpen()) window.openRemoteDesktop(pcId, session.footholdId); }, 0);
                return;
            }
            links?.landed?.('desktop', reason, this.networkDetail());
        }
    }

    /**
     * A share's contents loaded (4.5): network_share_opened { resourceId, via, pcId }, via
     * `foothold` for a share opened from the view and `session` for a mapped share.
     */
    shareOpened() {
        const data = this.containerItem?.scenarioData || {};
        if (data.type !== 'network_share' || !data.id || this._loadStatus !== 200) return;
        const fromView = !!this.sourceResourceId;
        const payload = { resourceId: data.id, via: fromView ? 'foothold' : 'session', pcId: fromView ? null : (this.sourcePcId || null) };
        if (fromView) payload.footholdId = data.networkShare?.footholdId ?? null;
        try {
            window.eventDispatcher?.emit?.('network_share_opened', payload);
            window.eventDispatcher?.emit?.(`network_share_opened:${data.id}`, payload);
        } catch (e) { console.warn('network_share_opened listeners threw', e); }
    }

    /**
     * A reopened container carries its "Added ... to your notes" notice in its own window.
     * When the server closes that window straight away (session ended, PC off) the notice
     * would be gone before it was read, so it is raised as the usual toast instead. Never
     * both: the window is closing, and the notice is cleared once it has been handed on.
     */
    noticeToToast() {
        const notice = this.params?.fromReturn && typeof this.params.notice === 'string' ? this.params.notice : '';
        if (!notice) return;
        const name = this.params.noticeName;
        const title = this.params.noticeTitle || 'Note Added';
        this.params = { ...this.params, notice: '', noticeName: '', noticeTitle: '' };
        // The shared helper owns the title and duration; the plain alert is for a caller with no name
        if (!(name && window.announceNoteAdded?.(name))) window.gameAlert?.(notice, 'info', title, 3000);
    }

    async init() {
        // In the PC monitor the X closes it: no Close button beside it (UX slice 2c)
        if (this.pcView) this.params = { ...this.params, showCancel: false };
        // Call parent init first
        super.init();
        if (this.pcView) this.mountMonitor();
        // The player's own laptop is open: a scenario can tell it has been used (eh_lodge stops its
        // laptop text on this). laptopDesktop containers only; every other container sends nothing.
        if (this.laptopDesktop) {
            window.eventDispatcher?.emit?.('laptop_desktop_opened', { id: this.containerItem?.scenarioData?.id || null });
        }
        // Back from reading a note taken from here: say so in the window, as a key take does
        // (a toast would wait for this window to close). Any mode, so before the layouts.
        if (this.params?.fromReturn && typeof this.params.notice === 'string' && this.params.notice) {
            this.showMessage(displayDashes(this.params.notice), 'success');
        }

        // A container opening now means no reader is about to hand back to a network screen
        // recorded earlier (a locked folder that opened after its PIN leaves one behind), so
        // a later text file read from the world must not reopen it (slice 9.3a, 4.3)
        // The same for a sign-in desktop's return (Ian's archive password): once the archive
        // has opened, closing it, or the Notes later, must not bring the desktop back (UX
        // slice 2a R3 m5)
        const pending = window.pendingContainerReturn;
        // The folder that opened from a PC desktop remembers that desktop for its own close (the
        // pending return itself is still spent below, so a later note never reopens it)
        if (pending?.pcDesktopReturn === true && pending.containerItem && this.mode !== 'npc'
            && pending.containerItem !== this.containerItem && !this.loginPcId
            && isPlainLocalDesktop(pending.containerItem)) {
            this.desktopBack = pending.containerItem;
            desktopTakeable.set(pending.containerItem, !!pending.isTakeable);
        }
        if (pending?.containerItem && (isNetworkScreenContainer(pending.containerItem) || pending.pcDesktopReturn === true)) {
            window.pendingContainerReturn = null;
        }
        // A room hand-off whose nested container opened: its way back came with it (desktopBack)
        if (pending?.roomReturn === true && window.pendingContainerReturn === pending) {
            window.pendingContainerReturn = null;
        }
        disarmNetworkReturn();

        // A folder opened from a sign-in desktop shows the session's files too, so it closes
        // with the same message when that session ends (owner back, auto lock, sign out).
        if (!this.loginPcId && this.sourcePcId && this.mode !== 'npc' && window.pcSessions?.registerDesktop) {
            this._unregisterDesktop = window.pcSessions.registerDesktop(this.sourcePcId, (message, reason) => this.closeForSessionEnd(message, reason));
        }

        // Switched off while open: close rather than serve an empty share (review R3 nit 2)
        this.watchPcPower();

        // Play drawer/container opening sound (not for PC/desktop containers)
        if (this.mode !== 'pc' && !this.desktopMode && !this.shareFolder) {
            try {
                if (window.game && window.game.sound) {
                    const sound = window.game.sound.get('drawer_open') || window.game.sound.add('drawer_open');
                    sound.play({ volume: 0.8 });
                }
            } catch (e) {
                // Sound not available
            }
        }

        // Update header with container name
        if (this.headerElement) {
            this.headerElement.innerHTML = `
                <h3>${escapeHtml(displayDashes(this.containerItem.scenarioData.name))}</h3>
                <p>${escapeHtml(displayDashes(this.headerObservations()))}</p>
            `;
        }

        // Add notebook button to minigame controls if postit note exists (before cancel button)
        // In the PC monitor the note's button follows the note onto every view (R4 m2)
        const hasNote = this.pcMonitor ? !!this.monitorPostit()
            : !!(this.containerItem.scenarioData.postitNote && this.containerItem.scenarioData.showPostit);
        const controls = hasNote ? this.ensureControlsRow() : null;
        if (controls) {
            const notebookBtn = document.createElement('button');
            notebookBtn.className = 'minigame-button';
            notebookBtn.id = 'minigame-notebook-postit';
            if (this.pcMonitor) {
                notebookBtn.innerHTML = pcPostitButtonHtml();
            } else {
                notebookBtn.innerHTML = '<img src="/break_escape/assets/icons/notes.png" alt="Notepad" class="icon-small notepad-btn-icon"> Add to Notepad';
            }
            // Insert before the cancel button (first child in controls)
            controls.insertBefore(notebookBtn, controls.firstChild);
        }

        // Show loading state
        // A desktop coming back from an app or folder (fromReturn) keeps the words hidden: the
        // fetch is short, and "Loading contents..." flashing in the monitor read as the player
        // losing their place (pc-return). The .loading marker stays, and so does its height.
        const quietLoad = this.params?.fromReturn === true && !!this.desktopMode;
        this.gameContainer.innerHTML = `<div class="loading" style="text-align: center; padding: 20px;${quietLoad ? ' visibility: hidden;' : ''}">Loading contents...</div>`;

        // Always load contents from server if gameId exists and container is unlocked
        // This ensures we get the latest contents (with items already in inventory filtered out)
        // Even if contents were passed in params, reload from server to get accurate state
        const gameId = window.gameId || window.breakEscapeConfig?.gameId;
        if (this.params?.keepContents) {
            this.contents = this.params.contents || [];
        } else if (gameId && this.loginPcId) {
            // A sign-in PC stays locked in room data: its session, not the lock, opens it.
            const loaded = await this.loadLoginDesktop();
            if (loaded === null || this.screenGone()) return;
            this.contents = loaded;
        } else if (gameId && (this.containerItem.scenarioData.locked === false || this.ownsAppList())) {
            console.log('Reloading container contents from server to get latest state');
            const contents = await this.loadContainerContents();
            // Closed (or replaced) while the contents were on their way: build no UI, start no
            // timer and report no share opened (review R1 m5)
            if (this.screenGone()) return;
            this.contents = contents;
            this.shareOpened();
        } else if (this.params.contents && this.params.contents.length > 0) {
            // Only use passed contents if server loading isn't available (locked container or local game)
            console.log('Using passed contents (container locked or no server)');
            this.contents = this.params.contents;
        }

        // Create the container minigame UI
        if (this.screenGone()) return;
        this.createContainerUI();
    }
    
    /** True once this screen was closed or replaced, so a late answer must not build on it. */
    screenGone() {
        const cur = window.MinigameFramework?.currentMinigame;
        return !!this._ending || (!!cur && cur !== this);
    }

    createContainerUI() {
        if (this.mode === 'npc') {
            this.createNPCUI();
        } else if (this.desktopMode) {
            this.createDesktopUI();
        } else if (this.shareFolder) {
            this.createShareFolderUI();
        } else {
            this.createStandardUI();
        }
        this.bindHeaderImage();

        // Populate contents
        this.populateContents();
        
        // Set up event listeners
        this.setupEventListeners();

        this.mountBreakInPicker();
    }

    /**
     * Topic clues (plan B 5.5): when this object is a suspect's unspent break-in, "Look for:" goes at the
     * top. Checked inline first, so a scenario without topicClues never loads the picker module.
     */
    mountBreakInPicker() {
        const ded = window.gameScenario?.social?.deduction;
        const id = this.containerItem?.scenarioData?.id;
        const view = this.unspentBreakInView();
        if (!view) return;
        // Once the picker is gone (Leave it, a find, or none to show), an empty container says so
        const done = () => {
            this._breakInDone = true;
            if (!this.screenGone()) this.showEmptyLineIfEmpty();
        };
        import('../helpers/breakin-picker.js').then((P) => {
            if (this.screenGone() || !this.gameContainer) return;
            const suspect = P.breakInSuspectFor(id, view);
            if (this.gameContainer.querySelector('.breakin-picker')) return;
            if (!suspect) { done(); return; }
            const host = this.gameContainer.querySelector('.container-minigame') || this.gameContainer;
            P.mountBreakInPicker(host, {
                suspect,
                view,
                slots: ded?.slots,
                held: window.gameState?.globalVariables || {},
                strings: P.pickerStrings(ded?.strings),
                runtime: window.deductionRuntime,
                name: this.containerItem?.scenarioData?.name || '',
                show: (heading, items) => this.showBreakInFind(heading, items),
                onDone: done
            });
        }).catch((e) => { console.warn('Break-in picker failed to load:', e); done(); });
    }

    /** The find, at the top of the window. False when the window is gone, so the runtime toasts instead. */
    showBreakInFind(heading, items) {
        const host = !this.screenGone() && this.gameContainer?.querySelector('.container-minigame');
        if (!host || !host.isConnected) return false;
        const box = document.createElement('section');
        box.className = 'breakin-found';
        box.setAttribute('role', 'status');
        const title = document.createElement('h4');
        title.className = 'breakin-found-heading';
        title.textContent = heading;
        box.appendChild(title);
        for (const item of items) {
            const row = document.createElement('p');
            row.className = 'breakin-found-row';
            if (item.icon) {
                const img = document.createElement('img');
                img.className = 'breakin-found-icon';
                img.src = item.icon;
                img.alt = '';
                row.appendChild(img);
            }
            const line = document.createElement('span');
            line.className = 'breakin-found-line';
            line.textContent = item.text;
            row.appendChild(line);
            box.appendChild(row);
        }
        host.insertBefore(box, host.firstChild);
        this._breakInFound = true;
        this.hideEmptyContents();
        return true;
    }

    /** After a find, an empty contents list is left out rather than called empty. */
    hideEmptyContents() {
        const section = this.gameContainer?.querySelector('.container-contents-section');
        if (section && this.contents.length === 0) section.hidden = true;
    }

    /**
     * The topic-clue view when this object is a suspect's unspent break-in, else null. Checked inline,
     * so a scenario without topicClues never loads the picker module.
     */
    unspentBreakInView() {
        if (this.mode === 'npc') return null;
        const id = this.containerItem?.scenarioData?.id;
        let view = null;
        try { view = typeof window.deductionRuntime?.topicClues === 'function' ? window.deductionRuntime.topicClues() : null; } catch (e) { view = null; }
        view = view || window.gameScenario?.social?.deduction?.topicClues;
        const breakIns = view?.breakIns;
        if (!id || !breakIns || typeof breakIns !== 'object') return null;
        return Object.values(breakIns).some((b) => b && b.object === id && b.used !== true) ? view : null;
    }

    /** True while the "Look for:" picker is up or still loading: no "This container is empty." under it. */
    breakInPickerUp() {
        return !this._breakInDone && !!this.unspentBreakInView();
    }

    showEmptyLineIfEmpty() {
        if (this.desktopMode || this.contents.length !== 0) return;
        if (this._breakInFound) { this.hideEmptyContents(); return; }
        const grid = this.gameContainer?.querySelector('#container-contents-grid');
        if (grid && !grid.querySelector('.empty-contents')) grid.innerHTML = '<p class="empty-contents">This container is empty.</p>';
    }

    createNPCUI() {
        // NPC mode - show NPC avatar and offer items
        let avatarHtml = '';
        if (this.npcAvatar) {
            avatarHtml = `<img src="${escapeHtml(this.npcAvatar)}" alt="${escapeHtml(this.npcDisplayName)}" class="npc-avatar" style="width: 80px; height: 80px; border-radius: 50%; margin-bottom: 15px; display: block; margin-left: auto; margin-right: auto;">`;
        }
        
        this.gameContainer.innerHTML = `
            <div class="container-minigame npc-mode">
                ${avatarHtml}
                <h3 style="text-align: center; margin-bottom: 20px;">${escapeHtml(displayDashes(this.npcDisplayName || 'NPC'))} offers you items</h3>
                <div class="container-contents-section">
                    <h4 style="text-align: center;">Available Items</h4>
                    <div class="container-contents-grid" id="container-contents-grid">
                        <!-- Contents will be populated here -->
                    </div>
                </div>
            </div>
        `;
    }
    
    createStandardUI() {
        this.gameContainer.innerHTML = `
            <div class="container-minigame">
                <div class="container-image-section">
                    ${this.containerImageHtml()}
                    <div class="container-info">
                        <h4>${escapeHtml(displayDashes(this.containerItem.scenarioData.name))}</h4>
                        <p>${escapeHtml(displayDashes(this.headerObservations()))}</p>
                    </div>
                </div>

                <div class="container-contents-section">
                    <h4>Contents</h4>
                    <div class="container-contents-grid" id="container-contents-grid">
                        <!-- Contents will be populated here -->
                    </div>
                </div>
                
                ${this.isTakeable ? '<div class="container-actions"><button class="minigame-button" id="take-container-btn">Take Container</button></div>' : ''}
            </div>
        `;
    }
    
    /**
     * A share's folder window (UX feedback slice 2a, main3-08): the header with the share's
     * icon and short name, then a window whose title bar carries the UNC path, over the file
     * list (the standard contents grid, so taking, reading and Copy / Move work as before).
     */
    createShareFolderUI() {
        const data = this.containerItem.scenarioData;
        const { name, unc } = shareLabelParts(data.name);
        const host = unc ? unc.replace(/^\\\\/, '').split('\\')[0] : '';
        // The mapped stub has no observations; it gets the same line as a share opened from
        // the network view (slice 2a review R1 n3)
        const observations = this.headerObservations() || (host ? `A file share on ${host}.` : '');
        if (this.pcMonitor) {
            // On the monitor's screen (UX slice 2c): the folder window over the wallpaper, the
            // description in its status bar, the header picture dropped
            this.gameContainer.innerHTML = `
            <div class="share-folder-layout pc-share">
            <div class="container-minigame share-folder">
                <div class="share-folder-window">
                    <div class="desktop-window-titlebar share-folder-titlebar">
                        <img class="share-folder-icon" src="${escapeHtml(data.iconImage || SHARE_ICON)}" alt="">
                        <span class="share-folder-path">${escapeHtml(unc || name)}</span>
                        <button type="button" class="pc-window-close" id="pc-share-close" aria-label="Close folder" title="Close folder"></button>
                    </div>
                    <div class="container-contents-grid share-folder-files pixel-scroll" id="container-contents-grid">
                        <!-- Files will be populated here -->
                    </div>
                    <div class="share-folder-status pixel-scroll">${escapeHtml(displayDashes(observations))}</div>
                </div>
            </div>
            </div>
        `;
            this.mountTaskbar(this.gameContainer.querySelector('.share-folder-layout.pc-share'), { windowTitle: name });
            // The window's X closes the folder, back to where it came from; the bezel X closes the PC
            bindPcWindowCloses(this);
            return;
        }
        this.gameContainer.innerHTML = `
            <div class="share-folder-layout">
            <div class="container-image-section">
                ${this.containerImageHtml('share-header-icon')}
                <div class="container-info">
                    <h4>${escapeHtml(displayDashes(name))}</h4>
                    <p>${escapeHtml(displayDashes(observations))}</p>
                </div>
            </div>
            <div class="container-minigame share-folder">
                <div class="share-folder-window">
                    <div class="desktop-window-titlebar share-folder-titlebar">
                        <img class="share-folder-icon" src="${escapeHtml(data.iconImage || SHARE_ICON)}" alt="">
                        <span class="share-folder-path">${escapeHtml(unc || name)}</span>
                    </div>
                    <div class="container-contents-grid share-folder-files" id="container-contents-grid">
                        <!-- Files will be populated here -->
                    </div>
                </div>
            </div>
            </div>
        `;
        // The folder icon at exactly x2 (26x18 drawn 52x36), centred in the 80px header box
        fitWholeScale(this.gameContainer.querySelector('.share-header-icon'), 80, { maxScale: 2, pad: true });
    }

    /** The signed-in account with Switch user and Sign out, for a sign-in desktop's header. */
    accountBarHtml() {
        const session = this.loginSession();
        if (!session) return '';
        const name = session.displayName || session.username;
        if (this.relay || session.relay === true) return relayAccountBarHtml(session);
        const linkName = this.remote ? (window.networkLinks?.get?.(this.remote.footholdId)?.name || 'your link') : null;
        const remoteLine = this.isRemoteView(session) ? this.remoteViewLineHtml(session) : this.remote
            ? `
                    <div class="desktop-remote-line">Remote session through ${escapeHtml(displayDashes(linkName))}</div>`
            : (this.fromRoute ? `
                    <div class="desktop-remote-line">${escapeHtml(displayDashes(this.fromSessionText()))}</div>` : '');
        const claim = claimLineText(session);
        const claimLine = claim ? `
                    <div class="desktop-claim-line">${escapeHtml(claim)}</div>` : '';
        const who = session.via === 'claim'
            ? `Using ${escapeHtml(name)}'s session (${escapeHtml(session.username)})`
            : `Signed in as ${escapeHtml(name)} (${escapeHtml(session.username)})`;
        // A keyring credential session adds how it signed in (K3a 8.1)
        const credLine = credentialSessionLine(session);
        const whoLines = credLine
            ? `${who}<span class="desktop-account-credential">${credentialLineHtml(session)}</span>` : who;
        return `${remoteLine}${claimLine}
                    <div class="desktop-account-bar">
                        <span class="desktop-account-name">${whoLines}</span>
                        <span class="desktop-account-actions">
                            <button type="button" class="minigame-button desktop-account-btn" id="desktop-switch-user">Switch user</button>
                            <button type="button" class="minigame-button desktop-account-btn" id="desktop-sign-out">Sign out</button>
                        </span>
                    </div>`;
    }

    createDesktopUI() {
        if (this.pcMonitor) { this.createMonitorDesktopUI(); return; }
        this.gameContainer.innerHTML = `
            <div class="container-image-section">
                ${this.containerImageHtml()}
                <div class="container-info">
                    <h4>${escapeHtml(displayDashes(this.containerItem.scenarioData.name))}</h4>${this.accountBarHtml()}
                    <p>${escapeHtml(displayDashes(this.headerObservations()))}</p>
                </div>
            </div>
            <div class="container-minigame desktop-mode">
                <div class="container-monitor-bezel">
                    <div class="desktop-background">
                        <div class="desktop-wallpaper"></div>
                        <div class="desktop-icons" id="desktop-icons">
                            <!-- Desktop icons will be populated here -->
                        </div>
                    </div>
                    
                </div>

                <div class="desktop-taskbar">
                    <div class="desktop-actions">
                        ${this.isTakeable ? '<button class="minigame-button" id="take-container-btn">Take Container</button>' : ''}
                    </div>
                </div>
            </div>
        `;
        titleCredentialLabels(this.gameContainer);

        if (!this.pcMonitor && this.containerItem.scenarioData.postitNote && this.containerItem.scenarioData.showPostit) {
            const postit = document.createElement('div');
            postit.className = 'postit-note';
            postit.innerHTML = escapeHtmlKeepWords(displayDashes(this.containerItem.scenarioData.postitNote));
            makeDraggable(postit);
            // Stuck on the monitor's frame, not loose in the page (it landed at the window's edge).
            const monitor = this.gameContainer.querySelector('.container-minigame.desktop-mode');
            (monitor || this.gameContainer).appendChild(postit);
        }
    }
    
    /**
     * The desktop on the monitor's screen (UX slices 2c and 6): a top strip only for a claimed
     * or remote session's notice, a slim status line with the PC's observations (only when it
     * has some), the icons on the wallpaper, and
     * the taskbar with Start, the account and the computer name (utils/pc-taskbar.js). The PC's
     * name is on the bezel's top strip and the post-it on the frame.
     */
    createMonitorDesktopUI() {
        const notices = this.sessionNoticesHtml();
        // The world menu's rule (utils/pc-observations.js worldObservations): a PC with a password
        // or sign-in drops its observations once unlocked, as they describe the lock ("password
        // locked", m01 Derek's PC, PC polish 1). This desktop only shows unlocked, so such a PC
        // shows none; a PC with no lock keeps them.
        const lockType = this.containerItem?.scenarioData?.lockType;
        // A laptop desktop has no status line, account or Start: its own strip and bar (laptop-home.js)
        const observations = (this.laptopDesktop || lockType === 'login' || lockType === 'password') ? '' : this.headerObservations();
        this.gameContainer.innerHTML = `
            <div class="container-minigame desktop-mode pc-desktop">
                ${notices ? `<div class="pc-desktop-topbar">${notices}
                </div>` : ''}
                ${observations ? `<div class="pc-desktop-status pixel-scroll">${escapeHtml(displayDashes(observations))}</div>` : ''}
                <div class="pc-desktop-tools pixel-scroll"></div>
                <div class="desktop-background pixel-scroll">
                    <div class="desktop-icons" id="desktop-icons">
                        <!-- Desktop icons will be populated here -->
                    </div>
                </div>
                <div class="desktop-more" hidden aria-hidden="true"><span class="desktop-more-arrow"></span><span class="desktop-more-text">${DESKTOP_MORE_BELOW_TEXT}</span></div>
            </div>
        `;
        if (!this.laptopDesktop) this.mountTaskbar(this.gameContainer.querySelector('.pc-desktop'));
        // One holder for both controls: one row of small buttons on a compact screen (CSS)
        const tools = this.gameContainer.querySelector('.pc-desktop-tools');
        this.mountCachedAccounts(tools); // S5b
        this.mountRecords(tools); // H7b R1
        this.decorateRemoteView(this.loginSession());
        this.watchDesktopScroll();
    }

    /**
     * S5b: the "Cached accounts" control on a sign-in desktop, shown only while the client holds an
     * admin session at this PC (the server decides every collect). Sends the desktop's own route.
     */
    mountCachedAccounts(host) {
        if (!host || !this.loginPcId || this.mode === 'npc') return;
        const pcId = this.loginPcId;
        const session = this.loginSession();
        const route = this.remote?.footholdId ? { foothold: this.remote.footholdId }
            : (this.relay || session?.relay === true ? { relay: true }
                : (this.fromRoute?.fromPcId ? { from: this.fromRoute.fromPcId } : null));
        this.cachedAccounts?.destroy?.();
        this.cachedAccounts = mountCachedAccountsPanel(host, { pcId, route, isAdmin: () => window.pcSessions?.sessionAdmin?.(pcId) === true });
    }

    /**
     * H7b R1: the staff desk's records button, only when the desktop answer carried `records`. The module
     * loads then and not before, so no other mission fetches it.
     */
    mountRecords(host) {
        this.records?.destroy?.();
        this.records = null;
        const records = this.desktopRecords;
        if (!host || !records || !this.loginPcId || this.mode === 'npc') return null;
        const pcId = this.loginPcId;
        return import('./records-panel.js').then((R) => {
            // closed, or drawn again, while the module was on its way
            if (!host.isConnected || this.desktopRecords !== records || host.querySelector('.records-panel')) return;
            this.records = R.mountRecordsPanel(host, { pcId, records });
        }).catch((e) => console.warn('[records] panel not loaded', e));
    }

    /** A sign-in desktop's remote and claim lines (the account itself is on the taskbar). */
    sessionNoticesHtml() {
        const session = this.loginSession();
        if (!session) return '';
        // A relay desktop: the header and whose session it is (K3c, 8.3); no link line
        if (this.relay || session.relay === true) {
            return `
                    <div class="desktop-remote-line">${escapeHtml(RELAY_HEADER_TEXT)}</div>
                    <div class="desktop-claim-line">${escapeHtml(displayDashes(relayAccountText(session.displayName || session.username, session.username)))}</div>`;
        }
        const linkName = this.remote ? (window.networkLinks?.get?.(this.remote.footholdId)?.name || 'your link') : null;
        const remoteLine = this.isRemoteView(session) ? this.remoteViewLineHtml(session) : this.remote ? `
                    <div class="desktop-remote-line">Remote session through ${escapeHtml(displayDashes(linkName))}</div>`
            : (this.fromRoute ? `
                    <div class="desktop-remote-line">${escapeHtml(displayDashes(this.fromSessionText()))}</div>` : '');
        const claim = claimLineText(session);
        const claimLine = claim ? `
                    <div class="desktop-claim-line">${escapeHtml(claim)}</div>` : '';
        // A token session's minutes left sit in the top strip, where a player working in the
        // desktop sees them without opening Start (K5). refreshTokenLines rewrites it.
        const tokenText = session.kind === 'token' ? credentialSessionLine(session) : null;
        const tokenLow = typeof session.tokenSecondsLeft === 'number' && session.tokenSecondsLeft < 60;
        const tokenLine = tokenText ? `
                    <div class="desktop-claim-line desktop-token-line${tokenLow ? ' desktop-token-line-low' : ''}">${escapeHtml(displayDashes(tokenText))}</div>` : '';
        return `${remoteLine}${claimLine}${tokenLine}`;
    }

    /** "Remote session from {fromHost}" for a desktop reached from another desktop (K4). */
    fromSessionText() {
        const s = window.pcSessions?.get?.(this.loginPcId);
        const host = s?.fromHost || this.fromRoute?.fromHost || this.fromRoute?.fromPcId || 'another PC';
        return `Remote session from ${host}`;
    }

    /** The desktop lockable this view belongs to: itself, the share's parent, or the kept one. */
    desktopLockable() {
        if (this.desktopMode) return this.containerItem;
        if (this.parentLockable) return this.parentLockable;
        return rememberedDesktop(this.monitorPcId())?.containerItem || null;
    }

    /**
     * The taskbar and start panel along the bottom of the screen (UX slice 6) for a desktop or
     * a share window opened from one. A share opened from the network view has no PC, so none.
     */
    mountTaskbar(host, { windowTitle = '' } = {}) {
        if (!this.pcMonitor || !host || this.mode === 'npc') return;
        const pcId = this.monitorPcId();
        if (!pcId) return;
        const desktop = this.desktopLockable();
        const pcData = desktop?.scenarioData || findPcData(pcId);
        const session = window.pcSessions?.get?.(pcId) || null;
        const relay = !!this.relay || desktop?.scenarioData?.remote?.relay === true || session?.relay === true;
        const remote = relay ? null : (this.remote || this.fromRoute || desktop?.scenarioData?.remote || (session?.remote === true ? { footholdId: session.footholdId } : null));
        const linkName = remote?.footholdId ? (window.networkLinks?.get?.(remote.footholdId)?.name || null) : null;
        // K4: a desktop reached from another desktop names that desktop on the start panel
        const fromHost = !remote?.footholdId && (remote?.fromPcId || session?.fromPcId)
            ? (session?.fromHost || remote?.fromHost || remote?.fromPcId || session?.fromPcId) : null;
        let places;
        if (this.desktopMode) {
            places = (this.contents || []).filter(i => i?.type === 'network_share' && i.id);
            rememberDesktop(pcId, { containerItem: this.containerItem, places });
        } else {
            places = rememberedDesktop(pcId)?.places || [];
        }
        const model = pcTaskbarModel({ pcData, session, remote: !!remote, relay, linkName, fromHost, places, lockSupported: lockSupported(), canLock: window.pcSessions?.canLock?.(pcId), canSwitch: !!desktop && window.pcSessions?.canSwitchUser?.(pcId) !== false });
        this.taskbarModel = model;
        this.taskbar = mountPcTaskbar(host, model, {
            windowTitle,
            takeable: this.isTakeable && this.desktopMode,
            // A filed or link-reached session leaves out a Start with nothing in it (35)
            hideIdleStart: this.isFiledOrLinkedSession(),
            shareIcon: SHARE_ICON,
            onPlace: (p) => this.taskbarPlace(p),
            onAction: (a) => this.taskbarAction(a, pcId)
        });
        this.startTokenLineTimer(pcId);
    }

    /**
     * Keyring K5: a session token's bar line ("with a session token, about {n} min left") steps
     * down each minute, read from the client's own timer in pc-sessions.js (no request). Runs
     * only for a token session; cleanup() stops it.
     */
    startTokenLineTimer(pcId) {
        this.stopTokenLineTimer();
        if (window.pcSessions?.get?.(pcId)?.kind !== 'token') return;
        this._tokenLineTimer = setInterval(() => {
            const session = window.pcSessions?.get?.(pcId);
            if (!session || session.kind !== 'token') { this.stopTokenLineTimer(); return; }
            refreshTokenLines(this.gameContainer, session);
        }, TOKEN_LINE_REFRESH_MS);
    }

    stopTokenLineTimer() {
        if (this._tokenLineTimer) clearInterval(this._tokenLineTimer);
        this._tokenLineTimer = null;
    }

    /** Start panel Places: the desktop, or a mapped share (opened as from the desktop). */
    taskbarPlace(place) {
        if (place?.kind === 'share') {
            // Opened from the Start panel by a key: the share takes the entry focus, as from an icon
            this.openedByKey = place.byKey === true;
            try { this.openMappedShare(place.item, this.desktopLockable()); } finally { this.openedByKey = false; }
            return;
        }
        if (place?.kind !== 'desktop' || this.desktopMode) return;
        // A share window's own Close goes back to the desktop it came from
        if (this.parentLockable) { this.closeByPlayer(); return; }
        const desktop = this.desktopLockable();
        this.exitReason = 'share';
        this.complete(false);
        if (desktop && typeof window.startContainerMinigame === 'function') window.startContainerMinigame(desktop, null, false, true);
    }

    /** Start panel Lock, Switch user and Sign out (through pc-sessions.js). */
    taskbarAction(action, pcId) {
        if (action === 'signout') { window.pcSessions?.signOut?.(pcId); return; }
        // A relay's Disconnect is POST /logout, as Sign out (K3c, 8.3)
        if (action === 'disconnect') { window.pcSessions?.signOut?.(pcId, { message: RELAY_DISCONNECTED_TEXT }); return; }
        // A refusal shows inside the monitor; on success pc-sessions.js closes this view
        if (action === 'lock') { lockPcSession(pcId, { onRefuse: (msg) => this.taskbar?.notice?.(displayDashes(msg)) }); return; }
        if (action === 'switch') this.switchUser();
    }

    /**
     * Switch user: the sign-in screen replaces this view; the session stays until another
     * account signs in, and leaving the screen comes back to the desktop.
     */
    switchUser() {
        const desktop = this.desktopLockable();
        if (!desktop) return;
        const dr = desktop.scenarioData?.remote;
        // K4: a desktop reached from another desktop switches on the same from screen
        const remote = dr?.footholdId ? dr : (dr?.fromPcId ? { fromPcId: dr.fromPcId, fromHost: dr.fromHost || null } : null);
        this.exitReason = 'switch';
        // A remote desktop's Switch user is the remote screen: no tiles, no sticky note.
        // It starts at once and replaces this view; if it did not, this view is still open
        // and its own Close must land as a close (review R1 minor 1)
        window.openLoginSignIn?.(desktop, remote ? { switching: true, remote } : { switching: true });
        if (remote && window.MinigameFramework?.currentMinigame === this && !this._ending) this.exitReason = 'close';
    }

    /**
     * The icon area scrolls inside the screen when the icons run past its bottom (R2 M2): the
     * pixel scrollbar, and "More below" under it while there is more to see, as in the
     * network view. Re-checked on scroll, on a resize and once the fonts are in.
     */
    watchDesktopScroll() {
        const area = this.gameContainer?.querySelector?.('.pc-desktop > .desktop-background');
        const more = this.gameContainer?.querySelector?.('.pc-desktop > .desktop-more');
        if (!area || !more) return;
        this.desktopScrollArea = area;
        this.desktopMoreElement = more;
        // A tap on the strip scrolls the icons on; a swipe on it scrolls them (AFTER_RELEASE row 60)
        this._stopDesktopMoreTaps?.();
        this._stopDesktopMoreTaps = scrollOnWhenTapped(area, more, { root: area.parentElement || area });
        this.addEventListener(area, 'scroll', () => this.updateDesktopScrollCue());
        if (typeof window !== 'undefined') this.addEventListener(window, 'resize', () => this.updateDesktopScrollCue());
        if (typeof document !== 'undefined') document.fonts?.ready?.then?.(() => this.updateDesktopScrollCue());
    }

    /** Short screens: put the desktop's icons back where they were before a file was opened. */
    restoreDesktopScroll() {
        const top = desktopScrolls.get(this.containerItem);
        desktopScrolls.delete(this.containerItem); // once
        const area = this.desktopScrollArea;
        if (!top || !area || !window.matchMedia?.('(max-height: 450px)').matches) return;
        const restore = () => { area.scrollTop = top; this.updateDesktopScrollCue(); };
        restore();
        // Again once laid out: the panels and fonts above the icons can still change the height
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(restore);
        document.fonts?.ready?.then?.(restore);
    }

    /** Show "More below" while the desktop's icons run past the icon area's bottom edge. */
    updateDesktopScrollCue() {
        const area = this.desktopScrollArea;
        const more = this.desktopMoreElement;
        if (!area || !more || more.isConnected === false) return false;
        const below = (area.scrollHeight - area.clientHeight - area.scrollTop) > 2;
        const was = more.hidden;
        more.hidden = !below;
        // The centred words at an even width, so they land on a whole pixel (as a share's names)
        if (below && was) evenShareLabels(more, '.desktop-more-text');
        return below;
    }

    populateContents() {
        if (this.desktopMode) {
            this.populateDesktopIcons();
        } else {
            this.populateStandardContents();
        }
    }
    
    populateStandardContents() {
        const contentsGrid = document.getElementById('container-contents-grid');
        if (!contentsGrid) return;

        // A share opened by a key takes the entry focus once, and only if the player has not
        // moved it while the contents loaded (to the X, the Start button)
        let takeEntryFocus = this.params?.focusEntry === true;
        if (takeEntryFocus) {
            this.params = { ...this.params, focusEntry: false }; // once
            const active = document.activeElement;
            takeEntryFocus = !active || active === document.body || !active.isConnected;
        }

        if (this.contents.length === 0) {
            // Under a break-in's "Look for:" picker the grid stays blank until the picker is gone
            contentsGrid.innerHTML = this.breakInPickerUp() || this._breakInFound ? '' : '<p class="empty-contents">This container is empty.</p>';
            if (this._breakInFound) this.hideEmptyContents();
            // A share opened by a key with nothing in it: the grid takes the focus, not the body
            if (takeEntryFocus) {
                if (!contentsGrid.hasAttribute('tabindex')) contentsGrid.setAttribute('tabindex', '-1');
                contentsGrid.focus?.({ preventScroll: true });
            }
            return;
        }
        
        this.contents.forEach((item, index) => {
            const slot = document.createElement('div');
            slot.className = 'container-content-slot';
            
            const itemImg = document.createElement('img');
            itemImg.className = 'container-content-item';
            // An item may override its icon with an explicit path (e.g. a .zip archive on a
            // desktop that has no object sprite of its own).
            itemImg.src = item.iconImage || (item.type === 'folder' ? SHARE_ICON : objectIconUrl(item, inventoryImageKey));
            itemImg.alt = item.name;
            onIconError(itemImg, item, inventoryImageKey);
            // No tooltip that repeats the name printed under the item (slice 2a review R1 m1);
            // a share's UNC path, which the label leaves out, is its title below
            
            // Add item data
            itemImg.scenarioData = item;
            itemImg.name = item.type;
            itemImg.objectId = `container_${index}`;
            
            // Add click handler for all items (both takeable and interactive)
            const shareParts = item.type === 'network_share' ? shareLabelParts(item.name) : null;
            if (shareParts) {
                // A mapped share (4.5): its own folder, never the generic flow
                if (!item.iconImage) itemImg.src = SHARE_ICON;
                if (shareParts.unc) itemImg.title = shareParts.unc;
                itemImg.addEventListener('click', () => this.openMappedShare(item));
            } else if (this.offersTransfer(item)) {
                // A takeable file from a sign-in desktop offers Open / Copy / Move first
                itemImg.addEventListener('click', () => this.showTransferDialog(item, itemImg));
            } else if (this.isInteractiveItem(item)) {
                // Check if this is an interactive item that should trigger a minigame
                itemImg.addEventListener('click', () => this.handleInteractiveItem(item, itemImg));
            } else if (item.takeable) {
                // Regular takeable items
                itemImg.addEventListener('click', () => this.takeItem(item, itemImg));
            }
            
            // A name under every item, so the player can read what is inside without
            // hovering each one (UX pass, 2026-11-12)
            const label = document.createElement('div');
            label.className = 'container-content-label';
            label.textContent = displayDashes((shareParts ? shareParts.name : item.name) ?? '');

            // In a share's folder window a file is drawn at a whole-number scale that fills
            // a 64px cell (a 16px glyph at x4), not the grid's x2 (slice 2a review R1 M2)
            if (this.shareFolder) fitWholeScale(itemImg, 64);

            // Keyboard: the slot is a button named by the item (the picture's alt is the same
            // name); Enter or Space does what a click on the picture does. Every item is a
            // stop in visual order, as a desktop's icons are. One with no click action
            // (nothing to take or open) is still reachable, so its name can be read, and
            // says it is unavailable.
            const acts = !!(shareParts || this.offersTransfer(item) || this.isInteractiveItem(item) || item.takeable);
            if (acts) itemImg.style.cursor = 'pointer';
            slot.tabIndex = 0;
            slot.setAttribute('role', 'button');
            const slotName = label.textContent || item.name || item.type || 'Item';
            // A share's UNC path is not in the label; the slot carries it as a tooltip and in its name
            slot.setAttribute('aria-label', shareParts?.unc ? `${slotName}, ${shareParts.unc}` : slotName);
            if (shareParts?.unc) slot.title = shareParts.unc;
            // Nothing to take or open: a click on the picture does nothing, so Enter and Space
            // stay silent too (the slot is dimmed, dashed and has no pointer cursor in CSS)
            if (!acts) slot.setAttribute('aria-disabled', 'true');
            slot.addEventListener('keydown', (e) => {
                if (e.target !== slot || (e.key !== 'Enter' && e.key !== ' ')) return;
                e.preventDefault();
                e.stopPropagation();
                if (e.repeat || !acts) return;
                swallowHeldKey(e.key);
                this.openedByKey = true;
                try { itemImg.click(); } finally { this.openedByKey = false; }
            });
            // A click on the slot's name or margin does what a click on the picture does: the
            // slot is a button, and a player clicks the name as often as the picture (fixture C
            // newcomer playtest: "Baptiste's bag" did nothing when its name was clicked)
            slot.addEventListener('click', (e) => {
                if (!acts || e.target === itemImg) return;
                itemImg.click();
            });

            slot.appendChild(itemImg);
            slot.appendChild(label);
            contentsGrid.appendChild(slot);
        });
        if (this.shareFolder) evenShareLabels(contentsGrid);
        else fitContentLabels(contentsGrid);        // A share opened by a key: its first item, else the grid (an empty share), has the focus
        if (takeEntryFocus) {
            const first = contentsGrid.querySelector('.container-content-slot');
            if (first) first.focus?.({ preventScroll: true });
            else {
                if (!contentsGrid.hasAttribute('tabindex')) contentsGrid.setAttribute('tabindex', '-1');
                contentsGrid.focus?.({ preventScroll: true });
            }
        }
        // Back from a note read on pickup: same scroll position, focus kept inside the frame
        if (this.params?.fromReturn) {
            const top = Number(this.params.scrollTop);
            if (Number.isFinite(top) && top > 0) {
                // The scroller is an ancestor, not the grid. Again after the label re-fit
                // (next frame, and once the pixel font arrives) changes the row heights.
                const restore = () => { const sc = scrollingAncestor(contentsGrid); if (sc) sc.scrollTop = top; };
                restore();
                if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(restore));
                if (typeof document !== 'undefined' && document.fonts?.load) document.fonts.load('16px GNF').then(() => requestAnimationFrame?.(restore), () => {});
            }
            // A note taken by key: the slot now at its place (the next note), else the last
            const back = this.params.slotReturn;
            const stops = Array.from(contentsGrid.querySelectorAll('.container-content-slot'));
            if (back && back.byKey === true && stops.length) {
                const at = Math.max(0, Math.min(Number(back.index) || 0, stops.length - 1));
                stops[at].focus?.({ preventScroll: true });
            } else {
                if (!contentsGrid.hasAttribute('tabindex')) contentsGrid.setAttribute('tabindex', '-1');
                contentsGrid.focus?.({ preventScroll: true });
            }
        }
    }
    
    populateDesktopIcons() {
        const desktopIcons = document.getElementById('desktop-icons');
        if (!desktopIcons) return;
        // A laptop desktop shows only the apps whose condition holds, and redraws live
        const shown = this.laptopDesktop ? this.laptopShownContents() : this.contents;
        if (this.laptopDesktop) {
            desktopIcons.innerHTML = '';
            this.watchLaptop();
            this.openAskedApp(shown);
            if (this.params?.laptopNotice) {
                this.showLaptopNotice(this.params.laptopNotice);
                this.params.laptopNotice = '';
            }
        }
        
        if (shown.length === 0) {
            desktopIcons.innerHTML = '<div class="empty-desktop">Desktop is empty</div>';
            if (this.laptopDesktop) desktopIcons.firstChild.textContent = 'No apps yet.';
            else if (this.remote) {
                // The same words on every remote PC: different ones would show which has more to look at
                desktopIcons.firstChild.textContent = 'No files on this desktop.';
                desktopIcons.firstChild.classList.add('empty-desktop-remote');
            }
            // A note read from the last icon: the desktop itself takes the focus back
            this.focusReturnedIcon(desktopIcons);
            return;
        }
        
        const names = desktopNames(shown);
        shown.forEach((item, index) => {
            const icon = document.createElement('div');
            icon.className = 'desktop-icon';
            if (this._laptopFresh?.has(item.id)) icon.classList.add('laptop-app-new');
            
            const iconImg = document.createElement('img');
            iconImg.className = 'desktop-icon-image';
            iconImg.src = item.iconImage || (this.laptopDesktop && window.laptopApps?.iconFor?.(item)) || (item.type === 'folder' ? SHARE_ICON : objectIconUrl(item, inventoryImageKey));
            iconImg.alt = ''; // the icon's aria-label carries the name once
            onIconError(iconImg, item, inventoryImageKey);
            
            const iconLabel = document.createElement('div');
            iconLabel.className = 'desktop-icon-label';
            iconLabel.dir = 'auto';
            iconLabel.textContent = displayDashes(item.name);
            
            // Add item data
            iconImg.scenarioData = item;
            iconImg.name = item.type;
            iconImg.objectId = `desktop_${index}`;
            
            // Add click handler for all items (both takeable and interactive)
            icon.style.cursor = 'pointer';
            
            // A mapped share (4.5) opens as a folder fetched from the server, never through
            // handleObjectInteraction or POST /unlock
            if (this.laptopDesktop && window.laptopApps?.isApp?.(item)) {
                // A laptop app (laptop-apps.js): opens its screen, and its X comes back here.
                // data-laptop-app is also the tutorial's highlight hook (tutorial-casebook.js targetFor)
                icon.dataset.laptopApp = item.laptopApp.kind;
                icon.addEventListener('click', () => this.openLaptopApp(item));
            } else if (item.type === 'network_share') {
                if (!item.iconImage) iconImg.src = SHARE_ICON;
                // The share's name under the icon; its UNC path in the tooltip, as the full
                // path wrapped into a block of tiny text (UX feedback slice 2a, main3-05)
                const { unc } = shareLabelParts(item.name);
                iconLabel.textContent = displayDashes(names[index]);
                if (unc) icon.title = unc;
                icon.dataset.resourceId = item.id || '';
                icon.addEventListener('click', () => this.openMappedShare(item));
            } else if (this.offersTransfer(item)) {
                // A takeable file from a sign-in desktop offers Open / Copy / Move first
                icon.addEventListener('click', () => this.showTransferDialog(item, iconImg));
            } else if (this.isInteractiveItem(item)) {
                // Check if this is an interactive item that should trigger a minigame
                icon.addEventListener('click', () => this.handleInteractiveItem(item, iconImg));
            } else if (item.takeable) {
                // Regular takeable items
                icon.addEventListener('click', () => this.takeItem(item, iconImg));
            }
            
            // A whole-number scale in the icon's 56px box (48 plus its 4px padding): a 16px
            // glyph at x3 as before, the 26x18 share folder at x2 (it was 1.85x; UX slice 2a
            // R2 m2). The padding takes up what the picture leaves, so the box keeps its size.
            // A laptop's apps are drawn about twice as big (48px on a short screen)
            const laptopBox = this.laptopDesktop ? (window.innerHeight <= 450 ? 48 : 64) : 0;
            fitWholeScale(iconImg, laptopBox || 56, { pad: true, onlyIfFits: true, ...(laptopBox ? { maxScale: 4 } : {}) });

            // Keyboard: the icon is a button named by the whole file name; Enter or Space opens
            // it as a click does, and a clipped name shows in full while it is hovered or focused
            icon.tabIndex = 0;
            icon.setAttribute('role', 'button');
            icon.setAttribute('aria-label', iconLabel.textContent);
            icon.addEventListener('keydown', (e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                e.stopPropagation();
                if (e.repeat) return;
                swallowHeldKey(e.key);
                // A key opened it: the Copy / Move dialog takes the focus and hands it back
                this.openedByKey = true;
                try { icon.click(); } finally { this.openedByKey = false; }
            });
            // Hover and keyboard focus both open a clipped name; it closes only when neither holds
            const matches = (q) => { try { return icon.matches(q); } catch (_) { return false; } };
            const wanted = () => matches(':hover') || matches(':focus-visible')
                || (icon._keyReturn === true && document.activeElement === icon);
            icon.labelWanted = wanted;
            const open = () => {
                if (!expandIconLabel(iconLabel)) return;
                keepLabelInView(iconLabel, icon.closest?.('.desktop-background'));
                this.updateDesktopScrollCue();
            };
            icon.openLabel = open;
            const close = () => {
                if (wanted()) return;
                if (collapseIconLabel(iconLabel)) this.updateDesktopScrollCue();
            };
            // A mouse only: a tap fires pointerenter too, and its :hover sticks, so a touch
            // would leave the label open after the reader closed
            icon.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') open(); });
            icon.addEventListener('pointerleave', close);
            icon.addEventListener('focus', () => {
                let visible = true;
                try { visible = icon.matches(':focus-visible'); } catch (_) { /* older engines */ }
                if (visible) open();
            });
            icon.addEventListener('blur', () => { icon._keyReturn = false; close(); });
            icon.itemKey = iconKeyOf(item);

            icon.appendChild(iconImg);
            icon.appendChild(iconLabel);
            // A laptop app with something new: its count in a bordered square (laptop-badges.js)
            const unread = this.laptopDesktop ? (window.laptopHome?.unreadMail?.(item) || 0) : 0;
            const badgeN = unread || (this.laptopDesktop && item.laptopApp?.badge ? (window.laptopBadges?.count?.(item.laptopApp.badge) || 0) : 0);
            if (badgeN > 0) {
                const badge = document.createElement('span');
                badge.className = 'laptop-app-badge';
                badge.textContent = String(badgeN);
                icon.appendChild(badge);
                icon.setAttribute('aria-label', `${iconLabel.textContent}, ${badgeN} ${unread ? 'unread' : 'new'}`);
            }
            desktopIcons.appendChild(icon);
        });
        // On the monitor a label is a backed box as wide as its text (R2 m3): an even width,
        // so centring it under the icon lands on a whole pixel
        fitIconLabels(desktopIcons);
        // The laptop's "What's new" strip, state lines and network name (laptop-home.js)
        if (this.laptopDesktop) window.laptopHome?.decorate?.(this, shown);
        if (this.pcMonitor) evenShareLabels(desktopIcons, '.desktop-icon-label');
        // After the labels are fitted, so a focus-visible icon opens its clipped label
        this.focusReturnedIcon(desktopIcons);
        this.restoreDesktopScroll(); // after the focus, which scrolls only as far as its icon
        this.updateDesktopScrollCue();
        if (this.desktopMoreElement && typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => this.updateDesktopScrollCue());
        }
    }
    
    /**
     * After the reader a file was opened in closes: focus that file's icon again if it is
     * still here. Only when a key opened the file does the icon show its frame and its full
     * name; after a mouse open the focus is not taken at all, because Chrome would show the
     * keyboard frame after the Esc that closed the reader. Never from a text field.
     */
    focusReturnedIcon(grid) {
        const mark = this.params?.focusReturn;
        if (mark) this.params = { ...this.params, focusReturn: null }; // once
        if (!mark || mark.byKey !== true) return;
        const active = typeof document !== 'undefined' ? document.activeElement : null;
        if (active && !grid.contains(active)
            && active.matches?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
        const icons = Array.from(grid.children).filter(el => el.classList?.contains('desktop-icon'));
        let icon = icons.find(el => el.itemKey === mark.key);
        if (!icon && Number.isInteger(mark.index)) {
            // The file is gone (a note is taken as it is read): the icon now at its place, else
            // the last one, else the desktop itself. Never the body.
            icon = icons[Math.max(0, Math.min(mark.index, icons.length - 1))];
            if (!icon) {
                const desk = grid.closest?.('.desktop-background') || grid;
                if (!desk.hasAttribute?.('tabindex')) desk.setAttribute?.('tabindex', '-1');
                desk.focus?.({ preventScroll: true });
                return;
            }
        }
        // An icon the laptop's notepad stands in for hands its focus to the notepad
        if (icon?.hidden) icon = grid.closest?.('.desktop-background')?.querySelector('.laptop-pad');
        if (!icon) return;
        icon._keyReturn = true;
        icon.focus?.({ preventScroll: true });
        icon.openLabel?.();
    }

    /**
     * The element that takes the focus when `slot` has just been removed, or undefined to leave
     * it where it is (it moved elsewhere during the server round trip). For a contents-grid
     * item: the next item, else the one before, else Take Container, else the X. For a desktop
     * icon: the next icon, else the one before, else the desktop. Never the body.
     */
    focusAfterIconRemoved(slot) {
        const active = document.activeElement;
        if (slot?.classList?.contains('container-content-slot')) {
            // A contents grid item: the next item, else the one before, else Take Container,
            // else the X. Never the body.
            if (active && active !== document.body && active.isConnected && !slot.contains(active)) return;
            const sib = slot.nextElementSibling || slot.previousElementSibling;
            if (sib?.classList?.contains('container-content-slot')) return sib;
            const root = this.gameContainer || document;
            return root.querySelector?.('#take-container-btn') || root.querySelector?.('#minigame-close')
                || document.getElementById('minigame-close') || undefined;
        }
        if (!slot?.classList?.contains('desktop-icon')) return;
        if (active && active !== document.body && !slot.contains(active) && active !== slot) return;
        const next = slot.nextElementSibling || slot.previousElementSibling;
        const target = next?.classList?.contains('desktop-icon') ? next : slot.closest?.('.desktop-background');
        return target;
    }

    setupEventListeners() {
        // Take container button
        const takeContainerBtn = document.getElementById('take-container-btn');
        if (takeContainerBtn) {
            this.addEventListener(takeContainerBtn, 'click', () => this.takeContainer());
        }
        
        // Close button
        const closeBtn = document.getElementById('close-container-btn');
        if (closeBtn) {
            this.addEventListener(closeBtn, 'click', () => this.complete(false));
        }

        // Add to Notepad button
        const addToNotebookBtn = document.getElementById('minigame-notebook-postit');
        if (addToNotebookBtn) {
            this.addEventListener(addToNotebookBtn, 'click', () => this.addPostitToNotebook());
        }

        // A sign-in desktop's Switch user and Sign out (through pc-sessions.js)
        const switchBtn = this.gameContainer?.querySelector('#desktop-switch-user');
        if (switchBtn) this.addEventListener(switchBtn, 'click', () => this.switchUser());
        const signOutBtn = this.gameContainer?.querySelector('#desktop-sign-out');
        if (signOutBtn) {
            this.addEventListener(signOutBtn, 'click', () => window.pcSessions?.signOut?.(this.loginPcId));
        }
        const disconnectBtn = this.gameContainer?.querySelector('#desktop-disconnect');
        if (disconnectBtn) {
            this.addEventListener(disconnectBtn, 'click', () => window.pcSessions?.signOut?.(this.loginPcId, { message: RELAY_DISCONNECTED_TEXT }));
        }
    }

    /** A takeable item (not a locked folder) seen through a sign-in desktop's session. */
    offersTransfer(item) {
        return !!(this.sourcePcId || this.sourceResourceId) && this.mode !== 'npc' && item?.takeable === true && item.locked !== true && item.type !== HELPDESK_FORM_TYPE;
    }

    /**
     * Open a mapped share's stub (4.5): a folder whose contents come from
     * GET /container/<resourceId>. It keeps this desktop's lockable and reopens it on Close.
     */
    openMappedShare(item, parent = this.containerItem) {
        if (!item?.id) return;
        const share = {
            scenarioData: { ...item, locked: false },
            name: 'network_share',
            objectId: `share_${item.id}`,
            sourcePcId: this.sourcePcId || undefined,
            parentLockable: parent || this.containerItem
        };
        this.exitReason = 'share';
        // Opened by a key: the share's first item takes the focus (the way into a folder)
        const focusEntry = this.openedByKey === true;
        this.complete(false);
        if (typeof window.startContainerMinigame === 'function') window.startContainerMinigame(share, null, false, false, null, focusEntry ? { focusEntry: true } : null);
    }

    /**
     * What a stand-in for an item opened from here (a reader, a locked folder) carries: its
     * source, and below a network screen this container as its parent, so a folder that opens
     * from it reopens it on Close (4.3; the plan's round 3 review, R3-M1).
     */
    childExtras() {
        const extras = this.sourceExtras();
        if (this.mode !== 'npc' && isNetworkScreenContainer(this.containerItem)) extras.parentLockable = this.containerItem;
        return extras;
    }

    /**
     * A file read from this desktop or share opens in the same PC monitor frame (UX slice 2c
     * R3 M2): the reader takes the frame's name and the PC whose kept post-it height sizes it.
     */
    pcScreenExtras() {
        if (!this.pcMonitor) return {};
        const postitNote = this.monitorPostit();
        return { pcScreen: { name: this.monitorName(), pcId: this.monitorPcId(), device: this.monitorDevice(), ...(postitNote ? { postitNote } : {}) } };
    }

    /** What a stand-in for an item taken or read from here carries: the PC or the share it came from. */
    sourceExtras() {
        if (this.mode === 'npc') return {};
        if (this.sourcePcId) return { sourcePcId: this.sourcePcId, ...this.routeExtra() };
        if (this.sourceResourceId) return { sourceResourceId: this.sourceResourceId, ...this.routeExtra() };
        return { ...this.routeExtra() };
    }

    /** The route this screen was reached by, as a reader opened from it must send it (ops log 5.2). */
    routeExtra() {
        if (this.remote?.footholdId) return { sourceRoute: { foothold: this.remote.footholdId } };
        if (this.relay) return { sourceRoute: { relay: true } };
        if (this.fromRoute?.fromPcId) return { sourceRoute: { from: this.fromRoute.fromPcId } };
        // A folder under a sign-in PC names the route that PC's session names, as the folder fetch does
        if (this.sourcePcId && !this.loginPcId && !this.shareFolder) {
            const q = new URLSearchParams(folderRouteQuery(this.sourcePcId).replace(/^\?/, ''));
            if (q.get('relay') === '1') return { sourceRoute: { relay: true } };
            if (q.get('foothold')) return { sourceRoute: { foothold: q.get('foothold') } };
            if (q.get('from')) return { sourceRoute: { from: q.get('from') } };
        }
        return {};
    }

    /**
     * The desktop-themed dialog for a takeable file on a sign-in desktop: Open, Copy to
     * inventory, Move to inventory, Cancel (only Open once held; `transfer` restricts the
     * takes). Shown in the PC's window chrome over the desktop.
     */
    showTransferDialog(item, element) {
        this.closeTransferDialog();
        const held = this.isHeld(item);
        const choices = transferChoices(item, held, { connect: this.offersConnect(item) });
        const host = this.gameContainer.querySelector('.desktop-background, .share-folder-window') || this.gameContainer;
        const dialog = document.createElement('div');
        // In the monitor it scrolls inside the screen if it must, never cut off (R3 live check)
        dialog.className = this.pcMonitor ? 'desktop-transfer-dialog pixel-scroll' : 'desktop-transfer-dialog';
        dialog.setAttribute('role', 'dialog');
        dialog.innerHTML = `
            <div class="desktop-window-titlebar">
                <span class="desktop-window-title">${escapeHtml(displayDashes(item.name || 'File'))}</span>
            </div>
            <div class="desktop-window-body">
                <p>${held ? 'You already have this file.' : 'What do you want to do with this file?'}</p>
                <div class="desktop-window-buttons">
                    ${choices.map(c => `<button type="button" class="${this.pcMonitor ? 'pc-os-btn' : 'minigame-button'} desktop-transfer-btn" data-choice="${c}">${TRANSFER_LABELS[c]}</button>`).join('')}
                </div>
            </div>`;
        host.appendChild(dialog);
        this.transferDialog = { item, element, choices, el: dialog, opener: element?.parentElement || null };
        if (this.pcMonitor) {
            // Centred on whole pixels on both axes (R4 m3): margin: auto split an odd spare
            // width or height into half pixels. Again when the pixel font arrives and on resize.
            this.centreTransferDialog();
            if (typeof document !== 'undefined') document.fonts?.ready?.then?.(() => this.centreTransferDialog());
            if (!this._transferDialogResize && typeof window !== 'undefined') {
                this._transferDialogResize = true;
                this.addEventListener(window, 'resize', () => this.centreTransferDialog());
            }
        }
        dialog.querySelectorAll('[data-choice]').forEach(btn => {
            this.addEventListener(btn, 'click', (e) => {
                e.stopPropagation();
                this.chooseTransfer(btn.dataset.choice, e.detail === 0);
            });
        });
        // Opened with Enter or Space on an icon: the first button takes the focus
        if (this.openedByKey) dialog.querySelector('.desktop-transfer-btn')?.focus?.({ preventScroll: true });
    }

    /** Put the open Copy / Move dialog in the middle of its window, on whole pixels (R4 m3). */
    centreTransferDialog() {
        const dialog = this.transferDialog?.el;
        if (dialog?.isConnected) centreOnWholePixels(dialog, dialog.parentElement);
    }

    closeTransferDialog() {
        const open = this.transferDialog;
        // Focus that was inside the dialog goes back to the icon that opened it
        const hadFocus = !!open?.el && typeof document !== 'undefined' && open.el.contains(document.activeElement);
        if (open?.el?.parentElement) open.el.parentElement.removeChild(open.el);
        this.transferDialog = null;
        if (hadFocus && open.opener?.isConnected) open.opener.focus?.({ preventScroll: true });
    }

    chooseTransfer(choice, byKey = false) {
        const dialog = this.transferDialog;
        if (!dialog || !dialog.choices.includes(choice)) return;
        const { item, element } = dialog;
        this.closeTransferDialog();
        if (choice === 'cancel') return;
        // Chosen by key: a held Enter must not go on to press the next focused button
        if (byKey) swallowHeldKey('Enter');
        if (choice === 'open') { this.openFileInPlace(item, byKey); return; }
        if (choice === 'connect') { this.connectFromDesktop(item, element); return; }
        this.takeItem(item, element, choice);
    }

    /**
     * Whether a file on this desktop offers Connect (keyring K4, plan 9): a saved connection
     * (the server's display-only `connect: true`, or a held file the keyring already lists),
     * on a sign-in desktop or a folder under one, never on a relay desktop or a share.
     */
    offersConnect(item) {
        if (this.mode === 'npc' || !this.sourcePcId || this.relay || !item?.id) return false;
        if (window.pcSessions?.isRelay?.(this.sourcePcId)) return false;
        if (typeof window.keyring?.connect !== 'function') return false;
        if (item.connect === true) return true;
        try { return !!window.keyring.connectEntryFor?.(item.id); } catch (e) { return false; }
    }

    /**
     * Connect from a desktop (K4): take the file first if it is not held (a copy when allowed,
     * else a move), then keyring Connect from this desktop's PC. A foothold desktop hands over
     * (its trip stays alive); when the screens Connect opened have closed, this desktop reopens.
     */
    async connectFromDesktop(item, element) {
        if (!this.isHeld(item)) {
            const transfer = item.transfer === 'move' ? 'move' : 'copy';
            const took = await this.takeItem(item, element, transfer);
            if (!took) return { outcome: 'not_taken' };
        }
        const from = this.sourcePcId;
        const desktop = this.desktopLockable();
        // This desktop knows its own host: the sign-in header names it, never the raw PC id
        const fromHost = desktop?.scenarioData?.host || window.pcSessions?.get?.(from)?.host || null;
        const marked = this.remote && !!from && !!window.networkLinks?.trip;
        const returnTo = () => {
            if (window.MinigameFramework?.currentMinigame) return;
            // With the Connect-back mark set this only acts while the trip still holds it for this
            // desktop: a landing that spent it (or a trip that ended) already did the reopening,
            // so a late call from the screen watcher does nothing (K4 R2 M1)
            if (marked) {
                const nl = window.networkLinks;
                if (!nl?.trip || nl.trip.connectBack !== from) return;
                nl.setConnectBack(null);
            }
            if (desktop && typeof window.startContainerMinigame === 'function') window.startContainerMinigame(desktop, null, false, true);
        };
        this.exitReason = 'handover';
        // A foothold desktop on a running trip: the target's X comes back here, not to the view
        if (marked) window.networkLinks.setConnectBack(from);
        let r;
        try {
            r = await window.keyring.connect({ scenarioData: { id: item.id, name: item.name } }, { from, fromHost, returnTo });
        } finally {
            // Connect only toasted and this desktop is still up: a later close is a plain close
            if (window.MinigameFramework?.currentMinigame === this && !this._ending) {
                this.exitReason = 'close';
                if (marked) window.networkLinks?.setConnectBack?.(null);
            }
        }
        return r;
    }

    /** Open a file without taking it: the viewer (or notes) for something with text. */
    openFileInPlace(item, byKey = false) {
        // Keyring K3a: an "In file" tag waits until its file is opened in this page (no import)
        try { window.keyring?.noteOpened?.(item?.id); } catch (e) { /* no keyring */ }
        const text = resolveObjectField(item, 'text', null);
        if (!text) {
            const obs = resolveObjectField(item, 'observations', '') || 'Nothing to open.';
            this.showMessage(displayDashes(obs), 'info');
            return;
        }
        // The container comes back when the reader closes: a network screen (4.3) and, as
        // for a file opened with a click, any other (lab UX review M4). Only for the types
        // whose reader spends it (the text file viewer, a readable note): any other type with
        // text opens no reader, and the armed return would reopen this desktop after a later
        // note read in the world (review R2 n3)
        const opensReader = item.type === 'text_file' || (/^notes\d*$/.test(item.type) && !!item.readable);
        if (opensReader) {
            window.pendingContainerReturn = { containerItem: this.containerItem, contents: this.contents, isTakeable: this.isTakeable, npcOptions: null, focusReturn: iconFocusMark(item, byKey), desktopBack: this.desktopBack || null };
        }
        this.exitReason = 'item';
        this.complete(false);
        const viewItem = { ...item, takeable: false };
        if (window.handleObjectInteraction) {
            // In the PC monitor the reader opens in the same frame (R3 M2 live check)
            window.handleObjectInteraction({ scenarioData: viewItem, name: item.type, objectId: `temp_${Date.now()}`, ...this.pcScreenExtras() });
        }
    }
    
    /**
     * The IT request form on a PC's desktop: open the request scene with the item's desk and this
     * PC's id (the server judges the PC; the id only says where the request was made). The desktop
     * closes as for a note and comes back when the form closes. The item is never taken.
     */
    openHelpdeskForm(item) {
        const deskId = typeof item.desk === 'string' ? item.desk : '';
        const pcId = this.monitorPcId();
        if (!deskId || typeof window.startHelpdeskRequest !== 'function') {
            this.showMessage('Request form unavailable.', 'error');
            return;
        }
        const returnToDesktop = () => returnToContainerAfterNotes();
        window.pendingContainerReturn = {
            containerItem: this.containerItem,
            contents: this.contents,
            isTakeable: this.isTakeable,
            npcOptions: this.mode === 'npc' ? { mode: this.mode, npcId: this.npcId, npcDisplayName: this.npcDisplayName, npcAvatar: this.npcAvatar } : null,
            focusReturn: iconFocusMark(item, this.openedByKey === true)
        };
        this.exitReason = 'item';
        this.complete(false);
        const options = { deskId, onComplete: returnToDesktop };
        if (pcId) options.pcId = pcId;
        window.startHelpdeskRequest({ deskId }, options);
    }

    /**
     * What a reader opened from this container hands back: the container's own state, where the
     * list was scrolled to, where the focus goes on reopen and the NPC context.
     */
    readerState(item, itemElement) {
        const slot = itemElement?.parentElement || null;
        const slotIndex = () => Array.from(slot.parentElement?.children || []).indexOf(slot);
        return {
            containerItem: this.containerItem,
            contents: this.contents,
            isTakeable: this.isTakeable,
            // The PC desktop this folder came from, so the reopened folder still closes back to it
            desktopBack: this.desktopBack || null,
            // Where the list was scrolled to, so the container comes back there
            scrollTop: scrollingAncestor(document.getElementById('container-contents-grid'))?.scrollTop || 0,
            itemElement: itemElement,
            // Opened from a desktop icon: the icon is gone on reopen (the item is taken), so the
            // mark carries its place and the focus lands on the icon now there
            focusReturn: slot?.classList?.contains('desktop-icon')
                ? { ...iconFocusMark(item, this.openedByKey === true), index: slotIndex() }
                : null,
            // Taken by key: on reopen the focus goes to the slot at this place
            slotReturn: this.openedByKey === true && slot ? { index: slotIndex(), byKey: true } : null,
            // Where the item came from (a PC or a share), so the server's add finds it
            sourceExtras: this.sourceExtras(),
            // Preserve NPC context if in NPC mode
            npcOptions: this.mode === 'npc' ? {
                mode: this.mode,
                npcId: this.npcId,
                npcDisplayName: this.npcDisplayName,
                npcAvatar: this.npcAvatar
            } : null
        };
    }

    /** Whether a click on this (pageable) file opens the reader: it starts a session, or it is takeable (D1). */
    fileOpensReader(item) {
        if (!pagerAllowed(this)) return false;
        return item.takeable === true || !!startPagerSession(this.contents, item, this);
    }

    /** Drop a taken item from the list and, for an NPC, from what it holds (one npc_items_changed). */
    dropFromContents(item) {
        const at = this.contents.findIndex(content => content === item);
        if (at === -1) return;
        this.contents.splice(at, 1);
        if (this.mode === 'npc' && this.npcId && window.npcManager) {
            const npc = window.npcManager.getNPC(this.npcId);
            const held = npc?.itemsHeld?.findIndex(i => i === item);
            if (npc?.itemsHeld && held !== -1) {
                npc.itemsHeld.splice(held, 1);
                window.eventDispatcher?.emit('npc_items_changed', { npcId: this.npcId });
            }
        }
    }

    /**
     * Open a text file in its reader from this container's list. A takeable file is taken as it
     * opens (a world file is, and a note is by being read): the add is awaited so the reader can
     * say how it went, and the file leaves the list only once the add answered ok. Everything
     * a click fires (keyring, onRead) has run in handleInteractiveItem; the sprite carries
     * _readApplied so interactions.js does not run it again, and takeable:false so it does not
     * take the file a second time. `pageOpts` ({ session, notice, focus }) is set on a hand-off
     * from another reader of the paging session.
     */
    async openFileReader(item, itemElement, pageOpts = null, pendingRead = null) {
        // The first click keeps this window open while the add is out; a second press inside the
        // round trip would add the file twice (takeItem has the same guard)
        const firstClick = !pageOpts;
        const takeSlot = firstClick && item.takeable === true ? (itemElement?.parentElement || null) : null;
        if (takeSlot?.dataset) {
            if (takeSlot.dataset.taking) return;
            takeSlot.dataset.taking = '1';
        }
        const state = {
            ...this.readerState(item, itemElement),
            itemToTake: null, readerItemId: item.id || null, readerName: item.name,
            takenAtOpen: null, takeNotice: '', takeNoticeShown: false,
            readerToken: {}
        };
        let session = pageOpts?.session || null;
        if (!session && pagerAllowed(this)) {
            session = startPagerSession(this.contents, item, this);
            if (session) {
                session.scrollTop = state.scrollTop;
                session.focusReturn = state.focusReturn;
                session.slotReturn = state.slotReturn;
            }
        }
        const entry = session?.entries.find(e => e.item === item);
        if (session && entry) {
            entry.read = true;
            state.scrollTop = session.scrollTop;
            state.focusReturn = session.focusReturn;
            state.slotReturn = session.slotReturn;
            state.pager = { session, key: entry.key, notice: pageOpts?.notice || '', focus: pageOpts?.focus || null };
        }
        this.exitReason = 'item';
        window.pendingContainerReturn = state;
        if (firstClick && item.takeable !== true) this.complete(false);

        if (item.takeable === true) {
            state.takenAtOpen = item;
            let res = null;
            try { res = await addToInventory(takeStandIn(item, inventoryImageKey, {})); } catch (e) { /* a failed add */ }
            const name = displayDashes(item.name);
            if (res && res.ok) {
                window.playUISound?.('item');
                this.dropFromContents(item);
                try { window.keyring?.noteOpened?.(item.id); } catch (e) { /* no keyring */ }
                state.takeNotice = res.bag ? '' : `Added ${name} to inventory`;
            } else {
                state.takenAtOpen = null;
                window.playUISound?.('reject');
                state.takeNotice = `Failed to add ${name} to inventory`;
            }
            // A note's "added to Notepad" line on a note-to-file hand-off stays beside this one
            if (state.pager) state.pager.notice = [pageOpts?.notice, state.takeNotice].filter(Boolean).join(' · ');

            // The round trip is over. Something else may have opened, or the return been taken
            // by another close, while it was out (a mapping on item_picked_up, a knockout, a
            // room change): then the reader does not open over it. The return is cleared and the
            // notice said once.
            const here = window.MinigameFramework?.currentMinigame;
            // The player's own X or Esc during the add (closedByPlayer) counts as stale too
            const stale = window.pendingContainerReturn !== state || !!(here && here !== this)
                || this.closedByPlayer === true;
            // 'busy' is this window itself on a first click; another minigame is `stale` above
            const why = stale ? null : window.containerReturnBlocked?.(null, true);
            const blocked = !!why && why !== 'busy';
            if (firstClick && !stale) this.complete(false);
            const aborted = stale || blocked;
            // A file already dropped from contents keeps its slot shut if this window stays open
            if (takeSlot?.dataset && !(aborted && state.takenAtOpen)) delete takeSlot.dataset.taking;
            if (aborted) {
                if (window.pendingContainerReturn === state) window.pendingContainerReturn = null;
                state.takeNoticeShown = true;
                // The note's own notice was held back for the row this reader would have drawn
                window.gameAlert?.([pageOpts?.notice, state.takeNotice].filter(Boolean).join(' · '),
                    'info', FILE_NOTICE_TITLE, 3000);
                return;
            }
        }

        const sprite = {
            scenarioData: { ...item, takeable: false },
            name: item.type,
            objectId: `temp_${Date.now()}`,
            ...this.childExtras(),
            ...this.pcScreenExtras(),
            _readApplied: true,
            pagerKey: entry?.key || null,
            readerToken: state.readerToken
        };
        // A file behind an unanswered warning reads once the warning lets it open
        setPendingRead(sprite, pendingRead);
        // Declined, it comes back to this container, as a note behind a warning does
        const room = !!pendingRead && this.roomHandOff();
        if (room) armRoomHandOff(this, state, sprite, false);
        const modals = window.openModalCount?.() || 0;
        if (window.handleObjectInteraction) {
            window.handleObjectInteraction(sprite);
        } else {
            console.error('handleObjectInteraction not available');
            window.gameAlert('Could not handle item interaction', 'error', 'Error', 3000);
        }
        if (room && (window.openModalCount?.() || 0) <= modals) scheduleNetworkReturnCheck(0);
    }

    isInteractiveItem(item) {
        // Check if this item should trigger a minigame instead of being taken

        // Notes with readable text (all notes variants: notes, notes2, notes3, ...)
        if (/^notes\d*$/.test(item.type) && item.readable && item.text) {
            return true;
        }

        // Text files — always interactive (never taken, even without text)
        if (item.type === 'text_file') {
            return true;
        }

        // The IT request form: always opens, is never taken
        if (item.type === HELPDESK_FORM_TYPE) {
            return true;
        }

        // A locked nested container (e.g. a password-protected archive on a desktop) delegates to
        // the main object handler, which runs its unlock/password flow and then opens it.
        if (item.locked === true) {
            return true;
        }
        
        // Phone with messages
        if (item.type === 'phone' && (item.text || item.voice)) {
            return true;
        }
        
        // An unlocked folder on a desktop opens like a locked one after its unlock: the main
        // handler loads its contents (server-side, by route). Without this its icon was inert.
        if (item.type === 'folder' && ((Array.isArray(item.contents) && item.contents.length > 0) || item.hasContents)) {
            return true;
        }
        // A locked archive (zip_archive and the like) that was opened once is served unlocked on
        // the next visit to the desktop, still marked hasContents: it opens at once, never
        // asks for its PIN again (pc-return D2). A takeable one is taken, as before.
        if (item.hasContents === true && item.locked !== true && item.takeable !== true) {
            return true;
        }

        // Workstation (crypto workstation)
        if (item.type === 'workstation') {
            return true;
        }
        
        // Add more interactive item types as needed

        // Custom minigame types (VM-01, VM-02 and future minigame objects in containers)
        if (item.type === 'scada_historian' ||
            item.type === 'log_filter_terminal' ||
            item.type === 'ops_log_terminal' ||
            item.type === 'mail_terminal' ||
            item.type === 'drug_library_terminal' ||
            item.minigameId) {
            return true;
        }

        return false;
    }
    
    /**
     * A container in the room (a safe, a drawer), not a PC, a network screen or an NPC's items,
     * nor a folder opened from one (its session or desktop decides where it goes back to).
     */
    roomHandOff() {
        if (this.sourcePcId || this.parentLockable) return false;
        if (this.desktopBack && !roomBacks.has(this.desktopBack)) return false;
        return this.mode !== 'npc' && !isNetworkScreenContainer(this.containerItem)
            && !this.desktopMode && !this.shareFolder && !this.pcMonitor;
    }

    /**
     * `pageOpts` ({ session, notice, focus }) is set when the notes reader handed over to the next
     * note of a paging session: the same click, without the container closing again.
     */
    handleInteractiveItem(item, itemElement, pageOpts = null) {
        console.log('Handling interactive item from container:', item);
        if (item.type === HELPDESK_FORM_TYPE) {
            this.openHelpdeskForm(item);
            return;
        }
        // Keyring K3a: an "In file" tag waits until its file is opened in this page (no import)
        try { window.keyring?.noteOpened?.(item?.id); } catch (e) { /* no keyring */ }

        // The container owns the read (onRead.setVariable, or onPickup as the fallback) for its
        // own clicks: the hand-off sprites below carry _readApplied so interactions.js does not
        // fire it a second time. An item that is locked or behind an unanswered warning is not
        // open yet: its read rides on the hand-off sprite (_pendingRead) and runs when it opens.
        let deferredNoteEmit = false;
        const waits = readWaitsForOpen(item);
        const pendingRead = waits ? () => { applyContainerItemRead(item); } : null;
        if (!waits) deferredNoteEmit = applyContainerItemRead(item);

        // For readable notes items (all variants), open notes minigame — goes to notepad, not inventory
        if (/^notes\d*$/.test(item.type) && item.readable && item.text) {
            console.log('Notes item is takeable - will trigger minigame then take item');
            
            // Store container state for return after minigame
            const containerState = {
                ...this.readerState(item, itemElement),
                itemToTake: item,  // Store the item to take after minigame
                // interactions.js clears item.takeable while the reader opens, so whether the
                // note could be taken is read now: a note shown inside a held device's contents
                // (takeable: false) is not in the scenario, and the server refuses to add it
                noteWasTakeable: item.takeable === true,
                takeableBefore: item.takeable,
                // The Notepad's size before the reader opens (opening it adds the note): if it
                // is unchanged afterwards the note was already held, and nothing is announced
                notesBefore: notepadCount()
            };

            // Paging: a real click starts a session when the container lists 2+ pageable notes;
            // a hand-off carries the session on and reuses what the first click measured (the
            // grid is gone by then)
            let session = pageOpts?.session || null;
            if (!session && pagerAllowed(this) && isPageableNote(item)) {
                session = startPagerSession(this.contents, item, this);
                if (session) {
                    session.scrollTop = containerState.scrollTop;
                    session.focusReturn = containerState.focusReturn;
                    session.slotReturn = containerState.slotReturn;
                }
            }
            const entry = session?.entries.find(e => e.item === item);
            if (session && entry) {
                entry.read = true;
                containerState.scrollTop = session.scrollTop;
                containerState.focusReturn = session.focusReturn;
                containerState.slotReturn = session.slotReturn;
                containerState.pager = {
                    session, key: entry.key, notice: pageOpts?.notice || '', focus: pageOpts?.focus || null
                };
            }

            // Store the container state globally so we can return to it
            this.exitReason = 'item';
            window.pendingContainerReturn = containerState;

            // Close the container minigame first (a hand-off came from a reader: it is shut already)
            if (!pageOpts) this.complete(false);

            // Create a temporary sprite-like object for the main game handler
            const tempSprite = {
                scenarioData: item,
                name: item.type,
                objectId: `temp_${Date.now()}`,
                ...this.childExtras(),
                ...this.pcScreenExtras(),
                _readApplied: true
            };
            setPendingRead(tempSprite, pendingRead);
            // A note that waits (a lock, a warning): cancelled or refused, this container comes back
            const room = waits && this.roomHandOff();
            if (room) armRoomHandOff(this, containerState, tempSprite, false);
            const modals = window.openModalCount?.() || 0;

            // Delegate to main game's handler for viewing/reading items (notes, phone, files, etc.)
            if (window.handleObjectInteraction) {
                window.handleObjectInteraction(tempSprite);
            } else {
                console.error('handleObjectInteraction not available');
                window.gameAlert('Could not handle item interaction', 'error', 'Error', 3000);
            }
            // A warning now open settles itself when answered; otherwise look once, in case
            // nothing opened (its own lock screen keeps the return armed)
            if (room && (window.openModalCount?.() || 0) <= modals) scheduleNetworkReturnCheck(0);
            return;
        }
        
        // A text file that pages, or a takeable one in a container that pages (D1): the reader
        // opens, and a takeable file is taken as it opens, as a world file is. A single
        // non-takeable file with no session keeps the generic branch below.
        if (isPageableFile(item) && (pageOpts || this.fileOpensReader(item))) {
            this.openFileReader(item, itemElement, pageOpts, pendingRead);
            return;
        }

        // For other takeable items, use takeItem to properly remove from container
        if (item.takeable) {
            console.log('Item is takeable, using takeItem method');
            // Taking it is its open: this route never hands over, so a waiting read runs now
            if (pendingRead) deferredNoteEmit = applyContainerItemRead(item);
            const noteRoomId = window.currentPlayerRoom;
            const taking = this.takeItem(item, itemElement);
            if (deferredNoteEmit) {
                // A note's add emits nothing: announce it here, once, when the add answered ok
                Promise.resolve(taking).then((took) => {
                    if (took && window.eventDispatcher) {
                        window.eventDispatcher.emit(`item_picked_up:${item.type}`, {
                            itemType: item.type,
                            itemName: item.name,
                            itemId: item.id || item.name,
                            collectionGroup: item.collection_group || null,
                            roomId: noteRoomId
                        });
                    }
                }).catch(() => {});
            }
            return;
        }
        
        // Store container state for return after minigame
        const containerState = {
            containerItem: this.containerItem,
            contents: this.contents,
            isTakeable: this.isTakeable,
            // Preserve NPC context if in NPC mode
            npcOptions: this.mode === 'npc' ? {
                mode: this.mode,
                npcId: this.npcId,
                npcDisplayName: this.npcDisplayName,
                npcAvatar: this.npcAvatar
            } : null
        };
        
        // Store the container state globally so we can return to it
        this.exitReason = 'item';
        containerState.focusReturn = iconFocusMark(item, this.openedByKey === true);
        window.pendingContainerReturn = containerState;
        
        // Close the container minigame first
        this.complete(false);

        // From a network screen, a hand-over to anything but the text-file reader (which
        // reopens the screen itself) comes back here when it ends without opening a
        // container: a cancelled PIN pad, a key alert, a lockout, a phone (4.3)
        const fromNetwork = isNetworkScreenContainer(this.containerItem);
        // A sign-in PC's own desktop at the keyboard (Ian's archive password): the player's
        // own close of the lock screen (its X or Esc) comes back to the desktop it was opened
        // from, as a share's Close does (UX slice 2a R2). A forced close (a hit, too many
        // wrong passwords) stays in the world.
        // Any other PC desktop (an unlocked one, a tablet) gets the same return: an app opened
        // from a desktop closes back to it, and only the desktop's own X or Esc closes the PC.
        const fromPcDesktop = !fromNetwork && !!this.desktopMode && !this.shareFolder;
        const armReturn = this.mode !== 'npc' && item.type !== 'text_file'
            && (fromNetwork || fromPcDesktop);
        if (armReturn && fromPcDesktop) containerState.pcDesktopReturn = true;
        // The desktop a folder opened from here is handed, on the opener request itself, so a slow
        // verify still lands the folder with its way back (fix 7 R1). Only a plain local desktop and
        // a folder that is not a sign-in PC: the rest keep their own return (see init).
        const folderLike = !!(item.hasContents || Array.isArray(item.contents));
        const handedDesktop = armReturn && fromPcDesktop && folderLike && item.lockType !== 'login'
            && isPlainLocalDesktop(this.containerItem) ? this.containerItem : null;
        if (handedDesktop) {
            containerState.handedBack = true;
            desktopTakeable.set(handedDesktop, !!this.isTakeable);
        }
        if (armReturn) armNetworkReturn(containerState, { playerCloseOnly: fromPcDesktop });

        // Create a temporary sprite-like object for the main game handler
        const tempSprite = {
            scenarioData: item,
            name: item.type,
            objectId: `temp_${Date.now()}`,
            ...this.childExtras(),
            ...this.pcScreenExtras(),
            _readApplied: true
        };
        setPendingRead(tempSprite, pendingRead);
        if (handedDesktop) {
            tempSprite.desktopBackFrom = handedDesktop;
            // Called by the opener once its open attempt is over (refused, failed, or nothing
            // opened): if the folder did not take over, the desktop comes back at once
            tempSprite.onOpenSettled = () => {
                if (!networkReturn || networkReturn.state !== containerState) return;
                scheduleNetworkReturnCheck(0);
            };
        }
        // From a room container: an item that waits, or opens as a container itself, comes back here
        const room = !armReturn && this.roomHandOff() && (waits || folderLike);
        if (room) armRoomHandOff(this, containerState, tempSprite, folderLike);
        const modals = window.openModalCount?.() || 0;

        // Delegate to main game's handler for viewing/reading items (notes, phone, files, etc.)
        if (window.handleObjectInteraction) {
            window.handleObjectInteraction(tempSprite);
        } else {
            console.error('handleObjectInteraction not available');
            window.gameAlert('Could not handle item interaction', 'error', 'Error', 3000);
        }
        if (room && (window.openModalCount?.() || 0) <= modals) {
            // An unlocked nested container opens after a server verify; onOpenSettled speaks first
            scheduleNetworkReturnCheck(item.locked !== true && folderLike ? NETWORK_RETURN_SAFETY_MS : 0);
        }
        // Nothing opened (a key-locked folder without the key shows an alert): back at once
        // A readable shown in a dialog (readDisplay gameDisplay) is the exception: its own
        // close hands back to this desktop (interactions.js), so the screen stays shut behind it
        // An already-unlocked folder opens after a server verify (handleUnlock), so nothing is open
        // yet: a check at 0 would reopen the desktop first and the folder would then open without
        // desktopBack. A folder handed its desktop (desktopBackFrom) lands with its way back
        // however long the verify takes, and a refused or failed open reopens the desktop at once
        // through onOpenSettled; only a silent failure waits for the long net. Any other hand-over
        // (a network screen) keeps the grace; its folder's init consumes the pending return.
        const opensAfterVerify = item.locked !== true && folderLike;
        if (armReturn && !((window.openModalCount?.() || 0) > 0)) {
            const waitMs = !opensAfterVerify ? 0 : (handedDesktop ? NETWORK_RETURN_SAFETY_MS : NETWORK_RETURN_GRACE_MS);
            scheduleNetworkReturnCheck(waitMs);
        }
    }

    /** The laptop's items that show now; marks apps new since the last look (laptop-apps.js). */
    laptopShownContents() {
        const apps = window.laptopApps;
        if (!apps) return this.contents;
        // News added below says the badges changed; that redraw waits, or it would drop the NEW marks
        this._drawingLaptop = true;
        // First, so a showWhen { hasContent } app that has just filled is announced (and heard) once
        window.laptopBadges?.noteContent?.(window, this.contents);
        const shown = this.contents.filter((it) => !apps.isApp(it) || apps.visible(it));
        const ids = shown.filter((it) => apps.isApp(it) && it.id && !apps.waitingOnLogger?.(it)).map((it) => it.id);
        const fresh = apps.noteShown(this.containerItem?.scenarioData?.id, ids);
        this._laptopFresh = new Set(fresh);
        const unannounced = fresh.filter((id) => !window.laptopBadges?.newsFor?.(`app:${id}`)?.content);
        unannounced.forEach((id) => window.laptopBadges?.addNews?.(`app:${id}`));
        // A quiet cue once for any app that has just appeared
        if (unannounced.length) {
            try { window.soundManager?.play?.('ui_notification_1', { volume: 0.15 }); } catch (e) { /* no sound */ }
        }
        this._drawingLaptop = false;
        // The Notebook joins after the "new app" look: every laptop has it, so it is never news
        return apps.withNotebook ? apps.withNotebook(shown) : shown;
    }

    /** While the laptop is open: a held item, a badge or a watched global redraws its apps. */
    watchLaptop() {
        if (this._unwatchLaptop) return;
        const d = window.eventDispatcher;
        if (!d?.on) return;
        const redraw = () => {
            if (window.MinigameFramework?.currentMinigame !== this || this._drawingLaptop) return;
            this.populateDesktopIcons();
        };
        const events = ['inventory_changed', 'laptop_badges_changed', 'network_foothold_dropped', 'mail_delivered',
            ...(window.laptopApps?.watchedGlobals?.(this.contents) || []).map((g) => `global_variable_changed:${g}`)];
        events.forEach((ev) => d.on(ev, redraw));
        this._unwatchLaptop = () => events.forEach((ev) => d.off?.(ev, redraw));
        // What only the server knows; an app it brings in redraws through laptop_badges_changed
        window.laptopApps?.askContent?.(this.contents);
    }

    /**
     * Open a laptop app (laptop-apps.js). Nothing yet: its empty text shows here and the desktop
     * stays. Otherwise the desktop closes and comes back when the app ends, through the same
     * return a PC desktop's app uses (pendingContainerReturn + armNetworkReturn), or, for a row
     * that keeps its own way back ('trip'), through the function it is handed.
     */
    openLaptopApp(item) {
        const apps = window.laptopApps;
        const row = apps?.kindOf?.(item);
        if (!row) return false;
        // Its news card goes once it has been looked at, even when it has nothing to show yet
        window.laptopHome?.opened?.(item);
        const empty = apps.emptyText(item);
        if (empty) {
            this.showLaptopNotice(empty);
            return false;
        }
        try { window.laptopBadges?.clear?.(item.laptopApp.badge); } catch (e) { /* no badges */ }
        const containerState = {
            containerItem: this.containerItem,
            contents: this.contents,
            isTakeable: false,
            npcOptions: null,
            pcDesktopReturn: true,
            // The app's X closes the laptop (laptop-home.js frameApp): this return is then dropped
            laptopApp: true,
            focusReturn: iconFocusMark(item, this.openedByKey === true)
        };
        this.exitReason = 'item';
        window.pendingContainerReturn = containerState;
        this.complete(false);
        window.laptopHome?.markAppOpen?.(window, item);
        if (row.returns === 'trip') {
            if (window.pendingContainerReturn === containerState) window.pendingContainerReturn = null;
            const opened = apps.start(item, { returnTo: () => reopenNetworkScreen(containerState) });
            if (!opened) reopenNetworkScreen(containerState);
            return opened;
        }
        armNetworkReturn(containerState, { playerCloseOnly: true });
        const opened = apps.start(item, {
            settled: () => scheduleNetworkReturnCheck(0),
            contents: this.contents,
            notice: (message) => { containerState.laptopNotice = message; }
        });
        // Nothing opened: back at once. Opened: the check finds it open and stays armed.
        scheduleNetworkReturnCheck(opened ? NETWORK_RETURN_GRACE_MS : 0);
        return opened;
    }

    /**
     * A line on the laptop's own screen, above its bar (not showMessage, whose info kind has no
     * backing and sits at the top of the window, off the laptop).
     */
    showLaptopNotice(message) {
        const root = this.gameContainer?.querySelector?.('.container-minigame.desktop-mode');
        if (!root) return this.showMessage(message, 'info');
        root.querySelector('.laptop-notice')?.remove();
        const note = document.createElement('div');
        note.className = 'laptop-notice';
        note.setAttribute('role', 'status');
        note.textContent = message;
        root.insertBefore(note, root.querySelector('.laptop-bar'));
        const timer = setTimeout(() => note.remove(), 8000);
        timer.unref?.();
    }

    /**
     * Opened with an app to go to (params.openApp, once): that app opens through openLaptopApp, as
     * if its icon were pressed, so its close comes back to this desktop. Not shown: the desktop stays.
     */
    openAskedApp(shown) {
        const id = this.params?.openApp;
        if (!id) return;
        this.params.openApp = '';
        const app = shown.find((item) => item?.id === id);
        if (!app) return;
        setTimeout(() => {
            if (window.MinigameFramework?.currentMinigame === this) this.openLaptopApp(app);
        }, 0);
    }

    /** A news card's button pressed by key: as an icon opened by key. */
    openLaptopAppByKey(item, key) {
        swallowHeldKey(key);
        this.openedByKey = true;
        try { return this.openLaptopApp(item); } finally { this.openedByKey = false; }
    }

    addPostitToNotebook() {
        console.log('Adding postit note to notebook:', this.containerItem.scenarioData.postitNote);

        // A share window on a PC notes that PC's post-it (R4 m2), without the share's file list
        // The desktop of a monitored PC files the same entry as its share window (one title, one
        // body), so the Notepad dedupes the two and holds one page, not two (fix 6 R5)
        const sharesNote = this.pcMonitor && (this.shareFolder || (this.desktopMode && !!this.monitorPostit()));
        const postitNote = sharesNote ? this.monitorPostit() : this.containerItem.scenarioData.postitNote;
        if (!postitNote || postitNote.trim() === '') {
            this.showMessage('No postit note to add.', 'error');
            return;
        }

        let notebookTitle, notebookContent, notebookObservations;
        if (sharesNote) {
            ({ title: notebookTitle, content: notebookContent, observations: notebookObservations }
                = postitNotebookEntry(this.monitorName(), postitNote));
        } else {
            // Create comprehensive notebook content
            notebookTitle = `Postit Note - ${this.containerItem.scenarioData.name}`;
            notebookContent = `Postit Note:\n${'-'.repeat(50)}\n\n${postitNote}`;

            // Add container contents list
            notebookContent += `\n\n${'='.repeat(20)}\n`;
            notebookContent += `CONTAINER CONTENTS: ${this.containerItem.scenarioData.name}\n`;
            notebookContent += `${'='.repeat(20)}\n`;

            if (this.contents && this.contents.length > 0) {
                this.contents.forEach((item, index) => {
                    notebookContent += `${index + 1}. ${item.name || item.type}`;
                    if (item.description) {
                        notebookContent += ` - ${item.description}`;
                    }
                    notebookContent += '\n';
                });
            } else {
                notebookContent += 'No items found\n';
            }

            notebookContent += `${'='.repeat(20)}`;

            notebookObservations = `Postit note found in ${this.containerItem.scenarioData.name}.`;
        }

        // The note goes straight into the Notepad and this window stays open (one look for
        // every post-it button: the login's, the file reader's, the VM terminal's)
        if (this.postitAdded) return;
        const done = addPostitInPlace({
            title: notebookTitle,
            content: notebookContent,
            observations: notebookObservations,
            button: document.getElementById('minigame-notebook-postit'),
            pcMonitor: !!this.pcMonitor,
            say: (text) => this.showMessage(text, 'success')   // a toast would wait for this window to close
        });
        if (!done.ok) {
            this.showMessage(done.reason === 'unavailable' ? 'Notepad not available' : 'Could not add the note', 'error');
            return;
        }
        this.postitAdded = true;
    }
    
    // async because addToInventory is: `if (addToInventory(...))` tests a
    // Promise, which is always truthy, so this used to take the success branch
    // even when the server refused the item and removed the row anyway.
    // transfer: 'copy' or 'move' for a file from a sign-in desktop (access model 5.1).
    async takeItem(item, itemElement, transfer = null) {
        console.log('Taking item from container:', item);
        // From a sign-in desktop, a mapped share (sourcePcId) or a share opened from the
        // network view (sourceResourceId, slice 9.3a 4.5)
        const fromSignIn = !!(this.sourcePcId || this.sourceResourceId) && this.mode !== 'npc';
        const isCopy = fromSignIn && transfer === 'copy';
        
        // Create a temporary sprite-like object for the inventory system
        const tempSprite = takeStandIn(item, inventoryImageKey,
            fromSignIn ? { ...this.sourceExtras(), transfer: transfer || 'move' } : {});
        
        // One take at a time per slot: a second press or click inside the server round trip
        // would add the item twice. Cleared when the take ends so a failed one can be retried.
        const takeSlot = itemElement?.parentElement || null;
        if (takeSlot?.dataset) {
            if (takeSlot.dataset.taking) return false;
            takeSlot.dataset.taking = '1';
        }
        let addResult;
        try {
            addResult = await addToInventory(tempSprite);
        } catch (err) {
            if (takeSlot?.dataset) delete takeSlot.dataset.taking;
            throw err;
        }
        if (takeSlot?.dataset && !(addResult && addResult.ok && !isCopy)) delete takeSlot.dataset.taking;
        // Keyring K3a (R1 m2): a file taken (copied or moved) counts as opened for an "In file" tag
        if (addResult && addResult.ok) {
            try { window.keyring?.noteOpened?.(item?.id); } catch (e) { /* no keyring */ }
        }
        if (addResult && addResult.ok && isCopy) {
            // A copy stays on the PC (and in its profile on every PC)
            if (window.playUISound) window.playUISound('item');
            const copied = addResult.bag ? `Copied ${displayDashes(item.name)}. The original stays here.` : `Copied ${displayDashes(item.name)} to inventory`;
            this.showMessage(addResult.clue ? `Copied ${displayDashes(item.name)}. Noted in your case file.` : copied, 'success');
        } else if (addResult && addResult.ok) {
            if (window.playUISound) window.playUISound('item');
            // Remove from container display; the focus moves on to the next icon (or the desktop)
            const slot = itemElement.parentElement;
            const focusNext = this.focusAfterIconRemoved(slot);
            slot.remove();
            if (focusNext) {
                if (!focusNext.classList.contains('desktop-icon') && !focusNext.classList.contains('container-content-slot') && focusNext.tagName !== 'BUTTON') focusNext.setAttribute('tabindex', '-1');
                focusNext.focus?.({ preventScroll: true });
            }
            
            // Remove from contents array
            // (and, in NPC mode, from the NPC's itemsHeld, which updates the Ink variables)
            this.dropFromContents(item);

            // Show success message
            // A notes item that is not readable (so it skipped the viewer route) still belongs in
            // the Notepad: the server add makes no inventory slot for notes types, so without
            // this it vanished (take-toast review m4). Content rule: this route skips onRead/onPickup
            // setVariable and item_picked_up, so a container note that must set a variable needs
            // text plus readable:true to take the viewer route (take-toast R3 m3).
            // Its variants are resolved as for any handed-over note.
            const wording = /^notes\d*$/.test(item.type) ? handedNoteWording(item) : { text: '', observations: '' };
            const noteText = wording.text || wording.observations;
            if (noteText && window.addNote) {
                const body = wording.observations && wording.text ? `${wording.text}\n\nObservation: ${wording.observations}` : noteText;
                const added = window.addNote(item.name || 'Note', body, !!item.important, item.noticeStyle);
                if (added && item.noObservations === true) added.noObservations = true;
                // addNote returns the existing note (marked read) for a duplicate: no reader
                // opens here, so the window says it is already held (no toast)
                if (added && added.read === true) {
                    this.showMessage(window.noteAlreadyText?.() || 'Already in your notes.', 'success');
                } else {
                    this.showMessage(displayDashes(window.noteAddedText?.(item.name) || `Added ${item.name} to your notes`), 'success');
                }
            } else if (addResult.bag) {
                // The bag says it arrived; a move off a PC is still worth saying here
                if (fromSignIn) this.showMessage(`Moved ${displayDashes(item.name)} off this computer`, 'success');
            } else if (!(addResult.reason === 'already' && item.onePerType === true)) {
                // A second one-per-type item was not added: the inventory has said "You've already got one."
                this.showMessage(fromSignIn ? `Moved ${displayDashes(item.name)} to inventory` : `Added ${displayDashes(item.name)} to inventory`, 'success');
            }
            
            // If container is now empty, update display
            if (this.contents.length === 0) {
                const contentsGrid = document.getElementById('container-contents-grid');
                if (this._breakInFound) {
                    this.hideEmptyContents();
                } else if (contentsGrid && !this.breakInPickerUp()) {
                    contentsGrid.innerHTML = '<p class="empty-contents">This container is empty.</p>';                }
            }
        } else {
            if (window.playUISound) window.playUISound('reject');
            this.showMessage(`Failed to add ${displayDashes(item.name)} to inventory`, 'error');
        }
        // K4: Connect from a desktop takes the file first and reads this
        return !!(addResult && addResult.ok);
    }

    // async for the same reason as takeItem above.
    async takeContainer() {
        console.log('Taking container:', this.containerItem);
        
        // Ensure container item has setVisible method if it doesn't already
        if (!this.containerItem.setVisible) {
            this.containerItem.setVisible = function(visible) {
                console.log(`Mock setVisible(${visible}) called on container item`);
            };
        }
        
        // Add container to inventory
        const addResult = await addToInventory(this.containerItem);
        if (addResult && addResult.ok) {
            if (!addResult.bag) this.showMessage(`Added ${displayDashes(this.containerItem.scenarioData.name)} to inventory`, 'success');
            
            // Close the minigame after a short delay
            setTimeout(() => {
                this.complete(true);
            }, 1500);
        } else {
            this.showMessage(`Failed to add ${displayDashes(this.containerItem.scenarioData.name)} to inventory`, 'error');
        }
    }
    
    showMessage(message, type) {
        const messageElement = document.createElement('div');
        messageElement.className = `container-message container-message-${type}`;
        messageElement.textContent = message;
        // Read out politely by a screen reader (an error is as urgent as the page needs: polite)
        messageElement.setAttribute('role', 'status');

        this.messageContainer.appendChild(messageElement);

        // Remove message after 3 seconds
        setTimeout(() => {
            if (messageElement.parentElement) {
                messageElement.parentElement.removeChild(messageElement);
            }
        }, 3000);
    }
    
    /**
     * Complete the minigame
     * Override to handle returning to conversation for NPC inventory mode
     */
    complete(success) {
        // A superseded instance is ignored by the base class: flag and restart nothing (R4 m2)
        if (window.MinigameFramework && window.MinigameFramework.currentMinigame !== this) {
            return super.complete(success);
        }
        // If in NPC mode, return to the conversation instead of just closing
        if (this.mode === 'npc') {
            // Check if we're in the middle of transitioning to another minigame (e.g., notes)
            // If pendingContainerReturn exists, it means we should return to container, not conversation
            if (window.pendingContainerReturn) {
                console.log('Container minigame (NPC mode) closing - but pendingContainerReturn exists, so just closing');
                // The hand-over continues the chat chain: keep the pending return
                this._returnsToChat = true;
                // Just close normally - we'll return to container after the next minigame
                super.complete(success);
            } else {
                console.log('Container minigame (NPC mode) closing - returning to conversation');
                
                // The framework keeps the pending return for a close that hands back to the chat
                // and drops it for any other end (minigame-manager _dropStrandedChatReturn)
                const canReturn = !!window.returnToConversationAfterNPCInventory;
                this._returnsToChat = canReturn;
                if (canReturn && window.pendingConversationReturn) window.pendingConversationReturn.returning = true;

                // Call the parent complete to close the minigame
                super.complete(success);
                
                // Then return to the conversation via the minigame framework
                if (window.returnToConversationAfterNPCInventory) {
                    // Delay slightly to ensure minigame is fully closed
                    setTimeout(() => {
                        window.returnToConversationAfterNPCInventory();
                    }, 100);
                }
            }
        } else {
            // For regular containers, just close normally
            super.complete(success);
        }
    }
}

// Function to start the container minigame
export function startContainerMinigame(containerItem, contents, isTakeable = false, desktopMode = null, npcOptions = null, extra = null) {
    // Auto-detect desktop mode if not explicitly set
    if (desktopMode === null) {
        desktopMode = shouldUseDesktopModeForContainer(containerItem);
    }
    
    console.log('Starting container minigame', { containerItem, contents, isTakeable, desktopMode, npcOptions });
    
    // Initialize the minigame framework if not already done
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        return;
    }
    
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    
    // Start the container minigame
    window.MinigameFramework.startMinigame('container', null, {
        title: containerItem.scenarioData.name,
        containerItem: containerItem,
        contents: contents,
        isTakeable: isTakeable,
        desktopMode: desktopMode,
        cancelText: 'Close',
        showCancel: true,
        // A reopen after a reader closed: a sign-in desktop never falls through to the
        // sign-in screen (loadLoginDesktop)
        fromReturn: !!extra?.fromReturn,
        keepContents: !!extra?.keepContents,
        notice: typeof extra?.notice === 'string' ? extra.notice : '',
        noticeName: typeof extra?.noticeName === 'string' ? extra.noticeName : '',
        noticeTitle: typeof extra?.noticeTitle === 'string' ? extra.noticeTitle : '',
        focusReturn: extra?.focusReturn || null,
        slotReturn: extra?.slotReturn || null,
        focusEntry: extra?.focusEntry === true,
        scrollTop: extra?.scrollTop || 0,
        desktopBack: extra?.desktopBack || null,
        // A laptop desktop opens this app of its own at once (the card window's page maker)
        openApp: typeof extra?.openApp === 'string' ? extra.openApp : '',
        laptopNotice: typeof extra?.laptopNotice === 'string' ? extra.laptopNotice : '',
        ...(npcOptions && {
            mode: npcOptions.mode || 'container',
            npcId: npcOptions.npcId,
            npcDisplayName: npcOptions.npcDisplayName,
            npcAvatar: npcOptions.npcAvatar
        }),
        onComplete: (success, result) => {
            console.log('Container minigame completed', { success, result });
        }
    });
}

// Helper function to determine if a container should use desktop mode
function shouldUseDesktopModeForContainer(containerItem) {
    // Check if the container is a PC, tablet, or computer-related device
    const containerName = containerItem?.scenarioData?.name?.toLowerCase() || '';
    const containerType = containerItem?.scenarioData?.type?.toLowerCase() || '';
    const containerImage = containerItem?.name?.toLowerCase() || '';
    
    if (isBagType(containerType) && containerItem?.scenarioData?.lockType !== 'login') return false;

    // Keywords that indicate desktop/computer devices
    const desktopKeywords = [
        'computer', 'pc', 'laptop', 'desktop', 'terminal', 'workstation',
        'tablet', 'ipad', 'surface', 'monitor', 'screen', 'display',
        'server', 'mainframe', 'console', 'kiosk', 'smartboard'
    ];
    
    // Check if any keyword matches
    const allText = `${containerName} ${containerType} ${containerImage}`.toLowerCase();
    return desktopKeywords.some(keyword => allText.includes(keyword));
}

// A PC's sign-in desktop whose session ended while a file was open: it is not reopened
function pcSessionEnded(containerState) {
    const lockable = containerState.containerItem;
    const pcData = lockable?.scenarioData;
    return !containerState.npcOptions && pcData?.lockType === 'login' && !!pcData.id
        && !isNetworkScreenContainer(lockable) && !!window.pcSessions
        && typeof window.pcSessions.has === 'function' && !window.pcSessions.has(pcData.id);
}

// Function to return to container after notes minigame
export function returnToContainerAfterNotes({ reopen = true } = {}) {
    console.log('Returning to container after notes minigame');
    
    // Check if there's a pending container return
    if (window.pendingContainerReturn) {
        const containerState = window.pendingContainerReturn;
        
        // Clear the pending return state
        window.pendingContainerReturn = null;
        let noteNotice = '';
        // The reader asked for the next unread note of its paging session: after the take below,
        // the owning container opens it with a click's own events, instead of reopening itself
        const handoff = pagerHandoff(containerState, reopen);
        if (containerState.unread) delete containerState.itemToTake;

        // Check if we should remove a notes item after the notes minigame
        if (containerState.itemToTake) {
            console.log('Removing notes item after notes minigame:', containerState.itemToTake);
            
            // Notes-family items: register with server so the container filters them on next load.
            // inventory.js skips the UI slot for notes types — they live in the notepad.
            // (takeable was set to false by interactions.js before opening the minigame.)
            // The second add is the retry for a failed first one, and announces the note (once:
            // takeNoteAndAnnounce keeps track) when it is the add that succeeds.
            const stored = (async () => {
                if (!window.addToInventory || containerState.noteWasTakeable === false) return null;
                // A kept note (addToNotes:false) has its tray slot from the reader's add: nothing to retry
                if (containerState.itemToTake.addToNotes === false
                    && (window.inventory?.items || []).some(held => held?.scenarioData === containerState.itemToTake
                        || (held?.scenarioData?.id && held.scenarioData.id === containerState.itemToTake.id))) {
                    return { ok: true, reason: 'already' };
                }
                const tempSprite = {
                    scenarioData: containerState.itemToTake,
                    name: containerState.itemToTake.type,
                    objectId: `temp_${Date.now()}`,
                    ...(containerState.sourceExtras || {}),
                    setVisible: function() {}
                };
                return window.takeNoteAndAnnounce
                    ? window.takeNoteAndAnnounce(tempSprite, containerState.takeableBefore)
                    : window.addToInventory(tempSprite);
            })();
            
            // Remove from container display
            if (containerState.itemElement && containerState.itemElement.parentElement) {
                containerState.itemElement.parentElement.remove();
            }
            
            // Remove from contents array
            const itemIndex = containerState.contents.findIndex(content => content === containerState.itemToTake);
            if (itemIndex !== -1) {
                containerState.contents.splice(itemIndex, 1);
            }

            // Neither add stored it: the note stays on the server, so the next open lists it
            // again (the contents are reloaded from the server); the array is put back too
            Promise.resolve(stored).then((result) => {
                if (result && result.ok === false && itemIndex !== -1
                    && !containerState.contents.includes(containerState.itemToTake)
                    && containerState.itemToTake.takeable === true) {
                    containerState.contents.splice(Math.min(itemIndex, containerState.contents.length), 0, containerState.itemToTake);
                }
            }).catch(() => {});
            
            // Said where the player is looking. The container reopens with the message in
            // its window (a toast would be held until it closed: m09 "no confirmation").
            // A route that reopens nothing (the last note, a blocked reader, a session that
            // ended) has no window to carry it, so it gets the toast, shown at once.
            // A note already in the Notepad is not announced again, in the window or as a toast
            // A kept note is not in the Notepad: its "Picked up" toast was shown at the take
            const repeatTake = noteWasRepeat(containerState) || containerState.itemToTake.addToNotes === false;
            noteNotice = repeatTake ? '' : (window.noteAddedText?.(containerState.itemToTake.name) || '');
            if (repeatTake) {
                window.clearExpectedPanel?.();
            } else if (handoff) {
                // The notice goes in the next reader's row, not a toast per page
                window.expectPanelWithin?.(1000);
            } else if (!reopen || lastNoteClosesToWorld(containerState) || pcSessionEnded(containerState)
                || (emptiedFolderDesktop(containerState) && pcSessionEnded({ containerItem: emptiedFolderDesktop(containerState), npcOptions: null }))) {
                noteNotice = '';
                window.clearExpectedPanel?.();
                window.announceNoteAdded?.(containerState.itemToTake.name);
            } else if (noteNotice) {
                window.expectPanelWithin?.(1000);
            } else {
                // No text helper loaded: fall back to the toast, held for the reopened window
                window.expectPanelWithin?.(1000);
                window.announceNoteAdded?.(containerState.itemToTake.name);
            }
        }

        // A file taken as it opened: its notice was shown by its reader, or it is said now, once.
        // The name stays empty (announceNoteAdded is the notes toast): the title says what it is.
        let noticeName = noteNotice && containerState.itemToTake ? containerState.itemToTake.name : '';
        let noticeTitle = '';
        const fileNotice = !containerState.itemToTake && containerState.takeNotice && !containerState.takeNoticeShown
            ? containerState.takeNotice : '';
        if (fileNotice) {
            containerState.takeNoticeShown = true;
            if (handoff || (reopen && !lastNoteClosesToWorld(containerState) && !pcSessionEnded(containerState)
                && !(emptiedFolderDesktop(containerState) && pcSessionEnded({ containerItem: emptiedFolderDesktop(containerState), npcOptions: null })))) {
                // In the next row, or in the window that reopens
                noteNotice = fileNotice;
                noticeTitle = FILE_NOTICE_TITLE;
            } else {
                window.clearExpectedPanel?.();
                window.gameAlert?.(fileNotice, 'info', FILE_NOTICE_TITLE, 3000);
            }
        }

        if (handoff) {
            const session = containerState.pager.session;
            session.owner.handleInteractiveItem(handoff.item, null, {
                session, notice: noteNotice, focus: containerState.pager.focus
            });
            return;
        }

        // A hit, the knockout screen, a conversation or a room change closed the reader
        // (containerReturnBlocked): the note above is still taken, the container stays shut
        if (!reopen) return;

        // The note was the last thing in an ordinary container: nothing is left to take, so
        // it closes to the world instead of reopening an empty list. A desktop or a network
        // screen keeps its own return (its folder is a place, not a pile).
        if (lastNoteClosesToWorld(containerState)) return;

        // A PC's sign-in desktop whose session ended while the file was open (the owner came
        // back, the screen locked, someone signed in there): the desktop was not open to
        // close, so its message is shown now and the player stays in the world. Never the
        // PC's sign-in screen from here: that skips the check for an owner at the desk
        // (lab UX review M2).
        const lockable = containerState.containerItem;
        const pcData = lockable?.scenarioData;
        if (pcSessionEnded(containerState)) {
            const ended = window.pcSessions.takeEndedMessage?.(pcData.id);
            window.gameAlert?.(ended?.message || 'Signed out', 'info', pcData.name || 'PC', 3000);
            return;
        }

        // The last note of a folder opened from a desktop: straight back to that desktop (one
        // close, not an empty folder and then the desktop). Its session is checked first.
        const emptiedDesk = emptiedFolderDesktop(containerState);
        if (emptiedDesk) {
            const deskData = emptiedDesk.scenarioData;
            if (pcSessionEnded({ containerItem: emptiedDesk, npcOptions: null })) {
                const ended = window.pcSessions.takeEndedMessage?.(deskData.id);
                window.gameAlert?.(ended?.message || 'Signed out', 'info', deskData.name || 'PC', 3000);
                return;
            }
            startContainerMinigame(
                emptiedDesk, null, desktopTakeable.get(emptiedDesk) === true, roomBacks.has(emptiedDesk) ? null : true, null,
                { fromReturn: true, notice: noteNotice, noticeName, noticeTitle, desktopBack: roomBacks.get(emptiedDesk) || null }
            );
            return;
        }

        // Start the container minigame - don't pass contents, let it reload from server
        // This ensures items already in inventory are filtered out
        startContainerMinigame(
            containerState.containerItem,
            // An NPC item list has no server record to reload from: it reopens with what is left
            containerState.npcOptions || containerState.unread ? containerState.contents : null,
            containerState.isTakeable,
            // A network screen keeps its desktop layout (a share from the view has no PC
            // sprite to auto-detect it from); others auto-detect or use npcOptions
            isNetworkScreenContainer(containerState.containerItem) ? true : null,
            containerState.npcOptions, // Restore NPC context if it was saved
            { fromReturn: true, keepContents: !!containerState.unread, notice: noteNotice, noticeName, noticeTitle, focusReturn: containerState.focusReturn || null, slotReturn: containerState.slotReturn || null, scrollTop: containerState.scrollTop || 0, desktopBack: containerState.desktopBack || null }
        );
    } else {
        console.log('No pending container return found');
    }
}

/**
 * Return to the conversation after closing the NPC inventory container
 * This handles the flow: Conversation → NPC Inventory → Back to Conversation
 */
export function returnToConversationAfterNPCInventory() {
    console.log('Returning to conversation after NPC inventory');
    
    // Check if there's a pending conversation return
    if (window.pendingConversationReturn) {
        const conversationState = window.pendingConversationReturn;
        
        // Keep the pending return state until the chat has restarted, so the NPC (npc-needs
        // inChatWith) never sees a gap between the inventory closing and the chat resuming

        console.log('Restoring conversation:', conversationState);
        
        // Restart the appropriate conversation minigame
        if (!window.MinigameFramework) {
            window.pendingConversationReturn = null;
        } else if (!conversationState.resuming) {
            conversationState.resuming = true;
            // Small delay to ensure container is fully closed
            setTimeout(() => {
                try {
                    if (conversationState.type === 'person-chat') {
                        // Restart person-chat minigame
                        window.MinigameFramework.startMinigame('person-chat', null, {
                            npcId: conversationState.npcId,
                            fromTag: true  // Flag to indicate we're resuming from a tag action
                        });
                    } else if (conversationState.type === 'phone-chat') {
                        // Restart phone-chat minigame
                        window.MinigameFramework.startMinigame('phone-chat', null, {
                            npcId: conversationState.npcId,
                            fromTag: true  // Flag to indicate we're resuming from a tag action
                        });
                    }
                } catch (err) {
                    // The chat cannot be restored: say so, rather than losing it silently (R3 m2)
                    console.warn('Could not resume the chat with', conversationState.npcId, 'after the NPC inventory:', err);
                } finally {
                    if (window.pendingConversationReturn === conversationState) window.pendingConversationReturn = null;
                }
            }, 50);
        }
    } else {
        console.log('No pending conversation return found');
    }
}
