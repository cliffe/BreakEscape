/**
 * NETWORK VIEW (slice 9.3a, docs/achitechture/ACCESS_MODEL_SLICE_9_3_PLAN.md 4.3)
 * ================================================================================
 *
 * What one foothold reaches, as GET /network answers it and nothing else: it never reads
 * scenario data. Opened only by systems/network-links.js (window.startNetworkViewMinigame),
 * never by an object type, an ink tag or an openMinigame mapping, so it has no entry in
 * the minigame registry.
 *
 *   header        the link's name, "<device>: <place>" from the server (UX feedback slice 1), a
 *                 subtitle that adds what the name lacks (viewSubtitle), a Wi-Fi link's status
 *                 line ("Joined. You can reach <n> devices from here."), and an optional one-line message. Title,
 *                 subtitle and status never repeat each other, so the link item's inventory
 *                 line is not shown (code review R1 m1). The own network's block is headed
 *                 "Reachable" on every view, since the subtitle already names the network
 *                 (code review R2 m1); a further network's block keeps its name.
 *   frame         the panel's 2px frame is a column: the header (holding the X, top right,
 *                 inside the border), the scrolling list, and a "More below" strip pinned to
 *                 the bottom edge until the end is reached (R1 m2, m4). The header is outside
 *                 the scroll area, so the list's scrollbar (pixel art, .pixel-scroll) starts
 *                 under it and never meets the X (R2 m2). The view closes with the X or Esc
 *                 only: no Close button under it.
 *   unplug        a planted box's view opened by a click on its jack (`unplugJack`) has an
 *                 Unplug button under the header's lines (UI PC 2, critique N05). It takes the box
 *                 out through networkLinks.unplugFromView and the view closes ('unplugged'). A
 *                 view opened from the inventory has no Unplug.
 *   down states   one helper, downState, for every kind (slice 1): "(down)" with "No route" for
 *                 a network with no route and its rows, "(powered down)" alone for a host whose
 *                 own service is off (R1 n1: the tag says it), "(down)" on the title when an
 *                 implant's PC is off, and "Session kept: <name>" for a session held there.
 *                 "Remote sign-in off" is not a down state: the row stays readable.
 *   a host row    host label, name and one action, decided in this order:
 *                   1. "Remote sign-in off" when the PC's policy blocks it (no control);
 *                   2. Open, with the account's name, when a password session is held there
 *                      (the server sends `session` only for one; a claim shows Sign in);
 *                   3. Sign in otherwise
 *   a share row   name and host, then Open (no access list) or a padlock with "Needs an
 *                 account with access. It opens from that account's desktop."
 *   another row   name and kind; Look shows its observations here. A share the server marks
 *                 `listed` (no contents, or an empty list) is one of these: it has nothing to
 *                 open and is mapped on no desktop. The server sends observations only for a
 *                 resource with no contents (3.4)
 *
 * skins (S6)  a view with a block marked `ops: true` can draw as Panels (`gui`, the renderer above)
 *               or as the Terminal (`cli`, network-view-terminal.js). The starter works the starting
 *               skin out (skin-choice.js) and hands it to the scene as `params.skin`; a scene given
 *               none is Panels only, with no switch. The switch (a button marked `data-skin-switch`,
 *               labelled with the OTHER skin's name) sits in the window's title bar in both skins and
 *               is drawn only while the view holds an ops block; a refetch that leaves none falls
 *               back to Panels. Pressing it sends nothing: one renderer is unmounted, the other
 *               mounted on the same rows and the same pending set. The scene's hooks write every
 *               sent move and its answer into the foothold's log (terminal-format.js) in either
 *               skin, so the log is complete in any order of switches; the log ends with the trip.
 *
 * ops (S1)     a network block the server marks `swept: false` offers Sweep (data-action
 *               "sweep", the block carries data-network-id); inside a block marked `ops`, a host
 *               or device row not yet scanned offers Scan (data-action "scan"), and a scanned
 *               row lists its service tiles (data-service). A block with neither key, and its
 *               rows, are drawn and marked exactly as before. Every move goes through
 *               `perform` (below): one pending guard keyed by action and target, two no-op
 *               hooks (onSent, onEnded), and the words of a refusal from ops-model.js only.
 *
 * ops (S2)     a tile of a scanned, responding host offers Check (data-action "check", inside the
 *               tile's data-service); the findings the host row carries sit under their tile, each
 *               a data-finding (the alias) with class, severity, status and its line (the
 *               summary, else one line per class from ops-model.js), Confirm (data-action
 *               "confirm") while unconfirmed, a confirmed finding's needs with a tick or cross
 *               per line, "Fixed" only on a confirmed finding that carries `fixed`, and a false
 *               finding's reason. Check and Confirm go through `perform` like Scan.
 *
 * Rows keep the server's order (sign-in hosts, then resources, each by id) and carry
 * data-host-id / data-resource-id, with data-action (sign-in, open, observe) on the control
 * that acts. Events: network_viewed (and :<networkId>) { footholdId, networkId, hostIds,
 * hostList } each time the rows load; network_host_opened (and :<id>) { footholdId,
 * hostId, kind } when a row's control is used.
 *
 * The way back (4.3, "Getting back"): the view records why it closed (`handover` before it
 * opens a host or a share, `foothold_gone` when the refetch finds the foothold gone, else
 * `close`) and reports it from cleanup through window.networkLinks.landed('view', reason).
 * It never passes returnTo or suspended to the framework.
 */

import { rememberedWins } from './compromised-host.js';
import { MinigameScene } from '../framework/base-minigame.js';
import { escapeHtml } from '../../utils/escape-html.js';
import { MORE_BELOW_TEXT } from '../../utils/more-below.js';
import { scrollOnWhenTapped } from '../../utils/scroll-cue.js';
import {
    pendingKey, applyOpsAnswer, applyConfirmAnswer, isOpsBlock, offersSweep, offersScan, rowServices,
    offersCheck, offersConfirm, rowFindings, findingSummary, falseReason, findingNeeds, isFixed,
    parseCheckTarget, findFinding, techniqueList, techniqueItemId, accessTag, isTechniqueSession,
    parseUseTarget, findTechnique, refusalText, refusalLine, isWrongPick, opensKind, keepKinds, hintMode, sessionWho, unplugNoticeText, maskKinds, maskAnswer
} from './ops-model.js';
import {
    NO_FINDINGS_TEXT, CREDENTIAL_GRANT_TEXT, RECORD_GRANT_TEXT, RECORD_GAINED_TEXT, PRINT_CARDS_TEXT, printCardsText, sessionGrantText, SKIN_LABELS, REQUEST_FAILED_TEXT
} from './view-texts.js';
import { offers, hostAction, resourceAction, downState, shareLockable, LOCAL_ACTIONS, runAttack, CONTROLS, sessionLive } from './view-controls.js';
import { MapRenderer } from './network-view-map.js';
import { allHeldTried } from './hail-mary.js';
import { NONE_FIT_TEXT } from './attack-words.js';
import { hailPress, stopHail, hailClear, runHail, takeCast, queueCast, assistantWallet, askPrice, scenePrice, machineName, noteChecked } from './hail-runner.js';
import { nameHosts } from './cli-gen/defaults.js';
import { advisoryTag, shownWords } from './advisory-tag.js';
import { assistantSettings, roleTokens, worksOnMachines, fillLine } from './mythos.js';
import { TerminalRenderer, keptPrompt } from './network-view-terminal.js';
import { resetLocal, noteGone, NO_SESSION_TEXT, lookOf, adminAt } from './local-console.js';
import { logFor, dropLog, recordSent, recordResult, recordEarlier, appendLine, rememberListed } from './terminal-format.js';
import { commandFor, sessionNowNeeded } from './terminal-grammar.js';
import { startDay } from './terminal-addresses.js';
import { cleanLookPaths, cleanLooks, lookItems } from './cli-gen/local-look.js';
import { systemFor, hostSeed } from './cli-gen/session-fs.js';
import { SKINS, chooseSkin, readPick, readUrlValue, rememberPress, pressed } from './skin-choice.js';

export { pendingKey };

export { NO_SESSION_TEXT };

/** The four looks, in the server's order (POST /network/look `via`). */
export const LOOKS = Object.freeze(['sudo', 'cron', 'perms', 'config']);

/** The planted settings files' paths for a row's system: when there are any, the player reads the file to find out. */
export const settingsPaths = (row) => cleanLookPaths(row?.lookPaths, systemFor(row)).settings;
/** What "Look round" asks for on this row: all four looks, less `config` where the settings file is read apart. */
const roundVias = (row) => (settingsPaths(row).length ? LOOKS.filter(v => v !== 'config') : [...LOOKS]);

/**
 * A PC row the player can look round: a session held here, opened or claimed (the server allows a claim, though
 * its row carries no session), on a machine that is up.
 */
const canLookRound = (row) => row?.kind === 'pc' && !downState(row).down && sessionLive(row, window.pcSessions)
    && (hostAction(row) === 'open' || window.pcSessions?.get?.(row.id)?.via === 'claim');

/**
 * `view` with `fn` applied to every host row, in `hosts` and in each block that has a route.
 */
function mapRows(view, fn) {
    const out = { ...view };
    if (Array.isArray(view.hosts)) out.hosts = view.hosts.map(fn);
    if (Array.isArray(view.networks)) {
        out.networks = view.networks.map(b => (b && b.route !== 'down' && Array.isArray(b.hosts) ? { ...b, hosts: b.hosts.map(fn) } : b));
    }
    return out;
}

/** The view without the findings of local services (`local: true`), which the console lists elsewhere. */
const withoutLocal = (view) => mapRows(view, r => (Array.isArray(r?.findings) && r.findings.some(f => f?.local)
    ? { ...r, findings: r.findings.filter(f => !f?.local) } : r));

/** The wait between two Hail Mary runs (ms). */
export const HAIL_GAP_MS = 400;

/** How many captured password hashes the player holds and has not cracked: a count only, for the console's `creds`. */
export function countHeldHashes() {
    const held = window.keyring?.latest;
    return (Array.isArray(held) ? held : []).filter(e => e && e.kind === 'hash' && e.status !== 'cracked').length;
}

/**
 * `creds` in the Terminal: the request a computer sign-in screen's Captured passwords list makes (GET
 * /captured_passwords, screen signin). Loaded when first typed, so the scene's imports stay as they were. A mission
 * that can never hold a password has no list: none held.
 */
export async function readCapturedPasswords() {
    const mod = await import('../../ui/captured-passwords.js');
    if (!mod.capturedPasswordsEnabled('signin')) return [];
    const answer = await mod.loadCapturedPasswords({ screen: 'signin' });
    return answer.rows;
}

// Every name this module exported before the Panels split is still exported from here (the texts
// from view-texts.js, the row helpers from view-controls.js, the drawing helpers from the Panels
// renderer), so existing tests and callers see no change.
export {
    REMOTE_OFF_TEXT, NOT_RESPONDING_TEXT, NO_ROUTE_TEXT, DOWN_TAG, POWERED_DOWN_TAG, sessionKeptText,
    OWN_HEADING, STALE_TEXT, linkOffText, HOST_LOCKED_LABEL, SHARE_LOCKED_LABEL, lockBadgeLabel,
    UNPLUG_TEXT, UNPLUGGING_TEXT, SWEEP_TEXT, SWEEPING_TEXT, SCAN_TEXT, SCANNING_TEXT, CHECK_TEXT,
    CHECKING_TEXT, CONFIRM_TEXT, CONFIRMING_TEXT, NO_FINDINGS_TEXT, TECHNIQUES_HEADING, USE_TEXT,
    USING_TEXT, PICK_HINT_TEXT, CREDENTIAL_GRANT_TEXT, sessionGrantText, pickedText, NEEDS_HEADING,
    SWEEP_HINT_TEXT, SHARE_LOCKED_TEXT, TRY_TECHNIQUE_TEXT, HINT_BUTTON_TEXT, HINT_MARK_TEXT, HINT_NONE_TEXT,
    FITS_THIS_TEXT, HINT_MISSING_TEXT, glanceText, RECORD_GRANT_TEXT, WORKED_TAG_TEXT, RECORD_GAINED_TEXT,
    PRINT_CARDS_TEXT, printCardsText, workedText, checkedText
} from './view-texts.js';
export { displayOrder, downState, hostAction, resourceAction, shareLockable } from './view-controls.js';
export { NOWRAP_WORD_MAX, wordsHtml, hostnameClass } from './network-view-panels.js';
export { MORE_BELOW_TEXT };

/** Plan 9.3b 5.2: an open view refetches this often (ms). */
// "Reading the file..." stays long enough to be read: the answer alone comes back in a few hundredths of a second
export const READING_HOLD_MS = 700;
/** One "This machine" item's key in the scene's sets: the PC and the item's place. */
const lookKey = (pcId, key) => `${pcId}\n${key}`;
export const REFETCH_MS = 5000;
/** After this many unchanged answers in a row the gap widens to REFETCH_IDLE_MS (review R1 m3). */
export const REFETCH_IDLE_AFTER = 3;
export const POINTER_HOLD_MAX_MS = 3000;
export const REFETCH_IDLE_MS = 15000;
// Which trip each foothold's log belongs to, so a log left by an earlier trip never opens a new one
const LOG_TRIPS = new Map();
// The machine open on the map when this view handed over to a sign-in, a desktop or a share, by foothold: open again on the way back
const HANDED_MACHINE = new Map();

/**
 * Whether the view is one the switch and the Terminal are for: a block carries `ops: true` or `swept: true`, or the
 * view offers a Sweep (a discovery block not yet swept, which the server marks `ops` only after the sweep).
 */
export function viewHasOps(view) {
    // `swept` is served only for a discovery network (an ops-layer block): once swept, the view stays one the
    // Terminal is for even when no host there declares services (the server then sends no `ops` flag)
    if ((Array.isArray(view?.networks) ? view.networks : []).some(b => b && typeof b === 'object' && (b.ops === true || b.swept === true))) return true;
    try { return offers(view, {}).some(o => o.action === 'sweep'); } catch (e) { return false; }
}

export const OPS_ACTIONS = Object.freeze(['sweep', 'scan', 'check', 'confirm', 'use']);

// The kinds of row: the name shown under a row, its icon, and the heading of its group. Handed to
// the Panels renderer, which draws them.
const KIND_LABELS = { file_share: 'File share', printer: 'Printer', pc: 'Computer', phone: 'Phone' };
const KIND_ICONS = {
    pc: '/break_escape/assets/objects/pc_desktop.png',
    file_share: '/break_escape/assets/objects/m09_folder1.png',
    printer: '/break_escape/assets/icons/npc-print.png',
    phone: '/break_escape/assets/objects/phone5.png'
};
const KIND_GROUPS = { pc: 'Computers', device: 'Devices', file_share: 'File shares', printer: 'Printers and devices', phone: 'Phones' };

