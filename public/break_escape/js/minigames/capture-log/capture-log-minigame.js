// The capture log (engine plan section 6): an inventory holder for credentials, sessions and
// findings. Its screen lists four sections, each hidden when empty:
//
//   Sign-ins  credential rows (credential keyring plan 8.7, K3d), from se_captures, GET /keyring
//             and GET /capture_secrets through signin-rows.js: one row per account's password,
//             one per other sign-in. Read in place.
//   Captures  capture rows that are not sign-ins: PINs, footholds and findings.
//   Sessions  filed network link items (with 9.3a's networkLinks), the remote sessions under them
//             (with 9.3a's pcSessions), and filed items whose click opens a view (contents).
//   Findings  filed readable items; a click runs the item's ordinary click.
//
// Filing is a view of the inventory, not a move: one tray rule hides the slot of an item whose
// storeIn names a held holder, and draws the holder's badge (the count of new rows). The module
// registers the capture_log type with the minigame starter registry, so a tray click reaches it
// through interactions.js's registry branch.
//
// Returning to the device: it never closes itself to make way. A Findings or view row runs the
// item's click while the device is open, and the next screen displaces it (no event). Then one
// return listener (at most one at a time) waits for that screen's minigame_completed or
// minigame_failed and reopens the device. An event from the device's own class spends the
// listener (the player has left the device), and starting the device drops any armed listener.

import { MinigameScene } from '../framework/base-minigame.js';
import { MinigameFramework } from '../framework/minigame-manager.js';
import { registerMinigameStarter } from '../../systems/minigame-registry.js';
import { registerTrayRule, refreshInventoryTray } from '../../systems/inventory.js';
import { writeGlobal } from '../../systems/global-writer.js';
import {
    SEEN_PREFIX, HOLDER_TYPE, allRows, buildSections, filedIn, isHolder, newKeys, readSeen, rowKeys
} from './capture-log-model.js';
import { captureBannerText, capturesReveal, loadCaptureSecrets, loadWifiKeys } from './capture-rows.js';
import { buildSignInRow } from './signin-rows.js';
import { MORE_BELOW_TEXT } from '../../utils/more-below.js';
import { scrollOnWhenTapped } from '../../utils/scroll-cue.js';
import {
    SIGNINS_HEADING, WIFI_ROWS_HEADING, CAPTURES_HEADING, HASHES_HEADING, HASHES_BANNER_TEXT, SIGNINS_BANNER_TEXT, CAPTURES_ROWS_BANNER_TEXT
} from '../../utils/remote-host-text.js';

export const SCENE_TYPE = 'capture-log';

const win = () => (typeof window !== 'undefined' ? window : {});
const globals = () => win().gameState?.globalVariables || {};
const items = () => (Array.isArray(win().inventory?.items) ? win().inventory.items : []);
const social = () => win().gameScenario?.social || {};

/**
 * The remote sessions source (section 6, Sessions source 2), present only when both 9.3a's
 * window.pcSessions.list and window.networkLinks.openSession exist (feature detection: before
 * 9.3a's client steps the section has no session rows and nothing fails).
 */
export function sessionsSource() {
    const w = win();
    if (typeof w.pcSessions?.list !== 'function' || typeof w.networkLinks?.openSession !== 'function') return null;
    try {
        const list = w.pcSessions.list();
        return Array.isArray(list) ? list : null;
    } catch (err) {
        console.warn('[capture-log] pcSessions.list failed:', err);
        return null;
    }
}

const EMPTY_SECTIONS = () => ({ signins: [], hashes: [], captures: [], sessions: [], findings: [] });

/** The page's keyring (systems/keyring.js sets window.keyring), or null before it loads. */
function keyringRef() {
    const k = win().keyring;
    return k && typeof k.listAnswer === 'function' ? k : null;
}

/**
 * The no-screen GET /keyring answer the rows are built from (plan 8.7): its entries and captures
 * map, when this page first got each entry, and the keyring's file wait for a registry password.
 * Null before the first answer: the rows then come from the globals alone.
 */
