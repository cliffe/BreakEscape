/**
 * The laptop's Notebook app (EH1 laptop plan s3): the techniques held (and, by name only, those heard of), each held one with its picture, its
 * card's own line and how far it has got, and the questions still to be worked out from evidence
 * (GET /technique_deductions). It never says which machine a technique would fit.
 *
 * Progress comes from GET /network (worksOn, machines, knack, knackAt); where the server sends
 * none, no progress line shows. All scenario and server text goes in with textContent.
 * Reached through window.laptopNotebook (loaded by minigames/index.js), like laptop-apps.js.
 */

import { MinigameScene } from '../framework/base-minigame.js';
import { MinigameFramework } from '../framework/minigame-manager.js';
import { ApiClient } from '../../api-client.js';
import { objectIconUrl, onIconError } from './container-item-image.js';
import { attachMoreBelowCue } from '../../utils/scroll-cue.js';
import { classWord, knackLeftText } from '../network-view/ops-model.js';

const SCENE_TYPE = 'laptop-notebook';
const win = () => (typeof window !== 'undefined' ? window : {});
const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** A refused pick: the reply, and where to look again when the question says. */
const refusalLines = (body) => ({ said: text(body?.reply) || text(body?.error) || FAILED_TEXT, look: text(body?.lookAgain) });

export const EMPTY_TEXT = 'Techniques you learn go here. They turn up in notes, on machines and from people.';
export const KNACK_TEXT = 'You have the knack: a check now settles what this fits.';
export const TALK_TEXT = 'For talking to people';
/** The one line over the tree: what techniques are, and how the page reads. */
export const TREE_NOTE = "Techniques are methods you've learned. Each one says what it does and where it can be used.";
export const MACHINES_SUB = "Use these on machines, once you're on their network.";
/** Said instead only when the player holds a laptop with the Networks app. */
export const MACHINES_LAPTOP_SUB = "Use these on machines, from your laptop's Networks app.";
/** The key at the foot: what the star gives (NetworkOps ops_knack_settle!). */
export const KNACK_KEY_TEXT = 'the knack: a check confirms what it fits, on its own';
export const PEOPLE_SUB = 'Use these when you talk to people, by what you choose to say.';
export const HEARD_TEXT = 'Heard of. Find its card to use it.';
const FAILED_TEXT = "That didn't go through. Try again.";

/** Technique cards held, one per technique, in the order they were picked up. */
export function heldTechniques(w = win()) {
    const seen = new Set();
    const out = [];
    for (const item of Array.isArray(w.inventory?.items) ? w.inventory.items : []) {
        const d = item?.scenarioData;
        if (d?.type !== 'technique_card') continue;
        const key = text(d.technique_card) || text(d.id);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push({ key, card: d });
    }
    return out;
}

/** MACHINES_SUB, or the laptop's line when the player has that app. */
export function machinesSub(w = win()) {
    const laptop = (Array.isArray(w.inventory?.items) ? w.inventory.items : []).some((item) => {
        const d = item?.scenarioData;
        return d?.laptopDesktop === true && Array.isArray(d.contents)
            && d.contents.some((app) => app?.laptopApp?.kind === 'networks');
    });
    return laptop ? MACHINES_LAPTOP_SUB : MACHINES_SUB;
}

/** How far a technique has got, from its GET /network row; null when the server says nothing. */
export function progressText(row) {
    if (!row) return null;
    if (row.worksOn?.class === 'talk') return TALK_TEXT;
    if (row.knack === true) return KNACK_TEXT;
    if (!Number.isInteger(row.knackAt)) return null;
    const n = Array.isArray(row.machines) ? row.machines.length : 0;
    if (!n) return 'Not used on a network yet';
    const left = Math.max(1, row.knackAt - n);
    return `Worked on ${n} ${n === 1 ? 'machine' : 'machines'}. ${knackLeftText(left)}.`;
}

// A mission with no questions answers `available: false` (a 404 from older servers): asked once, then left alone
let unavailableFor = null;
const gameKey = (w) => String(w.breakEscapeConfig?.gameId ?? 'local');

