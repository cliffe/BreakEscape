// CA shared pass, S1 item B: the objectives pill says "episode" for a CA game and, while a step-away or world beat is
// live, names the place the player was sent to (the side aim) instead of the kiosk task; the first-active rule is
// unchanged for every other case. Real sources run in jsdom.
// Every test names the step that fails on main (BE_JS_ROOT=<main checkout>/public/break_escape/js runs it there).
// Run with: node test/js/objectives-pill-ca.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { copyJs, EPISODE_STARTER_DEPS, repoRoot } from './helpers/ca-s1-harness.mjs';

const imp = copyJs(['ui/objectives-panel.js', 'utils/aim-closed-by-skip.js', 'utils/display-dashes.js', 'ui/modal-stack.js', 'ui/hud-lanes.js', ...EPISODE_STARTER_DEPS], 'objectives-pill-ca');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
window.gameState = { globalVariables: {} };

const { ObjectivesPanel } = await imp('ui/objectives-panel.js');
const ST = await imp('systems/episode-starter.js');
const M = await imp('minigames/episode-runner/episode-model.js');

const scenario = (name) => JSON.parse(readFileSync(join(repoRoot, 'scenarios', name, 'scenario.json.erb'), 'utf8'));
const task = (taskId, title, status = 'active', optional = false) => ({ taskId, title, status, ...(optional ? { optional: true } : {}) });
const SIDE = 'Look around the printer corner';
const aimsFixture = () => [
    { aimId: 'kiosk', title: 'Finish the episode at the kiosk', status: 'active', missionConclusion: true, tasks: [task('fin', 'Finish the episode at the kiosk')] },
    { aimId: 'side', title: SIDE, status: 'active', tasks: [task('tray', 'Check the printer tray', 'active', true), task('note', 'Read the notice', 'active', true)] }
];

// ── pillSummary / nextTaskTitle. FAILS on main: the beat-live row names the kiosk aim (ctx ignored) ──
test('CA, conclusion aim first, a side aim of optional tasks: no beat live names the conclusion aim; a live beat names the side aim and its first open task', () => {
    const aims = aimsFixture();
    const calm = { ca: true, beatLive: false };
    assert.equal(ObjectivesPanel.pillSummary(aims, calm).title, 'Finish the episode at the kiosk');
    assert.equal(ObjectivesPanel.nextTaskTitle(aims, calm), 'Finish the episode at the kiosk');
    const live = { ca: true, beatLive: true };
    assert.equal(ObjectivesPanel.pillSummary(aims, live).title, SIDE);
    assert.deepEqual(ObjectivesPanel.pillSummary(aims, live), { title: SIDE, done: 0, total: 2 });
    assert.equal(ObjectivesPanel.nextTaskTitle(aims, live), 'Check the printer tray');
    // the first task done: the next open one
    aims[1].tasks[0].status = 'completed';
    assert.equal(ObjectivesPanel.nextTaskTitle(aims, live), 'Read the notice');
    // side aim fully done: falls back to the first-active rule
    aims[1].tasks[1].status = 'skipped';
    assert.equal(ObjectivesPanel.pillSummary(aims, live).title, 'Finish the episode at the kiosk');
});

test('non-CA with the same data, and no ctx at all: the first active aim with a required task open', () => {
    const aims = aimsFixture();
    assert.equal(ObjectivesPanel.pillSummary(aims, { ca: false, beatLive: true }).title, 'Finish the episode at the kiosk');
    assert.equal(ObjectivesPanel.pillSummary(aims).title, 'Finish the episode at the kiosk');
    assert.equal(ObjectivesPanel.nextTaskTitle(aims, { ca: false, beatLive: true }), 'Finish the episode at the kiosk');
    assert.equal(ObjectivesPanel.nextTaskTitle(aims), 'Finish the episode at the kiosk');
    // a locked first aim is skipped by the old rule
    aims[0].status = 'locked';
    assert.equal(ObjectivesPanel.pillSummary(aims).title, SIDE);
});

