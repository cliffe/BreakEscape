/**
 * NETWORK VIEW: THE RENDERER'S SHARED PART (Ops S6 unit 04)
 * =========================================================
 *
 * What the friendly view does apart from arranging the screen: the presses, the picks, focus, the
 * header strip, a row's controls and a finding's words. `MapRenderer` (network-view-map.js) extends it,
 * draws the page (`draw`), a service's tile (`tileHtml`) and what sits under a finding (`knownHtml`),
 * and is the only layout. Every control's `data-*` hook is what the scene, the test bridge and the
 * parity runner press.
 *
 * A renderer draws from rows and offers and hands a chosen offer back to the scene; it never
 * reaches the server. This one imports only the pure modules of this folder, the escape helper and
 * the bolt canvas the scene's drawing already used, and it names no `fetch`, API client, link
 * registry or opener. It emits no game event.
 *
 *   mount(root, ctx)          `root` is the framework's game area; `ctx` holds `perform(offer, echo)`,
 *                             `requestClose()` and `requestSkin(name)` and nothing else.
 *   render(view, offers, scene)
 *                             draws the whole view (a null view draws only the header strip, where
 *                             Unplug sits from the first moment). `scene` is what the scene knows
 *                             that is neither the view nor an offer: `{ notice, unplugNotice,
 *                             message, stale, status, hint, lastGrant }`.
 *   showResult(offer, answer, scene)
 *                             what a finished move leaves in the DOM: a refused or failed unplug's
 *                             words beside the button, and the focus after a check, confirm, use
 *                             or sweep (the scene has already folded the answer in and re-drawn).
 *   noteChange(scene, part)   a line the scene owns changed ('notice' or 'unplug'): draw it in place.
 *   testState()               the Techniques panel's facts for the scene's test snapshot.
 *   unmount()                 removes every listener this renderer added.
 *
 * Local state that is part of no offer lives here: the picked finding and card, and the card being
 * dragged. A press ends in one call of `ctx.perform` with one complete offer, or in nothing.
 */

import { escapeHtml } from '../../utils/escape-html.js';
import { createBoltCanvas } from '../../utils/compromise-bolt.js';
import {
    pendingKey, isOpsBlock, offersSweep, offersScan, rowServices, offersConfirm, findingClassWord, severityWord,
    statusWord, findingSummary, falseReason, severityClass, findingNeeds, needLine, needMark, isFixed,
    FIXED_TEXT, checkTarget, findFinding, techniqueList, accessTag, isTechniqueSession, useTarget,
    parseCheckTarget, parseUseTarget, openWho, workedHere, WORKED_HERE_TEXT, kindLine, kindOpen, workedOn,
    sessionWho, rowFindings
} from './ops-model.js';
import {
    RECORD_GAINED_TEXT,
    CREDENTIAL_GRANT_TEXT,
    SCAN_BAR_TEXT, REQUEST_FAILED_TEXT, SWEEPING_TEXT, SCANNING_TEXT, CHECKING_TEXT, CONFIRMING_TEXT,
    USING_TEXT, UNPLUGGING_TEXT, NEEDS_HEADING, SHARE_LOCKED_TEXT, sessionKeptText, COMPROMISED_TEXT,
    lockBadgeLabel, checkedText, WORKED_TAG_TEXT, workedText, signedInText
} from './view-texts.js';
import {
    CONTROLS, hostAction, resourceAction, downState
} from './view-controls.js';
import {
   
} from './attack-fit.js';
import {
   
} from './attack-words.js';
import { SHAPES } from './cli-gen/local-look.js';
import { advisoryTag, shownWords } from './advisory-tag.js';

/** The tag on a machine a landed email attachment took. */
const PHISH_OPENED_TEXT = 'Opened from your email';

/** The HTML drag events the renderer listens for, in order (a card dropped on a finding is a pointer shortcut). */
export const DRAG_EVENTS = Object.freeze(['dragstart', 'dragend', 'dragover', 'drop']);

// A word longer than this is left out of the nowrap span, so one very long name can still
// break instead of pushing the list sideways on a phone
export const NOWRAP_WORD_MAX = 20;

/**
 * Escaped text with each space-separated word in a nowrap span, so a name can wrap at its
 * spaces but never at a hyphen ("Ledger-Archive", "sign-in"). The text reads the same.
 */
export function wordsHtml(text) {
    return String(text ?? '').split(/(\s+)/).map((part) => {
        if (!part || /^\s+$/.test(part)) return part;
        if (part.length > NOWRAP_WORD_MAX) return escapeHtml(part);
        return `<span class="network-row-word">${escapeHtml(part)}</span>`;
    }).join('');
}

// A host label stays on one line (no break at its hyphen) unless it is too long to fit a phone
// row at all; then it may break like any other very long word
export function hostnameClass(name) {
    return String(name ?? '').length > NOWRAP_WORD_MAX ? 'network-row-hostname-long' : 'network-row-hostname';
}

// The attribute that marks the Unplug button (written once, here)
const UNPLUG_HOOK = 'data-unplug';
const UNPLUG_SELECTOR = `[${UNPLUG_HOOK}]`;
const TECHNIQUES_FOCUS = '@techniques';
const DEVICE_ICON = '/break_escape/assets/objects/network_rack1.png';
const SPRITE_NAME = /^[A-Za-z0-9_-]{1,60}$/;

// "Look round" on a signed-in PC: the button, then four lines, always these four in this order.
// Each is filled from the session's look entries of that line's shapes, so one job can show on two (textContent, never markup).
const LOOK_BUTTON_TEXT = 'Look round';
const LOOKING_TEXT = 'Looking round...';
const READ_BUTTON_TEXT = 'Read the file';
const READING_TEXT = 'Reading the file...';
const LOOK_HEADING = 'This machine';
const said = (v) => (typeof v === 'string' ? v : '');
const LOOK_LINES = Object.freeze([
    { via: 'sudo', label: 'Admin rules for this account', none: 'none', value: (e) => said(e.rule) },
    { via: 'cron', label: 'Timed jobs run as admin', none: 'none this account can change', value: (e) => said(e.job) },
    { via: 'perms', label: 'Programs run as admin', none: 'none this account can change', value: (e) => [said(e.script) || said(e.path), said(e.mode) || said(e.acl)].filter(Boolean).join(' ') },
    { via: 'config', label: 'Settings files', none: 'none with a password', value: (e) => said(e.file) }
]);
// What a tested harmless item shows under it (and a read settings file with no password): what was seen, and why it is
// fine. True in an administrator's session too, and of a tool an admin rule names
const LOOK_ITEM_FINE = Object.freeze({
    cron: 'Only admin can change this script, so an ordinary account can\'t use the job.',
    perms: 'Only admin can change this program.',
    config: 'There is no password in this settings file.'
});
/** An item's words as the player compares them: the job line, the program with its rights, the rule, the file. */
const itemText = (i) => (i.line === 'cron' ? said(i.job) : i.line === 'perms' ? [said(i.path), said(i.rights)].filter(Boolean).join(' ')
    : i.line === 'sudo' ? said(i.rule) : said(i.file));
