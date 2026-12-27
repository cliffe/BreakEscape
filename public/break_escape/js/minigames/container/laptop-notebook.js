/**
 * The laptop's Notebook app (EH1 laptop plan s3): the techniques held, each with its picture, its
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

const SCENE_TYPE = 'laptop-notebook';
const win = () => (typeof window !== 'undefined' ? window : {});
const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** A refused pick: the reply, and where to look again when the question says. */
const refusalLines = (body) => ({ said: text(body?.reply) || text(body?.error) || FAILED_TEXT, look: text(body?.lookAgain) });

export const EMPTY_TEXT = 'Nothing in here yet. Techniques turn up in notes, on machines and from people.';
export const KNACK_TEXT = 'You have the knack: a check now settles what this fits.';
export const TALK_TEXT = 'For talking to people';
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

/** How far a technique has got, from its GET /network row; null when the server says nothing. */
export function progressText(row) {
    if (!row) return null;
    if (row.worksOn?.class === 'talk') return TALK_TEXT;
    if (row.knack === true) return KNACK_TEXT;
    if (!Number.isInteger(row.knackAt)) return null;
    const n = Array.isArray(row.machines) ? row.machines.length : 0;
    if (!n) return 'Not used on a network yet';
    const left = Math.max(1, row.knackAt - n);
    return `Worked on ${n} ${n === 1 ? 'machine' : 'machines'}. ${left === 1 ? 'One' : left} more, somewhere else, and you'll have the knack.`;
}

// A mission with no questions answers 404: asked once, then left alone
let unavailableFor = null;
const gameKey = (w) => String(w.breakEscapeConfig?.gameId ?? 'local');

/** The open (unsolved) questions; [] when the mission has none, null when the ask failed. */
export async function openQuestions(w = win()) {
    if (unavailableFor === gameKey(w)) return [];
    try {
        const res = await ApiClient.get('/technique_deductions');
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
        super(container, { title: 'Notebook', cancelText: 'Close', ...params });
        this.rows = {};
        this.questions = [];
        this.wrong = new Map();
        this.fresh = new Set();
        this.learned = [];
        this.busy = null;
        this.closed = false;
    }

    consoleTitle() {
        return 'Notebook';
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
        this.seen();
        this.load();
    }

    cleanup() {
        this.closed = true;
        if (this.onArrival) win().eventDispatcher?.off?.('inventory_changed', this.onArrival);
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
        const columns = el('div', `nb-columns${this.questions.length ? ' nb-two' : ''}`);
        const list = el('section', 'nb-techniques');
        if (held.length) {
            list.appendChild(el('h3', 'nb-heading', 'Techniques'));
            const ul = el('ul', 'nb-list');
            held.forEach((t) => ul.appendChild(this.technique(t)));
            list.appendChild(ul);
        } else {
            list.appendChild(el('p', 'nb-empty', EMPTY_TEXT));
        }
        columns.appendChild(list);
        if (this.questions.length) {
            const work = el('section', 'nb-work');
            work.appendChild(el('h3', 'nb-heading', 'Working it out'));
            this.questions.forEach((q) => work.appendChild(this.question(q)));
            columns.appendChild(work);
        }
        this.root.appendChild(columns);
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

    technique({ key, card }) {
        const row = Object.prototype.hasOwnProperty.call(this.rows, key) ? this.rows[key] : null;
        const li = el('li', 'nb-tech');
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
        const progress = progressText(row);
        if (progress) body.appendChild(el('span', 'nb-tech-progress', progress));
        li.append(img, body);
        return li;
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

export function openNotebook() {
    const w = win();
    if (!MinigameFramework.mainGameScene && w.game) MinigameFramework.init(w.game);
    MinigameFramework.startMinigame(SCENE_TYPE, null, { title: 'Notebook' });
    return true;
}

export function resetForTests() { unavailableFor = null; }

MinigameFramework.registerScene(SCENE_TYPE, LaptopNotebookMinigame);
if (typeof window !== 'undefined') window.laptopNotebook = { open: openNotebook, openQuestions, heldTechniques };
