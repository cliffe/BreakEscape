// The deduction board's scroll fixes (EH F1): (a) the "Which profile?" picker scrolls into view when it opens or grows,
// (b) a "more below" cue shows while the board is not scrolled to its end, (c) the picker sits in the card's flow, under
// its row, instead of over the next row. The harness is the icon-view test's (same real model and view, stub runtime).
// Run with: bin/test-js test/js/deduction-board-scroll.test.mjs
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

const dir = mkdtempSync(join(tmpdir(), 'deduction-board-scroll-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/intel-board/intel-board-minigame.js', 'minigames/intel-board/board-model.js',
    'minigames/intel-board/deduction-model.js', 'minigames/intel-board/deduction-view.js', 'minigames/intel-board/deduction-icon-view.js', 'minigames/intel-board/icon-art.js',
    'systems/social-deduction.js', 'systems/deduction-strings.js', 'systems/doom-model.js', 'utils/global-condition.js', 'utils/npc-headshot.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js']) {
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
async function open({ social, globals, caseView = {}, params = {} }) {
    current?.cleanup?.();
    document.body.innerHTML = '';
    document.head.innerHTML = '';
    delete window.doomBar;
    window.gameState = { globalVariables: globals };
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
const tick = () => new Promise((r) => setTimeout(r, 0));
const card = (scene, id) => scene.container.querySelector(`.ded-card[data-suspect="${A}${id}"]`);
const tiles = (scene, id) => [...card(scene, id).querySelectorAll('.ded-tile')];
const live = (scene) => scene.container.querySelector('.ded-live').textContent;
const key = (e, k) => e.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true }));
const esc = () => document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));


function lastCard(scene) { const c = [...scene.container.querySelectorAll('.ded-card')]; return c[c.length - 1]; }
function stubScroll() {
    const calls = [];
    const orig = window.HTMLElement.prototype.scrollIntoView;
    window.HTMLElement.prototype.scrollIntoView = function (opts) { calls.push({ el: this, opts }); };
    return { calls, restore() { window.HTMLElement.prototype.scrollIntoView = orig; } };
}
function fakeScroll(body, { scrollHeight, clientHeight, scrollTop }) {
    Object.defineProperty(body, 'scrollHeight', { configurable: true, get: () => scrollHeight });
    Object.defineProperty(body, 'clientHeight', { configurable: true, get: () => clientHeight });
    Object.defineProperty(body, 'scrollTop', { configurable: true, get: () => scrollTop, set: (v) => { scrollTop = v; } });
    return { set: (v) => { scrollTop = v; } };
}

test('(a) opening the profile picker scrolls it into view with block nearest, and so does the picker growing after a pick', async () => {
    const sc = stubScroll();
    try {
        const { social, globals } = pub(['a_okafor_pass', 'a_okafor_want']);
        const { scene } = await open({ social, globals });
        sc.calls.length = 0;
        click(lastCard(scene).querySelector('[data-control="mark-guilty"]'));
        await tick(); await tick();
        const pop = lastCard(scene).querySelector('.ded-popover');
        assert.ok(pop, 'the picker is open on the last row');
        const opened = sc.calls.filter((c) => c.el === pop);
        assert.equal(opened.length, 1, 'scrollIntoView was called on the picker');
        assert.deepEqual(opened[0].opts, { block: 'nearest' });
        // a pick makes the picker grow (the chosen profile's line): it is scrolled into view again
        sc.calls.length = 0;
        click(lastCard(scene).querySelector('.ded-popover [data-control^="profile-"]'));
        await tick(); await tick();
        const grown = lastCard(scene).querySelector('.ded-popover');
        assert.ok(grown.querySelector('.ded-keyline-mini'), 'the picker grew a key line');
        assert.ok(sc.calls.some((c) => c.el === grown && c.opts.block === 'nearest'), 'scrolled into view again after it grew');
    } finally { sc.restore(); }
});

