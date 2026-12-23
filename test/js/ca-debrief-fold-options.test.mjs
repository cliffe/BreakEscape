// ca19 m3: two opt-in debrief strings that shorten a debrief which repeats what the learner already read.
//   strings.debriefCardsFold: true      a card with a right verdict keeps its title, "You chose" line, route line and every missed "Look for:" row;
//                                       the caught rows, the score and any why-right line sit in a closed <details> (none when nothing is left)
//                                       wrong, missing, non-string and unknown verdicts stay fully open
//   strings.sandboxRecap: false         the sandbox recap list is left out whole (the tally stays)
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
    'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/episode-runner/debrief-view.js',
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
    truth: { isPhish: true, flags: ['sender', 'urgency'], ifTrusted: 'Someone outside got in.' } };
const set = { messages: [phish] };
const result = { answers: [{ id: 'p1', verdict: 'trust', isPhish: true, flags: [], score: 0 }], percent: 0, phishTotal: 1, phishCaught: 0, reportRate: 0 };
// Realistic right card: Report (full verdict points) with one of the two signs ticked, so it scores 80.
const resOf = (answer) => ({ answers: [{ id: 'p1', isPhish: true, ...answer }], percent: 80, phishTotal: 1, phishCaught: 1, reportRate: 1 });
const rightResult = resOf({ verdict: 'report', flags: ['sender'], score: 80 });
const recap = [{ beat: 'b1', situation: 'A banner offered an update.', chosen: 'Run it', right: 'Close it', reason: 'LED_LINE the version where you ran it.' }];

const draw = (strings, res = result, extra = {}, render = renderDebrief) => {
    const c = document.createElement('div');
    render(c, { result: res, set, strings, sandboxRecap: recap, showScore: true, ...extra });
    return c;
};

test('default: the card body and the recap reason are drawn, nothing folded', () => {
    const c = draw({});
    assert.equal(c.querySelector('.aw-card-fold'), null);
    assert.ok(c.querySelector('.aw-card .aw-if-trusted'));
    assert.match(c.querySelector('.aw-sandbox-recap').textContent, /LED_LINE/);
});

test('truth.ifDeleted replaces ifTrusted in the debrief after a Delete only', () => {
    phish.truth.ifDeleted = 'A way in from outside.';
    const line = (verdict) => draw({}, resOf({ verdict, flags: ['sender'], score: 50 })).querySelector('.aw-card .aw-if-trusted').textContent;
    try {
        assert.equal(line('delete'), 'What this one was after: A way in from outside.');
        assert.equal(line('trust'), 'What could have happened: Someone outside got in.');
    } finally { delete phish.truth.ifDeleted; }
    assert.equal(line('delete'), 'What this one was after: Someone outside got in.');
});

test('debriefCardsFold: a right card keeps the missed sign open and folds the caught sign and score, closed', () => {
    const c = draw({ debriefCardsFold: true }, rightResult);
    const card = c.querySelector('.aw-card');
    const fold = card.querySelector('details.aw-card-fold');
    assert.ok(fold, 'a details is drawn');
    assert.equal(fold.open, false);
    assert.equal(fold.querySelector('summary').textContent, 'Why');
    const missed = card.querySelectorAll('.aw-flag-missed');
    assert.equal(missed.length, 1, 'one sign was missed');
    assert.equal(missed[0].closest('details'), null, 'the missed row is outside the details element');
    assert.match(missed[0].textContent, /Look for:/);
    assert.equal(fold.querySelectorAll('.aw-flag-missed').length, 0);
    assert.equal(fold.querySelectorAll('.aw-flag-caught').length, 1, 'the caught sign folded');
    assert.ok(fold.querySelector('.aw-card-score'), 'the score folded');
    assert.deepEqual([...card.children].map((n) => n.className), ['aw-card-title', 'aw-card-verdict', 'aw-flags', 'aw-card-fold']);
    const custom = draw({ debriefCardsFold: true, debriefCardsFoldLabel: 'What it means' }, rightResult);
    assert.equal(custom.querySelector('.aw-card-fold summary').textContent, 'What it means');
});

test('a right card with no caught sign: the missed rows stay open and only the score folds nothing (no details)', () => {
    const c = draw({ debriefCardsFold: true }, resOf({ verdict: 'report', flags: [], score: 60 }));
    assert.equal(c.querySelector('.aw-card-fold'), null, 'the score alone is not worth a fold');
    assert.equal(c.querySelectorAll('.aw-card .aw-flag-missed').length, 2);
    assert.ok(c.querySelector('.aw-card-score'), 'the score stays visible');
});