test('everything done or locked: no summary, and the panel falls back to NO_ACTIVE_TEXT', () => {
    const aims = aimsFixture().map((a) => ({ ...a, status: 'completed' }));
    assert.equal(ObjectivesPanel.pillSummary(aims, { ca: true, beatLive: true }), null);
    assert.equal(ObjectivesPanel.nextTaskTitle(aims, { ca: true, beatLive: true }), '');
    const { panel } = panelFor(aims);
    panel.updatePill(aims);
    assert.equal(pillText(panel), ObjectivesPanel.NO_ACTIVE_TEXT);
    panel.destroy();
    // a conclusion aim that is the only active aim stays the pick even with a beat live
    const only = [{ ...aimsFixture()[0] }];
    assert.equal(ObjectivesPanel.pillSummary(only, { ca: true, beatLive: true }).title, 'Finish the episode at the kiosk');
});

// ── panel harness ──
function panelFor(aims, { ca = true, held = null, label = '', scenarioJson = null, globals = {} } = {}) {
    document.body.innerHTML = '';
    window.gameState = { globalVariables: { ...globals } };
    window.gameScenario = scenarioJson;
    const handlers = {};
    window.eventDispatcher = { handlers, onCalls: {}, on(n, f) { (handlers[n] ||= []).push(f); window.eventDispatcher.onCalls[n] = (window.eventDispatcher.onCalls[n] || 0) + 1; },
        emit(n) { (handlers[n] || []).slice().forEach((f) => f()); } };
    const state = { ca, held, label };
    window.endingCheck = { isCa: () => state.ca, hasHeld: () => !!state.held, heldReason: () => state.held, heldLabel: () => state.label };
    const panel = new ObjectivesPanel({ addListener() {}, removeListener() {}, getActiveAims: () => aims });
    return { panel, state };
}
const pillText = (panel) => panel.container.querySelector('.objectives-pill-text').textContent;
const headerTitle = (panel) => panel.container.querySelector('.objectives-header').title;

// ── held words. FAILS on main: pill "Open to end the mission" for a CA hold, no CA_DONE text, innerHTML button ──
test('held texts: CA end says episode, a finished CA episode offers the return, a non-CA hold is unchanged', () => {
    const aims = aimsFixture();
    const { panel, state } = panelFor(aims, { held: 'ca-episode', label: 'End the episode' });
    panel.updatePill(aims);
    assert.equal(pillText(panel), 'Open to end the episode');
    assert.match(headerTitle(panel), /\(the episode can be ended\)$/);
    panel.render(aims);
    let btn = panel.container.querySelector('.objectives-end-button');
    assert.equal(btn.textContent, 'End the episode');
    assert.equal(btn.title, 'End the episode. You can keep looking around first', 'the full label, then the tip');

    state.held = 'ca-episode-done'; state.label = 'Return to episodes';
    panel.updatePill(aims); panel.render(aims);
    assert.equal(pillText(panel), 'Finished: go back');
    assert.match(headerTitle(panel), /\(the episode has ended\)$/);
    btn = panel.container.querySelector('.objectives-end-button');
    assert.equal(btn.textContent, 'Return to episodes');
    assert.equal(btn.title, 'Return to episodes. The episode has ended');

    state.ca = false; state.held = 'credits'; state.label = 'End the mission';
    panel.updatePill(aims); panel.render(aims);
    assert.equal(pillText(panel), 'Open to end the mission');
    assert.match(headerTitle(panel), /\(the mission can be ended\)$/);
    btn = panel.container.querySelector('.objectives-end-button');
    assert.equal(btn.textContent, 'End the mission');
    assert.equal(btn.title, 'End the mission. Some optional objectives are still open');
    // Our own label marks "the " so sideways phones show "End mission"; a host's label has no markup
    assert.equal(btn.querySelector('.objectives-end-the')?.textContent, 'the ');
    panel.destroy();
});

test('a held label holding markup renders as text, not elements', () => {
    const aims = aimsFixture();
    const hostile = '<img src=x onerror=alert(1)><b>Go</b>';
    const { panel } = panelFor(aims, { held: 'ca-episode-done', label: hostile });
    panel.render(aims);
    const btn = panel.container.querySelector('.objectives-end-button');
    assert.equal(btn.textContent, hostile);
    assert.equal(btn.children.length, 0, 'no elements inside the button');
    panel.destroy();
});