/** Whether a link name ends with ", <source>" or ", <source> <n>", as distinct_link_name writes it. */
function nameEndsWithSource(name, source) {
    if (typeof name !== 'string' || typeof source !== 'string' || !source) return false;
    const tail = `, ${source}`;
    if (name.endsWith(tail)) return true;
    const cut = name.lastIndexOf(tail);
    return cut >= 0 && /^ \d+$/.test(name.slice(cut + tail.length));
}

/**
 * The header's subtitle (UX feedback slice 1): what the link's name lacks, never the name
 * again. A physical link: "On <network>, at <source object>". A Wi-Fi link: "Access point:
 * <access point>, <room>". Exported for tests.
 */
export function viewSubtitle(view) {
    const v = view || {};
    const src = v.source && typeof v.source === 'object' ? v.source : {};
    let text;
    if (v.via === 'wifi') {
        const parts = [src.name, src.room].filter(Boolean);
        text = parts.length ? `Access point: ${parts.join(', ')}` : '';
    } else {
        const parts = [];
        if (v.network?.name) parts.push(`On ${v.network.name}`);
        // A name the server suffixed with its source ("Drop box: Desks, Sam's PC", or "... 2"
        // for a twin) already says where: no "at <source>" (code review R3 m1)
        if (src.name && !nameEndsWithSource(v.name, src.name)) parts.push(`at ${src.name}`);
        text = parts.join(', ');
    }
    return text && text !== v.name ? text : '';
}

/** A joined Wi-Fi link's status line, n counted from the rows drawn. Exported for tests. */
export function joinedStatus(n) {
    return `Joined. You can reach ${n} ${n === 1 ? 'device' : 'devices'} from here.`;
}

export class NetworkViewMinigame extends MinigameScene {
    // Draws in the shared console window (UI decision X8): the link's name is the title, the
    // subtitle line is the bar's subtitle, the X is the shared one. The list wraps its rows.
    static consoleWindow = true;
    // The map and the console both fill the window: left to wrap its content, the console's log shrank to a sliver
    static consoleWindowFill = true;
    static consoleSubtitleEssential = true;

    consoleTitle() {
        return this.params?.title || 'Network link';
    }

    constructor(container, params) {
        // The X and Esc close the view; no Close button under it (code review R1 m4)
        super(container, { ...params, showCancel: false });
        this.footholdId = params?.footholdId || null;
        this.message = params?.message || null;
        // The jack this view was opened at, when it was opened by a click on that jack
        this.unplugJack = typeof params?.unplugJack === 'string' && params.unplugJack ? params.unplugJack : null;
        // The scene's one pending guard (section 5.3): string keys from pendingKey, owned here and
        // only read by a renderer. onSent and onEnded are the no-op hooks the skin sets.
        this.pending = new Set();
        this.onSent = () => {};
        this.onEnded = () => {};
        this.noticeKey = null;
        this.unplugNotice = '';
        // The sentence a sweep or scan with no reply keeps on its row in Panels; the Terminal's `show` draws it
        this.rowNotice = '';
        this.view = null;
        // Hail Mary (the mission's `networkView.hailMary`): the run in hand, or the line the last one left
        this.hailMary = params?.hailMary === true;
        this.hailGapMs = Number.isFinite(params?.hailGapMs) ? params.hailGapMs : HAIL_GAP_MS;
        this.hail = null;
        // The mission's own sentence under a hint that finds no held attack fits (`networkView.learnHint`)
        this.learnHint = typeof params?.learnHint === 'string' ? params.learnHint.trim() : '';
        // The mission's assistant (`networkView.assistant`, mythos.js), and the machine a cast from the room opened this view at
        this.assistant = assistantSettings(params?.assistant);
        // Mythos reads mail on a held machine (systems/mythos-mailbox.js), only where the mission casts at people
        this.mailbox = null;
        if (this.assistant?.people) this.loadMailbox();
        nameHosts(!!this.assistant);
        this.castTarget = typeof params?.castTarget === 'string' && params.castTarget ? params.castTarget : null;
        // Looking round a signed-in machine: the PCs with a look out, and the looks answered here
        this.looking = new Set();
        // Those of `looking` whose request is the reading of the settings file
        this.reading = new Set();
        this.looked = new Map();
        // Panels' "This machine" items (lookTest): harmless items tested, by PC and item key; findings a Test showed;
        // findings kept out of sight while their Test is out; items whose Test is out; the file each PC is reading
        this.lookTested = new Set();
        this.lookShown = new Set();
        this.lookHeld = new Set();
        this.lookConfirming = new Set();
        // The Confirm now out for a finding (two items can be the same mistake), and the last pairing of each item
        this.lookOut = new Map();
        this.lookPairs = new Map();
        this.lookBusy = new Set();
        this.readingItem = new Map();
        // Once this view has had an ops block it keeps the Terminal and the switch until it closes (a view opened afresh works it out again)
        this._hadOps = false;
        this.status = 'loading';
        this.exitReason = 'close';
        this.workedBy = rememberedWins();
        this.notice = null;
        this.stale = false;
        this._staleRefetched = false;
        // Plan 9.3b 5.2: an open view refetches every five seconds (params.refetchMs for tests)
        this.refetchMs = Number.isFinite(params?.refetchMs) ? params.refetchMs : REFETCH_MS;
        this.refetchIdleMs = Number.isFinite(params?.refetchIdleMs) ? params.refetchIdleMs : REFETCH_IDLE_MS;
        this._refetchTimer = null;
        this._refetching = false;
        this._refetchDropped = false;
        // Counts the moves of the ops loop (a request going out, an answer folded in); a refetch
        // that started before the count changed is stale and is dropped (S1 client R1 M1)
        this._opsEpoch = 0;
        this._refetchDone = null;
        this._unchanged = 0;
        this._pointerDown = null;
        this._held = false;
        this._viewedKeys = new Set();
        this.noticeRowId = null;
        // The last session a card granted, drawn in the Techniques panel. The finding and card picked
        // for Use are the renderer's own state (part of no offer); `selectedFinding` and
        // `selectedTechnique` below read them.
        this.lastGrant = null;
        // The skin: Panels draws from rows and offers and hands a chosen offer back through ctx.perform
        this.renderer = this.newPanels();
        this.openMachine = HANDED_MACHINE.get(this.footholdId) ?? null;
        HANDED_MACHINE.delete(this.footholdId);
        this.renderer.chosen = this.openMachine;
        this.mounted = 'gui';
        // The skin the player wants (the starter's choice, then each press of the switch). A scene
        // handed none is Panels only and draws no switch.
        this.skinCapable = SKINS.includes(params?.skin);
        this.skin = this.skinCapable ? params.skin : 'gui';
        this._logChecked = false;
        this.onSent = (offer, echo, mode) => this.logSent(offer, echo, mode);
        this.onEnded = (offer, answer) => this.logEnded(offer, answer);
    }

    /** Esc with the assistant's help open closes the help alone (base-minigame's Esc hook). */
    handleEscapeKey(e) {
        if (this.renderer?.closeAssistantHelp?.({ focus: true }) !== true) return false;
        e?.preventDefault?.();
        return true;
    }

    // The network map (DESIGN.md s3)
    newPanels() {
        return new MapRenderer({ labels: KIND_LABELS, icons: KIND_ICONS, groups: KIND_GROUPS });
    }

    get selectedFinding() { return this.renderer.selectedFinding ?? null; }
    get selectedTechnique() { return this.renderer.selectedTechnique ?? null; }

    /** What a renderer may ask of the scene. `defer`: the request comes from inside the renderer's own handler. */
    rendererCtx({ defer = false } = {}) {
        const later = (fn) => (defer ? Promise.resolve().then(fn) : fn());
        return {
            perform: (offer, echo, mode) => this.dispatch(offer, echo, { mode }),
            // "Nothing was found" is about one machine: it goes when another is chosen
            noticeFor: (hostId) => {
                if (this.notice === NO_FINDINGS_TEXT && this.noticeRowId !== hostId) { this.notice = null; this.noticeRowId = null; this.noticeKey = null; }
                return this.notice;
            },
            hintFits: (findingId) => this.hintFits(findingId),
            // The console changed something on the server by its own requests
            refetch: () => this.refetchAfterOps(),
            showKind: (findingId) => this.showKind(findingId),
            hailPress: (rowId) => this.hailPress(rowId),
            // Keyed on people, not the module: the renderer keeps this ctx, and the module loads after it mounts
            ...(this.assistant?.people ? { mailWaiting: (rowId) => this.mailWaitingOn(rowId), readMail: (rowId) => this.readMail(rowId) } : {}),
            hailClear: () => this.hailClear(),
            // The console's Stop, `stop` and Ctrl+C: the button's own stop
            stopRun: () => { if (this.hail?.running) this.hail.fromConsole = true; this.stopHail(); },
            say: (text) => this.showNotice(text),
            // `render` is handed the raw view: a layout that names a finding's class reads this one
            maskedView: () => this.terminalView(),
            // The map layout's details panel: the console's own log, read-only, and whether the console can open
            readLog: () => this.opsLog(false),
            // The key the read-only panel follows the log by: none until there is a log
            logKey: () => (this.opsLog(false) ? (this.footholdId || this.view?.id) : null),
            canConsole: () => this.canSwitch('cli'),
            requestClose: () => { later(() => this.complete(false)); },
            requestSkin: (name) => {
                if (!this.canSwitch(name)) return false;
                later(() => this.pressSkin(name));
                return true;
            }
        };
    }

    links() { return window.networkLinks || null; }

    _emit(name, data, id) {
        const d = window.eventDispatcher;
        if (!d || typeof d.emit !== 'function') return;
        try {
            d.emit(name, data);
            if (id) d.emit(`${name}:${id}`, data);
        } catch (e) { console.warn(`[network-view] ${name} listeners threw`, e); }
    }

    init() {
        super.init();
        // What the console learnt is the last view's: the server's answers say what stands now
        resetLocal();
        if (this.container?.classList) this.container.classList.add('network-view-minigame');
        this.buildFrame();
        this.gameContainer.innerHTML = '<div class="network-view"><div class="network-view-loading">Connecting...</div></div>';
        // The day this game's advisory ids are dated from: saved whichever view opens first
        this._safely('startDay', () => startDay());
        this.renderer.mount(this.gameContainer, this.rendererCtx());
        // Unplug is there from the start: it does not wait for the link to answer
        this.showHeader();
        this.bindDelegates();
        this.loaded = this.load();
    }

    /** Whether the server says a card can be printed now; null when it gives no answer. */
    async readCanPrint() {
        try {
            const body = await this._api().get('/writable_cards');
            window.laptopApps?.noteCanPrint?.(body?.canPrint);
            this.blankName = body?.blankName;
            return typeof body?.canPrint === 'boolean' ? body.canPrint : null;
        } catch {
            return null;
        }
    }

    /** The answer names no print host: `canPrint` turning true with a use is what says this machine is it. */
    async notePrinter(findingId) {
        if (this._printBefore?.get(findingId) !== false) return;
        const worked = await this.readCanPrint() === true && this.workedBy?.get(findingId);
        if (!worked) return;
        worked.also = printCardsText(this.blankName);
        this.redraw();
        const alias = findFinding(this.view, findingId)?.finding.alias;
        this.renderer.scrollIntoViewSoft?.(this.renderer.findingElement?.(alias)?.querySelector?.('.network-finding-worked'));
    }

    /**
     * The scene's own listeners, one set for the life of the view so a redraw adds none: an image
     * settling, a redraw of the list, the pointer-down flag that holds a redraw while a press is in
     * progress, and a return to a visible tab. The renderer listens for the clicks and drags on its
     * own controls and hands each chosen offer back through `dispatch`.
     */
    bindDelegates() {
        const game = this.gameContainer;
        if (!game) return;
        // A pick (a finding or a card) sends nothing, but the player did something: the short gap again
        this.addEventListener(game, 'click', (e) => {
            const btn = e.target?.closest?.('[data-action]');
            if (btn && game.contains(btn) && LOCAL_ACTIONS.includes(btn.dataset.action)) this.noteActivity();
        });
        const root = this.frameElement || game;
        this.addEventListener(game, 'load', () => this.updateScrollCue(), true);
        // The renderer draws again by itself when a pick changes: look at the scroll cue each time
        this.addEventListener(game, 'network-view-drawn', () => this.afterDraw());
        // The menu's "Show techniques that fit" switch changed what the server sends: ask again now.
        // The epoch bump drops a refetch already out, which may hold the old answer
        if (typeof window !== 'undefined') {
            this.addEventListener(window, 'be:technique-hints-changed', () => {
                this._opsEpoch++;
                this.refetchAfterOps();
            });
        }
        // Back to a visible tab: ask now rather than at the next tick (R2 n4)
        if (typeof document !== 'undefined') {
            this.addEventListener(document, 'visibilitychange', () => {
                if (document.hidden) return;
                this.noteActivity();
                this.refetch().catch(() => {});
            });
        }
        // On the frame, so a press on Unplug in the header holds the redraw too (R2 m1)
        this.addEventListener(root, 'pointerdown', () => { this._pointerDown = Date.now(); });
        const up = () => {
            this._pointerDown = null;
            // A change held behind the press draws now, not after the idle gap (R2 n2)
            if (this._held) {
                this._held = false;
                this.refetch({ sync: false }).catch(() => {});
            }
        };
        if (typeof document !== 'undefined') {
            this.addEventListener(document, 'pointerup', up);
            this.addEventListener(document, 'pointercancel', up);
        }
    }

    /**
     * The panel's frame (code review R1 m2, m4; R2 m2): one 2px border round a column of the
     * header (which holds the X), the scrolling list (the framework's game area) and the
     * "More below" strip. The X sits inside the frame at every size, the bottom border is
     * never scrolled away, and the list's scrollbar runs only beside the list. Render fills
     * the header and the game area.
     */
    buildFrame() {
        const game = this.gameContainer;
        const win = game?.parentNode;
        if (!win || typeof document === 'undefined') return;
        // Status lines (joined, message, stale) sit in a strip above the scrolling list
        const header = document.createElement('div');
        header.className = 'network-view-header';
        header.hidden = true;
        const headerBody = document.createElement('div');
        headerBody.className = 'network-view-header-body';
        header.appendChild(headerBody);
        win.insertBefore(header, game);
        game.classList?.add('pixel-scroll');
        const more = document.createElement('div');
        more.className = 'network-view-more';
        more.hidden = true;
        more.setAttribute('aria-hidden', 'true');
        more.innerHTML = `<span class="network-view-more-arrow"></span><span>${escapeHtml(MORE_BELOW_TEXT)}</span>`;
        game.after(more);
        this.frameElement = win;
        this.headerStrip = header;
        this.headerElement = headerBody;
        this.moreElement = more;
        // A tap on the strip scrolls the list on; a swipe on it scrolls the list (AFTER_RELEASE row 60)
        scrollOnWhenTapped(game, more, { root: win });
        this.addEventListener(game, 'scroll', () => this.updateScrollCue());
        if (typeof window !== 'undefined') this.addEventListener(window, 'resize', () => this.updateScrollCue());
    }

