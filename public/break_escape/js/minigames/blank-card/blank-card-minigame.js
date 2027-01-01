// The card window (EH1 blank cards). It lists the members the server says are available, takes
// one choice of name (and of page, when the server offers more than one), and asks the server to
// make the card. Three modes share it: 'write' (a held blank), 'print' (a worked printer, from
// the laptop) and 'give' (an NPC who hands cards out). With no blank and a printer, write
// becomes print. The server decides everything; this scene only shows the answer.
//
// Params: { mode?, deps? } where deps may inject { api }. No page is preselected, so the window
// never says which one is good. Every server or author string reaches the DOM through textContent.

import { SocialOverlayScene } from '../framework/social-overlay.js';
import { attachMoreBelowCue } from '../../utils/scroll-cue.js';
import { ownBlankPlural } from '../network-view/view-texts.js';

export const ENDPOINT = '/writable_cards';
export const MAX_VERSIONS = 3;
export const STATE_WORDS = Object.freeze({ held: 'made', waiting: 'out', spent: 'scanned', flawed: 'flawed' });
const PICKABLE = new Set(['ready', 'flawed']);
export const TEXT = Object.freeze({
    titles: { write: 'Write a card', print: 'Print a card', give: 'Ask for a card' },
    confirm: { write: 'Write this card', print: 'Print this card', give: 'Ask for this card' },
    who: 'Whose card?',
    page: 'Which page?',
    loading: 'One moment...',
    working: 'Making the card...',
    noNames: 'A card needs the name of a member you have met. Talk to one of them, then come back.',
    noBlank: 'You have no blank cards left.',
    noPrinter: 'Your laptop has no printer it can use.',
    chooseName: 'Choose a name first.',
    choosePage: 'Choose a page first.',
    holdsGiven: 'You still have a card you were given. Put that one to use before asking for another.',
    failed: 'That did not go through. Try again. If it keeps happening, reload the game.',
    done: 'The card for {name} is in your bag.',
    doneTitle: 'Card ready',
    pageMaker: 'Open the page maker'
});

const win = () => (typeof window !== 'undefined' ? window : {});
const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);

function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
}

/**
 * How many blanks are held. The tray draws one for them all, so the count comes from the save the
 * page loaded with, and from the server's answer once a card has been made. A mission with extra
 * blanks (each its own id, own tray slot) gets the count by id (blankCounts) instead.
 */
const countsById = (w) => (w.blankCardCounts && typeof w.blankCardCounts === 'object' ? w.blankCardCounts : null);

export function blanksHeld(blankId, w = win()) {
    const byId = countsById(w);
    if (byId) return Number.isInteger(byId[blankId]) ? byId[blankId] : 0;
    if (Number.isInteger(w.blankCardsHeld)) return w.blankCardsHeld;
    const saved = w.gameScenario?.playerInventory || w.gameScenario?.startItemsInInventory;
    return list(saved).filter((i) => i.id === blankId).length;
}

/** Tray rule: a stack of blanks shows its count; a written card shows its member's initial. */
export function blankCardTrayRule(item, w = win()) {
    const data = item?.scenarioData;
    if (data?.type === 'blank_card') {
        const n = blanksHeld(data.id, w);
        return n > 1 ? { badge: n } : null;
    }
    const name = typeof data?.writtenFor === 'string' ? data.writtenFor.trim() : '';
    return name ? { mark: Array.from(name)[0].toUpperCase() } : null;
}

/**
 * The page maker on a held laptop (an app of kind 'page-builder', or of kind 'blank-card', which
 * prints page cards, as the lodge's "Page maker" does) that shows on its desktop now,
 * as { laptop, app }, or null. The card window offers it so a written card has a page to go to.
 */
export function pageMakerOnLaptop(w = win()) {
    const apps = w.laptopApps;
    if (typeof apps?.visible !== 'function') return null;
    for (const held of list(w.inventory?.items)) {
        const d = held.scenarioData;
        if (d?.laptopDesktop !== true || d.locked === true || !Array.isArray(d.contents)) continue;
        for (const kind of ['page-builder', 'blank-card']) {
            const app = d.contents.find((a) => a?.laptopApp?.kind === kind && typeof a.id === 'string'
                && apps.visible(a, w));
            if (app) return { laptop: held, app };
        }
    }
    return null;
}