test('all signs ticked but a lower score still reviews; nothing is missed, so the caught rows and score fold', () => {
    const c = draw({ debriefCardsFold: true }, resOf({ verdict: 'report', flags: ['sender', 'urgency'], score: 90 }));
    assert.ok(c.querySelector('.aw-card'), 'reviewNeeded: score under 100');
    assert.equal(c.querySelectorAll('.aw-flag-missed').length, 0);
    assert.equal(c.querySelectorAll('.aw-card-fold .aw-flag-caught').length, 2);
    assert.ok(c.querySelector('.aw-card-fold .aw-card-score'));
});

test('a missing verdict and a non-string verdict stay fully open', () => {
    for (const verdict of [undefined, 7]) {
        const c = draw({ debriefCardsFold: true }, resOf({ verdict, flags: ['sender'], score: 80 }));
        assert.ok(c.querySelector('.aw-card'), `card drawn for ${String(verdict)}`);
        assert.equal(c.querySelector('.aw-card-fold'), null);
        assert.ok(c.querySelector('.aw-card-score'));
    }
});

test('an unknown verdict string stays open rather than folding as right', () => {
    const c = draw({ debriefCardsFold: true }, resOf({ verdict: 'weird', flags: ['sender'], score: 80 }));
    assert.ok(c.querySelector('.aw-card'));
    assert.equal(c.querySelector('.aw-card-fold'), null);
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
    assert.ok(card.querySelector('details.aw-card-fold .aw-flag-caught'), 'the caught sign is still folded');
    assert.equal(card.querySelector('details.aw-card-fold .aw-card-route'), null);
});

test('no keys: the whole debrief HTML is identical to the explicit defaults (both keys off)', () => {
    for (const res of [result, rightResult]) {
        const bare = draw({}, res).innerHTML;
        assert.equal(draw({ debriefCardsFold: false, sandboxRecapReason: true }, res).innerHTML, bare);
        assert.doesNotMatch(bare, /aw-card-fold/);
        assert.match(bare, /LED_LINE/);
    }
});

// Replaces the frozen main snapshot (removed): instead of comparing against a copied file that goes
// stale when main changes buildCard, prove the fold is only a re-parent. Render the same right card
// with the fold off and on, and assert the card's content leaves (flag rows, verdict, route, score,
// why-right and if-trusted lines) are byte-identical as a sorted outerHTML list. Nodes move into the
// <details>, none is dropped or rewritten, so this holds whatever main later changes in the card body.
test('the fold only re-parents: a folded card holds the same content leaves as the open one', () => {
    const leafSel = 'li.aw-flag, .aw-card-title, .aw-card-verdict, .aw-card-route, .aw-why-fine, .aw-card-score, .aw-if-trusted';
    const leaves = (card) => [...card.querySelectorAll(leafSel)].map((n) => n.outerHTML).sort();
    const extra = { reportRoute: { configured: true, routeName: 'the IT helpdesk' } };
    const off = draw({ debriefCardsFold: false }, rightResult, extra).querySelector('.aw-card');
    const on = draw({ debriefCardsFold: true }, rightResult, extra).querySelector('.aw-card');
    assert.ok(on.querySelector('details.aw-card-fold'), 'the right card folded');
    assert.ok(on.querySelector('.aw-card-fold .aw-flag-caught'), 'a caught row moved into the fold');
    assert.deepEqual(leaves(on), leaves(off), 'the folded card holds the same content leaves as the open card');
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

test('sandboxRecap: false hides the whole sandbox recap but keeps the tally; absent or true draws it', () => {
    const tally = { sandboxTally: { shut: 3, partly: 1, open: 1 } };
    const c = draw({ sandboxRecap: false }, result, tally);
    assert.equal(c.querySelector('.aw-sandbox-recap'), null);
    assert.match(c.querySelector('.aw-sandbox-tally').textContent, /3 shut/);
    assert.ok(draw({}, result, tally).querySelector('.aw-sandbox-recap'));
    assert.ok(draw({ sandboxRecap: true }, result, tally).querySelector('.aw-sandbox-recap'));
});

test('the assistant recap ignores sandboxRecapReason', () => {
    const c = document.createElement('div');
    renderDebrief(c, { result, set, strings: { sandboxRecapReason: false }, assistantRecap: recap });
    assert.match(c.querySelector('.aw-assistant-recap').textContent, /LED_LINE/);
});