export function keyringAnswer() {
    const k = keyringRef();
    let answer = null;
    try { answer = k ? k.listAnswer() : null; } catch (err) { answer = null; }
    if (!answer || typeof answer !== 'object') return null;
    return {
        entries: Array.isArray(answer.entries) ? answer.entries : [],
        captures: answer.captures && typeof answer.captures === 'object' ? answer.captures : {},
        firstSeen: k.firstSeen,
        foundVisible: typeof k.foundVisible === 'function' ? (e) => k.foundVisible(e) : undefined,
        tokenSecondsLeft: typeof k.tokenSecondsLeft === 'function' ? (id) => k.tokenSecondsLeft(id) : undefined,
        crackSecondsLeft: typeof k.crackSecondsLeft === 'function' ? (id) => k.crackSecondsLeft(id) : undefined
    };
}

/**
 * Ask GET /keyring in the background (after the pending sync), so the rows get the server's
 * tags and joins. test_capture_log declares no credentials, so the page-start prime never runs:
 * the device asks itself. Never throws; resolves when the answer has been taken (or failed).
 */
export async function askKeyring() {
    let k = keyringRef();
    if (!k) {
        try {
            const mod = await import('../../systems/keyring.js');
            k = mod.getKeyring();
        } catch (err) {
            return null;
        }
    }
    try {
        return typeof k.refresh === 'function' ? await k.refresh() : await k.fetch(null);
    } catch (err) {
        return null;
    }
}

function sectionsFor(holder, { secrets = null, secretsState = null } = {}) {
    return buildSections({ holder, items: items(), globals: globals(), sessionsSource: sessionsSource(),
        keyring: keyringAnswer(), secrets, secretsState, social: social() });
}

function findHolder(holderId) {
    return items().find((it) => it?.scenarioData?.id === holderId && isHolder(it)) || null;
}

// ---- the tray rule ----------------------------------------------------------------------

/** The rule registered with registerTrayRule: file items in their holder, badge the holder. */
export function captureLogTrayRule(item, list) {
    ensureListening();
    const holderId = filedIn(item, list);
    if (holderId) return { hidden: true, holderId };
    // A laptop desktop that files captures badges through its own apps (laptop-badges.js)
    if (isHolder(item) && item?.scenarioData?.laptopDesktop !== true) {
        const sections = buildSections({ holder: item, items: list, globals: globals(), sessionsSource: sessionsSource(),
            keyring: keyringAnswer(), social: social() });
        return { badge: newKeys(sections, readSeen(globals())).length };
    }
    return null;
}

// ---- events -------------------------------------------------------------------------------

let listeningOn = null;
let openScene = null;

function onCapturesChanged() {
    refreshInventoryTray();
    if (openScene) { openScene.redraw(); openScene.loadSecrets(); }
    // A new capture changes the server's captures map (its tag and account join): ask again.
    // Only a held capture log lists captures, so no ask is made for a game without one.
    if (openScene || items().some((it) => it?.scenarioData?.type === HOLDER_TYPE || it?.scenarioData?.holds?.captures === true)) askWithRetry();
}

export const CAPTURE_ASK_RETRY_MS = 2000;
let retryTimer = null;
/**
 * askKeyring, and when the answer failed or timed out (null) one more ask after a short wait, so
 * a capture the row guard holds back is not left off the list until some later trigger (K3d R2).
 * One retry at a time; a retry that fails too is left to the next trigger.
 */
function askWithRetry() {
    return askKeyring().then((answer) => {
        if (answer !== null || retryTimer) return answer;
        retryTimer = setTimeout(() => { retryTimer = null; askKeyring(); }, CAPTURE_ASK_RETRY_MS);
        retryTimer.unref?.();
        return answer;
    });
}
/** The no-screen keyring answer changed (systems/keyring.js): re-badge and redraw in place. */
function onKeyringChanged() {
    refreshInventoryTray();
    openScene?.redraw();
}
function onSessionsChanged() {
    refreshInventoryTray();
    openScene?.redraw();
}
function onInventoryChanged() {
    openScene?.redraw();
}

