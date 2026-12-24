// The reader on a short screen (a phone on its side): the panel that scrolls carries the
// "MORE BELOW" cue, the cue goes with the reader, and the short-screen css is there.
// Run with: node test/js/fingerprint-reader-short-screen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (code) => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
const abs = (rel) => pathToFileURL(join(js, rel)).href;

const stubs = {
    '../framework/base-minigame.js': dataUrl('export class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } init() {} cleanup() {} }'),
    '../../systems/biometric-lock.js': abs('systems/biometric-lock.js'),
    '../../systems/biometric-samples.js': dataUrl('export const normaliseSample = (s) => s;'),
    '../dusting/fingerprint-generator.js': dataUrl('export const generatePrint = () => ({}); export const drawPrint = () => {}; export const patternForOwner = () => "loop";'),
    './fingerprint-reader-helpers.js': abs('minigames/biometrics/fingerprint-reader-helpers.js'),
    './fingerprint-art.js': dataUrl('export const applyArtSlot = () => {};'),
    '../../utils/display-dashes.js': dataUrl('export const displayDashes = (s) => s;'),
    '../../utils/locked-hint.js': abs('utils/locked-hint.js'),
    '../../utils/scroll-cue.js': dataUrl('export function attachMoreBelowCue(el) { const c = { el, destroyed: 0 }; globalThis.__cues.push(c); return { update() {}, destroy() { c.destroyed++; } }; }')
};

test('the cue is attached to the scrolling panel and destroyed on cleanup', async () => {
    let src = readFileSync(join(js, 'minigames/biometrics/fingerprint-reader-minigame.js'), 'utf8');
    for (const [spec, url] of Object.entries(stubs)) {
        assert.ok(src.includes(`'${spec}'`), `reader imports ${spec}`);
        src = src.split(`'${spec}'`).join(`'${url}'`);
    }
    globalThis.__cues = [];
    globalThis.window = {};
    globalThis.document = { createElement: () => ({ set textContent(t) { this.innerHTML = t; } }) };
    const { FingerprintReaderMinigame } = await import(dataUrl(src));

    const nodes = {};
    const game = new FingerprintReaderMinigame({ classList: { add() {} } }, { lockable: {}, lockType: 'door' });
    game.gameContainer = { classList: { add() {} }, querySelector: (s) => (nodes[s] ||= { selector: s }) };
    game.init();
    assert.equal(globalThis.__cues.length, 1);
    assert.equal(globalThis.__cues[0].el.selector, '.fpr-panel');
    assert.equal(globalThis.__cues[0].destroyed, 0);
    game.cleanup();
    assert.equal(globalThis.__cues[0].destroyed, 1);
});

test('short screens have their own reader layout, with text at 16px or more', () => {
    const css = readFileSync(join(root, 'public/break_escape/css/biometrics-minigame.css'), 'utf8');
    const at = css.indexOf('@media (max-height: 500px)');
    assert.ok(at > 0, 'a max-height: 500px block');
    const block = css.slice(at);
    assert.match(block, /\.fpr-card:has\(\.fpr-thumb\.has-art\) \{\s*display: grid;/);
    for (const [, px] of block.matchAll(/font-size: (\d+)px/g)) assert.ok(Number(px) >= 16, `${px}px`);
    assert.doesNotMatch(block, /transform|zoom|scale\(/, 'the print is not rescaled');
});

test('the result box is never squashed below its text, and leaves room for the cue under it', () => {
    const css = readFileSync(join(root, 'public/break_escape/css/biometrics-minigame.css'), 'utf8');
    const rule = css.match(/^\.fpr-result \{([^}]*)\}/m)[1];
    // min-height replaces the automatic minimum, so as a flex item it would shrink to 52px
    assert.match(rule, /flex-shrink: 0;/);
    const margin = Number(rule.match(/scroll-margin-bottom: (\d+)px;/)?.[1]);
    assert.ok(margin >= 24 + 20, 'the 24px "MORE BELOW" line sits above up to 20px of panel padding');
});

// The real finishScan on a reader whose parts only record what is done to them
async function failedScan() {
    let src = readFileSync(join(js, 'minigames/biometrics/fingerprint-reader-minigame.js'), 'utf8');
    for (const [spec, url] of Object.entries(stubs)) src = src.split(`'${spec}'`).join(`'${url}'`);
    globalThis.window = {};
    const calls = [];
    const el = () => ({ dataset: {}, setAttribute() {}, append() {} });
    globalThis.document = { createElement: el, createTextNode: (t) => t };
    const { FingerprintReaderMinigame } = await import(dataUrl(src + '\n// failed scan'));
    const sample = { id: 's1', owner: 'someone_else', quality: 0.9 };
    const game = new FingerprintReaderMinigame({}, { lockable: { scenarioData: { name: 'Case' } }, lockType: 'item', requires: 'owner_a' });
    game.samples = [sample];
    game.resultElement = { append() { calls.push('text'); }, scrollIntoView(o) { calls.push(['show', o.block]); } };
    const classes = new Set(['fpr-card-chosen']);
    game.cards = [{ sample, button: {
        classList: { contains: (c) => classes.has(c), add: (c) => classes.add(c) },
        focus(o) { calls.push(['focus', o?.preventScroll === true]); }
    } }];
    game.finishScan(sample);
    return { calls, game };
}

test('a refused print is scrolled into view, and focus going back to the lift does not scroll it away', async () => {
    const { calls, game } = await failedScan();
    assert.equal(game.lastResult, 'no_match');
    assert.deepEqual(calls, ['text', ['show', 'nearest'], ['focus', true]]);
});