const lookItemOf = (btn) => btn?.closest?.('[data-look-item]')?.dataset.lookItem || null;

/** The view's `looks` entry for a row: present only for a live PC session in a mission with the feature. */
const lookOf = (view, id) => (view?.looks && Object.prototype.hasOwnProperty.call(view.looks, id) ? view.looks[id] : null);

// The label a control wears while its request is out
export const PENDING_LABELS = Object.freeze({
    sweep: SWEEPING_TEXT, scan: SCANNING_TEXT, check: CHECKING_TEXT, confirm: CONFIRMING_TEXT,
    use: USING_TEXT, unplug: UNPLUGGING_TEXT
});

const cssEscape = (v) => String(v ?? '').replace(/[^\w-]/g, '\\$&');

// Row lookups on the view the server sent (the same reads the scene makes)
const plain = (list) => (Array.isArray(list) ? list : []).filter(r => r && typeof r === 'object' && r.id);
const rowsOf = (view) => plain(view?.hosts);
const ownIdOf = (view) => view?.network?.id ?? null;
const furtherBlocks = (view) => {
    const own = ownIdOf(view);
    return (Array.isArray(view?.networks) ? view.networks : [])
        .filter(b => b && typeof b === 'object' && b.id && (b.id !== own || b.route === 'down'));
};
const ownOpsBlockOf = (view) => {
    const own = ownIdOf(view);
    const b = (Array.isArray(view?.networks) ? view.networks : [])
        .find(x => x && typeof x === 'object' && x.id === own && x.route !== 'down');
    return b && isOpsBlock(b) ? b : null;
};
const ownDownBlockOf = (view) => {
    const own = ownIdOf(view);
    return furtherBlocks(view).find(b => b.id === own && b.route === 'down') || null;
};
const allRowsOf = (view) => {
    const rows = [...rowsOf(view)];
    furtherBlocks(view).forEach(b => { if (b.route !== 'down') rows.push(...plain(b.hosts)); });
    return rows;
};

/** Whether the session the row holds now is the one this finding's attack opened. */
const opensHeld = (row, f) => isTechniqueSession(row?.session) && row.session.finding === f.id;

/** A session win still held: the row's session is this finding's, or it was won too recently to be listed. */
export const sessionHeld = (row, f, worked) => !!worked?.fresh || opensHeld(row, f);

export class PanelsRenderer {
    /**
     * `kinds` is the words and icons of each kind of row, `{ labels, icons, groups }` (the scene
     * owns the tables, which existing tests pin in its source): a kind's name under a row, its
     * icon, and the heading of its group.
     */
    constructor({ labels = {}, icons = {}, groups = {} } = {}) {
        this.kindLabels = labels;
        this.kindIcons = icons;
        this.kindGroups = groups;
        this.root = null;
        this.ctx = null;
        this.game = null;
        this.frame = null;
        this.headerBody = null;
        this.headerStrip = null;
        this.view = null;
        this.offers = [];
        this.scene = {};
        this.selectedFinding = null;
        this.selectedTechnique = null;
        // Ask mode: the finding whose list is open, whether its hint was asked for, the last reason
        this._dragCard = null;
        this._listeners = [];
        this._headerHtml = null;
        this._carry = null;
        this._hadFocus = false;
    }

    // -----------------------------------------------------------------------------------------
    // Mounting and events
    // -----------------------------------------------------------------------------------------

    mount(root, ctx) {
        this.root = root;
        this.game = root;
        this.ctx = ctx;
        this.headerBody = root?.parentNode?.querySelector?.('.network-view-header-body') || null;
        this.headerStrip = this.headerBody ? this.headerBody.parentNode : null;
        // The frame is the column that holds the header strip and the list; with no strip it is the list
        this.frame = this.headerBody ? root.parentNode : root;
        if (!root) return;
        // The unplug notice's live region: outside the redrawn markup, so a screen reader hears it change
        if (this.headerStrip) {
            this.unplugLive = this.headerStrip.ownerDocument.createElement('p');
            this.unplugLive.className = 'network-view-unplug-notice';
            this.unplugLive.setAttribute('aria-live', 'polite');
            this.headerStrip.appendChild(this.unplugLive);
        }
        this._on(root, 'click', (e) => this._onClick(e));
        const drag = {
            dragstart: (e) => this._onDragStart(e),
            dragend: () => { this._dragCard = null; },
            dragover: (e) => { if (this._dragCard && e.target?.closest?.('[data-finding]')) e.preventDefault?.(); },
            drop: (e) => this._onDrop(e)
        };
        for (const name of DRAG_EVENTS) this._on(root, name, drag[name]);
        this._on(this.frame, 'click', (e) => {
            const btn = e.target?.closest?.(UNPLUG_SELECTOR);
            if (!btn || !this.frame.contains(btn)) return;
            e.preventDefault?.();
            const offer = this.offers.find(o => o.action === 'unplug');
            if (offer) this.ctx.perform(offer, undefined);
        });
    }

    unmount() {
        for (const [el, name, fn] of this._listeners) el.removeEventListener(name, fn);
        this._listeners = [];
        this.unplugLive?.remove?.();
        this.unplugLive = null;
        this.ctx = null;
    }

    _on(el, name, fn) {
        el.addEventListener(name, fn);
        this._listeners.push([el, name, fn]);
    }

    /** The offer the view makes for a control, or one built the same way when the list has none (the core's guard decides). */
    offerFor(action, target) {
        const found = this.findOffer(action, target);
        if (found) return found;
        const c = CONTROLS[action];
        return { action, target, ids: {}, label: c ? c.label : '', title: c ? c.title : '', command: null };
    }

    /** The offer in the list for an action and target (a use target is an object, so compared by its key). */
    findOffer(action, target) {
        const key = pendingKey(action, target);
        return this.offers.find(o => o.action === action && pendingKey(o.action, o.target) === key) || null;
    }

    isPending(action, target) {
        return this.findOffer(action, target)?.pending === true;
    }

    _send(offer) {
        return this.ctx ? this.ctx.perform(offer, undefined) : undefined;
    }