test('a stub endingCheck with no heldReason still gets the CA wording for a CA game', () => {
    const aims = aimsFixture();
    const { panel } = panelFor(aims, { held: 'ca-episode', label: 'End the episode' });
    window.endingCheck = { isCa: () => true, hasHeld: () => true, heldLabel: () => 'End the episode' };
    panel.render(aims);
    assert.equal(panel.container.querySelector('.objectives-end-button').title, 'End the episode. You can keep looking around first');
    panel.destroy();
});

// ── episodeBeatLive ──
test('episodeBeatLive: the kit pair, a lookup beat with done false, resumed, and done true', () => {
    const ep = scenario('test_ca_end_route').social.awarenessEpisode;
    const live = (globals) => { window.gameState = { globalVariables: globals }; window.gameScenario = { social: { awarenessEpisode: ep } }; return window.episodeBeatLive(); };
    assert.equal(live({}), false, 'nothing set');
    assert.equal(live({ kit_x_out: true }), true, 'kit pair: out, not done');
    assert.equal(live({ kit_x_out: true, kit_x_done: true }), false, 'kit pair done');
    assert.equal(live({ kit_x_out: false }), false, 'Carry on never sets _out');
    const key = M.stateKey(ep.id);
    assert.equal(live({ [key]: { stepAwayPicked: 'a', stepAwayPickedVia: 'lookup' }, route_place_done: false }), true, 'lookup, done false');
    assert.equal(live({ [key]: { stepAwayPicked: 'a', stepAwayPickedVia: 'resumed' }, route_place_done: false }), false, 'resumed');
    assert.equal(live({ [key]: { stepAwayPicked: 'a', stepAwayPickedVia: 'lookup' }, route_place_done: true }), false, 'done true');
    window.gameScenario = null;
    assert.equal(window.episodeBeatLive(), false, 'no episode');
});

// ── the real pill on the focused scenario ──
test('test_ca_end_route: the pill names the kiosk task at load and the printer-corner task while the beat is live', () => {
    const j = scenario('test_ca_end_route');
    const ep = j.social.awarenessEpisode;
    const key = M.stateKey(ep.id);
    const { panel } = panelFor(j.objectives, { scenarioJson: j });
    panel.updatePill(j.objectives);
    assert.match(pillText(panel), /kiosk/i);
    const beatState = { [key]: { stepAwayPicked: 'x', stepAwayPickedVia: 'lookup' } };
    window.gameState.globalVariables = { ...beatState };
    panel.updatePill(j.objectives);
    assert.equal(pillText(panel), 'When the kiosk sends you: check the printer tray in the printer corner');
    window.gameState.globalVariables = { ...beatState, route_place_done: true };
    panel.updatePill(j.objectives);
    assert.match(pillText(panel), /kiosk/i, 'back to the kiosk task once the place is done');
    panel.destroy();
});

// ── M1: the focused scenario's own globals and mappings release the step-away hold. FAILS (stepAwayHeld stays true) with no
// mapping setting kit_ca_route_done ──
test('test_ca_end_route: its real mappings set kit_ca_route_out on Look up and kit_ca_route_done when the place is done, so the hold releases', () => {
    const j = scenario('test_ca_end_route');
    const ep = j.social.awarenessEpisode;
    const maps = [];
    (function walk(o) { if (!o || typeof o !== 'object') return; if (Array.isArray(o.eventMappings)) maps.push(...o.eventMappings); Object.values(o).forEach(walk); })(j);
    const g = { ...j.globalVariables, kit_defend_done: true };
    const fire = (event, value) => {
        for (const m of maps) {
            if (m.eventPattern !== event) continue;
            if (m.condition && !new Function('globalVars', 'value', 'data', `return (${m.condition});`)(g, value, { value })) continue;
            Object.assign(g, m.setGlobal || {});
        }
    };
    const raw = { done: ['brief', 'defend', 'debrief'], debriefSeen: true, stage: 'debrief' };
    for (const k of Object.keys(g)) assert.ok(k in j.globalVariables || k === 'kit_defend_done', `${k} declared`);
    assert.equal(M.stepAwayHeld(ep, raw, g), false, 'before Look up');
    fire('episode_step_away');
    assert.equal(g.kit_ca_route_out, true, 'Look up sets the out global');
    assert.equal(M.stepAwayHeld(ep, raw, g), true, 'the beat holds the screen');
    g.route_place_done = true; fire('global_variable_changed:route_place_done', true);
    assert.equal(g.kit_ca_route_done, true, 'the place done sets the done global');
    assert.equal(M.stepAwayHeld(ep, raw, g), false, 'the hold releases');
    window.gameState = { globalVariables: g }; window.gameScenario = j;
    assert.equal(window.episodeBeatLive(), false, 'the beat is over');
});

