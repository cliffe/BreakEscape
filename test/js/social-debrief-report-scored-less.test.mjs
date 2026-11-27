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
    'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-scoring.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-flags.js',
    'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/landing-page-builder/landing-page-render.js',
    'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-comparison.js',
    'minigames/inbox-triage/header-panel.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'minigames/framework/minigame-manager.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js',
    'utils/global-condition.js', 'minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/flip-view.js',
    'minigames/episode-runner/episode-runner-minigame.js', 'minigames/episode-runner/episode-model.js',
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

function verdictLines(items, answers, labels) {
    document.body.innerHTML = '';
    const c = document.createElement('div');
    document.body.appendChild(c);
    const set = { messages: items, ...(labels ? { labels } : {}) };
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