    /** Show "More below" while the list runs past the frame's bottom edge; hide it at the end. */
    updateScrollCue() {
        const game = this.gameContainer;
        if (!game || !this.moreElement) return false;
        // The Terminal's log scrolls itself
        if (this.mounted === 'cli') { this.moreElement.hidden = true; return false; }
        const more = (game.scrollHeight - game.clientHeight - game.scrollTop) > 2;
        this.moreElement.hidden = !more;
        return more;
    }

    /** GET /network for this foothold (through network-links.js), then the rows. */
    async load({ sync = true } = {}) {
        const links = this.links();
        const answer = links?.view ? await links.view(this.footholdId, { sync }) : { ok: false, reason: 'error' };
        // Closed, or replaced by another screen, while the answer was on its way
        if (this._reported || (window.MinigameFramework?.currentMinigame && window.MinigameFramework.currentMinigame !== this)) return answer;
        if (!answer.ok && answer.reason === 'gone') {
            // The foothold is no longer held: back to the world with "The link is gone."
            this.status = 'gone';
            this.exitReason = 'foothold_gone';
            this.complete(false);
            return answer;
        }
        if (!answer.ok) {
            this.status = 'error';
            this.gameContainer.innerHTML = '<div class="network-view"><div class="network-view-error">The link did not answer. Close this and try again.</div></div>';
            this.showHeader();
            return answer;
        }
        this.view = keepKinds(this.foldLocal(answer.view), this.kinds, this.risks);
        this.settleWins();
        window.compromiseMarks?.refresh?.();
        this.status = 'ready';
        // Fetched after the sync's time limit (review R2 m3): say so, and fetch once more when
        // that sync lands, if this view is still open by then
        this.stale = !!answer.stale;
        if (answer.stale && answer.synced && !this._staleRefetched) {
            this._staleRefetched = true;
            this.refetched = Promise.resolve(answer.synced).then(ok => {
                if (!ok || this._reported) return null;
                if (window.MinigameFramework?.currentMinigame && window.MinigameFramework.currentMinigame !== this) return null;
                // The late sync has landed, so the globals are on the server: fetch again the way
                // the timed refetch does (it skips if one is on its way, keeps the scroll)
                return this.refetch({ sync: false });
            });
        }
        this.render();
        this.startRefetchTimer();
        this.emitViewed();
        this.startCast();
        return answer;
    }

    /**
     * network_viewed for the own network and each reachable further network, once per distinct
     * (network, host list). The first load emits them all; a refetch that brings up a new host
     * or network block emits only the new ones, so a task waiting for it completes without a
     * reopen (review R1 m2).
     */
    emitViewed() {
        const emitOnce = (networkId, ids, extra) => {
            const hostList = ids.join(',');
            const key = `${networkId ?? ''}|${hostList}`;
            if (this._viewedKeys.has(key)) return;
            this._viewedKeys.add(key);
            this._emit('network_viewed', { footholdId: this.footholdId, networkId, hostIds: ids, hostList, ...extra }, networkId);
        };
        emitOnce(this.view?.network?.id ?? null, this.rows().filter(r => r.kind === 'pc').map(r => r.id), {});
        // A pivot-reached network (slice 9.3b K, 5.1) emits its own network_viewed, so a task
        // on the further network completes when its block appears.
        this.networkBlocks().forEach(block => {
            if (block.route === 'down') return;
            emitOnce(block.id, this.blockRows(block).filter(r => r.kind === 'pc').map(r => r.id), { via: block.via?.hostId ?? null });
        });
    }

    /** Start the refetch loop once the first view is up (one timer per view). */
    startRefetchTimer() {
        if (this._refetchTimer || this._reported || !(this.refetchMs > 0)) return;
        this.scheduleRefetch();
    }

    /** The gap to the next tick: refetchMs, or the idle gap after a run of unchanged answers. */
    nextRefetchDelay() {
        return this._unchanged >= REFETCH_IDLE_AFTER ? Math.max(this.refetchMs, this.refetchIdleMs) : this.refetchMs;
    }

    scheduleRefetch() {
        if (this._reported || this._ending || !(this.refetchMs > 0)) return;
        this._refetchTimer = setTimeout(async () => {
            this._refetchTimer = null;
            try { await this.refetch(); } catch (e) { console.warn('[network-view] refetch failed', e); }
            // A view that is no longer the running screen (replaced without a cleanup) stops asking
            if (window.MinigameFramework?.currentMinigame !== this) return;
            if (!this._reported && !this._ending && !this._refetchTimer) this.scheduleRefetch();
        }, this.nextRefetchDelay());
    }

    stopRefetchTimer() {
        if (this._refetchTimer) clearTimeout(this._refetchTimer);
        this._refetchTimer = null;
    }

    /** The player did something: back to the short gap at once (review R1 m3). */
    noteActivity() {
        const wasIdle = this._unchanged >= REFETCH_IDLE_AFTER;
        this._unchanged = 0;
        if (wasIdle && this._refetchTimer) {
            this.stopRefetchTimer();
            this.scheduleRefetch();
        }
    }

    /**
     * One timed refetch: the same GET /network as the first load (after a sync, which sends
     * only the globals that changed, so synced player_state does not grow). It never overlaps
     * a refetch still on its way, never emits network_viewed again, keeps the list's scroll
     * position, and draws again only when the answer differs. A refused or lost answer leaves
     * the view as it was; a dropped foothold ends the view as the first load does.
     */
    async refetch({ sync = true } = {}) {
        if (this._refetching || this._reported || this._ending || this.status !== 'ready') return null;
        // A hidden tab asks nothing; the next tick after it is visible again does
        if (typeof document !== 'undefined' && document.hidden) return null;
        if (window.MinigameFramework?.currentMinigame && window.MinigameFramework.currentMinigame !== this) return null;
        this._refetching = true;
        let done;
        this._refetchDone = new Promise(r => { done = r; });
        const epoch = this._opsEpoch;
        try {
            const answer = await this.links()?.view?.(this.footholdId, { sync });
            if (this._reported || this._ending) return answer ?? null;
            if (window.MinigameFramework?.currentMinigame && window.MinigameFramework.currentMinigame !== this) return answer ?? null;
            if (!answer) return null;
            if (!answer.ok && answer.reason === 'gone') {
                this.status = 'gone';
                this.exitReason = 'foothold_gone';
                this.stopRefetchTimer();
                this.complete(false);
                return answer;
            }
            // A move was sent or answered while this was on its way: it may predate the move, so
            // it must not overwrite what the move drew. The next refetch brings the true view
            if (epoch !== this._opsEpoch) { this._refetchDropped = true; return null; }
            this._refetchDropped = false;
            if (!answer.ok) {
                // A failed answer counts as an idle one, so the gap widens while the link is
                // down or erroring (R2 m2)
                this._unchanged++;
                return answer;
            }
            const stale = !!answer.stale;
            answer.view = this.foldLocal(answer.view);
            keepKinds(answer.view, this.kinds, this.risks);
            if (JSON.stringify(answer.view) !== JSON.stringify(this.view) || stale !== this.stale) {
                // A press is in progress in the list: keep the buttons under it. The view is
                // left as it was, so the next tick sees the difference and draws it (R1 m1)
                this._unchanged = 0;
                if (this.pressHeld()) { this._held = true; return answer; }
                this.view = answer.view;
                this.stale = stale;
                // The Look text goes when the row it describes has gone
                if (this.noticeRowId && !this.allRows().some(r => r.id === this.noticeRowId)) {
                    this.notice = null;
                    this.noticeRowId = null;
                }
                // A refusal for a control whose row or block has gone goes with it (R1 m6)
                if (this.noticeKey && !this.noticeTargetListed()) { this.notice = null; this.noticeKey = null; }
                // The renderer keeps the list's scroll and the focused control across the draw
                this.settleWins();
                this.render();
                if (this.mounted === 'cli') this.renderer.noteChange(this.sceneState());
                this.emitViewed();
            } else {
                this._unchanged++;
                if (this.settleWins()) this.render();
            }
            return answer;
        } finally {
            this._refetching = false;
            done();
        }
    }

    /** Whether the host or network a keyed refusal was for is still in the view. */
    noticeTargetListed() {
        const key = String(this.noticeKey || '');
        const target = key.split(':').slice(1).join(':');
        if (key.startsWith('check:')) return this.allRows().some(r => r.id === parseCheckTarget(target)?.hostId);
        if (key.startsWith('confirm:')) return !!findFinding(this.view, target);
        if (key.startsWith('use:')) { const t = parseUseTarget(target); return !!t && !!findFinding(this.view, t.finding); }
        return this.allRows().some(r => r.id === target)
            || this.view?.network?.id === target
            || (this.view?.networks || []).some(b => b?.id === target);
    }

    /** A press is in progress; a press that never reports its release counts for a few seconds (R2 n3). */
    pressHeld() {
        return this._pointerDown != null && Date.now() - this._pointerDown < POINTER_HOLD_MAX_MS;
    }

    /** Which row control has keyboard focus, as { id, action } (the renderer reads its own DOM). */
    focusedControl() { return this.renderer.focusedControl(); }

    restoreFocus(target) { return this.renderer.restoreFocus(target); }

    ownNetworkId() { return this.view?.network?.id ?? null; }

    rows() {
        return (Array.isArray(this.view?.hosts) ? this.view.hosts : []).filter(r => r && typeof r === 'object' && r.id);
    }

    /**
     * The further-network blocks (slice 9.3b K, 5.1). The own network's up entry is dropped (its
     * rows are the flat `hosts`); its down entry is kept, so a session held there while the
     * own network is down still shows, greyed (5.2, review R2 M1).
     */
    networkBlocks() {
        const own = this.ownNetworkId();
        return (Array.isArray(this.view?.networks) ? this.view.networks : [])
            .filter(b => b && typeof b === 'object' && b.id && (b.id !== own || b.route === 'down'));
    }

    /**
     * The own network's up block when it carries an ops key (`swept` or `ops`), else null. Its
     * rows are the flat `hosts`; the block is read only for Sweep and Scan, so a link with no
     * discovery and no services draws as it always has.
     */
    ownOpsBlock() {
        const own = this.ownNetworkId();
        const b = (Array.isArray(this.view?.networks) ? this.view.networks : [])
            .find(x => x && typeof x === 'object' && x.id === own && x.route !== 'down');
        return b && isOpsBlock(b) ? b : null;
    }

    /** The block a row id is listed in (own ops block, then the further blocks), or null. */
    opsBlockOf(rowId) {
        const own = this.ownOpsBlock();
        if (own && this.rows().some(r => r.id === rowId)) return own;
        return this.networkBlocks().find(b => b.route !== 'down' && this.blockRows(b).some(r => r.id === rowId)) || null;
    }

    /** The own network's down block, when the own network is down and a session is held there. */
    ownDownBlock() {
        const own = this.ownNetworkId();
        return this.networkBlocks().find(b => b.id === own && b.route === 'down') || null;
    }

    blockRows(block) {
        return (Array.isArray(block?.hosts) ? block.hosts : []).filter(r => r && typeof r === 'object' && r.id);
    }

    /** Every actionable row (own rows, then each up block's rows), for click lookup. */
    allRows() {
        const rows = [...this.rows()];
        this.networkBlocks().forEach(b => { if (b.route !== 'down') rows.push(...this.blockRows(b)); });
        return rows;
    }

    /** What the scene knows that is neither the view nor an offer, for the renderer's drawing. */
    sceneState() {
        return {
            ...(this.running ? { running: this.running } : {}),
            knackBy: this.knackBy,
            // What worked on which finding, while this screen is open (the server sends no such mark)
            workedBy: (this.workedBy ??= rememberedWins()),
            // One set for the view's life, so a renderer's kept scene sees later additions
            kindShown: (this.kindShown ??= new Set()),
            notice: this.notice,
            unplugNotice: this.unplugNotice,
            rowNotice: this.rowNotice,
            message: this.message,
            stale: this.stale,
            status: this.statusLine(),
            hint: this.unplugHint(),
            lastGrant: this.lastGrant,
            ...(this.hailMary ? { hailMary: true, hail: this.hail } : {}),
            ...(this.learnHint ? { learnHint: this.learnHint } : {}),
            failed: this.failed,
            // The assistant's button in the friendly view: its name and the tokens left now
            ...(this.assistant ? { assistant: { name: this.assistant.name, tokens: (this.mythosWallet ??= assistantWallet(this.assistant)).left(), ...(this.assistant.topUps ? { topUps: true } : {}),
                ...(this.assistant.people ? { people: true, ...roleTokens(this.assistant, window.gameScenario, window.gameState?.globalVariables?.player_role) } : {}) }, hail: this.hail } : {}),
            footholdId: this.footholdId
        };
    }

    /**
     * Every offer open right now, for the renderer: the pending set and the jack this view was opened
     * at. A view with an ops block carries the Terminal line of each offer (`command`).
     */
    currentOffers() {
        const list = offers(this.view, { pending: this.pending, unplugJack: this.unplugJack });
        list.push(...this.localConfirmOffers());
        if (!this.hasOps()) return list;
        const seen = this.terminalView();
        return list.map(o => {
            let command = null;
            try { command = commandFor(o, seen); } catch (e) { command = null; }
            return { ...o, command: typeof command === 'string' ? command : null };
        });
    }

    /** The view as the Terminal reads it: in 'ask' mode, no finding's class until it has been shown. */
    terminalView() {
        const seen = maskKinds(this.view, (this.kindShown ??= new Set()));
        return this.view?.localLook === true ? withoutLocal(seen) : seen;
    }

    /** The view a log line is written from: a move on a local finding needs that finding in it. */
    logView(offer) {
        const id = offer?.ids?.findingId ?? parseUseTarget(offer?.target)?.finding ?? offer?.target;
        return this.localHit(id) ? maskKinds(this.view, (this.kindShown ??= new Set())) : this.terminalView();
    }

    // ----- looking round a signed-in machine (only a view with `localLook`) -----

    /** The PC rows the player can look round now. */
    lookRows() {
        if (this.view?.localLook !== true || downState(this.view).down) return [];
        return this.allRows().filter(canLookRound);
    }

