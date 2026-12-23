// Dusting: one always-visible prompt line says what to do in the current stage, updated on every stage change.
// Drives a real DustingMinigame (init, _action, the real step methods) on a JSDOM frame and reads promptEl.textContent.
// Run with: node --max-old-space-size=2048 test/js/dusting-stage-prompt.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, '../../public/break_escape');
const css = readFileSync(join(pub, 'css/dusting.css'), 'utf8');
const tmp = mkdtempSync(join(tmpdir(), 'dusting-prompt-'));
cpSync(join(pub, 'js'), join(tmp, 'js'), { recursive: true });
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}');
const dom = new JSDOM('<!doctype html><body></body>');
const doc = dom.window.document;
const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : () => ({ data: new Uint8ClampedArray(4) })), set: (t, k, v) => { t[k] = v; return true; } });
dom.window.HTMLCanvasElement.prototype.getContext = () => ctx2d;
let mmCoarse = false, mmFine = true;
globalThis.window = { gameState: { globalVariables: {}, biometricSamples: [] }, innerWidth: 1280, innerHeight: 720, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    matchMedia: q => ({ matches: q.includes('any-pointer: fine') ? mmFine : q.includes('pointer: coarse') ? mmCoarse : false, media: q }),
    addEventListener() {}, removeEventListener() {} };
globalThis.document = doc;
globalThis.Image = class {};
globalThis.ImageData = class { constructor(a, w, h) { this.data = a instanceof Uint8ClampedArray ? a : new Uint8ClampedArray(a * w * 4); this.width = a instanceof Uint8ClampedArray ? w : a; this.height = a instanceof Uint8ClampedArray ? h : w; } };
globalThis.performance = globalThis.performance || { now: () => Date.now() };
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};
const { DustingMinigame, stagePrompt } = await import(pathToFileURL(join(tmp, 'js/minigames/dusting/dusting-game.js')).href);

let n = 0;
/** A real game on a fresh container. `opts.short` sets the viewport; `opts.id` the surface (a lift or resume can be primed per id). */
function game({ w = 1280, h = 720, id = `prompt_${n++}`, reduceMotion = true } = {}) {
    window.innerWidth = w; window.innerHeight = h;
    const container = doc.createElement('div');
    doc.body.appendChild(container);
    const g = new DustingMinigame(container, { item: { scenarioData: { id, name: 'Round panel', fingerprintOwner: 'Margaret Sorensen', fingerprintDifficulty: 'easy' } }, reducedMotion: reduceMotion });
    g.init();
    return g;
}
const text = g => g.promptEl.textContent;

/** Walk to the dust step: start, a find hit at the print centre, a powder. */
function toDust(g) {
    g._action('start');
    g._attemptFind(g.printCentre);
    g._timers.forEach(t => clearTimeout(t));
    g._setStep('powder');
    g._choosePowder('black');
}

test('the full walk shows a different prompt at every stage and substage', () => {
    const g = game();
    const seen = [];
    const at = (label, step) => { assert.equal(g.step, step, label); assert.ok(text(g).length > 10, `${label}: has a prompt`); seen.push(text(g)); };
    assert.equal(text(g), 'Choose Dust for prints to start.'); seen.push(text(g));
    g._action('start'); at('find', 'find');
    assert.match(text(g), /Move the torch with the mouse or arrows, click or press Space/);
    g._attemptFind(g.printCentre); g._timers.forEach(t => clearTimeout(t)); g._setStep('powder'); at('powder', 'powder');
    assert.equal(text(g), 'Click a powder jar, or press 1 to 3.');
    g._choosePowder('black'); at('dust', 'dust');
    assert.match(text(g), /press L to lift/);
    g._changePowder(); at('powder again', 'powder');
    g._choosePowder('silver'); at('dust again', 'dust');
    g._toLift(); assert.equal(g.step, 'dust', 'low coverage blocks the lift');
    assert.match(text(g), /press L to lift/, 'low-coverage block keeps the dust prompt');
    g.metrics = { ...g.metrics, coverage: 1 };
    g._toLift(); at('lift', 'lift');
    assert.match(text(g), /press P to peel and mount/);
    g._peel(); at('compare', 'compare');
    assert.equal(text(g), 'Click the pattern your lift shows.');
    const wrong = ['loop', 'whorl', 'arch'].find(p => p !== g.print.pattern);
    g._choosePattern(wrong);
    assert.equal(text(g), 'Click the pattern your lift shows.', 'a wrong pattern keeps the same one next step');
    g._choosePattern(g.print.pattern);
    assert.equal(text(g), `Click the matching card, or press 1 to ${g.candidates.length} (V shows a card large).`);
    g._chooseRef(g.candidates.findIndex(c => !c.correct));
    assert.match(text(g), /^Click the matching card, or press 1 to \d \(V shows a card large\)\.$/, 'a wrong card keeps the card prompt');
    g._chooseRef(g.candidates.findIndex(c => c.correct));
    assert.equal(text(g), 'Choose Log the print. (L shows the whole lift)');
    assert.ok(new Set(seen).size >= 6, `distinct prompts: ${new Set(seen).size}`);
    for (const t of seen) assert.doesNotMatch(t, /\b(loop|whorl|arch)\b/i, `no pattern named: ${t}`);
    assert.doesNotMatch(text(g), /card [1-9]\b/);
});

