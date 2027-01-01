// The clue achievement popup (ui/clue-popup.js, slice 6a): card content, the count line, queue order, the fly path,
// reduced motion, the inventory fallback, X, text safety, and no card for a case that has not opted in.
// Real source against jsdom with a manual clock. Run with: bin/test-js test/js/clue-popup.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'clue-popup-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const copy = (rel) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8')); };
copy('utils/npc-headshot.js');
copy('systems/npc-events.js');
copy('ui/clue-popup.js');
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { startCluePopup, countLine, flightPlan, pictureSize, pictureOf, HOLD_MS, QUEUED_HOLD_MS, LONG_EXTRA_MS, FLIGHT_MS } = await imp('ui/clue-popup.js');
const { default: Dispatcher } = await imp('systems/npc-events.js');

function clock() {
    let now = 0; let id = 0; const q = [];
    return {
        set(fn, ms) { const t = { id: ++id, at: now + ms, fn }; q.push(t); return t.id; },
        clear(i) { const k = q.findIndex((t) => t.id === i); if (k >= 0) q.splice(k, 1); },
        advance(ms) {
            const end = now + ms;
            for (;;) {
                q.sort((a, b) => a.at - b.at);
                if (!q.length || q[0].at > end) break;
                const t = q.shift(); now = t.at; t.fn();
            }
            now = end;
        }
    };
}

const CARDS = {
    a1: { kind: 'cell', suspect: 's1', name: 'Ngozi Okoro', npcId: 'n1', total: 1, of: 4 },
    a2: { kind: 'cell', suspect: 's1', name: 'Ngozi Okoro', npcId: 'n1', total: 2, of: 4 },
    a3: { kind: 'cell', suspect: 's1', name: 'Ngozi Okoro', npcId: 'n1', total: 3, of: 4 },
    a4: { kind: 'cell', suspect: 's1', name: 'Ngozi Okoro', npcId: 'n1', total: 4, of: 4 },
    b1: { kind: 'cell', suspect: 's2', name: 'Erik Lindqvist', npcId: 'n2', total: 1, of: 4 },
    c1: { kind: 'cell', suspect: 's3', name: 'Tomas Reyes', npcId: 'n3', total: 1, of: 4 },
    h1: { kind: 'hearsay', suspect: 's2', name: 'Erik Lindqvist', npcId: 'n2' }
};

function setup({ reduced = false, casebook = true, optedIn = true, cards = CARDS, popupOpts = {} } = {}) {
    const dom = new JSDOM('<!doctype html><body><div id="inventory-container"></div></body>');
    const w = dom.window; const d = w.document;
    const rect = (l, t, wd, ht) => ({ left: l, top: t, width: wd, height: ht, right: l + wd, bottom: t + ht });
    if (casebook) {
        // the casebook's slot in the kit row
        const b = d.createElement('div'); b.id = 'casebook-slot'; b.className = 'inventory-slot';
        const item = d.createElement('img');
        item.scenarioData = { type: 'case-file', minigameData: { mode: 'deduction' } };
        b.appendChild(item);
        d.getElementById('inventory-container').appendChild(b);
        b.getBoundingClientRect = () => rect(640, 710, 40, 40);
        w.inventory = { items: [item] };
    }
    d.getElementById('inventory-container').getBoundingClientRect = () => rect(300, 700, 400, 60);
    w.eventDispatcher = new Dispatcher();
    w.npcManager = null;
    w.deductionRuntime = { clueCard: (f) => (optedIn ? cards[f] || null : null) };
    const clk = clock();
    const api = startCluePopup(d, w, { timers: clk, reducedMotion: () => reduced, ...popupOpts });
    const layer = () => d.getElementById('clue-popup-layer');
    const cardsNow = () => [...(layer()?.querySelectorAll('.clue-popup-card') || [])];
    // every card reads the same rect, so flight is testable without layout
    const origCreate = d.createElement.bind(d);
    d.createElement = (tag) => { const el = origCreate(tag); el.getBoundingClientRect = () => rect(600, 80, 340, 80); return el; };
    const emit = (fact, label = `Label ${fact}`, source = 'object') => w.eventDispatcher.emit('intel_collected', { id: fact, fact, label, source });
    return { w, d, api, clk, layer, cardsNow, emit };
}

test('the count line is singular for one clue and plural after', () => {
    assert.equal(countLine(1, 'Ngozi Okoro'), '1 clue about Ngozi Okoro');
    assert.equal(countLine(3, 'Ngozi Okoro'), '3 clues about Ngozi Okoro');
    assert.equal(countLine(2, 'Ngozi Okoro', 4), '2/4 clues about Ngozi Okoro');
});

