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
    'minigames/intel-board/deduction-model.js', 'minigames/intel-board/casebook-entries.js', 'minigames/intel-board/deduction-view.js', 'minigames/intel-board/deduction-icon-view.js', 'minigames/intel-board/deduction-book-view.js', 'minigames/intel-board/icon-art.js',
    'systems/social-deduction.js', 'systems/deduction-strings.js', 'systems/doom-model.js', 'utils/global-condition.js', 'utils/parse-literal.js','utils/npc-headshot.js',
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

// Layout stubs: jsdom has no layout, so the scroll area and the picker get fixed rects and a settable scrollTop.
function stubLayout({ bodyRect, popRect, popH }) {
    const proto = window.HTMLElement.prototype;
    const origRect = proto.getBoundingClientRect;
    const hDesc = Object.getOwnPropertyDescriptor(proto, 'offsetHeight');
    const state = { bodyRect, popRect, popH };
    const rectOf = (r) => ({ top: r.top, bottom: r.bottom, left: 0, right: 100, width: 100, height: r.bottom - r.top });
    proto.getBoundingClientRect = function () {
        if (this.classList.contains('ded-body')) return rectOf(state.bodyRect);
        if (this.classList.contains('ded-popover')) return rectOf(state.popRect);
        return origRect.call(this);
    };
    Object.defineProperty(proto, 'offsetHeight', { configurable: true, get() { return this.classList.contains('ded-popover') ? state.popH : 0; } });
    return { state, restore() { proto.getBoundingClientRect = origRect; if (hDesc) Object.defineProperty(proto, 'offsetHeight', hDesc); else delete proto.offsetHeight; } };
}
function bodyScrollTop(body, start = 0) {
    let v = start;
    Object.defineProperty(body, 'scrollTop', { configurable: true, get: () => v, set: (x) => { v = x; } });
    return { get: () => v };
}
const pointerdown = (el) => el.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true }));

test('(a, m2) opening the profile picker scrolls only .ded-body, with Done in view; element.scrollIntoView is never used', async () => {
    const sc = stubScroll();
    const lay = stubLayout({ bodyRect: { top: 100, bottom: 500 }, popRect: { top: 300, bottom: 620 }, popH: 320 });
    try {
        const { social, globals } = pub(['a_okafor_pass', 'a_okafor_want']);
        const { scene } = await open({ social, globals });
        const body = scene.container.querySelector('.ded-body');
        const shell = body.closest('.minigame-container') || scene.container;
        const bst = bodyScrollTop(body, 0);
        const shellTop = bodyScrollTop(shell, 0);
        const rootTop = bodyScrollTop(scene.container.querySelector('.ded-root'), 0);
        sc.calls.length = 0;
        const focusCalls = [];
        const origFocus = window.HTMLElement.prototype.focus;
        window.HTMLElement.prototype.focus = function (o) { focusCalls.push({ el: this, o }); return origFocus.call(this, o); };
        try {
            click(lastCard(scene).querySelector('[data-control="mark-guilty"]'));
            await tick(); await tick();
        } finally { window.HTMLElement.prototype.focus = origFocus; }
        const inPicker = focusCalls.filter((c) => lastCard(scene).querySelector('.ded-popover')?.contains(c.el));
        assert.ok(inPicker.length >= 1, 'focus moved into the picker');
        assert.ok(inPicker.every((c) => c.o && c.o.preventScroll === true), 'the focus call passes { preventScroll: true }, so the browser does not scroll the shell');
        assert.ok(lastCard(scene).querySelector('.ded-popover'), 'the picker is open on the last row');
        assert.equal(bst.get(), 120, 'the body scrolled by the picker\'s overhang (620 - 500) so its bottom, Done, is in view');
        assert.equal(shellTop.get(), 0, 'the minigame shell did not move');
        assert.equal(rootTop.get(), 0, 'the board root did not move');
        assert.equal(sc.calls.length, 0, 'element.scrollIntoView is not called at all');
        // a picker taller than the scroll area: Done (the bottom) has priority over the top edge
        lay.state.popRect = { top: 150, bottom: 700 }; lay.state.popH = 550;
        click(lastCard(scene).querySelector('.ded-popover [data-control^="profile-"]'));
        await tick(); await tick();
        assert.equal(bst.get(), 120 + 200, 'bottom aligned to the area (700 - 500 more), top allowed to go above');
    } finally { lay.restore(); sc.restore(); }
});

