/**
 * NETWORK VIEW: THE MAP LAYOUT (hack redesign, layout B; DESIGN.md sections 3 and 8, owner's picks 31 Dec)
 * =========================================================================================================
 *
 * The friendly view's look: machines drawn on a network map (grouped by network, joined by lines, each
 * with a small picture, its name and a state badge), a target panel for the chosen machine, and along the
 * bottom a details panel the player can hide, showing the commands this screen runs and their output (the
 * same log the full console keeps, read-only), with a button to open the full console.
 *
 * It extends PanelsRenderer (the presses, picks and focus). Every control carries its hooks
 * (`data-host-id`, `data-service`, `data-finding`, `data-action`, `data-technique`, `data-techniques`), which
 * the scene, the test bridge and the parity runner press.
 * Every machine's panel is in the page; only the chosen one is shown. A press inside a panel chooses that
 * machine. Choosing a machine not yet scanned sends its scan (DESIGN.md s2: "Choose (sends scan)").
 *
 * Nothing here gives the answer away. A finding's kind is drawn only through `findingClassWord` (masked in an
 * ask game); an attack is shown by its name and summary only, never by what it works on, and in an ask game
 * attacks are never marked or ordered by fit until the player asks for a hint. Names from missions or
 * players are escaped text.
 *
 * A weak spot lists the attacks that match it (attack-order.js, from what the page shows): three, then
 * "Show N more", which stays open while that machine is open. The button never stands for a single attack: it
 * takes as much room as the attack it would hide, so that one is listed instead.
 */

import { escapeHtml } from '../../utils/escape-html.js';
import { mapBlocks, rowCompromised } from './compromised-host.js';
import { PanelsRenderer, PENDING_LABELS, sessionHeld } from './network-view-panels.js';
import {
    isOpsBlock, offersSweep, offersScan, rowServices, serviceLine, offersCheck, isHostRow, rowFindings, findFinding,
    techniqueList, isTechniqueSession, useTarget, parseUseTarget, fitsOf, canTryOn, hintMode, workedOn, findingSummary,
    refusalLine, refusalText, useResultText, checkTarget, isFixed, masteryLines, isWrongPick, accessTag
} from './ops-model.js';
import { mountLogPanel } from './terminal-log-panel.js';
import { CONTROLS, hostAction, resourceAction, downState, displayOrder, runPhase } from './view-controls.js';
import { SUCCESS_NEXT, NO_ATTACKS_TEXT } from './attack-words.js';
import { orderedAttacks, kindMatched, kindListed } from './attack-order.js';
import { ofKind } from './attack-fit.js';
import { allHeldTried } from './hail-mary.js';
import { helpText, fillLine, largestCost, canStart, outLine, withTopUps, tokensText, worksOnMachines } from './mythos.js';
import { owesLooking, seenMachine, runPrice, whatLeft, lookedAt, machineName } from './hail-runner.js';
import { NONE_FIT_TEXT } from './attack-words.js';
import { shownWords } from './advisory-tag.js';
import { glanceText, STALE_TEXT, HINT_BUTTON_TEXT, HINT_NONE_TEXT, HINT_MISSING_TEXT, FITS_THIS_TEXT, HINT_MARK_TEXT, SWEEP_HINT_TEXT, OWN_HEADING, sessionKeptText } from './view-texts.js';

const WIFI_ICON = '/break_escape/assets/icons/wifi.png';

/** Where the details panel's open or closed state is kept between views. */
export const DETAILS_KEY = 'breakEscape.networkView.detailsOpen';

/** The map layout's own button words (the offers keep their labels; the Terminal its verbs). */
export const MAP_LABELS = Object.freeze({
    sweep: 'Find machines',
    scan: 'Scan',
    check: 'Look for vulnerabilities',
    confirm: 'Test',
    use: 'Run'
});

export const MAP_TEXT = Object.freeze({
    mapHeading: 'Network map',
    chooseHint: 'Choose a machine on the map.',
    nothingListening: 'Scanned. Nothing on it is listening.',
    back: 'Back to map',
    services: 'Services',
    attacks: 'Attacks that match',
    attacksForService: 'Attacks for this service',
    attacksForMachine: 'Attacks for this machine',
    dropFalse: 'That vulnerability is false, so there is nothing to run against it.',
    dropFixed: 'That vulnerability is already fixed, so there is nothing to run against it.',
    dropWorked: 'That vulnerability has already been worked. Pick another one.',
    more: (n) => `Show ${n} more`,
    noMatch: 'None of your attacks match this vulnerability.',
    pickAttack: 'Pick an attack under a vulnerability, then Run.',
    testing: 'Testing...',
    running: 'Running...',
    showDetails: 'Commands \u25b2',
    hideDetails: 'Commands \u25bc',
    detailsTitle: 'Commands this screen runs',
    closeDetails: 'Close commands',
    lookAgain: 'Look again',
    fullConsole: 'Open the full console',
    noItem: 'Not in your bag right now.',
    hail: 'Hail Mary',
    hailStop: 'Stop',
    hailStopping: 'Stopping...',
    hailHelp: 'Tries every attack that matches this machine, one after another. Fast, and loud.',
    hailNone: 'No attack you have is ready for this machine.',
    hailTrying: (i, n, name) => `Trying ${i} of ${n}: ${name}`,
    worked: 'Worked',
    failed: 'Did not work',
    // A Run whose check found the finding false: the finding's own status word, not an attack that failed
    falseFound: 'False positive',
    through: (host) => `through ${host}`
});

/** A machine's badge on the map: its word and its state key. */
export const BADGES = Object.freeze({
    new: 'New',
    scanned: 'Scanned',
    weak: 'Vulnerable',
    in: 'Compromised',
    signin: 'Sign-in found',
    off: 'Off'
});

/** The word on a compromised machine's badge once the session held there is an administrator's. */
export const ADMIN_BADGE = 'Admin';

/** How long the bolts flicker when a machine is first compromised (the CSS animation's length). */
export const ZAP_MS = 500;

/** How often a flicker still owed is looked for on screen. */
const ZAP_LOOK_MS = 200;

/** After the player moves the map, how long it is left where they put it. */
export const MAP_HELD_MS = 3000;

// What the player has seen of each machine, kept while the game page is open, so a screen opened again
// knows: 'no' (not compromised), 'owed' (compromised, its flicker not yet seen) or 'seen'
const OWNED = new WeakMap();
function ownedMemory() {
    const game = typeof window !== 'undefined' ? window.gameState : null;
    if (!game || typeof game !== 'object') return new Map();
    if (!OWNED.has(game)) OWNED.set(game, new Map());
    return OWNED.get(game);
}

/** Whether the player can see this picture now: not scrolled out of its column, hidden or covered. */
function onScreen(el) {
    const doc = el.ownerDocument;
    if (doc.hidden) return false;
    // No layout to ask (a test DOM): everything drawn counts
    if (typeof doc.elementFromPoint !== 'function') return true;
    const at = el.getBoundingClientRect();
    if (!at.width || !at.height) return false;
    return [0.25, 0.75].every(k => el.contains(doc.elementFromPoint(at.left + at.width / 2, at.top + at.height * k)));
}

/** Scanned, and the server listed no service on it. */
const nothingListening = (row) => row.scanned === true && Array.isArray(row.services) && !row.services.length;

/** Nothing has worked on it, or what it gave was a session that has since gone. */
function stillOpen(view, row, f, workedBy) {
    const w = workedOn(view, f, workedBy);
    return !w || (w.grant === 'session' && !sessionHeld(row, f, w));
}

/** The badge key of a row, from what the view says about it. */
export function badgeOf(row, block, workedBy = null, view = null) {
    if (!row) return null;
    if (downState(row).down) return 'off';
    // Compromised: the one rule the room's marks use too (compromised-host.js)
    if (rowCompromised(row, view, workedBy)) return 'in';
    const findings = rowFindings(row);
    const wins = findings.map(f => workedOn(view, f, workedBy)).filter(Boolean);
    // A saved sign-in on its own is not yet a way in
    if (wins.some(w => w.grant === 'credential')) return 'signin';
    if (findings.some(f => f.status !== 'false' && !isFixed(f) && stillOpen(view, row, f, workedBy))) return 'weak';
    if (rowServices(row).length || wins.length || nothingListening(row)) return 'scanned';
    if (block && isOpsBlock(block) && offersScan(row, block)) return 'new';
    return null;
}

/**
 * Whether the assistant is offered on a machine, as `{ offer, left }`, from the one rule
 * (hail-runner.js whatLeft): not offered when a session is held there or nothing is left (all known,
 * every service looked at by anyone, nothing open with an attack held), whoever won what. This gives
 * the glow, the panel's button and the tap's reply. A Compromised machine that is offered says what
 * is left: `{ open: n }` confirmed vulnerabilities still open with an attack held, else `{ unknown }`
 * ('scan', 'service' or 'untested'). `seen` is seenMachine's masked `{ view, row }`, so only what the
 * player's screen shows is counted.
 */
export function mythosOffer(settings, view, row, seen, { workedBy = null, kindShown = null } = {}) {
    if (!settings || !row) return { offer: true, left: null };
    const now = whatLeft(settings, seen?.view || view, seen?.row || row, { workedBy, kindShown });
    // Held: offered only for a mistake the player has found there (mythos-step-up.js)
    // A find with no attack held for it: no offer, and `noAttack` for the words that say why; `needsTest`
    // where a cast says it needs a tested one
    if (row.session) return now.state === 'stepup' ? { offer: true, left: { stepUp: machineName(row) } } : { offer: false, left: null, ...(now.noAttack ? { noAttack: true } : {}), ...(now.needsTest ? { needsTest: true } : {}) };
    if (now.state === 'session' || now.state === 'nothing') return { offer: false, left: null };
    // Waiting on a need: as nothing left, with the need for the tap's reply
    if (now.state === 'waits') return { offer: false, left: null, waits: now.need };
    if (badgeOf(row, null, workedBy, view) !== 'in') return { offer: true, left: null };
    return { offer: true, left: now.open ? { open: now.open } : { unknown: now.unknown || 'untested' } };
}

const LEFT_KEYS = Object.freeze({ scan: 'leftScan', service: 'leftService', untested: 'leftUntested' });