test('one clue: a card with the headshot box, the clue title and "N clues from <NPC>"', () => {
    const s = setup();
    s.emit('a2', 'Okoro: personal phone');
    const [card] = s.cardsNow();
    assert.ok(card);
    assert.ok(card.querySelector('.clue-popup-head'));
    assert.equal(card.querySelector('.clue-popup-kind').textContent, 'NEW CLUE');
    assert.equal(card.querySelector('.clue-popup-title').textContent, 'Okoro: personal phone');
    assert.equal(card.querySelector('.clue-popup-count').textContent, '2/4 clues about Ngozi Okoro');
    const pips = [...card.querySelectorAll('.clue-popup-pip')];
    assert.equal(pips.length, 4);
    assert.deepEqual(pips.map((p) => p.classList.contains('on')), [true, true, false, false]);
    assert.equal(card.querySelector('.clue-popup-x').textContent, 'X');
});

test('the denominator is the box count of that card, and no unseen-clue wording', () => {
    const s = setup();
    s.emit('a1');
    const first = s.cardsNow()[0].querySelector('.clue-popup-count').textContent;
    s.clk.advance(HOLD_MS + FLIGHT_MS + 1);
    assert.match(first, /^1\/4 clues about Ngozi Okoro$/);
    s.emit('b1');
    assert.match(s.cardsNow()[0].querySelector('.clue-popup-count').textContent, /^1\/4 clues about Erik Lindqvist$/);
    assert.ok(!/unseen|more|left|remaining/i.test(s.cardsNow()[0].textContent));
});

test('a hand-in of four cells for one suspect is one card whose pips fill, then one flight', () => {
    const s = setup();
    s.emit('a1', 'One'); s.emit('a2', 'Two'); s.emit('a3', 'Three'); s.emit('a4', 'Four');
    assert.equal(s.api.pending(), 1);
    const [card] = s.cardsNow();
    assert.equal(card.querySelector('.clue-popup-count').textContent, '4/4 clues about Ngozi Okoro');
    assert.equal(card.querySelectorAll('.clue-popup-pip.on').length, 4);
    assert.equal(card.querySelector('.clue-popup-title').textContent, 'Four');
    // a later pip takes a later step of its own
    const delays = [...card.querySelectorAll('.clue-popup-pip')].map((p) => p.style.transitionDelay);
    assert.deepEqual(delays, ['0ms', '0ms', '0ms', '0ms']);
    s.clk.advance(HOLD_MS + 1);
    assert.ok(card.classList.contains('clue-popup-fly'));
    s.clk.advance(FLIGHT_MS);
    assert.equal(s.cardsNow().length, 0);
});

test('a merge restarts the hold, and a merged card fills its new pips one by one', () => {
    const s = setup();
    s.emit('a1');
    s.clk.advance(HOLD_MS - 100);
    s.emit('a3');
    const card = s.cardsNow()[0];
    const delays = [...card.querySelectorAll('.clue-popup-pip.on')].map((p) => p.style.transitionDelay);
    assert.deepEqual(delays, ['0ms', '0ms', '100ms']);
    s.clk.advance(200);
    assert.ok(!card.classList.contains('clue-popup-fly'), 'the hold started again');
    s.clk.advance(HOLD_MS);
    assert.ok(card.classList.contains('clue-popup-fly'));
});

test('a clue for someone else queues, and a clue for a person already waiting merges into that card', () => {
    const s = setup();
    s.emit('a1'); s.emit('b1'); s.emit('b1');
    assert.equal(s.api.pending(), 2);
});

test('a hearsay card says HEARD, adds no count line and no "clues from"', () => {
    const s = setup();
    s.emit('h1', 'Lindqvist is said to have a phone');
    const [card] = s.cardsNow();
    assert.equal(card.querySelector('.clue-popup-kind').textContent, 'HEARD');
    assert.ok(!/clues? from/.test(card.textContent));
});

test('no card for a case that has not opted in (the runtime returns no card), for an unknown fact, or for a restore', () => {
    const off = setup({ optedIn: false });
    off.emit('a1');
    assert.equal(off.cardsNow().length, 0);
    assert.equal(off.layer(), null);
    const s = setup();
    s.emit('zzz');
    s.emit('a1', 'x', 'deduction_restore');
    assert.equal(s.cardsNow().length, 0);
});

test('three clues at once queue: one card at a time, in order, each after the previous flight', () => {
    const s = setup();
    s.emit('a1', 'First'); s.emit('b1', 'Second'); s.emit('c1', 'Third');
    assert.equal(s.api.pending(), 3);
    const titles = [];
    for (let i = 0; i < 3; i++) {
        assert.equal(s.cardsNow().length, 1, 'only one card on screen');
        titles.push(s.cardsNow()[0].querySelector('.clue-popup-title').textContent);
        s.clk.advance(HOLD_MS + FLIGHT_MS + 1);
    }
    assert.deepEqual(titles, ['First', 'Second', 'Third']);
    assert.equal(s.cardsNow().length, 0);
    assert.equal(s.api.pending(), 0);
});

