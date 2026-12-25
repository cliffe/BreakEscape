// ca03 Part C1b: attack.callMode "openBook" in the episode runner: no prep card, the watcher and the reports counter,
// the Ring again / Carry on panel, a resumed open call, and the flipCall repeated-answer string.
// Without callMode every episode behaves as before. Real runner, model and framework in jsdom, as in social-episode-world.test.mjs.
// Run with: node --test test/js/social-episode-openbook.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'social-episode-openbook-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/episode-runner/episode-runner-minigame.js', 'minigames/pretext-prep/pretext-hint.js', 'minigames/episode-runner/episode-model.js', 'minigames/episode-runner/desk-mode.js',
    'minigames/helpers/step-stepper.js',
    'utils/scroll-cue.js', 'minigames/episode-runner/step-strip.js', 'minigames/episode-runner/flip-view.js',
    'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/role-swap.js', 'systems/episode-starter.js',
    'systems/awareness-measure.js', 'systems/global-writer.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js', 'systems/phish-rules.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'ui/influence-bar.js', 'systems/social-influence.js',
    'minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js', 'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js'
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
const errors = [];
console.error = (...a) => errors.push(a.map(String).join(' '));

const events = [];
window.eventDispatcher = { emit(name, data) { events.push({ name, data }); } };
window.pauseKeyboardInput = () => {};
window.resumeKeyboardInput = () => {};
window.gameAlert = () => {};

const load = (rel) => import(pathToFileURL(join(dir, rel)).href);
const { MinigameFramework: FW } = await load('minigames/framework/minigame-manager.js');
const { SocialOverlayScene } = await load('minigames/framework/social-overlay.js');
const { EpisodeRunnerMinigame } = await load('minigames/episode-runner/episode-runner-minigame.js');
const { startEpisodeRunner } = await load('systems/episode-starter.js');
const M = await load('minigames/episode-runner/episode-model.js');
window.MinigameFramework = FW;
FW.init({ input: { mouse: { enabled: true }, keyboard: { enabled: true } } });

class StubOverlay extends SocialOverlayScene {
    init() { super.init(); this.mountCloseControl(this.gameContainer, 'Close'); }
}
FW.registerScene('episode-runner', EpisodeRunnerMinigame);
FW.registerScene('pretext-prep', StubOverlay);
FW.registerScene('phone-chat', StubOverlay);

const e3 = JSON.parse(readFileSync(join(here, 'fixtures/social_role_swap/e3_fragment.json'), 'utf8'));
const timers = [];
const runTimers = () => { const due = timers.splice(0); due.forEach((fn) => fn()); };
const listeners = new Map();
window.eventDispatcher.on = (name, fn) => { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(fn); };
window.eventDispatcher.off = (name, fn) => { listeners.get(name)?.delete(fn); };
const fire = (name, data) => { for (const fn of [...(listeners.get(name) || [])]) fn(data); };
const flush = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };

const log = [];
const WORLD = { room: 'lobby', startRoom: 'training_room', costume: { sprite: 'male_spy_v2', talk: 'assets/characters/male_spy_talk.png' } };
const baseDeps = {
    renderStepStrip(container) {
        const node = document.createElement('nav');
        container.appendChild(node);
        return { update() {}, destroy() { node.remove(); } };
    },
    renderFlipView(container, opts) {
        log.push('flip');
        const btn = document.createElement('button');
        btn.className = 'stub-continue';
        btn.addEventListener('click', () => opts.onContinue());
        container.appendChild(btn);
        return { destroy() {}, getState() { return {}; } };
    },
    renderDebrief(container) { return { destroy() {}, getState() { return {}; } }; },
    measure() { return { written: true }; },
    startTriage() { return null; },
    now: () => 1234,
    schedule: (fn) => { timers.push(fn); return fn; },
    clearScheduled: (h) => { const i = timers.indexOf(h); if (i >= 0) timers.splice(i, 1); }
};
let enterResult = true;
const worldDeps = {
    enterWorld: async (w) => { log.push(`enter:${w.room}:${w.costume?.sprite}`); return enterResult; },
    leaveWorld: async (w) => { log.push(`leave:${w.startRoom}`); return true; }
};