    _onClick(e) {
        const game = this.game;
        const btn = e.target?.closest?.('[data-action]');
        if (!btn || !game.contains(btn)) return;
        const act = btn.dataset.action;
        if (act === 'select-technique' || act === 'use' || act === 'select-finding') {
            e.preventDefault?.();
            if (act === 'use') { this.useSelected(); return; }
            if (act === 'select-technique') this.selectTechnique(btn.closest('[data-technique]')?.dataset.technique);
            else this.selectFinding(btn.closest('[data-finding]')?.dataset.finding);
            return;
        }
        if (act === 'sweep') {
            const block = btn.closest('[data-network-id]');
            if (!block || !game.contains(block)) return;
            e.preventDefault?.();
            this._send(this.offerFor('sweep', block.dataset.networkId));
            return;
        }
        const li = btn.closest('[data-host-id], [data-resource-id]');
        const id = li?.dataset.hostId || li?.dataset.resourceId;
        const row = allRowsOf(this.view).find(r => r.id === id);
        if (!row) return;
        e.preventDefault?.();
        if (act === 'scan') {
            this._send(this.offerFor('scan', row.id));
            return;
        }
        if (act === 'confirm') {
            const alias = btn.closest('[data-finding]')?.dataset.finding;
            const hit = alias ? findFinding(this.view, alias) : null;
            if (!hit) return;
            this._send(this.offerFor('confirm', hit.finding.id));
            return;
        }
        if (act === 'look-test') {
            const item = lookItemOf(btn);
            if (item) this._send({ action: act, target: row.id, ids: { item }, label: '', title: '', command: null });
            return;
        }
        if (act === 'check') {
            const service = btn.closest('[data-service]')?.dataset.service;
            if (!service) return;
            this._send(this.offerFor('check', checkTarget(row.id, service)));
            return;
        }
        this._send(this.offerFor(act, row.id));
    }

    /** "Already worked here" beside a card, when it is the card that worked on this finding. */
    workedHtml(cardId, finding) {
        return workedHere(this.view, cardId, finding, this.scene?.workedBy) ? `<span class="network-ask-worked">${WORKED_HERE_TEXT}</span>` : '';
    }

    findingElement(alias) {
        return [...(this.game?.querySelectorAll?.('[data-finding]') || [])].find(x => x.dataset.finding === alias) || null;
    }