test('a card holds, then flies into the kit slot of the casebook on whole even pixels, shrunk to 25%, and the slot pulses', () => {
    const s = setup();
    s.emit('a1');
    const card = s.cardsNow()[0];
    s.clk.advance(HOLD_MS - 1);
    assert.ok(!card.classList.contains('clue-popup-fly'), 'still holding');
    s.clk.advance(2);
    assert.ok(card.classList.contains('clue-popup-fly'));
    // mid-flight frames are on whole even pixels in both axes
    s.clk.advance(FLIGHT_MS / 2);
    const mid = card.style.transform.match(/translate\((-?\d+)px, (-?\d+)px\)/);
    assert.ok(mid, card.style.transform);
    assert.ok(Number(mid[1]) % 2 === 0 && Number(mid[2]) % 2 === 0);
    s.clk.advance(FLIGHT_MS / 2 - 1);
    const m = card.style.transform.match(/translate\((-?\d+)px, (-?\d+)px\) scale\(0.25\)/);
    assert.ok(m, card.style.transform);
    // card centre (770,120), slot centre (660,730)
    assert.equal(Number(m[1]), -110); assert.equal(Number(m[2]), 610);
    assert.ok(Number(m[1]) % 2 === 0 && Number(m[2]) % 2 === 0);
    assert.ok(s.d.getElementById('casebook-slot').classList.contains('clue-pulse'));
    assert.equal(s.cardsNow().length, 0);
});

test('flightPlan rounds to steps of 2px and never has zero steps', () => {
    const p = flightPlan({ left: 0, top: 0, width: 10, height: 10 }, { left: 3, top: 1, width: 10, height: 10 });
    assert.equal(p.dx % 2, 0); assert.equal(p.dy % 2, 0);
    assert.ok(p.steps >= 1);
});

test('reduced motion: no fly transform, the card fades in place and the slot still pulses', () => {
    const s = setup({ reduced: true });
    s.emit('a1');
    const card = s.cardsNow()[0];
    s.clk.advance(HOLD_MS + 1);
    assert.ok(card.classList.contains('clue-popup-fade'));
    assert.ok(!card.classList.contains('clue-popup-fly'));
    assert.equal(card.style.transform, '');
    s.clk.advance(500);
    assert.ok(s.d.getElementById('casebook-slot').classList.contains('clue-pulse'));
    assert.equal(s.cardsNow().length, 0);
});

test('with no casebook and no Bag button, the card flies to the inventory container', () => {
    const s = setup({ casebook: false });
    s.emit('a1');
    const card = s.cardsNow()[0];
    s.clk.advance(HOLD_MS + 1);
    assert.ok(card.classList.contains('clue-popup-fly'));
    s.clk.advance(FLIGHT_MS);
    assert.ok(s.d.getElementById('inventory-container').classList.contains('clue-pulse'));
});

test('a casebook slot not on screen (scrolled out of the strip, or hidden): the card flies to the Bag button, else the tray', () => {
    const away = [
        (slot) => { slot.getBoundingClientRect = () => ({ left: 800, top: 710, width: 40, height: 40 }); },
        (slot) => { slot.classList.add('tray-hidden'); },
    ];
    for (const move of away) {
        for (const bagButton of [true, false]) {
            const s = setup();
            if (bagButton) {
                const b = s.d.createElement('button'); b.id = 'inventory-bag-button';
                s.d.getElementById('inventory-container').appendChild(b);
            }
            move(s.d.getElementById('casebook-slot'));
            s.emit('a1');
            s.clk.advance(HOLD_MS + FLIGHT_MS + 1);
            const to = s.d.getElementById(bagButton ? 'inventory-bag-button' : 'inventory-container');
            assert.ok(to.classList.contains('clue-pulse'));
            assert.ok(!s.d.getElementById('casebook-slot').classList.contains('clue-pulse'));
        }
    }
});

test('X sends the card away early, and it still flies; the next card follows', () => {
    const s = setup();
    s.emit('a1', 'One'); s.emit('b1', 'Two');
    const card = s.cardsNow()[0];
    card.querySelector('.clue-popup-x').click();
    assert.ok(card.classList.contains('clue-popup-fly'));
    s.clk.advance(FLIGHT_MS);
    assert.equal(s.cardsNow()[0].querySelector('.clue-popup-title').textContent, 'Two');
});

test('X pressed during the slide-in drops the slide first, then measures the card', () => {
    const s = setup();
    s.emit('a1');
    const card = s.cardsNow()[0];
    let classAtMeasure = null;
    const rect = card.getBoundingClientRect;
    card.getBoundingClientRect = () => { classAtMeasure = card.classList.contains('clue-popup-fly'); return rect(); };
    card.querySelector('.clue-popup-x').click();
    assert.equal(classAtMeasure, true);
});