/** Put the server's answer on screen: the tray, and any old copy of the card still drawn. */
export function applyMadeCard(body, w = win()) {
    const added = list(body?.added);
    if (Number.isInteger(body?.blanksLeft)) w.blankCardsHeld = body.blanksLeft;
    if (body?.blankCounts && typeof body.blankCounts === 'object') w.blankCardCounts = body.blankCounts;
    for (const item of added) {
        w.showServerItem?.(item);
        for (const room of Object.values(w.rooms || {})) {
            for (const obj of Object.values(room?.objects || {})) {
                if (!item.id || obj?.scenarioData?.id !== item.id) continue;
                obj.setVisible?.(false);
                obj.active = false;
                obj.proximityGhost?.destroy?.();
                delete obj.proximityGhost;
            }
        }
    }
    // The server holds each blank; the tray shows one for them all, so it goes with the last
    // (of its id, when the answer counts by id).
    const byId = countsById(w);
    const gone = (id) => body?.blanksLeft === 0 || (byId && !(byId[id] > 0));
    const removed = (Array.isArray(body?.removed) ? body.removed : []).filter(gone);
    if (removed.length === 0) {
        if (body?.blanksLeft !== 0) w.refreshInventoryTray?.();
        return;
    }
    for (const id of removed) {
        const held = (w.inventory?.items || []).find((i) => i?.scenarioData?.id === id);
        if (held) w.removeFromInventory?.(held);
    }
}

export class BlankCardMinigame extends SocialOverlayScene {
    static framed = true;

    constructor(container, params) {
        const mode = ['print', 'give'].includes(params?.mode) ? params.mode : 'write';
        super(container, { ...(params || {}), title: TEXT.titles[mode] });
        this.mode = mode;
        this.listing = null;
        this.member = null;
        this.version = null;
        this.memberButtons = [];
        this.versionButtons = [];
        this._sending = false;
    }

    get api() {
        return this.params.deps?.api || win().ApiClient || null;
    }

    init() {
        super.init();
        this.container.classList.add('bc-minigame-container');
        const root = el('div', 'bc-root');
        this.gameContainer.appendChild(root);

        const bar = el('div', 'bc-toolbar');
        this.titleEl = el('h2', 'bc-title', TEXT.titles[this.mode]);
        bar.appendChild(this.titleEl);
        this.mountCloseControl(bar, 'Close');
        root.appendChild(bar);

        this.stageEl = el('div', 'bc-stage');
        root.appendChild(this.stageEl);

        const foot = el('div', 'bc-foot');
        this.statusEl = el('div', 'bc-status', TEXT.loading);
        this.statusEl.setAttribute('role', 'status');
        this.statusEl.setAttribute('aria-live', 'polite');
        this.confirmButton = el('button', 'bc-confirm', TEXT.confirm[this.mode]);
        this.confirmButton.type = 'button';
        this.confirmButton.disabled = true;
        this.addEventListener(this.confirmButton, 'click', () => this.make());
        foot.appendChild(this.statusEl);
        // A held blank: the laptop's page maker is one press away (the laptop's own app path)
        if (this.mode === 'write' && pageMakerOnLaptop()) {
            this.pageMakerButton = el('button', 'bc-page-maker', TEXT.pageMaker);
            this.pageMakerButton.type = 'button';
            this.addEventListener(this.pageMakerButton, 'click', () => this.openPageMaker());
            foot.appendChild(this.pageMakerButton);
        }
        foot.appendChild(this.confirmButton);
        root.appendChild(foot);

        this.ready = this.load();
    }

    async load() {
        try {
            this.listing = await this.api.get(ENDPOINT);
            const counts = this.listing?.blankCounts;
            if (counts && typeof counts === 'object') {
                const w = win();
                w.blankCardCounts = counts;
                w.refreshInventoryTray?.();
            }
        } catch (e) {
            this._say(e?.body?.error || TEXT.failed);
            return;
        }
        this._render();
    }

    _render() {
        const listing = this.listing || {};
        const noBlank = this.mode === 'write' && !(listing.blankHeld > 0);
        if (noBlank && listing.canPrint) {
            this.mode = 'print';
            this.titleEl.textContent = TEXT.titles.print;
            this.confirmButton.textContent = TEXT.confirm.print;
        }
        const members = list(listing.members);
        // The giver chooses the page themselves (the server ignores one sent)
        const versions = this.mode === 'give' ? [] : list(listing.versions).slice(0, MAX_VERSIONS);
        this.needsVersion = versions.length > 1;
        // A giver hands out one at a time: say so up front, not after a name is picked
        const holdsGiven = this.mode === 'give' && listing.canGive === false;
        this.blocked = holdsGiven || (this.mode === 'write' && !(listing.blankHeld > 0))
            || (this.mode === 'print' && !listing.canPrint);

        this._cue?.destroy();
        this.stageEl.textContent = '';
        this.listsEl = el('div', 'bc-lists');
        this.stageEl.appendChild(this.listsEl);
        this.memberButtons = [];
        this.versionButtons = [];
        if (members.length) {
            const group = this._group(TEXT.who, 'bc-members');
            for (const member of members) {
                const button = this._choice(member.name, () => this._pick('member', member.id));
                button.dataset.id = member.id;
                const word = STATE_WORDS[member.state];
                if (word) button.appendChild(el('span', 'bc-state', word));
                if (member.state === 'flawed' && member.flaw) button.appendChild(el('span', 'bc-flaw', member.flaw));
                button.disabled = !PICKABLE.has(member.state);
                this.memberButtons.push(button);
                group.appendChild(button);
            }
        }
        if (members.length && this.needsVersion) {
            const group = this._group(TEXT.page, 'bc-pages');
            for (const version of versions) {
                const button = this._choice(version.label, () => this._pick('version', version.id));
                button.dataset.id = version.id;
                // The page itself, so what is off can be read
                if (typeof version.address === 'string') button.appendChild(el('span', 'bc-address', version.address));
                for (const line of Array.isArray(version.lines) ? version.lines : []) {
                    button.appendChild(el('span', 'bc-line', String(line)));
                }
                this.versionButtons.push(button);
                group.appendChild(button);
            }
        }
        this._say(!members.length ? TEXT.noNames : this._greyReason());
        this._refresh();
        // "MORE BELOW" on a short or narrow screen while a choice is out of view
        this._cue = attachMoreBelowCue(this.stageEl);
    }

