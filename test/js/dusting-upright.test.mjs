// Fingerprint kit on an upright phone: one row of step tabs (the current one named) and a "MORE BELOW" cue on .dusting-body.
// Run with: node test/js/dusting-upright.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, '../../public/break_escape');
const css = readFileSync(join(pub, 'css/dusting.css'), 'utf8');
const source = readFileSync(join(pub, 'js/minigames/dusting/dusting-game.js'), 'utf8');
const tmp = mkdtempSync(join(tmpdir(), 'dusting-upright-'));
cpSync(join(pub, 'js'), join(tmp, 'js'), { recursive: true });
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}');
const dom = new JSDOM('<!doctype html><body></body>');
const doc = dom.window.document;
dom.window.matchMedia = () => ({ matches: true });
globalThis.window = { gameState: { globalVariables: {}, biometricSamples: [] }, innerWidth: 390, innerHeight: 844 };
globalThis.document = doc;
globalThis.Image = class {};
globalThis.cancelAnimationFrame = () => {};
const { DustingMinigame } = await import(pathToFileURL(join(tmp, 'js/minigames/dusting/dusting-game.js')).href);

// count the live listeners on the window the cue listens to
const resize = new Set();
const add = dom.window.addEventListener.bind(dom.window), remove = dom.window.removeEventListener.bind(dom.window);
dom.window.addEventListener = (t, f, o) => { if (t === 'resize') resize.add(f); add(t, f, o); };
dom.window.removeEventListener = (t, f, o) => { if (t === 'resize') resize.delete(f); remove(t, f, o); };

function game(w, h, over = {}) {
    window.innerWidth = w; window.innerHeight = h;
    const short = h <= 500 && w > h;
    doc.body.innerHTML = `<div class="dusting-root${short ? ' dusting-short' : ''}"><div class="dusting-body"><div class="dusting-main">
        <div class="dusting-stage"></div><div class="dusting-panel"></div></div><p class="dusting-forensic"></p>
        <div class="dusting-status"></div><div class="dusting-options"></div><div class="dusting-more" hidden></div></div></div>`;
    const root = doc.querySelector('.dusting-root');
    const g = Object.create(DustingMinigame.prototype);
    Object.assign(g, {
        root, panel: doc.querySelector('.dusting-panel'), more: doc.querySelector('.dusting-more'), canvas: { style: {} },
        step: 'compare', patternOk: false, identified: false, candidates: [], final: { quality: 0.9, rating: 'Excellent' },
        print: { pattern: 'loop', cores: [], deltas: [], minutiae: [] }, data: { name: 'Memo' }, surface: { description: 'Paper.' }, diff: {},
        _timers: [], mounted: false, _resultSent: true, _eventListeners: [], ...over
    });
    return g;
}
const cues = () => [...doc.querySelectorAll('.scroll-cue-below')];

test('upright compare has one cue, on the pinned row, however often it renders or re-lays out', () => {
    const g = game(390, 844);
    g._renderPanel(); g._renderPanel(); g._layout(); g._layout();
    assert.equal(cues().length, 1);
    const foot = doc.querySelector('.dusting-body > .dusting-foot');
    assert.ok(cues()[0].parentNode === foot, 'sits on the footer, not over it');
    assert.equal(cues()[0].style.bottom, '100%');
    assert.equal(resize.size, 1, 'one resize listener');
    g._dropMoreCue();
    assert.equal(resize.size, 0);
});

test('the cue shows while content is below the fold', () => {
    const g = game(390, 844);
    const body = doc.querySelector('.dusting-body');
    Object.defineProperty(body, 'scrollHeight', { value: 900, configurable: true });
    Object.defineProperty(body, 'clientHeight', { value: 600, configurable: true });
    g._renderPanel();
    assert.equal(cues()[0].textContent, 'MORE BELOW');
    assert.equal(cues()[0].style.display, 'block');
    assert.equal(cues()[0].style.visibility, 'visible');
    body.scrollTop = 300;
    body.dispatchEvent(new dom.window.Event('scroll'));
    assert.equal(cues()[0].style.visibility, 'hidden');
    g._dropMoreCue();
});

