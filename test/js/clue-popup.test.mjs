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
    a1: { kind: 'cell', suspect: 's1', name: 'Ngozi Okoro', npcId: 'n1', total: 1 },
    a2: { kind: 'cell', suspect: 's1', name: 'Ngozi Okoro', npcId: 'n1', total: 2 },
    b1: { kind: 'cell', suspect: 's2', name: 'Erik Lindqvist', npcId: 'n2', total: 1 },
    h1: { kind: 'hearsay', suspect: 's2', name: 'Erik Lindqvist', npcId: 'n2' }
};

function setup({ reduced = false, casebook = true, optedIn = true, cards = CARDS } = {}) {
    const dom = new JSDOM('<!doctype html><body><div id="inventory-container"></div></body>');
    const w = dom.window; const d = w.document;
    const rect = (l, t, wd, ht) => ({ left: l, top: t, width: wd, height: ht, right: l + wd, bottom: t + ht });
    if (casebook) {
        const b = d.createElement('div'); b.id = 'hud-casebook-button'; d.body.appendChild(b);
        b.getBoundingClientRect = () => rect(900, 10, 40, 40);
    }
    d.getElementById('inventory-container').getBoundingClientRect = () => rect(300, 700, 400, 60);
    w.eventDispatcher = new Dispatcher();
    w.npcManager = null;
    w.deductionRuntime = { clueCard: (f) => (optedIn ? cards[f] || null : null) };
    const clk = clock();
    const api = startCluePopup(d, w, { timers: clk, reducedMotion: () => reduced });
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
});

test('one clue: a card with the headshot box, the clue title and "N clues from <NPC>"', () => {
    const s = setup();
    s.emit('a2', 'Okoro: personal phone');
    const [card] = s.cardsNow();
    assert.ok(card);
    assert.ok(card.querySelector('.clue-popup-head'));
    assert.equal(card.querySelector('.clue-popup-kind').textContent, 'NEW CLUE');
    assert.equal(card.querySelector('.clue-popup-title').textContent, 'Okoro: personal phone');
    assert.equal(card.querySelector('.clue-popup-count').textContent, '2 clues from Ngozi Okoro');
    assert.equal(card.querySelector('.clue-popup-x').textContent, 'X');
});

test('the total is what the runtime reports at the time; the popup shows no total of unseen clues', () => {
    const s = setup();
    s.emit('a1');
    const text = s.cardsNow()[0].textContent;
    assert.ok(!/\d\s*\/\s*\d/.test(text), 'no "n/m" denominator');
    assert.ok(!/unseen|more|left|remaining/i.test(text));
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
    s.emit('a1', 'First'); s.emit('b1', 'Second'); s.emit('a2', 'Third');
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

test('a card holds, then flies into the casebook button on whole even pixels, shrunk to 25%, and the button pulses', () => {
    const s = setup();
    s.emit('a1');
    const card = s.cardsNow()[0];
    s.clk.advance(HOLD_MS - 1);
    assert.ok(!card.classList.contains('clue-popup-fly'), 'still holding');
    s.clk.advance(2);
    assert.ok(card.classList.contains('clue-popup-fly'));
    const m = card.style.transform.match(/translate\((-?\d+)px, (-?\d+)px\) scale\(0.25\)/);
    assert.ok(m, card.style.transform);
    // card centre (770,120), button centre (920,30)
    assert.equal(Number(m[1]), 150); assert.equal(Number(m[2]), -90);
    assert.ok(Number(m[1]) % 2 === 0 && Number(m[2]) % 2 === 0);
    assert.match(card.style.transition, /steps\(\d+, end\)/);
    s.clk.advance(FLIGHT_MS);
    assert.ok(s.d.getElementById('hud-casebook-button').classList.contains('clue-pulse'));
    assert.equal(s.cardsNow().length, 0);
});

test('flightPlan rounds to steps of 2px and never has zero steps', () => {
    const p = flightPlan({ left: 0, top: 0, width: 10, height: 10 }, { left: 3, top: 1, width: 10, height: 10 });
    assert.equal(p.dx % 2, 0); assert.equal(p.dy % 2, 0);
    assert.ok(p.steps >= 1);
});

test('reduced motion: no fly transform, the card fades in place and the button still pulses', () => {
    const s = setup({ reduced: true });
    s.emit('a1');
    const card = s.cardsNow()[0];
    s.clk.advance(HOLD_MS + 1);
    assert.ok(card.classList.contains('clue-popup-fade'));
    assert.ok(!card.classList.contains('clue-popup-fly'));
    assert.equal(card.style.transform, '');
    s.clk.advance(500);
    assert.ok(s.d.getElementById('hud-casebook-button').classList.contains('clue-pulse'));
    assert.equal(s.cardsNow().length, 0);
});

test('with no casebook button, the card flies to the inventory container', () => {
    const s = setup({ casebook: false });
    s.emit('a1');
    const card = s.cardsNow()[0];
    s.clk.advance(HOLD_MS + 1);
    assert.ok(card.classList.contains('clue-popup-fly'));
    s.clk.advance(FLIGHT_MS);
    assert.ok(s.d.getElementById('inventory-container').classList.contains('clue-pulse'));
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
    assert.ok(!/gradient|blur|box-shadow:\s*[^n]/.test(block));
    assert.match(block, /Press Start 2P/);
    assert.match(block, /VT323/);
    assert.match(block, /border-image-source: var\(--ui-square-image\)/);
});
