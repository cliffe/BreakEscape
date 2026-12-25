// Dusting kit on short, small phones (667x375): the .dusting-tight layout. Pinned lift, one scrolling panel,
// cards before the long explanation, a "More below" cue, and every new stage starting at the top.
// Run with: node test/js/dusting-tight-layout.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, '../../public/break_escape');
const css = readFileSync(join(pub, 'css/dusting.css'), 'utf8');
const root = mkdtempSync(join(tmpdir(), 'dusting-tight-'));
cpSync(join(pub, 'js'), join(root, 'js'), { recursive: true });
writeFileSync(join(root, 'package.json'), '{"type":"module"}');
const el = () => ({ setAttribute() {}, appendChild() {}, style: {} });
globalThis.window = { gameState: { globalVariables: {} }, innerWidth: 1280, innerHeight: 720 };
globalThis.document = { getElementById: () => null, createElement: el, head: { appendChild() {} }, body: { appendChild() {} } };
globalThis.Image = class {};
const { DustingMinigame } = await import(pathToFileURL(join(root, 'js/minigames/dusting/dusting-game.js')).href);

const rule = sel => {
    const i = css.indexOf(sel + ' {');
    assert.ok(i >= 0, `rule ${sel} exists`);
    return css.slice(i, css.indexOf('}', i));
};
const classList = (set = new Set()) => ({ contains: c => set.has(c), toggle: (c, on) => (on ? set.add(c) : set.delete(c)) });

function layoutAt(w, h) {
    window.innerWidth = w; window.innerHeight = h;
    const g = Object.create(DustingMinigame.prototype);
    Object.assign(g, { step: 'dust', canvas: { style: {} }, stageNote: null, panel: { querySelectorAll: () => [] }, root: { classList: classList() } });
    g._layout();
    return g.root.classList.contains('dusting-tight');
}

test('tight is the small short landscape only; 844x390, desktop and portrait are left alone', () => {
    for (const [w, h] of [[667, 375], [568, 320], [740, 360], [812, 375]]) assert.equal(layoutAt(w, h), true, `${w}x${h}`);
    for (const [w, h] of [[844, 390], [932, 430], [1280, 720], [390, 844], [360, 640]]) assert.equal(layoutAt(w, h), false, `${w}x${h}`);
});

test('item 1: tight compare does not scroll the frame; only the panel scrolls, so the lift stays put', () => {
    const r = rule('.dusting-short.dusting-tight[data-step="compare"]');
    assert.match(r, /overflow: hidden/);
    const p = rule('.dusting-short.dusting-tight[data-step="compare"] .dusting-panel');
    assert.match(p, /overflow-y: auto/);
    assert.match(p, /align-self: stretch/);
    // the action row stays in the panel there, not moved to the frame
    const panel = { children: [], appendChild(n) { n.parentNode = panel; this.children.push(n); } };
    const foot = { parentNode: panel, offsetHeight: 40 };
    const rootEl = { classList: classList(new Set(['dusting-short', 'dusting-tight'])), style: { setProperty() {} }, querySelector: s => (s === '.dusting-body' ? {} : foot), appendChild(n) { n.parentNode = rootEl; } };
    window.innerWidth = 667; window.innerHeight = 375;
    const g = Object.create(DustingMinigame.prototype);
    Object.assign(g, { step: 'compare', root: rootEl, panel });
    g._placeFoot();
    assert.equal(foot.parentNode, panel);
});

const compare = (tight, extra = {}) => {
    const g = Object.create(DustingMinigame.prototype);
    Object.assign(g, {
        final: { quality: 0.99, rating: 'Perfect' }, patternOk: true, identified: false, _zoomShort: true, _tight: tight,
        candidates: [{}, {}, {}], liftMarks: [{}], ownerName: 'X',
        print: { pattern: 'loop', canonical: { opens: 'left' }, deltas: [{}] }, ...extra
    });
    return g._htmlCompare();
};
const at = (html, s) => { const i = html.indexOf(s); assert.ok(i >= 0, `has ${s}`); return i; };