// ---- found Wi-Fi keys without opening the log (review R1 M1) -------------------------------

/** The wait after a find before GET /capture_secrets is asked (tests shorten it). */
export const WIFI_KEYS_WAIT = { ms: 1000 };
let wifiTimer = null;

/** The gameScenario whose answer had no wifiKeys (no keyed network): it is not asked again. */
let keylessGame = null;

/**
 * Ask for the found Wi-Fi keys a moment after a find, so the tray badge counts a new password
 * without the log or a Join screen being opened. Only with network links, while a capture log is
 * held, and no more once an answer shows the game has no keyed network. One request per burst: finds while one is waiting
 * ride on it (the ask waits for the pending sync, so they reach the server first).
 */
export function scheduleWifiKeys() {
    const game = win().gameScenario;
    if (wifiTimer || (game && keylessGame === game) || !win().networkLinks || !items().some((it) => isHolder(it))) return false;
    wifiTimer = setTimeout(async () => {
        wifiTimer = null;
        const list = await loadWifiKeys({ onKeyless: () => { keylessGame = game; } });
        if (!list) return;
        refreshInventoryTray();
        openScene?.redraw();
    }, WIFI_KEYS_WAIT.ms);
    wifiTimer.unref?.();
    return true;
}

function onWifiFindMaybe() { scheduleWifiKeys(); }
function onGlobalChanged(_data, type) {
    const name = typeof type === 'string' ? type.slice('global_variable_changed:'.length) : '';
    // The bootstrap leaves wifiKeyed out when no network names a toldWhen global
    const told = win().gameScenario?.wifiKeyed?.toldWhen;
    if (Array.isArray(told) && told.includes(name)) scheduleWifiKeys();
}

/** Listen on the current dispatcher (idempotent; a dispatcher replaced later gets its own). */
export function ensureListening() {
    const d = win().eventDispatcher;
    if (!d || typeof d.on !== 'function' || listeningOn === d) return false;
    listeningOn = d;
    d.on('global_variable_changed:se_captures', onCapturesChanged);
    for (const name of ['pc_signed_in', 'pc_signed_out', 'network_device_unplugged']) d.on(name, onSessionsChanged);
    d.on('inventory_changed', onInventoryChanged);
    d.on('keyring_changed', onKeyringChanged);
    // Found Wi-Fi keys: a note, a pickup (the start items' load raises it too), a fixed card
    // read, a toldWhen global, and once now, so a key found before a reload badges too. Never
    // inventory_changed: the tray refresh after an answer raises it, which would ask again. Each
    // handler asks nothing once the game is known to have no keyed network.
    for (const name of ['note_added', 'note_saved', 'item_picked_up:*', 'wifi_card_seen']) d.on(name, onWifiFindMaybe);
    d.on('global_variable_changed:*', onGlobalChanged);
    scheduleWifiKeys();
    return true;
}

// ---- returning to the device --------------------------------------------------------------

let armed = null; // { handler, dispatcher }
let leftFrom = null; // { holderId, key, top }: the row last opened and the list's scroll then

export function disarmReturn() {
    if (!armed) return;
    const { handler, dispatcher } = armed;
    armed = null;
    dispatcher?.off?.('minigame_completed', handler);
    dispatcher?.off?.('minigame_failed', handler);
}

export function returnArmed() {
    return !!armed;
}

/**
 * Arm the one return listener, after an item's click has returned. It waits for the next
 * minigame_completed or minigame_failed: one from the device itself spends it; any other waits
 * one tick and, if no minigame is open and no file is on its way back to a desktop
 * (window.pendingContainerReturn), reopens the device and is spent; otherwise it stays armed.
 */
export function armReturn(holderId) {
    disarmReturn();
    const dispatcher = win().eventDispatcher;
    if (!dispatcher || typeof dispatcher.on !== 'function') return;
    const handler = (data) => {
        if (!armed || armed.handler !== handler) return;
        if (data?.minigameName === CaptureLogMinigame.name) { disarmReturn(); return; }
        setTimeout(() => {
            if (!armed || armed.handler !== handler) return;
            if (MinigameFramework.currentMinigame || win().pendingContainerReturn) return; // stays armed
            disarmReturn();
            returnToCaptureLog(holderId);
        }, 0);
    };
    armed = { handler, dispatcher };
    dispatcher.on('minigame_completed', handler);
    dispatcher.on('minigame_failed', handler);
}

