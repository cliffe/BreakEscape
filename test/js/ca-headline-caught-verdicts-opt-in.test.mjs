// scoring.headlineUsesCaughtVerdicts (opt-in per set): only a set that carries the flag lets
// outcome.messageCaughtVerdicts narrow the debrief headline (phishCaught, the caught split, the
// "without reporting" note). Every other set with the map (ca06, ca08, ca11, ca15, the test
// receptacle set and their defend twins) must score and render exactly as on main.
// Run with: node --test test/js/ca-headline-caught-verdicts-opt-in.test.mjs
// The golden is a secondary snapshot. Regenerate it ONLY from a JS tree known to be good (for
// example the commit before a scoring change), never from the change under test, or a regression
// gets blessed. The self-check "map has no effect without the flag" never goes stale.
// Regenerate the golden (main's strings) with HEADLINE_JS_ROOT=<main's public/break_escape/js>
// HEADLINE_DUMP=<file> node test/js/ca-headline-caught-verdicts-opt-in.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, cpSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = process.env.HEADLINE_JS_ROOT || join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'ca-headline-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
cpSync(js, dir, { recursive: true });
test.after(() => rmSync(dir, { recursive: true, force: true }));

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
const ended = [];
window.MinigameFramework = { currentMinigame: null, endMinigame(success, result) { ended.push({ success, result }); } };
window.gameState = { globalVariables: {} };
const mod = (rel) => import(pathToFileURL(join(dir, rel)));
const { scoreTriage, caughtHow, notCaughtText } = await mod('minigames/inbox-triage/triage-scoring.js');
const { buildTriageMessages } = await mod('minigames/inbox-triage/triage-messages.js');
const { renderDebrief } = await mod('minigames/episode-runner/debrief-view.js');

// Every shipped set that lists outcome.messageCaughtVerdicts, keyed "<scenario>/<set id>".
const sets = {};
const unparsed = [];
for (const d of readdirSync(join(root, 'scenarios')).sort()) {
    const f = join(root, 'scenarios', d, 'scenario.json.erb');
    if (!existsSync(f)) continue;
    let sc;
    const text = readFileSync(f, 'utf8');
    // Real ERB scenarios are skipped (they cannot be parsed raw); a tag-free file that fails to parse is a failure.
    try { sc = JSON.parse(text); } catch (e) { if (!text.includes('<%')) unparsed.push(`${d}: ${e.message}`); continue; }
    for (const s of sc?.social?.triageSets || []) {
        if (s?.outcome?.messageCaughtVerdicts) sets[`${d}/${s.id}`] = s;
    }
}

const VERDICTS = ['report', 'delete', 'verify', 'trust'];
// The result the live round builds (_buildResult / _rescoreDefend): scorer output, answers with notCaught.
function resultFor(set, answers) {
    const { messages } = buildTriageMessages(set, { globals: {} });
    const s = scoreTriage({
        messages, answers, profile: set.scoringProfile === 'analyst' ? 'analyst' : 'awareness', bands: set.bands, scoring: set.scoring || null,
        caughtVerdicts: set.outcome?.messageCaughtVerdicts
    });
    const { perMessage, ...rest } = s;
    return { ...rest, answers: perMessage.map((pm) => ({ id: pm.id, verdict: pm.verdict, flags: [], score: pm.score, isPhish: pm.isPhish === true, ...(pm.notCaught === true ? { notCaught: true } : {}) })) };
}
function summary(set, result) {
    const h = document.createElement('div'); document.body.textContent = ''; document.body.appendChild(h);
    renderDebrief(h, { result, set, strings: {}, onFinish() {} });
    return h.querySelector('.aw-summary')?.textContent || '';
}
// One round per (listed message, verdict): every other phish Reported, every genuine one Trusted.
function table(key) {
    const set = sets[key];
    const { messages } = buildTriageMessages(set, { globals: {} });
    const out = {};
    for (const id of Object.keys(set.outcome.messageCaughtVerdicts)) {
        for (const v of VERDICTS) {
            const answers = messages.map((m) => ({ id: m.id, verdict: m.id === id ? v : (m.truth?.isPhish ? 'report' : 'trust'), flags: [] }));
            let line;
            try {
                const r = resultFor(set, answers);
                line = { caught: r.phishCaught, verified: r.phishVerified, headline: summary(set, r) };
            } catch (e) { line = { error: String(e.message).slice(0, 60) }; }
            out[`${id}/${v}`] = line;
        }
    }
    return out;
}

