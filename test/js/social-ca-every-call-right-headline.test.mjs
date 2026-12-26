// The headline when every call was right but some kinds of sign were never ticked: "Every call right, but
// some signs weren't picked out", saved as "<percent>:85z". It must read the same on the result screen, the
// end card and a reopened result, change no percent or pass, and leave rounds saved as "<percent>:60" alone.
// Uses the shipped sets: a check, the annual refresher and every other set on the default headlines.
// Run with: node test/js/social-ca-every-call-right-headline.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { copyJs, EPISODE_STARTER_DEPS } from './helpers/ca-s1-harness.mjs';
import { renderScenario } from './helpers/mapping-sim.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const imp = copyJs([...EPISODE_STARTER_DEPS, 'systems/triage-starter.js', 'minigames/episode-runner/episode-runner-minigame.js',
    'minigames/pretext-prep/pretext-hint.js', 'minigames/helpers/step-stepper.js', 'utils/scroll-cue.js', 'minigames/episode-runner/step-strip.js',
    'minigames/episode-runner/flip-view.js', 'minigames/episode-runner/debrief-view.js', 'ui/influence-bar.js', 'systems/social-influence.js',
    'minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'utils/parse-literal.js', 'utils/global-condition.js', 'ui/modal-stack.js',
    'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-result.js', 'minigames/inbox-triage/triage-messages.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js',
    'minigames/inbox-triage/triage-comparison.js', 'minigames/inbox-triage/header-panel.js', 'minigames/mail-client/mail-reader.js',
    'minigames/mail-client/mail-data.js', 'systems/phish-rules.js', 'systems/global-writer.js'], 'ca-every-call-right');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
window.gameState = { globalVariables: {} };
const { scoreTriage, bandsFor, savedHeadlineMatches } = await imp('minigames/inbox-triage/triage-scoring.js');
const ST = await imp('systems/episode-starter.js');
const TS = await imp('systems/triage-starter.js');
const M = await imp('minigames/episode-runner/episode-model.js');
const { foldedHeadline } = await imp('minigames/episode-runner/episode-runner-minigame.js');
const { InboxTriageMinigame } = await imp('minigames/inbox-triage/inbox-triage-minigame.js');

const NEW = "Every call right, but some signs weren't picked out";
const OLD = 'Getting there: a few answers to look at again';

const load = (name) => {
    const { scenario, error } = renderScenario(name);
    if (error) throw new Error(`${name}: ${error}`);
    return { sets: scenario.social?.triageSets || [], episode: scenario.social?.awarenessEpisode };
};
const score = (set, answers) => scoreTriage({
    messages: set.messages, answers, profile: set.scoringProfile, bands: set.bands, passPercent: set.outcome?.passPercent,
    scoring: set.scoring, caughtVerdicts: set.outcome?.messageCaughtVerdicts });

// The best answer to one message, whatever its kind, found by asking the scorer.
const VERDICTS = ['report', 'trust', 'verify', 'delete', 'deny_report', 'deny', 'approve', 'refuse', 'comply', 'callback', 'ring_back'];
function best(set, m) {
    const own = Array.isArray(m.choices) ? m.choices.map((c) => c.id) : [];
    const ticks = m.truth?.isPhish ? [...(m.truth.flags || [])] : [];
    for (const verdict of [...own, ...VERDICTS]) {
        const a = { id: m.id, verdict, flags: ticks };
        const r = scoreTriage({ messages: [m], answers: [a], profile: set.scoringProfile, scoring: set.scoring });
        if (r.perMessage[0]?.answered && r.perMessage[0]?.handledRight) return a;
    }
    throw new Error(`${set.id}: no best answer found for ${m.id}`);
}
const allRight = (set) => set.messages.map((m) => best(set, m));

// Every call right, with the fewest signs unticked that lose the top band. Null when the set can't show it.
function untickedRound(set) {
    const full = allRight(set);
    const tells = [...new Set(full.flatMap((a) => a.flags))];
    for (let i = 0; i < tells.length; i++) {
        for (let j = i; j < tells.length; j++) {
            const answers = full.map((a) => ({ ...a, flags: a.flags.filter((f) => f !== tells[i] && f !== tells[j]) }));
            const r = score(set, answers);
            if (r.percent >= 85 && r.bandKey !== '85') return { answers, r };
        }
    }
    return null;
}

