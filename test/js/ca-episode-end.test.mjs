// X1: a Cyber Aware episode holds its success screen until the player has read the debrief and chosen
// "End the episode" (systems/ending-check.js, the hold in systems/episode-starter.js, the success
// screen's successScreenHolds). Non-CA missions (SAFETYNET, sis) are unchanged.
// Real sources run in jsdom. Run with: node --test test/js/ca-episode-end.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'ca-episode-end-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/ending-check.js', 'ui/success-screen.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'utils/desktop-app.js',
    'systems/episode-starter.js', 'minigames/episode-runner/episode-model.js', 'systems/global-writer.js',
    'minigames/landing-page-builder/landing-page-model.js', 'minigames/landing-page-builder/landing-page-render.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-scoring.js',
    'minigames/inbox-triage/triage-callback.js', 'minigames/inbox-triage/triage-flags.js', 'systems/phish-rules.js', 'utils/global-condition.js', 'utils/parse-literal.js',
    'minigames/episode-runner/role-swap.js', 'systems/awareness-measure.js', 'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'utils/escape-html.js', 'utils/author-html.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
window.gameState = { globalVariables: {} };

const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const E = await imp('systems/ending-check.js');
const S = await imp('ui/success-screen.js');
const ST = await imp('systems/episode-starter.js');   // installs its holds on window at import

const overlay = () => document.getElementById(E.ENDING_CHECK_ID);
const click = (id) => document.getElementById(id).click();
const tick = () => new Promise((r) => setTimeout(r, 0));
const syncDeps = () => ({ idleMs: 1000, pollMs: 250, schedule: (fn) => fn() });
const FULL = { id: 'ca_t', variant: 'defendOnly', stages: ['brief', 'defend', 'debrief'] };

function setup(ca, episode = FULL) {
    E._resetEndingCheck();
    S._resetSuccessScreen();
    window.gameState = { globalVariables: {} };
    window.breakEscapeConfig = ca ? { missionTitleStyle: 'ca' } : {};
    window.gameScenario = { social: { awarenessEpisode: episode } };
    window.MinigameFramework = { currentMinigame: null };
    window.player = { disableMovement: false };
}

test('the hold registers beside the step-away hold and applies only to a CA game with a debrief', () => {
    assert.ok(window.successScreenHolds.has(ST.CA_END_HOLD));
    assert.ok(window.successScreenHolds.has(ST.STEP_AWAY_HOLD));
    setup(true);
    assert.equal(S.successScreenHeld(), true);
    setup(true, { id: 'ca_chk', stages: ['check'] });
    assert.equal(S.successScreenHeld(), false, 'a check episode has no debrief to wait for');
    setup(true, { id: 'ca_brief', variant: 'brief', stages: ['brief'] });
    assert.equal(S.successScreenHeld(), false, 'a brief-only episode has no debrief');
    setup(false);
    assert.equal(S.successScreenHeld(), false, 'a non-CA game is never held');
});

test('non-CA: the debrief closing asks nothing and the success screen opens as before', async () => {
    setup(false);
    const out = await E.confirmCaEpisodeEnd();
    assert.equal(out, false);
    assert.equal(overlay(), null);
    assert.equal(E.hasHeldEnding(), false);
    S.showSuccessScreen({ title: 'Done' }, syncDeps());
    assert.ok(S.isSuccessScreenOpen());
});

test('CA: the success screen waits, the debrief closing asks with the CA copy, ending releases it', async () => {
    setup(true);
    S.showSuccessScreen({ title: 'Done' }, { idleMs: 1000, pollMs: 250, schedule: (fn) => { /* never ticks */ } });
    S._resetSuccessScreen();
    const asked = E.confirmCaEpisodeEnd();
    assert.ok(overlay(), 'the warning is up');
    assert.equal(document.querySelector('#ending-check-title').textContent, 'Episode complete');
    assert.match(overlay().textContent, /Look around and talk to anyone you like/);
    assert.equal(document.getElementById('ending-check-end').textContent, 'End the episode');
    assert.equal(document.getElementById('ending-check-keep').textContent, 'Keep looking around');
    assert.equal(overlay().querySelectorAll('li').length, 0, 'no optional-objective list');
    assert.equal(S.successScreenHeld(), true);
    click('ending-check-end');
    assert.equal(await asked, true);
    assert.equal(S.successScreenHeld(), false);
    S.showSuccessScreen({ title: 'Done' }, syncDeps());
    // a CA episode ends on its one conclusion screen, never the separate success screen
    assert.equal(S.isSuccessScreenOpen(), false, 'no separate success screen');
    assert.equal(document.querySelector('#ending-check-title').textContent, 'Done', 'the conclusion screen opens once released');
    assert.equal(document.getElementById('ca-episode-return').textContent, 'Return to episodes');
});

