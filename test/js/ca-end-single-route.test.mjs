// CA shared pass, S1 item A: a Cyber Aware episode ends on ONE conclusion screen, opened only once the server has
// concluded the episode, by every route (question End, panel button, re-ask, reload restore, ca04's kiosk
// button). Real sources run in jsdom; the navigate seam and stateSync.sync are stubbed.
// Every test names the step that fails on main (BE_JS_ROOT=<main checkout>/public/break_escape/js runs it there).
// Run with: node test/js/ca-end-single-route.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { copyJs, fakeClock, EPISODE_STARTER_DEPS, repoRoot } from './helpers/ca-s1-harness.mjs';

const imp = copyJs(['systems/ending-check.js', 'ui/success-screen.js', 'utils/display-dashes.js', 'utils/aim-closed-by-skip.js', 'utils/desktop-app.js', ...EPISODE_STARTER_DEPS], 'ca-end-single');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug', 'error'].forEach((k) => { console[k] = () => {}; });
window.gameState = { globalVariables: {} };

const E = await imp('systems/ending-check.js');
const S = await imp('ui/success-screen.js');
await imp('systems/episode-starter.js');   // installs the holds and window.episodeHasDebrief

const OVERLAY = '#ending-check-overlay';
const overlays = () => document.querySelectorAll(OVERLAY).length;
const overlay = () => document.querySelector(OVERLAY);
// The conclusion screen ignores presses for its first 1.5 s: a click here comes after that, tapNow does not wait.
const realNow = Date.now; let later = 0;
Date.now = () => realNow() + later;
const tapNow = (id) => document.getElementById(id).click();
const click = (id) => { later += 2000; tapNow(id); };
const tick = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0)); };
const syncDeps = () => ({ idleMs: 1000, pollMs: 250, schedule: (fn) => fn() });
const FULL = { id: 'ca_t', variant: 'defendOnly', stages: ['brief', 'defend', 'debrief'] };
const NO_DEBRIEF = { id: 'ca_nd', variant: 'defendOnly', stages: ['brief', 'defend'] };
const SCREEN = { type: 'success', title: 'Shadow IT: finished', body: 'You found the stick.' };

let nav = 0; let alerts = []; let opened = 0; let closed = 0;
function setup(ca = true, episode = FULL, manager = null) {
    E._resetEndingCheck();
    S._resetSuccessScreen();
    nav = 0; alerts = []; opened = 0; closed = 0;
    E._setCaNavigate?.(() => { nav += 1; });   // optional: main has no seam, so its failures stay behavioural
    window.gameState = { globalVariables: {} };
    window.breakEscapeConfig = ca ? { missionTitleStyle: 'ca' } : {};
    window.gameScenario = { social: { awarenessEpisode: episode } };
    window.MinigameFramework = { currentMinigame: null };
    window.player = { disableMovement: false };
    window.objectivesManager = manager;
    window.stateSync = { sync: async () => {} };
    window.gameAlert = (...a) => alerts.push(a);
    window.modalDialogOpened = () => { opened += 1; };
    window.modalDialogClosed = () => { closed += 1; };
}
// A manager stub whose listeners run inline, as objectives-manager.js does
function manager(aims = []) {
    const m = { aims, listeners: [], addListener(f) { m.listeners.push(f); }, notifyListeners() { m.listeners.forEach((f) => f()); } };
    return m;
}
const concluded = () => E.noteCaConcluded?.({ ...SCREEN });

function assertConclusionScreen(msg) {
    assert.equal(overlays(), 1, `${msg}: exactly one overlay`);
    assert.equal(document.querySelector('#ending-check-title').textContent, SCREEN.title, `${msg}: the conclusion heading`);
    assert.equal(document.getElementById('ca-episode-return').textContent, 'Return to episodes', msg);
    assert.equal(document.getElementById('scenario-success-screen'), null, `${msg}: no separate success screen`);
}