test('the powder prompt range comes from the real jar count (keys 1 to N in _onKeyDown)', () => {
    const g = game();
    g._action('start'); g._attemptFind(g.printCentre); g._timers.forEach(t => clearTimeout(t)); g._setStep('powder');
    const jars = g.panel.querySelectorAll('[data-action="powder"]').length;
    assert.equal(jars, 3);
    assert.equal(text(g), `Click a powder jar, or press 1 to ${jars}.`);
});

test('Examine: each state names only the buttons it really has', () => {
    const labels = g => [...g.panel.querySelectorAll('button')].map(b => b.textContent.trim());
    let g = game();
    assert.ok(labels(g).includes('Dust for prints'));
    assert.equal(text(g), 'Choose Dust for prints to start.');
    window.gameState.biometricSamples.push({ sourceObjectId: 'prompt_lift', quality: 0.78, rating: 'Good', owner: 'X', identified: false });
    g = game({ id: 'prompt_lift' });
    assert.ok(labels(g).includes('Dust again') && !labels(g).includes('Dust for prints'));
    assert.equal(text(g), 'Close with X, or choose Dust again for a better lift.');
    // a saved mid-run entry comes before the lift on file
    const g2 = game({ id: 'prompt_lift' });
    g2.resume = { step: 'dust', powder: 'black' }; g2._setStep('examine');
    assert.ok(labels(g2).includes('Resume dusting') && labels(g2).includes('Start again'));
    assert.equal(text(g2), 'Choose Resume dusting or Start again.');
});