/** The line for what is left on a Compromised machine (mythosOffer's `left`), or ''. */
export function offerLeftLine(left) {
    if (!left) return '';
    if (left.stepUp) return fillLine('stepUp', { machine: left.stepUp });
    if (left.unknown) return LEFT_KEYS[left.unknown] ? fillLine(LEFT_KEYS[left.unknown], {}) : '';
    return fillLine(left.open === 1 ? 'leftOne' : 'leftMany', { count: left.open });
}

/**
 * The next step for the chosen machine, in plain words. Never names an attack or a finding's kind.
 * `checked(service)` says whether that service has been looked at.
 */
export function nextStep(view, row, block, { checked = () => false, workedBy = null } = {}) {
    if (!row) return MAP_TEXT.chooseHint;
    const name = row.kind === 'pc' ? (row.host || row.name || row.id) : (row.name || row.id);
    const ds = downState(row);
    if (ds.down) return ds.reason ? `${ds.reason}. Try another machine.` : 'It is not answering. Try another machine.';
    if (row.kind !== 'pc' && row.kind !== 'device') {
        const act = resourceAction(row);
        if (act === 'open') return `Next: open ${name}.`;
        if (act === 'locked') return 'Needs an account with access. It opens from that account\u2019s desktop.';
        return `Next: look at ${name}.`;
    }
    const findings = rowFindings(row);
    // Signed in where looking round is offered: the look and what it found come before a scan from outside
    const look = view?.looks?.[row.id];
    const inside = look && (!look.done || look.unread?.length || findings.some(f => f.local === true && f.status !== 'false'));
    if (!inside && block && isOpsBlock(block) && offersScan(row, block)) return `Next: scan ${name} to see what it runs.`;
    const worked = findings.find(f => workedOn(view, f, workedBy));
    if (row.kind === 'pc' && hostAction(row) === 'sign-in' && badgeOf(row, block, workedBy, view) === 'signin') {
        return 'Next: you have a sign-in to use here, so press Sign in.';
    }
    if (row.kind === 'pc' && hostAction(row) === 'open' && (worked || isTechniqueSession(row.session))) {
        // A settings file that has been read gave a sign-in, not access: the session held is still the ordinary one
        const ordinary = !isTechniqueSession(row.session) && row.session?.access !== 'admin';
        if (ordinary && findings.some(f => f.local === true && Array.isArray(f.lines) && workedOn(view, f, workedBy))) {
            return 'Next: the file holds an admin sign-in. Use it on this machine.';
        }
        return 'Next: you are in. Press Open to look around.';
    }
    const open = findings.filter(f => f.status !== 'false' && !isFixed(f) && stillOpen(view, row, f, workedBy));
    // Compromised already. The view doesn't know what an open one leads to, so this calls it neither needed nor optional
    if (open.length && worked) return 'Next: try what is still open here, or choose another machine.';
    // A mistake on the machine itself: the goal, not the steps (the steps are on the finding)
    if (open.length && techniqueList(view).length && open.every(f => f.local === true) && row.session?.access !== 'admin') {
        return `Next: become the administrator of ${name}.`;
    }
    if (open.length && techniqueList(view).length) return 'Next: read about the vulnerability, pick the attack that matches it, then Run.';
    if (open.length) return 'Next: you have no attacks yet. Find one, then come back.';
    const unlooked = offersCheck(row) ? rowServices(row).find(s => !checked(s.name) && !rowFindings(row, s.name).length) : null;
    if (unlooked) return `Next: look for vulnerabilities on ${unlooked.label || unlooked.name}.`;
    if (row.kind === 'pc' && hostAction(row) === 'open') {
        // `looks` holds the rows that draw "Look round" (only a mission with looking round has it)
        if (look?.unread?.length) return 'Next: read the settings file, or press Open to use this machine.';
        if (look && !look.done) return 'Next: press Look round to check this machine, or Open to use it.';
        return 'Next: open the session to look around.';
    }
    if (nothingListening(row)) return MAP_TEXT.nothingListening;
    if (row.kind === 'pc' && hostAction(row) === 'sign-in') return 'Next: sign in, if you have an account for it.';
    return 'Nothing more to do here. Choose another machine.';
}

const plain = (list) => (Array.isArray(list) ? list : []).filter(r => r && typeof r === 'object' && r.id);

export { mapBlocks }; // the networks of a view, in drawing order (compromised-host.js)

function readDetailsOpen() {
    try { return window.localStorage?.getItem(DETAILS_KEY) === 'open'; } catch (e) { return false; }
}

function writeDetailsOpen(open) {
    try { window.localStorage?.setItem(DETAILS_KEY, open ? 'open' : 'closed'); } catch (e) { /* private mode: kept for this view only */ }
}

/** A press on a new win's Open button is ignored for this long (a double press on Run). */
export const WIN_PRESS_MS = 600;

/** The phone sizes of network-view-map.css: keep the two the same. */
const PHONE_QUERY = '(max-width: 600px) and (min-height: 500.02px), (orientation: landscape) and (max-height: 460px)';

export class MapRenderer extends PanelsRenderer {
    constructor(kinds) {
        super(kinds);
        this.layout = 'map';
        // The machine whose panel shows (a row id), and whether the panel is slid over the map on a phone
        this.chosen = null;
        this.panelOpen = false;
        // What a Run left under each finding (finding id -> { ok, lines }), kept until the next Run on it
        this.results = new Map();
        // Ask mode: the fits the player asked for and the attacks held then, by finding id (read with askedFits)
        this.hintFitsBy = new Map();
        this.hintAsking = new Set();
        // A hint that got no reply, by finding id: said by the attacks until it is asked again
        this.hintError = new Map();
        // Weak spots whose full list the player opened, cleared when another machine is opened
        this.moreOpen = new Set();
        this.moreHost = null;
        this.wonAt = 0;
        this.lastResultId = null;
        this.detailsOpen = readDetailsOpen();
        this.details = null;
        this.logPanel = null;
        this.logPanelKey = null;
        // Row id -> what the player has seen of it (see OWNED), and when its flicker started here
        this.owned = ownedMemory();
        this.zappedAt = new Map();
        this.zapTimer = null;
        // The networks already drawn (null before the first view), the new ones still to be shown, and when the player last moved the map
        this.netsSeen = null;
        this.netsOwed = new Set();
        this.mapMovedAt = -Infinity;
    }

    mount(root, ctx) {
        super.mount(root, ctx);
        if (!root) return;
        root.classList?.add('nv-game');
        this.live = this.buildLive('nv-said');
        // A held Enter repeats: the second would land on the Stop that has just taken the focus
        // A phone puts "Look round" straight under Open: drawn again when a turn of the phone changes that
        this._phone = root?.ownerDocument?.defaultView?.matchMedia?.(PHONE_QUERY) || null;
        if (this._phone?.addEventListener) this._on(this._phone, 'change', () => this.redraw());
        this._on(root, 'keydown', (e) => { if (e.repeat && e.target?.closest?.('[data-hail]')) e.preventDefault?.(); });
        // Passive: watching the map move never slows the scrolling
        const moved = (e) => { if (e.target?.closest?.('.nv-map')) this.mapMovedAt = Date.now(); };
        for (const type of ['wheel', 'touchmove', 'keydown']) {
            root.addEventListener(type, moved, { passive: type !== 'keydown' });
            this._listeners.push([root, type, moved]);
        }
        // The map scrolling while it is pressed is a drag of its scrollbar (a redraw scrolls it too, with nothing pressed).
        // A scrollbar may send no release, so a move with no button down counts as one
        this.mapPressed = false;
        this._on(root, 'pointerdown', (e) => { this.mapPressed = !!e.target?.closest?.('.nv-map'); moved(e); });
        for (const type of ['pointerup', 'pointercancel']) this._on(root, type, () => { this.mapPressed = false; });
        this._on(root, 'pointermove', (e) => { if (!e.buttons) this.mapPressed = false; });
        this.mapScrolled = (e) => { if (this.mapPressed) moved(e); };
        this.scrollRoot = root;
        root.addEventListener('scroll', this.mapScrolled, { capture: true, passive: true });
        this.buildDetails();
    }

    lookFirst() {
        return this._phone?.matches === true;
    }

    unmount() {
        clearTimeout(this.zapTimer);
        this.zapTimer = null;
        this.scrollRoot?.removeEventListener?.('scroll', this.mapScrolled, true);
        this.scrollRoot = null;
        this.hailLive?.remove?.();
        this.hailLive = null;
        this.live?.remove?.();
        this.live = null;
        this.game?.classList?.remove('nv-game');
        this.closeLog();
        if (this.details?.parentNode) this.details.parentNode.removeChild(this.details);
        this.details = null;
        this.titleUnplug?.remove?.();
        this.titleUnplug = null;
        super.unmount();
    }

    // -----------------------------------------------------------------------------------------
    // Presses
    // -----------------------------------------------------------------------------------------