test('(a) the picker growing after a pick scrolls the body again', async () => {
    const lay = stubLayout({ bodyRect: { top: 0, bottom: 400 }, popRect: { top: 100, bottom: 380 }, popH: 280 });
    try {
        const { social, globals } = pub(['a_okafor_pass', 'a_okafor_want']);
        const { scene } = await open({ social, globals });
        const body = scene.container.querySelector('.ded-body');
        const bst = bodyScrollTop(body, 0);
        click(lastCard(scene).querySelector('[data-control="mark-guilty"]'));
        await tick(); await tick();
        assert.equal(bst.get(), 0, 'fits: no scroll needed');
        lay.state.popRect = { top: 100, bottom: 460 }; lay.state.popH = 360;
        click(lastCard(scene).querySelector('.ded-popover [data-control^="profile-"]'));
        await tick(); await tick();
        assert.ok(lastCard(scene).querySelector('.ded-popover .ded-keyline-mini'), 'the picker grew a key line');
        assert.equal(bst.get(), 60, 'scrolled by the growth (460 - 400)');
    } finally { lay.restore(); }
});

test('(m1) an unrelated re-render with the picker open and unchanged does not scroll', async () => {
    const lay = stubLayout({ bodyRect: { top: 0, bottom: 400 }, popRect: { top: 100, bottom: 460 }, popH: 360 });
    try {
        const { social, globals } = pub(['a_okafor_pass', 'a_okafor_want']);
        const { scene } = await open({ social, globals });
        const body = scene.container.querySelector('.ded-body');
        const bst = bodyScrollTop(body, 0);
        click(lastCard(scene).querySelector('[data-control="mark-guilty"]'));
        await tick(); await tick();
        assert.equal(bst.get(), 60, 'scrolled once on open');
        body.scrollTop = 0; // the player wheels away on purpose
        scene._deduction.render();
        await tick();
        assert.ok(lastCard(scene).querySelector('.ded-popover'), 'the picker is still open');
        assert.equal(bst.get(), 0, 'a plain re-render left the player where they scrolled');
    } finally { lay.restore(); }
});

test('(M1) a tile tap in the same card closes the in-flow picker, and the next profile tap still registers', async () => {
    const { social, globals } = pub(['a_okafor_pass', 'a_okafor_want']);
    const { scene, rt } = await open({ social, globals });
    click(card(scene, 'okafor').querySelector('[data-control="mark-guilty"]'));
    await tick(); await tick();
    assert.ok(card(scene, 'okafor').querySelector('.ded-popover'), 'open');
    // a pointerdown on a clue tile in the same card is outside the picker
    const tile = tiles(scene, 'okafor')[0];
    pointerdown(tile);
    assert.equal(card(scene, 'okafor').querySelector('.ded-popover'), null, 'the picker closed on the tile tap');
    click(tile);
    await tick(); await tick();
    assert.ok(card(scene, 'okafor').querySelector('.ded-tilepop'), 'the tile label is open');
    assert.equal(card(scene, 'okafor').querySelector('.ded-popover'), null, 'the tile tap\'s re-render did not bring the picker back');
    assert.equal(scene._deduction.body._dedPop.suspect, null, 'the picker state was cleared, not just hidden');
    // the tile label's own outside-tap rule: the first tap on the mark only dismisses the label (existing behaviour), then it reopens and picks
    pointerdown(card(scene, 'okafor').querySelector('[data-control="mark-guilty"]'));
    click(card(scene, 'okafor').querySelector('[data-control="mark-guilty"]'));
    await tick(); await tick();
    const prof = card(scene, 'okafor').querySelector('.ded-popover [data-control^="profile-"]');
    assert.ok(prof, 'the picker is open again');
    rt.calls.length = 0;
    pointerdown(prof);
    assert.ok(prof.isConnected, 'the profile button survives its own pointerdown');
    click(prof);
    await tick(); await tick();
    assert.ok(rt.calls.some((x) => x[0] === 'setMark' && x[2] === 'guilty' && x[3].profile), 'the profile pick registered');
});