// ── m4: any lookup beat counts. FAILS when only the first lookup beat is read ──
test('episodeBeatLive: a later lookup beat is live although the earlier one stays "lookup" and is done', () => {
    const ep = { id: 'two', variant: 'full', stages: ['brief', 'osint', 'defend', 'debrief'], stepAways: [
        { id: 'a', after: 'defend', pickedKey: 'pa', resumeOnDone: true, doneGlobal: 'a_done' },
        { id: 'b', after: 'osint', pickedKey: 'pb', resumeOnDone: true, doneGlobal: 'b_done' }] };
    assert.equal(M.stepAwayBeats(ep).length, 2, 'two beats');
    window.gameScenario = { social: { awarenessEpisode: ep } };
    window.gameState = { globalVariables: { [M.stateKey('two')]: { paVia: 'lookup', pbVia: 'lookup' }, b_done: true } };
    assert.equal(window.episodeBeatLive(), true, 'beat a (the later one) is live');
    window.gameState.globalVariables.a_done = true;
    assert.equal(window.episodeBeatLive(), false);
});

// ── m5: teardown. FAILS when destroy leaves the game_loaded listener or the beat handler ──
test('destroy removes the game_loaded listener and the beat handler', () => {
    const j = scenario('test_ca_end_route');
    const { panel } = panelFor(j.objectives, { scenarioJson: j });
    const ed = window.eventDispatcher;
    ed.off = (n, f) => { ed.handlers[n] = (ed.handlers[n] || []).filter((x) => x !== f); };
    panel.updatePill(j.objectives);
    assert.equal(ed.handlers.game_loaded.length, 1);
    assert.equal(ed.handlers.episode_step_away.length, 1);
    let updates = 0;
    const real = panel.updatePill.bind(panel);
    panel.updatePill = (...a) => { updates += 1; return real(...a); };
    panel.destroy();
    assert.equal(ed.handlers.game_loaded.length, 0, 'game_loaded listener removed');
    ed.emit('episode_step_away'); ed.emit('game_loaded');
    assert.equal(updates, 0, 'no refresh after destroy');
});

// ── subscriptions ──
test('a scenario loaded after the panel is built refreshes the pill on a beat event; a second game_loaded does not double the subscriptions', () => {
    const j = scenario('test_ca_end_route');
    const { panel } = panelFor(j.objectives, { scenarioJson: null });
    let updates = 0;
    const real = panel.updatePill.bind(panel);
    panel.updatePill = (...a) => { updates += 1; return real(...a); };
    panel._lastAims = j.objectives;
    const ed = window.eventDispatcher;
    assert.equal(ed.onCalls.episode_step_away, undefined, 'not subscribed at construction (no scenario yet)');
    window.gameScenario = j;
    ed.emit('game_loaded');
    assert.equal(ed.onCalls.episode_step_away, 1);
    assert.ok(ed.onCalls['global_variable_changed:route_place_done'] >= 1, "the beat's done global");
    assert.ok(ed.onCalls['global_variable_changed:kit_*'] >= 1, 'the kit pair wildcard');
    ed.emit('game_loaded');
    assert.equal(ed.onCalls.episode_step_away, 1, 'a second game_loaded adds no subscription');
    assert.equal(ed.handlers.episode_step_away.length, 1);
    updates = 0;
    ed.emit('episode_step_away');
    assert.equal(updates, 1, 'one refresh per event');
    ed.emit('global_variable_changed:route_place_done');
    assert.equal(updates, 2);
    panel.destroy();
});