test('a step with no pinned row still has one cue, and a step change replaces it', () => {
    const g = game(390, 844);
    g._renderPanel();
    const first = cues()[0];
    g.step = 'find';
    g._renderPanel();
    assert.equal(cues().length, 1);
    assert.ok(cues()[0] !== first && !first.isConnected, 'the old cue is gone');
    assert.ok(cues()[0].parentNode === doc.querySelector('.dusting-body'));
    assert.equal(resize.size, 1);
    g._dropMoreCue();
});

test('a pinned primary button (dust, lift) has the cue held above it, and above it as it scrolls away', () => {
    const g = game(390, 844);
    g.panel.innerHTML = '<div class="dusting-actions"><div class="dusting-buttons"><button class="dusting-btn dusting-primary">Lift</button></div></div>';
    const body = doc.querySelector('.dusting-body'), btn = g.panel.querySelector('button');
    body.getBoundingClientRect = () => ({ top: 200, bottom: 800 });
    let at = 756;
    btn.getBoundingClientRect = () => ({ top: at, bottom: at + 44 });
    g._syncMoreCue();
    const cue = cues()[0];
    assert.ok(cue.parentNode === body, 'never inside the button');
    const scrollTo = top => { at = top; body.dispatchEvent(new dom.window.Event('scroll')); return cue.style.bottom; };
    assert.equal(scrollTo(756), '38px', 'pinned: cue bottom edge (6px padding + 38px) is the button top');
    assert.equal(scrollTo(742), '52px', 'scrolled on a little: still above it');
    assert.equal(scrollTo(500), '0px', 'well clear: back at the foot');
    assert.equal(scrollTo(900), '0px', 'below the fold');
    g._dropMoreCue();
    cue.style.bottom = '7px';
    body.dispatchEvent(new dom.window.Event('scroll'));
    assert.equal(cue.style.bottom, '7px', 'scroll listener removed');
});

test('compare on a desktop window has the cue too: its last choices fall below the card', () => {
    const was = dom.window.matchMedia;
    dom.window.matchMedia = () => ({ matches: false });   // not a phone
    const g = game(1280, 720);
    const body = doc.querySelector('.dusting-body');
    Object.defineProperty(body, 'scrollHeight', { value: 673, configurable: true });
    Object.defineProperty(body, 'clientHeight', { value: 566, configurable: true });
    g._renderPanel(); g._renderPanel();
    assert.equal(cues().length, 1);
    assert.equal(cues()[0].style.display, 'block');
    body.scrollTop = 107;
    body.dispatchEvent(new dom.window.Event('scroll'));
    assert.equal(cues()[0].style.visibility, 'hidden');
    Object.defineProperty(body, 'scrollHeight', { value: 566, configurable: true });
    body.scrollTop = 0;
    body.dispatchEvent(new dom.window.Event('scroll'));
    assert.equal(cues()[0].style.display, 'none', 'nothing below: no cue');
    g._dropMoreCue();
    dom.window.matchMedia = was;
});

test('no cue in the short layout or on wider screens before compare, and turning the phone removes it', () => {
    for (const [w, h, step] of [[844, 390, 'compare'], [667, 375, 'compare'], [481, 900, 'find'], [1280, 720, 'find']]) {
        const g = game(w, h, { step });
        g._renderPanel();
        assert.equal(cues().length, 0, `${w}x${h}`);
        assert.equal(resize.size, 0, `${w}x${h}`);
    }
    const g = game(390, 844);
    g._renderPanel();
    assert.equal(cues().length, 1);
    window.innerWidth = 844; window.innerHeight = 390;
    g._layout();
    assert.equal(cues().length, 0);
});