    _group(label, cls) {
        const set = el('div', `bc-group ${cls}`);
        set.setAttribute('role', 'group');
        set.setAttribute('aria-label', label);
        set.appendChild(el('div', 'bc-label', label));
        this.listsEl.appendChild(set);
        return set;
    }

    _choice(text, onPick) {
        const button = el('button', 'bc-choice');
        button.type = 'button';
        button.setAttribute('aria-pressed', 'false');
        button.appendChild(el('span', 'bc-name', text));
        this.addEventListener(button, 'click', () => { if (!button.disabled && !this._sending) onPick(); });
        return button;
    }

    _pick(kind, id) {
        this[kind] = id;
        const buttons = kind === 'member' ? this.memberButtons : this.versionButtons;
        for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.id === id));
        this._say(this._greyReason());
        this._refresh();
    }

    _refresh() {
        this.confirmButton.disabled = this._sending || this.blocked || !this.member || (this.needsVersion && !this.version);
    }

    _blockedText() {
        if (this.mode === 'print') return TEXT.noPrinter;
        return this.mode === 'give' ? TEXT.holdsGiven : this._noBlankText();
    }

    /** Why the confirm button is grey, or '' when it is not. */
    _greyReason() {
        if (this.blocked) return this._blockedText();
        if (!this.member) return TEXT.chooseName;
        return this.needsVersion && !this.version ? TEXT.choosePage : '';
    }

    cleanup() {
        this._cue?.destroy();
        this._cue = null;
        super.cleanup();
    }

    /**
     * Open the laptop at its page maker. The laptop's desktop opens the app itself (openApp), so
     * the app's close comes back to the desktop as when its icon is pressed.
     */
    openPageMaker() {
        const w = win();
        const found = pageMakerOnLaptop(w);
        if (this._sending || !found || typeof w.startContainerMinigame !== 'function') return false;
        // Starting the laptop ends this window
        w.startContainerMinigame(found.laptop, null, false, true, null, { openApp: found.app.id });
        return true;
    }

    _noBlankText() {
        const own = ownBlankPlural(this.listing?.blankName);
        const said = own ? `You have no ${own} left.` : TEXT.noBlank;
        const more = this.listing?.noBlankLine;
        return typeof more === 'string' && more ? `${said} ${more}` : said;
    }

    _say(text) {
        this.statusEl.textContent = text || '';
    }

    async make() {
        if (this._sending || this.confirmButton.disabled) return;
        this._sending = true;
        this._refresh();
        this._say(TEXT.working);
        const name = list(this.listing?.members).find((m) => m.id === this.member)?.name || '';
        let body;
        const clientTs = win().stateSync?.nextClientTs?.();
        try {
            body = await this.api.post(ENDPOINT, {
                mode: this.mode,
                member: this.member,
                ...(this.version ? { version: this.version } : {})
            });
        } catch (e) {
            // A refusal is the server's plain reason, shown as it is
            this._say(e?.body?.error || TEXT.failed);
            this._sending = false;
            this._refresh();
            return;
        }
        applyMadeCard(body);
        // EH1: the last blank leaving the tray changes a held-item flag
        if (body?.serverGlobals || body?.serverCompletedTasks || body?.serverMissionConcluded) {
            win().stateSync?.applyServerWrites?.(body, clientTs);
        }
        this.close();
        win().gameAlert?.(TEXT.done.replace('{name}', name), 'success', TEXT.doneTitle, 4000);
    }
}

if (typeof window !== 'undefined') {
    // After the module graph has evaluated, so inventory.js has set window.registerTrayRule
    queueMicrotask(() => window.registerTrayRule?.((item) => blankCardTrayRule(item)));
}