    /**
     * The view as drawn: each live PC row's `findings` takes its `localFindings`, and `looks` says what
     * each one has been looked round for. A view without `localLook` comes back as it was.
     */
    foldLocal(view) {
        if (view?.localLook !== true) return view;
        const linkUp = !downState(view).down;
        const looks = {};
        const out = mapRows(view, row => {
            // A PC whose session is over keeps no local finding in its list (`localFindings` stays on the row)
            if (row?.kind === 'pc' && !sessionLive(row, window.pcSessions)) {
                return row.findings?.some(f => f?.local) ? { ...row, findings: row.findings.filter(f => !f?.local) } : row;
            }
            if (!linkUp || !canLookRound(row)) return row;
            looks[row.id] = this.lookState(row.id, row);
            if (!Array.isArray(row.localFindings)) return row;
            // A mistake found by looking round shows once its item is tested (or it is settled): until then a PC
            // with one draws the same as a PC without
            return { ...row, findings: [...(row.findings || []).filter(f => !f?.local), ...row.localFindings.filter(f => this.lookShows(f))] };
        });
        out.looks = looks;
        return out;
    }

    /**
     * `{ done, busy, entries, unread }` for one PC, and `reading` while the settings file is being read. `done`: every
     * look "Look round" posts is done. `entries` (what the machine reads) stays empty until then, so before that a PC
     * with a mistake is the same as one without. `unread`: the settings files still to be read; while there are any,
     * `entries` holds no settings entry, so the two still draw the same.
     */
    lookState(pcId, row = this.allRows().find(r => r.id === pcId)) {
        const held = this.lookHeldAt(pcId, row);
        const looked = new Set([...(held.looked || []), ...(this.looked.get(pcId) || [])]);
        const done = roundVias(row).every(v => looked.has(v));
        const unread = done && !looked.has('config') ? settingsPaths(row) : [];
        const entries = done ? (held.look || []).filter(e => !unread.length || e?.shape !== 'settings') : [];
        const reading = this.reading.has(pcId);
        const items = done ? this.lookPublic(pcId, row, held, unread, reading) : null;
        return { done, busy: this.looking.has(pcId) && !reading, entries, unread, ...(items ? { items } : {}), ...(reading ? { reading } : {}) };
    }

    /** Whether a local finding is drawn: a settings file's (read, not tested), a settled one, or one its Test showed. */
    lookShows(f) {
        if (Array.isArray(f?.lines)) return true;
        if (this.lookHeld?.has(f?.id)) return false;
        // Settled (tested, used or ruled out) or shown by a Test; only an untested one waits
        return (typeof f?.status === 'string' && f.status !== 'unconfirmed') || !!this.lookShown?.has(f?.id);
    }

    /** What is known of a PC's own things: pcSessions' copy, with the `look` the Console reads (this page's answers first). */
    lookHeldAt(pcId, row) {
        return { ...(window.pcSessions?.localOf?.(pcId) || {}), look: lookOf(row ?? { id: pcId }) };
    }

    /**
     * Every item of a looked-round PC with what the scene alone knows: `{ line, key, planted, findingId, ... }` by line
     * (lookItems, as the Console has them). A planted item is paired with the PC's held finding by order: both lists
     * come from the same server list, fixed ones and settings files left out; when the counts differ (the
     * story fixed a mistake still untested) an item keeps the pairing it had, or has none. The page can hold one
     * more than the PC lists, as the server marks a fixed one only once it is tested; an item with no pairing then
     * carries the findings it could be (`maybe`), by the same order.
     */
    lookPlan(pcId, row, held = this.lookHeldAt(pcId, row)) {
        const got = lookItems({ system: systemFor(row), seed: hostSeed(row), admin: adminAt(row), look: held.look, lookPaths: row?.lookPaths });
        const looks = cleanLooks(held.look);
        const others = looks.filter(l => l.shape !== 'settings');
        const found = (Array.isArray(row?.localFindings) ? row.localFindings : []).filter(f => f?.local && typeof f.id === 'string' && !Array.isArray(f.lines) && !isFixed(f));
        const nameOf = (entry) => `${pcId}\n${JSON.stringify(others[entry])}`;
        if (found.length === others.length) found.forEach((f, i) => this.lookPairs.set(nameOf(i), f.id));
        const paired = (entry) => {
            const id = Number.isInteger(entry) ? this.lookPairs.get(nameOf(entry)) : null;
            return id && found.some(f => f.id === id) ? id : null;
        };
        const extra = found.length - others.length;
        const which = (entry) => {
            // Every one up to this tested and still live: the fixed one comes later, so the order holds this far
            const upTo = extra > 0 && Number.isInteger(entry) ? found.slice(0, entry + 1) : [];
            const sure = upTo.length && upTo.every(f => f.status !== 'unconfirmed') ? upTo[entry]?.id : null;
            const findingId = paired(entry) ?? sure ?? null;
            const maybe = !findingId && extra > 0 && Number.isInteger(entry) ? found.slice(entry, entry + extra + 1) : [];
            return { findingId, maybe: maybe.map(f => ({ id: f.id, open: f.status === 'unconfirmed' })), name: nameOf(entry) };
        };
        const mine = new Set(looks.filter(l => l.shape === 'settings').map(l => l.file));
        const served = settingsPaths(row);
        const out = [];
        // The Console shows no rule in an administrator's session
        if (!adminAt(row)) got.rules.forEach((r, i) => out.push({ line: 'sudo', key: `sudo:${i}`, rule: r.rule, planted: true, ...which(r.entry) }));
        got.jobs.forEach((j, i) => out.push({ line: 'cron', key: `cron:${i}`, job: j.line, planted: j.planted, ...which(j.planted ? j.entry : null) }));
        got.programs.forEach((p, i) => out.push({ line: 'perms', key: `perms:${i}`, path: p.path, rights: p.rights, planted: p.planted, ...which(p.planted ? p.entry : null) }));
        // A settings file the server reads (the mission's planted paths, on every PC alike) or one read here
        got.settings.forEach((c, i) => out.push({ line: 'config', key: `config:${i}`, file: c.file, lines: c.lines || null,
            served: served.includes(c.file) || mine.has(c.file), here: mine.has(c.file) }));
        return out;
    }

    /** What the renderer draws of each item: its words and its state, never whether it is the mistake. */
    lookPublic(pcId, row, held, unread, reading) {
        const all = Array.isArray(row?.localFindings) ? row.localFindings : [];
        const settled = (id) => !!id && all.some(f => f?.id === id && this.lookShows(f));
        const plan = this.lookPlan(pcId, row, held);
        const firstServed = plan.find(i => i.line === 'config' && i.served)?.key;
        return plan.map((i) => {
            const k = lookKey(pcId, i.key);
            const busy = this.lookBusy.has(k) || (reading && i.served && (this.readingItem.get(pcId) ?? firstServed) === i.key);
            let state = busy ? 'busy' : 'open';
            if (!busy && i.line === 'config') {
                if (i.served ? !unread.length : this.lookTested.has(k)) state = i.here ? 'done' : 'read';
            } else if (!busy) {
                if (i.planted && (settled(i.findingId) || (i.maybe.length && i.maybe.every(f => settled(f.id))))) state = 'done';
                else if (!i.planted && this.lookTested.has(k)) state = 'fine';
            }
            const words = i.line === 'sudo' ? { rule: i.rule } : i.line === 'cron' ? { job: i.job }
                : i.line === 'perms' ? { path: i.path, rights: i.rights } : { file: i.file, ...(state === 'read' && i.lines ? { lines: i.lines } : {}) };
            return { line: i.line, key: i.key, state, ...words };
        });
    }

    /** One item of a PC as it is now, or null. */
    lookItem(pcId, key) {
        const row = this.lookRows().find(r => r.id === pcId);
        return row ? this.lookPlan(pcId, row).find(i => i.key === key) ?? null : null;
    }

    /** Whether the story has fixed a PC's held finding, as far as the server has said. */
    lookFixed(pcId, id) {
        const held = this.allRows().find(r => r?.id === pcId)?.localFindings;
        return (Array.isArray(held) ? held : []).some(f => f?.id === id && isFixed(f));
    }

    /** Send the Confirm for a held finding with the shared wait. A job and its script can be one mistake: the second waits on the first's answer. */
    async lookConfirm(id, hold) {
        if (!this.lookOut.has(id)) {
            const offer = { action: 'confirm', target: id, ids: { findingId: id }, label: CONTROLS.confirm.label, title: CONTROLS.confirm.title, command: null };
            this.lookHeld.add(id);
            this.lookConfirming.add(id);
            this.lookOut.set(id, Promise.all([this.perform(offer), hold]).finally(() => {
                this.lookHeld.delete(id);
                this.lookConfirming.delete(id);
                this.lookOut.delete(id);
            }));
        }
        const [[out]] = await Promise.all([this.lookOut.get(id), hold]);
        return out;
    }

    /**
     * Test on one "This machine" item (and Read on a settings file). The same wait for all: a harmless one sends
     * nothing and then says why it is fine; a mistake's is the finding's Confirm through `perform`, sent with the same
     * wait beside it, and its row shows when both are done. A failed Confirm shows nothing. Resolves like `perform`.
     */
    async lookTest(pcId, key) {
        const row = this.lookRows().find(r => r.id === pcId);
        const item = row && this.lookState(pcId, row).done ? this.lookItem(pcId, key) : null;
        const k = lookKey(pcId, key);
        if (!item || this.lookBusy.has(k) || !this.gameState?.isActive || this.status !== 'ready') return { sent: false };
        if (item.line === 'config' && item.served) return this.readSettings(pcId, key);
        this.noteActivity();
        const place = this.lookPlace(pcId, key);
        this.lookBusy.add(k);
        this._safely('redraw', () => this.redraw());
        const hold = new Promise(r => setTimeout(r, READING_HOLD_MS));
        let out = { sent: false };
        let failed = false;
        let found = null;
        try {
            if (!item.planted) {
                await hold;
                this.lookTested.add(k);
            } else if (!item.findingId && !item.maybe.length) {
                // Nothing paired (the lists differ): ask for the view again, and never say a real one is fine
                await Promise.all([hold, Promise.resolve().then(() => this.refetchAfterOps?.()).catch(() => {})]);
                failed = true;
            } else {
                // With no pairing, test what it could be, in order: the one the story fixed says so, and the rest pair up
                const tried = new Set();
                for (let now = item; now; now = this.lookItem(pcId, key)) {
                    const id = now.findingId ?? now.maybe.find(f => f.open && !tried.has(f.id))?.id;
                    if (!id || tried.has(id)) break;
                    tried.add(id);
                    out = await this.lookConfirm(id, hold);
                    if (out?.sent && out.answer && out.answer.success !== false) { this.lookShown.add(id); found = id; }
                    else { failed = !out?.sent; break; }
                    if (now.findingId) break;
                    // A live one is what this line found: one press tests no other
                    if (!this.lookFixed(pcId, id)) { this.lookPairs.set(now.name, id); break; }
                }
            }
        } finally {
            this.lookBusy.delete(k);
            place.stop();
        }
        if (this._reported || this._ending) return out;
        if (this.view?.localLook === true) this.view = keepKinds(this.foldLocal(this.view), this.kinds, this.risks);
        this._safely('redraw', () => this.redraw());
        if (failed) this.showNotice(REQUEST_FAILED_TEXT, pcId, pendingKey('look-test', pcId));
        // What the test found is drawn below the whole list, often out of sight on a small screen
        // (the focus goes first, as a control beside the find may be out of sight too)
        if (found && !failed) {
            place.moveOn(found);
            this._safely('scroll', () => this.renderer.showFinding?.(found));
            if (place.keys) this._safely('scroll', () => this.renderer.showPlace?.(pcId, key, found));
        } else {
            if (!item.planted) this._safely('scroll', () => this.renderer.showAnswer?.(pcId, key));
            place.moveOn(null);
        }
        return out;
    }

    /**
     * The focus on an item's Test (or Read), whose button goes once it is answered: `moveOn` gives it to the next
     * control, or to what was found. A player who went elsewhere before `stop` is not fetched back, even if a redraw dropped their focus.
     */
    lookPlace(pcId, key) {
        const f = this.focusedControl();
        if (!key || f?.action !== 'look-test' || f.id !== pcId || f.sub !== key) return { keys: false, stop() {}, moveOn: () => false };
        const scroll = this.renderer.byKeyboard?.() === true;
        let moved = false;
        const onMove = (e) => { if (e.target?.closest?.('[data-look-item]')?.dataset.lookItem !== key) moved = true; };
        document.addEventListener('focusin', onMove);
        return {
            keys: scroll,
            stop: () => document.removeEventListener('focusin', onMove),
            moveOn: (found) => {
                let given = false;
                if (!moved) this._safely('focus', () => { given = this.renderer.focusAfterLook?.(pcId, key, found, { scroll }) === true; });
                return given;
            }
        };
    }

    /** Local findings are on no service tile, so their Confirm (which Run presses first) is added here. */
    localConfirmOffers() {
        return this.lookRows().flatMap(row => rowFindings(row)
            .filter(f => f.local && offersConfirm(row, f))
            .map(f => ({
                action: 'confirm', target: f.id, ids: { findingId: f.id },
                label: CONTROLS.confirm.label, title: CONTROLS.confirm.title, command: null,
                ...(this.pending.has(pendingKey('confirm', f.id)) ? { pending: true } : {})
            })));
    }

    /** Hold these local findings on their PC's row (by id, replacing), and draw them from there. A `whole` list gives the order too. */
    noteLocal(hostId, findings, { whole = false } = {}) {
        const incoming = (Array.isArray(findings) ? findings : []).filter(f => f?.local && typeof f.id === 'string');
        if (!incoming.length) return;
        const ids = new Set(incoming.map(f => f.id));
        this.view = keepKinds(this.foldLocal(mapRows(this.view, row => {
            if (row?.id !== hostId) return row;
            const held = Array.isArray(row.localFindings) ? row.localFindings : [];
            if (whole) return { ...row, localFindings: [...incoming.map(f => ({ ...f })), ...held.filter(f => !ids.has(f.id))] };
            const merged = held.map(f => (ids.has(f.id) ? { ...incoming.find(g => g.id === f.id) } : f));
            for (const f of incoming) if (!held.some(g => g.id === f.id)) merged.push({ ...f });
            return { ...row, localFindings: merged };
        })), this.kinds, this.risks);
    }