test('(M1) taps inside the picker and on the mark cell do not close it; focus moving to a tile in the card does', async () => {
    const { social, globals } = pub(['a_okafor_pass', 'a_okafor_want']);
    const { scene } = await open({ social, globals });
    click(card(scene, 'okafor').querySelector('[data-control="mark-guilty"]'));
    await tick(); await tick();
    pointerdown(card(scene, 'okafor').querySelector('.ded-popover'));
    pointerdown(card(scene, 'okafor').querySelector('.ded-markcell .ded-radio'));
    assert.ok(card(scene, 'okafor').querySelector('.ded-popover'), 'still open');
    const pop = card(scene, 'okafor').querySelector('.ded-popover');
    const t = tiles(scene, 'okafor')[0];
    pop.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true, relatedTarget: t }));
    assert.equal(card(scene, 'okafor').querySelector('.ded-popover'), null, 'focus out to a tile in the same card closes it');
});

test('(m3) the cue hides under the final-call confirm and the open key sheet', async () => {
    const { social, globals } = pub(['a_okafor_pass']);
    const { scene } = await open({ social, globals });
    const body = scene.container.querySelector('.ded-body');
    fakeScroll(body, { scrollHeight: 1000, clientHeight: 400, scrollTop: 0 });
    const cue = scene.container.querySelector('.ded-more-cue');
    body.dispatchEvent(new window.Event('scroll'));
    assert.equal(cue.hidden, false);
    const wrap = document.createElement('div');
    wrap.className = 'ded-confirm-wrap';
    scene.root.appendChild(wrap);
    body.dispatchEvent(new window.Event('scroll'));
    assert.equal(cue.hidden, true, 'hidden while the confirm backdrop is up');
    wrap.remove();
    body.dispatchEvent(new window.Event('scroll'));
    assert.equal(cue.hidden, false);
    const key = document.createElement('button');
    key.setAttribute('data-control', 'key-sheet');
    key.setAttribute('aria-expanded', 'true');
    scene.root.appendChild(key);
    body.dispatchEvent(new window.Event('scroll'));
    assert.equal(cue.hidden, true, 'hidden while the phone key sheet is open');
});

// ResizeObserver stub (jsdom has none): records what each instance watches and lets a test fire it.
function stubRO() {
    const all = [];
    class RO { constructor(cb) { this.cb = cb; this.targets = new Set(); this.disconnected = false; all.push(this); }
        observe(t) { this.targets.add(t); } unobserve(t) { this.targets.delete(t); } disconnect() { this.disconnected = true; this.targets.clear(); } }
    const prev = globalThis.ResizeObserver;
    globalThis.ResizeObserver = RO;
    return { all, restore() { if (prev) globalThis.ResizeObserver = prev; else delete globalThis.ResizeObserver; } };
}

test('(m5) the cue watches the board content and follows it when only the content changes size', async () => {
    const ro = stubRO();
    try {
        const { social, globals } = pub(['a_okafor_pass']);
        const { scene } = await open({ social, globals });
        const body = scene.container.querySelector('.ded-body');
        const cue = scene.container.querySelector('.ded-more-cue');
        const watching = ro.all.find((r) => r.targets.has(body) && r.targets.has(body.firstElementChild));
        assert.ok(watching, 'one observer watches the body and its content');
        fakeScroll(body, { scrollHeight: 300, clientHeight: 400, scrollTop: 0 });
        watching.cb();
        assert.equal(cue.hidden, true, 'fits');
        fakeScroll(body, { scrollHeight: 900, clientHeight: 400, scrollTop: 0 }); // the board refit to 2x: taller content, same body box
        watching.cb();
        assert.equal(cue.hidden, false, 'content growth shows the cue with no scroll or body resize');
        // after a re-render the new content element is the one watched, and the old one is released
        const old = body.firstElementChild;
        scene._deduction.render();
        await tick();
        assert.ok(body.firstElementChild && watching.targets.has(body.firstElementChild), 'the new content is watched');
        assert.notEqual(body.firstElementChild, old, 'a render builds a new content element');
        assert.ok(!watching.targets.has(old), 'the old one is released');
    } finally { ro.restore(); }
});