const CALL_ID = 'quayholt_helpdesk_reset';
const NPC = { id: 'leila_servicedesk', npcType: 'phone', displayName: 'Leila Nassar', currentKnot: 'start', voiced: false };
const episode = (callMode) => ({
    id: 'ob_fixture', role: 'general', variant: 'full', conclusionTaskId: 'finish_episode',
    brand: { name: 'Merrin & Sallow', logoText: 'M&S', accent: '#6b4c9a' },
    stages: ['brief', 'write', 'flip', 'defend', 'debrief'],
    attack: { callId: CALL_ID, siteIds: ['friendface'], scored: false, ...(callMode ? { callMode } : {}) },
    defend: JSON.parse(JSON.stringify(e3.awarenessEpisode.defend)),
    strings: { flipRepeated: 'An earlier answer did not match her screen' }
});
const social = (ep) => ({
    awarenessEpisode: ep, triageSets: JSON.parse(JSON.stringify(e3.triageSets)),
    intelFacts: e3.intelFacts, pretextNpcs: JSON.parse(JSON.stringify(e3.pretextNpcs)), characters: e3.characters
});
const stateOf = (extra = {}) => ({ v: 1, done: ['brief'], ...extra });
function setup(ep, globals = {}) {
    while (FW.currentMinigame) FW.forceCloseMinigame();
    document.body.innerHTML = '';
    log.length = 0; errors.length = 0; timers.length = 0; listeners.clear();
    window.gameState = { globalVariables: { [M.stateKey(ep.id)]: stateOf(), se_awareness_records: {}, ...globals } };
    window.gameScenario = { social: social(ep) };
    window.npcManager = { getNPC: (id) => (id === NPC.id ? NPC : null) };
}
const open = (ep) => startEpisodeRunner({ scenarioData: { name: 'Kiosk', minigameData: { episodeId: ep.id } } }, { deps: baseDeps });
const cur = () => FW.currentMinigame;
const scene = () => cur()?._sceneType ?? null;
const click = (sel) => { const n = cur().container.querySelector(sel); assert.ok(n, `no ${sel} in ${scene()}`); n.click(); };
const has = (sel) => !!cur().container.querySelector(sel);
const G = () => window.gameState.globalVariables;
const stored = (id) => G()[M.stateKey(id)];
const outcomeKey = `pretext_${CALL_ID}_outcome`;
const stateKey = `pretext_${CALL_ID}_state`;
const reportsKey = `pretext_${CALL_ID}_reports`;
// What finalisePretext leaves behind: the outcome, the reports counter and a closed session.
const endCall = async (outcome, { blanks = {} } = {}) => {
    const g = G();
    g[outcomeKey] = outcome;
    if (outcome !== 'got_it') g[reportsKey] = (Number(g[reportsKey]) || 0) + 1;
    g[stateKey] = { open: false, blanks, log: [] };
    fire(`global_variable_changed:${outcomeKey}`, { name: outcomeKey, value: outcome });
    runTimers();
    cur().requestClose(); // the chat closes
    runTimers();
    await flush();
};

test('callModeOf, openBookBlanks, openBookLaunch', () => {
    assert.equal(M.callModeOf(episode('openBook')), 'openBook');
    assert.equal(M.callModeOf(episode()), null);
    assert.equal(M.callModeOf(episode('other')), null);
    const ep = episode('openBook');
    const soc = social(ep);
    assert.deepEqual(M.openBookBlanks(ep, soc, {}), { who: { value: 'gordon_full', label: 'gordon_full' } }, 'who prefilled from knows');
    const saved = { who: { value: 'gordon_full', label: 'Gordon McLeish' }, team: { value: 'claims', label: 'Claims' } };
    assert.deepEqual(M.openBookBlanks(ep, soc, { [stateKey]: { open: true, blanks: saved } }), saved, 'a call still open keeps every blank (reload)');
    // Ring again (closed call): who and accepted blanks stay, refused or wrong ones go.
    const mixed = { who: { value: 'gordon_full', label: 'Gordon McLeish' }, team: { value: 'underwriting', label: 'Underwriting' },
        manager: { value: 'okonkwo_full', label: 'Ngozi Okonkwo' }, staffId: { value: 'imrie_staffid', label: 'QH-31204' } };
    const closed = (extra) => ({ [stateKey]: { open: false, blanks: mixed, provenFacts: ['manager'], openMismatches: ['team'], ...extra } });
    assert.deepEqual(M.openBookBlanks(ep, soc, closed()), { who: mixed.who, manager: mixed.manager }, 'accepted kept, refused or wrong dropped, who kept');
    assert.deepEqual(M.openBookBlanks(ep, soc, closed({ provenFacts: ['team', 'manager'], openMismatches: ['team'] })), { who: mixed.who, manager: mixed.manager }, 'a proven fact with an open mismatch is dropped');
    assert.deepEqual(M.openBookBlanks(ep, soc, closed({ provenFacts: [], openMismatches: [] })), { who: mixed.who }, 'who stays even when nothing was proven');
    const fresh = M.openBookLaunch(ep, soc, NPC, NPC.id, { who: { value: 'x', label: 'X' } });
    assert.equal(fresh.scene, 'phone-chat');
    assert.equal(fresh.params.startKnot, 'start');
    assert.equal(fresh.params.pretextCallId, CALL_ID);
    assert.deepEqual(fresh.params.lookupSites, ['friendface']);
    assert.equal(fresh.params.requiresKeyboardInput, true);
    assert.equal(fresh.params.title, 'Leila Nassar');
    assert.equal(fresh.params.returnTo, undefined, 'no way back to the runner');
    const resumed = M.openBookLaunch(ep, soc, NPC, NPC.id, {}, { resume: true });
    assert.equal('startKnot' in resumed.params, false, 'startKnot left out when the call is open');
    assert.equal(M.openBookLaunch(ep, soc, { ...NPC, npcType: 'person' }, NPC.id, {}).scene, 'person-chat');
    assert.equal(M.openBookLaunch(ep, soc, null, NPC.id, {}), null);
});