/** Reopen the device (a trip's returnTo, the return listener). Nothing happens if it left the inventory. */
export function reopenCaptureLog(holderId) {
    // The X of a screen in the laptop's frame closes the laptop: the log does not come back
    if (win().laptopHome?.closingLaptop?.()) return false;
    const holder = findHolder(holderId);
    if (!holder) return false;
    startCaptureLog(holder);
    return true;
}

/** The held device that lists captures, or null. */
function capturesHolder() {
    return items().find((it) => isHolder(it) && it?.scenarioData?.id) || null;
}

/** Open the device at one capture's row (a hint's "Open capture log" button). */
export function showCapture(targetId) {
    const holder = capturesHolder();
    if (!holder) return false;
    startCaptureLog(holder, { focusCapture: targetId });
    return true;
}

/** Back from a screen a row opened: the device again, at that row and scroll position. */
export function returnToCaptureLog(holderId) {
    const place = leftFrom?.holderId === holderId ? leftFrom : null;
    if (!reopenCaptureLog(holderId)) return false;
    if (place) openScene?.showPlace(place);
    return true;
}

// ---- the screen ---------------------------------------------------------------------------

function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
}

/**
 * How often an open log looks at a live token row's time (K5 R1 m1). A look is cheap and the row
 * redraws only when its text would change, so a step shows within this many ms of its real minute.
 */
export const SECRET_ATTEMPTS = 4;
export const SECRET_RETRY_MS = 1500;
export const TOKEN_ROW_REFRESH_MS = 10 * 1000;

/** The step a token's line shows for `secs` left: changes exactly when the row's text changes. */
export function tokenStep(secs) {
    if (!Number.isFinite(secs)) return 'none';
    return secs <= 0 ? 'over' : (secs < 60 ? 'under' : String(Math.ceil(secs / 60)));
}

export class CaptureLogMinigame extends MinigameScene {
    // Draws in the shared console window (UI decision X8): a short list, so it wraps its content
    static consoleWindow = true;
    // Pause between /capture_secrets asks while a capture is missing from the answer (a test may shorten it)
    static secretRetryMs = SECRET_RETRY_MS;

    constructor(container, params) {
        super(container, { title: 'Capture log', cancelText: 'Close', ...params });
        this.holderId = params?.holderId || null;
        this.secrets = null;
        // 'loading' until /capture_secrets has a value for every captured credential, 'failed' if it will not
        this.secretsState = 'loading';
        this.secretsRun = 0;
        this.lastKeys = [];
        // The keys marked New in this opening: a row stays marked while the device is open,
        // through redraws, though its seen key was written on the first draw
        this.shownNew = new Set();
    }

    consoleTitle() {
        return this.params?.title || 'Capture log';
    }

    init() {
        super.init();
        this.container.classList?.add('capture-log-minigame');
        this.gameContainer.classList?.add('capture-log-frame');
        this.root = el('div', 'capture-log pixel-scroll');
        this.gameContainer.appendChild(this.root);
        // "More below" under the list while rows run past its foot, the laptop home's strip
        this.more = el('div', 'capture-log-more');
        this.more.hidden = true;
        this.more.setAttribute('aria-hidden', 'true');
        this.more.appendChild(el('span', 'capture-log-more-arrow'));
        this.more.appendChild(el('span', 'capture-log-more-text', MORE_BELOW_TEXT));
        this.gameContainer.appendChild(this.more);
        this._stopMoreTaps = scrollOnWhenTapped(this.root, this.more, { root: this.gameContainer });
        this.addEventListener(this.root, 'scroll', () => this.updateMoreCue());
        if (typeof window !== 'undefined') this.addEventListener(window, 'resize', () => this.updateMoreCue());
        if (typeof document !== 'undefined') document.fonts?.ready?.then?.(() => this.updateMoreCue());
        this.redraw();
    }