test('(m7) cleanup disconnects the observer and removes the scroll and resize listeners', async () => {
    const ro = stubRO();
    try {
        const { social, globals } = pub(['a_okafor_pass']);
        const { scene } = await open({ social, globals });
        const body = scene.container.querySelector('.ded-body');
        const cue = scene.container.querySelector('.ded-more-cue');
        const mine = ro.all.filter((r) => r.targets.has(body));
        assert.ok(mine.length >= 1);
        scene.cleanup();
        current = null;
        assert.ok(mine.every((r) => r.disconnected), 'the cue observer was disconnected');
        cue.hidden = true;
        fakeScroll(body, { scrollHeight: 1000, clientHeight: 400, scrollTop: 0 });
        body.dispatchEvent(new window.Event('scroll'));
        window.dispatchEvent(new window.Event('resize'));
        assert.equal(cue.hidden, true, 'a scroll or resize after cleanup does not touch the cue');
    } finally { ro.restore(); }
});

test('(m7) the text board is unchanged: the popover stays in the verdict row and element.scrollIntoView is not used', async () => {
    const sc = stubScroll();
    try {
        const { social, globals } = pub(['a_okafor_pass', 'a_okafor_want'], null, clone(FX.A));
        const { scene } = await open({ social, globals });
        assert.ok(!scene.container.querySelector('.ded-icons'), 'the text board');
        sc.calls.length = 0;
        const btn = [...scene.container.querySelectorAll('[data-control="mark-guilty"]')].pop();
        click(btn);
        await tick(); await tick();
        const pop = scene.container.querySelector('.ded-popover');
        assert.ok(pop, 'the popover opened');
        assert.ok(!pop.parentNode.classList.contains('ded-card'), 'inside the verdict row, not the card flow');
        assert.equal(sc.calls.length, 0);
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
    assert.ok(card(scene, 'okafor').querySelector('.ded-popover'), 'the clear reasons picker opened');
    esc();
    assert.equal(cue.hidden, false, 'updated after a render, once the picker is closed');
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
    // the info sheet's text stops short of the cue: gutter + border + board edge >= the cue's own reach from the right
    const icons = readFileSync(join(root, 'public/break_escape/css/intel-board-deduction-icons.css'), 'utf8');
    const info = icons.match(/\.ded-root \.ded-info \{([^}]*)\}/)[1].match(/padding: \d+px (\d+)px/);
    assert.ok(Number(info[1]) >= 48, 'the info sheet keeps a gutter for the cue');
});

test('(R2 m1) a picker that a render dropped (guilty, undecided) scrolls again when it reopens by the arrow keys', async () => {
    const lay = stubLayout({ bodyRect: { top: 0, bottom: 400 }, popRect: { top: 100, bottom: 460 }, popH: 360 });
    try {
        const { social, globals } = pub(['a_okafor_pass', 'a_okafor_want']);
        const { scene } = await open({ social, globals });
        const body = scene.container.querySelector('.ded-body');
        const bst = bodyScrollTop(body, 0);
        click(card(scene, 'okafor').querySelector('[data-control="mark-guilty"]'));
        await tick(); await tick();
        assert.equal(bst.get(), 60, 'scrolled on open');
        click(card(scene, 'okafor').querySelector('[data-control="mark-undecided"]'));
        await tick(); await tick();
        assert.equal(card(scene, 'okafor').querySelector('.ded-popover'), null, 'the picker is gone');
        body.scrollTop = 0;
        key(card(scene, 'okafor').querySelector('[data-control="mark-undecided"]'), 'ArrowRight');
        await tick(); await tick();
        assert.ok(card(scene, 'okafor').querySelector('.ded-popover'), 'the arrow key reopened the picker');
        assert.equal(bst.get(), 60, 'it scrolled again, so Done is in view (same suspect, same height as before)');
    } finally { lay.restore(); }
});

