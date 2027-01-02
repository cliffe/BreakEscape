// The OSINT browser (SE design 02; implementation plan Phase 2, packet P2-A).
//
// An in-world browser the player uses to research a target company. Nothing in it is typed:
// the player reads, follows a link, picks a block to note, opens a document's properties, or
// picks a lookup from a short authored list. Every paragraph, staff row, post, result and
// metadata field is a button. Selecting one collects the fact it carries (grantFact, the one
// award path, flip-only) or says there is nothing to use.
//
// Data: params.osint (default window.gameScenario.social.osint). Facts, people and concept
// cards come from `params.social` (default window.gameScenario.social); `social` exists so a
// test can hand in a fixture.
//
// Params the scene reads:
//   siteIds   limit to these site ids (a workstation's minigameData)
//   start     location to open at: 'company', 'company.team', 'social.pierce', '~tools'
//             (default: the saved place, else the first site)
//   social, osint   fixtures
//   returnTo  set by the framework when this was opened as a child
//   answer    { blank, question, callId }: answer mode, opened by a phone call's `# lookup:` tag.
//             A pinned banner shows the question; picking a block whose fact fills `blank` writes
//             returnTo.params.blanks = { [blank]: { value, label } } and closes normally, so the call
//             comes back with it. A fact for another slot says so and the browser stays open.
//             Absent: nothing here changes.
//
// Close and Esc are a normal exit (complete(true)), so a close never logs minigame_failed.
// Scenarios drive tasks off the se_intel_* globals, never off this scene's event.
//
// Every authored string is set with textContent and never goes through displayDashes. Text is the
// pixel font (--se-font-readable); domains, addresses and handles are Source Sans 3 (--se-font-address).

import { SocialOverlayScene } from '../framework/social-overlay.js';
import { writeGlobal } from '../../systems/global-writer.js';
import { grantFact, readyToastText, readyToastTitle } from '../../systems/social-intel.js';
import { formatAddress } from './address-bar.js';
import { createConceptCard } from './concept-card.js';
import {
    STATE_KEY, TOOLS_KEY, toolsAllowed, entryShown, isHeld, readOsintState, listSites,
    visiblePages, locate, keyOf, visitKeys, resolveLink, listTools, portraitStem,
    FEED_READ_PREFIX, createFeedReadTracker, feedFactOf, feedFactRead, feedFactWithdrawn, feedPostInView,
    MYTHOS_FACT_PREFIX, cellOfBlock, assistantName, postMarkedRead
} from './osint-model.js';

// A clue post Mythos has read (the player may open it), and one it has not reached while a run is on the profile
export const FOLD_OPEN = 'Read by Mythos. Open it to check.';
export const FOLD_READING = 'Mythos is reading this feed';
// Posts the player has opened, until the page is reloaded
const UNFOLDED = new Set();
const unfoldKey = (blockId) => `${(typeof window !== 'undefined' && window.breakEscapeConfig?.gameId) || ''}:${blockId}`;
/** Tests: forget the opened posts, as a reload does. */
export function forgetUnfolded() { UNFOLDED.clear(); }

const ICON = '/break_escape/assets/icons/';
// Block `src` and concept-card `image` are relative to assets/ (e.g. "social/osint/foo.png"); site `logo` to assets/logos/.
const ASSETS = '/break_escape/assets/';
const LOGOS = '/break_escape/assets/logos/';

// Brands with a shared logo: any site named or hosted as FriendFace gets it unless the scenario sets its own.
// `logo: false` turns that off: the site shows no logo and its own title.
export function brandLogo(site) {
    if (site?.logo === false) return { logo: null, logoAlt: null };
    if (site?.logo) return { logo: site.logo, logoAlt: site.logoAlt };
    if (/friend\s*face/i.test(`${site?.name || ''} ${site?.title || ''} ${site?.url || ''} ${site?.id || ''}`)) {
        return { logo: 'friendface.png', logoAlt: site?.logoAlt || 'Friendface' };
    }
    return { logo: null, logoAlt: null };
}
const CHARACTERS = '/break_escape/assets/characters/';
// The neutral 32x32 pixel-art silhouette for a person with no headshot (social profiles and posts).
const PLACEHOLDER = '/break_escape/assets/social/friendface_placeholder.png';
const NOTHING = 'Nothing here you can use.';
const WITHDRAWN = 'This no longer counts as evidence.';
const NOTED_WAITING = 'Noted. Adding it to your case file.';

/**
 * A casebook clue granted here directly (its entry already on the page) gets the game's clue notice too: the clue
 * popup or the "Noted" toast, which waits behind the open browser and shows when it closes (owner playtest 29 Dec,
 * point 5: the tutorial's lookup showed none). A withheld cell's claim answer raises its own through grant_fact.
 * Facts outside a deduction case are left as they were.
 */
function noteClueOnClose(res) {
    try { window.deductionRuntime?.noteClue?.(res.id, res.label); } catch (e) { /* the page's own Noted line still shows */ }
}
// A post that shows a dealt clue (postTexts) while its text is on the way, and when it could not be fetched
export const DEALT_LOADING = 'Loading the post...';
export const DEALT_FAILED = 'This post would not load.';
export const DEALT_RETRY = 'Try again';
/** The case has not been dealt yet (or its posts changed since), so the post has nothing to say. */
export const DEALT_NONE = 'Nothing posted here yet.';
/** A dealt post missing from the answer (shown since by a showIf, or a global the server has not caught up on) asks again this many times, then fails. */
const DEALT_REASKS = 2;
/** How long a carried note stays on screen before the call comes back, long enough to read why. */
const CARRY_SHOW_MS = 2600;
const HINT_ID = 'ob-hint-add';

function h(tag, props = {}, ...kids) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else node.setAttribute(k, v === true ? '' : String(v));
    }
    for (const kid of kids.flat()) {
        if (kid === undefined || kid === null || kid === false) continue;
        node.appendChild(typeof kid === 'string' ? document.createTextNode(kid) : kid);
    }
    return node;
}

// An email address or web address inside a sentence is set in the address font, like every other
// address in the game; the words around it keep the readable face (E8 F15).
const ADDRESS_RE = /([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|https?:\/\/[^\s,;)]+)/g;
export function addressify(text) {
    return String(text ?? '').split(ADDRESS_RE).map((part, i) => (i % 2 ? h('span', { class: 'ob-addr', text: part }) : part)).filter((x) => x !== '');
}

const icon = (name) => h('img', { class: 'ob-icon', src: `${ICON}${name}.png`, alt: '', 'aria-hidden': 'true',
    width: 16, height: 16 });

// Reaction keys whose icon failed to load this session: their chips draw the label instead
const MISSING_ICONS = new Set();

const fileName = (url) => {
    const s = String(url || '');
    const i = s.lastIndexOf('/');
    return i === -1 ? s : s.slice(i + 1);
};

export class OsintBrowserMinigame extends SocialOverlayScene {
    /** The wait before asking again for a dealt post missing from the answer, so the server's globals can catch up (tests set 0). */
    static DEALT_REASK_MS = 800;
    /** The longest a re-ask waits on the state sync before asking anyway. */
    static DEALT_SYNC_CAP_MS = 5000;

    constructor(container, params) {
        super(container, params);
        this.place = null;              // { view, site, pageId }
        this._sites = [];
        this._feedback = new Map();     // block id -> { outcome, text } (this session)
        this._collected = [];           // fact ids granted by this browser instance
        this._noteToasted = new Set();  // fact ids already toasted by noteToast
        this._shown = new Map();        // fact id -> block, for every noteable block drawn this session (leaveReminder)
        this._openClaimed = new Set();  // claimOnOpen block ids already claimed this session
        this._mythosReading = null;     // the profile a Mythos run is reading now (mythosFold)
        this._openWaiting = new Set();  // claimOnOpen fact ids whose server claim has not landed yet
        this._notedWaiting = new Map(); // withheld cell id -> block id: its Noted line names the clue once the server's entry lands
        this._openCards = new Set();
        this._propsOpen = false;
        this._dropProps = null;
        this._toolId = null;
        this._flash = null;
        this._last = null;
        this._liveText = '';
        this._visitedNow = [];
        // Friendface reactions (FRIENDFACE_REACTIONS_PLAN.md section 4): chip keys are their
        // data-focus strings. One open chip for the page (with its Esc layer), the keyboard-focused
        // chip, the mouse-hovered chip, the pointer-focus mark and the re-render guard.
        this._rxOpen = null;
        this._namesLayerOff = null;
        this._rxFocus = null;
        this._rxHover = null;
        this._rxPointer = false;
        this._rendering = false;
    }

    // ── data ──────────────────────────────────────────────────────────────
    get social() {
        return this.params.social || (typeof window !== 'undefined' ? window.gameScenario?.social : null) || {};
    }

    get osint() {
        return this.params.osint || this.social.osint || {};
    }

    get globals() {
        return (typeof window !== 'undefined' ? window.gameState?.globalVariables : null) || {};
    }

    get profile() {
        return this.osint.profile || null;
    }

    get toolsOn() {
        return toolsAllowed(this.profile) && Array.isArray(this.osint.tools) && this.osint.tools.length > 0;
    }

    _fact(id) {
        return this.social.intelFacts?.[id] || null;
    }

    _card(id) {
        return (this.social.conceptCards || []).find((c) => c?.id === id) || null;
    }

    _person(id) {
        return (this.social.people || []).find((p) => p?.id === id) || null;
    }

    /** The answer-mode params ({ blank, question, callId }) or null. */
    _answerSpec() {
        const a = this.params?.answer;
        return a && typeof a === 'object' && typeof a.blank === 'string' && a.blank ? a : null;
    }