    _onClick(e) {
        const game = this.game;
        const t = e.target;
        const node = t?.closest?.('[data-choose]');
        if (node && game.contains(node)) {
            e.preventDefault?.();
            this.choose(node.dataset.choose, { press: true });
            return;
        }
        if (t?.closest?.('[data-back]') && game.contains(t.closest('[data-back]'))) {
            e.preventDefault?.();
            this.back();
            return;
        }
        // On a sideways phone the panel shows without being chosen: using it keeps it on screen if the phone is turned upright
        const used = t?.closest?.('[data-panel-host]');
        if (used && this._phone?.matches && !this.panelOpen && used.dataset.panelHost === this.chosen && game.contains(used)) {
            this.panelOpen = true;
            const layout = game.querySelector?.('.nv-layout');
            if (layout) layout.dataset.panelOpen = 'true';
        }
        const shut = t?.closest?.('[data-assistant-help-close]');
        if (shut && game.contains(shut)) {
            e.preventDefault?.();
            this.closeAssistantHelp();
            return;
        }
        const about = t?.closest?.('[data-assistant-help]');
        if (about && game.contains(about)) {
            e.preventDefault?.();
            if (this._assistantHelpOpen) return void this.closeAssistantHelp();
            this._assistantHelpOpen = true;
            this.fillAssistant();
            // Focus goes into the help beside the "?" pressed
            about.closest?.('.nv-runbar')?.querySelector?.('[data-assistant-about-box]')?.focus?.();
            return;
        }
        const hail = t?.closest?.('[data-hail]');
        if (hail && game.contains(hail)) {
            e.preventDefault?.();
            // The second half of a double press must not stop what the first started
            if (!(e.detail > 1)) this.ctx?.hailPress?.(hail.closest('[data-panel-host]')?.dataset.panelHost);
            return;
        }
        const mail = t?.closest?.('[data-mythos-mail]');
        if (mail && game.contains(mail)) {
            e.preventDefault?.();
            if (!(e.detail > 1)) this.ctx?.readMail?.(mail.closest('[data-panel-host]')?.dataset.panelHost);
            return;
        }
        const more = t?.closest?.('[data-more]');
        if (more && game.contains(more)) {
            e.preventDefault?.();
            this.showMore(more.closest('[data-finding]')?.dataset.finding);
            return;
        }
        const hint = t?.closest?.('[data-hint]');
        if (hint && game.contains(hint)) {
            e.preventDefault?.();
            this.askHintFor(hint.closest('[data-finding]')?.dataset.finding);
            return;
        }
        // The second half of a double press on Run must not go through the box that has just appeared
        const opens = t?.closest?.('.nv-result-open');
        if (opens && game.contains(opens) && (e.detail > 1 || Date.now() - this.wonAt < WIN_PRESS_MS)) {
            e.preventDefault?.();
            return;
        }
        // Any press inside a machine's panel chooses that machine (a scripted press on a hidden panel shows it)
        const panel = t?.closest?.('[data-panel-host]');
        if (panel && game.contains(panel) && panel.dataset.panelHost !== this.chosen) {
            this.chosen = panel.dataset.panelHost;
            this.panelOpen = true;
        }
        const btn = t?.closest?.('[data-action]');
        if (btn && game.contains(btn) && btn.dataset.action === 'select-technique') {
            e.preventDefault?.();
            const alias = btn.closest('[data-finding]')?.dataset.finding;
            const card = btn.closest('[data-technique]')?.dataset.technique;
            // Pressing the picked attack again lets it go
            const hit = alias ? findFinding(this.view, alias) : null;
            if (hit && this.selectedFinding === hit.finding.id && this.selectedTechnique === card) {
                this.selectedTechnique = null;
                this.redraw();
                return;
            }
            this.pickAttack(card, alias);
            return;
        }
        // A sweep that finds machines: the first one found is chosen when its answer comes back
        super._onClick(e);
    }

    /** Choose a machine: its panel shows; on a phone it slides over the map. A press on one not scanned scans it. */
    choose(rowId, { press = false } = {}) {
        if (this.hailRunning()) return false;
        if (rowId !== this.chosen) this.ctx?.hailClear?.();
        const hit = this.rowOf(rowId);
        if (!hit) return false;
        this.chosen = hit.row.id;
        this.panelOpen = true;
        this._pendingStep = null;
        // The line a dropped card left is about the machine it was dropped on
        if (this.dropNote && this.dropNote.rowId !== this.chosen) {
            if (this.scene?.notice === this.dropNote.text) this.ctx?.say?.(null);
            this.dropNote = null;
        }
        this.redraw();
        if (press && offersScan(hit.row, hit.block) && !this.isPending('scan', hit.row.id)) {
            this._send(this.offerFor('scan', hit.row.id));
        }
        this.focusPanel();
        return true;
    }

    back() {
        if (this.hailRunning()) return;
        this.panelOpen = false;
        const id = this.chosen;
        this.redraw();
        const node = [...(this.game?.querySelectorAll?.('[data-choose]') || [])].find(b => b.dataset.choose === id);
        node?.focus?.();
    }

    focusPanel() {
        const panel = this.panelElement(this.chosen);
        const first = panel?.querySelector?.('[data-back]:not([hidden]), .nv-panel-title');
        if (first && typeof first.focus === 'function') first.focus();
    }

    panelElement(rowId) {
        return [...(this.game?.querySelectorAll?.('[data-panel-host]') || [])].find(p => p.dataset.panelHost === rowId) || null;
    }

    /** An attack picked under a finding picks that finding too (one Run sends both). */
    pickAttack(cardId, alias) {
        if (this.hailRunning()) return false;
        this.ctx?.hailClear?.();
        if (!techniqueList(this.view).some(t => t.id === cardId)) return false;
        const hit = alias ? findFinding(this.view, alias) : null;
        if (hit) {
            this.selectedFinding = hit.finding.id;
            this.chosen = hit.row.id;
            this.selectedTechnique = cardId;
            this.panelOpen = true;
        } else {
            this.selectedTechnique = this.selectedTechnique === cardId ? null : cardId;
        }
        this.redraw();
        if (hit) this.showPicked(hit.finding.alias, cardId);
        return true;
    }

    /** Picking a finding (its alias chip) chooses its machine and keeps the attack picked. */
    selectFinding(aliasOrId) {
        const hit = findFinding(this.view, aliasOrId);
        if (!hit) return false;
        this.chosen = hit.row.id;
        this.panelOpen = true;
        return super.selectFinding(aliasOrId);
    }

    /** "Show N more": the rest of a weak spot's matching attacks, in place. */
    showMore(alias) {
        const hit = findFinding(this.view, alias);
        if (!hit) return false;
        if (this.chosen !== hit.row.id) { this.chosen = hit.row.id; this.panelOpen = true; }
        const before = this.listedAttacks(hit.row, hit.finding).more;
        this.moreHost = hit.row.id;
        this.moreOpen.add(hit.finding.id);
        this.redraw();
        // The button has gone: focus the first attack it opened
        const el = this.findingElement(alias);
        [...(el?.querySelectorAll?.('.nv-attack-pick:not([disabled])') || [])]
            .find(b => before.includes(b.closest('[data-technique]')?.dataset.technique))?.focus?.();
        return true;
    }

    hailRunning() { return this.scene?.hail?.running === true; }

    /** A drag does nothing while a Hail Mary runs: no pick, no request. */
    _onDragStart(e) {
        if (this.hailRunning()) { e.preventDefault?.(); return; }
        super._onDragStart(e);
    }

    async dropCard(cardId, findingAlias) {
        if (this.hailRunning()) return { sent: false };
        // A false, fixed or worked finding has no attacks to pick, so no Run: a drop says what Run does there
        const hit = findFinding(this.view, findingAlias);
        if (hit && !this.offersAttacks(hit.row, hit.finding)) {
            const why = hit.finding.status === 'false' ? MAP_TEXT.dropFalse : isFixed(hit.finding) ? MAP_TEXT.dropFixed
                : workedOn(this.view, hit.finding, this.scene?.workedBy) ? MAP_TEXT.dropWorked : MAP_TEXT.pickAttack;
            this.dropNote = { rowId: hit.row.id, text: why };
            this.ctx?.say?.(why);
            return { sent: false };
        }
        return super.dropCard(cardId, findingAlias);
    }

    /** Whether every held attack listed for this finding has been tried on it without fitting. */
    allTried(row, f) {
        return allHeldTried(this.view, row, f, this.scene?.failed, this.scene?.kindShown);
    }

    /** The status a screen reader hears: outside the redrawn markup, so it is always on the page. */
    buildHailLive() {
        if (this.hailLive || !this.scene?.assistant) return;
        this.hailLive = this.buildLive('nv-hail-live');
    }

    buildLive(name) {
        const host = this.frame && this.frame !== this.game ? this.frame : this.game?.parentNode;
        if (!host) return null;
        const live = (host.ownerDocument || document).createElement('div');
        live.className = `nv-sr-only ${name}`;
        live.setAttribute('aria-live', 'polite');
        host.appendChild(live);
        return live;
    }

    /**
     * The result box, the next-step line and the notice are drawn afresh each time, so a screen reader
     * would miss them: what changed in any of them is written into one region that stays on the page.
     */
    announce() {
        if (!this.live) return;
        const panel = this.panelElement(this.chosen);
        const box = this.findingElement(findFinding(this.view, this.lastResultId)?.finding.alias)?.querySelector?.('.nv-result');
        const text = (el) => (el ? [...(el.children.length ? el.children : [el])].map(c => c.textContent.trim()).filter(Boolean).join(' ') : '');
        const now = {
            result: text(box),
            next: text(panel?.querySelector?.('.nv-next')),
            notice: text(this.game?.querySelector?.('.network-view-notice'))
        };
        const said = this._said;
        this._said = now;
        if (!said) return;
        const news = Object.keys(now).filter(k => now[k] && now[k] !== said[k]).map(k => now[k]).join(' ');
        // The same words again (the same attack failing twice) need a change to be heard
        if (news) this.live.textContent = this.live.textContent === news ? `${news}\u00a0` : news;
    }

    hailStatus(h) {
        if (!h) return '';
        return h.running ? MAP_TEXT.hailTrying(h.tried, h.total, h.name) : h.message;
    }

    /** A redraw keeps the focus on Stop while a Hail Mary runs, and on the button it leaves behind. */
    render(view, offers, scene) {
        const onHail = () => typeof document !== 'undefined' && !!document.activeElement?.hasAttribute?.('data-hail');
        const had = onHail();
        const wasRunning = this._hailWasRunning === true;
        super.render(view, offers, scene);
        const running = this.hailRunning();
        this._hailWasRunning = running;
        this.buildHailLive();
        if (this.hailLive) {
            const text = this.hailStatus(this.scene?.hail);
            if (this.hailLive.textContent !== text) this.hailLive.textContent = text;
        }
        const ae = typeof document !== 'undefined' ? document.activeElement : null;
        // Focus on Unplug, the switch or X is the player's own: left there
        const lost = !ae || ae === document.body || !!this.game?.contains?.(ae);
        if (had || (running && (!wasRunning || lost))) this.panelElement(this.chosen)?.querySelector?.('[data-hail]')?.focus?.();
        this.announce();
    }