// ── every route ends on the one screen. FAILS on main: the success screen opens (step 4 of the fix: endCaEpisode) ──
const ROUTES = {
    'question End': async () => { const asked = E.confirmCaEpisodeEnd(); click('ending-check-end'); await asked; },
    'Keep, then the panel button (endHeld)': async () => { const asked = E.confirmCaEpisodeEnd(); click('ending-check-keep'); await asked; E.endHeldEnding(); },
    'Keep, then the re-ask End': async () => {
        const asked = E.confirmCaEpisodeEnd(); click('ending-check-keep'); await asked;
        const again = E.confirmCaEpisodeEnd({ reask: true }); click('ending-check-end'); await again;
    },
    'reload restore, then the panel button': async () => {
        const asked = E.confirmCaEpisodeEnd(); click('ending-check-keep'); await asked;
        const saved = { ...window.gameState.globalVariables };
        E._resetEndingCheck();                                  // the page reloads
        window.gameState = { globalVariables: saved };
        concluded();
        assert.equal(E.restoreCaEpisodeHold(), true);
        E.endHeldEnding();
    },
    "ca04's kiosk button (window.endingCheck.endHeld)": async () => {
        const asked = E.confirmCaEpisodeEnd(); click('ending-check-keep'); await asked;
        assert.equal(window.endingCheck.hasHeld(), true);
        window.endingCheck.endHeld();
    }
};
for (const [name, route] of Object.entries(ROUTES)) {
    test(`route: ${name} opens the conclusion screen once, never the success screen`, async () => {
        setup(true, FULL, manager());
        concluded();
        await route();
        assertConclusionScreen(name);
        assert.equal(window.gameState.globalVariables.__ca_episode_ended, true);
        // the server's own conclusion arrives afterwards (success-screen poll): nothing opens twice
        S.showSuccessScreen({ ...SCREEN }, syncDeps());
        await tick();
        assertConclusionScreen(`${name} after showSuccessScreen`);
    });
}

// ── X holds a CA_DONE hold that nothing auto-ends. FAILS with isCaReason removed from the watcher/confirm guards ──
test('X on the conclusion screen: the hold stays, nothing navigates or writes the confirm list; a non-CA hold still auto-ends', async () => {
    const m = manager([]);                                       // zero optional tasks
    setup(true, FULL, m);
    concluded();
    const asked = E.confirmCaEpisodeEnd(); click('ending-check-end'); await asked;
    click('ending-check-close');
    assert.equal(overlays(), 0);
    assert.equal(E.hasHeldEnding(), true, 'the way out is held');
    assert.equal(window.endingCheck.heldReason(), 'ca-episode-done');
    assert.equal(nav, 0);
    assert.equal(window.gameState.globalVariables.__ending_confirmed, undefined, 'no confirm list for a CA hold');
    m.notifyListeners(); await tick();
    assert.equal(E.hasHeldEnding(), true, 'a listener run does not end it');
    m.aims.push({ aimId: 'a', status: 'active', tasks: [{ taskId: 't', title: 'T', status: 'active', optional: true }] });
    m.notifyListeners();
    m.aims[0].tasks[0].status = 'completed';                    // the last optional task is finished later
    m.notifyListeners(); await tick();
    assert.equal(nav, 0, 'finishing an optional task does not navigate');
    assert.equal(E.hasHeldEnding(), true);

    // the same stub, a non-CA hold: ends by itself and writes the confirm list
    setup(true, FULL, manager([]));
    let ran = 0;
    E.holdEnding(() => { ran += 1; }, { reason: 'other-ending' });
    assert.equal(ran, 1, 'non-CA hold auto-ends');
    assert.ok(Array.isArray(window.gameState.globalVariables.__ending_confirmed), 'non-CA hold writes the confirm list');
});

// ── the return button ──
test('the return button label: default, shell label, buttonText, unsafe URL, markup as text', async () => {
    const label = async (cfg, screen = { ...SCREEN }) => {
        setup(true, FULL, manager());
        Object.assign(window.breakEscapeConfig, cfg);
        E.noteCaConcluded?.(screen);
        const asked = E.confirmCaEpisodeEnd(); click('ending-check-end'); await asked;
        return document.getElementById('ca-episode-return');
    };
    assert.equal((await label({})).textContent, 'Return to episodes');
    assert.equal((await label({ shellReturnUrl: '/events/1/debrief', shellReturnLabel: 'Back to the course' })).textContent, 'Back to the course');
    assert.equal((await label({}, { ...SCREEN, buttonText: 'Back to the list' })).textContent, 'Back to the list');
    assert.equal((await label({ shellReturnUrl: 'https://evil.example/x', shellReturnLabel: 'Hijack' })).textContent, 'Return to episodes', 'an unsafe URL falls back');
    const hostile = '<img src=x onerror=alert(1)>Go';
    const btn = await label({ shellReturnUrl: '/events/1/debrief', shellReturnLabel: hostile });
    assert.equal(btn.textContent, hostile);
    assert.equal(btn.querySelector('img'), null, 'rendered as text, not markup');
    assert.equal(S.returnLabel({}), hostile, 'success-screen and the CA screen share one rule');
});