    // ── lifecycle ─────────────────────────────────────────────────────────
    init() {
        super.init();
        if (this._answerSpec()) {
            // Loaded only in answer mode, so no other use of the browser pulls them in
            this._answerLibP = Promise.all([import('../pretext-prep/pretext-card.js'), import('../mail-client/mail-composer.js')])
                .then(([card, composer]) => { this._answerLib = { blankSlot: card.blankSlot, optionsForSlot: composer.optionsForSlot, heldProvides: composer.heldProvides }; this._carryHeldNotes(); })
                .catch((err) => { console.warn('[osint] answer mode could not load its slot helpers:', err?.message); });
        }
        this.gameContainer.classList.add('osint-browser-game-container');
        this.container.classList.add('osint-browser-container');
        this._sites = listSites(this.osint, { siteIds: this.params.siteIds, profile: this.profile });
        this._buildShell();
        this._loadDealtTexts();
        // A press that ends anywhere (released off the chip, or cancelled) ends the pointer-focus
        // mark: focus moves at the press, so a later keyboard focus is never taken for pointer
        // focus (reactions code review R1 m4). Registered here so cleanup removes it.
        const doc = this.container.ownerDocument || document;
        const endPress = () => { this._rxPointer = false; };
        this.addEventListener(doc, 'pointerup', endPress);
        this.addEventListener(doc, 'pointercancel', endPress);
        const state = readOsintState(this.globals);
        let place = null;
        // start '@home' opens the first site, ignoring the last page visited (the episode's
        // "Back to research", E1-E4 P4-10).
        const start = this.params.start === '@home' ? this._sites[0]?.id : this.params.start;
        // Clues by topic: the opening page (the post that holds the opening clue) comes after the last page visited
        // and before the first site, so a first open lands on it
        const opening = typeof window !== 'undefined' ? window.gameScenario?.deductionCase?.openingPage : null;
        for (const key of [start, this.params.start === '@home' ? null : state.at, opening, this._sites[0]?.id]) {
            if (!key) continue;
            if (key === TOOLS_KEY && !this.toolsOn) continue;
            place = locate(this._sites, key, this.globals);
            if (place) break;
        }
        if (!place && this.toolsOn) place = locate(this._sites, TOOLS_KEY, this.globals);
        this.place = place;
        this._visit(place);
        this._renderStrip();
        this._renderMain();
        const ed = typeof window !== 'undefined' ? window.eventDispatcher : null;
        if (ed?.on) {
            this._postedHandler = (data) => this._onPosted(data);
            ed.on('npc_posted:*', this._postedHandler);
            this._reactedHandler = (data) => this._onReacted(data);
            ed.on('npc_reacted:*', this._reactedHandler);
            this._collectedHandler = (data) => this._onOpenClaimLanded(data);
            ed.on('intel_collected', this._collectedHandler);
        }
    }

    start() {
        super.start();
        this.root?.focus?.();
    }

    // ── shell ─────────────────────────────────────────────────────────────
    _buildShell() {
        const social = this.social;
        const title = h('h2', { class: 'ob-title', text: this.osint.title || 'Browser' });
        const buttons = h('div', { class: 'ob-head-buttons' });
        if (social.intelBoard) {
            const caseLabel = social.intelBoard.labels?.caseButton || 'Case file';
            const caseBtn = h('button', { type: 'button', class: 'ob-case minigame-button', text: caseLabel,
                'aria-label': caseLabel });
            this.addEventListener(caseBtn, 'click', (e) => {
                e.preventDefault?.();
                this.openCaseFile();
            });
            buttons.appendChild(caseBtn);
            this.caseButton = caseBtn;
        }
        const close = this.buildCloseControl();
        buttons.appendChild(close);

        this.addressText = h('span', { class: 'ob-address-text ob-readable', 'data-address': '' });
        const address = h('div', { class: 'ob-address', role: 'group', 'aria-label': 'Address (display only)' },
            h('span', { class: 'ob-address-label', text: 'Address' }), this.addressText);

        this.strip = h('nav', { class: 'ob-strip', 'aria-label': 'Sites' });
        this.main = h('main', { class: 'ob-main', tabindex: '-1' });
        this.live = h('div', { class: 'ob-live', role: 'status', 'aria-live': 'polite' });
        const hint = h('span', { id: HINT_ID, class: 'ob-sr', text: 'Add to notes' });
        const answer = this._answerSpec();
        // Pinned while a call is on hold (textContent: the question is authored text)
        const banner = answer ? h('div', { class: 'ob-answer', role: 'note', 'data-answer-blank': answer.blank,
            text: answer.question || `On hold: find the ${answer.blank}.` }) : null;
        // Says how this look-up ends: pinning the answer (or the X) goes straight back to the call
        const bannerHint = answer ? h('div', { class: 'ob-answer-hint', role: 'note',
            text: 'Pin the answer and you go straight back to the call. The X also goes back.' }) : null;

        // A route object's preview, or its held line (MCI J A): plain text from the starter
        const routeInfo = typeof this.params.routeInfo === 'string' && this.params.routeInfo
            ? h('div', { class: 'ob-route-info', role: 'note', 'data-route-info': '', text: this.params.routeInfo }) : null;
        this.root = h('div', { class: 'ob-root', tabindex: '-1' },
            h('header', { class: 'ob-head' }, title, buttons), routeInfo, banner, bannerHint,
            h('div', { class: 'ob-nav' }, address, this.strip), this.main, this.live, hint);
        this.gameContainer.appendChild(this.root);
        if (routeInfo) this.params.routeInfoBind?.(this.gameContainer);
    }