    /** Show "More below" while the rows run past the list's bottom edge. */
    updateMoreCue() {
        const root = this.root;
        const more = this.more;
        if (!root || !more) return false;
        const below = (root.scrollHeight - root.clientHeight - root.scrollTop) > 2;
        more.hidden = !below;
        return below;
    }

    start() {
        super.start();
        openScene = this;
        this.loadSecrets();
        this.loadKeyring();
        this.loadWifiKeys();
        // K5: a live token row's minutes step as the page's own clock moves (no request), as the desktop's bar does; it stops when the log closes
        this.tokenTimer = setInterval(() => this.tickTokens(), TOKEN_ROW_REFRESH_MS);
    }

    /** Redraw in place when a token row shows minutes, keeping the scroll position. */
    tickTokens() {
        if (openScene !== this || !this.root?.querySelector('[data-timed="true"]')) return;
        // Redraw only when a row's text would change (a minute step, or a token running out)
        const k = keyringAnswer();
        const sig = (this.timedIds || []).map((id) => `${id}:${tokenStep(k?.tokenSecondsLeft?.(id))}`).join('|');
        if (sig === this.tokenSig) return;
        const top = this.root.scrollTop;
        this.redraw();
        this.root.scrollTop = top;
    }

    /**
     * The found Wi-Fi keys (GET /capture_secrets `wifiKeys`) in the background, then a redraw. Only
     * where the game has network links (Wi-Fi joins go through them); a failure keeps the last list.
     */
    async loadWifiKeys() {
        if (typeof window === 'undefined' || !window.networkLinks) return;
        const list = await loadWifiKeys();
        if (list && openScene === this) this.redraw();
    }

    /** GET /keyring in the background, then a redraw (keyring_changed redraws too, when the rev moved). */
    async loadKeyring() {
        await askKeyring();
        if (openScene === this) this.redraw();
    }

    cleanup() {
        if (this.tokenTimer) { clearInterval(this.tokenTimer); this.tokenTimer = null; }
        if (openScene === this) openScene = null;
        this._stopMoreTaps?.();
        this._stopMoreTaps = null;
        super.cleanup();
    }

    holder() {
        return findHolder(this.holderId);
    }

    /** Whether every captured credential has its value in the loaded map. */
    secretsComplete() {
        const caps = Object.values(globals()?.se_captures || {});
        return caps.every((c) => c?.kind !== 'credential' || (this.secrets && typeof this.secrets[c.targetId] === 'string' && this.secrets[c.targetId]));
    }

    /**
     * GET /capture_secrets, again a few times while a capture is not in the answer yet (its state
     * sync may still be on the way). Rows read Loading... meanwhile and Could not load if it ends
     * without the value; a newer call supersedes an older one.
     */
    async loadSecrets() {
        if (!capturesReveal(social())) return;
        const run = ++this.secretsRun;
        if (!this.secretsComplete()) this.secretsState = 'loading';
        for (let attempt = 0; attempt < SECRET_ATTEMPTS; attempt++) {
            if (attempt) await new Promise((r) => setTimeout(r, CaptureLogMinigame.secretRetryMs));
            if (openScene !== this || run !== this.secretsRun) return;
            const secrets = await loadCaptureSecrets();
            if (openScene !== this || run !== this.secretsRun) return;
            if (secrets) this.secrets = { ...(this.secrets || {}), ...secrets };
            if (this.secretsComplete()) { this.secretsState = 'ready'; this.redraw(); return; }
            if (secrets) this.redraw();
        }
        this.secretsState = 'failed';
        this.redraw();
    }