test('Return: the ended flag, then sync, then navigate; X is dead while leaving; no stateSync means no timer', async () => {
    setup(true, FULL, manager());
    concluded();
    const order = []; let release;
    window.stateSync = { sync: () => new Promise((r) => { release = () => { order.push('sync'); r(); }; }) };
    E._setCaNavigate?.(() => { order.push('nav'); nav += 1; });
    const clock = fakeClock();
    const asked = E.confirmCaEpisodeEnd({ schedule: clock.schedule, clear: clock.clear }); click('ending-check-end'); await asked;
    assert.equal(window.gameState.globalVariables.__ca_episode_ended, true);
    click('ca-episode-return'); await tick();
    assert.equal(window.player.disableMovement, true, 'movement disabled from the click');
    assert.equal(document.getElementById('ca-episode-return').disabled, true);
    assert.deepEqual(order, [], 'waits for the sync');
    click('ending-check-close'); await tick();
    assert.equal(overlays(), 1, 'X during the sync wait does nothing');
    assert.equal(E.hasHeldEnding(), false);
    release(); await tick();
    assert.deepEqual(order, ['sync', 'nav']);
    assert.equal(clock.pending(), 0, 'the 1.5 s race timer is cleared');

    setup(true, FULL, manager());
    concluded();
    delete window.stateSync;
    const c2 = fakeClock();
    const a2 = E.confirmCaEpisodeEnd({ schedule: c2.schedule, clear: c2.clear }); click('ending-check-end'); await a2;
    click('ca-episode-return'); await tick();
    assert.equal(nav, 1);
    assert.equal(c2.pending(), 0, 'no timer when there is no stateSync');
    click('ca-episode-return'); await tick();
    assert.equal(nav, 1, 'a second click does nothing');
});

test('a slow sync that overtakes nothing: stateSync is raced against 1.5 s, then navigate runs', async () => {
    setup(true, FULL, manager());
    concluded();
    window.stateSync = { sync: () => new Promise(() => {}) };   // never settles
    const clock = fakeClock();
    const asked = E.confirmCaEpisodeEnd({ schedule: clock.schedule, clear: clock.clear }); click('ending-check-end'); await asked;
    click('ca-episode-return'); await tick();
    assert.equal(nav, 0);
    await clock.advance(1400); assert.equal(nav, 0);
    await clock.advance(200); await tick();
    assert.equal(nav, 1, 'navigates after 1.5 s');
});

// ── the end-to-leave window. FAILS on main: the success screen opens over/after the leave ──
test('end-to-leave window: a late sync with the success-screen poll running leaves one overlay, none reopened', async () => {
    setup(true, FULL, manager());
    const clock = fakeClock();
    const deps = { idleMs: 1000, pollMs: 250, schedule: clock.schedule, clear: clock.clear };
    window.stateSync = { sync: () => new Promise((r) => clock.schedule(r, 1200)) };
    S.showSuccessScreen({ ...SCREEN }, deps);                    // held by the CA hold: polls, opens nothing
    await clock.advance(1500);
    assert.equal(overlays(), 0, 'held until the player ends it');
    const asked = E.confirmCaEpisodeEnd(deps); click('ending-check-end'); await asked;
    assert.equal(overlays(), 1);
    click('ca-episode-return'); await tick();
    await clock.advance(3000); await tick();
    assert.equal(overlays(), 1, 'exactly one overlay, none reopened');
    assert.equal(document.getElementById('scenario-success-screen'), null);
    assert.equal(nav, 1);
    click('ca-episode-return'); await tick();
    assert.equal(nav, 1, 'a second click does nothing');
});

