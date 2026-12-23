// outcome.messageCaughtVerdicts narrows what counts as a catch for one message in the scorer, so the
// debrief headline agrees with the per-item card (ca19 persona R2 N3: "4 of 4" beside a missed ransom
// heads-up). Run with: node --test test/js/ca19-caught-verdicts-headline.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca19-caught-'));
test.after(() => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/episode-model.js', 'utils/global-condition.js', 'utils/parse-literal.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js',
    'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-scoring.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js', 'utils/display-dashes.js', 'ui/influence-bar.js',
    'systems/social-influence.js', 'systems/phish-rules.js', 'systems/global-writer.js', 'minigames/episode-runner/role-swap.js',
    'systems/awareness-measure.js', 'utils/escape-html.js', 'utils/author-html.js'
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
const mod = (rel) => import(pathToFileURL(join(dir, rel)));
const { scoreTriage, isCaughtVerdict, caughtVerdictsFor, caughtHow, notCaughtText } = await mod('minigames/inbox-triage/triage-scoring.js');
const { renderDebrief } = await mod('minigames/episode-runner/debrief-view.js');

const MAP = { ransom: ['report', 'verify'] };
const FLAG = { headlineUsesCaughtVerdicts: true };
const msg = (id, isPhish = true) => ({ id, kind: 'email', truth: { isPhish, flags: [] } });
const MSGS = [msg('a'), msg('b'), msg('ransom'), msg('c')];
const ans = (ransom) => [['a', 'report'], ['b', 'delete'], ['ransom', ransom], ['c', 'report']].map(([id, verdict]) => ({ id, verdict, flags: [] }));

test('isCaughtVerdict: default unchanged, and an only-list restricts it', () => {
    for (const v of ['report', 'delete', 'verify']) assert.equal(isCaughtVerdict(v), true);
    assert.equal(isCaughtVerdict('trust'), false);
    assert.equal(isCaughtVerdict('delete', ['report', 'verify']), false);
    assert.equal(isCaughtVerdict('report', ['report', 'verify']), true);
    assert.equal(isCaughtVerdict('verify', ['report']), false);
    assert.equal(isCaughtVerdict('trust', ['trust']), false);
    assert.equal(isCaughtVerdict('delete', []), true);
    assert.equal(isCaughtVerdict('delete', null), true);
});

test('caughtVerdictsFor: map lookup, junk gives null', () => {
    assert.deepEqual(caughtVerdictsFor(MAP, 'ransom'), ['report', 'verify']);
    assert.equal(caughtVerdictsFor(MAP, 'a'), null);
    assert.equal(caughtVerdictsFor(null, 'a'), null);
    assert.equal(caughtVerdictsFor([], 'a'), null);
    assert.equal(caughtVerdictsFor({ x: ['trust'] }, 'x'), null);
});

test('phishCaught: Delete on a report-only message is not caught; Report is; unlisted messages unchanged', () => {
    const del = scoreTriage({ messages: MSGS, answers: ans('delete'), caughtVerdicts: MAP, scoring: FLAG });
    assert.equal(del.phishTotal, 4);
    assert.equal(del.phishCaught, 3);
    assert.equal(del.perMessage.find((m) => m.id === 'ransom').notCaught, true);
    assert.equal(del.perMessage.find((m) => m.id === 'b').notCaught, undefined, 'Delete on an unlisted message still counts');
    const rep = scoreTriage({ messages: MSGS, answers: ans('report'), caughtVerdicts: MAP, scoring: FLAG });
    assert.equal(rep.phishCaught, 4);
    assert.equal(rep.perMessage.find((m) => m.id === 'ransom').notCaught, undefined);
    const ver = scoreTriage({ messages: MSGS, answers: ans('verify'), caughtVerdicts: MAP, scoring: FLAG });
    assert.equal(ver.phishCaught, 4);
    const trust = scoreTriage({ messages: MSGS, answers: ans('trust'), caughtVerdicts: MAP, scoring: FLAG });
    assert.equal(trust.phishCaught, 3);
    assert.equal(trust.perMessage.find((m) => m.id === 'ransom').notCaught, undefined, 'a Trust is a plain miss, not a "deleted" one');
});

test('no map: behaviour is as before (all three verdicts catch)', () => {
    for (const c of [undefined, null, {}]) {
        assert.equal(scoreTriage({ messages: MSGS, answers: ans('delete'), caughtVerdicts: c }).phishCaught, 4);
    }
    assert.equal(scoreTriage({ messages: MSGS, answers: ans('delete') }).phishCaught, 4);
});

const resultFor = (ransom) => {
    const s = scoreTriage({ messages: MSGS, answers: ans(ransom), caughtVerdicts: MAP, scoring: FLAG });
    const { perMessage, ...rest } = s;
    return { ...rest, answers: perMessage.map((pm) => ({ id: pm.id, verdict: pm.verdict, flags: [], score: pm.score, isPhish: pm.isPhish, ...(pm.notCaught ? { notCaught: true } : {}) })) };
};
const headline = (result) => {
    const h = document.createElement('div'); document.body.textContent = ''; document.body.appendChild(h);
    renderDebrief(h, { result, set: { messages: MSGS, labels: { phishCaughtLabel: 'Problems caught' } }, strings: {}, onFinish() {} });
    return h.querySelector('.aw-summary')?.textContent || '';
};

test('headline and breakdown agree with the card when the report-only message is deleted', () => {
    const r = resultFor('delete');
    assert.deepEqual(caughtHow(r, () => 'email'), ['2 reported', '1 deleted']);
    assert.equal(notCaughtText(r, null), '1 deleted without reporting');
    const text = headline(r);
    assert.match(text, /Problems caught: 3 of 4 \(2 reported, 1 deleted\)\. 1 more was deleted without reporting\./);
    assert.doesNotMatch(text, /4 of 4/);
});

test('headline when the report-only message is reported: 4 of 4, with the split', () => {
    const r = resultFor('report');
    assert.equal(notCaughtText(r, null), '');
    assert.match(headline(r), /Problems caught: 4 of 4 \(3 reported, 1 deleted\)/);
});

test('shipped ca19 sets list the ransom note as report/verify and score it that way', () => {
    for (const d of ['ca19_malware_and_updates', 'ca19_malware_and_updates_defend']) {
        const sc = JSON.parse(readFileSync(join(root, 'scenarios', d, 'scenario.json.erb'), 'utf8'));
        const set = sc.social.triageSets.find((s) => s.outcome?.messageCaughtVerdicts?.e19_ransom_note);
        assert.ok(set, d);
        const m = set.messages.find((x) => x.id === 'e19_ransom_note');
        const mk = (verdict) => scoreTriage({ messages: [m], answers: [{ id: m.id, verdict, flags: [] }], caughtVerdicts: set.outcome.messageCaughtVerdicts, scoring: set.scoring }).phishCaught;
        assert.equal(mk('delete'), 0, d);
        assert.equal(mk('report'), 1, d);
    }
});