test('a scenario already loaded when the panel first updates subscribes on that update, once', () => {
    const j = scenario('test_ca_end_route');
    const { panel } = panelFor(j.objectives, { scenarioJson: j });
    panel.updatePill(j.objectives); panel.updatePill(j.objectives);
    assert.equal(window.eventDispatcher.onCalls.episode_step_away, 1);
    panel.destroy();
});

// ── fixtures: all CA episodes ──
test('fixture scan: with no beat live the CA pick is the first active aim with a required task open in every scenarios/ca* file; with each ca15/ca16 beat live the picks are the place aims', () => {
    const root = join(repoRoot, 'scenarios');
    let n = 0;
    const isActive = (x) => x && x.status !== 'completed' && x.status !== 'locked' && x.status !== 'skipped';
    const firstActive = (aims) => (aims || []).find(isActive) || null;
    const firstMain = (aims) => (aims || []).find((a) => isActive(a) && !a.optional && (a.tasks || []).some((t) => isActive(t) && !t.optional));
    const passedOver = [];   // a skippable opening aim no longer holds the pill
    for (const d of readdirSync(root).filter((x) => /^ca/.test(x))) {
        const j = scenario(d);   // a parse error fails the test
        window.gameState = { globalVariables: {} };
        window.gameScenario = j;
        const live = window.episodeBeatLive();
        assert.equal(live, false, `${d}: no beat live from a fresh game`);
        const ctx = { ca: true, beatLive: live };
        const aim = ObjectivesPanel.pillAim(j.objectives, ctx);
        assert.equal(aim, firstMain(j.objectives) || firstActive(j.objectives), d);
        if (aim !== firstActive(j.objectives)) passedOver.push(`${d}: ${firstActive(j.objectives).aimId} -> ${aim.aimId}`);
        n++;
    }
    assert.equal(n, readdirSync(root).filter((x) => /^ca/.test(x)).length, 'every ca* directory scanned');
    assert.ok(n >= 64, `${n} scenarios scanned`);
    assert.deepEqual(passedOver, ['ca20_remote_and_mobile_working: attacker_morning_aim -> tell_them_apart_aim']);

    const pick = (name, beatId, unlock = []) => {
        const j = scenario(name);
        const ep = j.social.awarenessEpisode;
        const beat = M.stepAwayBeats(ep).find((b) => b.id === beatId);
        assert.ok(beat, `${name} has beat ${beatId}`);
        for (const aimId of unlock) {
            const a = j.objectives.find((x) => x.aimId === aimId);
            a.status = 'active'; a.tasks.forEach((t) => { t.status = 'active'; });
        }
        window.gameScenario = j;
        // a resumeOnDone beat is live from the saved Via; one without it is live from the shell's kit_<ep>_out / _done pair
        window.gameState = { globalVariables: beat.resumeOnDone
            ? { [M.stateKey(ep.id)]: { [beat.pickedKey]: 'x', [`${beat.pickedKey}Via`]: 'lookup' } }
            : { kit_test_out: true } };
        assert.equal(window.episodeBeatLive(), true, `${name} ${beatId} is live`);
        return ObjectivesPanel.pillAim(j.objectives, { ca: true, beatLive: true }).aimId;
    };
    // ca20's skippable attacker's morning: the kiosk is named until it sends the player out, then the café job
    assert.equal(pick('ca20_remote_and_mobile_working', 'set_trap'), 'attacker_morning_aim');
    assert.equal(pick('ca15_shadow_it', 'red_stick'), 'red_team_drop_aim');
    assert.equal(pick('ca15_shadow_it', 'found_stick', ['debrief_aim']), 'debrief_aim', 'no worse than main');
    assert.equal(pick('ca16_insider_risk', 'ross_desk'), 'leaver_desk_aim');
    assert.equal(pick('ca16_insider_risk', 'corner'), 'leaver_desk_aim');
    assert.equal(pick('ca16_insider_risk', 'found_stick', ['colleague_visit_aim']), 'colleague_visit_aim');
});

