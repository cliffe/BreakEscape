// Dusting: one always-visible prompt line says what to do in the current stage (key and/or mouse/tap), updated on every stage change.
// Run with: node test/js/dusting-stage-prompt.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, '../../public/break_escape');
const css = readFileSync(join(pub, 'css/dusting.css'), 'utf8');
const src = readFileSync(join(pub, 'js/minigames/dusting/dusting-game.js'), 'utf8');
const root = mkdtempSync(join(tmpdir(), 'dusting-prompt-'));
cpSync(join(pub, 'js'), join(root, 'js'), { recursive: true });
writeFileSync(join(root, 'package.json'), '{"type":"module"}');
const el = () => ({ setAttribute() {}, appendChild() {}, style: {} });
globalThis.window = { gameState: { globalVariables: {} }, innerWidth: 1280, innerHeight: 720 };
globalThis.document = { getElementById: () => null, createElement: el, head: { appendChild() {} }, body: { appendChild() {} } };
globalThis.Image = class {};
const mod = await import(pathToFileURL(join(root, 'js/minigames/dusting/dusting-game.js')).href);
const { DustingMinigame, stagePrompt } = mod;

function promptFor(state, coarse = false) {
    window.matchMedia = q => ({ matches: coarse && q.includes('pointer: coarse'), media: q });
    const g = { promptEl: { textContent: '' }, candidates: [1, 2, 3, 4], ...state };
    try { DustingMinigame.prototype._updatePrompt.call(g); } finally { delete window.matchMedia; }
    return g.promptEl.textContent;
}

const STAGES = [
    { step: 'find' }, { step: 'powder' }, { step: 'dust' }, { step: 'lift' }, { step: 'compare' }
];

test('every one of the five stages shows a prompt, and the text differs per stage', () => {
    const texts = STAGES.map(s => promptFor(s));
    texts.forEach((t, i) => assert.ok(t.length > 10, `${STAGES[i].step} has a prompt`));
    assert.equal(new Set(texts).size, 5, 'five different prompts');
});

test('the prompt names the real bindings from _onKeyDown', () => {
    assert.match(promptFor({ step: 'find' }), /Space/);
    assert.match(promptFor({ step: 'powder' }), /1, 2 or 3/);
    assert.match(promptFor({ step: 'dust' }), /press L/);
    assert.match(promptFor({ step: 'lift' }), /press P/);
    assert.match(promptFor({ step: 'compare', patternOk: true, identified: false }), /Press 1 to 4/);
    // the bindings it quotes exist in the key handler
    for (const frag of ["lower === 'l') this._toLift", "lower === 'p') this._peel", "['1', '2', '3'].includes(lower)", "k === ' '"]) assert.ok(src.includes(frag), frag);
});

test('touch players get tap/drag wording, with no key names', () => {
    for (const s of STAGES) {
        const t = promptFor(s, true);
        assert.match(t, /[Tt]ap|[Dd]rag|[Rr]ub/, `${s.step}: ${t}`);
        assert.doesNotMatch(t, /\bPress [A-Z0-9]|\bSpace\b|\barrows\b|\bpress (L|P|1)\b/, `${s.step}: ${t}`);
    }
});

test('compare updates as the player moves through it, and never names the answer', () => {
    const a = promptFor({ step: 'compare', patternOk: false });
    const b = promptFor({ step: 'compare', patternOk: true, identified: false });
    const c = promptFor({ step: 'compare', patternOk: true, identified: true });
    assert.equal(new Set([a, b, c]).size, 3);
    for (const t of [a, b, c]) assert.doesNotMatch(t, /\b(loop|whorl|arch|match(es)? card 2)\b/i);
    assert.doesNotMatch(stagePrompt('compare', { patternOk: true, count: 4 }), /card [1-9]\b/);
});

test('the prompt is rendered on each stage change, in a fixed element outside the scrolling body', () => {
    assert.match(src, /<p class="dusting-prompt" data-prompt><\/p>\s*<div class="dusting-body/);
    const render = src.slice(src.indexOf('_renderPanel() {'), src.indexOf('_applyLabels() {'));
    assert.match(render, /this\._updatePrompt\(\)/);
});

test('layout: the prompt is its own flow row (no overlay) and has a short-landscape grid cell', () => {
    const rule = css.match(/\.dusting-prompt \{[^}]*\}/)[0];
    assert.doesNotMatch(rule, /position: (absolute|fixed|sticky)/);
    assert.doesNotMatch(rule, /border-radius/);
    assert.match(rule, /border: 2px/);
    assert.match(css, /\.dusting-short \.dusting-prompt \{[^}]*grid-row: 6/);
    assert.match(css, /grid-template-rows: auto minmax\(0, 1fr\) auto auto auto auto;/);
});