    /** The local finding with this id, as `{ finding, row }`, or null. */
    localHit(findingId) {
        const hit = findFinding(this.view, findingId);
        if (hit?.finding.local) return hit;
        // A Test from "This machine": its finding is not drawn until the answer is in
        if (hit || !this.lookConfirming?.has(findingId)) return null;
        for (const row of this.allRows()) {
            const f = (Array.isArray(row?.localFindings) ? row.localFindings : []).find(x => x?.local && x.id === findingId);
            if (f) return { finding: f, row };
        }
        return null;
    }

    /**
     * "Look round": the looks at one PC, all four, or without `config` where the mission plants a settings file
     * (the player reads that: `readSettings`). Nothing while a request is out there. Resolves `{ sent }`.
     */
    async lookRound(pcId) {
        const row = this.lookRows().find(r => r.id === pcId);
        if (!row || this.looking.has(pcId)) return { sent: false };
        if (this.lookState(pcId, row).done) { this.redraw(); return { sent: false }; }
        return this.sendLook(pcId, 'look-round', roundVias(row));
    }

    /** "Read the file": the `config` look alone, once the round is done. Resolves `{ sent }`. */
    async readSettings(pcId, item = null) {
        const row = this.lookRows().find(r => r.id === pcId);
        if (!row || this.looking.has(pcId)) return { sent: false };
        if (!this.lookState(pcId, row).unread.length) { this.redraw(); return { sent: false }; }
        // Only the file pressed shows it is being read
        if (typeof item === 'string') this.readingItem.set(pcId, item);
        else this.readingItem.delete(pcId);
        const ids = () => new Set((this.allRows().find(r => r?.id === pcId)?.localFindings || []).map(f => f?.id));
        const before = ids();
        const place = this.lookPlace(pcId, item);
        let out;
        try { out = await this.sendLook(pcId, 'read-settings', ['config']); } finally { place.stop(); }
        if (out.sent && !this._reported && !this._ending) {
            const found = [...ids()].find(id => !before.has(id)) ?? null;
            const given = place.moveOn(found);
            // After a tap nothing has moved since the look put it in view
            if (given && place.keys && out.answer && out.answer.success !== false) {
                this._safely('scroll', () => this.renderer.showRead?.(pcId));
                this._safely('scroll', () => this.renderer.showPlace?.(pcId, item, found));
            }
        }
        return out;
    }

    /** One look request for a row control (`action`): busy, the answer, its refusals, the keyring and the focus. */
    async sendLook(pcId, action, vias) {
        if (!this.gameState?.isActive || this.status !== 'ready' || typeof this._api()?.networkLook !== 'function') return { sent: false };
        this.noteActivity();
        const key = pendingKey(action, pcId);
        if (this.noticeKey === key) { this.showNotice(null); this.noticeKey = null; }
        const focused = this.focusedControl();
        let answer = null;
        let status = null;
        this.looking.add(pcId);
        if (action === 'read-settings') this.reading.add(pcId);
        try {
            this._opsEpoch++;
            this._safely('redraw', () => this.redraw());
            const held = action === 'read-settings' ? new Promise(r => setTimeout(r, READING_HOLD_MS)) : null;
            answer = await this._api().networkLook(pcId, vias);
            await held;
        } catch (err) {
            status = err?.status ?? null;
        } finally {
            this.looking.delete(pcId);
            this.reading.delete(pcId);
        }
        const ok = !!answer && answer.success !== false && Array.isArray(answer.looked);
        if (ok) {
            this._opsEpoch++;
            this.looked.set(pcId, answer.looked);
            window.pcSessions?.noteLooked?.(pcId, answer.looked);
            this.noteLocal(pcId, answer.findings, { whole: true });
            // A look that read an administrator's password (the settings file) adds to the keyring
            if (answer.keyringChanged === true) {
                try { Promise.resolve(window.keyring?.refresh?.()).catch(() => {}); } catch (e) { console.warn('[network-view] keyring refresh threw', e); }
            }
        }
        if (status === 404) noteGone(pcId);
        if (this._reported || this._ending) return { sent: true, answer };
        this._safely('redraw', () => this.redraw());
        if (!ok) this.showNotice(status === 404 ? NO_SESSION_TEXT : REQUEST_FAILED_TEXT, pcId, key);
        // The button was disabled while out, so the keyboard's place has to be given back
        if (focused?.action === action && !this.focusedControl()) this._safely('focus', () => this.restoreFocus(focused));
        if (ok) this._safely('scroll', () => (action === 'read-settings' ? this.renderer.showRead?.(pcId) : this.renderer.showLooked?.(pcId)));
        if (ok || status === 404) await this.refetchAfterOps();
        return { sent: true, answer };
    }

    // ----- the two skins -----

    hasOps() {
        if (this._hadOps) return true;
        if (viewHasOps(this.view)) this._hadOps = true;
        return this._hadOps;
    }

    canSwitch(name) { return this.skinCapable && SKINS.includes(name) && this.hasOps(); }

    /** The foothold's log, made when asked, for a view with an ops block (else null). */
    opsLog(create = false) {
        if (!this.hasOps()) return null;
        const key = this.footholdId || this.view?.id;
        if (typeof key !== 'string' || !key) return null;
        if (!this._logChecked) {
            // A log from another trip (a different trip number) is not this trip's
            this._logChecked = true;
            const seq = this.links()?.trip?.seq;
            if (seq !== undefined && LOG_TRIPS.has(key) && LOG_TRIPS.get(key) !== seq) dropLog(key);
            if (seq !== undefined) LOG_TRIPS.set(key, seq);
        }
        return logFor(key, { create });
    }

    logSent(offer, echo, sendMode = null) {
        const log = this.opsLog(true);
        // The options as they were when this was sent: the answer is written with these, not later ones.
        // sendMode: options typed on the run line itself, for this request only
        const mode = sendMode ?? this.renderer?.mode;
        (this.sentModes ??= new Map()).set(pendingKey(offer?.action, offer?.target), mode ? { ...mode, opts: { ...(mode.opts || {}) } } : mode);
        if (log) recordSent(log, offer, echo, this.logView(offer), mode);
    }

    logEnded(offer, answer) {
        const log = this.opsLog(true);
        if (!log) return;
        const said = maskAnswer(this.view, answer, (this.kindShown ??= new Set()));
        recordResult(log, offer, said, this.logView(offer), { noneFit: this.noneFits(offer?.target, answer), askMode: !!hintMode(this.view), mode: this.sentModes?.get(pendingKey(offer?.action, offer?.target)) ?? this.renderer?.mode ?? this.leftAtMsf() });
    }

    /** Panels have no prompt of their own: the log's lines are worded for a console left at msf. */
    leftAtMsf() {
        return keptPrompt(this.footholdId || this.view?.id) === 'msf' ? { prompt: 'msf' } : null;
    }

    /** The Terminal draws the log lines the scene just wrote itself (a row's own moves). */
    resyncTerminal() {
        if (this.mounted === 'cli') this._safely('terminal', () => this.drawRenderer());
    }

    /** Mount the renderer the view should have now, and the switch only while the view has an ops block. */
    syncSkin() {
        const ops = this.hasOps();
        if (ops) this.opsLog(true);
        this.drawSwitch(ops && this.skinCapable);
        const want = ops && this.skinCapable ? this.skin : 'gui';
        if (want === this.mounted || !this.gameContainer) return;
        // The machine open on the map is the player's place, not a pick: it is still open on the way back
        if (this.renderer.chosen) this.openMachine = this.renderer.chosen;
        // What the map's Runs left, and the lists the player opened or asked about, come back with it
        if (this.renderer.results) {
            const { results, hintFitsBy, hintError, moreOpen, moreHost, panelOpen, selectedFinding, selectedTechnique } = this.renderer;
            this.mapMemory = { results, hintFitsBy, hintError, moreOpen, moreHost, panelOpen, selectedFinding, selectedTechnique,
                restoreScroll: this.renderer.scrollPlace() };
        }
        this.renderer.unmount();
        if (want === 'cli') {
            // Panels' header lines (status, message, stale, hint, Unplug) are not the Terminal's
            if (this.headerElement) this.headerElement.textContent = '';
            if (this.headerStrip) this.headerStrip.hidden = true;
            recordEarlier(this.opsLog(true), this.terminalView(), this.workedBy);
            this.renderer = new TerminalRenderer({ readCreds: readCapturedPasswords, heldHashes: countHeldHashes });
            this.renderer.mount(this.gameContainer, this.rendererCtx({ defer: true }));
        } else {
            this.renderer = this.newPanels();
            this.renderer.chosen = this.openMachine ?? null;
            Object.assign(this.renderer, this.mapMemory);
            this.renderer.mount(this.gameContainer, this.rendererCtx());
        }
        this.mounted = want;
        // the cue follows the skin now mounted: hidden for the Terminal, measured again for Panels
        this.updateScrollCue();
    }

    /** The switch: one button in the window's title bar, labelled with the other skin's name. */
    drawSwitch(show) {
        const host = this.container?.querySelector?.('.console-titlebar') || this.frameElement || null;
        const found = this.container?.querySelector?.('[data-skin-switch]') || null;
        if (!show || !host) { if (found) found.remove(); this.skinSwitch = null; return; }
        const other = this.skin === 'cli' ? 'gui' : 'cli';
        let btn = found;
        if (!btn) {
            btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'minigame-button network-view-skin-switch';
            this.addEventListener(btn, 'click', (e) => {
                e.preventDefault?.();
                this.pressSkin(btn.getAttribute('data-skin-switch'));
            });
            const close = host.querySelector?.('.minigame-close-button');
            if (close) host.insertBefore(btn, close); else host.appendChild(btn);
        }
        btn.setAttribute('data-skin-switch', other);
        if (btn.textContent !== SKIN_LABELS[other]) btn.textContent = SKIN_LABELS[other];
        this.skinSwitch = btn;
    }

    /** A press of the switch (or a `panels` line): remember it, swap the renderer. Sends nothing, ends nothing. */
    pressSkin(name) {
        if (!this.canSwitch(name) || this._reported || this._ending) return false;
        try {
            const url = typeof window !== 'undefined' ? readUrlValue(window.location?.search) : null;
            let storage = null;
            try { storage = window.localStorage; } catch (e) { storage = null; }
            rememberPress(name, { urlValue: url, storage });
        } catch (e) { console.warn('[network-view] remembering the skin threw', e); }
        const was = this.mounted;
        this.stopHail();
        this.skin = name;
        if (this.status === 'ready' && this.view) this.render();
        // A switch made from the Terminal's prompt removed the focused input: the switch takes the focus
        if (was === 'cli' && this.mounted === 'gui') {
            const ae = document.activeElement;
            if (!ae || ae === document.body || !this.container?.contains?.(ae)) this.skinSwitch?.focus?.();
        }
        return true;
    }

    /** Draw the view again (the renderer keeps its own scroll, focus and picks). */
    render() {
        if (this.view?.localLook === true) this.view = this.foldLocal(this.view);
        const v = this.view || {};
        // UX access R2: the link's name alone as the title; its own network is a block heading
        // like any further network's. UX feedback slice 1: one header for every kind; a subtitle
        // that adds what the title lacks; a Wi-Fi link shows the icon and, once joined, a status
        // line. The name (with its down tag) and the subtitle are the shared bar's title and subtitle
        // The row sentence of a request with no reply lives until the next draw, as it does on a Panels row
        this.rowNotice = '';
        const title = v.name || 'Your link';
        const linkDown = downState(v);
        this.setConsoleTitle(`${title}${linkDown.tag ? ` ${linkDown.tag}` : ''}`, viewSubtitle(v) || '');
        this.syncSkin();
        // What hosts and services have shown stays listed after a cut or unplug, in either skin (listing only)
        rememberListed(this.terminalView());
        this.drawRenderer();
    }

    /** Hand the renderer its view and offers; the console gets neither local findings nor their offers. */
    drawRenderer() {
        const list = this.currentOffers();
        if (this.mounted !== 'cli' || this.view?.localLook !== true) {
            this.renderer.render(this.view, list, this.sceneState());
            return;
        }
        const local = (o) => !!this.localHit(o.ids?.findingId);
        this.renderer.render(this.terminalView(), list.filter(o => !local(o)), this.sceneState());
    }