test('the X is the shared pixel X and the layer is placed by the HUD lanes (zoom list, card body not clickable)', () => {
    const s = setup();
    s.emit('a1');
    assert.ok(s.cardsNow()[0].querySelector('.clue-popup-x').classList.contains('minigame-close-button'));
    const css = readFileSync(join(js, '../css/hud.css'), 'utf8');
    assert.match(css.slice(0, css.indexOf('{')), /#clue-popup-layer/);
    const block = css.slice(css.indexOf('The clue achievement popup'));
    assert.match(block.slice(block.indexOf('.clue-popup-card {'), block.indexOf('}', block.indexOf('.clue-popup-card {'))), /pointer-events: none/);
});

test('text is set with textContent only: markup in a title or a name stays text', () => {
    const cards = { x: { kind: 'cell', suspect: 's', name: '<img src=x onerror=alert(1)>', npcId: 'n', total: 1 } };
    const s = setup({ cards });
    s.emit('x', '<b>bold</b>');
    const card = s.cardsNow()[0];
    assert.equal(card.querySelector('img'), null);
    assert.equal(card.querySelector('b'), null);
    assert.equal(card.querySelector('.clue-popup-title').textContent, '<b>bold</b>');
});

test('started twice is one popup, one listener (no doubled cards)', () => {
    const s = setup();
    assert.equal(startCluePopup(s.d, s.w), s.api);
    s.emit('a1');
    assert.equal(s.cardsNow().length, 1);
    assert.equal(s.api.pending(), 1);
});

test('the source has no rounded corners, smooth fonts or innerHTML; the CSS skin is square and pixel-fonted', () => {
    const src = readFileSync(join(js, 'ui/clue-popup.js'), 'utf8');
    assert.ok(!/innerHTML|insertAdjacentHTML/.test(src));
    const css = readFileSync(join(js, '../css/hud.css'), 'utf8');
    const block = css.slice(css.indexOf('The clue achievement popup'));
    assert.ok(!/border-radius:\s*[1-9]/.test(block));
    // a hard inset line (no blur, no spread past the edge) is pixel art; anything softer is not
    assert.ok(!/gradient|blur|box-shadow:\s*[^n]/.test(block.replace(/box-shadow: inset 0 0 0 \d+px #[0-9a-f]+;/g, '')));
    assert.match(block, /Press Start 2P/);
    assert.match(block, /VT323/);
    assert.match(block, /border-image-source: var\(--ui-square-image\)/);
});

test('a merge that rewraps the card asks the HUD lanes for a new pass, and a new card stays hidden until the lanes place it', () => {
    const s = setup();
    let passes = 0;
    s.w.__hudLanesStarted = { relayout: () => { passes++; } };
    s.emit('a1', 'One');
    const afterFirst = passes;
    assert.equal(s.layer().style.visibility, 'hidden', 'hidden until the lanes set data-lane');
    s.emit('a2', 'A much longer second title that will wrap onto another line');
    assert.ok(passes > afterFirst, 'the merge relays out');
});

test('the card X has no hit-area spill (hud.css)', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/hud.css'), 'utf8');
    assert.match(css, /\.clue-popup-card > \.clue-popup-x::after \{ inset: 0; \}/);
});

// ---- review R3 ----
test('M1: under --hud-zoom 2 the flight is divided by the zoom, so the card still lands on the button', () => {
    const s = setup();
    const cs = s.w.getComputedStyle.bind(s.w);
    s.w.getComputedStyle = (el, ...r) => (el && el.id === 'clue-popup-layer' ? { zoom: '2', display: 'block', visibility: 'visible' } : cs(el, ...r));
    s.emit('a1');
    const card = s.cardsNow()[0];
    s.clk.advance(HOLD_MS + FLIGHT_MS);
    const m = card.style.transform.match(/translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(0.25\)/);
    assert.ok(m, card.style.transform);
    assert.equal(Number(m[1]), -110 / 2); assert.equal(Number(m[2]), 610 / 2);
});

test('M3: a card waits while a minigame or chat is open, and starts when it ends', () => {
    const s = setup();
    s.w.MinigameFramework = { currentMinigame: { _ending: false } };
    s.emit('a1');
    assert.equal(s.cardsNow().length, 0, 'nothing drawn over the panel');
    assert.equal(s.api.pending(), 1, 'the clue is queued, not lost');
    s.clk.advance(1000);
    assert.equal(s.cardsNow().length, 0);
    s.w.MinigameFramework.currentMinigame = null;
    s.w.eventDispatcher.emit('minigame_ended', {});
    s.clk.advance(200);
    assert.equal(s.cardsNow().length, 1, 'the card starts after the panel closes');
});

test('M3: with no minigame_ended event the retry still starts the card once the panel is gone', () => {
    const s = setup();
    s.w.MinigameFramework = { currentMinigame: {} };
    s.emit('a1');
    s.w.MinigameFramework = { currentMinigame: { _ending: true } };
    s.clk.advance(500);
    assert.equal(s.cardsNow().length, 1);
});

test('M2: a card the lane could not fit is dropped and the clue gets its ordinary Noted toast', () => {
    const s = setup();
    s.w.__hudLanesStarted = { relayout() { s.layer().dataset.yielded = '1'; } };
    const toasts = [];
    s.w.gameAlert = (...a) => toasts.push(a);
    s.w.deductionRuntime.clueIcon = () => '/i/x.png';
    s.emit('a1', 'Seen at the till');
    s.clk.advance(100);
    assert.equal(s.cardsNow().length, 0);
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0][0], 'Seen at the till');
    assert.equal(toasts[0][2], 'Noted');
    assert.deepEqual(toasts[0][4], { icon: '/i/x.png' });
    assert.equal(s.api.pending(), 0);
});

test('m4: a card built with total 0 survives a merge', () => {
    const s = setup();
    assert.doesNotThrow(() => {
        s.api.show({ kind: 'cell', suspect: 's1', name: 'Ngozi Okoro', npcId: 'n1', total: 0, of: 4, title: 'A' });
        s.api.show({ kind: 'cell', suspect: 's1', name: 'Ngozi Okoro', npcId: 'n1', total: 2, of: 4, title: 'B' });
    });
    assert.match(s.cardsNow()[0].querySelector('.clue-popup-count').textContent, /^2\/4 clues about/);
    assert.equal(s.cardsNow()[0].querySelectorAll('.clue-popup-pip').length, 4);
});

// ---- review R4 ----
test('N1: the lanes set data-yielded late (200 ms, a slow frame): one Noted toast, no card, no second toast at departure', () => {
    const s = setup();
    s.w.__hudLanesStarted = { relayout() { s.clk.set(() => { s.layer().dataset.yielded = '1'; }, 200); } };
    const toasts = [];
    s.w.gameAlert = (...a) => toasts.push(a);
    s.emit('a1', 'Seen at the till');
    s.clk.advance(100);
    assert.equal(toasts.length, 0, 'the 60 ms look finds nothing yet');
    s.clk.advance(300);
    assert.equal(toasts.length, 1, 'the 250 ms look finds the flag');
    assert.equal(s.cardsNow().length, 0);
    s.clk.advance(3000);
    assert.equal(toasts.length, 1, 'fires exactly once');
});

test('N1: the flag lands after both looks but before the card departs: the departure check raises the toast once', () => {
    const s = setup();
    s.w.__hudLanesStarted = { relayout() { s.clk.set(() => { s.layer().dataset.yielded = '1'; }, 900); } };
    const toasts = [];
    s.w.gameAlert = (...a) => toasts.push(a);
    s.emit('a1', 'Seen at the till');
    s.clk.advance(HOLD_MS + 50);
    assert.equal(toasts.length, 1);
    assert.equal(s.cardsNow().length, 0);
    s.clk.advance(3000);
    assert.equal(toasts.length, 1);
});

test('N3: a panel that opens while a card is held sends the card away', () => {
    const s = setup();
    s.emit('a1');
    assert.equal(s.cardsNow().length, 1);
    s.clk.advance(300);
    assert.equal(s.cardsNow().length, 1, 'no panel: the card stays');
    s.w.MinigameFramework = { currentMinigame: { _ending: false } };
    s.clk.advance(200 + FLIGHT_MS + 100);
    assert.equal(s.cardsNow().length, 0, 'gone well before the 1.6 s hold would end');
});

test('N4: the minigame_ended start delay is its own option, and the retry option does not change it', () => {
    const s = setup({ popupOpts: { panelRetryMs: 5000, endedDelayMs: 500 } });
    s.w.MinigameFramework = { currentMinigame: {} };
    s.emit('a1');
    s.w.MinigameFramework = { currentMinigame: null };
    s.w.eventDispatcher.emit('minigame_ended', {});
    s.clk.advance(300);
    assert.equal(s.cardsNow().length, 0);
    s.clk.advance(300);
    assert.equal(s.cardsNow().length, 1);
});

test('N5: the fallback toast never shows the NPC name alone: with no title it gives the count line or "Clue from"', () => {
    const s = setup();
    s.w.__hudLanesStarted = { relayout() { s.layer().dataset.yielded = '1'; } };
    const toasts = [];
    s.w.gameAlert = (...a) => toasts.push(a);
    s.api.show({ kind: 'cell', suspect: 's1', name: 'Ngozi Okoro', npcId: 'n1', total: 2, of: 4, title: '' });
    s.clk.advance(100);
    assert.equal(toasts[0][0], '2/4 clues about Ngozi Okoro');
    s.api.show({ kind: 'hearsay', suspect: 's2', name: 'Erik Lindqvist', npcId: 'n2', title: '' });
    s.clk.advance(100);
    assert.equal(toasts[1][0], 'Clue from Erik Lindqvist');
});

// ---- the clue's own casebook picture ------------------------------------------------------------------------------

const PICS = {
    p1: { kind: 'cell', suspect: 's1', name: 'Ngozi Okoro', npcId: 'n1', total: 1, of: 4, icon: 'scar' },
    p2: { kind: 'cell', suspect: 's1', name: 'Ngozi Okoro', npcId: 'n1', total: 2, of: 4, icon: 'ring/none' },
    p3: { kind: 'cell', suspect: 's1', name: 'Ngozi Okoro', npcId: 'n1', total: 3, of: 4 },
    q1: { kind: 'cell', suspect: 's2', name: 'Erik Lindqvist', npcId: 'n2', total: 1, of: 4, icon: 'briefcase' },
    r1: { kind: 'cell', suspect: 's3', name: 'Tomas Reyes', npcId: 'n3', total: 1, of: 4, icon: 'chair-empty' },
    n1: { kind: 'cell', suspect: 's2', name: 'Erik Lindqvist', npcId: 'n2', total: 1, of: 4 },
    hp: { kind: 'hearsay', suspect: 's2', name: 'Erik Lindqvist', npcId: 'n2', icon: 'scar' }
};
/** Load a card's picture as the browser would: a natural size, then the load event (or the error event). */
function loadPic(card, size = 48, ok = true) {
    const img = card.querySelector('.clue-popup-pic-img');
    if (!img) return null;
    if (ok) {
        Object.defineProperty(img, 'naturalWidth', { value: size, configurable: true });
        Object.defineProperty(img, 'naturalHeight', { value: size, configurable: true });
    }
    img.dispatchEvent(new img.ownerDocument.defaultView.Event(ok ? 'load' : 'error'));
    return card.querySelector('.clue-popup-pic');
}

test('pictureSize: the largest whole number of screen pixels per art pixel inside the 64px box, never under one', () => {
    for (const [zoom, dpr] of [[1, 1], [1.5, 1], [1, 2], [1, 3], [2, 1.5], [0.5, 2], [1.25, 2.625]]) {
        const { k, css } = pictureSize(48, zoom, dpr);
        assert.ok(Number.isInteger(k) && k >= 1, `k=${k} at zoom ${zoom} dpr ${dpr}`);
        assert.ok(Math.abs((css * zoom * dpr) / 48 - k) < 1e-9, 'each art pixel covers exactly k screen pixels');
        assert.ok(css <= 64 + 1e-9, `fits the headshot's 64px at zoom ${zoom} dpr ${dpr}`);
        assert.ok(pictureSize(48, zoom, dpr).k * 48 > 64 * zoom * dpr - 48, 'one step larger would not fit');
    }
    assert.deepEqual(pictureSize(48, 1, 1), { k: 1, css: 48 });
    assert.deepEqual(pictureSize(48, 1.5, 1), { k: 2, css: 64 });
    assert.equal(pictureSize(96, 1, 1).k, 1, 'a picture larger than the box still shows at one, never shrunk');
});

test('pictureOf: a cell with a valid icon and a title; nothing for hearsay, no title, or a bad id', () => {
    assert.equal(pictureOf({ kind: 'cell', icon: 'scar', title: 'A scar' }), 'scar');
    assert.equal(pictureOf({ kind: 'cell', icon: 'scar', title: '  ' }), null, 'with no title the picture would say more than the text');
    assert.equal(pictureOf({ kind: 'hearsay', icon: 'scar', title: 'Heard' }), null);
    assert.equal(pictureOf({ kind: 'cell', icon: '../x', title: 'T' }), null);
    assert.equal(pictureOf({ kind: 'cell', title: 'T' }), null);
});

test('a clue with a picture: hidden until it loads, then between the headshot and the text at a whole-number scale', () => {
    const t = setup({ cards: PICS });
    t.emit('p1', 'A scar on the left hand');
    const card = t.cardsNow()[0];
    const box = card.querySelector('.clue-popup-pic');
    assert.ok(box && box.hidden, 'no box shows before the picture is in');
    assert.equal(card.querySelector('.clue-popup-pic-img').getAttribute('src'), '/break_escape/assets/icons/deduction/scar.png');
    loadPic(card, 48);
    assert.equal(box.hidden, false);
    assert.equal(box.dataset.scale, '1');
    assert.equal(card.querySelector('.clue-popup-pic-img').style.width, '48px');
    assert.equal(box.querySelector('.clue-popup-pic-img').style.width, '48px');
    assert.deepEqual([...card.children].map((c) => c.className.split(' ')[0]), ['clue-popup-frame', 'clue-popup-pic', 'clue-popup-text', 'minigame-close-button']);
    assert.equal(box.getAttribute('aria-hidden'), 'true', 'the title already says it; the picture is not read out twice');
    assert.equal(card.querySelector('.clue-popup-title').textContent, 'A scar on the left hand');
});

test('a clue with no picture builds today\'s card, and a picture that fails to load leaves no gap', () => {
    const t = setup({ cards: PICS });
    t.emit('n1');
    let card = t.cardsNow()[0];
    assert.equal(card.querySelector('.clue-popup-pic'), null);
    assert.deepEqual([...card.children].map((c) => c.className.split(' ')[0]), ['clue-popup-frame', 'clue-popup-text', 'minigame-close-button']);
    card.querySelector('.clue-popup-x').click();
    t.clk.advance(FLIGHT_MS + 10);
    t.emit('q1');
    card = t.cardsNow()[0];
    loadPic(card, 48, false);
    assert.equal(card.querySelector('.clue-popup-pic'), null, 'the failed picture is gone, not a broken image');
    assert.equal(card.querySelector('img.clue-popup-pic-img'), null);
});

test('no picture without a title, and none on a hearsay card', () => {
    const t = setup({ cards: PICS });
    t.emit('p1', '');
    assert.equal(t.cardsNow()[0].querySelector('.clue-popup-pic'), null);
    t.cardsNow()[0].querySelector('.clue-popup-x').click();
    t.clk.advance(FLIGHT_MS + 10);
    t.emit('hp', 'Heard he was late');
    assert.equal(t.cardsNow()[0].querySelector('.clue-popup-pic'), null);
});

test('a "/none" clue draws the board\'s slash over its picture, at the same size', () => {
    const t = setup({ cards: PICS });
    t.emit('p2', 'No ring');
    const card = t.cardsNow()[0];
    const slash = card.querySelector('.clue-popup-pic-slash');
    assert.ok(slash);
    assert.equal(slash.getAttribute('src'), '/break_escape/assets/icons/deduction/overlay-none.png');
    assert.equal(card.querySelector('.clue-popup-pic-img').getAttribute('src'), '/break_escape/assets/icons/deduction/ring.png');
    loadPic(card, 48);
    assert.equal(slash.style.width, card.querySelector('.clue-popup-pic-img').style.width);
});

test('several clues at once: each card shows its own picture in turn', () => {
    const t = setup({ cards: PICS });
    t.emit('p1'); t.emit('q1'); t.emit('r1');
    const seen = [];
    for (let i = 0; i < 3; i++) {
        const card = t.cardsNow()[0];
        seen.push(card.querySelector('.clue-popup-pic').dataset.icon);
        t.clk.advance(HOLD_MS + FLIGHT_MS + 10);
    }
    assert.deepEqual(seen, ['scar', 'briefcase', 'chair-empty']);
});

test('a merge into the held card swaps the picture to the newest clue, and a newest clue with none clears it', () => {
    const t = setup({ cards: PICS });
    t.emit('p1', 'A scar');
    const card = t.cardsNow()[0];
    loadPic(card);
    t.emit('p2', 'No ring');
    assert.equal(card.querySelectorAll('.clue-popup-pic').length, 1);
    assert.equal(card.querySelector('.clue-popup-pic').dataset.icon, 'ring/none');
    t.emit('p3', 'Left-handed');
    assert.equal(card.querySelector('.clue-popup-pic'), null);
    assert.equal(card.querySelector('.clue-popup-title').textContent, 'Left-handed');
});

test('a merge into a waiting card takes the newest clue\'s picture too', () => {
    const t = setup({ cards: PICS });
    t.emit('q1'); t.emit('p3', 'Left-handed'); t.emit('p1', 'A scar');
    t.clk.advance(HOLD_MS + FLIGHT_MS + 10);
    assert.equal(t.cardsNow()[0].querySelector('.clue-popup-pic').dataset.icon, 'scar');
});

test('under a zoom the picture still lands on whole screen pixels per art pixel', () => {
    const t = setup({ cards: PICS });
    t.w.devicePixelRatio = 2;
    const gcs = t.w.getComputedStyle.bind(t.w);
    t.w.getComputedStyle = (el) => (el.id === 'clue-popup-layer' ? { zoom: '1.5', display: '', visibility: '' } : gcs(el));
    t.emit('p1', 'A scar');
    const box = loadPic(t.cardsNow()[0], 48);
    assert.equal(box.dataset.scale, '4', '64px at 1.5 x 2 = 192 screen px: four per art pixel');
    assert.equal(parseFloat(box.querySelector('.clue-popup-pic-img').style.width) * 3, 192);
});

test('the picture CSS: square, 2px border, pixelated, hidden while loading (hud.css)', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/hud.css'), 'utf8');
    const rule = (sel) => (css.match(new RegExp(`${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`)) || [])[1] || '';
    assert.match(rule('.clue-popup-pic'), /border: 2px solid/);
    assert.doesNotMatch(rule('.clue-popup-pic'), /radius/);
    assert.match(rule('.clue-popup-pic[hidden]'), /display: none/);
    assert.match(css, /\.clue-popup-pic-slash \{ display: block; image-rendering: pixelated; \}|\.clue-popup-pic-slash \{[^}]*pixelated/);
});