test('callPanelState: resume, panel, or null; a missing record is not closed', () => {
    const ep = episode('openBook');
    const st = { stage: 'write' };
    assert.equal(M.callPanelState(ep, st, { [outcomeKey]: 'reported', [stateKey]: { open: false } }), 'panel');
    assert.equal(M.callPanelState(ep, st, { [outcomeKey]: 'reported', [stateKey]: { open: true } }), 'resume');
    assert.equal(M.callPanelState(ep, st, { [stateKey]: { open: true } }), 'resume', 'open with no outcome yet');
    assert.equal(M.callPanelState(ep, st, { [outcomeKey]: 'reported' }), null, 'a missing record is not closed');
    assert.equal(M.callPanelState(ep, st, { [outcomeKey]: 'got_it', [stateKey]: { open: false } }), null);
    assert.equal(M.callPanelState(ep, st, {}), null, 'a first call');
    assert.equal(M.callPanelState(ep, { stage: 'flip' }, { [outcomeKey]: 'reported', [stateKey]: { open: false } }), null);
    assert.equal(M.callPanelState(episode(), st, { [outcomeKey]: 'reported', [stateKey]: { open: false } }), null, 'default episode');
});

test('flipCall: a repeated line keeps the last row and adds one fixed note; no strings, no change', () => {
    const ep = episode('openBook');
    const soc = social(ep);
    const spec = soc.pretextNpcs[0];
    const sayId = Object.keys(spec.lines)[0];
    const log = [{ kind: 'say', id: sayId }, { kind: 'ask', id: 'team' }, { kind: 'say', id: sayId }];
    const g = { [stateKey]: { blanks: {}, log } };
    const sent = { kind: 'call', callId: CALL_ID, outcome: 'got_it' };
    const plain = M.flipCall(ep, soc, sent, g);
    const same = M.flipCall(ep, soc, sent, g, null);
    assert.deepEqual(plain.transcript, same.transcript, 'no strings: unchanged');
    assert.equal(plain.transcript.length, 3);
    const noted = M.flipCall(ep, soc, sent, g, ep.strings);
    assert.deepEqual(noted.transcript[0], { who: 'Note', text: 'An earlier answer did not match her screen' });
    assert.equal(noted.transcript.length, 3, 'note + ask + the last say');
    assert.equal(noted.transcript[1].text.startsWith('Asks for'), true, 'the earlier say is dropped, order kept');
    const once = M.flipCall(ep, soc, sent, { [stateKey]: { blanks: {}, log: [log[0], log[1]] } }, ep.strings);
    assert.equal(once.transcript.some((r) => r.who === 'Note'), false, 'no repeat, no note');
});

test('openBook: the launch opens the phone chat at once, no prep card, who prefilled, no returnTo', () => {
    const ep = episode('openBook');
    setup(ep);
    open(ep);
    click('.epr-launch');
    assert.equal(scene(), 'phone-chat');
    const p = cur().params;
    assert.equal(p.npcId, 'leila_servicedesk');
    assert.equal(p.pretextCallId, CALL_ID);
    assert.equal(p.startKnot, 'start');
    assert.equal(p.blanks.who.value, 'gordon_full');
    assert.equal(p.returnTo, undefined);
    assert.equal(errors.length, 0, errors.join('\n'));
});

test('default episode (no callMode): the prep card opens as before', () => {
    const ep = episode();
    setup(ep);
    open(ep);
    click('.epr-launch');
    assert.equal(scene(), 'pretext-prep');
});