test('closing the kit destroys the cue', () => {
    const g = game(390, 844);
    g._renderPanel();
    assert.equal(cues().length, 1);
    g.cleanup();
    assert.equal(cues().length, 0);
    assert.equal(resize.size, 0);
});

test('every step keeps its name in the markup, so it is still read aloud', () => {
    assert.ok(source.includes('<span class="dusting-step-num">${i + 1}</span> <span class="dusting-step-name">${STEP_NAMES[s]}</span></li>'));
});

test('one-row tabs are scoped to upright narrow screens and clip the other names, never display: none', () => {
    const at = css.indexOf('@media (max-width: 480px) {');
    assert.ok(at >= 0);
    const block = css.slice(at, css.indexOf('\n}', at));
    const selectors = [...block.matchAll(/^\s+(\.[^{]+)\{/gm)].map(m => m[1].trim());
    assert.equal(selectors.length, 5);
    for (const s of selectors) assert.ok(s.startsWith('.dusting-root:not(.dusting-short) '), s);
    assert.match(block, /flex-wrap: nowrap/);
    assert.match(block, /li:not\(\.active\) \.dusting-step-name \{\s*position: absolute; width: 1px; height: 1px;/);
    assert.match(block, /clip: rect\(0 0 0 0\)/);
    assert.doesNotMatch(block, /display: none|border-radius/);
    assert.equal(css.split('.dusting-step-name').length, 2, 'no rule for the names outside that block');
});

test('Find: the card keeps its height as the messages change, and the find is announced in the words it shows', () => {
    assert.match(css, /\.dusting-root\[data-step="find"\] \.dusting-status:empty,\s*\.dusting-status\.dusting-repeat \{[^}]*position: absolute;/);
    assert.match(css, /@media \(min-width: 761px\) \{\n[^\n]*\n    \.dusting-root:not\(\.dusting-short\)\[data-step="find"\] \.dusting-feedback \{ min-height: 2\.4em; \}\n\}/);
    const src = readFileSync(join(pub, 'js/minigames/dusting/dusting-game.js'), 'utf8');
    assert.match(src, /this\.message = 'Found it: a latent print\.';\s*this\._refreshDynamic\(\);\s*this\.announce\(this\.message\);/);
});

test('Find: a miss and the near cue show once, on the feedback line; the status line is read, not drawn', () => {
    const NEAR = 'Faint ridges catch the light here.';
    for (const [w, h] of [[390, 844], [844, 390], [1280, 720]]) {
        const scrolled = [];
        const g = game(w, h, { step: 'find', message: '', nudged: false, _isTouch: () => true, statusEl: null, metrics: {} });
        g.statusEl = doc.querySelector('.dusting-status');
        g.panel.innerHTML = '<p class="dusting-feedback" data-dyn="feedback"></p>';
        const line = g.panel.firstElementChild;
        line.scrollIntoView = () => scrolled.push(line.textContent);
        const drawn = () => !g.statusEl.classList.contains('dusting-repeat');

        g.nearPrint = true; g._sayNear();
        assert.equal(line.textContent, NEAR);
        assert.equal(g.statusEl.textContent, NEAR, 'read out');
        assert.equal(drawn(), false);

        // a miss while near takes the line over
        g.print.mask = new Float32Array(256 * 256); g._armNudge = () => {};
        g._attemptFind({ x: 1, y: 1 });
        assert.match(line.textContent, /^Nothing there/);
        assert.equal(g.statusEl.textContent, line.textContent);
        assert.equal(drawn(), false);

        // near again, then away: the miss advice comes back
        g._sayNear(); assert.equal(line.textContent, NEAR);
        g._clearNear(); assert.match(line.textContent, /^Nothing there/);
        assert.equal(scrolled.length, h <= 500 ? 4 : 0, 'short landscape scrolls each new line into view');

        g.announce('Steady hand on: powder fogs half as fast.');
        assert.equal(drawn(), true, 'a message with no other copy is drawn');
    }
});