    redraw() {
        if (!this.root) return;
        const holder = this.holder();
        const sections = holder ? sectionsFor(holder, { secrets: this.secrets, secretsState: this.secretsState }) : EMPTY_SECTIONS();
        const seen = readSeen(globals());
        const unseen = newKeys(sections, seen);
        const keys = rowKeys(sections);
        for (const k of unseen) this.shownNew.add(k);
        // A row marked earlier in this opening keeps its mark, also when the keyring's answer has
        // since folded its capture into an account row (the old key is among its seenKeys)
        const fresh = new Set(allRows(sections)
            .filter((r) => this.shownNew.has(r.key) || (r.seenKeys || []).some((k) => this.shownNew.has(k)))
            .map((r) => r.key));
        this.timedIds = allRows(sections).filter((r) => r.timed && r.entry?.id).map((r) => r.entry.id);
        this.tokenSig = this.timedIds.map((id) => `${id}:${tokenStep(keyringAnswer()?.tokenSecondsLeft?.(id))}`).join('|');
        // Emptying the list drops its scroll and the focused row: both are put back below
        const top = this.root.scrollTop;
        const focusKey = this.root.contains(document.activeElement)
            ? document.activeElement.closest('[data-key]')?.dataset.key : null;
        this.root.textContent = '';

        const reveal = capturesReveal(social());
        const appendSection = (id, title, rows, build, banner = null) => {
            if (!rows.length) return;
            const section = el('section', `capture-log-section capture-log-${id}`);
            section.dataset.section = id;
            section.appendChild(el('h4', 'capture-log-heading', title));
            if (banner) section.appendChild(el('p', 'lpb-captures-banner capture-log-banner', banner));
            const list = el('ul', 'capture-log-list');
            for (const row of rows) {
                const node = build(row);
                node.dataset.key = row.key;
                if (fresh.has(row.key)) {
                    node.classList.add('capture-log-new');
                    // Inside the card, top right, for every kind of row (a sign-in card is the
                    // node itself; an item row's card is its button)
                    const card = node.querySelector?.(':scope > .capture-log-open') || node;
                    card.appendChild(el('span', 'capture-log-new-mark', 'New'));
                }
                list.appendChild(node);
            }
            section.appendChild(list);
            this.root.appendChild(section);
        };

        const signInRow = (r) => buildSignInRow(r).row;
        // Found Wi-Fi passwords sit under their own heading, with no banner: the Sign-ins one
        // speaks of captured sign-ins, so it shows only over rows of that list
        const isWifi = (r) => Array.isArray(r.kinds) && r.kinds.includes('wifi_key');
        const signins = sections.signins.filter((r) => !isWifi(r));
        appendSection('signins', SIGNINS_HEADING, signins, signInRow,
            reveal ? SIGNINS_BANNER_TEXT
                : captureBannerText(false, signins.some((r) => Array.isArray(r.kinds) && r.kinds.includes('cracked'))));
        appendSection('wifi', WIFI_ROWS_HEADING, sections.signins.filter(isWifi), signInRow);
        appendSection('hashes', HASHES_HEADING, sections.hashes, signInRow, HASHES_BANNER_TEXT);
        appendSection('captures', CAPTURES_HEADING, sections.captures, signInRow, CAPTURES_ROWS_BANNER_TEXT);
        appendSection('sessions', 'Sessions', sections.sessions, (row) => this.sessionRow(row));
        appendSection('findings', 'Findings', sections.findings, (row) => this.itemRow(row, null, () => this.openItem(row.item)));

        const logger = window.laptopApps?.keyloggerFitted?.() === true;
        if (logger && this.root.children.length) {
            // The rows may all come from other devices: say that the keylogger is at work too
            this.root.prepend(el('p', 'capture-log-banner capture-log-logger',
                'Your keylogger is fitted. It lists sign-ins here as people type them.'));
        }
        if (!this.root.children.length) {
            this.root.appendChild(el('p', 'capture-log-empty', logger ? 'Nothing caught yet.' : 'Nothing recorded yet.'));
            this.root.appendChild(el('p', 'capture-log-empty', logger
                ? 'Your keylogger will list sign-ins here as people type them.'
                : 'Put a device or a page to work, then look here again.'));
        }

        this.showPlace({ key: focusKey, top });
        this.markTarget(allRows(sections));
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => this.updateMoreCue());

