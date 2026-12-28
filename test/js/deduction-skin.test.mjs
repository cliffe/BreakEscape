// The board skin (social.deduction.skin): the root gets data-skin="safetynet" when set, nothing when absent or "paper";
// the skin block of intel-board-deduction.css touches only [data-skin="safetynet"], and its colour pairs pass WCAG AA.
// Run with: node test/js/deduction-skin.test.mjs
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

const dir = mkdtempSync(join(tmpdir(), 'deduction-skin-'));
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
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
window.stateSync = { sync: () => {} };
window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
const { IntelBoardMinigame } = await import(pathToFileURL(join(dir, 'minigames/intel-board/intel-board-minigame.js')));
const { deductionSkin } = await import(pathToFileURL(join(dir, 'minigames/intel-board/deduction-view.js')));

const clone = (o) => JSON.parse(JSON.stringify(o));
async function open(skinValue) {
    document.body.innerHTML = '';
    document.head.innerHTML = '';
    const f = clone(FX.A);
    if (skinValue !== undefined) f.deduction.skin = skinValue;
    const social = { deduction: f.deduction, people: f.people, intelFacts: {} };
    window.gameState = { globalVariables: {} };
    window.gameScenario = { social };
    const rt = { getState() { return { case: {}, truth: null, held: [], decidable: {} }; }, markSeen() {}, lastVerdict() { return null; }, markTipSeen() { return true; } };
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new IntelBoardMinigame(container, { mode: 'deduction', runtime: rt });
    scene._sceneType = 'intel-board';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    await scene.deductionReady;
    return scene.container.querySelector('.ded-root');
}

test('skin "safetynet" sets data-skin on the board root', async () => {
    const root = await open('safetynet');
    assert.ok(root);
    assert.equal(root.getAttribute('data-skin'), 'safetynet');
});

test('no skin, "paper" or an unknown value leaves the root without the attribute', async () => {
    for (const v of [undefined, 'paper', 'neon', '', null, '<img src=x>']) {
        const root = await open(v);
        assert.ok(root, String(v));
        assert.equal(root.hasAttribute('data-skin'), false, `skin ${JSON.stringify(v)}`);
    }
    assert.equal(deductionSkin(null), null);
    assert.equal(deductionSkin({ deduction: { skin: 'safetynet' } }), 'safetynet');
});

// ---- the stylesheet ----
const css = readFileSync(join(root, 'public/break_escape/css/intel-board-deduction.css'), 'utf8');
const at = css.indexOf('/* Skin "safetynet"');
const skinCss = css.slice(at);

test('every skin rule is scoped to .ded-root[data-skin="safetynet"], with no radius, shadow or gradient', () => {
    assert.ok(at > 0);
    const body = skinCss.replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = body.split('{').slice(0, -1).map((chunk) => chunk.split('}').pop().trim());
    for (const sel of selectors) for (const part of sel.split(',')) assert.ok(part.trim().startsWith('.ded-root[data-skin="safetynet"]'), part);
    assert.ok(!/border-radius|box-shadow|text-shadow|gradient/.test(body));
});

function lum(hex) {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const fallback = (name) => {
    const m = skinCss.match(new RegExp(`--ded-sk-${name}:\\s*var\\(--ui-[a-z-]+,\\s*(#[0-9a-fA-F]{6})\\)`));
    assert.ok(m, name);
    return m[1];
};

test('the skin colour pairs pass WCAG AA (4.5:1) for text', () => {
    const c = Object.fromEntries(['bg', 'raised', 'hover', 'text', 'dim', 'accent', 'danger'].map((n) => [n, fallback(n)]));
    const pairs = [
        ['text', 'bg'], ['text', 'raised'], ['text', 'hover'], ['dim', 'bg'], ['dim', 'raised'],
        ['danger', 'bg'], ['danger', 'raised'], ['accent', 'bg'], ['accent', 'raised'],
        ['bg', 'text'] // the chosen radio: dark text on the light fill
    ];
    for (const [fg, bg] of pairs) assert.ok(ratio(c[fg], c[bg]) >= 4.5, `${fg} on ${bg}: ${ratio(c[fg], c[bg]).toFixed(2)}`);
    assert.ok(ratio(c.dim, c.hover) >= 4.5, `dim on hover: ${ratio(c.dim, c.hover).toFixed(2)}`);
});