    /**
     * The assistant's parts of a machine's Run bar, when the mission sets one (`networkView.assistant`):
     * its button, the tokens left, the most this machine can cost and a "?" help. The mission's
     * words (the name) and the assistant's lines go in through textContent (fillAssistant).
     */
    hailParts(row, offered) {
        const none = { button: '', lines: '' };
        const a = this.scene?.assistant;
        if (!a) return none;
        // A role whose assistant works on people only: why there is no button, where it would be
        if (!worksOnMachines(a)) return offered ? { button: '', lines: `<span class="nv-hail-status">${escapeHtml(fillLine('onlyPeople', { name: a.name }))}</span>` } : none;
        let h = this.scene.hail?.rowId === row.id ? this.scene.hail : null;
        const running = h?.running === true;
        // The assistant counts only what the player's screen shows: the masked view, and its row
        const seen = offered ? seenMachine(this.ctx?.maskedView?.() || this.view, row.id, this.scene.kindShown) : null;
        // A machine already taken is not offered; one Compromised with something left says what
        const offer = offered && !running ? mythosOffer(a, this.view, row, seen, { workedBy: this.scene.workedBy, kindShown: this.scene.kindShown }) : null;
        // A cast's "I need one you've tested" goes once the player has tested one
        if (h?.needsTest && offer && !offer.needsTest) h = null;
        // Held, with a mistake found there and no attack for it: why there is no button, where it would be
        const noAttack = offer?.noAttack === true ? fillLine('alreadyNoAttack', { machine: machineName(row) }) : '';
        if (offer && !offer.offer) offered = false;
        const owes = owesLooking(a, row.id, seen?.row || row, seen?.view || this.view, { workedBy: this.scene.workedBy, kindShown: this.scene.kindShown });
        const paid = canStart(a.tokens, { looking: owes });
        // The figure is the question's own (runPrice), shown only when it is below the balance
        const price = offered && !running && seen ? runPrice(a, seen.view, seen.row, row.id, { workedBy: this.scene.workedBy, kindShown: this.scene.kindShown }) : null;
        const most = price && price.most < price.left ? price.most : '';
        // The assistant does the looking itself, so any live machine can be handed to it
        const ready = running || (offered && paid);
        const status = h ? this.hailStatus(h) : (offered && !paid ? outLine(a, { left: a.tokens, need: largestCost(1, { started: !owes }) }) : (offered ? offerLeftLine(offer?.left) : noAttack));
        const helpId = `nv-hail-help-${this._panelSeq}`;
        const lines = (status ? `<span class="nv-hail-status"${h ? ' data-hail-result' : ''}>${escapeHtml(status)}</span>` : '')
            + (offered && !running ? `<span class="nv-hail-help" id="${helpId}">${escapeHtml(MAP_TEXT.hailHelp)}</span>` : '')
            + (offered || running ? `<span class="nv-hail-meter" data-assistant-meter="${most}"></span>`
                + `<button type="button" class="nv-hail-what" data-assistant-help aria-expanded="false" aria-controls="${helpId}-about">?</button>`
                // The help opens over the attack list, with its own X (Esc closes it too, and only it)
                + `<div class="nv-hail-about-box" id="${helpId}-about" data-assistant-about-box role="region" tabindex="-1" hidden>`
                + '<span class="nv-hail-about" data-assistant-about hidden></span>'
                + '<button type="button" class="nv-hail-about-close" data-assistant-help-close aria-label="Close help">&times;</button></div>' : '');
        // "Read its mail": a held machine with unread mail, whether or not there is anything left to attack.
        // The scene counts 0 while a run is on, and hands no count at all with people off (fillAssistant labels it)
        const mail = !running && this.ctx?.mailWaiting?.(row.id) > 0
            ? '<button type="button" class="minigame-button network-row-action nv-hail" data-mythos-mail data-assistant-mail></button>' : '';
        if (!offered && !running) return { button: mail, lines };
        const label = !running ? '' : h.stopped ? MAP_TEXT.hailStopping : MAP_TEXT.hailStop;
        const button = `<button type="button" class="minigame-button network-row-action nv-hail" data-hail${running ? '' : ` data-assistant-name aria-describedby="${helpId}" title="${escapeHtml(MAP_TEXT.hailHelp)}"`}`
            + `${ready ? '' : ' disabled'}>${escapeHtml(label)}</button>`;
        return { button: mail + button, lines };
    }