    /** After the renderer drew: the "More below" cue, and again once images and fonts settle. */
    afterDraw() {
        this.updateScrollCue();
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => this.updateScrollCue());
    }

    /**
     * Distinct hosts the drawn, live rows stand on (a share or printer counts its host). A
     * powered-down host does not answer, so it is not counted (code review R1 n3).
     */
    reachedHostCount() {
        return new Set(this.allRows().filter(r => !downState(r).down).map(r => String(r.host || r.id))).size;
    }

    /** A joined Wi-Fi link's status line, or '' (a link of any other kind, or one that is down). */
    statusLine() {
        const v = this.view || {};
        if (v.via !== 'wifi' || v.responding === false) return '';
        return joinedStatus(this.reachedHostCount());
    }

    /** The header strip alone (the view has not loaded, or failed): Unplug is there from the first moment. */
    showHeader() {
        this.renderer.render(null, this.currentOffers(), this.sceneState());
    }

    /**
     * A view opened from the inventory has no Unplug (the box can only be pulled out at its
     * jack), so a plugged-in jack box says where: its link's name ends with the room and the
     * port ("Drop box: Desks, Spare wall port"). Fix round 1, nit. Returns the sentence, or ''.
     */
    unplugHint() {
        if (this.unplugJack) return '';
        const f = this.links()?.get?.(this.footholdId);
        if (!f || f.via !== 'jack' || typeof f.name !== 'string') return '';
        const where = f.name.includes(': ') ? f.name.slice(f.name.indexOf(': ') + 2).trim() : '';
        if (!where) return '';
        return `You can unplug the box at its port (${where}).`;
    }

    /**
     * Unplug the box this view was opened at (network-links.js unplugFromView, POST
     * /network/unplug), through `perform`. The view closes once the box is out ('unplugged':
     * back to the world, the device in the inventory again); a refusal keeps it open, its
     * message shown by the button, not as a toast over the header (fix round 1, m2).
     */
    async unplugBox({ echo } = {}) {
        if (!this.unplugJack) return { action: 'none' };
        this.stopHail();
        const out = await this.perform({ action: 'unplug', target: this.unplugJack }, { echo });
        return out.sent ? (out.answer ?? { action: 'error' }) : { action: 'none' };
    }

    /**
     * The one path every move of the screen goes through (ops core plan 5.3): sweep, scan and
     * unplug today; check, confirm and use join it in S2 and S3. `offer` is the complete
     * `{ action, target }` a control stands for; `echo` goes to `onSent` alone and changes
     * nothing sent. Resolves `{ sent: false }` for a press the guard turned away (nothing sent,
     * no hook called), else `{ sent: true, answer }`: the server's reply or refusal body, or
     * `null` when the request threw or gave no reply. It writes no DOM: the renderer draws the
     * pending state (`redraw`) and the result (`showResult`).
     */
    async perform(offer, { echo, hail = false, mode = null } = {}) {
        const action = offer?.action;
        const target = offer?.target;
        const key = pendingKey(action, target);
        // While a Hail Mary runs only its own requests (and Unplug) go out, however the move was made
        if (this.hail?.running && !hail && action !== 'unplug') return { sent: false };
        // The guard: a key already out, no such control, or a screen that is not live
        if (this.pending.has(key) || !this.gameState?.isActive || !this._canPerform(action, target)) return { sent: false };
        this.clearResult(action, target, key);
        this.pending.add(key);
        // The host of the offer, read now: the view may no longer list its row when the answer arrives (R1 m7)
        const offerHostId = this.hostOfOffer(offer);
        let answer = null;
        try {
            this._opsEpoch++;
            this._runHook('onSent', offer, echo, mode);
            this._safely('redraw', () => this.redraw());
            try {
                answer = (await this._request(action, target)) ?? null;
            } catch (err) {
                answer = null;
            }
            if (action === 'use' && isWrongPick(answer)) this.noteFailed(target);
            // The tail, on every ending: the hook, the key gone and the control redrawn, the result drawn
            this._runHook('onEnded', offer, answer);
        } finally {
            this.pending.delete(key);
        }
        this._safely('redraw', () => this.redraw());
        this._safely('showResult', () => this.showResult(offer, answer));
        if (answer?.gone) {
            noteGone(answer.gone);
            const log = this.opsLog(true);
            if (log) appendLine(log, [{ text: NO_SESSION_TEXT, cls: 'note' }]);
            this.showNotice(NO_SESSION_TEXT, offerHostId);
            this._safely('redraw', () => this.redraw());
            await this.refetchAfterOps();
        }
        await this.afterAnswer(offer, answer, offerHostId);
        return { sent: true, answer };
    }

    /** An attack tried on a finding that did not fit it, kept while the window is open. */
    noteFailed(target) {
        const use = parseUseTarget(target);
        const id = findFinding(this.view, use?.finding)?.finding.id;
        if (!id) return;
        this.failed ??= new Map();
        this.failed.set(id, (this.failed.get(id) ?? new Set()).add(use.card));
    }

    /** A wrong pick that leaves no matching attack held untried on its finding. */
    noneFits(target, answer) {
        const hit = isWrongPick(answer) ? findFinding(this.view, parseUseTarget(target)?.finding) : null;
        return !!hit && allHeldTried(this.view, hit.row, hit.finding, this.failed, this.kindShown);
    }

    /** A redraw or a result that throws is logged; the key is already gone and the move goes on. */
    _safely(name, fn) {
        try { fn(); } catch (e) { console.warn(`[network-view] ${name} threw`, e); }
    }

    /** A hook never breaks `perform`: a throw is logged and the move goes on. */
    _runHook(name, ...args) {
        try { this[name]?.(...args); } catch (e) { console.warn(`[network-view] ${name} threw`, e); }
    }

    /** The guard's other reasons: no control for it, a function missing from the links or the API. */
    _canPerform(action, target) {
        if (action === 'use') {
            // The card (a technique id the view holds, with its item id) and the finding (its built id, never
            // an alias) together; the finding's status is not looked at: the server answers by its order
            const t = parseUseTarget(target);
            const hit = t ? findFinding(this.view, t.finding) : null;
            return this.status === 'ready' && !!this.footholdId && typeof this._api()?.networkTechnique === 'function'
                && !!hit && hit.finding.id === t.finding && !!techniqueItemId(this.view, t.card);
        }
        if (typeof target !== 'string' || !target) return false;
        if (action === 'unplug') {
            return !!this.unplugJack && target === this.unplugJack && typeof this.links()?.unplugFromView === 'function';
        }
        if (action === 'sweep' || action === 'scan') {
            return this.status === 'ready' && !!this.footholdId && typeof this._api()?.networkScan === 'function';
        }
        if (action === 'check') {
            const t = parseCheckTarget(target);
            const row = t ? this.allRows().find(r => r.id === t.hostId) : null;
            return this.status === 'ready' && !!this.footholdId && typeof this._api()?.networkCheck === 'function'
                && !!row && offersCheck(row) && rowServices(row).some(s => s.name === t.service);
        }
        if (action === 'confirm') {
            const hit = findFinding(this.view, target) ?? (this.lookConfirming.has(target) ? this.localHit(target) : null);
            return this.status === 'ready' && !!this.footholdId && typeof this._api()?.networkConfirm === 'function'
                && !!hit && hit.finding.id === target && offersConfirm(hit.row, hit.finding);
        }
        return false;
    }

    _api() { return window.ApiClient || window.APIClient || null; }

    /**
     * The server's answer to "Need a hint?": `fits` (the held cards that fit) and `missing` (true when a card
     * not held would), or null with no answer.
     */
    async hintFits(findingId) {
        try {
            const local = this.localHit(findingId);
            let hinted;
            if (local) {
                // Asked of the look route, repeating only looks already done so a hint never looks further
                const done = LOOKS.filter(v => (window.pcSessions?.localOf?.(local.row.id)?.looked || []).includes(v)
                    || this.looked.get(local.row.id)?.includes(v));
                if (!done.length) return null;
                let body;
                try { body = await this._api().networkLook(local.row.id, done, { hint: findingId }); }
                catch (e) {
                    if (e?.status === 404) { noteGone(local.row.id); this.showNotice(NO_SESSION_TEXT, local.row.id); await this.refetchAfterOps(); }
                    return null;
                }
                hinted = (body?.findings || []).find(f => f?.id === findingId);
            } else {
                const body = await this._api().network(this.footholdId, { hint: findingId });
                const entry = (body?.footholds || []).find(f => f?.id === this.footholdId);
                hinted = entry && findFinding(entry, findingId)?.finding;
            }
            this.noteKind(findingId, hinted?.family, hinted?.severity);
            this.noteRow(hinted);
            const fits = hinted?.fits;
            return Array.isArray(fits) ? { fits, missing: hinted.missing === true } : null;
        } catch {
            return null;
        }
    }

    /** The request, to the route the action already has. A refusal body comes back as the answer; any other failure throws. */
    async _request(action, target) {
        if (action === 'unplug') return this.links().unplugFromView(target);
        let localPc = null;
        try {
            if (action === 'check') {
                const t = parseCheckTarget(target);
                return await this._api().networkCheck(this.footholdId, { hostId: t.hostId, service: t.service });
            }
            // A finding on the machine signed in to is reached through that session: `pc`, and no foothold
            if (action === 'confirm') {
                const pc = localPc = this.localHit(target)?.row.id ?? null;
                return await this._api().networkConfirm(pc ? null : this.footholdId, { findingId: target, ...(pc ? { pc } : {}) });
            }
            if (action === 'use') {
                const t = parseUseTarget(target);
                // Only a scenario with blank cards asks: read before the use, to compare with after it
                if (window.gameScenario?.captureRecheck) (this._printBefore ??= new Map()).set(t.finding, await this.readCanPrint());
                const pc = localPc = this.localHit(t.finding)?.row.id ?? null;
                return await this._api().networkTechnique(pc ? null : this.footholdId, { findingId: t.finding, itemId: techniqueItemId(this.view, t.card), ...(pc ? { pc } : {}) });
            }
            return await this._api().networkScan(this.footholdId, { [action === 'sweep' ? 'networkId' : 'hostId']: target });
        } catch (err) {
            const body = err?.body;
            if (localPc && err?.status === 404) return { success: false, reason: 'not_found', gone: localPc };
            if (body && typeof body === 'object' && typeof body.reason === 'string') return { ...body, success: false };
            throw err;
        }
    }

    /** The previous result of this control goes first (after the guard, before the key goes in). */
    clearResult(action, target, key) {
        this.rowNotice = '';
        if (action === 'unplug') { this.noteUnplug(''); return; }
        if (action === 'use') this.lastGrant = null;
        // A look at another service clears the last one's "nothing was found" too
        if (this.noticeKey === key || (action === 'check' && this.notice === NO_FINDINGS_TEXT)) { this.showNotice(null); this.noticeKey = null; }
    }

    /**
     * The renderer's redraw, whenever `pending` changes: the full list while the view is
     * showing rows, else just the header (Unplug sits there from the first moment). Keeps the
     * list's scroll and the focused control.
     */
    redraw() {
        if (this._reported || !this.gameContainer) return;
        if (this.status !== 'ready' || !this.view) { this.showHeader(); return; }
        this.render();
    }

    /** A layout gets the answer as the log does: in an ask game, no kind the player has not been shown. */
    resultToRenderer(offer, answer) {
        const said = maskAnswer(this.view, answer, (this.kindShown ??= new Set()));
        this.renderer.showResult(offer, said, this.sceneState());
    }

    /** Draws what a finished move left: the unplug's line, a refusal's words, or the answer's rows. */
    showResult(offer, answer) {
        const { action, target } = offer || {};
        if (action === 'unplug') {
            if (answer?.action === 'unplugged' || answer?.action === 'not_planted') return;
            // A refusal is said here, next to the button, not as a toast over the header
            this.noteUnplug(unplugNoticeText(answer));
            this.resultToRenderer(offer, answer);
            return;
        }
        if (!OPS_ACTIONS.includes(action)) return;
        const key = pendingKey(action, target);
        const hostId = this.hostOfOffer(offer);
        if (answer && answer.success !== false) {
            this._opsEpoch++;
            if (action === 'confirm') {
                // The "confirm it first" line, wherever it was drawn, is out of date now
                this.notice = '';
                this.noticeRowId = null;
                this.noticeKey = null;
            }
            if (action === 'check' && Array.isArray(answer.findings)) this.renderer.noteCheck?.(target, answer.findings.length);
            // Looked at, whoever checked it: the assistant does not price or check it again (hail-runner.js whatLeft)
            if (action === 'check' && this.assistant) noteChecked(this.assistant, target, answer);
            this.view = keepKinds(applyOpsAnswer(this.view, offer, answer), this.kinds, this.risks);
            if (action === 'confirm' && answer.finding && this.localHit(target)) this.noteLocal(this.localHit(target).row.id, [{ ...answer.finding, local: true }]);
            if (action === 'use') { this.noteGrant(hostId, answer); this.noteWorked(target, answer); }
            if (action === 'check') this.noteKnack(answer);
            // A view that has closed is not drawn again (R1 m3)
            if (this._reported || this._ending) return;
            // Scroll stays, and focus stays with the control's row or the next control (R1 m4): the
            // renderer keeps the scroll across the draw and places the focus in showResult
            this.render();
            this.resultToRenderer(offer, answer);
            // A Run whose check found the finding false says so as the map's box does (Panels have no box)
            if (action === 'confirm' && this.running === target && answer.finding?.status === 'false' && this.renderer.layout !== 'map') {
                this.showNotice(refusalLine({ success: false, reason: 'false_positive' }, this.view, target), hostId, key);
            }
            // A check that held nothing says so; the view records no "checked" mark of its own
            // Not under another machine chosen while the check was out: its service tile still says it
            if (action === 'check' && Array.isArray(answer.findings) && !answer.findings.length
                && (!this.renderer.chosen || this.renderer.chosen === hostId)) this.showNotice(NO_FINDINGS_TEXT, hostId, key);
            if (action === 'use') {
                // The finding says it; the screen's notice only where that finding is no longer listed
                const listed = !!findFinding(this.view, parseUseTarget(target)?.finding);
                const said = { credential: CREDENTIAL_GRANT_TEXT, record: RECORD_GRANT_TEXT }[answer.grant];
                this.noticeKey = null;
                this.showNotice(listed ? null : said ?? sessionGrantText(this.lastGrant?.host, this.lastGrant?.who), hostId);
            }
            return;
        }
        // A scan of a machine with nothing listening is refused, and recorded: the row is drawn as the
        // next GET /network will list it
        const empty = action === 'scan' && answer?.reason === 'not_needed';
        if (empty) {
            this._opsEpoch++;
            this.view = applyOpsAnswer(this.view, offer, { success: true, host: { id: target, scanned: true, services: [] } });
            if (!this._reported && !this._ending) this.render();
        }
        // A wrong pick may open that finding's kind (ask mode: the server says when), however it was made
        if (action === 'use' && isWrongPick(answer)) {
            const id = parseUseTarget(target)?.finding;
            this.noteKind(id, answer.family, answer.severity);
            if (opensKind(this.view, answer)) this.showKind(id);
            this.noteRow(answer.finding);
        }
        // The map's result box under a finding says a Run's refusal: the screen's notice does not say it again
        const boxed = this.renderer.layout === 'map' && (action === 'use' || action === 'confirm')
            && !!findFinding(this.view, action === 'use' ? parseUseTarget(target)?.finding : target);
        // With every matching attack tried, the notice (the Terminal's `show` draws it) says none fits
        const spent = action === 'use' && this.noneFits(target, answer);
        // Mythos says itself that nothing is listening (hail-runner.js): its run raises no second notice
        const seen = this.terminalView();
        const aimed = findFinding(seen, parseUseTarget(target)?.finding ?? target)?.finding ?? null;
        // Only the finding's own sentence takes the number rule; card words and need labels stay as written
        const ownText = (words) => shownWords(seen, aimed, words);
        this.showNotice(boxed || (empty && this.hail?.running) ? null : spent ? `${refusalLine(answer, this.view, target, { next: false, ownText })} ${NONE_FIT_TEXT}` : refusalLine(answer, this.view, target, { ownText }),
            action === 'scan' ? target : (hostId || null), key);
        this.rowNotice = !answer && ['sweep', 'scan'].includes(action) ? REQUEST_FAILED_TEXT : '';
        // A request with no reply is said on its row too (and a refusal redraws the Terminal's log)
        if (!this._reported && !this._ending) this.resultToRenderer(offer, answer);
    }

    /**
     * The finding row a hint or an opening refusal sent (with its class and cli), drawn at once.
     * `fits` and `missing` are the hint's own answer, not part of the row the next fetch brings.
     */
    noteRow(finding) {
        if (!finding || !findFinding(this.view, finding.id)) return;
        const { fits, missing, ...row } = finding;
        this._opsEpoch++;
        const local = this.localHit(finding.id);
        if (local) this.noteLocal(local.row.id, [{ ...row, local: true }]);
        else this.view = keepKinds(applyConfirmAnswer(this.view, { finding: row }), this.kinds, this.risks);
        this.redraw();
    }

    /** A finding's kind as the server said it (a refusal or a hinted row), kept while the window is open. */
    noteKind(findingId, family, severity) {
        const id = findFinding(this.view, findingId)?.finding.id;
        if (!id) return;
        if (typeof severity === 'string' && severity) (this.risks ??= new Map()).set(id, severity);
        if (typeof family?.name === 'string' && family.name) (this.kinds ??= new Map()).set(id, family);
        keepKinds(this.view, this.kinds, this.risks);
    }

    /** Remember a finding whose kind may be drawn; true when it is new. */
    showKind(findingId) {
        const id = findFinding(this.view, findingId)?.finding.id;
        if (!id || (this.kindShown ??= new Set()).has(id)) return false;
        this.kindShown.add(id);
        return true;
    }

    /** The findings a knack check settled: the card each is put down to, and the ids still to be announced. */
    noteKnack(answer) {
        for (const id of Array.isArray(answer?.knackChecked) ? answer.knackChecked : []) {
            if (typeof id !== 'string' || Object.prototype.hasOwnProperty.call(this.knackBy ??= {}, id)) continue;
            this.knackBy[id] = typeof answer.knackBy?.[id] === 'string' ? answer.knackBy[id] : '';
            const status = (Array.isArray(answer.findings) ? answer.findings : []).find(f => f?.id === id)?.status ?? null;
            (this._knackToAnnounce ??= []).push({ findingId: id, status });
        }
    }

    /** A view from the server says which sessions are held, so no win is taken on trust any longer. */
    settleWins() {
        let settled = false;
        for (const w of this.workedBy?.values() ?? []) if (w.fresh) { w.fresh = false; settled = true; }
        return settled;
    }

    /** What the finding shows once a technique has worked on it: the card's name and what it gave. */
    noteWorked(target, answer) {
        const { card, finding } = parseUseTarget(target) || {};
        if (!finding) return;
        const grant = answer.grant;
        const gain = grant === 'credential' ? CREDENTIAL_GRANT_TEXT : grant === 'record' ? RECORD_GAINED_TEXT
            : sessionGrantText(this.lastGrant?.host, this.lastGrant?.who);
        if (this.lastGrant) this.lastGrant.findingId = finding;
        const hostId = this.lastGrant?.hostId;
        // A new session on a machine replaces the last one, so only this win is the latest there
        if (grant === 'session') for (const w of (this.workedBy ??= rememberedWins()).values()) if (w.hostId === hostId) w.fresh = false;
        (this.workedBy ??= rememberedWins()).set(finding, {
            name: findTechnique(this.view, card)?.name || '', grant, gain, access: this.lastGrant?.access,
            ...(grant === 'session' ? { hostId, fresh: true } : {})
        });
        this.printerNoted = this.notePrinter(finding);
        window.compromiseMarks?.refresh?.();
    }

    /** What a session grant leaves in the Techniques panel: the host, the account and the access level. */
    noteGrant(hostId, answer) {
        if (answer.grant !== 'session' || !answer.session || typeof answer.session !== 'object') { this.lastGrant = null; return; }
        const row = this.allRows().find(r => r.id === hostId);
        this.lastGrant = {
            hostId: hostId || '',
            host: String(row?.host || row?.name || hostId || ''),
            who: sessionWho(answer.session),
            access: answer.session.access === 'admin' ? 'admin' : ''
        };
    }

    /** Pick a finding by alias (or id) for Use; picking it again lets it go. The pick is the renderer's. */
    selectFinding(aliasOrId) { return this.renderer.selectFinding(aliasOrId); }

    /** Pick a held card by technique id for Use; picking it again lets it go. */
    selectTechnique(id) { return this.renderer.selectTechnique(id); }

    /** Use: the picked card on the picked finding, through `perform`. Resolves like `perform`. */
    useSelected() { return this.renderer.useSelected(); }

    /** A card dropped on a finding (the pointer shortcut): the same pick and the same `perform`. */
    dropCard(cardId, findingAlias) { return this.renderer.dropCard(cardId, findingAlias); }

    /**
     * Where an offer chosen in the renderer goes (the renderer's `ctx.perform`): the core's guarded
     * `perform` for sweep, scan, check, confirm and use; `unplugBox` for unplug; `act` for a row's
     * sign-in, open and look, which are not guarded. Resolves like `perform` for the guarded ones.
     */
    dispatch(offer, echo, { halted = null, mode = null } = {}) {
        const action = offer?.action;
        if (action === 'unplug') return this.unplugBox({ echo });
        // A Hail Mary's own moves carry `halted`; nothing else is started while one runs
        if (this.hail?.running && !halted) return Promise.resolve({ sent: false });
        if (action === 'use') {
            // Run tests first, then runs (view-controls.js runAttack): the typed line is echoed once, on the first request
            this.noteActivity();
            // One press, one command line, naming the attack really run: the typed line, else this offer's
            const said = echo ?? commandFor(offer, this.terminalView()) ?? undefined;
            // While set, Panels keep the Use button busy through the check this press sends
            this.running = offer.ids?.findingId ?? parseUseTarget(offer.target)?.finding ?? null;
            // `halted`: a Hail Mary stopped while the check was out sends no attack after it
            const send = (o, i) => {
                if (i > 0 && (halted?.() || this.sayNeedsSession(offer, mode))) return Promise.resolve({ sent: false, halted: true });
                return this.perform(o, { echo: i === 0 ? said : '', hail: !!halted, mode });
            };
            return runAttack(offer, this.currentOffers(), this.view, send)
                .then((out) => {
                    this.running = null;
                    if (out?.turnedAway && !out.halted) this.sayTurnedAway(offer, out.turnedAway);
                    return out;
                });
        }
        if (OPS_ACTIONS.includes(action)) {
            this.noteActivity();
            return this.perform(offer, { echo, hail: !!halted, mode });
        }
        if (action === 'look-round') return this.lookRound(offer.target);
        if (action === 'read-settings') return this.readSettings(offer.target, offer.ids?.item);
        if (action === 'look-test') return this.lookTest(offer.target, offer.ids?.item);
        const row = this.allRows().find(r => r.id === offer?.target);
        if (!row) return false;
        // Not guarded, so the scene writes these moves into the log itself
        const live = this.gameState?.isActive && this.status === 'ready';
        const done = this.act(row, action);
        // A move that opened nothing leaves no line (as a guarded move the guard turned away leaves none)
        if (live && done) this.logSent(offer, echo);
        if (live) {
            if (action === 'observe' && done) this.logEnded(offer, undefined);
            this.resyncTerminal();
        }
        return done;
    }

    // ----- the runner (hail-runner.js, shared by both views) -----

    /**
     * The friendly view's button: start on this machine, or stop the one running. With the assistant,
     * a press that would spend tokens asks once first (hail-runner.js askPrice); a second press while
     * the question is open does nothing, and a no sends and spends nothing. A yes starts a run that
     * never spends more than the figure asked about, whatever the price has become since.
     */
    hailPress(rowId) {
        if (!this.mayHailMachines()) return;
        // A mail run is still going: say so, and start nothing. A hail run's own Stop stays live
        if (!this.hail?.running && this.mailbox?.mythosBusy()) { this.mailbox.sayBusy(); return; }
        if (this.hail?.running || !this.assistant) { this.startHailPress(rowId); return; }
        if (this._askingPrice) return;
        const price = scenePrice(this, rowId);
        if (!price) { this.startHailPress(rowId); return; }
        this._askingPrice = true;
        Promise.resolve()
            .then(() => askPrice(this.assistant, { machine: machineName(this.allRows().find(r => r.id === rowId)), price }))
            .finally(() => { this._askingPrice = false; })
            .then(yes => {
                if (yes && !this._reported && !this._ending && this.gameState?.isActive && !this.hail?.running) this.startHailPress(rowId, { cap: price.most });
            }, (e) => console.warn('[network-view] the price question failed', e));
    }

    /** The press itself, once any question is answered. `cap` is the most the player agreed to spend. */
    startHailPress(rowId, { cap = null } = {}) {
        // The assistant's button is a cast: the console at that machine, its lines and its spend.
        // The player's saved choice of view is left as it is (pressSkin remembers; this does not)
        if (this.assistant && !this.hail?.running && this.mounted === 'gui' && this.canSwitch('cli') && this.status === 'ready') {
            this.openMachine = rowId;
            this.skin = 'cli';
            this.render();
        }
        hailPress(this, rowId, { cap });
    }

    /** No run after this one. The one already out still gets its answer. */
    stopHail() { stopHail(this); }

    /** Forget the line the last run left. */
    hailClear() { hailClear(this); }

    /** Every matching attack on one machine, one at a time, through the Run button's own path. */
    runHail(rowId, opts) { return this.mayHailMachines() ? runHail(this, rowId, opts) : Promise.resolve(null); }

    /** False only for a role whose assistant works on people and not machines. */
    mayHailMachines() {
        const a = this.assistant;
        return !a?.people || worksOnMachines({ ...a, ...roleTokens(a, window.gameScenario, window.gameState?.globalVariables?.player_role) });
    }

    // ----- Mythos reads mail on a held machine (systems/mythos-mailbox.js, loaded where people is on) -----

    loadMailbox() {
        import('../../systems/mythos-mailbox.js').then((m) => {
            if (this._reported) return;
            this.mailbox = m;
            this._onMailRead = () => { this.clearMailLine(); this.redraw(); };
            // Through the scene's own list, so closing it removes the listener
            this.addEventListener(window, 'mythos-mail-read', this._onMailRead);
            this.addEventListener(window, 'mythos-mail-known', this._onMailRead);
            this.redraw();
        }).catch((e) => console.warn('[network-view] the mail reader did not load', e));
    }

    /** Unread mail on a machine the player holds, as far as the page knows; 0 while any Mythos run is on. */
    mailWaitingOn(rowId) {
        const m = this.mailbox;
        const row = m ? this.allRows().find(r => r.id === rowId) : null;
        if (!row?.session || this.hail?.running || this._askingMail || m.mythosBusy()) return 0;
        return m.mailWaiting(rowId);
    }

    /** The row's "can't read the mail there" line goes once it is asked again, or the mail has been read. */
    clearMailLine() { if (this.hail?.mailLine) this.hail = null; }

    /** The row's "Read its mail": mythos-mailbox.js offerMail, the same as the cast at it. */
    readMail(rowId) {
        const m = this.mailbox;
        if (!m || this._askingMail || !this.mailWaitingOn(rowId)) return;
        this._askingMail = true;
        this.clearMailLine();
        this.redraw();
        Promise.resolve()
            .then(() => m.offerMail({ host: rowId }, machineName(this.allRows().find(r => r.id === rowId)), { onDone: () => this.redraw() }))
            .then((got) => {
                // Refused or no answer: offerMail says nothing, so the row does
                if (got !== 'none' || this._reported || this.hail?.running) return;
                this.hail = { rowId, running: false, stopped: false, tried: 0, total: 0, name: '', mailLine: true, message: fillLine('mailUnread', { name: this.assistant.name }) };
            })
            .catch((e) => console.warn('[network-view] the mail offer failed', e))
            .finally(() => { this._askingMail = false; this.redraw(); });
    }

    /** A cast from the room (params.castTarget): once, when the view first loads, at that machine. */
    startCast() {
        const target = this.castTarget;
        if (!target || this._castStarted || !this.assistant) return;
        this._castStarted = true;
        this.openMachine = target;
        if (this.mounted === 'gui') this.renderer.chosen = target;
        this.castOthers = Array.isArray(this.params?.castOthers) ? this.params.castOthers : [];
        this.castCap = Number.isFinite(this.params?.castCap) ? this.params.castCap : null;
        this.castRun = this.runHail(target, { cap: this.castCap }).then(why => { if (why === 'absent') this.castOnNext(target); return why; });
    }

    /** The machine was not behind this link: the cast goes on at the next one the player holds. */
    castOnNext(target) {
        const [footholdId, ...others] = this.castOthers;
        if (!footholdId || this._reported || this._ending || !this.gameState?.isActive) return;
        queueCast({ footholdId, hostId: target, others, cap: this.castCap });
        // The next view replaces this one on its own new trip: this one's cleanup must not end it
        this.exitReason = 'handover';
        window.networkLinks?.open?.(footholdId);
        queueCast(null);
        this.handedOver();
    }

    /**
     * A Console `run` whose check has just shown that the attack runs inside a session, with no SESSION set: says so as
     * `run` does when that is known beforehand, and the attack is not sent. `mode` is the Console's own (none in Panels).
     */
    sayNeedsSession(offer, mode) {
        const said = sessionNowNeeded(this.terminalView(), mode, offer);
        const log = said ? this.opsLog(true) : null;
        if (!log) return false;
        said.forEach((text, i) => appendLine(log, [{ text, cls: i ? 'note' : 'bad' }]));
        this.resyncTerminal();
        return true;
    }

    /** A Run the guard turned away (no request for the attack went out): said in the log and on the screen, with what to do. */
    sayTurnedAway(offer, when) {
        if (!this.gameState?.isActive || this._reported || this._ending) return;
        const use = parseUseTarget(offer.target);
        const finding = findFinding(this.view, use?.finding)?.finding;
        const alias = finding?.alias ?? 'the finding';
        const busy = [...this.pending].some(k => k.startsWith('confirm') || k.startsWith('use'));
        // A second press while this Run's own attack is out needs no line
        if (this.pending.has(pendingKey('use', offer.target))) return;
        let text;
        if (!finding) text = 'The attack did not run: that finding is no longer listed. Scan the machine again.';
        else if (!techniqueItemId(this.view, use.card)) text = 'The attack did not run: you no longer have it. Pick another attack.';
        else if (busy) text = `Still checking ${this.mounted === 'gui' ? 'a vulnerability' : alias}. Wait for it, then run.`;
        else text = `The attack did not run${when === 'after-check' ? ' after the check' : ''}. Run it again.`;
        const log = this.opsLog(true);
        if (log) appendLine(log, [{ text, cls: 'note' }]);
        this.showNotice(text, this.hostOfOffer(offer));
        this.resyncTerminal();
    }

    /** The host row an ops offer is about: a scan's target, a check's host, a confirm's finding's host. */
    hostOfOffer(offer) {
        if (offer?.action === 'scan') return offer.target;
        if (offer?.action === 'check') return parseCheckTarget(offer.target)?.hostId ?? null;
        if (offer?.action === 'confirm') return findFinding(this.view, offer.target)?.row.id ?? null;
        if (offer?.action === 'use') return findFinding(this.view, parseUseTarget(offer.target)?.finding)?.row.id ?? null;
        return null;
    }

    /** What follows a finished move: the unplug that ends the trip, or the events and the refetch of an ops success. */
    async afterAnswer(offer, answer, offerHostId = null) {
        const { action, target } = offer || {};
        if (action === 'unplug') {
            if (answer?.action === 'unplugged' || answer?.action === 'not_planted') {
                this.exitReason = 'unplugged';
                if (window.MinigameFramework?.currentMinigame === this && !this._ending) this.complete(false);
            }
            return;
        }
        if (!answer || answer.success === false) {
            // A refusal ends the move with no refetch of its own: if it made an earlier move's
            // refetch drop (or is about to drop) its answer, ask again now, not at the next tick (R2 N1)
            if (action === 'use' && typeof answer?.reason === 'string') {
                const t = parseUseTarget(target);
                if (t) this._emit('network_technique_refused', { findingId: t.finding, reason: answer.reason }, t.finding);
            }
            if (OPS_ACTIONS.includes(action) && (this._refetching || this._refetchDropped)) await this.refetchAfterOps();
            return;
        }
        if (action === 'sweep') this._emit('network_swept', { networkId: target }, target);
        else if (action === 'scan') this._emit('network_host_scanned', { hostId: target }, target);
        else if (action === 'check') {
            const t = parseCheckTarget(target);
            if (t) this._emit('network_service_checked', { hostId: t.hostId, service: t.service }, `${t.hostId}.${t.service}`);
            // A finding the knack settled counts as confirmed by hand does (the same event and payload)
            for (const data of (this._knackToAnnounce || []).splice(0)) this._emit('network_finding_confirmed', data, data.findingId);
        } else if (action === 'confirm') {
            this._emit('network_finding_confirmed', { findingId: target, status: answer.finding?.status ?? null }, target);
        } else if (action === 'use') {
            const t = parseUseTarget(target);
            if (t) this._emit('network_technique_used', { findingId: t.finding, techniqueId: t.card, grant: answer.grant ?? null }, t.finding);
            // A session grant hands over to the desktop (the screen it opens replaces this view); a
            // credential grant asks the keyring to refetch, as any change to what it holds does
            if (answer.grant === 'session' && this.handOverSession(t, answer, offerHostId)) return;
            if (answer.grant === 'credential' && answer.keyringChanged === true) {
                try { Promise.resolve(window.keyring?.refresh?.()).catch(() => {}); } catch (e) { console.warn('[network-view] keyring refresh threw', e); }
            }
        }
        // The answer holds what the click needs; the rest of what the move changed arrives by the
        // same GET /network refetch a sign-in or an unplug leads to
        await this.refetchAfterOps();
        if (action === 'use' && answer.grant === 'session') this.renderer.focusWin?.(parseUseTarget(target)?.finding);
    }

    /**
     * A technique session's desktop (plan 5.4): record the session the answer holds. The console then
     * opens the desktop through this view's foothold, as the Open control does; the friendly view
     * waits for its own Open button. True when a screen replaced this view; false when the view stays.
     */
    handOverSession(t, answer, offerHostId = null) {
        const hostId = offerHostId || this.lastGrant?.hostId || findFinding(this.view, t?.finding)?.row.id;
        if (!hostId) return false;
        // A repeat (`already: true`) changes nothing (plan 5.4): a copy already held is not re-recorded,
        // so no sign-out and sign-in fire again; a copy the client lacks (a reload) is still recorded
        const held = answer.already === true && !!window.pcSessions?.remoteViewFoothold?.(hostId);
        if (!held) {
            try { window.pcSessions?.noteTechniqueSession?.(hostId, answer.session, answer.endedPcIds ?? null, answer.tokenExpiredPcIds ?? null, answer.already === true); } catch (e) { console.warn('[network-view] noting the session threw', e); }
        }
        // The friendly view keeps its result box up: the player reads it and presses its Open button
        if (this.renderer.holdsWin?.(t?.finding)) return false;
        // A run (hail-runner.js) that won stays at the console's prompt: the player opens the desktop
        if (this.hail?.running) return false;
        const start = window.openRemoteDesktop;
        if (typeof start !== 'function' || this._reported || this._ending || this.status !== 'ready') return false;
        this.exitReason = 'handover';
        start(hostId, this.footholdId);
        return this.handedOver();
    }

    /** The view's own refetch, run now: after one already on its way has landed, as that one may predate the move. */
    async refetchAfterOps() {
        // A refetch still out was asked before the move (its epoch is old, so it drops its answer);
        // wait for it to end, then ask again
        if (this._refetching && this._refetchDone) await this._refetchDone;
        this._unchanged = 0;
        try { await this.refetch({ sync: false }); } catch (e) { console.warn('[network-view] refetch failed', e); }
    }

    noteUnplug(text) {
        this.unplugNotice = text || '';
        this.renderer.noteChange(this.sceneState(), 'unplug');
    }

    showNotice(text, rowId = null, key = null) {
        this.notice = text;
        this.noticeRowId = rowId;
        // Only a refusal drawn for a control keeps its key; any other line clears it (R1 m6)
        this.noticeKey = text ? key : null;
        this.renderer.noteChange(this.sceneState(), 'notice');
    }

    /** A row's control: sign in, open a held session or a share, or look at a resource. */
    act(row, action) {
        if (!this.gameState.isActive || this.status !== 'ready') return false;
        this.noteActivity();
        const footholdId = this.footholdId;
        this._emit('network_host_opened', { footholdId, hostId: row.id, kind: row.kind || null }, row.id);
        if (action === 'observe') {
            this.showNotice(row.observations || 'Nothing more to see from here.', row.id);
            return true;
        }
        if (row.kind === 'pc') {
            const start = action === 'open' ? window.openRemoteDesktop : window.openRemoteSignIn;
            if (typeof start !== 'function') return false;
            // The view hands over: the screen it opens replaces it, and the trip goes on
            this.exitReason = 'handover';
            const from = action === 'open' && typeof row.session?.route?.from === 'string' ? row.session.route.from : null;
            if (from && typeof window.openFromDesktop === 'function') window.openFromDesktop(row.id, from);
            else if (action === 'open') start(row.id, footholdId);
            else start(row, footholdId);
            return this.handedOver();
        }
        if (row.kind === 'file_share' && row.open !== false && typeof window.startContainerMinigame === 'function') {
            this.exitReason = 'handover';
            window.startContainerMinigame(shareLockable(row, footholdId), null, false, true);
            return this.handedOver();
        }
        return false;
    }

    /**
     * The screen a row opens starts at once and replaces this view, which reports the
     * handover from its cleanup. If nothing replaced it (no framework, a refused start),
     * the view is still open and its own Close must end the trip: reason back to close
     * (review R1 minor 1).
     */
    handedOver() {
        if (window.MinigameFramework?.currentMinigame === this && !this._ending) {
            this.exitReason = 'close';
            return false;
        }
        return true;
    }

    cleanup() {
        this.stopHail();
        this.stopRefetchTimer();
        const open = this.renderer.chosen ?? this.openMachine;
        if (this.exitReason === 'handover' && this.footholdId && open) HANDED_MACHINE.set(this.footholdId, open);
        this.renderer.unmount();
        // The trip goes on through a handover (a sign-in, a share), so its log stays; any other ending closes it
        if (this.exitReason !== 'handover') {
            const key = this.footholdId || this.view?.id;
            if (typeof key === 'string' && key) { dropLog(key); LOG_TRIPS.delete(key); }
        }
        super.cleanup();
        if (this._reported) return;
        this._reported = true;
        this.links()?.landed?.('view', this.exitReason || 'close', {});
    }

    /** The ops facts of a block for getTestState: `swept`, `ops` and the Sweep selector, only what the block carries. */
    blockOpsState(b) {
        if (!b || b.route === 'down' || !isOpsBlock(b)) return {};
        return {
            ...(typeof b.swept === 'boolean' ? { swept: b.swept } : {}),
            ...(b.ops === true ? { ops: true } : {}),
            ...(offersSweep(b) ? { sweep: `[data-network-id="${b.id}"] [data-action="sweep"]` } : {})
        };
    }

    /** The own network's block facts, under `ownNetwork`, when it carries an ops key. */
    ownOpsState() {
        const b = this.ownOpsBlock();
        return b ? { ownNetwork: { id: b.id, ...this.blockOpsState(b) } } : {};
    }

    /**
     * The findings facts of a host row for getTestState: `checks` (service name to the Check
     * selector, only while offered) and `findings` (only when the player holds any), each with
     * its alias, id, service, class, severity, summary (the server's),
     * status, `fixed`, `needs` ({ kind, label, met }), `reason` (a false finding's) and the
     * selector of its Confirm, only while offered.
     */
    findingsState(r, seen = this.terminalView()) {
        const out = {};
        if (offersCheck(r)) {
            const checks = {};
            // In the Terminal one wrapper holds the row's and the service's attributes
            for (const s of rowServices(r)) checks[s.name] = this.mounted === 'cli'
                ? `[data-host-id="${r.id}"][data-service="${s.name}"] [data-action="check"]`
                : `[data-host-id="${r.id}"] [data-service="${s.name}"] [data-action="check"]`;
            if (Object.keys(checks).length) out.checks = checks;
        }
        const findings = rowFindings(r);
        if (findings.length) {
            const masked = (id) => findFinding(seen, id)?.finding ?? null;
            out.findings = findings.map(f => ({
                advisory: advisoryTag(seen, masked(f.id)) || null,
                alias: f.alias ?? null, id: f.id, service: f.service ?? null, class: f.class ?? null,
                severity: f.severity ?? null, summary: shownWords(seen, masked(f.id), findingSummary(f)), status: f.status ?? null,
                fixed: isFixed(f), needs: findingNeeds(f), reason: shownWords(seen, masked(f.id), falseReason(f)) || null,
                // The alias is a select control only while a card is held (drawn above); with none it is a plain chip
                ...(this.mounted === 'gui' && techniqueList(this.view).length ? { select: `[data-host-id="${r.id}"] [data-finding="${f.alias}"] [data-action="select-finding"]` } : {}),
                selected: this.selectedFinding === f.id,
                ...(offersConfirm(r, f) ? { confirm: this.mounted === 'cli'
                    ? `[data-host-id="${r.id}"][data-finding="${f.alias}"] [data-action="confirm"]`
                    : `[data-host-id="${r.id}"] [data-finding="${f.alias}"] [data-action="confirm"]` } : {})
            }));
        }
        return out;
    }

    /** One row of getTestState; a host or device row in an ops block adds `scanned`, `services` and `scan`. */
    rowState(r, block, action, seen) {
        const ops = isOpsBlock(block);
        if (r.kind === 'pc' || r.kind === 'device') {
            return { id: r.id, kind: r.kind, host: r.host || null, name: r.name || null,
                action: r.kind === 'device' ? (r.responding === false ? 'not_responding' : 'none') : action,
                session: r.session ? (r.session.displayName || r.session.username || null) : null,
                ...(accessTag(r.session) ? { access: 'admin' } : {}),
                ...(isTechniqueSession(r.session) ? { bolt: true } : {}),
                selector: `[data-host-id="${r.id}"] [data-action]`,
                ...(ops || r.scanned ? {
                    scanned: r.scanned === true,
                    services: rowServices(r),
                    ...(offersScan(r, block) ? { scan: `[data-host-id="${r.id}"] [data-action="scan"]` } : {}),
                    ...this.findingsState(r, seen)
                } : {}) };
        }
        return { id: r.id, kind: r.kind || null, name: r.name || null, host: r.host || null,
            action: resourceAction(r), selector: `[data-resource-id="${r.id}"] [data-action]` };
    }

    getTestState() {
        // The masked view, once a read: every row's advisory numbers come from it
        const seen = this.terminalView();
        return {
            ...super.getTestState(),
            footholdId: this.footholdId,
            status: this.status,
            network: this.view?.network ? { id: this.view.network.id, name: this.view.network.name } : null,
            title: this.view?.name || null,
            subtitle: this.view ? viewSubtitle(this.view) : '',
            // `status` is the load state (loading, ready, gone, error); the header's status line
            // has its own field (code review R1 m3)
            statusLine: this.view ? this.statusLine() : '',
            moreBelow: !!(this.moreElement && !this.moreElement.hidden),
            responding: this.view?.responding !== false,
            message: this.message,
            notice: this.notice,
            unplug: this.unplugJack ? { jackId: this.unplugJack, selector: '[data-unplug]' } : null,
            // Ops (S1): sent only when there is something to say, so a view with no discovery and no
            // services answers the keys it always did. `pending` lists the keys of requests out.
            ...(this.pending.size ? { pending: [...this.pending] } : {}),
            ...this.ownOpsState(),
            ...this.renderer.testState(),
            ...(this.hasOps() ? { skin: this.mounted } : {}),
            rows: this.rows().map(r => this.rowState(r, this.ownOpsBlock(), hostAction(r), seen)),
            networks: this.networkBlocks().map(b => ({
                id: b.id, name: b.name || null, route: b.route || 'up', via: b.via?.hostId ?? null,
                ...this.blockOpsState(b),
                rows: this.blockRows(b).map(r => this.rowState(r, b, b.route === 'down' ? 'off' : hostAction(r), seen))
            }))
        };
    }
}