        // A row is new until the device has been opened with it listed. Only the rows that read
        // as new are written: an account row seen under an old capture key writes nothing.
        this.lastKeys = keys;
        if (unseen.length) {
            // One key per new row (R3): the legacy whole-list is never written again.
            for (const k of unseen) writeGlobal(SEEN_PREFIX + k, true, { openChat: false });
            refreshInventoryTray();
            window.stateSync?.sync?.(); // saved now, so a reload straight after keeps them seen
        }
    }

    /** Focus the row with this key, if it is still listed, and scroll the list to `top`. */
    showPlace({ key, top }) {
        const row = key ? [...this.root.querySelectorAll('[data-key]')].find((n) => n.dataset.key === key) : null;
        row?.querySelector('button')?.focus({ preventScroll: true });
        this.root.scrollTop = top || 0;
        this.updateMoreCue?.();
    }

    /**
     * Outline the row of params.focusCapture and bring it into view, once: its row may only
     * appear on a later redraw, and later redraws keep the player's own scroll.
     */
    markTarget(rows) {
        const id = this.params?.focusCapture;
        if (!id) return;
        const old = `capture:${id}`;
        const hit = rows.find((r) => r.key === old || (r.seenKeys || []).includes(old));
        const node = hit && [...this.root.querySelectorAll('[data-key]')].find((n) => n.dataset.key === hit.key);
        if (!node) return;
        node.classList.add('capture-log-target');
        if (this.targetShown === hit.key) return;
        this.targetShown = hit.key;
        node.scrollIntoView?.({ block: 'nearest' });
    }

    itemRow(row, line, onClick) {
        const li = el('li', 'capture-log-row');
        const button = el('button', 'capture-log-open');
        button.type = 'button';
        const src = row.item?.src || row.picture;
        if (typeof src === 'string' && src) {
            const img = el('img', 'capture-log-picture');
            img.src = src;
            img.alt = '';
            button.appendChild(img);
        }
        const text = el('span', 'capture-log-text');
        text.appendChild(el('span', 'capture-log-name', row.name));
        if (line) text.appendChild(el('span', 'capture-log-line', line));
        button.appendChild(text);
        this.addEventListener(button, 'click', (e) => {
            e.preventDefault?.(); e.stopPropagation?.();
            // A listener armed by an earlier row (a refused unlock that opened nothing) is
            // dropped, so only the click that arms one is returned from.
            disarmReturn();
            leftFrom = { holderId: this.holderId, key: row.key, top: this.root.scrollTop };
            onClick();
        });
        li.appendChild(button);
        return li;
    }

    sessionRow(row) {
        const returnTo = () => returnToCaptureLog(this.holderId);
        if (row.kind === 'link') {
            return this.itemRow(row, row.line, () => {
                const links = win().networkLinks;
                if (typeof links?.open === 'function' && row.footholdId) links.open(row.footholdId, { returnTo });
                else this.openItem(row.item);
            });
        }
        if (row.kind === 'session') {
            const li = this.itemRow(row, [row.host, row.line].filter(Boolean).join(' · '), () => {
                win().networkLinks?.openSession?.(row.pcId, { returnTo });
            });
            li.classList.add('capture-log-session');
            return li;
        }
        return this.itemRow(row, row.line, () => this.openItem(row.item));
    }

    /** The item's ordinary click, while the device is still open, then the return listener. */
    openItem(item) {
        const handle = win().handleObjectInteraction;
        if (typeof handle !== 'function' || !item) return;
        handle(item);
        armReturn(this.holderId);
        this.dressWhenOpen(armed);
    }

    /**
     * A finding's reader opens straight away, or after a server check: look again for a while,
     * until it is dressed or this click's return listener is gone.
     */
    dressWhenOpen(listener, left = DRESS_TRIES) {
        if (dressFinding(MinigameFramework.currentMinigame, this) || left <= 0 || armed !== listener) return;
        const t = setTimeout(() => this.dressWhenOpen(listener, left - 1), DRESS_EVERY_MS);
        t.unref?.();
    }

    getTestState() {
        const holder = this.holder();
        const sections = holder ? sectionsFor(holder, { secrets: this.secrets, secretsState: this.secretsState }) : EMPTY_SECTIONS();
        const summary = (rows) => rows.map((r) => ({ key: r.key, kind: r.kind || 'capture', name: r.name || r.entry?.roleLabel || null }));
        const signInSummary = (rows) => rows.map((r) => ({ key: r.key, type: r.type, kinds: [...(r.kinds || [])],
            sources: [...(r.sources || [])], title: r.title || null, use: r.use ?? null, greyed: !!r.greyed }));
        return {
            ...super.getTestState(),
            captureLog: {
                holderId: this.holderId,
                signins: signInSummary(sections.signins),
                hashes: signInSummary(sections.hashes || []),
                captures: signInSummary(sections.captures),
                sessions: summary(sections.sessions),
                findings: summary(sections.findings),
                secrets: [...this.root.querySelectorAll('.lpb-captures-secret')].map((n) => n.textContent),
                newMarks: [...this.root.querySelectorAll('.capture-log-new')].map((n) => n.dataset.key)
            }
        };
    }
}