/** The open (unsolved) questions; [] when the mission has none, null when the ask failed. */
export async function openQuestions(w = win()) {
    if (unavailableFor === gameKey(w)) return [];
    try {
        const res = await ApiClient.get('/technique_deductions');
        if (res?.available === false) { unavailableFor = gameKey(w); return []; }
        const list = Array.isArray(res?.deductions) ? res.deductions : [];
        return list.filter((q) => q && text(q.id) && !q.solved && Array.isArray(q.options));
    } catch (e) {
        if (e?.status === 404) { unavailableFor = gameKey(w); return []; }
        return null;
    }
}

function el(tag, cls, content) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (content != null) node.textContent = content;
    return node;
}

export class LaptopNotebookMinigame extends MinigameScene {
    static consoleWindow = true;
    static consoleWindowFill = true;

    constructor(container, params) {
        super(container, { title: params?.from === 'hud' ? 'Techniques' : 'Notebook', cancelText: 'Close', ...params });
        // 'hud' (the Techniques button) or the laptop desktop; either way it opens on Techniques.
        // The notebook arms no way back itself: the laptop desktop does, before it starts it.
        this.from = params?.from === 'hud' ? 'hud' : 'laptop';
        this.tab = 'techniques';
        this.rows = {};
        this.questions = [];
        this.wrong = new Map();
        this.fresh = new Set();
        this.learned = [];
        this.busy = null;
        this.closed = false;
    }

    // Titled as it was opened: the Techniques button, or the laptop's Notebook icon
    consoleTitle() {
        return this.from === 'hud' ? 'Techniques' : 'Notebook';
    }

    init() {
        super.init();
        this.container.classList?.add('notebook-minigame');
        this.gameContainer.classList?.add('notebook-frame');
        const page = el('div', 'nb-page');
        page.append(el('span', 'nb-tape nb-tape-top'), el('span', 'nb-tape nb-tape-bottom'));
        this.root = el('div', 'nb-scroll pixel-scroll');
        page.appendChild(this.root);
        this.gameContainer.appendChild(page);
        this.redraw();
        this.moreBelow = attachMoreBelowCue(this.root, { anySize: true });
    }

    start() {
        super.start();
        const d = win().eventDispatcher;
        this.onArrival = () => { this.seen(); this.redraw(); this.load(); };
        d?.on?.('inventory_changed', this.onArrival);
        this.onHeard = () => this.redraw();
        d?.on?.('techniques_heard', this.onHeard);
        this.seen();
        this.load();
    }

    cleanup() {
        this.closed = true;
        if (this.onArrival) win().eventDispatcher?.off?.('inventory_changed', this.onArrival);
        if (this.onHeard) win().eventDispatcher?.off?.('techniques_heard', this.onHeard);
        this.seen();
        this.moreBelow?.destroy();
        super.cleanup();
    }

    /** What is on the page has been looked at: its badge and news card go. */
    seen() {
        try {
            win().laptopBadges?.clear?.('techniques');
            win().laptopBadges?.dropNews?.('question');
        } catch (e) { /* no badges */ }
    }

    /** Progress and questions, asked again; a slower earlier answer is dropped. */
    async load() {
        const run = this.loadRun = (this.loadRun || 0) + 1;
        const [view, questions] = await Promise.all([
            Promise.resolve().then(() => ApiClient.network()).catch(() => null),
            openQuestions()
        ]);
        if (this.closed || run !== this.loadRun) return;
        if (view?.techniques) this.rows = view.techniques;
        if (questions) this.questions = questions;
        this.redraw();
    }

    async answer(question, option) {
        if (this.busy) return;
        this.busy = question.id;
        this.wrong.delete(question.id);
        this.redraw();
        const before = new Set(heldTechniques().map((t) => t.key));
        try {
            const res = await ApiClient.post('/technique_deduction', { id: question.id, pick: option.id });
            // The server holds the card now: the tray takes it even if the page was closed meanwhile
            if (res?.success) {
                win().applyInventoryDelta?.({ added: res.added || [] });
                const added = heldTechniques().filter((t) => !before.has(t.key));
                added.forEach((t) => this.fresh.add(t.key));
                if (added.length) win().playUISound?.('item');
                this.questions = this.questions.filter((q) => q.id !== question.id);
                this.said = added.length ? null : text(res.message);
                const why = text(res.reply);
                if (why) {
                    const name = text(added[0]?.card?.name) || 'Worked out';
                    this.learned = [...this.learned.filter((l) => l.id !== question.id), { id: question.id, name, why }];
                    this.scrollToLearned = true;
                }
            } else {
                this.wrong.set(question.id, refusalLines(res));
            }
        } catch (e) {
            this.wrong.set(question.id, refusalLines(e?.status === 422 ? e.body : null));
        }
        this.busy = null;
        if (this.closed) return;
        this.seen();
        this.redraw();
        // On a short screen the reply can land out of view
        Array.from(this.root?.querySelectorAll('.nb-wrong') || [])
            .find((p) => p.dataset.reply === question.id)?.scrollIntoView?.({ block: 'nearest' });
        this.load();
    }