/**
 * The skin a view opens in, for a view that has an ops block (the scene falls back to Panels for any
 * other): a press of the switch on this page, `?net_skin=`, the stored pick, the scenario's default.
 */
export function startingSkin() {
    let storage = null;
    try { storage = window.localStorage; } catch (e) { storage = null; }
    return chooseSkin({
        hasOps: true,
        pressed: pressed(),
        urlValue: readUrlValue(window.location?.search),
        stored: readPick(storage),
        scenarioDefault: window.gameScenario?.networkView?.defaultSkin
    });
}

/**
 * Open the view for a held foothold (network-links.js looks this up on window). Starts no
 * trip: network-links.js has one running already.
 */
export function startNetworkViewMinigame(footholdId, { message = null, unplugJack = null } = {}) {
    const framework = window.MinigameFramework;
    if (!framework) {
        console.error('MinigameFramework not available for the network view');
        return null;
    }
    if (!framework.mainGameScene && window.game) framework.init(window.game);
    const name = window.networkLinks?.get?.(footholdId)?.name;
    // A cast from the room (systems/mythos-run.js): the full console at that machine, for this
    // opening only; the player's saved choice of view is left as it is
    const cast = takeCast(footholdId);
    return framework.startMinigame('network-view', null, {
        title: name || 'Network link',
        footholdId,
        message,
        unplugJack,
        skin: cast ? 'cli' : startingSkin(),
        hailMary: window.gameScenario?.networkView?.hailMary === true,
        assistant: window.gameScenario?.networkView?.assistant ?? null,
        learnHint: window.gameScenario?.networkView?.learnHint,
        ...(cast ? { castTarget: cast.hostId, castOthers: cast.others ?? [], castCap: cast.cap ?? null } : {})
    });
}

if (typeof window !== 'undefined') window.startNetworkViewMinigame = startNetworkViewMinigame;