if (process.env.HEADLINE_DUMP) {
    const dump = {};
    for (const key of Object.keys(sets)) dump[key] = table(key);
    writeFileSync(process.env.HEADLINE_DUMP, JSON.stringify(dump, null, 1) + '\n');
    rmSync(dir, { recursive: true, force: true });
    process.exit(0);
}

const golden = JSON.parse(readFileSync(join(here, 'fixtures/ca-headline-main-golden.json'), 'utf8'));
const FLAGGED = new Set(['ca19_malware_and_updates/e19_lock_the_doors', 'ca19_malware_and_updates_defend/e19_lock_the_doors',
    // owner CA-ca16-bribe: the outside offer counts Report only, so the headline must narrow too
    'ca16_insider_risk/e16_leaver_week_inbox', 'ca16_insider_risk_defend/e16_leaver_week_inbox']);

test('the flag is set on exactly the ca19 and ca16 sets that list a caught-verdicts map', () => {
    const flagged = Object.keys(sets).filter((k) => sets[k].scoring?.headlineUsesCaughtVerdicts === true).sort();
    assert.deepEqual(flagged, [...FLAGGED].sort());
});

test('every tag-free scenario file parses, and the golden keys equal the discovered non-flagged keys', () => {
    assert.deepEqual(unparsed, []);
    const discovered = Object.keys(sets).filter((k) => !FLAGGED.has(k)).sort();
    assert.deepEqual(Object.keys(golden).filter((k) => !FLAGGED.has(k)).sort(), discovered);
});

// Never goes stale: without the flag, the map must have no effect on any headline.
for (const key of Object.keys(sets)) {
    if (FLAGGED.has(key)) continue;
    test(`${key}: no flag, so removing messageCaughtVerdicts changes no headline`, () => {
        const withMap = table(key);
        const { messageCaughtVerdicts, ...outcome } = sets[key].outcome;
        const saved = sets[key];
        sets[key] = { ...saved, outcome };
        let without;
        try {
            // Same message ids and verdict rows, scored with no map at all.
            without = {};
            for (const [row, v] of Object.entries(withMap)) without[row] = v;
            const { messages } = buildTriageMessages(saved, { globals: {} });
            for (const id of Object.keys(messageCaughtVerdicts)) {
                for (const verdict of VERDICTS) {
                    const answers = messages.map((m) => ({ id: m.id, verdict: m.id === id ? verdict : (m.truth?.isPhish ? 'report' : 'trust'), flags: [] }));
                    const r = resultFor(sets[key], answers);
                    without[`${id}/${verdict}`] = { caught: r.phishCaught, verified: r.phishVerified, headline: summary(sets[key], r) };
                }
            }
        } finally { sets[key] = saved; }
        for (const row of Object.keys(withMap)) {
            if (withMap[row].error) continue;
            assert.equal(withMap[row].headline, without[row].headline, `${key} ${row}`);
        }
    });
}

for (const key of Object.keys(sets)) {
    if (FLAGGED.has(key)) continue;
    test(`${key}: no flag, so every headline is identical to main's`, () => {
        assert.ok(golden[key], `golden has ${key}`);
        assert.deepEqual(table(key), golden[key]);
    });
}

test('ca19 sets (flag on): the ransom note narrows the headline', () => {
    for (const key of [...FLAGGED].filter((k) => k.startsWith('ca19'))) {
        const t = table(key);
        assert.equal(t['e19_ransom_note/delete'].caught, 3, key);
        assert.match(t['e19_ransom_note/delete'].headline, /Problems caught: 3 of 4 \(.*\)\. 1 more was deleted without reporting\./, key);
        assert.equal(t['e19_ransom_note/report'].caught, 4, key);
        assert.doesNotMatch(t['e19_ransom_note/report'].headline, /without reporting/, key);
        assert.equal(t['e19_ransom_note/verify'].caught, 4, key);
        assert.equal(t['e19_ransom_note/verify'].verified, 1, key);
        assert.equal(t['e19_ransom_note/trust'].caught, 3, key);
    }
});