    /** The right pick's reason, with the technique it gave; stays until closed. */
    learnedCard({ id, name, why }) {
        const box = el('div', 'nb-learned');
        const body = el('div', 'nb-learned-text');
        body.setAttribute('role', 'status');
        body.append(el('span', 'nb-learned-name', name), el('span', '', why));
        const close = el('button', 'nb-option nb-learned-close', 'Close');
        close.type = 'button';
        close.dataset.focus = `learned:${id}`;
        close.addEventListener('click', () => {
            this.learned = this.learned.filter((l) => l.id !== id);
            this.redraw();
        });
        box.append(body, close);
        return box;
    }

    redraw() {
        if (!this.root) return;
        const active = document.activeElement;
        const focus = this.root.contains(active) ? active.dataset.focus : this.lostFocus;
        const top = this.root.scrollTop;
        this.root.textContent = '';
        const held = heldTechniques();

        this.learned.forEach((l) => this.root.appendChild(this.learnedCard(l)));
        if (this.said) this.root.appendChild(el('p', 'nb-said', this.said));
        const asking = this.questions.length > 0;
        if (!asking) this.tab = 'techniques';
        if (asking) this.root.appendChild(this.tabs());
        const list = el('section', 'nb-techniques');
        list.hidden = this.tab !== 'techniques';
        const heard = win().heardTechniques?.list(held.map((t) => t.key)) || [];
        if (held.length || heard.length) list.appendChild(this.tree(held, heard));
        else list.appendChild(el('p', 'nb-empty', EMPTY_TEXT));
        this.root.appendChild(list);
        if (asking) {
            const work = el('section', 'nb-work');
            work.hidden = this.tab !== 'work';
            this.questions.forEach((q) => work.appendChild(this.question(q)));
            this.root.appendChild(work);
        }
        // The redraw emptied the scroller, cue and all: put it back at the foot
        if (this.moreBelow?.cue) this.root.appendChild(this.moreBelow.cue);
        this.root.scrollTop = this.scrollToLearned ? 0 : top;
        this.scrollToLearned = false;
        this.moreBelow?.update();

        // A disabled button cannot hold the focus: it is remembered until the answer is in
        this.lostFocus = null;
        if (focus) {
            const all = Array.from(this.root.querySelectorAll('[data-focus]'));
            const same = all.find((b) => b.dataset.focus === focus);
            if (same && !same.disabled) same.focus();
            else if (same) this.lostFocus = focus;
            else (all[0] || this.container.querySelector('#minigame-close'))?.focus?.();
        }
    }

    /** Techniques and Working it out, shown only while a question is open. */
    tabs() {
        const bar = el('div', 'nb-tabs');
        bar.setAttribute('role', 'tablist');
        [['techniques', 'Techniques'], ['work', `Working it out (${this.questions.length})`]].forEach(([id, label]) => {
            const b = el('button', 'nb-tab', label);
            b.type = 'button';
            b.dataset.focus = `tab:${id}`;
            b.setAttribute('role', 'tab');
            b.setAttribute('aria-selected', String(this.tab === id));
            b.addEventListener('click', () => {
                if (this.tab === id) return;
                this.tab = id;
                this.root.scrollTop = 0;
                this.redraw();
            });
            bar.appendChild(b);
        });
        return bar;
    }

    rowFor(key) {
        return Object.prototype.hasOwnProperty.call(this.rows, key) ? this.rows[key] : null;
    }

