// CA end card recap: a debrief episode's conclusion card shows the band headline, the score row (hidden when
// the host hides results) and one habit line (strings.endCardHabit, else strings.habitLine). Real sources in jsdom.
// Run with: node test/js/ca-end-recap.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { copyJs, EPISODE_STARTER_DEPS } from './helpers/ca-s1-harness.mjs';

const imp = copyJs(['systems/ending-check.js', 'ui/success-screen.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'utils/desktop-app.js', ...EPISODE_STARTER_DEPS], 'ca-end-recap');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug', 'error'].forEach((k) => { console[k] = () => {}; });
window.gameState = { globalVariables: {} };

const E = await imp('systems/ending-check.js');
const S = await imp('ui/success-screen.js');
const ST = await imp('systems/episode-starter.js');

const tick = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0)); };
const syncDeps = () => ({ idleMs: 1000, pollMs: 250, schedule: (fn) => fn() });
const SCREEN = { type: 'success', title: 'Shadow IT: finished', body: 'You found the stick.' };
const BANDS = [{ min: 80, headline: 'Sharp eyes.' }, { min: 0, headline: 'Keep practising.' }];
const episode = (extra = {}) => ({ id: 'ca_t', variant: 'defendOnly', stages: ['brief', 'defend', 'debrief'], defend: { setId: 'set1' },
    strings: {}, ...extra });
const stateWith = (percent) => ({ stage: 'debrief', done: ['brief', 'defend'], defend: { percent, reportRate: 50, verifyCount: 1 } });

function setup({ ep = episode(), pct = 87, awareness = null, social = {}, noState = false } = {}) {
    E._resetEndingCheck();
    S._resetSuccessScreen();
    E._setCaNavigate?.(() => {});
    window.gameState = { globalVariables: noState ? {} : { [ST.stateKeyFor?.(ep.id) ?? `episode_${ep.id}_state`]: stateWith(pct) } };
    window.breakEscapeConfig = { missionTitleStyle: 'ca', ...(awareness ? { awareness } : {}) };
    window.gameScenario = { social: { awarenessEpisode: ep, triageSets: [{ id: 'set1', bands: BANDS }], ...social } };
    window.MinigameFramework = { currentMinigame: null };
    window.player = { disableMovement: false };
    window.objectivesManager = { aims: [], listeners: [], addListener() {}, notifyListeners() {} };
    window.stateSync = { sync: async () => {} };
    window.episodeEndRecap = () => ST.episodeEndRecap(window);
    window.episodeHasDebrief = () => ST.episodeHasDebriefNow(window);
    window.gameAlert = () => {};
    window.modalDialogOpened = () => {};
    window.modalDialogClosed = () => {};
}
async function endCard() {
    E.noteCaConcluded?.({ ...SCREEN });
    const asked = E.confirmCaEpisodeEnd(); document.getElementById('ending-check-end').click(); await asked;
    await tick();
    return document.getElementById('ending-check-overlay');
}
const recapText = (o) => [...o.querySelectorAll('.ca-end-recap p')].map((p) => p.textContent);

test('the recap shows: band headline, the score row and the endCardHabit line', async () => {
    setup({ ep: episode({ strings: { endCardHabit: 'Check by phone.', habitLine: 'Old line.' } }) });
    const o = await endCard();
    assert.deepEqual(recapText(o), ['Sharp eyes.', 'How much you read right: 87%', 'Check by phone.']);
    assert.equal(o.querySelectorAll('.ending-check-intro').length, 0, 'the authored body stays out of a debrief episode');
    assert.equal(document.getElementById('ca-episode-return').textContent, 'Return to episodes');
});

test('showResult false hides the percentage, keeps the headline and habit', async () => {
    setup({ awareness: { showResult: false }, ep: episode({ strings: { habitLine: 'Pause first.' } }) });
    assert.deepEqual(recapText(await endCard()), ['Sharp eyes.', 'Pause first.']);
});

test('a facilitated episode hides the percentage', async () => {
    setup({ ep: episode({ facilitated: true }) });
    assert.deepEqual(recapText(await endCard()), ['Sharp eyes.']);
});