test('touch wording: drag, let go to check, tap; no key names', () => {
    mmFine = false; mmCoarse = true;
    try {
        const g = game();
        const all = [text(g)];
        g._action('start'); all.push(text(g));
        assert.equal(text(g), 'Drag the torch over the surface and let go where you see ridges to check.');
        g._attemptFind(g.printCentre); g._timers.forEach(t => clearTimeout(t)); g._setStep('powder'); all.push(text(g));
        g._choosePowder('black'); all.push(text(g));
        g.metrics = { ...g.metrics, coverage: 1 }; g._toLift(); all.push(text(g));
        g._peel(); all.push(text(g));
        g._choosePattern(g.print.pattern); all.push(text(g));
        g._chooseRef(g.candidates.findIndex(c => c.correct)); all.push(text(g));
        assert.equal(text(g), 'Choose Log the print.');
        for (const t of all) assert.doesNotMatch(t, /\bPress [A-Z0-9]|\bSpace\b|\barrows\b|\bpress (L|P|1)\b|\(L /, t);
    } finally { mmFine = true; mmCoarse = false; }
});

test('the wording follows the last pointer type seen, and falls back to any-pointer: fine before any input', () => {
    // a phone: no fine pointer at all
    mmFine = false;
    let g = game(); g._action('start');
    assert.match(text(g), /^Drag the torch/, 'no input yet, no fine pointer: touch wording');
    // a laptop that also has a touch screen: primary is coarse? any-pointer fine is true, so keys until a finger is seen
    mmFine = true;
    g = game(); g._action('start');
    assert.match(text(g), /^Move the torch/, 'no input yet, a fine pointer exists: desktop wording');
    g._onPointerDown({ pointerType: 'touch', pointerId: 1, clientX: 5, clientY: 5, preventDefault() {}, type: 'pointerdown' });
    assert.match(text(g), /^Drag the torch/, 'a finger touched: wording switches at once');
    g._notePointer({ pointerType: 'mouse' });
    assert.match(text(g), /^Move the torch/, 'a mouse click switches it back');
    g._notePointer({ pointerType: 'mouse' });
    assert.match(text(g), /^Move the torch/);
});

function liveShort(w, h, step) {
    const g = game({ w, h });
    g._layout();
    assert.ok(g.root.classList.contains('dusting-short'), `${w}x${h} is short`);
    if (step === 'examine') return g;
    g._action('start'); if (step === 'find') return g;
    g._attemptFind(g.printCentre); g._timers.forEach(t => clearTimeout(t)); g._setStep('powder'); if (step === 'powder') return g;
    g._choosePowder('black'); if (step === 'dust') return g;
    g.metrics = { ...g.metrics, coverage: 1 }; g._toLift(); if (step === 'lift') return g;
    g._peel(); if (step === 'compare') return g;
    g._choosePattern(g.print.pattern); return g;
}

for (const [w, h] of [[844, 390], [667, 375]]) {
    test(`short landscape ${w}x${h}: the prompt is in the panel (no grid row of its own) at every step, compare included`, () => {
        for (const step of ['examine', 'find', 'powder', 'dust', 'lift', 'compare', 'compare-named']) {
            const g = liveShort(w, h, step === 'compare-named' ? 'named' : step);
            const p = g.promptEl;
            assert.ok(p.textContent.length > 10, `${step}: has text`);
            assert.equal(p.parentNode, g.panel, `${step}: first in the panel, not a grid child of the root`);
            assert.equal(g.panel.firstElementChild, p, `${step}: first child`);
            assert.ok(p.parentNode !== g.root, `${step}: not in the root's grid`);
            assert.ok(g.root.querySelector('.dusting-foot') === null || !g.root.querySelector('.dusting-foot').contains(p), `${step}: not in the foot row`);
        }
        const g = liveShort(w, h, 'named');
        assert.equal(g.promptEl.textContent, `Click the matching card, or press 1 to ${g.candidates.length} (V shows a card large).`);
        g._chooseRef(g.candidates.findIndex(c => c.correct));
        assert.equal(g.promptEl.textContent, 'Choose Log the print.', 'short compare: no L hint, L is ignored there');
    });

    test(`short landscape ${w}x${h}: a resize back to a tall screen returns the prompt under the panel heading`, () => {
        const g = liveShort(w, h, 'find');
        window.innerWidth = 390; window.innerHeight = 844; g._layout();
        assert.equal(g.promptEl.parentNode, g.panel);
        assert.equal(g.promptEl.previousElementSibling, g.panel.querySelector('h3'));
    });
}

test('compare, pattern named: a rotation short -> tall -> short keeps the prompt in the DOM with the right text, with no manual _updatePrompt', () => {
    const g = liveShort(844, 390, 'named');
    const want = `Click the matching card, or press 1 to ${g.candidates.length} (V shows a card large).`;
    assert.equal(g.promptEl.parentNode, g.panel);
    window.innerWidth = 390; window.innerHeight = 720; g._layout();
    assert.ok(!g.root.classList.contains('dusting-short'), 'tall');
    assert.equal(g.promptEl.parentNode, g.panel);
    assert.equal(g.promptEl.previousElementSibling, g.panel.querySelector('.dusting-result'), 'tall: under the lift quality');
    assert.equal(text(g), want);
    window.innerWidth = 844; window.innerHeight = 390; g._layout();
    assert.ok(g.root.classList.contains('dusting-short'), 'short again');
    assert.equal(g.promptEl.parentNode, g.panel, 'short: first in the panel');
    assert.equal(g.panel.firstElementChild, g.promptEl);
    assert.equal(text(g), want);
});

test('short landscape CSS: no extra grid row, the prompt stands in for the panel instruction, and compare keeps the foot row last', () => {
    const rows = css.match(/\.dusting-short \{[^}]*grid-template-rows: ([^;]*);/)[1];
    assert.equal(rows, 'auto minmax(0, 1fr) auto auto auto', 'five rows as before the prompt');
    assert.equal(css.match(/\.dusting-short\[data-step="compare"\] \{[^}]*grid-template-rows: ([^;]*);/)[1].trim().split(/ (?![^(]*\))/).length, 6, 'compare: six rows, the sixth the foot spacer');
    assert.doesNotMatch(css, /\.dusting-short \.dusting-prompt \{[^}]*grid-row/);
    assert.match(css, /\.dusting-short \.dusting-panel > :is\(\.dusting-instr, \.dusting-goal\) \{ display: none/);
    const rule = css.match(/\.dusting-short \.dusting-panel > \.dusting-prompt \{[^}]*\}/)[0];
    assert.match(rule, /line-height: 16px/);
    assert.match(rule, /margin: 0 0 4px/);
    assert.match(rule, /border-width: 0 0 0 2px/);
});

test('layout: the full-size prompt is its own flow row with a 2px border and no radius', () => {
    const rule = css.match(/\.dusting-prompt \{[^}]*\}/)[0];
    assert.doesNotMatch(rule, /position: (absolute|fixed|sticky)/);
    assert.doesNotMatch(rule, /border-radius/);
    assert.match(rule, /border: 2px/);
});