test('the source line shows under the title, follows a merge to the newest clue, and is absent without one', () => {
    const cards = { ...CARDS, a1: { ...CARDS.a1, from: 'Erik Lindqvist said so.' }, a2: { ...CARDS.a2, from: 'From the locker.' } };
    const s = setup({ cards });
    s.emit('a1');
    const [card] = s.cardsNow();
    assert.equal(card.querySelector('.clue-popup-from').textContent, 'Erik Lindqvist said so.');
    s.emit('a2');
    assert.equal(card.querySelector('.clue-popup-from').textContent, 'From the locker.');
    s.emit('a3');
    assert.equal(card.querySelector('.clue-popup-from'), null);
});

// ---- a card cut off by a panel (clue read from a note, notebook or suitcase) ----
const openPanel = (s) => { s.w.MinigameFramework = { currentMinigame: { _ending: false } }; };
const closePanel = (s) => { s.w.MinigameFramework = { currentMinigame: null }; s.w.eventDispatcher.emit('minigame_ended', {}); };
const titleOf = (s) => s.cardsNow()[0].querySelector('.clue-popup-title').textContent;
function shownOnce(s) {
    closePanel(s);
    s.clk.advance(200);
    assert.equal(s.cardsNow().length, 1, 'the card shows after the panel closes');
    s.clk.advance(HOLD_MS + FLIGHT_MS + 100);
    s.clk.advance(10000);
    assert.equal(s.cardsNow().length, 0);
    assert.equal(s.api.pending(), 0, 'shown once, not queued again');
}