test('item 5: one short line above the cards, then Log, then the explanation and the zoom pair', () => {
    const h = compare(true);
    const refs = at(h, 'dusting-refs');
    assert.ok(at(h, 'That is a loop, marked on the card.') < refs);
    const above = h.slice(0, h.lastIndexOf('<', refs)).replace(/<h3>.*?<\/h3>/s, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    assert.equal(above, 'That is a loop, marked on the card.');
    const log = at(h, 'Log as unidentified');
    assert.ok(log > refs);
    for (const s of ['It opens to the left.', 'Check the class first: rule out any card with a different pattern or a loop that opens the other way.', 'Lift mounted:', 'dusting-legend', 'data-zoom']) {
        assert.ok(at(h, s) > log, `${s} below`);
    }
    // the other layouts keep the old order
    const old = compare(false);
    assert.ok(at(old, 'Check the class first') < at(old, 'dusting-refs'));
    assert.ok(at(old, 'dusting-refs') < at(old, 'Log as unidentified'));
});

test('item 8: tight match puts Log the print straight after the words, not pinned over them', () => {
    const h = compare(true, { identified: true });
    assert.ok(at(h, 'Match: ridge detail agrees') < at(h, 'Log the print'));
    assert.ok(at(h, 'Log the print') < at(h, 'dusting-refs'));
    assert.match(rule('.dusting-short.dusting-tight[data-step="compare"] .dusting-panel > .dusting-buttons.dusting-foot'), /position: static/);
});

test('item 6: the "More below" cue shows while content is below the fold and goes at the end', () => {
    const g = Object.create(DustingMinigame.prototype);
    const more = { hidden: true };
    const panel = { scrollHeight: 300, clientHeight: 200, scrollTop: 0 };
    Object.assign(g, { more, panel, _tight: true });
    g._updateMore();
    assert.equal(more.hidden, false);
    panel.scrollTop = 100;
    g._updateMore();
    assert.equal(more.hidden, true);
    panel.scrollTop = 0; g._tight = false;
    g._updateMore();
    assert.equal(more.hidden, true);
    const r = rule('.dusting-short .dusting-more');
    assert.match(r, /pointer-events: none/);
    assert.match(r, /border: 2px solid/);
    assert.doesNotMatch(r, /radius|gradient/);
});

test('the cue ignores a few px of padding and shows once most of a text line is hidden', () => {
    const g = Object.create(DustingMinigame.prototype);
    const more = { hidden: false }, panel = { scrollHeight: 203, clientHeight: 200, scrollTop: 0 };
    Object.assign(g, { more, panel, _tight: true });
    g._updateMore();
    assert.equal(more.hidden, true, '3 px (the dust step at 667x375)');
    panel.scrollHeight = 216;
    g._updateMore();
    assert.equal(more.hidden, false, 'a 16 px line');
});

test('every step but compare shows the cue on any phone held sideways; compare only in the tight layout', () => {
    const g = Object.create(DustingMinigame.prototype);
    const more = { hidden: true }, panel = { scrollHeight: 300, clientHeight: 200, scrollTop: 0 };
    let short = true;
    const root = { classList: { contains: c => c === 'dusting-short' && short } };
    Object.assign(g, { more, panel, root, step: 'examine', _tight: false });
    g._updateMore();
    assert.equal(more.hidden, false, 'examine at 844x390');
    for (const step of ['find', 'powder', 'dust', 'lift']) {
        g.step = step; more.hidden = true;
        g._updateMore();
        assert.equal(more.hidden, false, `${step} at 844x390 (Hint line, third jar)`);
    }
    g.step = 'compare';
    g._updateMore();
    assert.equal(more.hidden, true, 'compare, not tight: the frame scrolls, not the panel');
    g._tight = true;
    g._updateMore();
    assert.equal(more.hidden, false, 'compare, tight: the panel scrolls');
    g._tight = false;
    g.step = 'examine'; short = false;
    g._updateMore();
    assert.equal(more.hidden, true, 'desktop and upright layouts keep their own cue');
});

test('tight step tabs put the tick on its own line, and examine keeps its choices on one 16 px row', () => {
    assert.match(rule('.dusting-short.dusting-tight .dusting-steps li.done::after'), /display: block/);
    assert.match(rule('.dusting-short.dusting-tight[data-step="examine"] .dusting-foot .dusting-btn'), /font-size: 16px/);
    assert.match(rule('.dusting-short[data-step="examine"] .dusting-more'), /margin-bottom: var\(--d-foot-h/, 'the cue sits above the pinned choices');
    assert.match(rule('.dusting-short:is([data-step="dust"], [data-step="lift"]) .dusting-more'), /margin-bottom: 80px/, 'above the pinned strip at 844x390 too');
    assert.match(css, /\.dusting-short:is\(\[data-step="find"\], \[data-step="powder"\]\) \.dusting-panel > h3 \{[^}]*clip: rect/, 'find and powder headings read aloud only at 844x390');
});

test('720 px desktop: art at its own size and the dust instruction read aloud only, never in short landscape', () => {
    const i = css.indexOf('@media (min-width: 761px) and (max-height: 860px)');
    assert.ok(i >= 0);
    const block = css.slice(i, css.indexOf('\n}', i));
    assert.match(block, /not\(\.dusting-short\) \.dusting-jar \[data-slot\] canvas \{ width: 32px !important; height: 56px/);
    assert.match(block, /not\(\.dusting-short\) \.dusting-tool \[data-slot\] canvas \{ width: 32px !important; height: 64px/);
    assert.match(block, /not\(\.dusting-short\) \.dusting-tool \{ min-height: 72px/, 'the button follows the 64 px art');
    assert.match(block, /\[data-step="dust"\] \.dusting-panel > \.dusting-instr \{[^}]*clip: rect/);
    assert.doesNotMatch(block, /\n    \.dusting-short/);
});

test('item 7: a new stage starts with the panel and every outer scroller at the top', () => {
    const body = { scrollTop: 0 };
    const panel = { scrollTop: 0, innerHTML: '', querySelectorAll: () => [], querySelector: () => null };
    const rootEl = { scrollTop: 0, classList: classList(), querySelector: s => (s === '.dusting-body' ? body : null) };
    const g = Object.create(DustingMinigame.prototype);
    const noop = () => {};
    Object.assign(g, {
        step: 'lift', root: rootEl, panel, container: { scrollTop: 0 }, canvas: {}, stageNote: null, keysEl: null,
        _htmlLift: () => '', _htmlCompare: () => '', _zoomInStage: () => false, _updatePrompt: noop, _placeFoot: noop,
        _placeForensic: noop, _drawKeyGlyphs: noop, _applyLabels: noop, _refreshDynamic: noop, _drawReferences: noop, _drawZoom: noop, _syncMoreCue: noop
    });
    const scroll = () => { for (const s of [body, panel, rootEl, g.container]) s.scrollTop = 80; };
    const tops = () => [body, panel, rootEl, g.container].map(s => s.scrollTop);
    g._renderPanel();
    scroll(); g._renderPanel();
    assert.deepEqual(tops(), [80, 80, 80, 80], 'a re-render of the same stage keeps the place');
    g.step = 'compare'; g.patternOk = false; g._renderPanel();
    assert.deepEqual(tops(), [0, 0, 0, 0], 'new step');
    scroll(); g.patternOk = true; g._renderPanel();
    assert.deepEqual(tops(), [0, 0, 0, 0], 'pattern named: the cards are a new stage');
    scroll(); g.identified = true; g._renderPanel();
    assert.deepEqual(tops(), [0, 0, 0, 0], 'match');
});

test('items 2, 3, 4: hidden heading, three jar rows of 44 px, three patterns across', () => {
    assert.match(css, /\.dusting-short\.dusting-tight:is\(\[data-step="find"\], \[data-step="powder"\], \[data-step="compare"\]\) \.dusting-panel > h3 \{[^}]*clip: rect/);
    assert.match(rule('.dusting-short.dusting-tight .dusting-jar'), /min-height: 44px/);
    assert.match(rule('.dusting-short.dusting-tight .dusting-patterns'), /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
});
