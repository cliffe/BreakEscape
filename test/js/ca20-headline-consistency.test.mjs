// CA20 R2 M1 and R3 M1: the result screen (scoreTriage), the end card (episodeEndRecap) and the reopened result
// (readStoredResult) must show the same headline. The starter saves the scorer's band key once beside the
// percent (<prefix>band), and the two readers prefer it, so a round capped below the top band (tells never named)
// reads the same on all three. With choice bands on, a trusted page trap scores below the top band outright. An older save without the key falls back to the
// band for the percent.
// Uses the sets authored in ca20, ca20_defend (rendered from their ERB) and e20/defend.json.
// Run with: node --test test/js/ca20-headline-consistency.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
    'utils/display-dashes.js', 'ui/modal-stack.js'], 'ca20-headline');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug', 'error'].forEach((k) => { console[k] = () => {}; });
const { scoreTriage, bandFor } = await imp('minigames/inbox-triage/triage-scoring.js');
const ST = await imp('systems/episode-starter.js');
const TS = await imp('systems/triage-starter.js');
const M = await imp('minigames/episode-runner/episode-model.js');
const { foldedHeadline } = await imp('minigames/episode-runner/episode-runner-minigame.js');

// Each source's defend set and episode, as the game loads them.
function sourceOf(name) {
    if (name === 'e20_defend') {
        const d = JSON.parse(readFileSync(join(root, 'planning_notes/phishing_and_social_engineering/awareness/e20/defend.json'), 'utf8'));
        // The fragment's episode takes its id from ca20, the mission it is applied into (apply_training_room.py)
        return { sets: d.triageSets, episode: { ...d.awarenessEpisode, id: 'e20_remote_and_mobile_working' } };
    }
    const dir = name === 'ca20' ? 'ca20_remote_and_mobile_working' : 'ca20_remote_and_mobile_working_defend';
    const { scenario, error } = renderScenario(dir);
    if (error) throw new Error(`${dir}: ${error}`);
    return { sets: scenario.social.triageSets, episode: scenario.social.awarenessEpisode };
}
const SOURCES = ['ca20', 'ca20_defend', 'e20_defend'].map((name) => {
    const { sets, episode } = sourceOf(name);
    const set = sets.find((s) => s.id === episode.defend.setId);
    return { name, set, episode };
});
const TRAPS = ['e20_wifi_eviltwin', 'e20_wifi_page_fake'];
// Each trap trusted with its tells ticked: Trust on a phish earns no choice mark; the page trap is also critical
const TRUSTED = { e20_wifi_eviltwin: { percent: 83, critical: 0 }, e20_wifi_page_fake: { percent: 68, critical: 1 } };

// The real set's answers: every phish reported with its tells, every real item trusted, except `trusted`
// (trusted with its tells ticked) and the [messageId, tell] pairs in `untold` (left unticked).
function answersFor(set, { trusted = null, untold = [] } = {}) {
    return set.messages.map((m) => {
        if (m.id === trusted) return { id: m.id, verdict: 'trust', flags: [...m.truth.flags] };
        const ticked = m.truth.flags.filter((f) => !untold.some(([id, tell]) => id === m.id && tell === f));
        if (m.truth.isPhish) return { id: m.id, verdict: 'report', flags: ticked };
        return { id: m.id, verdict: 'trust', flags: ['none'] };
    });
}
const score = (set, answers) => scoreTriage({
    messages: set.messages, answers, profile: set.scoringProfile, bands: set.bands, passPercent: set.outcome?.passPercent,
    scoring: set.scoring, caughtVerdicts: set.outcome?.messageCaughtVerdicts });
const sortedBands = (set) => [...set.bands].sort((a, b) => b.min - a.min);

// The live save path: persistTriageResult writes the round's globals through the shared writer.
async function saveRound(set, episode, result, globals = {}) {
    window.gameState = { globalVariables: globals };
    const prefix = TS.resolvePrefix(set, 'defend');
    assert.equal(prefix, M.defendPrefix(episode.id), 'the defend set saves under the episode defend prefix');
    const out = await TS.persistTriageResult(result, { set, stage: 'defend', prefix }, {
        globals, stateSync: { syncConfirmed: async () => true }, objectives: null, emit: () => {}, emitGlobals: () => {} });
    assert.equal(out.confirmed, true);
    // The episode runner's record of the round (defendSummary keeps percent, reportRate and verifyCount)
    globals[M.stateKey(episode.id)] = { stage: 'debrief', done: ['brief', 'defend'],
        defend: { percent: result.percent, reportRate: result.reportRate, verifyCount: result.verifyCount ?? 0 } };
    return { globals, prefix };
}
function endCard(set, episode, globals) {
    return ST.episodeEndRecap({
        gameScenario: { social: { awarenessEpisode: episode, triageSets: [set] } },
        breakEscapeConfig: {}, gameState: { globalVariables: globals } });
}