for (const delay of [0, 100, 1000]) {
    test(`a panel opening ${delay} ms after the clue keeps the card for after it closes`, () => {
        const s = setup();
        s.emit('a1');
        s.clk.advance(delay);
        openPanel(s);
        s.clk.advance(500);
        assert.equal(s.cardsNow().length, 0, 'nothing over the panel');
        assert.equal(s.api.pending(), 1);
        shownOnce(s);
    });
}

test('two clues in one note make one card with the newer count, after the note closes', () => {
    const s = setup();
    s.emit('a1');
    openPanel(s);
    s.clk.advance(200);
    s.emit('a2');
    s.clk.advance(1000);
    assert.equal(s.api.pending(), 1, 'merged');
    closePanel(s);
    s.clk.advance(200);
    assert.equal(titleOf(s), 'Label a2');
    assert.match(s.cardsNow()[0].querySelector('.clue-popup-count').textContent, /^2\/4 clues about/);
    s.clk.advance(HOLD_MS + FLIGHT_MS + 10000);
    assert.equal(s.api.pending(), 0);
});

test('a panel that closes and another that opens straight away still leaves one card for later', () => {
    const s = setup();
    s.emit('a1');
    openPanel(s);
    s.clk.advance(300);
    closePanel(s);
    s.clk.advance(50);
    openPanel(s);
    s.clk.advance(1000);
    assert.equal(s.cardsNow().length, 0);
    closePanel(s);
    s.clk.advance(200);
    openPanel(s); // and once more while the card is up again
    s.clk.advance(1000);
    assert.equal(s.api.pending(), 1);
    shownOnce(s);
});