test('quick X: End, X within 500 ms, the poll runs on: no overlay; a second showSuccessScreen does not reopen it; modal counts balance', async () => {
    setup(true, FULL, manager());
    const clock = fakeClock();
    const deps = { idleMs: 1000, pollMs: 250, schedule: clock.schedule, clear: clock.clear };
    S.showSuccessScreen({ ...SCREEN }, deps);
    const asked = E.confirmCaEpisodeEnd(deps); click('ending-check-end'); await asked;
    await clock.advance(250);
    click('ending-check-close');
    await clock.advance(4000);
    assert.equal(overlays(), 0, 'the poll does not reopen it');
    assert.equal(document.getElementById('scenario-success-screen'), null);
    S.showSuccessScreen({ ...SCREEN }, deps);
    await clock.advance(3000);
    assert.equal(overlays(), 0, 'a second showSuccessScreen does not reopen it');
    assert.equal(opened, closed, `modalDialogOpened (${opened}) and Closed (${closed}) balance`);
    assert.equal(E.hasHeldEnding(), true);
});

// ── not concluded yet. FAILS on main: no toast, and the success screen opens later ──
test('End before the server concludes: sets the flag, no screen, one toast naming the task; the screen opens when it concludes', async () => {
    const m = manager([{ aimId: 'a', status: 'active', tasks: [
        { taskId: 'opt', title: 'Look at the printer', status: 'active', optional: true },
        { taskId: 'req', title: 'Check the desk terminal', status: 'active' }] }]);
    setup(true, FULL, m);
    const asked = E.confirmCaEpisodeEnd();
    assert.equal(document.querySelector('#ending-check-title').textContent, 'Debrief finished');
    const paras = [...overlay().querySelectorAll('.ending-check-intro')].map((p) => p.textContent);
    assert.equal(paras[paras.length - 1], 'The episode ends once this is done: Check the desk terminal.', 'the pending line is last');
    click('ending-check-end'); await asked;
    assert.equal(overlays(), 0, 'no screen yet');
    assert.equal(window.gameState.globalVariables.__ca_episode_ended, true);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0][0], 'The episode ends once this is done: Check the desk terminal.');
    assert.equal(alerts[0][1], 'info');
    assert.deepEqual(alerts[0][4], { whole: true }, 'the pending-task toast is never clamped on a phone');
    S.showSuccessScreen({ ...SCREEN }, syncDeps()); await tick();
    assert.equal(document.querySelector('#ending-check-title').textContent, SCREEN.title);
    assert.equal(document.getElementById('scenario-success-screen'), null);
    click('ca-episode-return'); await tick();
    assert.equal(nav, 1);
    // reload in that state: the toast once
    setup(true, FULL, m);
    window.gameState.globalVariables.__ca_episode_ended = true;
    assert.equal(E.restoreCaEpisodeHold(), false);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0][0], 'The episode ends once this is done: Check the desk terminal.');
    E.restoreCaEpisodeHold();
    assert.equal(alerts.length, 1, 'only once');
});

test('End before the server concludes with no open required task: the last-task line; before finish it names the kiosk task', async () => {
    setup(true, FULL, manager([]));
    let asked = E.confirmCaEpisodeEnd(); click('ending-check-end'); await asked;
    assert.equal(alerts[0][0], 'The episode ends once the last task is done.');
    setup(true, FULL, null);                                       // no objectivesManager at all
    asked = E.confirmCaEpisodeEnd(); click('ending-check-end'); await asked;
    assert.equal(alerts[0][0], 'The episode ends once the last task is done.');
    setup(true, FULL, manager([{ aimId: 'c', status: 'active', tasks: [{ taskId: 'fin', title: 'Finish the episode at the kiosk', status: 'active' }] }]));
    asked = E.confirmCaEpisodeEnd(); click('ending-check-end'); await asked;
    assert.equal(alerts[0][0], 'The episode ends once this is done: Finish the episode at the kiosk.');
});

// ── no-debrief CA. FAILS on main: the success screen ──
test('a CA episode with no debrief: the success path sets the flag and opens the screen with title, body and "Return to episodes"', async () => {
    setup(true, NO_DEBRIEF, manager());
    S.showSuccessScreen({ ...SCREEN }, syncDeps()); await tick();
    assert.equal(window.gameState.globalVariables.__ca_episode_ended, true);
    assertConclusionScreen('no debrief');
    assert.match(overlay().textContent, /You found the stick\./);
    // a debrief episode keeps the body off the screen (the debrief already read it)
    setup(true, FULL, manager());
    concluded();
    const asked = E.confirmCaEpisodeEnd(); click('ending-check-end'); await asked;
    assert.doesNotMatch(overlay().textContent, /You found the stick\./);
});

