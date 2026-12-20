// CA R5 E2c: the debrief Finish sits in a sticky footer row, and the CSS pins that row, the
// sandbox Next button and the password guesser controls (solid fill, 2px top line, no radius).
// Run with: node --test test/js/ca-sticky-rows.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const css = join(here, '../../public/break_escape/css');

const dir = mkdtempSync(join(tmpdir(), 'ca-sticky-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/episode-runner/flip-view.js', 'utils/global-condition.js', 'utils/parse-literal.js','minigames/episode-runner/debrief-view.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js',
    'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-scoring.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js', 'utils/display-dashes.js', 'ui/influence-bar.js',
    'systems/social-influence.js', 'systems/phish-rules.js', 'systems/global-writer.js', 'utils/escape-html.js', 'utils/author-html.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
window.gameState = { globalVariables: {} };
const { renderDebrief } = await import(pathToFileURL(join(dir, 'minigames/episode-runner/debrief-view.js')));

function draw(readOnly) {
    document.body.textContent = '';
    const host = document.createElement('div');
    document.body.appendChild(host);
    let finished = 0;
    renderDebrief(host, { result: { answers: [], score: 0, total: 0 }, set: { messages: [] }, strings: {}, globals: {}, readOnly, onFinish() { finished++; } });
    return { host, finished: () => finished };
}

test('the debrief Finish button is the only child of a sticky footer row', () => {
    const { host, finished } = draw(false);
    const row = host.querySelector('.aw-debrief > .aw-finish-row');
    assert.ok(row, 'row is a direct child of the debrief root');
    const btn = row.querySelector('button.aw-finish');
    assert.ok(btn);
    btn.click();
    assert.equal(finished(), 1);
});

test('a read-only re-read draws no Finish row', () => {
    const { host } = draw(true);
    assert.equal(host.querySelector('.aw-finish-row'), null);
});

function rule(file, selector) {
    const text = readFileSync(join(css, file), 'utf8');
    const i = text.indexOf(`${selector} {`);
    assert.ok(i >= 0, `${selector} rule in ${file}`);
    return text.slice(i, text.indexOf('}', i));
}

for (const [file, selector] of [
    ['episode-runner.css', '.epr-body .aw-debrief > .aw-finish-row'],
    ['episode-runner.css', '.epr-sbx-root .epr-sbx-card > .epr-sbx-confirm'],
    ['password-guesser-minigame.css', '.epr-gs-root .epr-gs-controls']
]) {
    test(`${selector} is a pinned row in pixel-art style`, () => {
        const r = rule(file, selector);
        assert.match(r, /position:\s*sticky/);
        assert.match(r, /bottom:\s*0/);
        assert.match(r, /background:/);
        assert.doesNotMatch(r, /border-radius:\s*[1-9]/);
    });
}

test('a framed window holding a sticky row drops its bottom padding (m-B5), and a disabled sticky Next stays opaque (n-B5)', () => {
    const er = readFileSync(join(css, 'episode-runner.css'), 'utf8');
    const gs = readFileSync(join(css, 'password-guesser-minigame.css'), 'utf8');
    assert.match(er, /\.minigame-framed > \.minigame-game-container:has\(\.epr-sbx-root[^)]*\)\s*\{\s*padding-bottom:\s*0/);
    assert.match(gs, /\.minigame-framed > \.minigame-game-container:has\(\.epr-gs-root[^)]*\)\s*\{\s*padding-bottom:\s*0/);
    assert.match(er, /\.epr-sbx-card > \.epr-sbx-confirm:disabled\s*\{\s*background:\s*var\(--ui-surface-opaque/);
});