const DRESS_EVERY_MS = 50;
const DRESS_TRIES = 40; // 2 s of server check
export const FINDING_CLASS = 'capture-log-finding';
export const FINDING_BACK_TEXT = '< Capture log';

/**
 * A finding opened from the log reads in the log's own look (capture-log-minigame.css): the text
 * reader gets a class and a "< Capture log" button that closes it, so the return listener brings
 * the log back. Copy, Select All and Add to Notepad stay as they are. Only a plain text reader
 * (textFileData, no PC monitor) is dressed; anything else opened from a row is left alone.
 * Returns true once the reader is dressed.
 */
export function dressFinding(scene, log = null) {
    if (!scene || scene === log || scene instanceof CaptureLogMinigame) return false;
    if (!scene.textFileData || scene.pcMonitor || !scene.container?.classList) return false;
    if (scene.container.classList.contains(FINDING_CLASS)) return true;
    scene.container.classList.add(FINDING_CLASS);
    const head = scene.container.querySelector('.text-file-window-header');
    if (!head) return true;
    const back = el('button', 'capture-log-back', FINDING_BACK_TEXT);
    back.type = 'button';
    back.setAttribute('aria-label', 'Back to the capture log');
    back.addEventListener('click', (e) => {
        e.preventDefault?.(); e.stopPropagation?.();
        scene.closeByPlayer?.();
    });
    head.insertBefore(back, head.firstChild);
    // The reader's own X joins the bar (its id and listener kept), so the bar holds every way out
    const x = scene.container.querySelector(':scope > #minigame-close');
    if (x) head.appendChild(x);
    return true;
}

/** Open the device for a held holder (the registry's start, the reopen path). */
export function startCaptureLog(obj, { focusCapture = null } = {}) {
    disarmReturn();
    const data = obj?.scenarioData || {};
    if (!MinigameFramework.mainGameScene && win().game) MinigameFramework.init(win().game);
    MinigameFramework.startMinigame(SCENE_TYPE, null, {
        title: data.name || 'Capture log',
        holderId: data.id || null,
        focusCapture
    });
}

MinigameFramework.registerScene(SCENE_TYPE, CaptureLogMinigame);
registerMinigameStarter(HOLDER_TYPE, { start: startCaptureLog, unavailable: 'Capture log unavailable.' });
// After the module graph has evaluated, so inventory.js is ready whatever the import order.
// Registering runs a refresh, which files what is already held.
/** The captures this device would list as New (the laptop's captures badge, laptop-badges.js). */
export function unseenCaptures(holder) {
    const sections = sectionsFor(holder);
    const fresh = new Set(newKeys(sections, readSeen(globals())));
    return allRows(sections).filter((r) => r.captures?.length && fresh.has(r.key)).length;
}

queueMicrotask(() => registerTrayRule(captureLogTrayRule));
if (typeof window !== 'undefined') window.captureLog = { open: reopenCaptureLog, show: showCapture, canShow: () => !!capturesHolder(), armed: returnArmed, unseen: unseenCaptures, rows: (holder) => allRows(sectionsFor(holder)).length };