// ── results closed before Finish: the kiosk stays the next step (owner approved, Dec 2026) ──
const WAIT_EP = { id: 'w1', variant: 'full', stages: ['brief', 'defend', 'debrief'], defend: { setId: 's' } };
const WAIT_KEY = M.stateKey('w1');
const waitState = (extra = {}) => ({ stage: 'debrief', done: ['brief', 'defend'], ...extra });
const waitPanel = (aims, { ep = {}, state = waitState(), style = 'ca', held = null } = {}) => {
    window.breakEscapeConfig = { missionTitleStyle: style };
    return panelFor(aims, { held, scenarioJson: { social: { awarenessEpisode: { ...WAIT_EP, ...ep } } }, globals: state ? { [WAIT_KEY]: state } : {} });
};
const waitRow = (panel) => panel.container.querySelector('.objective-results-waiting');
const doneAims = () => [{ aimId: 'a', title: 'Work through the inbox', status: 'completed', tasks: [task('t', 'Work through the inbox', 'completed')] }];

test('results waiting: with every aim done, or none at all, the pill, header and list name the kiosk', () => {
    for (const aims of [doneAims(), []]) {
        const { panel } = waitPanel(aims);
        panel.render(aims);
        assert.equal(pillText(panel), ObjectivesPanel.RESULTS_WAITING_TEXT);
        assert.match(headerTitle(panel), /Finish your results at the kiosk/);
        assert.equal(waitRow(panel).textContent.includes(ObjectivesPanel.RESULTS_WAITING_TEXT), true);
        assert.equal(panel.container.querySelector('.no-objectives'), null);
        const folds = { ...panel.aimCollapsed };
        waitRow(panel).querySelector('.aim-header').click();
        assert.deepEqual({ ...panel.aimCollapsed }, folds, 'a click on the row folds nothing');
        panel.destroy();
    }
});

test('results waiting: an open optional task does not hide it, an open required one does, a held ending wins', () => {
    const optional = [{ aimId: 'o', title: SIDE, status: 'active', tasks: [task('n', 'Read the notice', 'active', true)] }];
    let { panel } = waitPanel(optional);
    panel.render(optional);
    assert.equal(pillText(panel), ObjectivesPanel.RESULTS_WAITING_TEXT);
    assert.ok(waitRow(panel));
    panel.destroy();
    const required = [{ aimId: 'r', title: 'Sort the inbox', status: 'active', tasks: [task('n', 'Sort the inbox')] }];
    ({ panel } = waitPanel(required));
    panel.render(required);
    assert.equal(pillText(panel), 'Sort the inbox');
    assert.equal(waitRow(panel), null);
    panel.destroy();
    ({ panel } = waitPanel(doneAims(), { held: 'ca-episode' }));
    panel.render(doneAims());
    assert.equal(pillText(panel), 'Open to end the episode');
    assert.equal(waitRow(panel), null);
    panel.destroy();
});

test('results waiting: only a CA, unfacilitated episode at an unfinished debrief', () => {
    const waiting = (o) => { const { panel } = waitPanel([], o); const w = window.episodeResultsWaiting(); panel.destroy(); return w; };
    assert.equal(waiting(), true);
    assert.equal(waiting({ style: 'safetynet' }), false);
    assert.equal(waiting({ ep: { facilitated: true } }), false);
    assert.equal(waiting({ state: null }), false);
    assert.equal(waiting({ state: waitState({ stage: 'defend', done: ['brief'] }) }), false);
    assert.equal(waiting({ state: waitState({ done: ['brief', 'defend', 'debrief'] }) }), false);
});

