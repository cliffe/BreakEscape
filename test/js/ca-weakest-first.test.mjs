// ca19 m3: two opt-in debrief strings that shorten a debrief which repeats what the learner already read.
//   strings.debriefCardsFold: true      a card with a right verdict keeps its title, "You chose" line, route line and every missed "Look for:" row;
//                                       the caught rows, the score and any why-right line sit in a closed <details> (none when nothing is left)
//                                       wrong, missing, non-string and unknown verdicts stay fully open
//   strings.sandboxRecapReason: false   the sandbox recap leaves out the "where it led" line the flip already showed
// Absent, both debriefs are drawn exactly as before (other CA episodes do not change).
// Run with: node --test test/js/ca-weakest-first-options.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca-weakest-first-'));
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
const result = { answers: [{ id: 'p1', verdict: 'trust', isPhish: true, flags: ['sender'], score: 0 }], percent: 0, phishTotal: 1, phishCaught: 0, reportRate: 0,
    flagRecall: { caught: 1, total: 2 }, perFactor: { sender: { caught: 1, missed: 0 }, urgency: { caught: 0, missed: 1 } } };
const draw = (strings) => {
    const c = document.createElement('div');
    renderDebrief(c, { result, set, strings, showScore: true });
    return c;
};
const order = (c) => Array.from(c.firstElementChild.children).map((n) => n.className);

test('default: the weakest-skill line follows the cards', () => {
    const o = order(draw({}));
    assert.ok(o.indexOf('aw-weakest') > o.indexOf('aw-cards'), o.join(','));
});

test('weakestFirst: the weakest-skill line sits before the cards, after the summary', () => {
    const c = draw({ weakestFirst: true });
    const o = order(c);
    assert.ok(o.includes('aw-weakest'), o.join(','));
    assert.ok(o.indexOf('aw-weakest') < o.indexOf('aw-cards'), o.join(','));
    assert.equal(c.querySelectorAll('.aw-weakest').length, 1);
});

test('weakestFirst false or non-boolean keeps the default order', () => {
    for (const v of [false, 'true', 1]) {
        const o = order(draw({ weakestFirst: v }));
        assert.ok(o.indexOf('aw-weakest') > o.indexOf('aw-cards'));
    }
});