test('open book: got_it closes the write stage and opens the flip', async () => {
    const ep = episode('openBook');
    setup(ep);
    open(ep);
    click('.epr-launch');
    await endCall('got_it');
    assert.equal(scene(), 'episode-runner');
    assert.deepEqual(stored(ep.id).sent, { kind: 'call', callId: CALL_ID, outcome: 'got_it' });
    assert.ok(stored(ep.id).done.includes('write'));
});

test('open book: a failed call leaves write open and the kiosk shows Ring again / Carry on', async () => {
    const ep = episode('openBook');
    setup(ep);
    open(ep);
    click('.epr-launch');
    await endCall('reported', { blanks: { who: { value: 'gordon_full', label: 'Gordon McLeish' }, team: { value: 'claims', label: 'Claims' } } });
    assert.equal(scene(), 'episode-runner');
    assert.equal(stored(ep.id).done.includes('write'), false, 'write is still open');
    assert.ok(has('.epr-ring-again'), 'Ring again');
    assert.ok(has('.epr-carry-on'), 'Carry on');
    assert.equal(has('.epr-launch.epr-ring-again') && cur().container.querySelector('.epr-ring-again').textContent, 'Ring again');
    // Ring again: a fresh call with the closed call's blanks and a start knot
    click('.epr-ring-again');
    assert.equal(scene(), 'phone-chat');
    assert.equal(cur().params.startKnot, 'start');
    assert.equal(cur().params.blanks.team.label, 'Claims');
    // A second failed call with the SAME outcome still hands back (the reports counter rose)
    await endCall('reported');
    assert.equal(scene(), 'episode-runner', 'second same-outcome call handed back');
    assert.equal(G()[reportsKey], 2);
    assert.ok(has('.epr-ring-again'));
    // Carry on closes write on the failed outcome
    click('.epr-carry-on');
    assert.deepEqual(stored(ep.id).sent, { kind: 'call', callId: CALL_ID, outcome: 'reported' });
    assert.ok(stored(ep.id).done.includes('write'));
    assert.equal(errors.length, 0, errors.join('\n'));
});

test('open book: Ring again clears the NPC chat history, a resumed call keeps it', async () => {
    const ep = episode('openBook');
    setup(ep);
    const cleared = [];
    window.npcManager = { getNPC: (id) => (id === NPC.id ? NPC : null), clearConversationHistory: (id) => cleared.push(id) };
    open(ep);
    click('.epr-launch');
    assert.deepEqual(cleared, [NPC.id], 'the first call starts clean');
    await endCall('reported', { blanks: { who: { value: 'gordon_full', label: 'Gordon McLeish' } } });
    const before = JSON.stringify(G()[stateKey]);
    click('.epr-ring-again');
    assert.deepEqual(cleared, [NPC.id, NPC.id], 'Ring again clears the last call\'s lines');
    assert.equal(JSON.stringify(G()[stateKey]), before, 'clearing history touches no saved state');
    // A look-up round trip on an open call resumes: no further clear
    G()[stateKey] = { open: true, blanks: {}, log: [] };
    const onComplete = cur().params.onComplete;
    while (FW.currentMinigame) FW.forceCloseMinigame();
    onComplete(false, { aborted: true, viaChild: true });
    await flush();
    assert.equal(cleared.length, 2, 'a resumed call keeps its history');
    assert.equal(errors.length, 0, errors.join('\n'));
});

test('open book: a reload with the call still open resumes it in place, no panel, no startKnot', async () => {
    const ep = episode('openBook');
    setup(ep, { [outcomeKey]: 'reported', [reportsKey]: 1, [stateKey]: { open: true, blanks: { who: { value: 'gordon_full', label: 'G' } }, log: [] } });
    open(ep);
    await flush();
    assert.equal(scene(), 'phone-chat');
    assert.equal('startKnot' in cur().params, false);
    assert.equal(cur().params.blanks.who.label, 'G');
});

test('open book: a missing session record shows the usual launch card, not the panel', () => {
    const ep = episode('openBook');
    setup(ep, { [outcomeKey]: 'reported' });
    open(ep);
    assert.equal(scene(), 'episode-runner');
    assert.equal(has('.epr-ring-again'), false);
    assert.ok(has('.epr-launch'));
});