test('the score is the saved record only: low band, and no record means no recap (heading only)', async () => {
    setup({ pct: 40 });
    assert.deepEqual(recapText(await endCard()), ['Keep practising.', 'How much you read right: 40%']);
    setup({ noState: true });
    const o = await endCard();
    assert.equal(o.querySelector('.ca-end-recap'), null);
    assert.equal(o.querySelector('#ending-check-title').textContent, SCREEN.title);
});

test('habit fallback: endCardHabit, then habitLine, then nothing; no score record is written', async () => {
    setup({ ep: episode({ strings: { habitLine: 'Fallback.' } }) });
    assert.equal(recapText(await endCard()).at(-1), 'Fallback.');
    setup({});
    const episodeKeys = () => JSON.stringify(Object.entries(window.gameState.globalVariables).filter(([k]) => k.startsWith('episode_')));
    const before = episodeKeys();
    assert.equal(recapText(await endCard()).length, 2);
    assert.equal(episodeKeys(), before, 'the recap writes no episode or score record');
});

test('markup in a habit line is text', async () => {
    setup({ ep: episode({ strings: { endCardHabit: '<img src=x onerror=alert(1)>' } }) });
    const o = await endCard();
    assert.equal(o.querySelector('.ca-end-recap img'), null);
});

test('a no-debrief episode keeps its authored body and has no recap', async () => {
    setup({ ep: { id: 'ca_nd', variant: 'defendOnly', stages: ['brief', 'defend'], strings: { habitLine: 'x' } }, noState: true });
    E.noteCaConcluded?.({ ...SCREEN });
    E.showCaEnd({ ...SCREEN }, syncDeps());
    await tick();
    const o = document.getElementById('ending-check-overlay');
    assert.ok(o, 'the card opens');
    assert.equal(o.querySelector('.ca-end-recap'), null);
    assert.equal(o.querySelector('.ending-check-intro').textContent, SCREEN.body);
});

test('a reload replays the card with the same recap', async () => {
    setup({ ep: episode({ strings: { endCardHabit: 'Check by phone.' } }) });
    const first = recapText(await endCard());
    const saved = { ...window.gameState.globalVariables };
    E._resetEndingCheck();
    document.getElementById('ending-check-overlay')?.remove();
    window.gameState = { globalVariables: saved };
    E.noteCaConcluded?.({ ...SCREEN });
    E.showCaEnd({ ...SCREEN }, syncDeps());
    await tick();
    assert.deepEqual(recapText(document.getElementById('ending-check-overlay')), first);
});

test('a fault in the recap leaves today empty body', async () => {
    setup({});
    window.episodeEndRecap = () => { throw new Error('boom'); };
    const o = await endCard();
    assert.equal(o.querySelector('.ca-end-recap'), null);
    assert.equal(o.querySelectorAll('.ending-check-intro').length, 0);
});

test('a non-CA success screen draws as before', async () => {
    E._resetEndingCheck(); S._resetSuccessScreen();
    window.breakEscapeConfig = {};
    window.gameState = { globalVariables: {} };
    S.showSuccessScreen({ ...SCREEN }, syncDeps());
    await tick();
    assert.ok(document.getElementById('scenario-success-screen'));
    assert.equal(document.querySelector('.ca-end-recap'), null);
});

test('endCardResearch: shown after the habit line under a This week label, as text', async () => {
    setup({ ep: episode({ strings: { endCardHabit: 'Check by phone.', endCardResearch: 'your bank\'s callback number <b>x</b>' } }) });
    const o = await endCard();
    assert.deepEqual(recapText(o), ['Sharp eyes.', 'How much you read right: 87%', 'Check by phone.', 'This week: your bank\'s callback number <b>x</b>']);
    const p = o.querySelector('.ca-end-recap p.ca-end-recap-research');
    assert.ok(p);
    assert.equal(p.querySelector('b'), null, 'scenario text is never parsed as markup');
    assert.equal(p, o.querySelector('.ca-end-recap').lastElementChild);
});

test('no endCardResearch: no research element, recap unchanged', async () => {
    setup({ ep: episode({ strings: { endCardHabit: 'Check by phone.' } }) });
    const o = await endCard();
    assert.equal(o.querySelector('.ca-end-recap-research'), null);
    assert.deepEqual(recapText(o), ['Sharp eyes.', 'How much you read right: 87%', 'Check by phone.']);
});