test('X then the panel: heldLabel is the return label and endHeld navigates once; a reload of an ended, concluded game reopens the screen', async () => {
    setup(true, FULL, manager());
    concluded();
    const asked = E.confirmCaEpisodeEnd(); click('ending-check-end'); await asked;
    click('ending-check-close');
    assert.equal(E.heldEndingLabel(), 'Return to episodes');
    E.endHeldEnding(); await tick();
    assert.equal(nav, 1);
    assert.equal(window.endingCheck.hasHeld(), false);

    // reload of an ended, concluded game
    setup(true, FULL, manager());
    window.gameState.globalVariables.__ca_episode_ended = true;
    S.showSuccessScreen({ ...SCREEN }, syncDeps()); await tick();
    assertConclusionScreen('replay');
    click('ending-check-close');
    assert.equal(E.hasHeldEnding(), true);
    E.endHeldEnding(); await tick();
    assert.equal(nav, 1);
});

// ── m1: the confirm-list guard. FAILS with `if (!isCaReason(reason))` removed from endHeldEnding ──
test('X then the panel button with an open optional task: the CA hold never writes the confirm list', async () => {
    const m = manager([{ aimId: 'a', status: 'active', tasks: [{ taskId: 'opt1', title: 'Optional', status: 'active', optional: true }] }]);
    setup(true, FULL, m);
    concluded();
    const asked = E.confirmCaEpisodeEnd(); click('ending-check-end'); await asked;
    click('ending-check-close');
    assert.equal(E.hasHeldEnding(), true);
    E.endHeldEnding(); await tick();
    assert.equal(nav, 1, 'the panel button left');
    assert.equal(window.gameState.globalVariables.__ending_confirmed, undefined, 'no confirm list for a CA hold');
});

// ── m2: focus. FAILS when the Return button takes the focus ──
test('the conclusion screen puts the focus on the X, so a stray Enter or Space cannot leave the game; Tab still reaches Return', async () => {
    setup(true, FULL, manager());
    concluded();
    const asked = E.confirmCaEpisodeEnd(); click('ending-check-end'); await asked;
    assert.equal(document.activeElement.id, 'ending-check-close');
    for (const key of ['Enter', ' ']) window.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true }));
    assert.equal(nav, 0, 'a stray key does not navigate');
    window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    assert.equal(document.activeElement.id, 'ca-episode-return', 'keyboard access to Return');
    click('ca-episode-return'); await tick();
    assert.equal(nav, 1);
});

// ── the double press. FAILS without the quiet time: the second press leaves the game, or closes the screen unread ──
test('a double tap or double Enter on End the episode keeps the conclusion screen; both buttons work after 1.5 s', async () => {
    const open = async () => {
        setup(true, FULL, manager());
        concluded();
        const asked = E.confirmCaEpisodeEnd(); tapNow('ending-check-end'); await asked;
    };
    await open();
    tapNow('ca-episode-return'); tapNow('ending-check-close'); await tick();
    later += 1400;
    tapNow('ca-episode-return'); tapNow('ending-check-close'); await tick();
    assertConclusionScreen('early presses');
    assert.equal(nav, 0, 'an early press does not leave');
    assert.equal(document.getElementById('ca-episode-return').disabled, false);
    later += 200;
    tapNow('ca-episode-return'); await tick();
    assert.equal(nav, 1, 'one press after the pause leaves');

    await open();
    later += 1600;
    tapNow('ending-check-close'); await tick();
    assert.equal(overlays(), 0, 'X closes after the pause');
    assert.equal(E.hasHeldEnding(), true, 'and the panel keeps the way out');
});

test('Enter or Space held down never presses the conclusion screen; a fresh press is left alone; Esc works at once', async () => {
    // Screens that earlier tests left open still listen for keys, and would stop the fresh press: close them first.
    window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await tick();
    setup(true, FULL, manager());
    concluded();
    const asked = E.confirmCaEpisodeEnd(); tapNow('ending-check-end'); await asked;
    later += 5000;
    const press = (key, repeat) => {
        const e = new window.KeyboardEvent('keydown', { key, repeat, bubbles: true, cancelable: true });
        document.activeElement.dispatchEvent(e);
        return e.defaultPrevented;
    };
    for (const key of ['Enter', ' ']) {
        assert.equal(press(key, true), true, 'a held key is stopped');
        assert.equal(press(key, false), false, 'a new press reaches the button');
    }
    setup(true, FULL, manager());
    concluded();
    const again = E.confirmCaEpisodeEnd(); tapNow('ending-check-end'); await again;
    press('Escape', false);
    assert.equal(overlays(), 0, 'Esc is not held back');
});