async function save(set, prefix, stage, result, globals = {}) {
    window.gameState = { globalVariables: globals };
    const out = await TS.persistTriageResult(result, { set, stage, prefix }, {
        globals, stateSync: { syncConfirmed: async () => true }, objectives: null, emit: () => {}, emitGlobals: () => {} });
    assert.equal(out.confirmed, true);
    return globals;
}

let open = null;
function reopen(set, stored, answers) {
    open?.cleanup();
    document.body.innerHTML = '';
    const box = document.createElement('div');
    document.body.appendChild(box);
    open = new InboxTriageMinigame(box, { set, social: { triageSets: [set] }, readOnly: true, storedResult: stored, storedAnswers: answers });
    open._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = open;
    open.init();
    open.start();
    return open;
}
const title = (s) => s.container.querySelector('.tri-result-title')?.textContent || document.querySelector('.tri-result-title')?.textContent;

const check = load('ca_pre_general_v2_ab').sets[0];
const annual = load('ca_annual_2027_defend');

for (const { name, set, stage } of [
    { name: 'general check', set: check, stage: 'pre' },
    { name: 'annual refresher', set: annual.sets.find((s) => s.id === annual.episode.defend.setId), stage: 'defend' }]) {
    const prefix = stage === 'pre' ? 'triage_pre_' : M.defendPrefix(annual.episode.id);
    const round = untickedRound(set);

    test(`${name}: every call right with signs unticked says so, and moves no mark`, async () => {
        assert.ok(round, 'the set can show the case');
        assert.equal(round.r.headline, NEW);
        assert.equal(round.r.bandKey, '85z');
        const withoutLine = { ...set, bands: bandsFor(set.bands, set.scoringProfile).map(({ everyCallRightHeadline, ...b }) => b) };
        const before = score(withoutLine, round.answers);
        assert.equal(before.headline, OLD);
        assert.equal(before.bandKey, '60');
        for (const k of ['percent', 'pass', 'reportRate', 'phishCaught', 'phishTotal']) assert.deepEqual(round.r[k], before[k], k);
        assert.deepEqual(round.r.perMessage, before.perMessage);
        assert.deepEqual(round.r.zeroSkills, before.zeroSkills);
    });

    test(`${name}: result, saved value and reopened result show the same words, with the choices kept`, async () => {
        const globals = await save(set, prefix, stage, round.r);
        assert.equal(globals[`${prefix}band`], `${round.r.percent}:85z`);
        assert.equal(globals[`${prefix}percent`], round.r.percent);
        const stored = TS.readStoredResult(set, prefix, globals);
        assert.equal(stored.headline, NEW);
        assert.equal(stored.percent, round.r.percent);
        const s = reopen(set, stored, round.answers);
        assert.equal(title(s), NEW);
        assert.equal(s.answers.size, set.messages.length, 'the kept choices are used');
    });

    test(`${name}: a round saved as 60 before this keeps its old words and its choices`, async () => {
        const globals = await save(set, prefix, stage, { ...round.r, bandKey: '60' });
        const stored = TS.readStoredResult(set, prefix, globals);
        assert.equal(stored.headline, OLD);
        const s = reopen(set, stored, round.answers);
        assert.equal(title(s), OLD);
        assert.equal(s.answers.size, set.messages.length, 'the kept choices are used');
    });

    test(`${name}: every call right with a wrong tick as well still reads true`, () => {
        let seen = 0;
        const tells = [...new Set(set.messages.flatMap((m) => m.truth.flags || []))];
        set.messages.forEach((m, i) => {
            const tell = m.truth.isPhish && tells.find((f) => !(m.truth.flags || []).includes(f));
            if (!tell) return;
            const answers = round.answers.map((x, k) => (k === i ? { ...x, flags: [...x.flags, tell] } : x));
            const r = score(set, answers);
            if (r.percent < 85) return;
            seen += 1;
            assert.ok(r.perMessage.every((m) => m.handledRight));
            assert.ok(r.zeroSkills.length > 0, 'some signs were never picked out');
            assert.equal(r.headline, NEW);
        });
        assert.ok(seen > 0, 'at least one such round stays at 85 or over');
    });

    test(`${name}: one call short of the best keeps the old words`, () => {
        let seen = 0;
        round.answers.forEach((a, i) => {
            for (const verdict of VERDICTS) {
                const answers = round.answers.map((x, k) => (k === i ? { ...x, verdict } : x));
                let r;
                try { r = score(set, answers); } catch (e) { if (e instanceof RangeError) continue; throw e; }   // not offered in this set
                if (r.perMessage.every((m) => m.handledRight)) continue;
                assert.notEqual(r.headline, NEW, `${a.id} ${verdict}`);
                assert.notEqual(r.bandKey, '85z');
                if (r.percent >= 85) { seen += 1; assert.equal(r.headline, OLD); }
            }
        });
        assert.ok(seen > 0, 'at least one such round stays at 85 or over');
    });

    test(`${name}: an unanswered message keeps the old words`, () => {
        // Leave one item out, and one kind of sign (or two) unticked, so the round still reaches 85 capped.
        const full = allRight(set);
        const tells = [...new Set(full.flatMap((a) => a.flags))];
        let seen = 0;
        for (let i = 0; i < full.length; i++) {
            for (const x of tells) for (const y of tells) {
                const r = score(set, full.filter((_, k) => k !== i).map((a) => ({ ...a, flags: a.flags.filter((f) => f !== x && f !== y) })));
                assert.notEqual(r.headline, NEW);
                if (r.percent >= 85 && r.zeroSkills.length >= 2) { seen += 1; assert.equal(r.headline, OLD); }
            }
        }
        // The refresher is short enough that one missing answer always drops it under 85.
        if (stage === 'pre') assert.ok(seen > 0, 'at least one such round stays at 85 or over');
    });
}