test('open book: leaving the chat part-way through a look-up (viaChild abort) reopens the call in place', async () => {
    const ep = episode('openBook');
    setup(ep);
    open(ep);
    click('.epr-launch');
    const first = cur();
    G()[stateKey] = { open: true, blanks: {}, log: [] };
    // The chat suspended itself for a look-up and the look-up was shut: the manager releases the
    // suspended parent's onComplete once as an abnormal close through its child.
    const onComplete = first.params.onComplete;
    assert.equal(typeof onComplete, 'function');
    while (FW.currentMinigame) FW.forceCloseMinigame();
    onComplete(false, { aborted: true, viaChild: true });
    await flush();
    assert.equal(scene(), 'phone-chat', 'the call is back');
    assert.equal('startKnot' in cur().params, false, 'resumed, not restarted');
});

test('watchCall: reportsBefore only matters for an open-book watch', async () => {
    const ep = episode();
    setup(ep);
    G()[outcomeKey] = 'reported';
    const saves = [];
    M; // eslint-disable-line no-unused-expressions
    const { watchCall } = await load('minigames/episode-runner/episode-runner-minigame.js');
    watchCall({ episode: ep, callId: CALL_ID, before: 'reported', globals: () => G(), save: (s) => saves.push(s),
        schedule: (fn) => { timers.push(fn); return fn; }, clearScheduled: () => {} });
    G()[reportsKey] = 1;
    runTimers();
    assert.equal(saves.length, 0, 'a default watch ignores the counter');
});

// The authored hint ladder reaches the player on the open-book panel (no prep card shows it there).
const withHints = (ep, hints) => { window.gameScenario.social.pretextNpcs[0].hints = hints; };
const hintText = () => cur().container.querySelector('.epr-panel .pretext-hint')?.textContent ?? null;
const failCall = async (outcome = 'reported') => { await endCall(outcome); };

test('open book: the call-ended panel shows hint 1, 2, 3 by failure count, then holds the last', async () => {
    const ep = episode('openBook');
    setup(ep);
    withHints(ep, ['first nudge', 'second nudge', 'third nudge']);
    open(ep);
    click('.epr-launch');
    await failCall();
    assert.equal(G()[reportsKey], 1);
    assert.equal(hintText(), 'first nudge');
    assert.ok(has('.epr-ring-again'), 'Ring again stays on the panel');
    click('.epr-ring-again');
    await failCall('walked_away');
    assert.equal(hintText(), 'second nudge');
    click('.epr-ring-again');
    await failCall('reported');
    assert.equal(hintText(), 'third nudge');
    click('.epr-ring-again');
    await failCall('reported');
    assert.equal(G()[reportsKey], 4);
    assert.equal(hintText(), 'third nudge', 'further failures stay on the last line');
    assert.equal(cur().container.querySelectorAll('.pretext-hint').length, 1);
    // The hint sits inside the panel that takes focus, before the buttons, and the heading is still the focus target.
    const panel = cur().container.querySelector('.epr-panel');
    assert.ok(panel.querySelector('.pretext-hint'), 'inside the focused panel');
    assert.ok(panel.querySelector('.epr-heading').tabIndex === -1);
    assert.equal(errors.length, 0, errors.join('\n'));
});

test('open book: no hint at count 0, and none when the call authors no hints', async () => {
    const ep = episode('openBook');
    setup(ep);
    withHints(ep, ['first nudge']);
    // A closed call with a zero counter (a state left by an older save): the panel shows, no hint.
    G()[outcomeKey] = 'walked_away';
    G()[stateKey] = { open: false, blanks: {}, log: [] };
    open(ep);
    assert.ok(has('.epr-ring-again'), 'the panel is up');
    assert.equal(hintText(), null, 'counter 0, no hint');
    // No hints authored: a failed call shows the panel without one.
    const ep2 = episode('openBook');
    setup(ep2);
    delete window.gameScenario.social.pretextNpcs[0].hints;
    open(ep2);
    click('.epr-launch');
    await failCall();
    assert.ok(has('.epr-ring-again'));
    assert.equal(hintText(), null);
    assert.equal(errors.length, 0, errors.join('\n'));
});

test('open book: hostile hint text is rendered as text', async () => {
    const ep = episode('openBook');
    setup(ep);
    const evil = '<img src=x onerror="window.__pwned=1"><b>bold</b>';
    withHints(ep, [evil]);
    open(ep);
    click('.epr-launch');
    await failCall();
    assert.equal(hintText(), evil);
    assert.equal(cur().container.querySelectorAll('.epr-panel .pretext-hint img, .epr-panel .pretext-hint b').length, 0);
    assert.equal(window.__pwned, undefined);
});

test('open book: a call that is not openBook keeps its behaviour (no Ring again panel, no hint on the runner)', async () => {
    const ep = episode();
    setup(ep);
    withHints(ep, ['first nudge']);
    open(ep);
    assert.equal(has('.epr-ring-again'), false);
    assert.equal(hintText(), null);
});