    /** The assistant's words, put in through textContent: its name on the button, the tokens, the help. */
    fillAssistant() {
        const a = this.scene?.assistant;
        if (!a || !this.game?.querySelectorAll) return;
        const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };
        this.game.querySelectorAll('[data-assistant-name]').forEach(el => set(el, a.name));
        this.game.querySelectorAll('[data-assistant-mail]').forEach(el => set(el, `${a.name}: Read its mail`));
        this.game.querySelectorAll('[data-assistant-meter]').forEach(el => {
            const most = Number(el.getAttribute('data-assistant-meter') || NaN);
            const left = tokensText(a.tokens);
            set(el, most < a.tokens ? fillLine('haveMost', { left, most: tokensText(most) }) : fillLine('have', { left }));
        });
        const open = this._assistantHelpOpen === true;
        this.game.querySelectorAll('[data-assistant-help]').forEach(el => {
            el.setAttribute('aria-expanded', open ? 'true' : 'false');
            el.setAttribute('aria-label', fillLine('helpButton', { name: a.name }));
            el.title = fillLine('helpButton', { name: a.name });
        });
        this.game.querySelectorAll('[data-assistant-about]').forEach(el => { set(el, withTopUps(a, helpText(a))); el.hidden = !open; });
        this.game.querySelectorAll('[data-assistant-about-box]').forEach(el => { el.hidden = !open; });
    }

    /**
     * Close the assistant's help, and give the focus back to its "?" when the focus was in the help
     * (or `focus` is true). False when it was not open, so Esc goes on to close the screen as usual.
     */
    closeAssistantHelp({ focus = null } = {}) {
        if (this._assistantHelpOpen !== true) return false;
        const active = this.game?.ownerDocument?.activeElement || null;
        const box = active?.closest?.('[data-assistant-about-box]') || null;
        const from = active?.closest?.('.nv-runbar') || null;
        this._assistantHelpOpen = false;
        this.fillAssistant();
        if (focus === true || (focus === null && (box || active?.matches?.('[data-assistant-help]')))) {
            (from || this.game)?.querySelector?.('[data-assistant-help]')?.focus?.();
        }
        return true;
    }

    /** While it runs, only Stop (and Unplug, the switch and X) can be pressed. */
    lockForHail() {
        if (!this.hailRunning()) return;
        for (const b of this.game.querySelectorAll?.('.nv-map button, .nv-target button') || []) {
            if (!b.hasAttribute('data-hail') && !b.hasAttribute('data-unplug') && !b.hasAttribute('data-assistant-help') && !b.hasAttribute('data-assistant-help-close')) b.disabled = true;
        }
        for (const card of this.game.querySelectorAll?.('[draggable]') || []) card.removeAttribute('draggable');
    }

    /** The ids listed for a weak spot, and those still behind "Show N more". */
    listedAttacks(row, f) {
        const { shown, more } = orderedAttacks(this.view, row, f, { kindShown: this.scene?.kindShown });
        // The player opened the list, or a hint names an attack that is behind the button
        const hinted = this.askedFits(f.id);
        if (this.moreOpen.has(f.id) || hinted?.some(id => more.includes(id))) return { shown: [...shown, ...more], more: [] };
        const picked = this.selectedFinding === f.id ? this.selectedTechnique : null;
        const out = picked && more.includes(picked) ? { shown: [...shown, picked], more: more.filter(id => id !== picked) } : { shown, more };
        // One left over is listed: the count decides, never which attack fits. Only where the page already shows the
        // finding's kind does one of another kind stay behind the button, out from under "Attacks that match"
        const cls = kindListed(this.view, row, f, this.scene?.kindShown);
        const lone = out.more.length === 1 && (!cls || ofKind(this.view, out.more[0], cls));
        if (!lone) return out;
        // In the list's own order, so the place of the one let in says nothing about it
        const all = orderedAttacks(this.view, row, f, { limit: Infinity, kindShown: this.scene?.kindShown });
        return { shown: [...all.shown, ...all.more], more: [] };
    }

    /**
     * The fits a hint brought for a finding, or null where none was asked. "None fits" stands only for
     * the attacks held when it was said, and for the finding's status then: once another is learnt, or
     * the finding is confirmed since, the hint can be asked again (a confirmed finding's answer may say more).
     */
    askedFits(id) {
        const said = this.hintFitsBy.get(id);
        if (!said) return null;
        if (said.fits.length) return said.fits;
        if (techniqueList(this.view).some(t => !said.held.includes(t.id))) return null;
        const status = findFinding(this.view, id)?.finding.status;
        return status === 'confirmed' && said.status !== 'confirmed' ? null : said.fits;
    }

    /** Ask mode: "Need a hint?" asks the server which held attacks fit, then marks them (and the kind opens). */
    async askHintFor(alias) {
        if (this.hailRunning()) return;
        const id = findFinding(this.view, alias)?.finding.id;
        if (!id || this.askedFits(id) || this.hintAsking.has(id)) return;
        this.hintAsking.add(id);
        this.hintError.delete(id);
        const held = techniqueList(this.view).map(t => t.id);
        const said = await this.ctx?.hintFits?.(id);
        const fits = said?.fits;
        this.hintAsking.delete(id);
        if (fits) {
            const status = findFinding(this.view, id)?.finding.status ?? null;
            this.hintFitsBy.set(id, { fits, held, missing: said.missing === true, status });
            this.ctx?.showKind?.(id);
        } else {
            this.hintError.set(id, refusalText('no_answer'));
        }
        this.redraw();
        // The hint button has gone (or is back): keep focus by this finding's attacks
        const el = this.findingElement(alias);
        el?.querySelector?.(fits ? '.nv-attack-pick:not([disabled])' : '[data-hint]')?.focus?.();
    }

    rowOf(rowId) {
        for (const m of mapBlocks(this.view)) {
            if (m.down) continue;
            const row = m.rows.find(r => r.id === rowId);
            if (row) return { row, block: m.block };
        }
        return null;
    }

    // -----------------------------------------------------------------------------------------
    // Drawing
    // -----------------------------------------------------------------------------------------

    /** The words a control wears: the map's own label, or the pending label while its request is out. */
    controlText(action, target) {
        const out = super.controlText(action, target);
        if (!out.busy && MAP_LABELS[action] && action !== 'use') return { busy: false, text: MAP_LABELS[action] };
        return out;
    }

    pruneSelection() {
        super.pruneSelection();
        if (this.moreHost && this.chosen !== this.moreHost) { this.moreHost = null; this.moreOpen.clear(); }
        if (this.chosen && !this.rowOf(this.chosen)) { this.chosen = null; this.panelOpen = false; }
        if (!this.chosen) {
            // The first machine that has something to do, else the first listed
            const all = mapBlocks(this.view).filter(m => !m.down).flatMap(m => displayOrder(m.rows));
            this.chosen = all[0]?.id ?? null;
        }
    }

    draw(view) {
        const v = view || {};
        const s = this.scene || {};
        const status = s.status || '';
        const hint = s.hint ? `<p class="network-view-hint">${escapeHtml(s.hint)}</p>` : '';
        const icon = v.via === 'wifi' ? `<img class="network-view-title-icon" src="${WIFI_ICON}" alt="">` : '';
        const headerHtml = `
                    ${status ? `<p class="network-view-status">${icon}<span>${escapeHtml(status)}</span></p>` : ''}
                    ${s.message ? `<p class="network-view-message">${escapeHtml(s.message)}</p>` : ''}
                    ${s.stale ? `<p class="network-view-stale">${escapeHtml(STALE_TEXT)}</p>` : ''}${hint}`;
        const notice = this.ctx?.noticeFor ? this.ctx.noticeFor(this.chosen) : s.notice;
        const inList = !this.headerBody;
        if (!inList) this.showHeader(headerHtml);
        const blocks = mapBlocks(v);
        this._panelSeq = 0;
        this.noteOwned(blocks);
        const panels = blocks.filter(m => !m.down).flatMap(m => displayOrder(m.rows).map(r => this.panelHtml(r, m.block)));
        const empty = !panels.length ? `<section class="nv-panel nv-panel-empty"><p class="nv-next">${escapeHtml(MAP_TEXT.chooseHint)}</p></section>` : '';
        // Each column scrolls itself and is drawn afresh: keep where the player had scrolled to
        // (`restoreScroll`: where they were before a switch to the console)
        const kept = this.restoreScroll || this.scrollPlace();
        this.restoreScroll = null;
        this.game.innerHTML = `
            <div class="network-view nv-layout${v.via ? ` network-view-${escapeHtml(v.via)}` : ''}" data-layout="map" data-panel-open="${this.panelOpen ? 'true' : 'false'}">
                ${inList ? `<div class="network-view-header">${headerHtml}${this.unplugHtml()}</div>` : ''}
                <nav class="nv-map pixel-scroll" aria-label="${MAP_TEXT.mapHeading}">
                    ${blocks.map((m, i) => this.netHtml(m, i)).join('')}
                </nav>
                <div class="nv-target pixel-scroll">
                    ${panels.join('')}${empty}
                    <div class="network-view-notice">${escapeHtml(notice || '')}</div>
                </div>
            </div>`;
        // The words in "This machine" go in first: put in afterwards, they would push the panel from its place
        this.fillLocal();
        ['.nv-map', '.nv-target'].forEach((sel, i) => { const el = this.game.querySelector?.(sel); if (el && kept[i]) el.scrollTop = kept[i]; });
        this.showNewNets(blocks);
        this.paintBolts();
        this.placeUnplug();
        this.lockForHail();
        this.fillAssistant();
        this.applyPendingStep();
        this.updateDetails();
        this.lookForZaps();
    }

    /**
     * A network just reached can be drawn below the map column's fold: scroll it into view once. Never under the
     * player's finger: it waits while they are moving the map or have an attack picked and not yet run.
     */
    showNewNets(blocks) {
        const ids = blocks.filter(m => m.block && !m.down).map(m => m.block.id);
        // No view yet: the first one drawn is where the player starts, not something new
        if (!ids.length && !blocks.some(m => m.rows.length)) return;
        if (this.netsSeen) for (const id of ids) if (!this.netsSeen.has(id)) this.netsOwed.add(id);
        this.netsSeen = new Set([...(this.netsSeen || []), ...ids]);
        // An attack that has worked stays picked, with nothing left to run: that is not choosing
        const hit = this.selectedTechnique && this.selectedFinding ? findFinding(this.view, this.selectedFinding) : null;
        const choosing = !!hit && this.offersAttacks(hit.row, hit.finding);
        if (!this.netsOwed.size || choosing || Date.now() - this.mapMovedAt < MAP_HELD_MS) return;
        const box = this.game.querySelector?.('.nv-map');
        const nets = [...(box?.querySelectorAll?.('.nv-net') || [])].filter((el, i) => this.netsOwed.has(blocks[i]?.block?.id));
        this.netsOwed.clear();
        if (!nets.length) return;
        const view = box.getBoundingClientRect();
        const over = nets[nets.length - 1].getBoundingClientRect().bottom - view.bottom;
        // Down until the last new one shows, never past the first one's name
        if (over > 0) box.scrollTop += Math.min(over, Math.max(0, nets[0].getBoundingClientRect().top - view.top));
    }

    /** How far each of the two columns is scrolled. */
    scrollPlace() {
        return ['.nv-map', '.nv-target'].map(sel => this.game?.querySelector?.(sel)?.scrollTop || 0);
    }

    /** A step that waits for its markup (a Look for weak spots whose findings arrive with the next view). */
    applyPendingStep() {
        const find = this._pendingStep;
        if (typeof find !== 'function') return;
        const el = find();
        if (el && this.showStep(el)) this._pendingStep = null;
    }

    /** The window's title bar (it holds the title, the skin switch and X), or null in a bare test mount. */
    titleBar() {
        let n = this.game;
        for (let i = 0; n && i < 8; i++, n = n.parentNode) {
            const bar = n.querySelector?.('.console-titlebar');
            if (bar) return bar;
        }
        return null;
    }

    /** With a title bar, Unplug sits there (beside the switch); only its notice stays in the header strip. */
    unplugHtml() {
        if (!this.titleBar()) return super.unplugHtml();
        return this.unplugNoticeHtml();
    }

    /** With no view yet (or no reply), only the header is drawn: Unplug is placed with it. */
    showHeader(html) {
        super.showHeader(html);
        this.placeUnplug();
    }

    placeUnplug() {
        const bar = this.titleBar();
        const offer = this.offers.find(o => o.action === 'unplug');
        let btn = this.titleUnplug && bar?.contains?.(this.titleUnplug) ? this.titleUnplug : null;
        if (!bar || !offer) { btn?.remove?.(); this.titleUnplug = null; return; }
        if (!btn) {
            btn = bar.ownerDocument.createElement('button');
            btn.type = 'button';
            btn.className = 'minigame-button network-view-unplug nv-title-unplug';
            btn.setAttribute('data-unplug', '');
            this._on(btn, 'click', (e) => {
                e.preventDefault?.();
                e.stopPropagation?.();
                const o = this.offers.find(x => x.action === 'unplug');
                if (o && o.pending !== true) this.ctx?.perform?.(o, undefined);
            });
            const before = bar.querySelector('[data-skin-switch]') || bar.querySelector('.minigame-close-button');
            if (before) bar.insertBefore(btn, before); else bar.appendChild(btn);
            this.titleUnplug = btn;
        }
        const busy = offer.pending === true;
        const label = busy ? PENDING_LABELS.unplug : offer.label;
        if (btn.textContent !== label) btn.textContent = label;
        btn.disabled = busy;
    }

    noteChange(scene, part) {
        if (part === 'unplug' && this.titleBar()) {
            if (scene) this.scene = scene;
            this.redraw();
            return;
        }
        super.noteChange(scene, part);
        if (part === 'notice') this.announce();
    }

    /**
     * Bring the step in hand into view inside the target panel: the finding's words at the top, its attacks
     * under it, the Run bar pinned below. Plain scrollTop on the panel only (the page itself never moves).
     */
    showStep(el) {
        const box = this.game?.querySelector?.('.nv-target');
        if (!el || !box || !box.contains(el) || typeof el.getBoundingClientRect !== 'function') return false;
        const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 4 - this.headRoom();
        box.scrollTop = Math.max(0, top);
        return true;
    }

    /**
     * An attack just picked is shown whole above the Run bar, which covers the foot of the panel. Nothing
     * moves when it already is; otherwise its weak spot goes to the top, then down as far as the attack needs.
     */
    showPicked(alias, cardId) {
        const finding = this.findingElement(alias);
        const item = [...(finding?.querySelectorAll?.('[data-technique]') || [])].find(li => li.dataset.technique === cardId);
        const box = this.game?.querySelector?.('.nv-target');
        if (!box || typeof item?.getBoundingClientRect !== 'function') return this.showStep(finding);
        const bar = this.panelElement(this.chosen)?.querySelector?.('.nv-runbar');
        // The browser's own scrolling (keyboard focus) keeps clear of the bar too
        if (bar && box.style) box.style.scrollPaddingBottom = `${Math.ceil(bar.getBoundingClientRect().height)}px`;
        const ceil = () => box.getBoundingClientRect().top + this.headRoom();
        const floor = () => (bar || box).getBoundingClientRect()[bar ? 'top' : 'bottom'];
        const was = item.getBoundingClientRect();
        if (was.height > 0 && was.top >= ceil() && was.bottom <= floor()) return true;
        this.showStep(finding);
        const at = item.getBoundingClientRect();
        const under = at.bottom + 4 - floor();
        // Too tall for the room (a short phone): its top, with the button, is what shows
        if (under > 0) box.scrollTop += Math.max(0, Math.min(under, at.top - ceil()));
        return true;
    }

    /** What "Read the file" found, at the top of the panel. */
    showRead(hostId) { return hostId === this.chosen && this.showStep(this.readElement(hostId)); }

    /** What "Look round" listed, at the top of the panel. Nothing moves once another machine is chosen. */
    showLooked(hostId) { return hostId === this.chosen && this.showStep(this.lookedElement(hostId)); }

    /** The vulnerability a Test found, at the top of the panel: nothing moves if it is all in view, or another machine is chosen. */
    showFinding(id) {
        const hit = findFinding(this.view, id);
        const el = hit?.row.id === this.chosen ? this.findingElement(hit.finding.alias) : null;
        return !!el && !this.inClear(el) && this.showStep(el);
    }

    /** After a harmless Test: up by as much as its answer is cut off below, and never past the item's first line. */
    showAnswer(hostId, key) {
        const el = hostId === this.chosen ? this.lookItemElement(hostId, key) : null;
        const box = this.game?.querySelector?.('.nv-target');
        if (!el || !box || this.inClear(el)) return false;
        const at = el.getBoundingClientRect();
        const bar = this.panelElement(this.chosen)?.querySelector?.('.nv-runbar');
        const view = box.getBoundingClientRect();
        const under = at.bottom + 4 - (bar ? Math.min(bar.getBoundingClientRect().top, view.bottom) : view.bottom);
        const move = Math.min(under, at.top - view.top - this.headRoom());
        if (move > 0) box.scrollTop += move;
        return move > 0;
    }

    /**
     * After a Test or Read by keyboard, once what it found is in view: back down by just enough to show the control
     * that now has the focus, if that is above the view and what was found still fits whole.
     */
    showPlace(hostId, key, found) {
        const el = hostId !== this.chosen ? null
            : (found && this.findingElement(findFinding(this.view, found)?.finding.alias)) || this.lookItemElement(hostId, key) || this.readElement(hostId);
        const box = this.game?.querySelector?.('.nv-target');
        const at = document.activeElement;
        if (!el || !box?.contains(at)) return false;
        const view = box.getBoundingClientRect();
        const bar = this.panelElement(this.chosen)?.querySelector?.('.nv-runbar');
        const floor = bar ? Math.min(bar.getBoundingClientRect().top, view.bottom) : view.bottom;
        const by = view.top + this.headRoom() + 4 - at.getBoundingClientRect().top;
        if (!(by > 0) || el.getBoundingClientRect().bottom + by > floor) return false;
        box.scrollTop -= by;
        return true;
    }

    /** Whether all of an element is in the panel's view, clear of its stuck head and the Run bar. */
    inClear(el) {
        const box = this.game?.querySelector?.('.nv-target')?.getBoundingClientRect?.();
        const at = el.getBoundingClientRect?.();
        if (!box || !at || !(at.height > 0)) return false;
        const bar = this.panelElement(this.chosen)?.querySelector?.('.nv-runbar');
        const floor = bar ? Math.min(bar.getBoundingClientRect().top, box.bottom) : box.bottom;
        return at.top >= box.top + this.headRoom() && at.bottom <= floor;
    }

    /** The height of the panel's head where it stays stuck over the top of the panel (upright phones), else none. */
    headRoom() {
        const head = this.panelElement(this.chosen)?.querySelector?.('.nv-panel-head');
        const view = head?.ownerDocument?.defaultView;
        return view?.getComputedStyle?.(head).position === 'sticky' ? head.getBoundingClientRect().height : 0;
    }

    /** The Run's answer is said once, in its box: scroll until the box clears the Run bar, and its first line is in view. */
    showResultBox(finding) {
        const box = this.game?.querySelector?.('.nv-target');
        const said = finding?.querySelector?.('.nv-result');
        if (!box || !said || typeof said.getBoundingClientRect !== 'function') return false;
        const bar = this.panelElement(this.chosen)?.querySelector?.('.nv-runbar');
        const floor = bar ? bar.getBoundingClientRect().top : box.getBoundingClientRect().bottom;
        const at = said.getBoundingClientRect();
        const ceil = box.getBoundingClientRect().top + this.headRoom();
        const under = at.bottom + 4 - floor;
        // Too tall for the room (a short phone with the commands open): the Open button is what must show
        let move = under;
        if (at.bottom - at.top <= floor - 4 - ceil || !said.querySelector?.('.nv-result-open')) {
            // Down to clear the Run bar, and never past the first line. Up too: a redraw that keeps the old
            // scroll can leave the box above the view (a win takes the attack cards away)
            move = Math.max(0, under);
            if (at.top - move < ceil) move = at.top - ceil;
        }
        box.scrollTop += move;
        return true;
    }

    /** One network on the map: its name, Find machines while unswept, and its machines joined to a line. */
    netHtml(m, index) {
        const b = m.block;
        const title = m.own ? OWN_HEADING : (b?.name || b?.id || '');
        const via = !m.own && b?.via ? ` <span class="nv-net-via">(${escapeHtml(MAP_TEXT.through(b.via.host || b.via.hostId || ''))}${b.via.locked ? ', locked' : ''})</span>` : '';
        const tag = m.down ? ` ${this.tagHtml(downState(m.own ? this.view : b))}` : '';
        let body;
        if (m.down && m.own && this.view?.responding === false) {
            body = `<p class="nv-net-empty">${escapeHtml(downState(this.view).reason || '')}</p>`;
        } else if (m.rows.length) {
            body = `<ul class="nv-nodes">${displayOrder(m.rows).map(r => this.nodeHtml(r, m)).join('')}</ul>`;
        } else {
            body = `<p class="nv-net-empty">${offersSweep(b) ? SWEEP_HINT_TEXT : 'Nothing answers on this network.'}</p>`;
        }
        const sweep = m.down ? '' : this.sweepHtml(b);
        const id = b && isOpsBlock(b) && !m.down ? ` data-network-id="${escapeHtml(b.id)}"` : '';
        return `<section class="nv-net${m.down ? ' nv-net-down' : ''}${index ? ' nv-net-further' : ''}"${id}>
                    <h5 class="network-block-title nv-net-title">${escapeHtml(title)}${via}${tag}</h5>${sweep}${body}
                </section>`;
    }

    /** The picture key of a row: a pixel shape drawn in CSS, never a resized sprite. */
    pictureOf(row) {
        if (row.kind === 'pc') return 'pc';
        if (row.kind === 'device') return 'device';
        if (row.kind === 'printer') return 'printer';
        if (row.kind === 'phone') return 'phone';
        return 'share';
    }

    /**
     * Note each machine newly compromised since the player last saw it: its flicker is owed until its
     * picture is on screen. One already compromised when first seen is not owed one.
     */
    noteOwned(blocks) {
        for (const m of blocks) {
            if (m.down) continue;
            for (const row of m.rows) {
                const badge = badgeOf(row, m.block, this.scene?.workedBy, this.view);
                if (badge === 'off') continue;
                if (badge !== 'in') this.owned.set(row.id, 'no');
                else if (!this.owned.has(row.id)) this.owned.set(row.id, 'seen');
                else if (this.owned.get(row.id) === 'no') this.owned.set(row.id, 'owed');
            }
        }
    }

    /** Look for owed flickers after this turn (a Run's answer scrolls the panel after it is drawn). */
    lookForZaps(wait = 0) {
        clearTimeout(this.zapTimer);
        this.zapTimer = setTimeout(() => this.playOwed(), wait);
    }

    /**
     * Flicker each owed machine whose picture is on screen, once, on all its pictures. While one is
     * drawn but out of sight, look again shortly: a scroll, Back or a closing box can show it.
     */
    playOwed() {
        const pictures = [...(this.game?.querySelectorAll?.('.nv-owned') || [])]
            .map(el => [el, el.closest('[data-panel-host]')?.dataset.panelHost ?? el.closest('[data-choose]')?.dataset.choose]);
        for (const [el, id] of pictures) {
            if (this.owned.get(id) !== 'owed' || !onScreen(el)) continue;
            this.owned.set(id, 'seen');
            this.zappedAt.set(id, Date.now());
            for (const [other, otherId] of pictures) if (otherId === id) other.classList.add('nv-zap');
        }
        if (pictures.some(([, id]) => this.owned.get(id) === 'owed')) this.lookForZaps(ZAP_LOOK_MS);
    }

    /**
     * A compromised machine's picture, tinted red, with the bolts round it. A redraw inside the flicker
     * carries it on from where it was (a negative delay), not from the start.
     */
    ownedPictureHtml(row, attrs, extra = '') {
        const since = Date.now() - (this.zappedAt.get(row.id) ?? -Infinity);
        const zap = since < ZAP_MS;
        return `<span class="nv-owned${extra}${zap ? ' nv-zap' : ''}" ${attrs}>`
            + `<span class="nv-pic nv-pic-${this.pictureOf(row)}"></span>`
            + `<span class="nv-bolts"${zap ? ` style="animation-delay:-${since}ms"` : ''}></span></span>`;
    }

    /** The header picture carries the bolts here, so the list layout's bolt canvas is not drawn. */
    boltHtml() {
        return '';
    }

    nodeHtml(row, m) {
        const chosen = row.id === this.chosen;
        const name = row.kind === 'pc' ? (row.host || row.id) : (row.name || row.id);
        const sub = row.kind === 'pc' ? (row.name || '') : (row.host ? `on ${row.host}` : (this.kindLabels[row.kind] || ''));
        const badge = m.down ? 'off' : badgeOf(row, m.block, this.scene?.workedBy, this.view);
        const ds = downState(row, { inDownBlock: m.down });
        // Compromised as admin says so where the assistant can step up: other missions' maps keep their word
        const word = badge === 'in' && this.scene?.assistant && accessTag(row.session) ? ADMIN_BADGE : BADGES[badge];
        const badgeHtml = badge ? `<span class="nv-badge nv-badge-${badge}">${word}</span>` : '';
        const busy = this.isPending('scan', row.id);
        const picture = badge === 'in' ? this.ownedPictureHtml(row, 'aria-hidden="true"')
            : `<span class="nv-pic nv-pic-${this.pictureOf(row)}" aria-hidden="true"></span>`;
        const inner = picture
            + `<span class="nv-node-text"><span class="nv-node-name">${escapeHtml(name)}</span>`
            + `${sub ? `<span class="nv-node-sub">${escapeHtml(sub)}</span>` : ''}`
            + `${busy ? `<span class="nv-node-sub">${escapeHtml(this.controlText('scan', row.id).text)}</span>` : ''}</span>${badgeHtml}`;
        if (m.down) {
            // A down block has no panel: the node itself says (down), why, and any session kept there
            const why = (ds.reason ? `<span class="network-row-off">${escapeHtml(ds.reason)}</span>` : '')
                + (ds.kept ? `<span class="network-row-kept">${escapeHtml(sessionKeptText(ds.kept))}</span>` : '');
            return `<li class="nv-node nv-node-down" data-kind="${escapeHtml(row.kind || '')}"><span class="nv-node-btn">`
                + `<span class="nv-pic nv-pic-${this.pictureOf(row)}" aria-hidden="true"></span><span class="nv-node-text">`
                + `<span class="nv-node-name">${escapeHtml(name)}${ds.tag ? ` ${this.tagHtml(ds)}` : ''}</span>`
                + `${sub ? `<span class="nv-node-sub">${escapeHtml(sub)}</span>` : ''}${why}</span>${badgeHtml}</span></li>`;
        }
        return `<li class="nv-node${chosen ? ' nv-node-chosen' : ''}${ds.down ? ' nv-node-down' : ''}" data-kind="${escapeHtml(row.kind || '')}" data-state="${badge || 'none'}">`
            + `<button type="button" class="nv-node-btn" data-choose="${escapeHtml(row.id)}" aria-pressed="${chosen ? 'true' : 'false'}"${busy ? ' aria-busy="true"' : ''}>${inner}</button></li>`;
    }

    /** One machine's target panel: Back, its name, the next step, then its own controls, services and weak spots. */
    panelHtml(row, block) {
        const chosen = row.id === this.chosen;
        const name = row.kind === 'pc' ? (row.host || row.id) : (row.name || row.id);
        const next = nextStep(this.view, row, block, {
            // Looked at this visit, or saved as looked at (a reload, or the assistant's own check)
            checked: (svc) => !!this.checked?.has(`${row.id}\n${svc}`) || lookedAt(this.scene?.assistant, row.id, svc),
            workedBy: this.scene?.workedBy
        });
        const runbar = this.runbarHtml(row);
        const owned = badgeOf(row, block, this.scene?.workedBy, this.view) === 'in';
        let rowMarkup = this.rowHtml(row, { block });
        if (owned) {
            // First in the machine's header line, where its small picture is (CSS hides the plain one)
            const picture = this.ownedPictureHtml(row, `role="img" aria-label="${BADGES.in}" title="${BADGES.in}"`, ' network-row-bolt');
            rowMarkup = rowMarkup.replace(/<li class="network-row [^>]*>/, (li) => li + picture);
        }
        // Named by its title (text), never by an attribute holding mission text
        const titleId = `nv-panel-title-${this._panelSeq = (this._panelSeq || 0) + 1}`;
        return `<section class="nv-panel${chosen ? ' nv-panel-chosen' : ''}${owned ? ' nv-panel-owned' : ''}" data-panel-host="${escapeHtml(row.id)}"${chosen ? '' : ' hidden'} aria-labelledby="${titleId}">
                    <div class="nv-panel-head">
                        <button type="button" class="minigame-button nv-back" data-back>${MAP_TEXT.back}</button>
                        <h5 class="nv-panel-title" id="${titleId}" tabindex="-1"><span class="nv-pic nv-pic-${this.pictureOf(row)}" aria-hidden="true"></span><span>${escapeHtml(name)}</span></h5>
                    </div>
                    <p class="nv-next">${escapeHtml(next)}</p>
                    <ul class="network-view-rows nv-panel-rows">${rowMarkup}</ul>
                    ${runbar}
                </section>`;
    }

    /** A service, its Look for weak spots button (named when the machine has several) and the findings under it. */
    tileHtml(row, s) {
        const findings = rowFindings(row, s.name);
        let check = '';
        if (offersCheck(row)) {
            const { busy, text } = this.controlText('check', checkTarget(row.id, s.name));
            const again = !busy && findings.length > 0;
            const word = again ? MAP_TEXT.lookAgain : text;
            const named = !busy && rowServices(row).length > 1 ? `${word} on ${escapeHtml(s.label || s.name)}` : word;
            check = `<button type="button" class="minigame-button network-row-action network-check${again ? ' nv-quiet' : ''}" data-action="check"${busy ? ' disabled' : ''}>${named}</button>`;
        }
        return `<li class="network-service${findings.length ? ' network-service-with-findings' : ''}" data-service="${escapeHtml(s.name)}"><span class="network-service-line">${escapeHtml(serviceLine(s))}</span>${check}${this.checkedHtml(row, s)}${findings.length ? `<ul class="network-findings">${findings.map(f => this.findingHtml(row, f)).join('')}</ul>` : ''}</li>`;
    }

    /** Under a finding: the knack's note, then the attacks for it (no separate tray), then what the last Run left. */
    knownHtml(row, f) {
        const by = this.scene?.knackBy;
        const glance = by && Object.prototype.hasOwnProperty.call(by, f.id)
            ? `<p class="network-finding-glance">${escapeHtml(glanceText(by[f.id]))}</p>` : '';
        return glance + this.kindHtml(f) + this.attacksHtml(row, f) + this.resultHtml(row, f);
    }

    /** Whether a weak spot still lists attacks to pick: not false or fixed, and not already worked. */
    offersAttacks(row, f) {
        // A found settings file has no Test or Run: its text is the whole of it
        if (f.local === true && Array.isArray(f.lines)) return false;
        if (!canTryOn(this.view, row, f)) return false;
        const worked = workedOn(this.view, f, this.scene?.workedBy);
        return !worked || (worked.grant === 'session' && !isTechniqueSession(row.session));
    }

    /** The held attacks, as picks (one is chosen; the panel's Run runs it). */
    attacksHtml(row, f) {
        if (!this.offersAttacks(row, f)) return '';
        const mode = hintMode(this.view);
        const show = mode === 'show';
        const asked = this.askedFits(f.id);
        const fits = show ? fitsOf(this.view, f).map(t => t.id) : (asked || []);
        const held = techniqueList(this.view);
        const listed = this.listedAttacks(row, f);
        const cards = listed.shown.map(id => held.find(t => t.id === id)).filter(Boolean);
        const picked = this.selectedFinding === f.id ? this.selectedTechnique : null;
        const phase = runPhase(this.offers, f.id, this.scene?.running);
        const busy = !!phase;
        const mark = show
            ? `<img src="/break_escape/assets/icons/mark-tick.png" alt="" width="16" height="16"> ${escapeHtml(FITS_THIS_TEXT)}`
            : escapeHtml(HINT_MARK_TEXT.replace(/^\u2713\s*/, ''));
        // Progress with each card (machines it has worked on, the knack). Not its families: that says what it works on.
        // A card not yet used says nothing: a "0 of N" line that some cards have and others lack would sort them
        const used = (id) => { const c = this.view?.techniques?.[id]; return c?.knack === true || c?.machines?.length > 0; };
        const progress = (id) => (used(id) ? masteryLines(this.view, id) : []).filter(l => !l.startsWith('Families:'))
            .map(l => `<span class="nv-attack-summary network-technique-mastery">${escapeHtml(l)}</span>`).join('');
        const items = cards.map(t => {
            const on = picked === t.id;
            const fit = fits.includes(t.id) && (show || asked);
            const noItem = !t.itemId;
            return `<li class="nv-attack${on ? ' nv-attack-picked' : ''}${noItem ? ' nv-attack-greyed' : ''}" data-technique="${escapeHtml(t.id)}"${busy || noItem ? '' : ' draggable="true"'}>`
                + `<button type="button" class="minigame-button network-row-action nv-attack-pick" data-action="select-technique" aria-pressed="${on ? 'true' : 'false'}"${busy || noItem ? ' disabled' : ''}>`
                + `${this.cardArtHtml(t)}<span class="nv-attack-name">${escapeHtml(t.name)}</span>${fit ? ` <span class="nv-attack-fit">${mark}</span>` : ''}</button>`
                + (t.summary ? `<span class="nv-attack-summary">${escapeHtml(t.summary)}</span>` : '')
                + (noItem ? `<span class="nv-attack-why">${MAP_TEXT.noItem}</span>` : '')
                + this.workedHtml(t.id, f)
                + progress(t.id)
                + '</li>';
        }).join('');
        // In a mission with hints the heading claims a match only once one is known: the same words before a hint
        // whether or not an attack fits
        const matches = (!mode || fits.length > 0) && kindMatched(this.view, row, f, this.scene?.kindShown);
        // The mission's sentence on learning more goes with the missing line only (sent for a confirmed finding)
        const noneFits = !!asked && !asked.length;
        // Ask mode: a hint that found none may say a card not held fits, which stands in for the "none fits" line
        const askedMissing = noneFits && this.hintFitsBy.get(f.id)?.missing === true;
        const learn = f.status === 'confirmed' && this.scene?.learnHint ? ` ${escapeHtml(this.scene.learnHint)}` : '';
        const none = !held.length ? `<p class="network-ask-none">${NO_ATTACKS_TEXT}</p>`
            : !cards.length ? `<p class="network-ask-none">${MAP_TEXT.noMatch}</p>`
            : (noneFits && !askedMissing ? `<p class="network-ask-none">${HINT_NONE_TEXT}</p>` : '');
        const moreBtn = listed.more.length
            ? `<button type="button" class="minigame-button network-row-action nv-more" data-more>${MAP_TEXT.more(listed.more.length)}</button>` : '';
        const missing = show && f.missing === true ? `<p class="network-ask-missing">${HINT_MISSING_TEXT}</p>`
            : askedMissing ? `<p class="network-ask-missing">${HINT_MISSING_TEXT}${learn}</p>` : '';
        const hintBtn = mode === 'ask' && !asked && cards.length
            ? `<button type="button" class="minigame-button network-row-action nv-hint" data-hint${this.hintAsking.has(f.id) ? ' disabled' : ''}>${HINT_BUTTON_TEXT}</button>` : '';
        const failed = this.hintError.has(f.id) ? `<p class="network-ask-reason" role="status">${escapeHtml(this.hintError.get(f.id))}</p>` : '';
        return `<div class="nv-attacks" data-attacks><p class="nv-attacks-head">${matches ? MAP_TEXT.attacks : f.local === true ? MAP_TEXT.attacksForMachine : MAP_TEXT.attacksForService}</p>${failed}${missing}`
            + `<ul class="nv-attack-list">${items}</ul>${moreBtn}${none}${hintBtn}</div>`;
    }

    /** The result box holds the gain sentence while it stands (a record grant's box holds none: the finding keeps it). */
    gainSaidElsewhere(f) {
        const r = this.results.get(f.id);
        return !!r?.ok && !!r.lines[0];
    }

    /** A green box for a session that has since ended or been replaced is no longer true. */
    resultGone(row, f, r) {
        return r.ok && r.grant === 'session' && !sessionHeld(row, f, workedOn(this.view, f, this.scene?.workedBy));
    }

    /** What the last Run on this finding left: a red box with what to try next, or what it opened. Stays until the next Run. */
    resultHtml(row, f) {
        const r = this.results.get(f.id);
        if (!r || this.resultGone(row, f, r)) return '';
        // Only the win that opened the machine offers to open it
        const open = r.ok && r.grant === 'session' && row.kind === 'pc' && hostAction(row) === 'open'
            ? `<button type="button" class="minigame-button network-row-action nv-result-open" data-action="open">${escapeHtml(this.controlText('open', row.id).text)} ${escapeHtml(row.host || row.name || '')}</button>` : '';
        return `<div class="nv-result nv-result-${r.ok ? 'ok' : 'fail'}" data-result="${r.ok ? 'ok' : 'fail'}">`
            + `<p class="nv-result-head">${r.ok ? MAP_TEXT.worked : r.falseFound ? MAP_TEXT.falseFound : MAP_TEXT.failed}</p>`
            + (r.bare && this.allTried(row, f) ? [r.bare, NONE_FIT_TEXT] : r.lines).filter(Boolean).map(l => `<p class="nv-result-line">${escapeHtml(l)}</p>`).join('')
            + open + '</div>';
    }

    /**
     * The panel's Run bar, pinned to its bottom edge so Run is on screen at every size: the picked attack,
     * machine and weak spot, the one Run button (it tests first, then runs), and the phase while it is out.
     */
    runbarHtml(row) {
        const findings = rowFindings(row).filter(f => this.offersAttacks(row, f));
        const live = this.scene?.assistant ? isHostRow(row) && row.responding !== false : findings.length > 0;
        const hail = this.hailParts(row, live);
        if (!findings.length && !hail.lines && !hail.button) return '';
        if (!findings.length) return `<div class="nv-runbar">${hail.lines}${hail.button}</div>`;
        const hit = this.selectedFinding ? findFinding(this.view, this.selectedFinding) : null;
        const mine = hit && hit.row.id === row.id && findings.some(f => f.id === hit.finding.id) ? hit : null;
        const card = mine ? techniqueList(this.view).find(t => t.id === this.selectedTechnique) : null;
        const phase = mine ? runPhase(this.offers, mine.finding.id, this.scene?.running) : null;
        const pending = mine && card ? this.isPending('use', useTarget(card.id, mine.finding.id)) : false;
        const ready = !!mine && !!card && !phase && !pending;
        const say = phase === 'testing' ? MAP_TEXT.testing : (phase === 'running' || pending) ? MAP_TEXT.running : MAP_LABELS.use;
        const machine = row.kind === 'pc' ? (row.host || row.name || row.id) : (row.name || row.id);
        // With two to choose between, the one this Run is for is said in its own words
        const which = mine && findings.length > 1 ? `: ${shownWords(this.seen, this.seenFinding(mine.finding.id), findingSummary(mine.finding))}` : '';
        const line = mine && card ? `${card.name} on ${machine}${which}` : MAP_TEXT.pickAttack;
        // The bridge and the scene look for the one Use control under [data-techniques]: only the chosen panel has it
        const hook = row.id === this.chosen ? ' data-techniques' : '';
        return `<div class="nv-runbar"${hook}${phase ? ' aria-busy="true"' : ''}>`
            + hail.lines
            + `<span class="nv-runbar-pick"${this.hailRunning() ? ' hidden' : ''}>${escapeHtml(line)}</span>`
            + hail.button
            + `<button type="button" class="minigame-button network-row-action network-use nv-run" data-action="use"${ready ? '' : ' disabled'}>${escapeHtml(say)}</button></div>`;
    }

    // -----------------------------------------------------------------------------------------
    // Results
    // -----------------------------------------------------------------------------------------

    showResult(offer, answer, scene) {
        if (scene) this.scene = scene;
        const action = offer?.action;
        const seen = this.ctx?.maskedView?.() || this.view;
        if (action === 'use' || action === 'confirm') {
            const findingId = action === 'use' ? parseUseTarget(offer.target)?.finding : offer.target;
            if (findingId) {
                this.lastResultId = findingId;
                this.noteRunResult(action, offer, answer, findingId, seen);
            }
        }
        if (action === 'scan' && answer && answer.success !== false && !this.chosen) this.chosen = offer.target;
        super.showResult(offer, answer, scene);
        if (action === 'use' || action === 'confirm') {
            this.redraw();
            const findingId = action === 'use' ? parseUseTarget(offer.target)?.finding : offer.target;
            const el = this.findingElement(findFinding(this.view, findingId)?.finding.alias);
            this.showStep(el);
            this.showResultBox(el);
            // A win on a machine already open to us: that button is the next one to press
            if (this.results.get(findingId)?.ok) this.focusWin(findingId);
        } else if (action === 'check' && answer && answer.success !== false) {
            const hostId = offer.hostId ?? this.chosen;
            this._pendingStep = () => {
                const panel = this.panelElement(hostId);
                const svc = offer.service != null
                    ? [...(panel?.querySelectorAll?.('[data-service]') || [])].find(e => e.dataset.service === offer.service) : panel;
                return svc?.querySelector?.('.network-finding') || null;
            };
            this.applyPendingStep();
        }
        this.updateDetails();
    }

    /** A win on a machine listed here stays on screen: its box holds the Open button. */
    holdsWin(findingId) {
        const hit = findFinding(this.view, findingId);
        return !!hit && hit.row.kind === 'pc' && this.results.get(hit.finding.id)?.ok === true;
    }

    /** The row's session (and so its Open button) arrives with the refetch: bring the box in view, focus the button. */
    focusWin(findingId) {
        const el = this.findingElement(findFinding(this.view, findingId)?.finding.alias);
        const open = el?.querySelector?.('.nv-result-open');
        if (!open) return false;
        this.showResultBox(el);
        this.wonAt = Date.now();
        open.focus?.();
        return true;
    }

    /** A Run's answer, kept under its finding: what it got and what next, or why not and what to try. */
    noteRunResult(action, offer, answer, findingId, seen) {
        if (this._said) this._said.result = '';
        const hostId = findFinding(this.view, findingId)?.row.id ?? null;
        if (action === 'confirm') {
            // A test that passed says nothing here (the Run goes on); a test that failed is the Run's answer
            if (answer && answer.success !== false && answer.finding?.status !== 'false') { this.results.delete(findingId); return; }
            const falseFound = answer?.finding?.status === 'false';
            const lines = falseFound
                ? [refusalLine({ success: false, reason: 'false_positive', falseBecause: answer.finding.falseBecause ?? answer.falseBecause }, seen, findingId)]
                : [refusalLine(answer, seen, findingId)];
            this.results.set(findingId, { ok: false, falseFound, lines });
            return;
        }
        if (answer && answer.success !== false) {
            // A record grant is already said on the finding itself; the box keeps to "Worked"
            const got = answer.grant === 'record' ? '' : useResultText(answer, seen, hostId);
            this.results.set(findingId, { ok: true, grant: answer.grant, lines: [got, SUCCESS_NEXT[answer.grant] || ''] });
            this.wonAt = Date.now();
            return;
        }
        // `bare`: a wrong pick's line without its try-next, for when no other attack is left to try
        const bare = isWrongPick(answer) ? refusalLine(answer, seen, offer.target, { findingShown: true, next: false }) : '';
        this.results.set(findingId, { ok: false, bare, lines: [refusalLine(answer, seen, offer.target, { findingShown: true })] });
    }

    // -----------------------------------------------------------------------------------------
    // The details panel: the commands this screen runs (the console's own log, read-only)
    // -----------------------------------------------------------------------------------------

    buildDetails() {
        if (typeof document === 'undefined' || !this.ctx?.logKey) return;
        const host = this.frame && this.frame !== this.game ? this.frame : this.game?.parentNode;
        if (!host) return;
        const doc = host.ownerDocument || document;
        const box = doc.createElement('div');
        box.className = 'nv-details';
        box.hidden = true;
        box.innerHTML = `<div class="nv-details-bar">`
            + `<button type="button" class="nv-details-toggle" data-details-toggle aria-expanded="false" aria-controls="nv-details-log"></button>`
            + `<button type="button" class="nv-details-console" data-details-console>${MAP_TEXT.fullConsole}</button>`
            + `<button type="button" class="nv-details-close" data-details-close aria-label="${MAP_TEXT.closeDetails}">\u00d7</button></div>`
            + `<div class="nv-details-log" id="nv-details-log" role="region" aria-label="${MAP_TEXT.detailsTitle}"></div>`;
        host.appendChild(box);
        this.details = box;
        this._on(box, 'click', (e) => {
            if (e.target?.closest?.('[data-details-console]')) {
                e.preventDefault?.();
                // After this press is over: the switch takes this whole layout down
                Promise.resolve().then(() => this.ctx?.requestSkin?.('cli'));
                return;
            }
            const toggle = e.target?.closest?.('[data-details-toggle]');
            if (toggle || e.target?.closest?.('[data-details-close]')) {
                e.preventDefault?.();
                this.detailsOpen = toggle ? !this.detailsOpen : false;
                writeDetailsOpen(this.detailsOpen);
                this.updateDetails();
                this.keepResultInView();
            }
        });
        this.updateDetails();
    }

    /** The commands take room from the map and panel: a Run's answer stays in view. */
    keepResultInView() {
        const el = this.findingElement(findFinding(this.view, this.lastResultId)?.finding.alias);
        if (el?.querySelector?.('.nv-result')) this.showResultBox(el);
    }

    /** The panel is hidden with no log (a view with no ops); the log is drawn only while it is open. */
    updateDetails() {
        const box = this.details;
        if (!box) return;
        const key = this.ctx?.logKey?.() || null;
        box.hidden = !key;
        const open = !!key && this.detailsOpen;
        const toggle = box.querySelector('[data-details-toggle]');
        toggle.textContent = this.detailsOpen ? MAP_TEXT.hideDetails : MAP_TEXT.showDetails;
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        box.dataset.open = open ? 'true' : 'false';
        box.querySelector('[data-details-close]').hidden = !open;
        box.querySelector('[data-details-console]').hidden = !open || this.ctx?.canConsole?.() !== true;
        const pane = box.querySelector('.nv-details-log');
        pane.hidden = !open;
        if (!open || this.logPanelKey !== key) this.closeLog();
        if (!open) return;
        if (this.logPanel) { this.logPanel.refresh(); return; }
        this.logPanel = mountLogPanel(pane, key);
        this.logPanelKey = key;
        pane.querySelector('.network-term-logpanel')?.setAttribute('tabindex', '0');
    }

    closeLog() {
        this.logPanel?.destroy();
        this.logPanel = null;
        this.logPanelKey = null;
    }

    testState() {
        const base = super.testState();
        // An attack is listed under each finding: with one picked, its select control is the one under it
        const picked = this.selectedFinding ? findFinding(this.view, this.selectedFinding)?.finding.alias : null;
        if (picked && base.techniques) {
            const under = `[data-finding="${String(picked).replace(/["\\]/g, '\\$&')}"] `;
            base.techniques = base.techniques.map(t => ({ ...t, select: under + t.select }));
        }
        return { ...base, layout: 'map', chosen: this.chosen, detailsOpen: this.detailsOpen };
    }
}

export { CONTROLS };