    /**
     * The held cards as a tree: "On machines" (by the class they work on) and "With people".
     * A branch with nothing in it is not drawn; a lone branch hangs straight under the root,
     * and a branch of one class lists its cards without the class twig. A card the server sent
     * no row for hangs under the root on its own.
     * Heard-of techniques ({ heard: true, name, worksOn }) join their branch, dashed and dim; the
     * root, the key and the knack count the held cards only.
     */
    tree(held, heard = []) {
        const machines = new Map();
        const people = [];
        const loose = [];
        [...held, ...heard].forEach((t) => {
            const cls = (t.heard ? t : this.rowFor(t.key))?.worksOn?.class;
            if (cls === 'talk') people.push(t);
            else if (typeof cls === 'string') {
                if (!machines.has(cls)) machines.set(cls, []);
                machines.get(cls).push(t);
            } else loose.push(t);
        });
        const branches = [];
        if (machines.size) {
            const groups = Array.from(machines, ([cls, list]) => ({ name: classWord(cls), list }));
            const knackAt = held.map((t) => this.rowFor(t.key)?.knackAt).filter(Number.isInteger);
            const same = knackAt.length && knackAt.every((n) => n === knackAt[0]) ? knackAt[0] : null;
            const more = same ? ` ${same} machines each for the knack.` : '';
            branches.push({ id: 'machines', name: 'On machines', sub: machinesSub(), more, groups: groups.length > 1 ? groups : null, list: groups.length > 1 ? null : groups[0].list });
        }
        if (people.length) branches.push({ id: 'people', name: 'With people', sub: PEOPLE_SUB, list: people });

        const box = el('div', `nb-tree${branches.length === 1 && !loose.length ? ' nb-one-branch' : ''}`);
        box.appendChild(el('p', 'nb-tree-note', TREE_NOTE));
        const root = !held.length ? 'Techniques' : held.length === 1 ? 'Your technique' : `Your techniques (${held.length})`;
        box.appendChild(el('div', 'nb-root', root));
        box.appendChild(el('div', 'nb-stem'));
        const cols = el('div', 'nb-branches');
        cols.style.setProperty('--nb-n', String(branches.length + (loose.length ? 1 : 0)));
        branches.forEach((b) => {
            const col = el('div', `nb-branch nb-branch-${b.id}`);
            col.appendChild(el('div', 'nb-branch-name', b.name));
            const sub = el('div', 'nb-branch-sub', b.sub);
            // Its own span: a landscape phone drops it, to keep the first line short
            if (b.more) sub.appendChild(el('span', 'nb-sub-more', b.more));
            col.appendChild(sub);
            const kids = el('ul', 'nb-kids');
            if (b.groups) {
                b.groups.forEach((g) => {
                    const li = el('li', 'nb-class');
                    li.appendChild(el('div', 'nb-class-name', g.name));
                    const ul = el('ul', 'nb-kids');
                    g.list.forEach((t) => ul.appendChild(this.leaf(t)));
                    li.appendChild(ul);
                    kids.appendChild(li);
                });
            } else b.list.forEach((t) => kids.appendChild(this.leaf(t)));
            col.appendChild(kids);
            cols.appendChild(col);
        });
        if (loose.length) {
            const col = el('div', 'nb-branch nb-branch-loose');
            const kids = el('ul', 'nb-kids');
            loose.forEach((t) => kids.appendChild(this.technique(t)));
            col.appendChild(kids);
            cols.appendChild(col);
        }
        box.appendChild(cols);
        // The key explains only what the cards above are showing
        if (cols.querySelector('.nb-pip')) {
            const key = el('div', 'nb-key');
            key.setAttribute('aria-hidden', 'true');
            // the star is explained before it is earned: the branch line already names the knack
            const knack = el('span', 'nb-key-knack');
            knack.append(el('span', 'nb-star'), el('span', '', KNACK_KEY_TEXT));
            key.append(el('span', 'nb-pip on'), el('span', 'nb-pip'), el('span', '', 'machines worked on'), knack);
            box.appendChild(key);
        }
        return box;
    }

    leaf(t) {
        return t.heard ? this.heardLeaf(t) : this.technique(t);
    }

