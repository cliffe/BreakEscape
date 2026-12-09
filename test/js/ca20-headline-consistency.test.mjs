// CA20 R2 M1: the result screen (scoreTriage), the end card (episodeEndRecap) and the reopened result
// (readStoredResult) must show the same headline, because the last two rebuild it from the saved percent alone.
// Uses the bands authored in ca20, ca20_defend and e20/defend.json. Cases: 3 of 3 caught at about 80%, and the
// top band capped by tells never named (86%, every trap caught).
// Run with: node --test test/js/ca20-headline-consistency.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { copyJs, EPISODE_STARTER_DEPS } from './helpers/ca-s1-harness.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const imp = copyJs([...EPISODE_STARTER_DEPS, 'systems/triage-starter.js'], 'ca20-headline');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug', 'error'].forEach((k) => { console[k] = () => {}; });
const { scoreTriage, bandFor } = await imp('minigames/inbox-triage/triage-scoring.js');
const ST = await imp('systems/episode-starter.js');
const TS = await imp('systems/triage-starter.js');

const bandsOf = (text) => JSON.parse(`[${/"bands": \[([\s\S]*?)\n\s*\],/.exec(text)[1]}]`);
const SOURCES = {
    ca20: 'scenarios/ca20_remote_and_mobile_working/scenario.json.erb',
    ca20_defend: 'scenarios/ca20_remote_and_mobile_working_defend/scenario.json.erb',
    e20_defend: 'planning_notes/phishing_and_social_engineering/awareness/e20/defend.json',
};

// 3 of 3 phish reported, no tells ticked: about 80%, middle band.
const trio = ['p1', 'p2', 'p3', 'g1', 'g2', 'g3'].map((id) => ({
    id, truth: id[0] === 'p' ? { isPhish: true, flags: ['senderTrust', 'linkCredible'] } : { isPhish: false, flags: [] } }));
const trioAnswers = trio.map((m) => ({ id: m.id, verdict: m.truth.isPhish ? 'report' : 'trust', flags: m.truth.isPhish ? [] : ['none'] }));
// The scoring-test worked example: 86% under awareness, two skills never named, every phish caught.
const capMessages = [
    { id: 'm1_it', truth: { isPhish: false, flags: [] } },
    { id: 'm2_payroll', truth: { isPhish: true, flags: ['senderTrust', 'linkCredible', 'urgencyCalibrated'] } },
    { id: 'm3_parcel', truth: { isPhish: true, flags: ['senderTrust', 'addressedTo', 'attachmentPlausible'] } },
    { id: 'm4_jed', truth: { isPhish: false, flags: [] } },
];
const capAnswers = [
    { id: 'm1_it', verdict: 'trust', flags: ['none'], ms: 4000 },
    { id: 'm2_payroll', verdict: 'report', flags: ['senderTrust', 'linkCredible', 'attachmentPlausible'] },
    { id: 'm3_parcel', verdict: 'delete', flags: ['senderTrust', 'addressedTo'] },
    { id: 'm4_jed', verdict: 'report', flags: ['senderAuth'] },
];

function endCardHeadline(bands, percent) {
    const ep = { id: 'ca_t', variant: 'defendOnly', stages: ['brief', 'defend', 'debrief'], defend: { setId: 'set1' }, strings: {} };
    const w = {
        gameScenario: { social: { awarenessEpisode: ep, triageSets: [{ id: 'set1', bands }] } },
        breakEscapeConfig: {},
        gameState: { globalVariables: { [ST.stateKeyFor?.(ep.id) ?? `episode_${ep.id}_state`]:
            { stage: 'debrief', done: ['brief', 'defend'], defend: { percent, reportRate: 100, verifyCount: 0 } } } },
    };
    return ST.episodeEndRecap(w).headline;
}
const reopenHeadline = (bands, percent) =>
    TS.readStoredResult({ bands }, 'p_', { p_percent: percent, p_reportRate: 100, p_complete: true }).headline;

for (const [name, rel] of Object.entries(SOURCES)) {
    const bands = bandsOf(readFileSync(join(root, rel), 'utf8'));
    const cases = [
        ['3 of 3 caught at about 80%', { messages: trio, answers: trioAnswers }, (r) => assert.ok(r.percent >= 60 && r.percent < 85, `percent ${r.percent}`)],
        ['top band capped by tells never named', { messages: capMessages, answers: capAnswers }, (r) => assert.equal(r.percent, 86)],
    ];
    for (const [label, input, check] of cases) {
        test(`${name}: ${label}: result screen, end card and reopen show one headline`, () => {
            const r = scoreTriage({ ...input, profile: 'awareness', bands });
            check(r);
            assert.equal(r.phishCaught, r.phishTotal);
            assert.ok(r.headline);
            assert.equal(endCardHeadline(bands, r.percent), r.headline);
            assert.equal(reopenHeadline(bands, r.percent), r.headline);
            assert.equal(bandFor(r.percent, bands).headline, r.headline);
            assert.doesNotMatch(r.headline, /slipped past/);
        });
    }
}