for (const { name, set, episode } of SOURCES) {
    const [top, middle] = sortedBands(set);

    for (const trap of TRAPS) {
        test(`${name}: ${trap} trusted with its tell ticked stays below the top band: result screen, end card and reopen agree`, async () => {
            const r = score(set, answersFor(set, { trusted: trap }));
            const { percent, critical } = TRUSTED[trap];
            assert.equal(r.percent, percent);
            assert.equal(r.phishCaught, r.phishTotal - 1);
            assert.equal(r.criticalMisses.length, critical);
            assert.equal(r.headline, middle.headline, 'a trusted trap cannot reach the top band');
            assert.equal(r.bandKey, String(middle.min));
            const { globals, prefix } = await saveRound(set, episode, r);
            assert.equal(globals[`${prefix}band`], `${percent}:${middle.min}`, 'one short string beside the percent');
            assert.equal(globals[`${prefix}percent`], percent);
            assert.equal(endCard(set, episode, globals).headline, r.headline, 'end card');
            assert.equal(TS.readStoredResult(set, prefix, globals).headline, r.headline, 'reopened result');
            assert.doesNotMatch(endCard(set, episode, globals).headline, /Every trap caught/);
            // The debrief's folded headline (foldedHeadline, episode-runner-minigame.js), given the stored result
            // with no live headline, as a reload does: the defend prefix the scenario uses, the saved band key.
            const stored = TS.readStoredResult(set, prefix, globals);
            assert.equal(foldedHeadline({ percent: stored.percent }, set, globals, M.defendPrefix(episode.id)), r.headline, 'folded debrief headline');
            assert.equal(foldedHeadline({ percent: 90 }, set, {}, M.defendPrefix(episode.id)), top.headline, 'no saved key: the band for the percent');
        });
    }

    test(`${name}: top band capped by tells never named (every trap caught): all three readers show zeroCapHeadline`, async () => {
        // The evil twin's one tell and the lost-device lure's main tell unticked: 91%, two skills never named
        const r = score(set, answersFor(set, { untold: [['e20_wifi_eviltwin', 'lookalike_network'], ['e20_lost_device_fake', 'found_device_lure']] }));
        assert.equal(r.percent, 91);
        assert.equal(r.phishCaught, r.phishTotal);
        assert.equal(r.headline, top.zeroCapHeadline);
        assert.equal(r.bandKey, `${top.min}z`);
        const { globals, prefix } = await saveRound(set, episode, r);
        assert.equal(endCard(set, episode, globals).headline, r.headline);
        assert.equal(TS.readStoredResult(set, prefix, globals).headline, r.headline);
    });

    test(`${name}: an uncapped top band reads the praise line on all three, and the nudge stays the zeroCap line only`, async () => {
        const r = score(set, answersFor(set));
        assert.equal(r.percent, 100);
        assert.equal(r.headline, 'Every trap caught: well done');
        assert.equal(top.zeroCapHeadline, 'Every trap caught: check you can name what gave each one away');
        const { globals, prefix } = await saveRound(set, episode, r);
        assert.equal(globals[`${prefix}band`], `100:${top.min}`);
        assert.equal(endCard(set, episode, globals).headline, r.headline);
        assert.equal(TS.readStoredResult(set, prefix, globals).headline, r.headline);
    });

    test(`${name}: best round 100 kept, a lower retry (trusted trap, 83%): the end card shows the stored band`, async () => {
        const best = score(set, answersFor(set));
        const retry = score(set, answersFor(set, { trusted: TRAPS[0] }));
        assert.equal(best.percent, 100);
        assert.equal(retry.percent, 83);
        const { globals, prefix } = await saveRound(set, episode, best);
        await saveRound(set, episode, retry, globals);
        assert.equal(globals[`${prefix}percent`], 100, 'the best round is kept');
        assert.equal(globals[`${prefix}band`], `100:${top.min}`, 'its band key stays');
        assert.equal(globals[M.stateKey(episode.id)].defend.percent, 83, 'the episode state holds the latest round');
        const card = endCard(set, episode, globals);
        assert.equal(card.headline, best.headline, 'the stored band, not bandFor on the latest percent');
        assert.notEqual(card.headline, retry.headline);
        assert.equal(card.percent, 100);
        assert.equal(TS.readStoredResult(set, prefix, globals).headline, best.headline);
    });

    test(`${name}: best round 91 capped to the nudge line, a lower retry (68, trusted page trap): the end card keeps the nudge line`, async () => {
        const best = score(set, answersFor(set, { untold: [['e20_wifi_eviltwin', 'lookalike_network'], ['e20_lost_device_fake', 'found_device_lure']] }));
        const retry = score(set, answersFor(set, { trusted: TRAPS[1] }));
        assert.equal(best.percent, 91);
        assert.equal(retry.percent, 68);
        assert.equal(best.headline, top.zeroCapHeadline);
        const { globals } = await saveRound(set, episode, best);
        await saveRound(set, episode, retry, globals);
        assert.notEqual(bandFor(68, set.bands).headline, best.headline, 'the fallback would give a different headline');
        const card = endCard(set, episode, globals);
        assert.equal(card.headline, best.headline);
        assert.equal(card.percent, 91);
    });

    test(`${name}: best round 91 capped, then a 68 retry: the folded debrief headline keeps the stored band`, async () => {
        const best = score(set, answersFor(set, { untold: [['e20_wifi_eviltwin', 'lookalike_network'], ['e20_lost_device_fake', 'found_device_lure']] }));
        const retry = score(set, answersFor(set, { trusted: TRAPS[1] }));
        const { globals } = await saveRound(set, episode, best);
        await saveRound(set, episode, retry, globals);
        const prefix = M.defendPrefix(episode.id);
        assert.notEqual(bandFor(90, set.bands).headline, best.headline);
        assert.equal(foldedHeadline({ percent: 68 }, set, globals, prefix), best.headline, 'the latest round percent, the kept band');
        assert.equal(foldedHeadline({ percent: 91 }, set, globals, prefix), best.headline);
        assert.equal(foldedHeadline({ percent: 90 }, set, {}, prefix), top.headline, 'no saved percent: the result percent');
    });

    test(`${name}: an older save with no band key falls back to the band for the percent`, () => {
        const prefix = M.defendPrefix(episode.id);
        for (const percent of [100, 90, 72, 30]) {
            const globals = { [`${prefix}percent`]: percent, [`${prefix}reportRate`]: 1, [`${prefix}complete`]: true,
                [M.stateKey(episode.id)]: { stage: 'debrief', done: ['brief', 'defend'], defend: { percent, reportRate: 1, verifyCount: 0 } } };
            const expected = bandFor(percent, set.bands).headline;
            assert.equal(endCard(set, episode, globals).headline, expected, `end card at ${percent}`);
            assert.equal(TS.readStoredResult(set, prefix, globals).headline, expected, `reopen at ${percent}`);
        }
    });

    test(`${name}: a band key saved with another percent, or one naming no band, is ignored`, () => {
        const prefix = M.defendPrefix(episode.id);
        const base = (band, percent = 90) => ({ [`${prefix}percent`]: percent, [`${prefix}reportRate`]: 1, [`${prefix}complete`]: true,
            [`${prefix}band`]: band, [M.stateKey(episode.id)]: { stage: 'debrief', done: ['brief', 'defend'], defend: { percent, reportRate: 1, verifyCount: 0 } } });
        for (const band of [`93:${middle.min}`, '90:77', '90:', ':60', '90', 90, { min: 60 }, `90:${middle.min}z`]) {
            const globals = base(band);
            assert.equal(endCard(set, episode, globals).headline, top.headline, `end card, key ${JSON.stringify(band)}`);
            assert.equal(TS.readStoredResult(set, prefix, globals).headline, top.headline, `reopen, key ${JSON.stringify(band)}`);
        }
    });
}

test('the trio case (3 of 3 caught, no tells, about 80%) agrees on all three readers through the save', async () => {
    const { set, episode } = SOURCES[0];
    const trio = ['p1', 'p2', 'p3', 'g1', 'g2', 'g3'].map((id) => ({
        id, truth: id[0] === 'p' ? { isPhish: true, flags: ['senderTrust', 'linkCredible'] } : { isPhish: false, flags: [] } }));
    const answers = trio.map((m) => ({ id: m.id, verdict: m.truth.isPhish ? 'report' : 'trust', flags: m.truth.isPhish ? [] : ['none'] }));
    const r = scoreTriage({ messages: trio, answers, profile: 'awareness', bands: set.bands });
    assert.ok(r.percent >= 60 && r.percent < 85, `percent ${r.percent}`);
    const { globals, prefix } = await saveRound(set, episode, r);
    assert.equal(endCard(set, episode, globals).headline, r.headline);
    assert.equal(TS.readStoredResult(set, prefix, globals).headline, r.headline);
    assert.doesNotMatch(r.headline, /slipped past/);
});
