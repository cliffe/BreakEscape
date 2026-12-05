// ca19 m3: two opt-in debrief strings that shorten a debrief which repeats what the learner already read.
//   strings.debriefCardsFold: true      each per-message card keeps its title and "You chose" line; the rest sits in a closed <details>
//   strings.sandboxRecapReason: false   the sandbox recap leaves out the "where it led" line the flip already showed
// Absent, both debriefs are drawn exactly as before (other CA episodes do not change).
// Run with: node --test test/js/ca-debrief-fold-options.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca-debrief-fold-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'utils/global-condition.js', 'minigames/episode-runner/debrief-view.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js',
    'minigames/inbox-triage/triage-scoring.js', 'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'utils/display-dashes.js', 'ui/influence-bar.js', 'systems/social-influence.js', 'systems/phish-rules.js', 'systems/global-writer.js',
    'utils/escape-html.js', 'utils/author-html.js', 'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
window.gameState = { globalVariables: {} };
const { renderDebrief } = await import(pathToFileURL(join(dir, 'minigames/episode-runner/debrief-view.js')).href);

const phish = { id: 'p1', kind: 'email', from: { name: 'X', address: 'x@bad.example' }, to: 'me@x.example', subject: 'Update now', time: '09:00', body: 'b', links: [], attachments: [],
    truth: { isPhish: true, flags: ['sender'], ifTrusted: 'Someone outside got in.' } };
const set = { messages: [phish] };
const result = { answers: [{ id: 'p1', verdict: 'trust', isPhish: true, flags: [], score: 0 }], percent: 0, phishTotal: 1, phishCaught: 0, reportRate: 0 };
const rightResult = { answers: [{ id: 'p1', verdict: 'report', isPhish: true, flags: ['sender'], score: 1 }], percent: 100, phishTotal: 1, phishCaught: 1, reportRate: 1 };
const recap = [{ beat: 'b1', situation: 'A banner offered an update.', chosen: 'Run it', right: 'Close it', reason: 'LED_LINE the version where you ran it.' }];

const draw = (strings, res = result, extra = {}) => {
    const c = document.createElement('div');
    renderDebrief(c, { result: res, set, strings, sandboxRecap: recap, showScore: true, ...extra });
    return c;
};

test('default: the card body and the recap reason are drawn, nothing folded', () => {
    const c = draw({});
    assert.equal(c.querySelector('.aw-card-fold'), null);
    assert.ok(c.querySelector('.aw-card .aw-if-trusted'));
    assert.match(c.querySelector('.aw-sandbox-recap').textContent, /LED_LINE/);
});

test('debriefCardsFold folds a card the learner got right after the title and the "You chose" line, closed', () => {
    const c = draw({ debriefCardsFold: true }, rightResult);
    const card = c.querySelector('.aw-card');
    const fold = card.querySelector('details.aw-card-fold');
    assert.ok(fold, 'a details is drawn');
    assert.equal(fold.open, false);
    assert.equal(fold.querySelector('summary').textContent, 'Why');
    assert.ok(fold.querySelector('.aw-flags'), 'the tells moved inside');
    assert.equal([...card.children].filter((n) => n !== fold).length, 2, 'title and verdict stay outside');
    const custom = draw({ debriefCardsFold: true, debriefCardsFoldLabel: 'What it means' }, rightResult);
    assert.equal(custom.querySelector('.aw-card-fold summary').textContent, 'What it means');
});

test('a card with a wrong verdict is not folded: its consequence and missed signs stay visible', () => {
    const c = draw({ debriefCardsFold: true });
    assert.equal(c.querySelector('.aw-card-fold'), null);
    assert.ok(c.querySelector('.aw-card .aw-if-trusted'), 'what could have happened is open');
    assert.ok(c.querySelector('.aw-card .aw-flag-missed'), 'the missed sign is open');
});

test('a whitespace-only label falls back to "Why"', () => {
    assert.equal(draw({ debriefCardsFold: true, debriefCardsFoldLabel: '   ' }, rightResult).querySelector('.aw-card-fold summary').textContent, 'Why');
    assert.equal(draw({ debriefCardsFold: true, debriefCardsFoldLabel: '  Because  ' }, rightResult).querySelector('.aw-card-fold summary').textContent, 'Because');
});

test('the "At work, that means" route line stays outside the fold on a right Report card', () => {
    const c = draw({ debriefCardsFold: true }, rightResult, { reportRoute: { configured: true, routeName: 'the IT helpdesk' } });
    const card = c.querySelector('.aw-card');
    const route = card.querySelector('.aw-card-route');
    assert.ok(route, 'route line drawn');
    assert.equal(route.parentElement, card, 'the route is a direct child of the card, not inside the fold');
    assert.match(route.textContent, /IT helpdesk/);
    assert.ok(card.querySelector('details.aw-card-fold .aw-flags'), 'the tells are still folded');
});

test('no keys: the whole debrief HTML is identical to the explicit defaults, for a right and a wrong card', () => {
    for (const res of [result, rightResult]) {
        const bare = draw({}, res).innerHTML;
        assert.equal(draw({ debriefCardsFold: false, sandboxRecapReason: true }, res).innerHTML, bare);
        assert.doesNotMatch(bare, /aw-card-fold/);
        assert.match(bare, /LED_LINE/);
    }
});

test('the card fold has the 44px pointer row and a square 2px focus outline in awareness-skin.css', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/awareness-skin.css'), 'utf8');
    const rule = (sel) => css.split('}').map((b) => b.split('{')).find(([h]) => h && h.split(',').map((x) => x.trim()).includes(sel))?.[1] || '';
    const row = rule('.aw-card-fold summary');
    assert.match(row, /min-height:\s*44px/);
    assert.match(row, /cursor:\s*pointer/);
    const focus = rule('.aw-card-fold summary:focus-visible');
    assert.match(focus, /outline:\s*2px solid/);
    assert.doesNotMatch(css, /\.aw-card-fold[^{]*\{[^}]*border-radius:\s*[1-9]/);
});

test('sandboxRecapReason: false drops only the reason line', () => {
    const c = draw({ sandboxRecapReason: false });
    const box = c.querySelector('.aw-sandbox-recap');
    assert.doesNotMatch(box.textContent, /LED_LINE/);
    assert.match(box.textContent, /Run it/);
    assert.match(box.textContent, /Close it/);
    assert.match(draw({ sandboxRecapReason: true }).querySelector('.aw-sandbox-recap').textContent, /LED_LINE/);
});

test('the assistant recap ignores sandboxRecapReason', () => {
    const c = document.createElement('div');
    renderDebrief(c, { result, set, strings: { sandboxRecapReason: false }, assistantRecap: recap });
    assert.match(c.querySelector('.aw-assistant-recap').textContent, /LED_LINE/);
});