test('a panel open for minutes loses nothing', () => {
    const s = setup();
    openPanel(s);
    s.emit('a1');
    s.clk.advance(5 * 60 * 1000);
    assert.equal(s.cardsNow().length, 0);
    shownOnce(s);
});

test('leaving the game with a card waiting: the next visit restores the clue and shows no card', () => {
    const before = setup();
    openPanel(before);
    before.emit('a1');
    const after = setup();
    after.emit('a1', 'Label a1', 'deduction_restore');
    after.clk.advance(10000);
    assert.equal(after.cardsNow().length, 0);
    assert.equal(after.api.pending(), 0);
});

test('below 360px wide the picture goes and the card keeps its plain width (hud.css)', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/hud.css'), 'utf8');
    const block = css.match(/@media \(max-width: 359\.98px\) \{\n([\s\S]*?)\n\}/)[1];
    assert.match(block, /\.clue-popup-card > \.clue-popup-pic \{ display: none; \}/);
    assert.match(block, /:has\(> \.clue-popup-pic:not\(\[hidden\]\)\) \{ width: min\(340px, 100%\); \}/);
    assert.ok(css.indexOf('@media (max-width: 359.98px)') > css.indexOf('width: min(408px, 100%)'), 'after the wide rule it overrides');
});

test('the headshot frame and the picture frame are one size, fixed by the CSS', () => {
    const css = readFileSync(join(js, '../css/hud.css'), 'utf8');
    for (const sel of ['.clue-popup-frame {', '.clue-popup-pic {']) {
        const rule = css.slice(css.indexOf(sel), css.indexOf('}', css.indexOf(sel)));
        for (const d of ['box-sizing: content-box', 'width: 64px', 'height: 64px', 'border: 2px solid']) assert.ok(rule.includes(d), `${sel} ${d}`);
        assert.ok(!rule.includes('padding'), sel);
    }
});