test('episodeEndRecap: research with and without a defend percent', () => {
    setup({ ep: episode({ strings: { endCardResearch: ' Find your reporting address. ' } }) });
    assert.equal(ST.episodeEndRecap(window).research, 'Find your reporting address.');
    setup({ ep: episode({ strings: { endCardResearch: 'R' } }), noState: true });
    assert.deepEqual(ST.episodeEndRecap(window), { headline: '', percent: null, habit: '', research: 'R' });
    setup({ ep: episode({ strings: { endCardHabit: 'H' } }), noState: true });
    assert.deepEqual(ST.episodeEndRecap(window), { headline: '', percent: null, habit: 'H' });
    setup({ noState: true });
    assert.equal(ST.episodeEndRecap(window), null);
    setup({ ep: episode({ strings: { endCardHabit: 'H' } }) });
    assert.ok(!('research' in ST.episodeEndRecap(window)), 'key absent when the field is');
});

test('a no-debrief episode with a research cue keeps its body and shows habit + research, no score', async () => {
    setup({ ep: { id: 'ca_nd', variant: 'defendOnly', stages: ['brief', 'defend'], strings: { habitLine: 'Pause.', endCardResearch: 'Find the policy.' } }, noState: true });
    E.noteCaConcluded?.({ ...SCREEN });
    E.showCaEnd({ ...SCREEN }, syncDeps());
    await tick();
    const o = document.getElementById('ending-check-overlay');
    assert.deepEqual(recapText(o), ['Pause.', 'This week: Find the policy.']);
    assert.equal(o.querySelector('.ending-check-intro').textContent, SCREEN.body);
    assert.equal(o.querySelector('.ca-end-recap-score'), null);
});

test('endCardNext: shown last, under the research line, as text', async () => {
    setup({ ep: episode({ strings: { endCardHabit: 'Check by phone.', endCardResearch: 'R', endCardNext: 'Back in your course list: <i>other</i> tricks.' } }) });
    const o = await endCard();
    assert.deepEqual(recapText(o), ['Sharp eyes.', 'How much you read right: 87%', 'Check by phone.', 'This week: R', 'Back in your course list: <i>other</i> tricks.']);
    const p = o.querySelector('.ca-end-recap p.ca-end-recap-next');
    assert.ok(p);
    assert.equal(p.querySelector('i'), null, 'scenario text is never parsed as markup');
    assert.equal(p, o.querySelector('.ca-end-recap').lastElementChild);
});

test('endCardNext with no research line still draws, after the habit', async () => {
    setup({ ep: episode({ strings: { endCardHabit: 'H', endCardNext: 'N' } }) });
    assert.deepEqual(recapText(await endCard()), ['Sharp eyes.', 'How much you read right: 87%', 'H', 'N']);
});

test('no endCardNext: no next element and the recap shape is unchanged', async () => {
    setup({ ep: episode({ strings: { endCardHabit: 'H', endCardResearch: 'R' } }) });
    const o = await endCard();
    assert.equal(o.querySelector('.ca-end-recap-next'), null);
    assert.ok(!('next' in ST.episodeEndRecap(window)));
});

test('episodeEndRecap: next with and without a defend percent, trimmed; blank is absent', () => {
    setup({ ep: episode({ strings: { endCardHabit: 'H', endCardNext: '  Go on.  ' } }) });
    assert.equal(ST.episodeEndRecap(window).next, 'Go on.');
    setup({ ep: episode({ strings: { endCardHabit: 'H', endCardNext: 'N' } }), noState: true });
    assert.deepEqual(ST.episodeEndRecap(window), { headline: '', percent: null, habit: 'H', next: 'N' });
    setup({ ep: episode({ strings: { endCardHabit: 'H', endCardNext: '   ' } }) });
    assert.ok(!('next' in ST.episodeEndRecap(window)));
});

test('a no-debrief episode (ca00) never shows next, even when set', async () => {
    setup({ ep: { id: 'ca_nd', variant: 'defendOnly', stages: ['brief', 'defend'], strings: { habitLine: 'Pause.', endCardResearch: 'Find the policy.', endCardNext: 'Go on.' } }, noState: true });
    E.noteCaConcluded?.({ ...SCREEN });
    E.showCaEnd({ ...SCREEN }, syncDeps());
    await tick();
    const o = document.getElementById('ending-check-overlay');
    assert.deepEqual(recapText(o), ['Pause.', 'This week: Find the policy.']);
    assert.equal(o.querySelector('.ca-end-recap-next'), null);
});