test('(c) the picker is a full-width row in the card flow, after the row content, not an overlay on the next row', async () => {
    const { social, globals } = pub(['a_okafor_pass', 'a_okafor_want']);
    const { scene } = await open({ social, globals });
    click(card(scene, 'okafor').querySelector('[data-control="mark-guilty"]'));
    await tick(); await tick();
    const c = card(scene, 'okafor');
    const pop = c.querySelector('.ded-popover');
    assert.ok(pop);
    assert.equal(pop.parentNode, c, 'a direct child of the card, not of the narrow mark cell');
    assert.ok(!c.querySelector('.ded-markcell .ded-popover'));
    assert.equal(pop.style.maxHeight, '', 'not capped or flipped like an overlay');
    assert.ok(!pop.classList.contains('ded-popover-up'));
    assert.ok(c.querySelector('.ded-markcell').compareDocumentPosition(pop) & window.Node.DOCUMENT_POSITION_FOLLOWING, 'after the mark cell');
    // keyboard and close behaviour are intact: focus is in the picker, Esc closes it, focus returns to the mark
    assert.ok(pop.contains(document.activeElement), 'focus moved into the picker');
    esc();
    assert.equal(c.querySelector('.ded-popover'), null);
    assert.ok(!c.classList.contains('ded-card-pop'));
    // the CSS puts it in the flow across the card's columns
    const css = readFileSync(join(root, 'public/break_escape/css/intel-board-deduction-icons.css'), 'utf8');
    const rule = css.match(/\.ded-root \.ded-icons \.ded-card > \.ded-popover \{([^}]*)\}/);
    assert.ok(rule, 'a rule for the in-flow popover');
    assert.match(rule[1], /position: static/);
    assert.match(rule[1], /grid-column: 1 \/ -1/);
});

test('(b) the more-below cue shows while the board is not at the end, hides at the end, and follows scroll and resize', async () => {
    const { social, globals } = pub(['a_okafor_pass']);
    const { scene } = await open({ social, globals });
    const cue = scene.container.querySelector('.ded-more-cue');
    assert.ok(cue, 'the cue exists');
    assert.ok(!scene.container.querySelector('.ded-body').contains(cue), 'it sits outside the scrolled content, so it does not scroll away');
    const body = scene.container.querySelector('.ded-body');
    const sv = fakeScroll(body, { scrollHeight: 1000, clientHeight: 400, scrollTop: 0 });
    body.dispatchEvent(new window.Event('scroll'));
    assert.equal(cue.hidden, false, 'shown at the top of a long board');
    sv.set(300);
    body.dispatchEvent(new window.Event('scroll'));
    assert.equal(cue.hidden, false, 'shown part way');
    sv.set(600);
    body.dispatchEvent(new window.Event('scroll'));
    assert.equal(cue.hidden, true, 'hidden at the end');
    // a resize that leaves more below shows it again; one that fits everything hides it
    Object.defineProperty(body, 'clientHeight', { configurable: true, get: () => 300 });
    window.dispatchEvent(new window.Event('resize'));
    assert.equal(cue.hidden, false, 'a resize shows it again');
    Object.defineProperty(body, 'clientHeight', { configurable: true, get: () => 1000 });
    window.dispatchEvent(new window.Event('resize'));
    assert.equal(cue.hidden, true, 'no overflow, no cue');
    // a re-render (a mark) keeps it right
    sv.set(0);
    Object.defineProperty(body, 'clientHeight', { configurable: true, get: () => 400 });
    click(card(scene, 'okafor').querySelector('[data-control="mark-clear"]'));
    await tick(); await tick();
    assert.equal(cue.hidden, false, 'updated after a render');
    // it is not a control and not read out
    assert.equal(cue.getAttribute('aria-hidden'), 'true');
    assert.ok(!cue.matches('button, a, [tabindex]'));
    scene.cleanup?.();
});

test('(b) the cue is pixel art: a crisp-edged chevron in a 2px border, no gradient, radius, shadow or smooth font', async () => {
    const { social, globals } = pub([]);
    const { scene } = await open({ social, globals });
    const svg = scene.container.querySelector('.ded-more-cue svg.ded-more-chevron');
    assert.ok(svg);
    assert.equal(svg.getAttribute('shape-rendering'), 'crispEdges');
    assert.ok(svg.querySelectorAll('rect').length >= 6, 'drawn from whole-pixel cells');
    const css = readFileSync(join(root, 'public/break_escape/css/intel-board-deduction.css'), 'utf8');
    const rule = css.match(/\.ded-root \.ded-more-cue \{([^}]*)\}/);
    assert.ok(rule, 'a rule for the cue');
    assert.match(rule[1], /border: 2px solid/);
    assert.doesNotMatch(rule[1], /gradient|radius|shadow|font-family|blur/);
    assert.match(css, /\.ded-root \.ded-more-cue\[hidden\] \{ display: none; \}/);
});