test('stagePrompt: matched compare adds the L hint only when the layout is not short, and nothing names an answer', () => {
    assert.equal(stagePrompt('compare', { patternOk: true, identified: true }), 'Choose Log the print. (L shows the whole lift)');
    assert.equal(stagePrompt('compare', { patternOk: true, identified: true, short: true }), 'Choose Log the print.');
    for (const o of [{}, { patternOk: true, count: 4 }, { patternOk: true, identified: true }]) assert.doesNotMatch(stagePrompt('compare', o), /\b(loop|whorl|arch)\b|card [1-9]\b/i);
});

test('the lift prompt names the button as drawn: Mount in short mode, Peel and mount otherwise; mouse wording unchanged', () => {
    assert.match(stagePrompt('lift', { touch: true, short: true }), /then tap Mount\.$/);
    assert.match(stagePrompt('lift', { touch: true }), /then tap Peel and mount\.$/);
    assert.equal(stagePrompt('lift', { short: true }), stagePrompt('lift', {}));
});

test('touch class follows the pointer, and every key letter is inside a .dusting-keyhint', () => {
    const g = game();
    const visible = el => { const c = el.cloneNode(true); c.querySelectorAll('.dusting-keyhint').forEach(x => x.remove()); return c.textContent; };
    const check = label => {
        assert.doesNotMatch(visible(g.panel).replace(/\s+/g, ' '), /\([A-Z]\)|\bSpace\b|\barrow|\bEnter\b|\bH:/, label);
        for (const b of g.panel.querySelectorAll('button.dusting-view[aria-label]')) assert.ok(b.getAttribute('aria-label').startsWith(visible(b).trim()), label);
    };
    g._notePointer({ pointerType: 'touch' });
    assert.ok(g.root.classList.contains('dusting-touch'));
    g._action('start'); check('find');
    toDust(g); g._setStep('dust');
    // the instruction's short-mode copy (.dusting-so) is never drawn on touch landscape
    g.panel.querySelectorAll('.dusting-so').forEach(x => x.remove()); check('dust');
    g.metrics = { ...g.metrics, coverage: 1 }; g._toLift(); check('lift');
    g._peel(); g._choosePattern(g.print.pattern); check('compare');
    g._notePointer({ pointerType: 'mouse' });
    assert.ok(!g.root.classList.contains('dusting-touch'));
});

test('the forensic note ends the panel on short examine, find and powder, and sits after .dusting-main otherwise', () => {
    const g = game({ w: 667, h: 375 });
    const inPanel = step => {
        assert.equal(g.forensicEl.parentNode, g.panel, `${step}: in the panel`);
        assert.equal(g.forensicEl.nextElementSibling, g.panel.querySelector('.dusting-foot'), `${step}: last, before any foot row`);
    };
    const home = step => assert.equal(g.forensicEl.previousElementSibling, g.root.querySelector('.dusting-main'), `${step}: template place`);
    inPanel('examine');
    g._action('start'); inPanel('find');
    g._showNudge(); inPanel('find re-render');
    window.innerWidth = 390; window.innerHeight = 844; g._layout(); home('portrait');
    window.innerWidth = 667; window.innerHeight = 375; g._layout(); inPanel('rotated back');
    g._attemptFind(g.printCentre); g._timers.forEach(t => clearTimeout(t)); g._setStep('powder'); inPanel('powder');
    g._choosePowder('black'); home('dust');
});