test('(R2 m2) a picker taller than the area that shrinks while its bottom is in view does not scroll Done back out', async () => {
    const lay = stubLayout({ bodyRect: { top: 100, bottom: 500 }, popRect: { top: 150, bottom: 700 }, popH: 550 });
    try {
        const { social, globals } = pub(['a_okafor_pass', 'a_okafor_want']);
        const { scene } = await open({ social, globals });
        const body = scene.container.querySelector('.ded-body');
        const bst = bodyScrollTop(body, 0);
        click(lastCard(scene).querySelector('[data-control="mark-guilty"]'));
        await tick(); await tick();
        assert.equal(bst.get(), 200, 'bottom-aligned');
        // after that scroll the box sits at 100 - 50 .. 500 (top above the area, bottom at the edge); a pick shrinks it a little
        lay.state.popRect = { top: 60, bottom: 500 }; lay.state.popH = 440; // still taller than the 400 px area
        click(lastCard(scene).querySelector('.ded-popover [data-control^="profile-"]'));
        await tick(); await tick();
        assert.equal(bst.get(), 200, 'left alone: Done stays in view');
        // a box that fits and sits above the area still scrolls up to it
        lay.state.popRect = { top: 40, bottom: 300 }; lay.state.popH = 260;
        const { scrollBoxIntoView } = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-view.js')));
        const box = lastCard(scene).querySelector('.ded-popover');
        scrollBoxIntoView(body, box);
        assert.equal(bst.get(), 140, 'a box that fits and sits above the area is scrolled up to (100 - 40 = 60)');
    } finally { lay.restore(); }
});

test('(R2 m3) a key sheet left open is closed when the board widens, so the cue is not held off', async () => {
    document.body.classList.add('hud-compact');
    try {
        const { social, globals } = pub(['a_okafor_pass']);
        const { scene } = await open({ social, globals });
        const body = scene.container.querySelector('.ded-body');
        const cue = scene.container.querySelector('.ded-more-cue');
        fakeScroll(body, { scrollHeight: 1000, clientHeight: 400, scrollTop: 0 });
        assert.ok(body.querySelector('.ded-icons').classList.contains('ded-narrow'), 'the phone layout');
        click(scene.container.querySelector('[data-control="key-sheet"]'));
        await tick(); await tick();
        const bar = () => scene.container.querySelector('[data-control="key-sheet"]');
        assert.equal(bar().getAttribute('aria-expanded'), 'true', 'the key sheet is open');
        assert.equal(cue.hidden, true, 'the cue is under the sheet');
        // the board widens (the compact class goes): the refit closes the sheet
        document.body.classList.remove('hud-compact');
        await tick(); await tick();
        assert.ok(!body.querySelector('.ded-icons').classList.contains('ded-narrow'), 'refit to the wide layout');
        assert.equal(bar().getAttribute('aria-expanded'), 'false', 'the sheet is closed');
        assert.equal(cue.hidden, false, 'the cue is back');
        assert.equal(scene._deduction._icon.keyOpen, false, 'and the state says so');
    } finally { document.body.classList.remove('hud-compact'); }
});

test('(R2 extra) the cue hides while a verdict picker is open, and comes back when it closes', async () => {
    const { social, globals } = pub(['a_okafor_pass', 'a_okafor_want']);
    const { scene } = await open({ social, globals });
    const body = scene.container.querySelector('.ded-body');
    const cue = scene.container.querySelector('.ded-more-cue');
    fakeScroll(body, { scrollHeight: 1000, clientHeight: 400, scrollTop: 0 });
    body.dispatchEvent(new window.Event('scroll'));
    assert.equal(cue.hidden, false, 'shown with more below');
    click(card(scene, 'okafor').querySelector('[data-control="mark-guilty"]'));
    await tick(); await tick();
    assert.ok(card(scene, 'okafor').querySelector('.ded-popover'));
    assert.equal(cue.hidden, true, 'hidden while the picker is open');
    click(card(scene, 'okafor').querySelector('[data-control="popover-done"]'));
    assert.equal(card(scene, 'okafor').querySelector('.ded-popover'), null);
    assert.equal(cue.hidden, false, 'back after Done');
    click(card(scene, 'okafor').querySelector('[data-control="mark-guilty"]'));
    await tick(); await tick();
    assert.equal(cue.hidden, true);
    esc();
    assert.equal(cue.hidden, false, 'back after Esc');
});

