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
const { startCluePopup, countLine, flightPlan, HOLD_MS, FLIGHT_MS } = await imp('ui/clue-popup.js');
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
    assert.equal(countLine(1, 'Ngozi Okoro'), '1 clue from Ngozi Okoro');
    assert.equal(countLine(3, 'Ngozi Okoro'), '3 clues from Ngozi Okoro');
    assert.equal(countLine(2, 'Ngozi Okoro', 4), '2/4 clues from Ngozi Okoro');
});

test('one clue: a card with the headshot box, the clue title and "N clues from <NPC>"', () => {
    const s = setup();
    s.emit('a2', 'Okoro: personal phone');
    const [card] = s.cardsNow();
    assert.ok(card);
    assert.ok(card.querySelector('.clue-popup-head'));
    assert.equal(card.querySelector('.clue-popup-kind').textContent, 'NEW CLUE');
    assert.equal(card.querySelector('.clue-popup-title').textContent, 'Okoro: personal phone');
    assert.equal(card.querySelector('.clue-popup-count').textContent, '2/4 clues from Ngozi Okoro');
    const pips = [...card.querySelectorAll('.clue-popup-pip')];
    assert.equal(pips.length, 4);
    assert.deepEqual(pips.map((p) => p.classList.contains('on')), [true, true, false, false]);
    assert.equal(card.querySelector('.clue-popup-x').textContent, 'X');
});

test('the denominator is the public slot count, the same for every suspect; no unseen-clue wording', () => {
    const s = setup();
    s.emit('a1');
    const first = s.cardsNow()[0].querySelector('.clue-popup-count').textContent;
    s.clk.advance(HOLD_MS + FLIGHT_MS + 1);
    assert.match(first, /^1\/4 clues from Ngozi Okoro$/);
    s.emit('b1');
    assert.match(s.cardsNow()[0].querySelector('.clue-popup-count').textContent, /^1\/4 clues from Erik Lindqvist$/);
    assert.ok(!/unseen|more|left|remaining/i.test(s.cardsNow()[0].textContent));
});

test('a hand-in of four cells for one suspect is one card whose pips fill, then one flight', () => {
    const s = setup();
    s.emit('a1', 'One'); s.emit('a2', 'Two'); s.emit('a3', 'Three'); s.emit('a4', 'Four');
    assert.equal(s.api.pending(), 1);
    const [card] = s.cardsNow();
    assert.equal(card.querySelector('.clue-popup-count').textContent, '4/4 clues from Ngozi Okoro');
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
    assert.match(s.cardsNow()[0].querySelector('.clue-popup-count').textContent, /^2\/4 clues from/);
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
    assert.equal(toasts[0][0], '2/4 clues from Ngozi Okoro');
    s.api.show({ kind: 'hearsay', suspect: 's2', name: 'Erik Lindqvist', npcId: 'n2', title: '' });
    s.clk.advance(100);
    assert.equal(toasts[1][0], 'Clue from Erik Lindqvist');
});