test('results waiting: not in a save already ended without Finish, nor while a scene holds the results back', () => {
    const waiting = (o, globals = {}) => {
        const { panel } = waitPanel([], o);
        Object.assign(window.gameState.globalVariables, globals);
        const w = window.episodeResultsWaiting();
        panel.destroy();
        return w;
    };
    assert.equal(waiting({}, { __ca_episode_ended: true }), false, 'an older save that ended from an X');
    assert.equal(waiting({}, { __ca_episode_ended: false }), true);
    const beat = { id: 'scene', after: 'defend', resumeOnDone: true, doneGlobal: 'scene_done', holdDebrief: true };
    const ep = { stepAways: [beat] };
    const picked = (via) => waitState({ stepAwayPicked: true, ...(via ? { stepAwayPickedVia: via } : {}) });
    assert.equal(waiting({ ep, state: picked('resumed') }), false, 'the waiting card is up, with no Finish');
    assert.equal(waiting({ ep, state: picked() }), false);
    assert.equal(waiting({ ep, state: picked('resumed') }, { scene_done: true }), true, 'the scene is over');
    assert.equal(waiting({ ep, state: picked('carry') }), true, 'the learner chose to carry on');
    assert.equal(waiting({ ep }), true, 'the scene was never picked');
    assert.equal(waiting({ ep: { stepAways: [{ ...beat, holdDebrief: undefined }] }, state: picked('resumed') }), true, 'a beat that holds nothing');
});

test('results waiting: the row appears when the state is saved, goes on Finish, and shows after a reload', () => {
    const aims = doneAims();
    const { panel } = waitPanel(aims, { state: waitState({ stage: 'defend', done: ['brief'] }) });
    panel.render(aims);
    window.eventDispatcher.emit('game_loaded');
    assert.equal(waitRow(panel), null);
    const g = window.gameState.globalVariables;
    g[WAIT_KEY] = waitState();
    window.eventDispatcher.emit(`global_variable_changed:${WAIT_KEY}`);
    assert.ok(waitRow(panel));
    assert.equal(pillText(panel), ObjectivesPanel.RESULTS_WAITING_TEXT);
    g[WAIT_KEY] = waitState({ done: ['brief', 'defend', 'debrief'] });
    window.eventDispatcher.emit(`global_variable_changed:${WAIT_KEY}`);
    assert.equal(waitRow(panel), null);
    assert.notEqual(pillText(panel), ObjectivesPanel.RESULTS_WAITING_TEXT);
    panel.destroy();
    // reload: the panel is built and drawn before the saved state arrives
    const next = waitPanel(aims, { state: null });
    const saved = window.gameScenario;
    window.gameScenario = null;
    next.panel.render(aims);
    assert.equal(waitRow(next.panel), null);
    window.gameScenario = saved;
    window.gameState.globalVariables[WAIT_KEY] = waitState();
    window.eventDispatcher.emit('game_loaded');
    assert.ok(waitRow(next.panel));
    next.panel.destroy();
    delete window.breakEscapeConfig;
});

test('results waiting: the episode kiosk says so, over its own "done" text, and gives that text back after Finish', async () => {
    const { resolveObjectField, KIOSK_RESULTS_TEXT } = await import('../../public/break_escape/js/utils/conditional-text.js');
    const DONE = 'Nothing left to do here.';
    const kiosk = (over = {}) => ({
        type: 'kiosk', name: 'Training kiosk', observations: 'Five emails are waiting.',
        observationVariants: [{ condition: 'globalVars.round_done', value: DONE }], ...over
    });
    const read = (o, obj, field = 'observations') => {
        const { panel } = waitPanel([], o);
        window.gameState.globalVariables.round_done = true;
        const text = resolveObjectField(obj, field);
        panel.destroy();
        return text;
    };
    const { panel } = waitPanel([]);
    const id = window.gameScenario.social.awarenessEpisode.id;
    panel.destroy();
    const own = kiosk({ minigameData: { episodeId: id } });
    assert.equal(read(undefined, own), KIOSK_RESULTS_TEXT);
    assert.equal(read(undefined, kiosk({ observationVariants: undefined })), KIOSK_RESULTS_TEXT, 'needs no authored variant');
    assert.equal(read({ state: waitState({ done: ['brief', 'defend', 'debrief'] }) }, own), DONE, 'after Finish');
    assert.equal(read({ state: waitState({ stage: 'defend', done: ['brief'] }) }, own), DONE, 'not at the results yet');
    assert.equal(read({ style: 'safetynet' }, own), DONE);
    assert.equal(read(undefined, kiosk({ minigameData: { episodeId: 'another' } })), DONE, "another episode's kiosk");
    assert.equal(read(undefined, { ...own, type: 'notes' }), DONE, 'any other object');
    assert.equal(read(undefined, own, 'name'), 'Training kiosk', 'only the observations change');
});