test('a card with six lines of text is held a second longer, alone or with another waiting', () => {
    for (const waiting of [false, true]) {
        const s = setup();
        s.emit('a1');
        const card = s.cardsNow()[0];
        // the fake DOM lays nothing out: give each line of text a height, six in all
        const parts = [...card.querySelector('.clue-popup-text').children].filter((p) => !p.classList.contains('clue-popup-pips'));
        parts.forEach((p, i) => Object.defineProperty(p, 'offsetHeight', { configurable: true, get: () => (i === 0 ? 20 * (7 - parts.length) : 20) }));
        const gcs = s.w.getComputedStyle.bind(s.w);
        s.w.getComputedStyle = (el, ...r) => (parts.includes(el) ? { lineHeight: '20px' } : gcs(el, ...r));
        s.emit('a2'); // merges into the card and restarts its hold, now measured
        if (waiting) s.emit('b1');
        const held = (waiting ? QUEUED_HOLD_MS : HOLD_MS) + LONG_EXTRA_MS;
        s.clk.advance(held - 1);
        assert.ok(!card.classList.contains('clue-popup-fly'), `still up (waiting: ${waiting})`);
        s.clk.advance(2);
        assert.ok(card.classList.contains('clue-popup-fly'), `gone after ${held} ms (waiting: ${waiting})`);
    }
});