test('ca16 sets (flag on): the outside offer is Report-only, Verify is a miss; the login request still accepts Verify', () => {
    for (const key of ['ca16_insider_risk/e16_leaver_week_inbox', 'ca16_insider_risk_defend/e16_leaver_week_inbox']) {
        const t = table(key);
        assert.equal(t['e16_offer/report'].caught, 5, key);
        assert.equal(t['e16_offer/verify'].caught, 4, key);
        assert.equal(t['e16_offer/verify'].verified, 0, key);
        assert.equal(t['e16_shared_login_req/verify'].caught, 5, key);
        assert.equal(t['e16_shared_login_req/report'].caught, 5, key);
    }
});

test('flag semantics on a plain set: off ignores the map, on honours it, with kind-aware wording', () => {
    const mk = (id, kind) => ({ id, kind, truth: { isPhish: true, flags: [] } });
    const messages = [mk('a', 'email'), mk('b', 'email'), mk('push1', 'push'), mk('call1', 'call')];
    const map = { b: ['report'], push1: ['report'], call1: ['report'] };
    const kindOf = (id) => messages.find((m) => m.id === id).kind;
    const score = (verdicts, scoring) => {
        const s = scoreTriage({ messages, answers: messages.map((m, i) => ({ id: m.id, verdict: verdicts[i], flags: [] })), scoring, caughtVerdicts: map });
        const { perMessage, ...rest } = s;
        return { ...rest, answers: perMessage.map((pm) => ({ id: pm.id, verdict: pm.verdict, isPhish: pm.isPhish, ...(pm.notCaught ? { notCaught: true } : {}) })) };
    };
    const off = score(['report', 'delete', 'delete', 'delete'], null);
    assert.equal(off.phishCaught, 4);
    assert.equal(notCaughtText(off, null, kindOf), '');
    const offFalse = score(['report', 'delete', 'delete', 'delete'], { headlineUsesCaughtVerdicts: false });
    assert.equal(offFalse.phishCaught, 4);
    const on = score(['report', 'delete', 'delete', 'delete'], { headlineUsesCaughtVerdicts: true });
    assert.equal(on.phishCaught, 1);
    assert.equal(notCaughtText(on, { headlineUsesCaughtVerdicts: true }, kindOf), '1 deleted without reporting, 1 denied without reporting, 1 turned away without reporting');
    assert.deepEqual(caughtHow(on, kindOf), ['1 reported']);
});

test('excluded Verify: not counted as checked, and named', () => {
    const messages = [{ id: 'a', kind: 'email', truth: { isPhish: true, flags: [] } }, { id: 'b', kind: 'email', truth: { isPhish: true, flags: [] } }, { id: 'c', kind: 'email', truth: { isPhish: true, flags: [] } }];
    const scoring = { deleteCountsAsCaught: false, headlineUsesCaughtVerdicts: true };
    const run = (sc) => {
        const s = scoreTriage({ messages, answers: [['a', 'report'], ['b', 'report'], ['c', 'verify']].map(([id, verdict]) => ({ id, verdict, flags: [] })), scoring: sc, caughtVerdicts: { c: ['report'] } });
        const { perMessage, ...rest } = s;
        return { ...rest, answers: perMessage.map((pm) => ({ id: pm.id, verdict: pm.verdict, isPhish: true, ...(pm.notCaught ? { notCaught: true } : {}) })) };
    };
    const r = run(scoring);
    assert.equal(r.phishCaught, 2);
    assert.equal(r.phishVerified, 0);
    assert.deepEqual(caughtHow(r, () => 'email'), ['2 reported']);
    assert.equal(notCaughtText(r, scoring), '1 checked but not reported');
    const off = run({ deleteCountsAsCaught: false });
    assert.equal(off.phishCaught, 3);
    assert.equal(off.phishVerified, 1);
    assert.deepEqual(caughtHow(off, () => 'email'), ['2 reported', '1 checked by another route']);
});

// The live paths must pass the map (set.outcome.messageCaughtVerdicts) and the flag (set.scoring).
const ca19 = JSON.parse(readFileSync(join(root, 'scenarios/ca19_malware_and_updates_defend/scenario.json.erb'), 'utf8')).social.triageSets.find((s) => s.id === 'e19_lock_the_doors');
const deleteRansom = (messages) => messages.map((m) => ({ id: m.id, verdict: m.id === 'e19_ransom_note' ? 'delete' : (m.truth?.isPhish ? 'report' : 'trust'), flags: [] }));

