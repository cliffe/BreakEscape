// Debrief verdict line for a genuine item that was reported where the item's verdictPoints score the
// report below full marks (ca08 "over-reporting"): the line must not say reporting is never wrong.
// labels.reportScoredLess overrides the default sentence. Full-marks reports keep the old text.
// Run with: node --test test/js/social-debrief-report-scored-less.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { JSDOM } from 'jsdom';

// batch 13 item 6: the no-ticks confirm prompt is on by default now. These tests predate it and
// press Confirm once expecting a lock, so their sets pin it off unless they name it themselves.
const withOneConfirm = (set) => (set && typeof set === 'object' && !('confirmPrompt' in set) ? { ...set, confirmPrompt: false } : set);

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'social-debrief-report-scored-less-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/helpers/step-stepper.js',
    'utils/scroll-cue.js', 'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-flags.js',
    'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/landing-page-builder/landing-page-render.js',
    'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-comparison.js',
    'minigames/inbox-triage/header-panel.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'minigames/framework/minigame-manager.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js',
    'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/flip-view.js',
    'minigames/episode-runner/episode-runner-minigame.js', 'minigames/pretext-prep/pretext-hint.js', 'minigames/episode-runner/episode-model.js', 'minigames/episode-runner/desk-mode.js',
    'minigames/episode-runner/step-strip.js', 'minigames/episode-runner/role-swap.js',
    'systems/awareness-measure.js'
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
window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
window.gameState = { globalVariables: {} };

const mod = (rel) => import(pathToFileURL(join(dir, rel)));
const { renderDebrief } = await mod('minigames/episode-runner/debrief-view.js');


const real = (id, subject, truth = {}) => ({
    id, from: { name: `Sender ${id}`, address: `${id}@brightwell.example` }, to: 'you@brightwell.example',
    subject, time: '09:00', body: 'Routine.', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' },
    truth: { isPhish: false, flags: [], whyFine: { default: 'It is routine.' }, ...truth }
});
const DEFAULT = "Reporting when you're unsure is always fine. Here, answering it or checking first scored more.";

function verdictLines(items, answers, labels, extra = {}) {
    document.body.innerHTML = '';
    const c = document.createElement('div');
    document.body.appendChild(c);
    const set = { messages: items, ...(labels ? { labels } : {}), ...extra };
    renderDebrief(c, { result: { percent: 80, headline: 'ok', phishTotal: 0, phishCaught: 0, reportCount: answers.length, answers }, set });
    return [...c.querySelectorAll('.aw-card-verdict')].map((n) => n.textContent);
}

test('a report scored below full marks gets the "scored more" sentence, not "never wrong"', () => {
    const lines = verdictLines([real('r1', 'Invoice', { verdictPoints: { report: 40, trust: 60 } })],
        [{ id: 'r1', verdict: 'report', score: 70 }]);
    assert.equal(lines.length, 1);
    assert.ok(lines[0].includes(DEFAULT), lines[0]);
    assert.ok(!/never wrong/.test(lines[0]));
});

test('labels.reportScoredLess overrides the sentence', () => {
    const lines = verdictLines([real('r1', 'Invoice', { verdictPoints: { report: 40, trust: 60 } })],
        [{ id: 'r1', verdict: 'report', score: 70 }], { reportScoredLess: 'Asking was fine; the rota said go ahead.' });
    assert.ok(lines[0].includes('Asking was fine; the rota said go ahead.'), lines[0]);
    assert.ok(!lines[0].includes(DEFAULT));
});

test('a report scored at full marks never gets the scored-more sentence (it needs no review card)', () => {
    const lines = verdictLines([real('r1', 'Invoice', { verdictPoints: { report: 60, trust: 60 } })],
        [{ id: 'r1', verdict: 'report', score: 100 }]);
    assert.ok(!lines.some((l) => l.includes(DEFAULT)), lines.join('|'));
});

test('a web page names Check first only where the set offers it', () => {
    const page = () => [{ ...real('p1', 'Portal', { verdictPoints: { report: 40, trust: 60 } }), kind: 'page' }];
    const answers = [{ id: 'p1', verdict: 'report', score: 70 }];
    const off = verdictLines(page(), answers);
    assert.ok(off[0].includes('Here, trusting it scored more.'), off[0]);
    const on = verdictLines(page(), answers, null, { verifyVerdict: true });
    assert.ok(on[0].includes('Here, trusting it or checking first scored more.'), on[0]);
});

// ── ca08 shape: the debrief cost line follows the marked-down report ──────────

test('ca08 shape: the debrief cost line follows the marked-down report', () => {
    const slip = real('slip', 'Wrong client', { whyFine: { default: 'An honest slip.' } });
    const notice = real('notice', 'Maintenance notice', { verdictPoints: { report: 30 } });
    const set = {
        messages: [slip, notice],
        genuineCopy: { reportCostOnlyWhenMarkedDown: true, costReport: 'COST-REPORT', costBin: 'COST-BIN', costBoth: 'COST-BOTH' }
    };
    const render = (answers) => {
        document.body.innerHTML = '';
        const c = document.createElement('div');
        document.body.appendChild(c);
        renderDebrief(c, { result: { percent: 80, headline: 'ok', phishTotal: 0, phishCaught: 0, reportCount: answers.length, answers }, set });
        return c;
    };
    const slipReport = { id: 'slip', verdict: 'report', score: 100 };
    const noticeReport = { id: 'notice', verdict: 'report', score: 70 };
    const cost = (c) => c.querySelector('.aw-genuine-cost')?.textContent ?? null;

    // row 1: only the full-marks slip reported: the section is there, the slip is listed, no cost line
    const r1 = render([slipReport]);
    assert.ok(r1.querySelector('.aw-genuine'), 'real-ones section present');
    assert.ok(r1.querySelector('li.aw-genuine-item[data-genuine-id="slip"]'), 'slip listed');
    assert.equal(cost(r1), null);
    // row 2: the marked-down notice reported: report cost, and the card keeps the "scored more" sentence
    const r2 = render([noticeReport]);
    assert.equal(cost(r2), 'COST-REPORT');
    assert.ok([...r2.querySelectorAll('.aw-card-verdict')].some((n) => n.textContent.includes(DEFAULT)));
    // row 3: both reported
    assert.equal(cost(render([slipReport, noticeReport])), 'COST-REPORT');
    // row 4: slip reported (full marks), notice deleted
    assert.equal(cost(render([slipReport, { id: 'notice', verdict: 'delete', score: 0 }])), 'COST-BIN');
    // row 5: slip deleted, notice reported
    assert.equal(cost(render([{ id: 'slip', verdict: 'delete', score: 0 }, noticeReport])), 'COST-BOTH');
    // without the key a lone full-marks report keeps today's cost line
    const keep = { ...set, genuineCopy: { costReport: 'COST-REPORT' } };
    document.body.innerHTML = '';
    const c = document.createElement('div');
    document.body.appendChild(c);
    renderDebrief(c, { result: { percent: 80, headline: 'ok', phishTotal: 0, phishCaught: 0, reportCount: 1, answers: [slipReport] }, set: keep });
    assert.equal(cost(c), 'COST-REPORT');
});
