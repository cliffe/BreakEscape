// The casebook's tide display follows doom_changed while the casebook is open, redrawing that part only: scroll, focus,
// tab and rows stay; a closed casebook has no listener. The jsdom set-up and copy list are the casebook book view test's.
// Run with: node test/js/casebook-tide-live.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const FX = JSON.parse(readFileSync(join(here, 'fixtures/social/deduction-board.json'), 'utf8'));

const dir = mkdtempSync(join(tmpdir(), 'casebook-tide-live-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/intel-board/intel-board-minigame.js', 'minigames/intel-board/board-model.js',
    'minigames/intel-board/deduction-model.js', 'minigames/intel-board/casebook-entries.js', 'minigames/intel-board/deduction-view.js', 'minigames/intel-board/deduction-icon-view.js', 'minigames/intel-board/deduction-book-view.js', 'minigames/intel-board/icon-art.js',
    'systems/social-deduction.js', 'systems/deduction-strings.js', 'systems/doom-model.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'utils/npc-headshot.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
    'systems/global-writer.js', 'systems/social-influence.js',
    'systems/deduction-runtime.js', 'systems/npc-events.js', 'systems/body-search.js', 'systems/player-idle.js', 'systems/social-intel.js', 'ui/influence-bar.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><head></head><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
globalThis.MutationObserver = dom.window.MutationObserver;
globalThis.Image = class { set src(v) { this._src = v; setTimeout(() => this.onerror?.(), 0); } get src() { return this._src; } };
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
window.stateSync = { sync: () => {} };
window.MinigameFramework = { currentMinigame: null, endMinigame() {} };

const { IntelBoardMinigame } = await import(pathToFileURL(join(dir, 'minigames/intel-board/intel-board-minigame.js')));
const { deductionStrings } = await import(pathToFileURL(join(dir, 'systems/deduction-strings.js')));
const D = await import(pathToFileURL(join(dir, 'systems/social-deduction.js')));
const { ledgerPlaces, addCopies, keyNames, placeTip } = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-book-view.js')));
const S0 = deductionStrings({});

const clone = (o) => JSON.parse(JSON.stringify(o));
const A = 'ded_a_';
const OKAFOR = ['a_okafor_pass', 'a_okafor_want', 'a_okafor_carry_1', 'a_okafor_carry_2'];

function iconify(fx, extra) {
    const f = clone(fx);
    const d = f.deduction;
    d.boardView = 'icons';
    for (const [c, def] of Object.entries(d.clues)) def.icon = `ic-${c.replace(/_/g, '-')}`;
    d.slots.forEach((y, i) => { y.icon = `slot-${i}`; y.short = `s${i}`; });
    if (extra) extra(d, f);
    return f;
}
function pub(held = [], mutate, fx = iconify(FX.A)) {
    const f = clone(fx);
    const social = { deduction: f.deduction, people: f.people, intelFacts: {} };
    for (const id of held) social.intelFacts[id] = f.intelFacts[id];
    if (mutate) mutate(social);
    const globals = {};
    for (const id of held) globals[`se_intel_${id}`] = true;
    return { social, globals };
}
function grant(scene, ...ids) {
    for (const id of ids) { scene.social.intelFacts[id] = FX.A.intelFacts[id]; window.gameState.globalVariables[`se_intel_${id}`] = true; }
}

function stubRuntime(globals, caseView = {}) {
    const rt = {
        calls: [], verdicts: {}, caseView,
        setMark(s, mark, opts = {}) {
            rt.calls.push(['setMark', s, mark, opts]);
            globals[`ded_mark:${s}`] = mark === 'undecided' ? null : { mark, profile: opts.profile || null, because: opts.because || [] };
            return { ok: true };
        },
        markDeducedSeen(sid) { rt.calls.push(['markDeducedSeen', sid]); if (globals[`ded_dseen:${sid}`] === true) return false; globals[`ded_dseen:${sid}`] = true; return true; },
        markSeen() {}, async submitFinal() { return { ok: true }; }, async retryCall() { return { ok: true }; }, async declineRetry() { return { ok: true }; },
        finishDebrief() { return Promise.resolve(); },
        lastVerdict(s) { return rt.verdicts[s] || null; },
        markTipSeen(tip) { rt.calls.push(['markTipSeen', tip]); if (globals['ded_tip:count'] === true) return false; globals['ded_tip:count'] = true; return true; },
        getState() { return { case: caseView, truth: null, held: [], decidable: {} }; }
    };
    return rt;
}

let current = null;
async function open({ social, globals, caseView = {}, params = {}, heard = [] }) {
    current?.cleanup?.();
    document.body.innerHTML = '';
    document.head.innerHTML = '';
    delete window.doomBar;
    window.gameState = { globalVariables: globals, deductionCase: { heard } };
    window.gameScenario = { social };
    const rt = stubRuntime(globals, caseView);
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new IntelBoardMinigame(container, { mode: 'deduction', runtime: rt, ...params });
    scene._sceneType = 'intel-board';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    await scene.deductionReady;
    current = scene;
    return { scene, rt };
}
const card = (scene, id) => scene.container.querySelector(`.ded-card[data-suspect="${A}${id}"]`);
const tiles = (scene, id) => [...card(scene, id).querySelectorAll('.ded-tile')];
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

const { default: Dispatcher } = await import(pathToFileURL(join(dir, 'systems/npc-events.js')));

const CFG = { max: 100, display: 'percent', label: 'The Tide', thresholds: [{ id: 'half', at: 50, label: 'Half tide' }] };
let level = 60;
let shown = true;
/** A casebook opened with a bar up and a dispatcher of its own. `book` picks the book look, else the icon board. */
async function openTide(book, bus = new Dispatcher()) {
    level = 60;
    shown = true;
    window.eventDispatcher = bus;
    const fx = iconify(FX.A, (d) => {
        if (book) d.casebook = 'book';
        d.tiers = [{ at: 0, label: 'Low water' }, { at: 50, label: 'Waking' }];
        d.quests = {};
        for (const s of ['venn', 'okafor', 'marsh']) d.quests[`${A}${s}`] = { title: `Job ${s}`, want: `Wants ${s} sorted`, room: 'lobby', item: 'key' };
    });
    const { social, globals } = pub(['a_okafor_pass'], null, fx);
    const opened = await open({ social, globals, caseView: { quests: [] } });
    window.doomBar = { config: CFG, getView: () => ({ level, crossed: level >= 50 ? ['half'] : [], recent: [], shown }) };
    opened.scene._deduction.render();
    return opened;
}
const move = (to) => { const previous = level; level = to; window.eventDispatcher.emit('doom_changed', { level, previous, delta: level - previous, entries: [], initial: false }); };
const $ = (scene, sel) => scene.container.querySelector(sel);
const reading = (scene) => $(scene, '[data-control="tide-chip"]').textContent;

for (const book of [false, true]) {
    const look = book ? 'book' : 'icon board';

    test(`${look}: the open casebook shows the new level and keeps everything else`, async () => {
        const { scene } = await openTide(book);
        if (book) click($(scene, '[data-control="book-quests"]'));
        assert.match(reading(scene), /60/);
        assert.match($(scene, '[data-control="below-now"]').textContent, /WAKING/);
        const body = $(scene, '.ded-body');
        const wrap = $(scene, '.ded-icons');
        const others = [...scene.container.querySelectorAll('button')];
        const focused = $(scene, '[data-control="words"]') || $(scene, '[data-control="book-quests"]');
        focused.focus();
        assert.equal(document.activeElement, focused);
        const pages = [body, ...scene.container.querySelectorAll('.ded-book-page')];
        pages.forEach((p) => { p.scrollTop = 37; });

        move(20);
        assert.match(reading(scene), /20/);
        assert.doesNotMatch(reading(scene), /60/);
        assert.match($(scene, '[data-control="below-now"]').textContent, /LOW WATER/);
        assert.equal($(scene, '.ded-icons'), wrap, 'the board is not rebuilt');
        assert.deepEqual([...scene.container.querySelectorAll('button')], others);
        assert.equal(document.activeElement, focused);
        for (const p of pages) assert.equal(p.scrollTop, 37);
        assert.equal(scene.container.querySelectorAll('[data-control="tide-chip"]').length, 1);
    });

    test(`${look}: a mark passed while open is read out`, async () => {
        const { scene } = await openTide(book);
        move(20);
        move(55);
        assert.ok($(scene, '[data-control="tide-chip"].is-crossed'));
        assert.match($(scene, '.ded-live').textContent, /Half tide/);
    });

    test(`${look}: a hidden level changes nothing`, async () => {
        const { scene } = await openTide(book);
        const before = scene.container.innerHTML;
        shown = false;
        move(20);
        assert.equal(scene.container.innerHTML, before);
    });

    test(`${look}: one listener, one update per change, none once closed`, async () => {
        // one dispatcher over all ten opens, as in the game
        const bus = new Dispatcher();
        const count = () => (bus.listeners.get('doom_changed') || []).length;
        let scene;
        for (let i = 0; i < 10; i++) {
            scene?.cleanup();
            current = null;
            assert.equal(count(), 0);
            ({ scene } = await openTide(book, bus));
            assert.equal(count(), 1);
        }
        const board = scene._deduction;
        let updates = 0;
        const real = board.updateTide.bind(board);
        board.updateTide = () => { updates++; real(); };
        move(40);
        move(30);
        assert.equal(updates, 2);
        const chip = $(scene, '[data-control="tide-chip"]');
        scene.cleanup();
        current = null;
        move(10);
        assert.equal(updates, 2);
        assert.match(chip.textContent, /30/);
    });
}