    _renderStrip() {
        this.strip.textContent = '';
        const here = this.place?.site?.id || null;
        for (const site of this._sites) {
            const btn = h('button', { type: 'button', class: `ob-site${here === site.id && this.place.view !== 'tools' ? ' is-current' : ''}`,
                'data-site': site.id, 'aria-current': here === site.id && this.place.view !== 'tools' ? 'page' : false },
                h('span', { class: 'ob-site-name', text: site.name || site.title || site.id }),
                h('span', { class: 'ob-site-url ob-readable', text: site.url || '' }));
            this.addEventListener(btn, 'click', (e) => { e.preventDefault?.(); this.go(site.id); });
            this.strip.appendChild(btn);
        }
        if (this.toolsOn) {
            const on = this.place?.view === 'tools';
            const btn = h('button', { type: 'button', class: `ob-site ob-tools-button${on ? ' is-current' : ''}`,
                'data-site': 'tools', 'aria-current': on ? 'page' : false },
                h('span', { class: 'ob-site-name', text: 'Tools' }),
                h('span', { class: 'ob-site-url ob-site-sub', text: 'Lookups' }));
            this.addEventListener(btn, 'click', (e) => { e.preventDefault?.(); this.go(TOOLS_KEY); });
            this.strip.appendChild(btn);
        }
        this._arrowNav(this.strip, '.ob-site');
        this._showCurrentSite();
        // The first draw comes before layout, and the pixel font widens the tabs when it loads.
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => this._showCurrentSite());
        if (typeof document !== 'undefined') document.fonts?.ready?.then?.(() => this._showCurrentSite());
    }

    /** On a phone the tabs are one sideways-scrolling row: bring the open site's tab fully into it. */
    _showCurrentSite() {
        const strip = this.strip;
        const tab = strip?.querySelector?.('.ob-site.is-current');
        if (!tab?.getBoundingClientRect || !strip.getBoundingClientRect) return;
        if (!(strip.scrollWidth > strip.clientWidth)) return;
        const s = strip.getBoundingClientRect();
        const t = tab.getBoundingClientRect();
        const GAP = 8;
        if (t.left < s.left + GAP || t.width > s.width) strip.scrollLeft += t.left - s.left - GAP;
        else if (t.right > s.right - GAP) strip.scrollLeft += t.right - s.right + GAP;
    }

    /** Arrow keys move focus along a row or list of buttons; Tab still reaches every one. */
    _arrowNav(root, selector) {
        this.addEventListener(root, 'keydown', (e) => {
            const fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown';
            const back = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
            if (!fwd && !back) return;
            const items = [...root.querySelectorAll(selector)];
            const i = items.indexOf(document.activeElement);
            if (i === -1) return;
            const next = items[(i + (fwd ? 1 : items.length - 1)) % items.length];
            e.preventDefault?.();
            next?.focus?.();
        });
    }

    // ── navigation ────────────────────────────────────────────────────────
    /** Move to a location string. Returns false if it names nothing shown. */
    go(key, { focus = true } = {}) {
        const place = locate(this._sites, key, this.globals);
        if (key === TOOLS_KEY ? !this.toolsOn : !place) return false;
        this._dropProperties();
        this._dropReactionNames();
        // The status line belongs to the page where the note was made (R19 F19-2).
        if (this._hereKey() !== (key === TOOLS_KEY ? TOOLS_KEY : keyOf(place))) {
            this._liveText = '';
            if (this.live) this.live.textContent = '';
        }
        this.place = place;
        this._visit(place);
        this._renderStrip();
        this._renderMain();
        if (focus) this.main.focus?.();
        return true;
    }

    _visit(place) {
        if (!place) return;
        const keys = visitKeys(place);
        const state = readOsintState(this.globals);
        const at = place.view === 'tools' ? state.at : keyOf(place);
        const merged = [...new Set([...state.visited, ...keys])];
        if (merged.length === state.visited.length && at === state.at) return;
        this._visitedNow = merged;
        const raw = this.globals[STATE_KEY];
        const next = { ...(raw && typeof raw === 'object' ? raw : {}), visited: merged };
        if (at) next.at = at;
        writeGlobal(STATE_KEY, next, { openChat: false });
        window.stateSync?.sync?.();
    }

    /** Which page a clue was noted on (clue confirm): another page is another source. */
    _pageVia() {
        const site = this.place?.site?.id;
        return site ? { via: `osint:${site}.${this.place.pageId ?? ''}` } : {};
    }

    get address() {
        if (this.place?.view === 'tools') return '';
        const site = this.place?.site;
        if (!site) return '';
        const page = this.place.view === 'page' ? (site.pages || []).find((p) => p.id === this.place.pageId) : null;
        return formatAddress(site, page);
    }

    // ── Mythos hearsay: folded clue posts ─────────────────────────────────
    /** A Mythos run calls this on the profile it is reading (true), again after each note, and when it ends (false). */
    mythosFold(on) {
        this._mythosReading = on ? this.place?.pageId || null : null;
        if (!this._gone && this.main) this._redrawInPlace();
    }

    _redrawInPlace() {
        const top = this.main.scrollTop;
        this._renderMain();
        this.main.scrollTop = top;
    }

    /**
     * How a clue post is folded: 'note' (Mythos has a note on it; the player may open it), 'reading' (a run on this
     * profile is on) or null (drawn as ever). Only where the mission lets Mythos work on people.
     */
    _foldState(block) {
        if (!block?.id || this.place?.view !== 'social' || block.claimOnOpen === true) return null;
        if (window.gameScenario?.networkView?.assistant?.people !== true) return null;
        const cell = cellOfBlock(block, this.social);
        if (!cell || isHeld(this.globals, cell) || UNFOLDED.has(unfoldKey(block.id))) return null;
        // 'note' only for a post Mythos itself read: the note names it, so this holds in another browser too (a note
        // made before notes named their post has only the mark in this browser). It never reads a live feed post.
        const note = MYTHOS_FACT_PREFIX + cell;
        if (!block.fromFeed && isHeld(this.globals, note)) {
            const post = this.social?.intelFacts?.[note]?.post;
            if (typeof post === 'string' ? post === block.id
                : postMarkedRead(assistantName(window.gameScenario.networkView.assistant), this._profilePerson, block.id)) return 'note';
        }
        return this._mythosReading && this._mythosReading === this.place.pageId ? 'reading' : null;
    }

    /** A folded post: its author and its place, none of its text, and no feed-read mark. */
    _foldedPost(block, state) {
        const id = block.id;
        const item = h('div', { class: `ob-item ob-${block.kind || 'p'} ob-folded-item`, 'data-id': id },
            block.author ? this._postAuthor(block) : null);
        if (state === 'reading') {
            item.appendChild(h('p', { class: 'ob-text ob-folded-wait', text: FOLD_READING }));
            return item;
        }
        const btn = h('button', { type: 'button', class: 'ob-block ob-folded', 'data-id': id, 'data-focus': `block:${id}`,
            text: FOLD_OPEN });
        this.addEventListener(btn, 'click', (e) => {
            e.preventDefault?.();
            UNFOLDED.add(unfoldKey(id));
            this._redrawInPlace();
            // Opening it is reading it, so the clue is noted with the same press. Not while a caller waits for an
            // answer: there a press picks the post as the answer, and the player has not seen it yet.
            if (!this._answerSpec()) this.selectBlock(block);
        });
        item.appendChild(btn);
        return item;
    }

    // ── drawing ───────────────────────────────────────────────────────────
    _renderMain() {
        const keepFocus = this._focusKey();
        this._rendering = true;
        try {
            this._renderBody(keepFocus);
        } finally {
            this._rendering = false;
        }
    }

    _renderBody(keepFocus) {
        // The hovered chip is not kept across a re-render; it comes back on the pointer's next move
        this._rxHover = null;
        this.addressText.textContent = this.address;
        this.main.textContent = '';
        this._drawn = [];
        this.main.setAttribute('aria-label', this._mainLabel());
        const p = this.place;
        if (!p) {
            this.main.appendChild(h('p', { class: 'ob-empty', text: 'There is nothing to browse here.' }));
        } else if (p.view === 'tools') {
            this.main.appendChild(this._toolsView());
        } else if (p.view === 'document') {
            this.main.appendChild(this._documentView(p.site));
        } else if (p.view === 'social') {
            this.main.appendChild(this._socialView(p.site, p.pageId));
        } else {
            this.main.appendChild(this._pageView(p.site, p.pageId));
        }
        this._flash = null;
        this._watchFeedPosts();
        this._restoreFocus(keepFocus);
        // A focused chip that did not come back is no longer focused
        if (this._rxFocus && document.activeElement?.getAttribute?.('data-focus') !== this._rxFocus) this._rxFocus = null;
        this._paintReactions();
    }

    _mainLabel() {
        const p = this.place;
        if (!p) return 'Browser';
        if (p.view === 'tools') return 'Tools';
        return p.site?.name || p.site?.title || p.site?.id || 'Page';
    }

    _focusKey() {
        const a = document.activeElement;
        if (!a || !this.main?.contains?.(a)) return null;
        return a.getAttribute('data-focus') || null;
    }

    _restoreFocus(key) {
        if (!key) return;
        const el = this.main.querySelector(`[data-focus="${key.replace(/"/g, '\\"')}"]`);
        el?.focus?.();
    }

    _siteHeader(site) {
        const head = h('div', { class: 'ob-site-head' });
        const brand = brandLogo(site);
        if (brand.logo) {
            head.appendChild(h('img', { class: 'ob-logo', src: LOGOS + String(brand.logo).replace(/^\/+/, ''),
                alt: brand.logoAlt || '', 'aria-hidden': brand.logoAlt ? false : 'true' }));
        }
        // A logo with alt text is the site's wordmark, so it stands in for the title.
        if (!(brand.logo && brand.logoAlt)) {
            head.appendChild(h('p', { class: 'ob-site-title', text: site.name || site.title || site.id }));
        }
        return head;
    }

    _link(text, key, extra = {}) {
        const a = h('a', { href: '#', class: `ob-link${extra.class ? ' ' + extra.class : ''}`, 'data-focus': `link:${key}`, text });
        if (extra.current) a.setAttribute('aria-current', 'page');
        this.addEventListener(a, 'click', (e) => {
            e.preventDefault?.();
            this.go(key);
        });
        return a;
    }

    _pageView(site, pageId) {
        const wrap = h('article', { class: 'ob-page', 'data-site': site.id });
        wrap.appendChild(this._siteHeader(site));
        const pages = visiblePages(site, this.globals);
        const nav = pages.filter((p) => p.id !== 'archive');
        if (nav.length > 1) {
            const ul = h('ul', { class: 'ob-pagenav', 'aria-label': 'Pages' });
            for (const pg of nav) {
                ul.appendChild(h('li', {}, this._link(pg.title || pg.id, `${site.id}.${pg.id}`, { current: pg.id === pageId })));
            }
            wrap.appendChild(ul);
        }
        const page = pages.find((p) => p.id === pageId);
        if (!page) {
            wrap.appendChild(h('p', { class: 'ob-empty', text: pages.length ? 'This page is not available.' : 'This site has no pages yet.' }));
            return wrap;
        }
        wrap.appendChild(h('h3', { class: 'ob-page-title', tabindex: '-1', text: page.title || page.id }));
        const body = h('div', { class: 'ob-blocks' });
        for (const b of page.blocks || []) this._addBlock(body, b, site);
        wrap.appendChild(body);
        if (pages.some((p) => p.id === 'archive') && pageId !== 'archive') {
            wrap.appendChild(h('footer', { class: 'ob-footer' }, this._link('Archive', `${site.id}.archive`)));
        }
        return wrap;
    }

    _socialView(site, personId) {
        const wrap = h('article', { class: 'ob-page ob-social', 'data-site': site.id });
        wrap.appendChild(this._siteHeader(site));
        const pages = visiblePages(site, this.globals);
        const profile = pages.find((p) => p.id === personId)?.profile;
        // No profile asked for, or the open one has just been hidden (hideIf): the list
        if (!profile) {
            wrap.appendChild(h('h3', { class: 'ob-page-title', tabindex: '-1', text: 'People' }));
            const ul = h('ul', { class: 'ob-profiles', 'aria-label': 'Profiles' });
            for (const pg of pages) ul.appendChild(h('li', { class: 'ob-profile-item' }, this._profileLink(pg.profile)));
            if (!pages.length) ul.appendChild(h('li', { class: 'ob-empty', text: 'No profiles to show yet.' }));
            wrap.appendChild(ul);
            return wrap;
        }
        wrap.appendChild(h('p', { class: 'ob-back' }, this._link('All profiles', site.id)));
        wrap.appendChild(this._profileHeader(profile));
        this._profilePerson = profile.person; // whose page a Mythos read mark is filed under
        const body = h('div', { class: 'ob-blocks' });
        // Heard-of techniques: every post drawn on this profile has been read past
        const heard = (post) => (typeof window !== 'undefined' ? window.heardTechniques : null)?.mentioned(post);
        // Access 9.2 C (plan 8.3): the feed posts revealed so far, newest first, then the authored ones
        // C3 (plan 4): each own post's thread under it, oldest first; a reply to a colleague is
        // listed on its replier's profile with a "Replied to" line and no thread
        for (const post of this._feedPosts(site.id, profile.person)) {
            // A hidden post goes with its reactions and thread
            if (!entryShown(post, this.globals)) continue;
            // So does a reply on its replier's profile, while the post it answers is hidden
            const parent = this._feedPost(post.replyTo);
            if (parent && !entryShown(parent, this.globals)) continue;
            heard(post);
            if (typeof post.replyTo === 'string') {
                body.appendChild(this._replyEntry({ person: profile.person, post }, true));
                continue;
            }
            this._addBlock(body, { kind: 'post', author: profile.person, ...post, fromFeed: true }, site);
            const row = this._reactionRow(post.id);
            if (row) body.appendChild(row);
            const replies = this._feedReplies(post.id).filter((r) => entryShown(r.post, this.globals));
            if (replies.length) {
                const thread = h('div', { class: 'ob-thread', 'aria-label': 'Replies' });
                for (const r of replies) { heard(r.post); thread.appendChild(this._replyEntry(r, false)); }
                body.appendChild(thread);
            }
        }
        const heardIfShown = (b) => { if (entryShown(b, this.globals)) heard(b); };
        for (const post of profile.posts || []) { heardIfShown(post); this._addBlock(body, { kind: 'post', author: profile.person, ...post }, site); }
        for (const b of profile.blocks || []) { heardIfShown(b); this._addBlock(body, b, site); }
        wrap.appendChild(body);
        return wrap;
    }

    /** Revealed feed posts for a profile (systems/social-feed.js), newest first; none: []. */
    _feedPosts(siteId, personId) {
        const feed = this.params.feed || (typeof window !== 'undefined' ? window.socialFeed : null);
        return typeof feed?.postsFor === 'function' ? feed.postsFor(siteId, personId) : [];
    }

    /** One revealed feed post by id (systems/social-feed.js postById); not stored: null. */
    _feedPost(postId) {
        const feed = this.params.feed || (typeof window !== 'undefined' ? window.socialFeed : null);
        return typeof postId === 'string' && typeof feed?.postById === 'function' ? feed.postById(postId) : null;
    }

    /** C3: the thread under one feed post (systems/social-feed.js repliesFor), oldest first; none: []. */
    _feedReplies(postId) {
        const feed = this.params.feed || (typeof window !== 'undefined' ? window.socialFeed : null);
        return typeof feed?.repliesFor === 'function' ? feed.repliesFor(postId) : [];
    }

    /**
     * C3: one reply, as plain text: the replier's headshot and name, then its text. On the
     * replier's own profile (`onProfile`) a "Replied to <poster>" line sits above the text.
     * Replies carry no fact, so nothing here is selectable.
     */
    _replyEntry(reply, onProfile) {
        const post = reply.post || {};
        const to = onProfile && typeof post.replyToPerson === 'string'
            ? h('span', { class: 'ob-line ob-reply-to', text: `Replied to ${this._profileName({ person: post.replyToPerson })}` })
            : null;
        const author = onProfile ? null : h('span', { class: 'ob-line ob-post-author' }, this._headshot({ person: reply.person }),
            h('span', { class: 'ob-profile-name', text: this._profileName({ person: reply.person }) }));
        return h('div', { class: `ob-item ob-post ob-reply${onProfile ? ' ob-reply-own' : ''}`, 'data-post': post.id || '' },
            author, to, h('p', { class: 'ob-text', text: post.text || '' }), this._reactionRow(post.id));
    }

    // ── reactions (FRIENDFACE_REACTIONS_PLAN.md sections 4 and 6) ───────────
    /** A post's reactions (systems/social-feed.js reactionsFor), in key order; none: []. */
    _feedReactions(postId) {
        const feed = this.params.feed || (typeof window !== 'undefined' ? window.socialFeed : null);
        if (typeof feed?.reactionsFor !== 'function' || typeof postId !== 'string') return [];
        const out = feed.reactionsFor(postId);
        return Array.isArray(out) ? out.filter((g) => g && Array.isArray(g.people) && g.people.length) : [];
    }

    /**
     * The chips under one post or reply, then its names line (always there, empty until a chip
     * is open, focused or hovered). Each chip is a button of its own, never inside the post's
     * block button. No reaction, no row.
     */
    _reactionRow(postId) {
        const groups = this._feedReactions(postId);
        if (!groups.length) return null;
        const chips = h('div', { class: 'ob-reaction-chips' });
        const names = h('p', { class: 'ob-reaction-names', 'aria-hidden': 'true' });
        const row = h('div', { class: 'ob-reactions', 'data-post': postId }, chips, names);
        for (const g of groups) chips.appendChild(this._reactionChip(postId, g));
        this.addEventListener(row, 'pointerleave', (e) => {
            if (e.pointerType !== 'mouse' || !this._rowHas(row, this._rxHover)) return;
            this._rxHover = null;
            this._paintRow(row);
        });
        return row;
    }

    _reactionChip(postId, group) {
        const key = `reaction:${postId}:${group.key}`;
        const label = group.label || group.key;
        const who = group.people.map((p) => this._profileName({ person: p.person }));
        const chip = h('button', { type: 'button', class: 'ob-reaction', 'data-focus': key, 'data-key': group.key,
            'aria-label': `${label}, ${who.length}: ${who.join(', ')}` });
        chip._rxNames = `${label}: ${who.join(', ')}`;
        const word = h('span', { class: 'ob-reaction-label', text: label });
        if (MISSING_ICONS.has(group.key)) {
            chip.appendChild(word);
        } else {
            const img = h('img', { class: 'ob-reaction-icon', src: `${ICON}reaction-${group.key}.png`, alt: '',
                width: 32, height: 32 }); // the 16x16 art at a whole 2x (plan section 4)
            // Until the icon exists (or if it fails), the label stands in for it, in the pixel font
            img.addEventListener('error', () => { MISSING_ICONS.add(group.key); img.replaceWith(word); });
            chip.appendChild(img);
        }
        chip.appendChild(h('span', { class: 'ob-reaction-count', text: String(who.length) }));
        this.addEventListener(chip, 'pointerdown', () => { this._rxPointer = true; });
        this.addEventListener(chip, 'focusin', () => {
            if (this._rendering) return;
            if (this._rxPointer) { this._rxPointer = false; return; } // pointer focus shows nothing
            this._rxFocus = key;
            if (this._rxOpen && this._rxOpen !== key) this._closeReactionNames();
            else this._paintReactions();
        });
        this.addEventListener(chip, 'focusout', (e) => {
            if (this._rendering || chip.contains(e.relatedTarget) || this._rxFocus !== key) return;
            this._rxFocus = null;
            this._paintReactions();
        });
        const hover = (e) => {
            if (e.pointerType !== 'mouse' || this._rxHover === key) return;
            this._rxHover = key;
            this._paintReactions();
        };
        this.addEventListener(chip, 'pointerenter', hover);
        this.addEventListener(chip, 'pointermove', hover);
        this.addEventListener(chip, 'click', (e) => {
            e.preventDefault?.();
            if (this._rxOpen === key) {
                this._closeReactionNames();
            } else {
                this._dropReactionNames(); // the old layer goes before the new one is pushed
                this._rxOpen = key;
                this._namesLayerOff = this.pushLayer(() => this._closeReactionNames(), 'reaction-names');
                this._paintReactions();
            }
            this._rxPointer = false;
        });
        return chip;
    }

    _rowHas(row, key) {
        return !!key && [...row.querySelectorAll('.ob-reaction')].some((c) => c.getAttribute('data-focus') === key);
    }

    /** One row's names line and open mark: its open chip, else its focused chip, else its hovered one. */
    _paintRow(row) {
        let show = null;
        for (const chip of row.querySelectorAll('.ob-reaction')) {
            const key = chip.getAttribute('data-focus');
            if (key === this._rxOpen) chip.setAttribute('data-open', '');
            else chip.removeAttribute('data-open');
        }
        for (const key of [this._rxOpen, this._rxFocus, this._rxHover]) {
            if (!this._rowHas(row, key)) continue;
            show = [...row.querySelectorAll('.ob-reaction')].find((c) => c.getAttribute('data-focus') === key);
            break;
        }
        const line = row.querySelector('.ob-reaction-names');
        if (line) line.textContent = show?._rxNames || '';
    }

    _paintReactions() {
        if (!this.main) return;
        for (const row of this.main.querySelectorAll('.ob-reactions')) this._paintRow(row);
    }

    /** Clears the open chip and removes its Esc layer. No DOM work (go() and cleanup() use it). */
    _dropReactionNames() {
        this._rxOpen = null;
        if (this._namesLayerOff) { this._namesLayerOff(); this._namesLayerOff = null; }
    }

    /** The Esc layer's closer, and the click and keyboard-focus route: drop, then redraw the rows. */
    _closeReactionNames() {
        this._dropReactionNames();
        this._paintReactions();
    }

    /** A reaction re-renders an open profile that draws its target (as the post or in a thread). */
    _onReacted(data) {
        const p = this.place;
        if (!this.main || !p || p.view !== 'social' || typeof data?.site !== 'string' || p.site?.id !== data.site) return;
        const people = [data.targetPerson, data.targetReplyToPerson].filter((x) => typeof x === 'string');
        if (people.length && !people.includes(p.pageId)) return;
        const top = this.main.scrollTop;
        this._renderMain();
        if (typeof top === 'number') this.main.scrollTop = top;
    }

    // ── the shown read (a feed post on screen for a moment counts as read) ─────
    /** The tracker, made on first use. A post read here is written as se_feed_read_<fact>, as a tap writes se_intel_<fact>. */
    _feedTracker() {
        if (!this._feedReads) {
            this._feedReads = createFeedReadTracker({
                isRead: (fact) => feedFactRead(this.globals, fact) || feedFactWithdrawn(this.globals, fact),
                onRead: (fact) => this.markFeedRead(fact)
            });
        }
        return this._feedReads;
    }

    /** A feed post counts as read (the dwell, or a Mythos Skip that reads the rest at once): se_feed_read_<fact>, once. */
    markFeedRead(fact) {
        if (typeof fact !== 'string' || !fact) return;
        if (feedFactRead(this.globals, fact) || feedFactWithdrawn(this.globals, fact)) return;
        writeGlobal(`${FEED_READ_PREFIX}${fact}`, true, { openChat: false });
        try { window.stateSync?.sync?.(); } catch (e) { /* a failed save retries on the timer */ }
        // the cracker lists its chips from the keyring's cached answer: ask again so a reopened cracker shows this one
        try { window.keyring?.refresh?.(); } catch (e) { /* a chip appears on the next refresh */ }
    }

    /** Mythos at a person (systems/mythos-people.js): the blocks with an id on the page, in the order drawn. */
    drawnBlocks() {
        return [...(this._drawn || [])];
    }

    /** Mythos at a person: its strip goes at the foot of the browser, in the layout (it takes its own height). */
    mountFoot(el) {
        if (!this.root || !el) return false;
        this.root.insertBefore(el, this.live || null);
        return true;
    }

    /** Is the browser the thing the player is looking at: top minigame, tab visible? */
    _feedReadActive() {
        if (typeof document !== 'undefined' && document.visibilityState && document.visibilityState !== 'visible') return false;
        const fw = typeof window !== 'undefined' ? window.MinigameFramework : null;
        return !fw || fw.currentMinigame === this;
    }

    /** After each render: watch the drawn feed posts. A re-render is a break, so the clocks restart. */
    _watchFeedPosts() {
        this._feedObserver?.disconnect?.();
        this._feedObserver = null;
        const tracker = this._feedTracker();
        tracker.reset();
        if (typeof IntersectionObserver === 'undefined' || !this.main) return;
        const posts = [...this.main.querySelectorAll('[data-feed-fact]')];
        if (!posts.length) return;
        this._feedObserver = new IntersectionObserver((entries) => {
            for (const e of entries) {
                tracker.visible(e.target.getAttribute('data-feed-fact'), feedPostInView(e));
            }
        }, { root: this.main, threshold: Array.from({ length: 21 }, (_, i) => i / 20) }); // 0.05 steps: coarse, about 5% of the post. A tall post's half-the-area test only re-runs when the ratio crosses a step, so it can lag by that much (a post over about 20x the area never reaches the first step while half-covering)
        for (const el of posts) this._feedObserver.observe(el);
        if (!this._feedTimer) this._feedTimer = setInterval(() => this._feedTracker().tick(this._feedReadActive()), 250);
    }

    /** Access 9.2 C: a post made while this profile is open appears without closing the browser. */
    _onPosted(data) {
        const p = this.place;
        if (!this.main || !p || p.view !== 'social' || p.site?.id !== data?.site) return;
        // C3: a reply also re-renders its thread poster's open profile
        if (p.pageId !== data?.person && !(typeof data?.replyToPerson === 'string' && p.pageId === data.replyToPerson)) return;
        // Review C R1 nit: a post arriving while the player reads keeps the scroll position
        const top = this.main.scrollTop;
        this._renderMain();
        if (typeof top === 'number') this.main.scrollTop = top;
    }

    _profileName(profile) {
        const person = this._person(profile.person);
        return profile.name || person?.forms?.full || person?.name || profile.person;
    }

    /** The sprite of a room NPC whose id is this person's id (the client's NPC record), or null. */
    _npcSheet(personId) {
        const w = typeof window !== 'undefined' ? window : null;
        const rec = w?.npcManager?.getNPC?.(personId) || w?.npcManager?.npcs?.get?.(personId);
        return typeof rec?.spriteSheet === 'string' ? rec.spriteSheet : null;
    }

    /**
     * A person's headshot: a 32x32 `<key>_headshot.png`, drawn pixelated at a whole multiple (the
     * CSS sets 64px on profile pages and 32px beside a post). The key comes from the profile's or
     * the person's `avatar` / `character` (portraitStem), else the room NPC with the same id. No
     * key, or a file that fails to load, gives the neutral silhouette, never a broken image.
     */
    _headshot(profile) {
        const stem = this._headshotStem(profile);
        if (!stem) return this._defaultHeadshot();
        const img = h('img', { class: 'ob-headshot', src: `${CHARACTERS}${stem}.png`, alt: '', 'aria-hidden': 'true',
            width: 32, height: 32 });
        img.addEventListener('error', () => { img.replaceWith(this._defaultHeadshot()); });
        return img;
    }

    /** The headshot file stem for a profile or staff row (avatar, character, then the room NPC's sheet), or null. */
    _headshotStem(profile) {
        const person = this._person(profile.person);
        return portraitStem({
            avatar: profile.avatar || person?.avatar,
            character: profile.character || person?.character,
            npcSheet: this._npcSheet(profile.person)
        });
    }

    /**
     * A staff row's face: the 32x32 headshot only when the person has one. Never the silhouette,
     * and a file that fails to load is removed, so a row never shows a broken image.
     */
    _staffFace(block) {
        const stem = block.person ? this._headshotStem({ person: block.person }) : null;
        if (!stem) return null;
        const img = h('img', { class: 'ob-headshot ob-staff-face', src: `${CHARACTERS}${stem}.png`, alt: '',
            'aria-hidden': 'true', width: 32, height: 32 });
        img.addEventListener('error', () => { img.remove(); });
        return img;
    }

    /** A post's poster (`author`, a social.people id): headshot and name, or nothing. */
    _postAuthor(block) {
        if (!block.author) return null;
        return h('span', { class: 'ob-line ob-post-author' }, this._headshot({ person: block.author }),
            h('span', { class: 'ob-profile-name', text: this._profileName({ person: block.author }) }));
    }

    _defaultHeadshot() {
        return h('img', { class: 'ob-headshot ob-headshot-default', src: PLACEHOLDER, alt: '',
            'aria-hidden': 'true', width: 32, height: 32 });
    }

    _profileLink(profile) {
        const a = h('a', { href: '#', class: 'ob-profile-link', 'data-focus': `profile:${profile.person}` },
            this._headshot(profile),
            h('span', { class: 'ob-profile-name', text: this._profileName(profile) }),
            profile.handle ? h('span', { class: 'ob-handle ob-readable', text: profile.handle }) : null);
        this.addEventListener(a, 'click', (e) => {
            e.preventDefault?.();
            this.go(`${this.place.site.id}.${profile.person}`);
        });
        return a;
    }

    _profileHeader(profile) {
        return h('header', { class: 'ob-profile-head' },
            this._headshot(profile),
            h('div', { class: 'ob-profile-who' },
                h('h3', { class: 'ob-page-title', tabindex: '-1', text: this._profileName(profile) }),
                profile.handle ? h('span', { class: 'ob-handle ob-readable', text: profile.handle }) : null,
                profile.bio ? h('p', { class: 'ob-bio ob-readable', text: profile.bio }) : null));
    }

    _documentView(site) {
        const wrap = h('article', { class: 'ob-page ob-document', 'data-site': site.id });
        wrap.appendChild(h('h3', { class: 'ob-page-title ob-readable', tabindex: '-1', text: fileName(site.url) || site.id }));
        const body = h('div', { class: 'ob-blocks' });
        for (const b of site.blocks || []) this._addBlock(body, b, site);
        wrap.appendChild(body);
        if (!this._propsOpen) {
            const open = h('button', { type: 'button', class: 'ob-props-open minigame-button', 'data-focus': 'props-open',
                text: 'Document properties', 'aria-haspopup': 'dialog' });
            this.addEventListener(open, 'click', (e) => { e.preventDefault?.(); this.openProperties(); });
            wrap.appendChild(open);
        } else {
            wrap.appendChild(this._propertiesPanel(site));
        }
        return wrap;
    }

    _propertiesPanel(site) {
        const panel = h('section', { class: 'ob-props', role: 'dialog', 'aria-label': 'Document properties', tabindex: '-1',
            'data-focus': 'props-panel' });
        panel.appendChild(h('h4', { class: 'ob-props-title', text: 'Document properties' }));
        if (site.card) panel.appendChild(this._cardEl(site.card));
        const list = h('ul', { class: 'ob-fields', 'aria-label': 'Properties' });
        for (const f of site.fields || []) {
            list.appendChild(h('li', { class: 'ob-field-item' }, this._selectable({ ...f, kind: 'field' }, site)));
        }
        panel.appendChild(list);
        const done = h('button', { type: 'button', class: 'ob-props-close minigame-button', text: 'Close properties',
            'data-focus': 'props-close' });
        this.addEventListener(done, 'click', (e) => { e.preventDefault?.(); this.closeProperties(); });
        panel.appendChild(done);
        this._arrowNav(list, '.ob-block');
        return panel;
    }

    openProperties() {
        if (this._propsOpen || this.place?.view !== 'document') return;
        this._propsOpen = true;
        this._dropProps = this.pushLayer(() => this.closeProperties(), 'document-properties');
        this._renderMain();
        this.main.querySelector('.ob-props')?.focus?.();
    }

    closeProperties() {
        if (!this._propsOpen) return;
        this._dropProperties();
        this._renderMain();
        this.main.querySelector('[data-focus="props-open"]')?.focus?.();
    }

    _dropProperties() {
        this._propsOpen = false;
        if (this._dropProps) { this._dropProps(); this._dropProps = null; }
    }

    // ── tools panel ───────────────────────────────────────────────────────
    _toolsView() {
        const state = readOsintState(this.globals);
        const { available, locked } = listTools(this.osint, state.visited, this.globals);
        this._toolState = { available: available.map((t) => t.id), locked: locked.map((t) => t.id) };
        const wrap = h('section', { class: 'ob-page ob-tools', 'aria-label': 'Tools' });
        wrap.appendChild(h('h3', { class: 'ob-page-title', tabindex: '-1', text: 'Tools' }));
        wrap.appendChild(h('p', { class: 'ob-tools-note',
            text: 'These show what a lookup would return. Nothing here is typed or sent anywhere.' }));
        if (!available.length) {
            wrap.appendChild(h('p', { class: 'ob-empty', text: 'Nothing to look up yet. Read some pages first.' }));
            return wrap;
        }
        if (!available.some((t) => t.id === this._toolId)) this._toolId = null;
        const list = h('ul', { class: 'ob-tool-list', 'aria-label': 'Lookups' });
        for (const tool of available) {
            const picked = tool.id === this._toolId;
            const btn = h('button', { type: 'button', class: `ob-tool${picked ? ' is-picked' : ''}`, 'data-focus': `tool:${tool.id}`,
                'data-tool': tool.id, 'aria-pressed': String(picked) },
                h('span', { class: 'ob-tool-label ob-readable', text: tool.label || tool.id }));
            this.addEventListener(btn, 'click', (e) => {
                e.preventDefault?.();
                this._toolId = this._toolId === tool.id ? null : tool.id;
                this._renderMain();
                if (this._toolId) this._revealResults();
            });
            list.appendChild(h('li', { class: 'ob-tool-item' }, btn, tool.card ? this._cardEl(tool.card) : null));
        }
        wrap.appendChild(list);
        this._arrowNav(list, '.ob-tool');
        const tool = available.find((t) => t.id === this._toolId);
        if (tool) {
            const results = h('section', { class: 'ob-results', 'aria-label': `Results: ${tool.label || tool.id}` },
                h('h4', { class: 'ob-results-title ob-readable', text: tool.label || tool.id }));
            const items = Array.isArray(tool.results) ? tool.results : [];
            if (!items.length) {
                results.appendChild(h('p', { class: 'ob-empty', text: tool.emptyText || 'No public results.' }));
            } else {
                const ul = h('ul', { class: 'ob-result-list' });
                for (const r of items) ul.appendChild(h('li', {}, this._selectable({ ...r, kind: 'result' }, null)));
                results.appendChild(ul);
                this._arrowNav(ul, '.ob-block');
            }
            wrap.appendChild(results);
        }
        return wrap;
    }

    /**
     * After a lookup: if the results are not all in view, bring their top to the top of the visible
     * part of the page. The tutorial's strip over this browser counts as out of view.
     */
    _revealResults() {
        const main = this.main;
        const el = main?.querySelector?.('.ob-results');
        if (!el || typeof document === 'undefined') return;
        const vh = window.innerHeight;
        const view = () => {
            const m = main.getBoundingClientRect();
            let top = Math.max(m.top, 0);
            let bottom = Math.min(m.bottom, vh);
            const strip = document.querySelector('.tutorial-overlay.tutorial-over-minigame .tutorial-panel')?.getBoundingClientRect();
            if (strip && strip.height > 0) {
                if (strip.top + strip.height / 2 < vh / 2) top = Math.max(top, strip.bottom);
                else bottom = Math.min(bottom, strip.top);
            }
            return { top, bottom };
        };
        const r = el.getBoundingClientRect();
        const v = view();
        if (r.top >= v.top - 1 && r.bottom <= v.bottom + 1) return;
        // The page first; then the shell round it, for what the page cannot scroll
        for (const box of [main, main.closest?.('.minigame-container')]) {
            if (!box) continue;
            const by = el.getBoundingClientRect().top - view().top;
            if (Math.abs(by) < 1) return;
            box.scrollTop += by;
        }
    }

    _cardEl(cardId) {
        const card = this._card(cardId);
        if (!card) return null;
        const c = createConceptCard(card, {
            open: this._openCards.has(card.id),
            onToggle: (id, open) => { if (open) this._openCards.add(id); else this._openCards.delete(id); },
            imageBase: ASSETS
        });
        c.button.setAttribute('data-focus', `card:${card.id}`);
        return c.el;
    }

    // ── blocks ────────────────────────────────────────────────────────────
    // Clue rules (postTexts): a post that shows a dealt clue ships empty with `dealtText`; the server fills it for the
    // workstation this browser was opened at. Asked at each open, so Start over, New mystery and reload see the new deal.
    // Until the answer lands such a post shows a short loading line and is not selectable, so it is never read,
    // claimed (claimOnOpen) or marked Noted while empty. A post that appears later (its showIf turned true while the
    // browser is open) and so is not in the answer is asked for again, with the loading line meanwhile. Only a real
    // failure says the post would not load, with a Try again button.
    _loadDealtTexts() {
        this._dealtTexts = {};
        this._dealtState = 'loading';
        this._dealtReasks = new Map();   // block id -> times asked again
        this._dealtWaiting = new Set();  // block ids the next re-ask is for
        this._dealtNoLauncher = false;   // nothing to ask with, so no Try again
        this._dealtInFlight = false;
        if (!this._hasDealtBlocks()) return;
        this._askDealtTexts(false); // called in init, before the first draw: a refusal found now needs no redraw of its own
    }

    _askDealtTexts(redraw = true) {
        const id = this.params.launcherId;
        const api = typeof window !== 'undefined' ? (window.ApiClient || window.APIClient) : null;
        const settled = (state, again = true) => {
            this._dealtInFlight = false;
            this._dealtState = state;
            if (again && !this._gone) this._renderMain();
        };
        const failed = (why, again = true) => {
            console.warn('[osint] could not load post texts:', why);
            settled('failed', again);
        };
        if (typeof id !== 'string' || !id || !api) { this._dealtNoLauncher = true; failed('no launcher', redraw); return; }
        this._dealtInFlight = true;
        let ask;
        try { ask = api.get(`/osint_texts?launcher=${encodeURIComponent(id)}`); } catch (err) { failed(err?.message, redraw); return; }
        Promise.resolve(ask).then((body) => {
            if (this._gone) return;
            const texts = body && typeof body.texts === 'object' && body.texts ? body.texts : null;
            if (!texts) { failed('no texts in the answer'); return; }
            if (body.notDealt === true) { settled('undealt'); return; }
            Object.assign(this._dealtTexts, Object.fromEntries(Object.entries(texts).filter(([, v]) => typeof v === 'string' && v)));
            settled('loaded');
        }).catch((err) => failed(err?.message));
    }

    /**
     * Asks again for a post the last answer did not have, at most DEALT_REASKS times per post. The state is synced first,
     * so the server has the globals that showed the post; with no sync to call, a short wait instead.
     */
    _reaskDealtTexts(blockId) {
        if (this._gone || (this._dealtReasks.get(blockId) || 0) >= DEALT_REASKS) return;
        this._dealtWaiting.add(blockId);
        if (this._dealtInFlight || this._dealtReaskTimer) return;
        const canSync = typeof window !== 'undefined' && typeof window.stateSync?.sync === 'function';
        this._dealtReaskTimer = setTimeout(async () => {
            for (const id of this._dealtWaiting) this._dealtReasks.set(id, (this._dealtReasks.get(id) || 0) + 1);
            this._dealtWaiting.clear();
            if (canSync) {
                let cap = null;
                try {
                    await Promise.race([window.stateSync.sync(),
                        new Promise((resolve) => { cap = setTimeout(resolve, OsintBrowserMinigame.DEALT_SYNC_CAP_MS); })]);
                } catch (e) { /* ask anyway */ }
                clearTimeout(cap);
            }
            this._dealtReaskTimer = null; // held until here, so nothing else schedules meanwhile
            if (!this._gone && !this._dealtInFlight) this._askDealtTexts();
        }, canSync ? 0 : OsintBrowserMinigame.DEALT_REASK_MS);
    }

    /** Try again: the whole fetch afresh, with the loading line meanwhile. */
    _retryDealtTexts() {
        if (this._dealtInFlight || this._gone) return;
        this._dealtReasks.clear();
        this._dealtState = 'loading';
        this._renderMain();
        this._askDealtTexts();
    }

    /** A dealtText post whose text is not here yet (or did not come): its waiting line, else null. */
    _dealtWaitLine(block) {
        if (block?.dealtText !== true || typeof this._dealtTexts?.[block.id] === 'string') return null;
        if (this._dealtState === 'loading') return DEALT_LOADING;
        if (this._dealtState === 'undealt') return DEALT_NONE;
        if (this._dealtState === 'failed') return DEALT_FAILED;
        // Loaded, but this post was not in the answer: it is asked for again until the asks run out
        const pending = this._dealtInFlight || this._dealtReaskTimer || (this._dealtReasks.get(block.id) || 0) < DEALT_REASKS;
        return pending ? DEALT_LOADING : DEALT_FAILED;
    }

    _hasDealtBlocks() {
        const lists = [];
        for (const site of this._sites || []) {
            lists.push(site.blocks);
            for (const pg of site.pages || []) lists.push(pg?.blocks);
            for (const pr of site.profiles || []) lists.push(pr?.blocks, pr?.posts);
        }
        return lists.some((l) => Array.isArray(l) && l.some((b) => b?.dealtText === true));
    }

    _addBlock(parent, block, site) {
        if (!block || !entryShown(block, this.globals)) return;
        if (block.id) this._drawn?.push(block);
        const fold = this._foldState(block);
        if (fold) {
            parent.appendChild(this._foldedPost(block, fold));
            return;
        }
        const wait = this._dealtWaitLine(block);
        if (wait) {
            // Plain text and no feed-read mark: nothing to read, claim or note until the post is here
            if (wait === DEALT_LOADING && this._dealtState === 'loaded') this._reaskDealtTexts(block.id);
            let retry = null;
            if (wait === DEALT_FAILED && !this._dealtNoLauncher) {
                retry = h('button', { type: 'button', class: 'ob-dealt-retry minigame-button', 'data-focus': `dealt-retry:${block.id}`,
                    text: DEALT_RETRY });
                this.addEventListener(retry, 'click', (e) => { e.preventDefault?.(); this._retryDealtTexts(); });
            }
            parent.appendChild(h('div', { class: 'ob-item ob-post ob-dealt-wait', 'data-dealt': block.id },
                block.author ? this._postAuthor(block) : null, h('p', { class: 'ob-text', text: wait }), retry));
            return;
        }
        if (block.dealtText === true && typeof this._dealtTexts?.[block.id] === 'string') {
            block = { ...block, text: this._dealtTexts[block.id] };
        }
        const kind = block.kind || 'p';
        if (kind === 'h' || kind === 'heading') {
            parent.appendChild(h('h4', { class: 'ob-heading', text: block.text || '' }));
        } else if (kind === 'link') {
            const to = resolveLink(this._sites, site?.id, block.to, this.globals);
            parent.appendChild(to ? h('p', { class: 'ob-linkline' }, this._link(block.text || block.to, to))
                : h('p', { class: 'ob-linkline ob-dead', text: block.text || '' }));
        } else if (kind === 'image') {
            parent.appendChild(h('img', { class: 'ob-image', src: ASSETS + String(block.src || '').replace(/^\/+/, ''),
                alt: block.alt || '', 'aria-hidden': block.alt ? false : 'true' }));
        } else if (kind === 'list') {
            const ul = h('ul', { class: 'ob-list' });
            for (const item of block.items || []) {
                if (typeof item === 'string') ul.appendChild(h('li', { class: 'ob-list-item', text: item }));
                else ul.appendChild(h('li', { class: 'ob-list-item' }, this._selectable({ ...item, kind: 'item' }, site)));
            }
            parent.appendChild(ul);
        } else if (block.id) {
            parent.appendChild(this._selectable(block, site));
        } else if (kind === 'post' && block.author) {
            parent.appendChild(h('div', { class: 'ob-item ob-post' }, this._postAuthor(block),
                h('p', { class: 'ob-text', text: block.text || '' })));
        } else {
            parent.appendChild(h('p', { class: 'ob-text', text: block.text || '' }));
        }
    }

    /**
     * Clues by topic: a `claimOnOpen` block (the opening clue's post) is claimed once when its page is first drawn, with
     * no click. It shows its neutral `text` ("Loading the post") until the fact is held, then the fact's own text. A
     * withheld cell is claimed through the runtime; the page is drawn again when it lands (intel_collected).
     */
    _claimOnOpen(block) {
        const fact = block.fact;
        if (!fact || this._openClaimed.has(block.id)) return;
        this._openClaimed.add(block.id);
        if (isHeld(this.globals, fact)) return;
        const res = grantFact(fact, { scenario: this.params.social ? { social: this.params.social } : null, source: 'osint', ...this._pageVia() });
        if (res.granted) {
            noteClueOnClose(res);
            if (!this._collected.includes(fact)) this._collected.push(fact);
            if (!this._rendering) this._renderMain();
        } else if (res.pending) {
            this._openWaiting.add(fact);
        }
    }

    _onOpenClaimLanded(data) {
        const fact = data?.fact || data?.id;
        if (fact && this._notedWaiting.has(fact)) this._nameNotedClue(fact, data);
        if (!fact || !this._openWaiting.has(fact)) return;
        this._openWaiting.delete(fact);
        if (!this._collected.includes(fact)) this._collected.push(fact);
        if (!this._rendering) this._renderMain();
    }

    /**
     * A withheld cell picked here said "Noted" before the server answered, with nothing on the page to name it by
     * (live fault 9: it repeated the block's own sentence). The server's entry has landed (intel_collected carries its
     * label): the Noted line, the screen-reader line and the note toast now name what was learnt.
     */
    _nameNotedClue(fact, data) {
        const blockId = this._notedWaiting.get(fact);
        this._notedWaiting.delete(fact);
        const entry = this._fact(fact);
        const what = (typeof entry?.text === 'string' && entry.text) || (typeof data?.label === 'string' && data.label !== fact ? data.label : '');
        if (!what) return;
        const subject = typeof data?.subject === 'string' && data.subject && data.subject !== 'the company' ? data.subject : '';
        const text = `Noted: ${subject ? `${subject}: ` : ''}${what}`;
        const prev = this._feedback.get(blockId);
        if (prev && prev.outcome === 'noted') this._feedback.set(blockId, { ...prev, text });
        if (this._last?.blockId === blockId) {
            this._liveText = text;
            if (this.live) this.live.textContent = text;
        }
        if (this.osint.noteToast === true) this._showNoteToast(text);
        if (!this._rendering) this._renderMain();
    }

    /** The lines a selectable block shows: spans, with domains and handles in the readable face. */
    _lines(block) {
        const k = block.kind;
        // A held claimOnOpen block shows its fact's line; a dealt post keeps its author's own words (the fact's line is
        // for the Noted card and the casebook)
        if (block.claimOnOpen === true && block.dealtText !== true && block.fact && isHeld(this.globals, block.fact)) {
            const said = this._fact(block.fact)?.text;
            if (typeof said === 'string' && said) {
                return [...(k === 'post' && block.author ? [this._postAuthor(block)] : []),
                    h('span', { class: 'ob-line ob-post-text ob-readable', text: said })];
            }
        }
        if (k === 'staff') {
            const lines = [h('span', { class: 'ob-line ob-staff-name', text: block.name || '' }),
                block.role ? h('span', { class: 'ob-line ob-staff-role', text: block.role }) : null,
                block.address ? h('span', { class: 'ob-line ob-staff-address ob-readable', text: block.address }) : null];
            const face = this._staffFace(block);
            // No face: the same three spans as ever. With one, the face sits left of the lines.
            if (!face) return lines;
            return [h('span', { class: 'ob-staff-row' }, face, h('span', { class: 'ob-staff-text' }, ...lines))];
        }
        if (k === 'field') {
            const hasLabel = typeof block.label === 'string' && block.label.length > 0;
            const hasValue = block.value !== undefined && block.value !== null && String(block.value).length > 0;
            // A field authored with only `text` (no label/value) would otherwise render as an
            // empty dashed box, hiding the noteable fact behind a blank control (E5-1). Show its
            // text so there is something to read and click.
            if (!hasLabel && !hasValue && typeof block.text === 'string' && block.text.length > 0) {
                return [h('span', { class: 'ob-line ob-field-value ob-readable', text: block.text })];
            }
            return [h('span', { class: 'ob-line ob-field-label', text: block.label || '' }),
                h('span', { class: 'ob-line ob-field-value ob-readable', text: block.value ?? '' })];
        }
        if (k === 'post') {
            return [...(block.author ? [this._postAuthor(block)] : []),
                h('span', { class: 'ob-line ob-post-text ob-readable', text: block.text || '' }),
                block.date ? h('span', { class: 'ob-line ob-post-date', text: block.date }) : null];
        }
        return [h('span', { class: 'ob-line ob-block-text ob-readable', text: block.text || '' })];
    }

    /** Does this block wear the opt-in Pin label? Fact blocks always do; others only without pinFactsOnly. */
    _offersPin(block) {
        return (this.osint.pinHints === true || this._onLaptop()) && (this.osint.pinFactsOnly !== true || !!block.fact);
    }

    /** Opened from the attack laptop, where every post says what a press does. */
    _onLaptop() {
        return !!globalThis.document?.body?.classList?.contains('laptop-app-open');
    }

    _selectable(block, site) {
        const id = block.id;
        const fact = block.fact || null;
        const held = fact ? isHeld(this.globals, fact) : false;
        if (fact) this._shown.set(fact, block);
        // drawn inside a render: claim just after it, so the claim's own redraw never nests in this one
        if (block.claimOnOpen === true && fact && !held && !this._openClaimed.has(id)) queueMicrotask(() => this._claimOnOpen(block));
        const fb = this._feedback.get(id);
        // a topicClues case: with "Noted: <clue>" under the block, the box keeps its tick and drops the second "Noted"
        const namedBelow = !!(this.params.social || window.gameScenario?.social)?.deduction?.topicClues
            && !!fb && typeof fb.text === 'string' && fb.text.startsWith('Noted: ');
        const item = h('div', { class: `ob-item ob-${block.kind || 'p'}${this._flash === id ? ' just-noted' : ''}`, 'data-id': id });
        const feedFact = feedFactOf(block);
        if (feedFact) item.setAttribute('data-feed-fact', feedFact);
        // A visible "pin" affordance (opt-in: osint.pinHints) so it is clear a block can be
        // selected to add it to notes; the 1px screen-reader hint alone left keyboard and sighted
        // users with no cue (E14-M1). The block button is already the control, so the label on it
        // is reachable. Default off keeps every other deployment unchanged.
        // Answer mode (a call on hold): a noted fact block keeps its Pin beside the Noted tick, since
        // pinning it is how the note goes back to the call. Without it, a ring-again after a rejection
        // showed every candidate as Noted with nothing to press, and only hanging up was left (ca03 M1).
        const pinnable = !held || (!!fact && !!this._answerSpec());
        const pin = this._offersPin(block) && pinnable
            ? h('span', { class: 'ob-pin' }, icon('pin'),
                h('span', { class: 'ob-pin-word', text: this.osint.pinLabel || (this.osint.pinHints === true || this._answerSpec() ? 'Pin' : 'Add to notes') }))
            : null;
        const btn = h('button', { type: 'button', class: `ob-block${held ? ' is-noted' : ''}`, 'data-id': id,
            'data-kind': block.kind || 'p', 'data-fact': fact, 'data-focus': `block:${id}`, 'aria-describedby': HINT_ID },
            ...this._lines(block),
            held ? h('span', { class: 'ob-badge' }, icon('mark-tick'), namedBelow ? null : h('span', { class: 'ob-badge-word', text: 'Noted' })) : pin,
            held ? pin : null);
        this.addEventListener(btn, 'click', (e) => {
            e.preventDefault?.();
            this.selectBlock(block);
        });
        item.appendChild(btn);
        if (fb) {
            const mark = fb.wrongAnswer ? 'mark-cross' : ((fb.outcome === 'nothing' || fb.unpinned) ? 'mark-question' : 'mark-tick');
            item.appendChild(h('div', { class: `ob-feedback is-${fb.outcome}${fb.wrongAnswer ? ' is-wrong' : ''}${fb.unpinned ? ' is-unpinned' : ''}`, 'data-for': id },
                icon(mark), h('span', { class: 'ob-feedback-text' }, addressify(fb.text))));
        }
        return item;
    }

    /**
     * Select a block (a click, or the test bridge). Collects its fact through grantFact, which
     * is flip-only, or says why nothing happened.
     */
    selectBlock(block) {
        if (!block?.id) return null;
        if (this._dealtWaitLine(block)) return null; // an empty dealt post is never noted (the test bridge included)
        if (this._foldState(block)) return null; // nor a folded one: it has not been read
        let outcome;
        let text;
        let unpinned = false;
        const fact = block.fact || null;
        const note = typeof block.note === 'string' && block.note ? block.note : null;
        if (feedFactWithdrawn(this.globals, feedFactOf(block))) {
            // The post was served before its clue was withdrawn: no grant, no "Noted"
            outcome = 'nothing';
            text = WITHDRAWN;
        } else if (fact) {
            const info = this._fact(fact);
            const factText = info?.text || block.text || fact;
            const res = grantFact(fact, { scenario: this.params.social ? { social: this.params.social } : null, source: 'osint', ...this._pageVia() });
            // A withheld deduction cell answers { pending: true }: the runtime has claimed it and the
            // server decides, so the player still sees the same "Noted" (nothing else in the result differs).
            if (res.granted && block.fromFeed === true) {
                try { window.keyring?.refresh?.(); } catch (e) { /* a chip appears on the next refresh */ }
            }
            if (res.granted) noteClueOnClose(res);
            if (res.granted || res.pending) {
                outcome = 'noted';
                // A withheld cell has no text here until the server answers: say "Noted" alone, and name the clue
                // when the entry lands (_nameNotedClue), never the block's own sentence again.
                const unnamed = res.pending && !res.granted && !info?.text;
                text = unnamed ? NOTED_WAITING : `Noted: ${factText}`;
                if (unnamed) this._notedWaiting.set(fact, block.id);
                // Once per block (F6, milestone R1): a second click while the server still answers a
                // withheld cell gets `pending` again; it is the same note, not a second one. (grantFact
                // does not hand back the claim promise, so a refusal is not seen here; the runtime warns.)
                if (!this._collected.includes(fact)) this._collected.push(fact);
                this._flash = block.id;
                // Opt-in (osint.noteToast): a line that shows at the moment of recording, for a scenario whose blocks
                // are easy to read without picking (the inline "Noted" line sits under the block, off screen in a long
                // page). It is drawn inside this browser: a game toast would wait behind the open browser and
                // land only on close. A withheld deduction cell (res.pending, every lodge forum pick) has no fact
                // text yet, so it says so plainly. Once per fact: a repeat click on a pending cell stays quiet.
                if (this.osint.noteToast === true && (res.granted || res.pending) && !this._noteToasted.has(fact)) {
                    this._noteToasted.add(fact);
                    this._showNoteToast(res.granted ? `Noted: ${factText}` : 'Noted: added to your notes');
                }
                // The grant_fact action toasts this; the browser calls grantFact
                // itself, so the same line has to fire here (P2-T F4).
                const newlyReady = res.readiness?.newlyReady || [];
                if (newlyReady.length) {
                    window.gameAlert?.(readyToastText(newlyReady, this.params.social ? { social: this.params.social } : null),
                        'success', readyToastTitle(this.params.social ? { social: this.params.social } : null), 6000, { hint: true });
                }
            } else if (isHeld(this.globals, fact)) {
                outcome = 'already';
                // A second block for the same fact (`alsoAwards`, e.g. another staff address that shows the
                // email pattern) just read the line under the first: say so without repeating it.
                text = block.alsoAwards === true ? 'Already noted.' : `Already noted: ${factText}`;
            } else {
                outcome = 'nothing';
                text = NOTHING;
            }
            if (note && outcome !== 'nothing') text = `${text} ${note}`;
        } else if (note) {
            outcome = 'info';
            text = note;
            // A block that wore a Pin label but carries no fact pins nothing: its note says why. Mark the line
            // as "not pinned" (question mark, not the tick that reads as done) so the Pin click does not look
            // like it worked.
            unpinned = this._offersPin(block);
        } else {
            outcome = 'nothing';
            text = NOTHING;
        }
        this._feedback.set(block.id, unpinned ? { outcome, text, unpinned } : { outcome, text });
        this._last = { blockId: block.id, fact, outcome };
        this._liveText = text;
        this.live.textContent = text;
        // A heading that this note newly reveals (a showIf block under the posts) can sit below the fold
        // of a long page; bring it into view so the payoff is not missed (ca00 glimpse reveal).
        const headsBefore = this.main?.querySelectorAll?.('.ob-heading').length || 0;
        this._renderMain();
        const newHead = this.main?.querySelectorAll?.('.ob-heading')?.[headsBefore];
        if (newHead && outcome !== 'nothing') newHead.scrollIntoView?.({ block: 'start' });
        if (fact && outcome !== 'nothing' && this._answerSpec()) this._checkAnswer(block, fact);
        return this._last;
    }

    /**
     * Answer mode: does the fact just picked fill the call's blank? The slot comes from the call
     * spec (blankSlot) and the options from THIS fact's `provides` alone (not every held fact), so
     * the decoy and the real fact give different values. A match writes the blank into the
     * returnTo params and closes normally; anything else leaves the browser open.
     */
    _checkAnswer(block, fact) {
        const run = () => {
            const answer = this._answerSpec();
            const lib = this._answerLib;
            if (!answer || !lib || this._answered) return;
            const social = this.social;
            const specs = Array.isArray(social.pretextNpcs) ? social.pretextNpcs : [];
            const spec = answer.spec || specs.find((c) => c && c.callId === answer.callId) || null;
            const slot = spec ? lib.blankSlot(answer.blank, spec, social.intelFacts) : null;
            const held = lib.heldProvides([fact], social.intelFacts);
            const options = slot ? lib.optionsForSlot({ type: slot.type, about: slot.about }, { entries: held, people: social.people }) : [];
            if (!options.length) {
                const text = 'That doesn\'t answer her question.';
                this._feedback.set(block.id, { outcome: 'info', text, wrongAnswer: true });
                this._last = { ...this._last, answer: 'wrong' };
                this._liveText = text;
                if (this.live) this.live.textContent = text;
                if (this.main) this._renderMain();
                return;
            }
            this._finishAnswer(answer, options[0]);
        };
        if (this._answerLib) run();
        else (this._answerLibP || Promise.resolve()).then(run);
    }

    /** Answer mode: write the picked option into the call's blank and close the browser. */
    _finishAnswer(answer, pick) {
        this._answered = true;
        this._last = { ...this._last, answer: 'right', blank: answer.blank, value: pick.value };
        const back = this.params?.returnTo?.params;
        if (back && typeof back === 'object') back.blanks = { [answer.blank]: { value: pick.value, label: pick.label } };
        this.complete(true);
    }

    /**
     * Answer mode, notes carry across questions: when the browser opens for a question and the player
     * already holds exactly one note that fills the blank (noted earlier, in the prep step or for an
     * earlier question), use it, so it does not have to be picked again. Two or more different values
     * (a real fact and a look-alike) are left for the player to choose between, and so is a note whose
     * value is in answer.tried (given before and rejected or not yet accepted). A short line says what
     * was used, then the call comes back.
     */
    _carryHeldNotes() {
        const answer = this._answerSpec();
        const lib = this._answerLib;
        if (!answer || !lib || this._answered || this._carrying) return;
        const social = this.social;
        const specs = Array.isArray(social.pretextNpcs) ? social.pretextNpcs : [];
        const spec = answer.spec || specs.find((c) => c && c.callId === answer.callId) || null;
        const slot = spec ? lib.blankSlot(answer.blank, spec, social.intelFacts) : null;
        if (!slot) return;
        const facts = social.intelFacts && typeof social.intelFacts === 'object' ? Object.keys(social.intelFacts) : [];
        const held = facts.filter((f) => isHeld(this.globals, f));
        if (!held.length) return;
        const options = lib.optionsForSlot({ type: slot.type, about: slot.about },
            { entries: lib.heldProvides(held, social.intelFacts), people: social.people });
        if (options.length !== 1) return;
        // The one held note is a value already given on this call (or a call before) and caught wrong,
        // or given and not yet accepted: leave the pages open so a different note can be pinned (ca03 M1)
        if (Array.isArray(answer.tried) && answer.tried.includes(options[0].value)) return;
        this._carrying = true;
        this._showNoteToast(`Already in your notes: ${options[0].label}`);
        // The banner line says why the call is about to come back (the toast alone was too small and brief to read)
        const hintEl = this.container.querySelector?.('.ob-answer-hint');
        if (hintEl) hintEl.textContent = `Your notes already answer this: ${options[0].label}. Using that, back to the call…`;
        const t = setTimeout(() => { if (!this._answered && this._carrying) this._finishAnswer(answer, options[0]); }, CARRY_SHOW_MS);
        t?.unref?.();
        this._carryTimer = t;
    }

    /** A short line over the browser (osint.noteToast); replaced by the next, gone after 3.5 s or on close. */
    _showNoteToast(text) {
        try {
            const doc = this.container.ownerDocument || document;
            this._noteToastEl?.remove();
            clearTimeout(this._noteToastTimer);
            const el = doc.createElement('div');
            el.className = 'ob-note-toast';
            el.setAttribute('role', 'status');
            el.textContent = text;
            this.container.appendChild(el);
            this._noteToastEl = el;
            this._noteToastTimer = setTimeout(() => { el.remove(); }, 3500);
            this._noteToastTimer?.unref?.();
        } catch (err) { /* feedback only */ }
    }

    /**
     * Opt-in (osint.leaveReminder, true or the line to show): leaving with noteable blocks drawn but not picked
     * says so once, so a player cannot read a page, walk away and find nothing recorded. Not shown in answer
     * mode (the call is waiting for one pick) or when the browser only steps aside for the case file.
     * @returns {number} how many unrecorded clues were on screen
     */
    _remindUnnoted() {
        const lr = this.osint.leaveReminder;
        if (!lr || this._answerSpec() || this.params.suspended === true) return 0;
        const left = [...this._shown.keys()].filter((f) => !isHeld(this.globals, f) && !this._collected.includes(f)).length;
        if (!left) return 0;
        const base = typeof lr === 'string' && lr
            ? lr
            : 'You left {n} clue{s} on screen that you have not noted. Pick a block to add it to your notes.';
        window.gameAlert?.(base.split('{n}').join(String(left)).split('{s}').join(left === 1 ? '' : 's'),
            'warning', this.osint.leaveReminderTitle || 'Not noted yet', 7000);
        return left;
    }

    complete(success) {
        clearTimeout(this._noteToastTimer);
        clearTimeout(this._carryTimer);
        this._noteToastEl?.remove();
        // Only a call that really closes the browser (the framework ignores a stale instance's)
        if (!this._reminded && window.MinigameFramework?.currentMinigame === this) { this._reminded = true; this._remindUnnoted(); }
        return super.complete(success);
    }

    // ── case file and exit ────────────────────────────────────────────────
    /** Open the intel board on top; its close reopens this browser at the same place. */
    openCaseFile() {
        const params = { mode: 'recon' };
        if (this.params.social) params.social = this.params.social;
        return this.launchChild('intel-board', params);
    }

    _hereKey() {
        if (this.place?.view === 'tools') return TOOLS_KEY;
        return keyOf(this.place);
    }

    saveDraft() {
        // Visits and facts are written as they happen; remember the place for a reopen.
        const state = readOsintState(this.globals);
        const here = this.place?.view === 'tools' ? state.at : keyOf(this.place);
        if (here && here !== state.at) {
            const raw = this.globals[STATE_KEY];
            writeGlobal(STATE_KEY, { ...(raw && typeof raw === 'object' ? raw : {}), visited: state.visited, at: here }, { openChat: false });
            window.stateSync?.sync?.();
        }
    }

    returnParams() {
        const start = this._hereKey();
        return start ? { start } : {};
    }

    closeResult() {
        return { collected: [...this._collected], visited: readOsintState(this.globals).visited };
    }

    // ── test bridge ───────────────────────────────────────────────────────
    getTestState() {
        const state = readOsintState(this.globals);
        const place = this.place;
        const main = this.main;
        const blocks = main ? [...main.querySelectorAll('.ob-block')].map((el) => ({
            id: el.getAttribute('data-id'),
            kind: el.getAttribute('data-kind'),
            fact: el.getAttribute('data-fact') || null,
            noted: el.classList.contains('is-noted')
        })) : [];
        const tools = place?.view === 'tools' && this._toolState ? this._toolState : { available: [], locked: [] };
        return {
            ...super.getTestState(),
            osint: {
                profile: this.profile,
                view: place?.view || null,
                location: this._hereKey(),
                siteId: place?.site?.id || null,
                pageId: place?.pageId || null,
                address: this.address,
                sites: this._sites.map((s) => ({ id: s.id, type: s.type, url: s.url || '' })),
                pages: place?.site ? visiblePages(place.site, this.globals).map((p) => p.id) : [],
                visited: state.visited,
                at: state.at,
                blocks,
                collected: [...this._collected],
                held: Object.keys(this.social.intelFacts || {}).filter((f) => isHeld(this.globals, f)),
                propertiesOpen: this._propsOpen,
                openCards: [...this._openCards],
                tools: { ...tools, picked: this._toolId, toolsOn: this.toolsOn },
                last: this._last,
                live: this._liveText,
                caseFile: !!this.caseButton,
                typedInputs: this.container.querySelectorAll('input, textarea, select, [contenteditable="true"]').length
            }
        };
    }

    cleanup() {
        this._gone = true;
        if (this._dealtReaskTimer) { clearTimeout(this._dealtReaskTimer); this._dealtReaskTimer = null; }
        this.gameContainer?.__routeInfoOff?.(); // J3 R1 M2: end the live route-line watch
        if (this._postedHandler) {
            (typeof window !== 'undefined' ? window.eventDispatcher : null)?.off?.('npc_posted:*', this._postedHandler);
            this._postedHandler = null;
        }
        if (this._reactedHandler) {
            (typeof window !== 'undefined' ? window.eventDispatcher : null)?.off?.('npc_reacted:*', this._reactedHandler);
            this._reactedHandler = null;
        }
        if (this._collectedHandler) {
            (typeof window !== 'undefined' ? window.eventDispatcher : null)?.off?.('intel_collected', this._collectedHandler);
            this._collectedHandler = null;
        }
        this._feedObserver?.disconnect?.();
        this._feedObserver = null;
        if (this._feedTimer) { clearInterval(this._feedTimer); this._feedTimer = null; }
        this._dropReactionNames();
        this._dropProps = null;
        // A call's hold tone ends with the look-up, unless the browser only stepped aside for
        // the case file (the phone also stops it when the call comes back)
        if (this._answerSpec() && this.params.suspended !== true) { try { window.__beHoldTone?.stop?.(); window.__beHoldTone = null; } catch (e) { /* a sound only */ } }
        this.root = null;
        this.main = null;
        super.cleanup();
    }
}

export default OsintBrowserMinigame;