test('live path: InboxTriageMinigame._score and _buildResult carry the map and the flag', async () => {
    const { InboxTriageMinigame } = await mod('minigames/inbox-triage/inbox-triage-minigame.js');
    const run = (set) => {
        document.body.innerHTML = '';
        const container = document.createElement('div'); document.body.appendChild(container);
        const scene = new InboxTriageMinigame(container, { set: { ...set, confirmPrompt: false }, social: { triageSets: [set] } });
        scene._sceneType = 'inbox-triage';
        window.MinigameFramework.currentMinigame = scene;
        scene.init(); scene.start();
        for (const a of deleteRansom(scene.messages)) scene.answers.set(a.id, a);
        const r = scene._buildResult();
        scene.cleanup?.();
        return r;
    };
    const on = run(ca19);
    assert.equal(on.phishCaught, 3);
    assert.equal(on.answers.find((a) => a.id === 'e19_ransom_note').notCaught, true);
    const noFlag = run({ ...ca19, scoring: { ...ca19.scoring, headlineUsesCaughtVerdicts: false } });
    assert.equal(noFlag.phishCaught, 4);
    assert.equal(noFlag.answers.find((a) => a.id === 'e19_ransom_note').notCaught, undefined);
    const noMap = run({ ...ca19, outcome: { ...ca19.outcome, messageCaughtVerdicts: undefined } });
    assert.equal(noMap.phishCaught, 4);
});

test('live path: episode runner _rescoreDefend carries the map and the flag', async () => {
    const { EpisodeRunnerMinigame } = await mod('minigames/episode-runner/episode-runner-minigame.js');
    const { messages } = buildTriageMessages(ca19, { globals: {} });
    const kept = deleteRansom(messages);
    const rescore = (set) => EpisodeRunnerMinigame.prototype._rescoreDefend.call({ defendSet: set, globals: {}, _scoreAnswers: EpisodeRunnerMinigame.prototype._scoreAnswers, deps: { passPercent: () => 0 }, mailState: null, social: { triageSets: [set] } }, kept);
    const on = rescore(ca19);
    assert.equal(on.phishCaught, 3);
    assert.equal(on.answers.find((a) => a.id === 'e19_ransom_note').notCaught, true);
    assert.equal(rescore({ ...ca19, scoring: { ...ca19.scoring, headlineUsesCaughtVerdicts: false } }).phishCaught, 4);
    assert.equal(rescore({ ...ca19, outcome: { ...ca19.outcome, messageCaughtVerdicts: undefined } }).phishCaught, 4);
});

// m1: the kind-aware wording must be wired at both render sites (debrief and result grid). A push
// listed report-only, flag on, Deny answered: "denied without reporting", never "deleted".
test('render sites pass kindOfId: the debrief and the result grid say "denied" for a push', async () => {
    const mkPush = (set) => ({ ...set, messages: set.messages.map((m) => (m.id === 'e19_ransom_note' ? { ...m, kind: 'push' } : m)) });
    const pushSet = mkPush(ca19);
    const { messages } = buildTriageMessages(pushSet, { globals: {} });
    const answers = deleteRansom(messages);
    const text = summary(pushSet, resultFor(pushSet, answers));
    assert.match(text, /1 more was denied without reporting/);
    assert.doesNotMatch(text, /deleted without reporting/);

    const { InboxTriageMinigame } = await mod('minigames/inbox-triage/inbox-triage-minigame.js');
    const set = { ...pushSet, confirmPrompt: false, resultCopy: { ...(pushSet.resultCopy || {}), caughtBreakdown: true } };
    document.body.innerHTML = '';
    const container = document.createElement('div'); document.body.appendChild(container);
    const scene = new InboxTriageMinigame(container, { set, social: { triageSets: [set] } });
    scene._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = scene;
    scene.init(); scene.start();
    for (const a of deleteRansom(scene.messages)) scene.answers.set(a.id, a);
    scene._renderResult();
    const grid = container.querySelector('.tri-numbers [data-number="phishCaught"]')?.textContent || '';
    scene.cleanup?.();
    assert.match(grid, /1 more was denied without reporting/);
    assert.doesNotMatch(grid, /deleted without reporting/);
});