    /** A name only: no picture, no sentence, nothing about where it is or who has it. */
    heardLeaf({ name }) {
        const li = el('li', 'nb-leaf');
        const tech = el('div', 'nb-tech nb-heard');
        const body = el('div', 'nb-tech-text');
        body.append(el('span', 'nb-tech-name', name), el('span', 'nb-tech-line', HEARD_TEXT));
        tech.setAttribute('role', 'group');
        tech.setAttribute('aria-label', `${name}. ${HEARD_TEXT}`);
        tech.appendChild(body);
        li.appendChild(tech);
        return li;
    }

    technique({ key, card }) {
        const row = this.rowFor(key);
        const li = el('li', 'nb-leaf');
        const tech = el('div', 'nb-tech');
        const img = el('img', 'nb-tech-art');
        img.alt = '';
        img.src = objectIconUrl(card);
        onIconError(img, card);
        const body = el('div', 'nb-tech-text');
        const name = el('span', 'nb-tech-name', text(row?.name) || text(card.name) || 'Technique');
        if (this.fresh.has(key)) name.appendChild(el('span', 'nb-new', 'New'));
        body.appendChild(name);
        // The registry's sentence first, so the notebook and the Network view describe a card alike
        const line = text(row?.summary) || text(card.observations);
        if (line) body.appendChild(el('span', 'nb-tech-line', line));
        tech.append(img, body);
        const progress = progressText(row);
        const pips = this.pips(row, progress);
        if (pips) tech.appendChild(pips);
        // The pips (or the branch, for talk) say it at a glance; then the words are for screen readers
        const said = pips || row?.worksOn?.class === 'talk';
        if (progress) body.appendChild(el('span', `nb-tech-progress${said ? ' nb-sr' : ''}`, progress));
        li.appendChild(tech);
        return li;
    }

    /** One box per machine the knack needs, filled as worked; a star once it is had. Not for talk. */
    pips(row, progress) {
        if (!row || row.worksOn?.class === 'talk' || !Number.isInteger(row.knackAt) || row.knackAt < 1) return null;
        const n = Array.isArray(row.machines) ? row.machines.length : 0;
        const box = el('span', 'nb-pips');
        box.setAttribute('role', 'img');
        if (progress) box.setAttribute('aria-label', progress);
        const shown = Math.min(row.knackAt, 6);
        for (let i = 0; i < shown; i++) box.appendChild(el('span', `nb-pip${i < n || row.knack === true ? ' on' : ''}`));
        if (row.knack === true) box.appendChild(el('span', 'nb-star'));
        return box;
    }

    question(q) {
        const box = el('div', 'nb-question');
        box.appendChild(el('p', 'nb-prompt', text(q.prompt) || ''));
        q.options.forEach((option, i) => {
            const b = el('button', 'nb-option');
            b.type = 'button';
            b.dataset.focus = `${q.id}:${option.id}`;
            b.disabled = this.busy !== null;
            // Numbered, so the choices differ by more than place
            b.append(el('span', 'nb-option-no', String(i + 1)), el('span', '', text(option.label) || ''));
            b.addEventListener('click', () => this.answer(q, option));
            box.appendChild(b);
        });
        const wrong = this.wrong.get(q.id);
        if (wrong) {
            const p = el('p', 'nb-wrong');
            p.setAttribute('role', 'alert');
            p.dataset.reply = q.id;
            const said = el('span', '', wrong.said);
            if (wrong.look) said.appendChild(el('span', 'nb-look', wrong.look));
            p.append(el('span', 'nb-cross', 'X'), said);
            box.appendChild(p);
        }
        return box;
    }
}

/** Open on the Techniques page. { from: 'hud' }: X goes back to the game, never to the laptop. */
export function openNotebook(opts = {}) {
    const w = win();
    if (!MinigameFramework.mainGameScene && w.game) MinigameFramework.init(w.game);
    const params = { title: 'Notebook' };
    if (opts?.from === 'hud') Object.assign(params, { title: 'Techniques', from: 'hud' });
    MinigameFramework.startMinigame(SCENE_TYPE, null, params);
    return true;
}

export function resetForTests() { unavailableFor = null; }

MinigameFramework.registerScene(SCENE_TYPE, LaptopNotebookMinigame);
if (typeof window !== 'undefined') window.laptopNotebook = { open: openNotebook, openQuestions, heldTechniques };