    _onDragStart(e) {
        const id = e.target?.closest?.('[data-technique]')?.dataset.technique;
        this._dragCard = id || null;
        try { if (id && e.dataTransfer) { e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', id); } } catch (err) { /* a drag without data still drops */ }
    }

    _onDrop(e) {
        const alias = e.target?.closest?.('[data-finding]')?.dataset.finding;
        const card = this._dragCard;
        this._dragCard = null;
        if (!card || !alias) return;
        e.preventDefault?.();
        this.dropCard(card, alias);
    }

    // -----------------------------------------------------------------------------------------
    // Selection (local state: part of no offer)
    // -----------------------------------------------------------------------------------------

    /** Selection can name only what the view still lists: a finding that went, or a card no longer held, is let go. */
    pruneSelection() {
        if (this.selectedFinding && !findFinding(this.view, this.selectedFinding)) this.selectedFinding = null;
        if (this.selectedTechnique && !techniqueList(this.view).some(t => t.id === this.selectedTechnique)) this.selectedTechnique = null;
    }

    /** Pick a finding by alias (or id) for Use; picking it again lets it go. */
    selectFinding(aliasOrId) {
        const hit = findFinding(this.view, aliasOrId);
        if (!hit) return false;
        this.selectedFinding = this.selectedFinding === hit.finding.id ? null : hit.finding.id;
        this.redraw();
        if (this.selectedFinding) this.scrollUseIntoView();
        return true;
    }

    /** Pick a held card by technique id for Use; picking it again lets it go. */
    selectTechnique(id) {
        if (!techniqueList(this.view).some(t => t.id === id)) return false;
        this.selectedTechnique = this.selectedTechnique === id ? null : id;
        this.redraw();
        if (this.selectedTechnique) this.scrollUseIntoView();
        return true;
    }

    /** Use: the picked card on the picked finding, as one offer. Resolves like the scene's `perform`. */
    async useSelected() {
        if (!this.selectedFinding || !this.selectedTechnique) return { sent: false };
        return this._send(this.offerFor('use', useTarget(this.selectedTechnique, this.selectedFinding)));
    }

    /** A card dropped on a finding (the pointer shortcut): the same pick and the same offer. */
    async dropCard(cardId, findingAlias) {
        const hit = findFinding(this.view, findingAlias);
        if (!hit || !techniqueList(this.view).some(t => t.id === cardId)) return { sent: false };
        this.selectedFinding = hit.finding.id;
        this.selectedTechnique = cardId;
        const out = await this._send(this.offerFor('use', useTarget(cardId, hit.finding.id)));
        if (!out?.sent) this.redraw();
        return out;
    }

    /** Draw again from what the last render was given (a pick changed). */
    redraw() {
        if (this.view) this.render(this.view, this.offers, this.scene);
    }

    /**
     * Bring an element into view with the least movement (a phone-width view puts the Use control
     * and the message below the fold). Nothing moves when it is already visible. The jump is
     * instant, never animated: a smooth scroll would be cut short by the next redraw (which puts
     * the scroll position back) and would ignore prefers-reduced-motion.
     */
    scrollIntoViewSoft(el) {
        if (!el || typeof el.scrollIntoView !== 'function') return false;
        el.scrollIntoView({ block: 'nearest' });
        return true;
    }

    /** After a pick: the Use control into view. */
    scrollUseIntoView() {
        return this.scrollIntoViewSoft(this.game?.querySelector?.('[data-action="use"]'));
    }

    // -----------------------------------------------------------------------------------------
    // Focus
    // -----------------------------------------------------------------------------------------

    /** Which row control has keyboard focus, as { id, action }, so a redraw can give it back. */
    focusedControl() {
        const el = typeof document !== 'undefined' ? document.activeElement : null;
        if (!el || !this.game?.contains?.(el)) return null;
        const btn = el.closest?.('[data-action]');
        if (btn && btn.closest?.('[data-techniques]')) {
            return { id: TECHNIQUES_FOCUS, action: btn.dataset.action, sub: btn.closest('[data-technique]')?.dataset.technique || null };
        }
        const li = btn?.closest?.('[data-host-id], [data-resource-id], [data-network-id]');
        const id = li?.dataset?.hostId || li?.dataset?.resourceId || li?.dataset?.networkId;
        if (!btn) return null;
        const sub = btn.closest('[data-finding]')?.dataset.finding || btn.closest('[data-service]')?.dataset.service || lookItemOf(btn) || null;
        // The same attack is listed under more than one finding, and several under one: name the card too
        const card = btn.closest('[data-technique]')?.dataset.technique || null;
        return id ? { id, action: btn.dataset.action, sub, card } : null;
    }

    /** Gives focus back after a redraw. Only the focus: the panel stays where the player had it, unless `scroll`. */
    restoreFocus(target, { scroll = false } = {}) {
        if (!target) return;
        const match = [...(this.game?.querySelectorAll?.('[data-action]') || [])].find(btn => {
            if (target.id === TECHNIQUES_FOCUS) {
                return !!btn.closest('[data-techniques]') && btn.dataset.action === target.action
                    && (target.sub ?? null) === (btn.closest('[data-technique]')?.dataset.technique || null);
            }
            if (btn.closest('[data-techniques]')) return false;
            const li = btn.closest('[data-host-id], [data-resource-id], [data-network-id]');
            const sub = btn.closest('[data-finding]')?.dataset.finding || btn.closest('[data-service]')?.dataset.service || lookItemOf(btn) || null;
            if ((target.card ?? null) !== (btn.closest('[data-technique]')?.dataset.technique || null)) return false;
            return (li?.dataset.hostId || li?.dataset.resourceId || li?.dataset.networkId) === target.id && btn.dataset.action === target.action
                && (target.sub ?? null) === sub;
        });
        match?.focus?.({ preventScroll: !scroll });
    }

    /** Whether the focus is being shown to the player, as it is on the keyboard (a tap or a click leaves it unmarked). */
    byKeyboard() {
        try { return document.activeElement?.matches?.(':focus-visible') === true; } catch (e) { return false; }
    }

    /** The "This machine" item with this key, on this PC. */
    lookItemElement(hostId, key) {
        return [...(this.game?.querySelectorAll?.('[data-look-item]') || [])]
            .find(el => el.dataset.lookItem === key && el.closest('[data-host-id]')?.dataset.hostId === hostId) || null;
    }

    /** After a Test whose button has gone: the found vulnerability's first control, else the nearest after it (or after the item), else before. */
    focusAfterLook(hostId, key, found, { scroll = false } = {}) {
        const at = document.activeElement;
        // Focus the player has put somewhere else meanwhile is left there
        if (at && at !== document.body && at.isConnected) return false;
        const hit = found ? this.findingElement(findFinding(this.view, found)?.finding.alias) : null;
        const from = hit || this.lookItemElement(hostId, key) || this.readElement(hostId);
        const li = from?.closest('[data-host-id]');
        if (!li) return false;
        const all = [...li.querySelectorAll('[data-action], [data-hint]')].filter(b => !b.disabled && !b.closest('[hidden]'));
        const before = all.filter(b => from.compareDocumentPosition(b) & 2);
        // One the styles hide takes no focus: on to the next
        for (const b of [...all.filter(x => !before.includes(x)), ...before.reverse()]) {
            b.focus({ preventScroll: !scroll });
            if (document.activeElement === b) return true;
        }
        return false;
    }

    /** The host row an ops offer is about: a scan's target, a check's host, a confirm's finding's host. */
    hostOfOffer(offer) {
        if (offer?.action === 'scan') return offer.target;
        if (offer?.action === 'check') return parseCheckTarget(offer.target)?.hostId ?? null;
        if (offer?.action === 'confirm') return findFinding(this.view, offer.target)?.row.id ?? null;
        if (offer?.action === 'use') return findFinding(this.view, parseUseTarget(offer.target)?.finding)?.row.id ?? null;
        return null;
    }

    /** Focus after a move: a check or confirm keeps focus inside its tile; the rest as before. */
    focusAfterOps(offer, answer) {
        const root = this.game;
        const hostId = this.hostOfOffer(offer);
        if (offer?.action === 'use') {
            this.restoreFocus({ id: TECHNIQUES_FOCUS, action: 'use', sub: null }, { scroll: true });
            return;
        }
        if (offer?.action === 'check' || offer?.action === 'confirm') {
            const service = offer.action === 'check' ? parseCheckTarget(offer.target)?.service
                : (answer?.finding?.service ?? findFinding(this.view, offer.target)?.finding.service);
            const tile = [...(root?.querySelectorAll?.('[data-host-id] [data-service]') || [])]
                .find(el => el.closest('[data-host-id]')?.dataset.hostId === hostId && el.dataset.service === service);
            const next = tile ? [...tile.querySelectorAll('[data-action]')].find(b => !b.disabled) : null;
            if (next) { next.focus?.(); return; }
            this.focusAfterMove(hostId);
            return;
        }
        this.focusAfterMove(offer?.target);
    }

    /** After a move redrew the list: focus the first control in the target's row or block, else the next one after it. */
    focusAfterMove(target) {
        const root = this.game;
        if (!root?.querySelectorAll) return;
        const holder = [...root.querySelectorAll('[data-host-id], [data-network-id]')]
            .find(el => el.dataset.hostId === target || el.dataset.networkId === target);
        // A machine on the map is a control too; one in a panel that isn't shown can't take focus
        const controls = [...root.querySelectorAll('[data-action], [data-choose]')].filter(b => !b.disabled && !b.closest('[hidden]'));
        let next = holder ? controls.find(b => holder.contains(b)) : null;
        // A move on a machine whose panel isn't shown: its node on the map takes focus
        if (!next && holder?.closest('[hidden]')) next = controls.find(b => b.dataset.choose === target);
        if (!next && holder) next = controls.find(b => holder.compareDocumentPosition(b) & 4);
        (next || controls[0])?.focus?.();
    }

    // -----------------------------------------------------------------------------------------
    // Drawing
    // -----------------------------------------------------------------------------------------

    render(view, offers, scene) {
        this.view = view || null;
        this.offers = Array.isArray(offers) ? offers : [];
        if (scene) this.scene = scene;
        if (!this.game) return;
        // No view yet (or none any more): only the header strip, where Unplug sits from the start
        if (!this.view) { this.showHeader(''); return; }
        this.pruneSelection();
        const top = this.game.scrollTop ?? 0;
        const focus = this.focusedControl() || this._carry;
        this._hadFocus = !!this.focusedControl();
        const unplugFocused = typeof document !== 'undefined' && !!document.activeElement?.hasAttribute?.(UNPLUG_HOOK);
        // The masked view, once a draw: advisory numbers and a finding's own words are read from it only
        this.seen = this.ctx?.maskedView?.() || null;
        this.draw(this.view);
        this.fillLocal();
        this.game.scrollTop = top;
        this.restoreFocus(focus);
        // A control that is pending is disabled and cannot take focus back; the focus is kept for the redraw that ends the move
        this._carry = (focus && !this.focusedControl() && (this.offers.some(o => o.pending === true)
            || (focus.action === 'look-round' && lookOf(this.view, focus.id)?.busy === true)
            || (focus.action === 'read-settings' && lookOf(this.view, focus.id)?.reading === true)
            || (focus.action === 'look-test' && (lookOf(this.view, focus.id)?.items || []).some(i => i?.key === focus.sub && i.state === 'busy')))) ? focus : null;
        if (unplugFocused) this.frame?.querySelector?.(UNPLUG_SELECTOR)?.focus?.();
        try { this.game.dispatchEvent(new window.Event('network-view-drawn')); } catch (e) { /* a draw with no window has no one listening */ }
    }

    /** The header's text (title, subtitle, lines) with the Unplug button after it, when offered. */
    showHeader(html) {
        if (!this.headerBody) return;
        const full = `${html}${this.unplugHtml()}`;
        this.paintUnplugNotice(full);
        // An unchanged header keeps its button, so a press or focus on Unplug survives
        if (full === this._headerHtml) return;
        this._headerHtml = full;
        this.headerBody.innerHTML = full;
    }

    /** The notice's words, and the strip shrunk to nothing while it has nothing to show (never hidden: the live region is in it). */
    paintUnplugNotice(full = this._headerHtml || '') {
        const notice = this.scene?.unplugNotice || '';
        if (this.unplugLive && this.unplugLive.textContent !== notice) this.unplugLive.textContent = notice;
        if (!this.headerStrip) return;
        this.headerStrip.hidden = false;
        this.headerStrip.classList.toggle('network-view-header-empty', !full.trim() && !notice);
    }

    /** The notice written with the markup, for a mount with no header strip to keep a live region in. */
    unplugNoticeHtml() {
        if (this.unplugLive) return '';
        return `<p class="network-view-unplug-notice" aria-live="polite">${escapeHtml(this.scene?.unplugNotice || '')}</p>`;
    }

    unplugHtml() {
        const offer = this.offers.find(o => o.action === 'unplug');
        if (!offer) return this.unplugNoticeHtml();
        const busy = offer.pending === true;
        const label = busy ? PENDING_LABELS.unplug : offer.label;
        return `
                    <div class="network-view-actions"><button type="button" class="minigame-button network-view-unplug" ${UNPLUG_HOOK}${busy ? ' disabled' : ''}>${label}</button></div>
                    ${this.unplugNoticeHtml()}`;
    }

    /** The padlock badge, the same look for either label. */
    lockBadgeHtml(kind) {
        return `<span class="network-row-locked"><img class="network-row-padlock" src="/break_escape/assets/icons/padlock_32.png" alt=""> ${lockBadgeLabel(kind)}</span>`;
    }

    /** A down tag after a name, or nothing. */
    tagHtml(ds) {
        return ds?.tag ? `<span class="network-row-tag">${escapeHtml(ds.tag)}</span>` : '';
    }

    /** A row's label: its name, the down tag after it, and the line under it. */
    labelHtml(title, sub, ds) {
        return `<span class="network-row-label"><span class="network-row-title"><span class="${hostnameClass(title)}">${escapeHtml(title)}</span>${ds?.tag ? ` ${this.tagHtml(ds)}` : ''}</span>
                        <span class="network-row-name">${escapeHtml(sub)}</span></span>`;
    }

    /** The reason where a control would be, and the held session it keeps. */
    downControlHtml(ds) {
        const kept = ds?.kept ? `<span class="network-row-kept">${escapeHtml(sessionKeptText(ds.kept))}</span>` : '';
        return `<span class="network-row-control">${ds?.reason ? `<span class="network-row-off">${wordsHtml(ds.reason)}</span>` : ''}${kept}</span>`;
    }

    /** A control's text from its offer: the offer's label, or the pending label while its request is out. */
    controlText(action, target) {
        const offer = this.findOffer(action, target);
        if (offer?.pending === true && PENDING_LABELS[action]) return { busy: true, text: PENDING_LABELS[action] };
        return { busy: false, text: offer ? offer.label : (CONTROLS[action]?.label || '') };
    }

    /** The Sweep control of an unswept discovery block (in its pending label while the request is out). */
    sweepHtml(block) {
        if (!offersSweep(block)) return '';
        const { busy, text } = this.controlText('sweep', block.id);
        return `<div class="network-block-ops"${busy ? ' aria-busy="true"' : ''}><button type="button" class="minigame-button network-row-action network-sweep" data-action="sweep"${busy ? ' disabled' : ''}>${text}</button>${busy ? this.scanBarHtml() : ''}</div>`;
    }

    /** The Scan control of a host row in an ops block, or ''. */
    scanHtml(row, block) {
        if (!offersScan(row, block)) return '';
        const { busy, text } = this.controlText('scan', row.id);
        return `<button type="button" class="minigame-button network-row-action network-scan" data-action="scan"${busy ? ' disabled' : ''}>${text}</button>${busy ? this.scanBarHtml() : ''}`;
    }

    /** The Scanning bar: a progress bar with no value, drawn only while a sweep or scan request is out. */
    scanBarHtml() {
        return `<span class="network-scan-bar" role="progressbar" aria-label="${SCAN_BAR_TEXT}"><span class="network-scan-bar-text">${SCAN_BAR_TEXT}</span><span class="network-scan-bar-fill"></span></span>`;
    }

    /** Whether "Look round" goes before the services in the page, so Tab and a screen reader meet it where it is drawn. */
    lookFirst() {
        return false;
    }

    /**
     * A scanned host's service tiles (name, port, product and version), as text. A tile of a
     * responding host offers Check, and lists the findings the player holds for that service.
     */
    servicesHtml(row) {
        const services = rowServices(row);
        if (!services.length) return '';
        return `<ul class="network-service-tiles">${services.map(s => this.tileHtml(row, s)).join('')}</ul>`;
    }

    /**
     * "Look round" on a PC with a live session, and after a look the "This machine" block. Before a
     * look nothing here depends on what the machine holds.
     */
    localHtml(row) {
        const look = lookOf(this.view, row.id);
        if (!look || downState(row).down) return '';
        const busy = look.busy === true;
        // A find is drawn as soon as it is held (the console can make one with a single look); the
        // four lines wait until every look is done
        const found = rowFindings(row).filter(f => f.local === true);
        const list = found.length ? `<ul class="network-findings">${found.map(f => this.findingHtml(row, f)).join('')}</ul>` : '';
        let block = list;
        if (look.done === true) {
            // Every item the Console would list here, each with its own Test (Read for a settings file), drawn the
            // same whatever it is: only its words (filled after the draw) differ, and what its own Test then showed
            const items = Array.isArray(look.items) ? look.items : [];
            const lines = LOOK_LINES.map((l) => {
                const mine = items.filter(i => i?.line === l.via && typeof i.key === 'string');
                const ul = mine.length ? `<ul class="network-look-items">${mine.map(i => this.lookItemHtml(i)).join('')}</ul>` : '';
                return `<p class="network-local-line" data-look-line="${l.via}"></p>${ul}`;
            }).join('');
            block = `<div class="network-local-block"><p class="network-local-head">${LOOK_HEADING}</p>${lines}${list}</div>`;
        }
        return `<div class="network-local"><button type="button" class="minigame-button network-row-action network-look" data-action="look-round"${busy ? ' disabled' : ''}>${busy ? LOOKING_TEXT : LOOK_BUTTON_TEXT}</button>${block}</div>`;
    }

    /** One "This machine" item: its words (filled after the draw), its button while untested, then what the test showed. */
    lookItemHtml(i) {
        const key = escapeHtml(i.key);
        const state = ['busy', 'fine', 'done', 'read'].includes(i.state) ? i.state : 'open';
        const config = i.line === 'config';
        const busy = state === 'busy';
        const button = busy || state === 'open'
            ? `<button type="button" class="minigame-button network-row-action network-look-test" data-action="look-test"${busy ? ' disabled' : ''}>${busy ? (config ? READING_TEXT : CONFIRMING_TEXT) : (config ? READ_BUTTON_TEXT : this.controlText('confirm', null).text)}</button>` : '';
        const shown = state === 'read' ? '<div class="network-look-file"></div>' : '';
        const fine = state === 'fine' || state === 'read' ? '<p class="network-look-fine" role="status"></p>' : '';
        return `<li class="network-look-item" data-look-item="${key}" data-state="${state}"${busy ? ' aria-busy="true"' : ''}><span class="network-look-text"></span>${button}${shown}${fine}</li>`;
    }

    /** The words from the data in the "This machine" blocks, put in as text after each draw. */
    fillLocal() {
        const rows = allRowsOf(this.view);
        for (const li of this.game?.querySelectorAll?.('[data-host-id]') || []) {
            if (!li.querySelector(':scope > .network-local')) continue;
            const row = rows.find(r => r.id === li.dataset.hostId);
            if (!row) continue;
            const look = lookOf(this.view, row.id);
            const entries = Array.isArray(look?.entries) ? look.entries : [];
            const items = Array.isArray(look?.items) ? look.items : null;
            for (const p of li.querySelectorAll('[data-look-line]')) {
                const line = LOOK_LINES.find(l => l.via === p.dataset.lookLine);
                if (items) {
                    // The items are listed under the line; with none, the line says so
                    p.textContent = items.some(i => i?.line === line.via) ? `${line.label}:` : `${line.label}: ${line.none}`;
                    continue;
                }
                const values = entries.filter(e => SHAPES[line.via].includes(e?.shape)).map(e => line.value(e)).filter(Boolean);
                const unread = line.via === 'config' && look?.unread?.length ? look.unread.join('; ') : '';
                p.textContent = `${line.label}: ${unread || values.join('; ') || line.none}`;
            }
            for (const el of li.querySelectorAll('[data-look-item]')) {
                const item = (items || []).find(i => i?.key === el.dataset.lookItem);
                if (!item) continue;
                const words = el.querySelector(':scope > .network-look-text');
                if (words) words.textContent = itemText(item);
                const file = el.querySelector(':scope > .network-look-file');
                if (file) file.textContent = (Array.isArray(item.lines) ? item.lines : []).filter(l => typeof l === 'string').join('\n');
                const fine = el.querySelector(':scope > .network-look-fine');
                if (fine) fine.textContent = LOOK_ITEM_FINE[item.line] || '';
            }
            for (const box of li.querySelectorAll('.network-finding-file')) {
                const alias = box.closest('[data-finding]')?.dataset.finding;
                const f = rowFindings(row).find(x => x.local === true && (x.alias ?? '') === alias);
                box.textContent = (f?.lines || []).filter(l => typeof l === 'string').join('\n');
            }
        }
    }

    /** After "Read the file": what it held, or the settings line of a clean machine, into view. */
    showRead(hostId) {
        const el = this.readElement(hostId);
        return el ? this.scrollIntoViewSoft(el) : false;
    }

    /** After "Look round": the "This machine" block, so its first buttons are not cut off by the panel's edge. */
    showLooked(hostId) {
        const el = this.lookedElement(hostId);
        return el ? this.scrollIntoViewSoft(el) : false;
    }

    /** After a Test that found a vulnerability: that vulnerability, by id. */
    showFinding(id) {
        const el = this.findingElement(findFinding(this.view, id)?.finding.alias);
        return el ? this.scrollIntoViewSoft(el) : false;
    }

    /** After a harmless Test: its answer, if the panel's edge cuts it off. */
    showAnswer(hostId, key) {
        const el = this.lookItemElement(hostId, key);
        return el ? this.scrollIntoViewSoft(el) : false;
    }

    lookedElement(hostId) {
        return [...(this.game?.querySelectorAll?.('[data-host-id]') || [])].find(x => x.dataset.hostId === hostId && x.querySelector('.network-local'))
            ?.querySelector('.network-local-block') || null;
    }

    readElement(hostId) {
        const li = [...(this.game?.querySelectorAll?.('[data-host-id]') || [])].find(x => x.dataset.hostId === hostId && x.querySelector('.network-local'));
        return li?.querySelector('.network-finding-file')?.closest('[data-finding]') || li?.querySelector('.network-look-file')?.closest('[data-look-item]')
            || li?.querySelector('[data-look-line="config"]') || null;
    }

    /** The finding as the masked view holds it, or null (no number then, and no id left in its words). */
    seenFinding(id) {
        return findFinding(this.seen, id)?.finding ?? null;
    }

    /** One finding: alias, class, severity, status (Fixed on a confirmed one), the line, then Confirm, needs or the reason. */
    findingHtml(row, f) {
        const status = f.status === 'confirmed' || f.status === 'false' ? f.status : 'unconfirmed';
        const masked = this.seenFinding(f.id);
        let body = '';
        if (offersConfirm(row, f)) {
            const { busy, text } = this.controlText('confirm', f.id);
            body += `<button type="button" class="minigame-button network-row-action network-confirm" data-action="confirm"${busy ? ' disabled' : ''}>${text}</button>`;
        }
        // Once it has worked, a need that held is history: the worked line says what was gained
        const needs = findingNeeds(f).filter(n => needLine(n) && !(n.met && workedOn(this.view, f, this.scene?.workedBy)));
        if (needs.length) {
            body += `<ul class="network-finding-needs" aria-label="${NEEDS_HEADING}">${needs.map(n => `<li class="network-need network-need-${n.met ? 'met' : 'unmet'}" data-met="${n.met ? 'true' : 'false'}"><span class="network-need-mark" aria-hidden="true">${needMark(n)}</span> <span class="network-need-text">${escapeHtml(needLine(n))}</span></li>`).join('')}</ul>`;
        }
        // A found settings file is read, not attacked: its text (filled after the draw), and no attacks
        body += f.local === true && Array.isArray(f.lines) ? '<div class="network-finding-file"></div>' : this.knownHtml(row, f);
        const reason = shownWords(this.seen, masked, falseReason(f));
        if (reason) body += `<p class="network-finding-reason">${escapeHtml(reason)}</p>`;
        const worked = workedOn(this.view, f, this.scene?.workedBy);
        const workedTag = worked ? ` <span class="network-finding-worked-tag">${WORKED_TAG_TEXT}</span>` : '';
        // A session is credited only to the attack that opened the one held now; once it ends, or another
        // attack's takes its place, the finding keeps just that it worked
        const session = worked?.grant === 'session';
        const held = session && sessionHeld(row, f, worked);
        // The session this machine's Open button now uses is said by name
        const opens = held && opensHeld(row, f) && row.kind === 'pc' && hostAction(row) === 'open' && !downState(row).down;
        // With no gain of this window's own, the grant the server sent says it
        const gain = opens ? signedInText(row.name || row.host || row.id, sessionWho(row.session), CONTROLS.open.label)
            : session && !held ? ''
            : worked?.gain || (worked?.grant === 'credential' ? CREDENTIAL_GRANT_TEXT : worked?.grant === 'record' ? RECORD_GAINED_TEXT : '');
        if (worked) body += `<p class="network-finding-worked" role="status"><span>${escapeHtml(workedText(worked.name))}</span> ${gain && !this.gainSaidElsewhere(f) ? `<span>${escapeHtml(gain)}</span> ` : ''}${worked.also ? `<span>${escapeHtml(worked.also)}</span> ` : ''}${this.accessTagHtml(opens && !this.gainSaidElsewhere(f) ? null : worked.access && (held || !session) ? { access: worked.access } : opens ? row.session : null)}</p>`;
        const picked = this.selectedFinding === f.id;
        const classText = findingClassWord(this.view, f, this.scene?.kindShown);
        const classHtml = classText ? `<span class="network-finding-class">${escapeHtml(classText)}</span> ` : '';
        const riskHtml = f.severity ? `<span class="network-finding-severity ${severityClass(f.severity)}">${escapeHtml(severityWord(f.severity))}</span> ` : '';
        const advisory = advisoryTag(this.seen, masked);
        const advisoryHtml = advisory ? `<span class="network-finding-advisory">${escapeHtml(advisory)}</span> ` : '';
        // The alias is a select control only while a card is held; with none it is the plain chip
        const aliasHtml = techniqueList(this.view).length
            ? `<button type="button" class="network-finding-alias network-finding-select" data-action="select-finding" aria-pressed="${picked ? 'true' : 'false'}">${escapeHtml(f.alias ?? '')}</button>`
            : `<span class="network-finding-alias">${escapeHtml(f.alias ?? '')}</span>`;
        return `<li class="network-finding network-finding-${status}${picked ? ' network-finding-selected' : ''}" data-finding="${escapeHtml(f.alias ?? '')}" data-status="${status}" data-selected="${picked ? 'true' : 'false'}"><span class="network-finding-head">${aliasHtml} ${classHtml}${advisoryHtml}${riskHtml}<span class="network-finding-status">${escapeHtml(statusWord(status))}</span>${isFixed(f) ? ` <span class="network-finding-fixed">${FIXED_TEXT}</span>` : ''}${workedTag}</span><span class="network-finding-summary">${escapeHtml(shownWords(this.seen, masked, findingSummary(f)))}</span>${body}</li>`;
    }

    /** True when a renderer says what a technique got somewhere else (the map's result box). */
    gainSaidElsewhere() { return false; }

    /** Ask mode: the finding's kind, only after two wrong picks on it or a hint asked for it. */
    kindHtml(f) {
        const line = kindOpen(f, this.scene?.kindShown) ? kindLine(f) : '';
        return line ? `<p class="network-finding-kind">${escapeHtml(line)}</p>` : '';
    }

    /**
     * The held card's own picture, from the item in the player's inventory (as the notebook
     * draws it); '' with no such item. A picture that fails to load is taken out (paintBolts).
     */
    cardArtHtml(t) {
        const items = typeof window !== 'undefined' ? window.inventory?.items : null;
        const data = (Array.isArray(items) ? items : []).map(i => i?.scenarioData).find(d => d?.type === 'technique_card'
            && ((d.technique_card || d.id) === t.id || (!!t.itemId && d.id === t.itemId)));
        const file = data?.sprite || data?.type;
        return typeof file === 'string' && SPRITE_NAME.test(file)
            ? `<img class="network-card-art" src="/break_escape/assets/objects/${file}.png" alt="" width="32" height="32">` : '';
    }

    /** The answer to a check, kept on its service tile while the window is open. */
    noteCheck(target, found) {
        const t = parseCheckTarget(target);
        if (!t) return;
        const key = `${t.hostId}\n${t.service}`;
        (this.checked ??= new Map()).set(key, { found, again: this.checked.has(key), before: this.checked.get(key)?.found ?? null });
    }

    checkedHtml(row, s) {
        const said = this.checked?.get(`${row.id}\n${s.name}`);
        const line = said ? checkedText(said.found, said.again, said.before) : '';
        return line ? `<p class="network-service-checked" role="status">${escapeHtml(line)}</p>` : '';
    }

    /** The compromise bolt beside a row's icon: a placeholder the render fills with the canvas (paintBolts). */
    boltHtml(row) {
        return isTechniqueSession(row?.session)
            ? `<span class="network-row-bolt" role="img" aria-label="${COMPROMISED_TEXT}" title="${COMPROMISED_TEXT}"></span>` : '';
    }

    /** The access tag of a session: "admin" when the server says so, nothing otherwise. */
    accessTagHtml(session) {
        const tag = accessTag(session);
        // A machine a landed attachment took says where it came from (the server marks the session)
        const from = session?.phish === true ? `<span class="network-access-tag" data-access="email">${escapeHtml(PHISH_OPENED_TEXT)}</span>` : '';
        return from + (tag ? `<span class="network-access-tag" data-access="admin">${escapeHtml(tag)}</span>` : '');
    }

    /** Draw the bolt canvas into each placeholder the last render made. */
    paintBolts() {
        if (typeof document === 'undefined') return;
        for (const img of this.game?.querySelectorAll?.('.network-card-art') || []) img.addEventListener('error', () => img.remove(), { once: true });
        for (const spot of this.game?.querySelectorAll?.('.network-row-bolt') || []) {
            if (spot.firstChild) continue;
            const canvas = createBoltCanvas(document, 2);
            if (canvas) { canvas.className = 'network-bolt-canvas'; spot.appendChild(canvas); }
        }
    }

    /** The icon of a device row: its sprite when it names a plain object file, else a plain device icon. */
    deviceIcon(row) {
        return typeof row?.sprite === 'string' && SPRITE_NAME.test(row.sprite)
            ? `/break_escape/assets/objects/${row.sprite}.png` : DEVICE_ICON;
    }

    /** A device row: a host with no sign-in; a name, its sprite, Scan in an ops block, then its tiles. */
    deviceRowHtml(row, block) {
        const ds = downState(row);
        const scan = this.scanHtml(row, block);
        const scanBusy = !!scan && this.isPending('scan', row.id);
        const tiles = this.servicesHtml(row);
        return `
                <li class="network-row network-row-host network-row-device${ds.down ? ' network-row-down' : ''}${tiles ? ' network-row-scanned' : ''}" data-host-id="${escapeHtml(row.id)}" data-kind="device"${scanBusy ? ' aria-busy="true"' : ''}>
                    <img class="network-row-icon" src="${escapeHtml(this.deviceIcon(row))}" alt="">${this.boltHtml(row)}
                    ${this.labelHtml(row.name || row.id, '', ds)}
                    ${this.downControlHtml(ds)}${scan ? `<span class="network-row-control">${scan}</span>` : ''}${tiles}
                </li>`;
    }

    rowHtml(row, { block = null } = {}) {
        if (row.kind === 'device') return this.deviceRowHtml(row, block);
        if (row.kind === 'pc') {
            const action = hostAction(row);
            const ds = downState(row);
            let control;
            if (action === 'not_responding' || action === 'off') {
                control = null;
            } else if (action === 'locked') {
                // The same padlock "Locked" badge a locked share shows, in place of the Open
                // button; the server refuses the open until the password is re-entered. The row
                // also offers Sign in (the remote sign-in screen with the held account
                // pre-chosen), so a locked remote session is never stranded.
                control = this.lockBadgeHtml('host')
                    + `<button type="button" class="minigame-button network-row-action" data-action="sign-in">${this.controlText('sign-in', row.id).text}</button>`;
            } else if (action === 'open') {
                const who = openWho(row.session);
                control = `<button type="button" class="minigame-button network-row-action" data-action="open">${this.controlText('open', row.id).text} <span class="network-row-who">(${escapeHtml(who)})</span></button>`;
            } else {
                control = `<button type="button" class="minigame-button network-row-action" data-action="sign-in">${this.controlText('sign-in', row.id).text}</button>`;
            }
            // A powered-down PC is greyed like a no-route row; remote sign-in off stays readable
            const down = ds.down ? ' network-row-down' : '';
            const scan = this.scanHtml(row, block);
            const scanBusy = !!scan && this.isPending('scan', row.id);
            const tiles = this.servicesHtml(row);
            if (control !== null) control = this.accessTagHtml(row.session) + control;
            if (scan && control !== null) control += scan;
            return `
                <li class="network-row network-row-host${down}${tiles ? ' network-row-scanned' : ''}" data-host-id="${escapeHtml(row.id)}" data-kind="pc"${scanBusy ? ' aria-busy="true"' : ''}>
                    <img class="network-row-icon" src="${this.kindIcons.pc}" alt="">${this.boltHtml(row)}
                    ${this.labelHtml(row.host || row.id, row.name || '', ds)}
                    ${control === null ? this.downControlHtml(ds) + (scan ? `<span class="network-row-control">${scan}</span>` : '') : `<span class="network-row-control${action === 'locked' ? ' network-row-control-locked' : ''}">${control}</span>`}${this.lookFirst() ? this.localHtml(row) + tiles : tiles + this.localHtml(row)}
                </li>`;
        }
        const icon = this.kindIcons[row.kind] || this.kindIcons.file_share;
        const kindLabel = this.kindLabels[row.kind] || 'Device';
        let control;
        const action = resourceAction(row);
        if (action !== 'observe') {
            // A locked share: a padlock badge where other rows have a button, and the reason
            // under the share's name as a plain line (not three lines of italics)
            control = action === 'locked'
                ? this.lockBadgeHtml('share')
                : `<button type="button" class="minigame-button network-row-action" data-action="open">${this.controlText('open', row.id).text}</button>`;
        } else {
            control = `<button type="button" class="minigame-button network-row-action" data-action="observe">${this.controlText('observe', row.id).text}</button>`;
        }
        return `
                <li class="network-row network-row-resource${action === 'locked' ? ' network-row-wide' : ''}" data-resource-id="${escapeHtml(row.id)}" data-kind="${escapeHtml(row.kind || '')}">
                    <img class="network-row-icon" src="${icon}" alt="">
                    <span class="network-row-label"><span class="network-row-resource-title">${wordsHtml(row.name || row.id)}</span>
                        <span class="network-row-name">${escapeHtml(kindLabel)}${row.host ? ` on <span class="${hostnameClass(row.host)}">${escapeHtml(row.host)}</span>` : ''}</span>${action === 'locked' ? `
                        <span class="network-row-note">${SHARE_LOCKED_TEXT}</span>` : ''}</span>
                    <span class="network-row-control">${control}</span>
                </li>`;
    }

    // -----------------------------------------------------------------------------------------
    // Results, notices and the test snapshot
    // -----------------------------------------------------------------------------------------

    /**
     * What a finished move leaves in the DOM. The scene has already folded a successful answer
     * into the view and drawn it again. A refused or failed unplug's words go beside its button;
     * after a successful sweep, scan, check, confirm or use, focus stays with the control that was
     * focused (moved on when it went).
     */
    showResult(offer, answer, scene) {
        if (scene) this.scene = scene;
        const action = offer?.action;
        if (action === 'unplug') { this.noteChange(this.scene, 'unplug'); return; }
        if (!answer && ['sweep', 'scan'].includes(action)) { this.showRowNotice(offer, REQUEST_FAILED_TEXT); return; }
        if (!answer || answer.success === false) return;
        if (this._hadFocus && ['sweep', 'scan', 'check', 'confirm', 'use'].includes(action)) this.focusAfterOps(offer, answer);
        // A technique that worked: its line, then the finding's header, stay on screen
        if (action === 'use') {
            const el = this.findingElement(findFinding(this.view, parseUseTarget(offer.target)?.finding)?.finding.alias);
            this.scrollIntoViewSoft(el?.querySelector?.('.network-finding-worked'));
            this.scrollIntoViewSoft(el?.querySelector?.('.network-finding-head'));
        }
    }

    /** A line under the control's row (a request that got no reply); the next draw of the list clears it. */
    showRowNotice(offer, text) {
        const root = this.game || this.frame;
        if (!root?.querySelector) return;
        const row = offer.action === 'scan'
            ? root.querySelector(`[data-host-id="${cssEscape(offer.target)}"]`)
            : root.querySelector(`[data-network-id="${cssEscape(offer.target)}"] .network-block-ops`);
        if (!row) return;
        row.querySelector(':scope > .network-row-notice')?.remove();
        const p = row.ownerDocument.createElement('p');
        p.className = 'network-row-notice';
        p.setAttribute('role', 'status');
        p.textContent = text;
        row.appendChild(p);
    }

    /** A line the scene owns changed: draw it in place, with no redraw of the list. */
    noteChange(scene, part) {
        if (scene) this.scene = scene;
        const s = this.scene || {};
        if (part === 'unplug') {
            if (this.unplugLive) { this.paintUnplugNotice(); return; }
            const el = this.frame?.querySelector?.('.network-view-unplug-notice');
            if (el) el.textContent = s.unplugNotice || '';
            return;
        }
        const el = this.game?.querySelector?.('.network-view-notice');
        if (el) el.textContent = s.notice;
        if (el && s.notice) this.scrollIntoViewSoft(el);
    }

    /**
     * The Techniques panel's facts for getTestState, only when the view holds a card or something is picked:
     * `techniques` (each card's face, its picked flag and the selector of its select control), the picked
     * finding's alias and card, the Use selector with `canUse`, and the last grant. Nothing here says which
     * card fits which finding.
     */
    testState() {
        const cards = techniqueList(this.view);
        if (!cards.length && !this.selectedFinding && !this.selectedTechnique) return {};
        const hit = this.selectedFinding ? findFinding(this.view, this.selectedFinding) : null;
        const card = cards.find(t => t.id === this.selectedTechnique) || null;
        const busy = !!hit && !!card && this.isPending('use', useTarget(card.id, hit.finding.id));
        const g = this.scene?.lastGrant;
        return {
            techniques: cards.map(t => ({
                id: t.id, name: t.name, summary: t.summary, worksOn: t.worksOn, itemId: t.itemId || null,
                selected: t.id === this.selectedTechnique,
                select: `[data-technique="${t.id}"] [data-action="select-technique"]`
            })),
            selectedFinding: hit ? (hit.finding.alias ?? null) : null,
            selectedTechnique: card ? card.id : null,
            use: '[data-techniques] [data-action="use"]',
            canUse: !!hit && !!card && !busy,
            ...(g ? { grant: { hostId: g.hostId, who: g.who, ...(g.access ? { access: g.access } : {}) } } : {})
        };
    }
}