test('the question itself answers at once: the pause is only for the conclusion screen', async () => {
    setup(true, FULL, manager());
    concluded();
    const asked = E.confirmCaEpisodeEnd(); tapNow('ending-check-keep');
    assert.equal(await asked, false);
    assert.equal(overlays(), 0);
});

// ── m3: a failed leave. FAILS when the catch path leaves movement off or no way to retry ──
test('a failed leave from the screen gives back movement and the button; a failed leave from the panel re-holds the way out', async () => {
    setup(true, FULL, manager());
    concluded();
    let boom = true;
    E._setCaNavigate?.(() => { if (boom) throw new Error('nav failed'); nav += 1; });
    const asked = E.confirmCaEpisodeEnd(); click('ending-check-end'); await asked;
    click('ca-episode-return'); await tick();
    assert.equal(window.player.disableMovement, true, 'the screen is still up, so movement stays off (R2 r2-m1, 2026-12-05)');
    assert.equal(document.getElementById('ca-episode-return').disabled, false, 'the button can be pressed again');
    assert.equal(overlays(), 1);
    boom = false;
    click('ca-episode-return'); await tick();
    assert.equal(nav, 1, 'the retry leaves');

    setup(true, FULL, manager());
    concluded();
    boom = true;
    E._setCaNavigate?.(() => { if (boom) throw new Error('nav failed'); nav += 1; });
    const a2 = E.confirmCaEpisodeEnd(); click('ending-check-end'); await a2;
    click('ending-check-close');
    E.endHeldEnding(); await tick();
    assert.equal(window.player.disableMovement, false, 'movement restored');
    assert.equal(E.hasHeldEnding(), true, 'the panel button is back');
    boom = false;
    E.endHeldEnding(); await tick();
    assert.equal(nav, 1);
});

// ── reset, and the non-CA game ──
test('_resetEndingCheck clears every flag: two End routes in a row both work', async () => {
    for (let i = 0; i < 2; i++) {
        setup(true, FULL, manager());
        concluded();
        const asked = E.confirmCaEpisodeEnd(); click('ending-check-end'); await asked;
        assertConclusionScreen(`round ${i}`);
        click('ca-episode-return'); await tick();
        assert.equal(nav, 1, `round ${i} navigates`);
    }
});

test('non-CA game: the success screen draws as before and the optional-objective warning copy is unchanged', async () => {
    setup(false, FULL, manager([{ aimId: 'o', status: 'active', tasks: [{ taskId: 'x', title: 'Look in the drawer', status: 'active', optional: true }] }]));
    S.showSuccessScreen({ title: 'Done', body: 'Well done.' }, syncDeps()); await tick();
    assert.ok(S.isSuccessScreenOpen(), 'the success screen opens');
    assert.equal(overlays(), 0);
    S._resetSuccessScreen();
    const asked = E.confirmEnding({ reason: 'credits' });
    assert.equal(document.querySelector('#ending-check-title').textContent, 'Before the mission ends');
    assert.equal(document.getElementById('ending-check-end').textContent, 'End the mission now');
    assert.equal(document.getElementById('ending-check-keep').textContent, 'Keep going');
    assert.match(overlay().textContent, /Look in the drawer/);
    click('ending-check-keep'); await asked;
});

// ── fixtures ──
test('fixture scan: every scenarios/ca* conclusion aim uses conclusionScreen.type success and none defers to music', () => {
    const root = join(repoRoot, 'scenarios');
    let n = 0;
    for (const d of readdirSync(root).filter((x) => /^ca/.test(x))) {
        let j;
        j = JSON.parse(readFileSync(join(root, d, 'scenario.json.erb'), 'utf8'));   // a parse error fails the test
        const aims = (j.objectives || []).filter((a) => a.missionConclusion);
        assert.ok(aims.length >= 1, `${d} has a conclusion aim`);
        for (const a of aims) {
            assert.equal(a.conclusionScreen?.type, 'success', d);
            assert.ok(!a.conclusionScreen.deferToMusic, `${d} does not defer to music`);
        }
        n++;
    }
    assert.equal(n, readdirSync(root).filter((x) => /^ca/.test(x)).length, 'every ca* directory scanned');
    assert.ok(n >= 64, `${n} CA scenarios scanned`);
});