test('captions: ordinary words are never broken mid-word, and the tile caption holds "unopened"', () => {
    const css = readFileSync(join(root, 'public/break_escape/css/intel-board-deduction-icons.css'), 'utf8');
    for (const rule of css.match(/[^{}]*(ded-cap|ded-legend-word)[^{}]*\{[^}]*\}/g)) assert.doesNotMatch(rule, /anywhere|break-all/, rule);
    // "unopened" is 75 px at 16 px in the pixel font
    const under = css.match(/\.ded-words-on \.ded-cell \.ded-cap \{[^}]*\}/)[0];
    assert.ok(Number(under.match(/[ ;{]width: (\d+)px/)[1]) >= 76, under);
});

test('paging under the sticky key bar: the card that runs past the fold starts below the bar', async () => {
    const { pageDownStep } = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-view.js')));
    const card = (top, height) => ({ getBoundingClientRect: () => ({ top, bottom: top + height }) });
    const body = (barHeight, cards) => ({ clientHeight: 700, getBoundingClientRect: () => ({ top: 100 }),
        querySelector: () => (barHeight === null ? null : { offsetHeight: barHeight }), querySelectorAll: () => cards });
    // no bar (desktop): the page as before
    assert.equal(pageDownStep(body(null, [])), 640);
    assert.equal(pageDownStep(body(0, [card(500, 500)])), 640);
    // bar of 44: the second card (top 500 in the view) is cut, so it lands at 60, under the bar
    assert.equal(pageDownStep(body(44, [card(160, 300), card(600, 400)])), 440);
    // nothing to snap to (a card taller than the page): a page less the bar
    assert.equal(pageDownStep(body(44, [card(160, 3000)])), 596);
});

test('paging with the key bar scrolling away (a phone held sideways): the full page step', async () => {
    const { pageDownStep } = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-view.js')));
    const key = {};
    const bar = { offsetHeight: 44, closest: (sel) => (sel === 'section' ? key : null) };
    const body = (position) => ({ clientHeight: 700, getBoundingClientRect: () => ({ top: 100 }),
        querySelector: () => bar, querySelectorAll: () => [],
        ownerDocument: { defaultView: { getComputedStyle: (el) => ({ position: el === key ? position : 'relative' }) } } });
    assert.equal(pageDownStep(body('static')), 640);
    assert.equal(pageDownStep(body('sticky')), 596);
    const css = readFileSync(join(root, 'public/break_escape/css/intel-board-deduction-icons.css'), 'utf8');
    const sideways = css.slice(css.indexOf('@media (max-height: 500px) and (orientation: landscape)'));
    assert.match(sideways, /\.ded-body:has\(> \.ded-icons\.ded-narrow\) \{ scroll-padding-top: 0; \}/);
});

test('the cue gives way to an open tile popover, so its X can be tapped', () => {
    const icons = readFileSync(new URL('../../public/break_escape/css/intel-board-deduction-icons.css', import.meta.url), "utf8");
    assert.match(icons, /\.ded-root:has\(\.ded-tilepop:not\(\.ded-supplypop\)\) \.ded-more-cue \{ display: none; \}/);
});

test('a tile popup that opens below the fold is scrolled into view, once per opening', async () => {
    const { social, globals } = pub(['a_okafor_pass']);
    const { scene } = await open({ social, globals });
    const body = scene.container.querySelector('.ded-body');
    fakeScroll(body, { scrollHeight: 1000, clientHeight: 400, scrollTop: 100 });
    const real = window.HTMLElement.prototype.getBoundingClientRect;
    window.HTMLElement.prototype.getBoundingClientRect = function () {
        if (this === body) return { top: 0, bottom: 400, height: 400 };
        if (this.classList.contains('ded-tilepop')) return { top: 390, bottom: 450, height: 60 };
        return real.call(this);
    };
    try {
        click(tiles(scene, 'okafor')[1]);
        assert.ok(card(scene, 'okafor').querySelector('.ded-tilepop'));
        assert.equal(body.scrollTop, 150, 'the whole popup is in view');
        body.scrollTop = 120;
        scene._deduction.render();
        assert.equal(body.scrollTop, 120, 'a redraw leaves the player where they scrolled');
        click(scene.container.querySelector('[data-control="tilepop-close"]'));
        assert.equal(body.scrollTop, 120, 'closing it does not move the board');
        click(tiles(scene, 'okafor')[1]);
        assert.equal(body.scrollTop, 170, 'opening it again shows it again');
    } finally { window.HTMLElement.prototype.getBoundingClientRect = real; }
});