test('annual refresher: the end card and the folded card show the saved words, new and old', async () => {
    const { episode, sets } = annual;
    const set = sets.find((s) => s.id === episode.defend.setId);
    const prefix = M.defendPrefix(episode.id);
    const { r } = untickedRound(set);
    for (const [key, words] of [['85z', NEW], ['60', OLD]]) {
        const globals = await save(set, prefix, 'defend', { ...r, bandKey: key });
        globals[M.stateKey(episode.id)] = { stage: 'debrief', done: ['brief', 'defend'], defend: { percent: r.percent, reportRate: r.reportRate, verifyCount: 0 } };
        const card = ST.episodeEndRecap({ gameScenario: { social: { awarenessEpisode: episode, triageSets: sets } },
            breakEscapeConfig: {}, gameState: { globalVariables: globals } });
        assert.equal(card.headline, words);
        if (card.percent !== null) assert.equal(card.percent, r.percent, 'the percent is the saved one, not the key');
        assert.equal(foldedHeadline({ percent: r.percent }, set, globals, prefix), words);
    }
});

test('an old save keeps its choices only when this round is the every-call-right one', () => {
    const bands = bandsFor(check.bands, check.scoringProfile);
    assert.equal(savedHeadlineMatches(OLD, NEW, '85z', bands), true);
    assert.equal(savedHeadlineMatches(NEW, NEW, '85z', bands), true);
    for (const [words, key] of [['Well done', '85'], ['Something else', '0'], [NEW, '85']]) {
        assert.equal(savedHeadlineMatches(OLD, words, key, bands), false, `${key} ${words}`);
    }
    assert.equal(savedHeadlineMatches('Something else', NEW, '85z', bands), false);
});

test('every shipped Cyber Aware set: the new words show only when every call was right, and authored headlines are untouched', () => {
    let shown = 0;
    let authored = 0;
    for (const name of readdirSync(join(root, 'scenarios')).filter((n) => /^ca(\d|_)/.test(n))) {
        for (const set of load(name).sets) {
            const round = untickedRound(set);
            if (!round) continue;
            if (Array.isArray(set.bands) && set.bands.length) { authored += 1; assert.notEqual(round.r.headline, NEW, set.id); continue; }
            shown += 1;
            assert.equal(round.r.headline, NEW, `${name} ${set.id}`);
        }
    }
    assert.ok(shown > 5 && authored > 0, `${shown} default sets, ${authored} authored`);
});

test.after(() => { open?.cleanup(); });