test('CA: keep looking around leaves the hold on and a panel button that ends the episode', async () => {
    setup(true);
    const asked = E.confirmCaEpisodeEnd();
    click('ending-check-keep');
    assert.equal(await asked, false);
    assert.equal(S.successScreenHeld(), true, 'still held');
    assert.equal(E.hasHeldEnding(), true);
    assert.equal(E.heldEndingLabel(), 'End the episode');
    // a second close does not ask again while the button is there
    assert.equal(await E.confirmCaEpisodeEnd(), false);
    assert.equal(overlay(), null);
    // the objectives listener must not end it by itself (no optional objective is open)
    window.objectivesManager = { aims: [], addListener() {}, notifyListeners() {} };
    E.endHeldEnding();
    assert.equal(S.successScreenHeld(), false);
    assert.equal(E.hasHeldEnding(), false);
    assert.equal(window.gameState.globalVariables.__ca_episode_ended, true);
});

test('CA: a reload after the debrief closed brings the panel button back; after ending it stays ended', async () => {
    setup(true);
    const asked = E.confirmCaEpisodeEnd();
    click('ending-check-keep');
    await asked;
    const saved = { ...window.gameState.globalVariables };
    E._resetEndingCheck();                       // the page reloads: memory gone
    window.gameState = { globalVariables: { ...saved } };
    assert.equal(E.hasHeldEnding(), false);
    assert.equal(E.restoreCaEpisodeHold(), true);
    assert.equal(E.hasHeldEnding(), true);
    E.endHeldEnding();
    E._resetEndingCheck();
    window.gameState = { globalVariables: { __ca_episode_ended: true } };
    assert.equal(E.restoreCaEpisodeHold(), false);
    assert.equal(E.caEpisodeHeld(), false);
});

test('endingCheck:false does not switch the CA question off, and Esc means keep looking around', async () => {
    setup(true);
    window.breakEscapeConfig.endingCheck = false;
    const asked = E.confirmCaEpisodeEnd();
    assert.ok(overlay());
    window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.equal(await asked, false);
    assert.equal(E.hasHeldEnding(), true);
});

test('non-CA: the optional-objective warning and its panel label are unchanged', () => {
    setup(false);
    assert.equal(E.PANEL_BUTTON_LABEL, 'End the mission');
    assert.equal(E.HEADING, 'Before the mission ends');
    E.holdEnding(() => {}, { reason: 'aim' });
    assert.equal(E.heldEndingLabel(), 'End the mission');
    assert.equal(S.successScreenHeld(), false);
});

test('CA: keep looking around raises one pointer toast back to the kiosk and the panel button', async () => {
    setup(true);
    const toasts = [];
    window.gameAlert = (...a) => { toasts.push(a); };
    const asked = E.confirmCaEpisodeEnd(syncDeps());
    await tick();
    click('ending-check-keep');
    assert.equal(await asked, false);
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0][0], E.CA_KEEP_HINT);
    assert.match(toasts[0][0], /kiosk/);
    assert.deepEqual(toasts[0][4], { whole: true });
    // ending the episode raises no pointer
    setup(true);
    toasts.length = 0;
    E.noteCaConcluded({});   // concluded: End opens the screen and says nothing more
    const ended = E.confirmCaEpisodeEnd(syncDeps());
    await tick();
    click('ending-check-end');
    assert.equal(await ended, true);
    assert.equal(toasts.length, 0);
    delete window.gameAlert;
});

test('CA: the keep-looking pointer is not repeated on a re-ask, and not raised when the overlay vanishes', async () => {
    setup(true);
    const toasts = [];
    window.gameAlert = (...a) => { toasts.push(a); };
    let asked = E.confirmCaEpisodeEnd(syncDeps());
    await tick();
    click('ending-check-keep');
    await asked;
    assert.equal(toasts.length, 1, 'first Keep: one pointer');
    asked = E.confirmCaEpisodeEnd({ ...syncDeps(), reask: true });
    await tick();
    click('ending-check-keep');
    assert.equal(await asked, false);
    assert.equal(toasts.length, 1, 'a re-ask Keep raises no second pointer');
    // an overlay removed by other code is answered Keep without a pointer
    setup(true);
    toasts.length = 0;
    const gone = E.confirmCaEpisodeEnd(syncDeps());
    await tick();
    overlay().remove();
    assert.equal(E.endingIsAsking(), false);
    assert.equal(await gone, false);
    assert.equal(toasts.length, 0);
    delete window.gameAlert;
});