test('a new step opens the panel at the top; a re-render of the same step keeps the scroll', () => {
    const g = game({ w: 667, h: 375 });
    g._action('start');
    g.panel.scrollTop = 40;
    g._renderPanel();
    assert.equal(g.panel.scrollTop, 40);
    g._setStep('powder');
    assert.equal(g.panel.scrollTop, 0);
});

// Fault 6: the same instruction was written under the step tabs, in the side panel and at the foot.
for (const [label, w, h] of [['desktop', 1400, 1000], ['phone portrait', 390, 844], ['844x390', 844, 390], ['667x375', 667, 375]]) {
    test(`${label}: each step writes its instruction once and no key twice`, () => {
        const g = game({ w, h });
        g._layout();
        const once = step => {
            assert.equal(g.root.querySelectorAll('.dusting-prompt').length, 1, step);
            assert.equal(g.promptEl.parentNode, g.panel, `${step}: the "what to do" line is in the panel`);
            assert.equal(g.root.querySelector('[data-keys], .dusting-goal'), null, `${step}: no second instruction or keys line`);
            // what a sighted keyboard player can read: not the short-mode hidden notes, not the repeat status
            const c = g.root.cloneNode(true);
            c.querySelectorAll(`.dusting-ls, .dusting-status.dusting-repeat, button${w > 760 && h <= 500 ? ', .dusting-instr' : ''}`).forEach(x => x.remove());
            const seen = c.textContent.replace(/\s+/g, ' ');
            for (const re of [/Space/g, /arrow/g, /Shift/g, /Enter keeps/g, /press L\b/g, /press P\b/g, /press 1 to/g, /Drag (the torch|over)/g, /Move the torch/g, /Click a powder jar/g, /Choose Dust for prints to/g]) {
                assert.ok((seen.match(re) || []).length <= 1, `${step}: ${re} written once, got: ${seen}`);
            }
            assert.doesNotMatch(seen, /Brush over the print/, step);
        };
        once('examine');
        assert.equal(g.promptEl.textContent, 'Choose Dust for prints to start.');
        g._action('start'); once('find');
        assert.match(g.panel.textContent, /H: hint \(after \d+ seconds\)/);
        assert.ok(g.statusEl.textContent.startsWith('Step 1, find the print.'), 'still announced');
        assert.ok(g.statusEl.classList.contains('dusting-repeat'), 'but not drawn');
        g._attemptFind(g.printCentre); g._timers.forEach(t => clearTimeout(t)); g._setStep('powder'); once('powder');
        g._choosePowder('black'); once('dust');
        g.metrics = { ...g.metrics, coverage: 1 }; g._toLift(); once('lift');
        g._peel(); once('compare');
        g._choosePattern(g.print.pattern); once('compare, cards');
    });
}

test('a status line that only repeats the step is read, not drawn, at every size', () => {
    const r = css.match(/\n\.dusting-status\.dusting-repeat \{[^}]*\}/)[0];
    assert.match(r, /clip: rect\(0 0 0 0\)/);
    assert.doesNotMatch(r, /display: none|visibility: hidden/);
});

test('dust on a desktop up to 1080p: brushes side by side at 1x art, so the coaching line fits', () => {
    const i = css.indexOf('@media (min-width: 761px) and (max-height: 1100px)');
    assert.ok(i > 0);
    const block = css.slice(i);
    assert.match(block, /\.dusting-tools \{ flex-wrap: nowrap; \}/);
    assert.match(block, /\.dusting-tool \[data-slot\] canvas \{ width: 32px !important; height: 64px !important; \}/);
    assert.match(block, /:is\(h3, \.dusting-instr\) \{[^}]*clip: rect\(0 0 0 0\)/);
    assert.match(block, /\.dusting-actions \.dusting-btn \{ min-height: 44px;/, 'tablets use this block: a finger-sized button');
});
