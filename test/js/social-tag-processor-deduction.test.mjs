// The deduction ink tags in the shared tag processor, minigames/helpers/chat-helpers.js
// processGameActionTags (deduction plan 5.3 and 11.2, packet P10-G):
//  #grant_fact, #verdict:<kind>[:<suspect>], #verdict_close, #deduction_favour[:<suspect>],
//  and the pending-reply flush of those state tags (person-chat-minigame.js _flushPendingReply).
// Run with: bin/test-js test/js/social-tag-processor-deduction.test.mjs
//
// Browser modules are copied to a temp dir as .mjs, with the static imports and the lazy
// import() path of apply-actions.js rewritten to the copies.

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'social-tag-deduction-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('systems/global-writer.js', 'global-writer.mjs');
copy('systems/social-intel.js', 'social-intel.mjs', s => s.replace("'./global-writer.js'", "'./global-writer.mjs'"));
copy('utils/escape-html.js', 'escape-html.mjs');
copy('utils/display-dashes.js', 'display-dashes.mjs');
copy('utils/author-html.js', 'author-html.mjs',
    s => s.replace("'./escape-html.js'", "'./escape-html.mjs'").replace("'./display-dashes.js'", "'./display-dashes.mjs'"));
copy('utils/parse-literal.js', 'parse-literal.mjs');
copy('utils/conditional-text.js', 'conditional-text.mjs', s => s.replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
copy('systems/apply-actions.js', 'apply-actions.mjs',
    s => s.replace("'../utils/display-dashes.js'", "'./display-dashes.mjs'")
        .replace("'../utils/conditional-text.js'", "'./conditional-text.mjs'")
        .replace("'../utils/author-html.js'", "'./author-html.mjs'")
        .replace("'./global-writer.js'", "'./global-writer.mjs'")
        .replace("'./social-intel.js'", "'./social-intel.mjs'"));
copy('utils/room-display-name.js', 'room-display-name.mjs');
copy('utils/global-condition.js', 'global-condition.mjs', s => s.replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
copy('utils/portrait-variants.js', 'portrait-variants.mjs', s => s.replace("'./global-condition.js'", "'./global-condition.mjs'"));
copy('systems/combat-input.js', 'combat-input.mjs');
const chatSrc = readFileSync(join(js, 'minigames/helpers/chat-helpers.js'), 'utf8');
copy('minigames/helpers/chat-helpers.js', 'chat-helpers.mjs',
    s => s.replace("'../../utils/room-display-name.js'", "'./room-display-name.mjs'")
        .replace("'../../utils/portrait-variants.js'", "'./portrait-variants.mjs'")
        .replace("'../../systems/combat-input.js'", "'./combat-input.mjs'")
        .replace("import('../../systems/apply-actions.js')", "import('./apply-actions.mjs')"));
copy('minigames/person-chat/person-chat-pending-reply.js', 'pending-reply.mjs');

const url = (n) => pathToFileURL(join(dir, n)).href;
const { processGameActionTags, isVerdictTag, questTagPending } = await import(url('chat-helpers.mjs'));
const { splitReplyTags, partitionSlowTags, tagAction } = await import(url('pending-reply.mjs'));

const SCENARIO = { social: { intelFacts: { x: { label: 'The x fact' } } } };
const drain = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)); };

/** Poll (each setImmediate, up to 2 s) until cond() is truthy; the assertion that follows still decides. */
const until = async (cond, ms = 2000) => {
    const end = Date.now() + ms;
    while (!cond() && Date.now() < end) await new Promise(r => setImmediate(r));
};

/** A fresh window. runtime: true installs a recording deductionRuntime stub. */
function setup({ runtime = true, npcId = 'npc_a' } = {}) {
    const calls = [];
    const alerts = [];
    const rt = {
        grantFact: (...a) => { calls.push(['grantFact', ...a]); },
        recordVerdict: async (...a) => { calls.push(['recordVerdict:start', ...a]); await Promise.resolve(); calls.push(['recordVerdict:end']); },
        close: async (...a) => { calls.push(['close', ...a]); },
        doFavour: (...a) => { calls.push(['doFavour', ...a]); },
        doQuest: async (...a) => { calls.push(['doQuest:start', ...a]); await Promise.resolve(); calls.push(['doQuest:end']); return rt.questAnswer; },
        questAnswer: { ok: true },
        reportIn: async () => { calls.push(['reportIn:start']); await Promise.resolve(); calls.push(['reportIn:end']); return rt.reportAnswer; },
        reportAnswer: { ok: true },
        questAsk: async (...a) => { calls.push(['questAsk:start', ...a]); await Promise.resolve(); calls.push(['questAsk:end']); return rt.askAnswer; },
        askAnswer: { ok: true }
    };
    globalThis.window = {
        gameScenario: SCENARIO,
        gameState: { globalVariables: {} },
        NPCGameBridge: {},
        currentConversationNPCId: npcId,
        gameAlert: (body, kind, title) => alerts.push([body, kind, title]),
        eventDispatcher: { emit() {} },
        addEventListener() {},
        removeEventListener() {}
    };
    if (runtime) window.deductionRuntime = rt;
    return { calls, alerts, g: window.gameState.globalVariables };
}
const run = (tags, options) => processGameActionTags(tags, {}, options);

test('#grant_fact with the runtime calls grantFact once with the conversation npcId', async () => {
    const { calls } = setup();
    await run(['grant_fact:x']);
    await drain();
    assert.deepEqual(calls, [['grantFact', 'x', { source: 'ink', npcId: 'npc_a' }]]);
});

test('#grant_fact npcId comes from options first', async () => {
    const { calls } = setup();
    await run(['grant_fact:x'], { npcId: 'npc_b' });
    assert.deepEqual(calls[0][2], { source: 'ink', npcId: 'npc_b' });
});

test('#grant_fact without the runtime grants through applyActions, Noted once, nothing on a repeat', async () => {
    const { alerts, g } = setup({ runtime: false });
    await run(['grant_fact:x']);
    await until(() => g.se_intel_x === true && alerts.length >= 1);
    assert.equal(g.se_intel_x, true);
    assert.deepEqual(alerts, [['The x fact', 'info', 'Noted']]);
    await run(['grant_fact:x']);
    await drain();
    assert.equal(alerts.length, 1, 'a repeat toasts nothing');
});

test('#grant_fact on an unknown fact warns and writes nothing', async () => {
    const { alerts, g } = setup({ runtime: false });
    await run(['grant_fact:nope']);
    await drain();
    assert.deepEqual(g, {});
    assert.equal(alerts.length, 0);
});

test('no new case awaits: #grant_fact then #set_global sets y in the same tick', async () => {
    for (const runtime of [true, false]) {
        const { g } = setup({ runtime });
        const p = run(['grant_fact:x', 'set_global:y:true']);
        assert.equal(g.y, true, `y set synchronously (runtime ${runtime})`);
        await p;
    }
});

test('#verdict:accuse records guilty on the conversation NPC', async () => {
    const { calls } = setup();
    await run(['verdict:accuse']);
    assert.deepEqual(calls[0], ['recordVerdict:start', 'npc_a', 'guilty', 'accuse', { source: 'ink' }]);
});

test('#verdict:report:s2 and #verdict:accuse:s2 name s2', async () => {
    const { calls } = setup();
    await run(['verdict:report:s2', 'verdict:accuse:s2']);
    const starts = calls.filter(c => c[0] === 'recordVerdict:start');
    assert.deepEqual(starts[0].slice(1), ['s2', 'guilty', 'report', { source: 'ink' }]);
    assert.deepEqual(starts[1].slice(1), ['s2', 'guilty', 'accuse', { source: 'ink' }]);
});

test('#verdict:trust records clear; #verdict:trust:s2 names s2', async () => {
    const { calls } = setup();
    await run(['verdict:trust', 'verdict:trust:s2']);
    const starts = calls.filter(c => c[0] === 'recordVerdict:start');
    assert.deepEqual(starts[0].slice(1), ['npc_a', 'clear', 'trust', { source: 'ink' }]);
    assert.deepEqual(starts[1].slice(1), ['s2', 'clear', 'trust', { source: 'ink' }]);
});

test('#verdict is awaited: the next tag runs after the verdict settles', async () => {
    const { calls, g } = setup();
    window.deductionRuntime.recordVerdict = async () => { await new Promise(r => setImmediate(r)); calls.push(['verdict done', { ...g }]); };
    await run(['verdict:accuse', 'set_global:after:true']);
    assert.deepEqual(calls[0], ['verdict done', {}], 'set_global had not run yet');
    assert.equal(g.after, true);
});

test('#verdict_close calls close; #deduction_favour (the conversation NPC) and :s3 call doFavour', async () => {
    const { calls } = setup();
    await run(['verdict_close', 'deduction_favour', 'deduction_favour:s3']);
    assert.deepEqual(calls, [['close', { source: 'ink' }], ['doFavour', 'npc_a'], ['doFavour', 's3']]);
});

test('two tags on one line run in order', async () => {
    const { calls } = setup();
    await run(['verdict:report:s2', 'verdict_close']);
    assert.deepEqual(calls.map(c => c[0]), ['recordVerdict:start', 'recordVerdict:end', 'close']);
});

test('without window.deductionRuntime each deduction tag warns and does nothing else', async () => {
    const { g } = setup({ runtime: false });
    const results = await run(['verdict:accuse', 'verdict:trust:s2', 'verdict_close', 'deduction_favour:s3']);
    assert.equal(results.length, 4);
    for (const r of results) {
        assert.equal(r.success, false);
        assert.match(r.message, /^⚠️/);
    }
    assert.deepEqual(g, {});
});

test('chat-helpers.js has no new top-level import', () => {
    const imports = chatSrc.split('\n').filter(l => /^import\s/.test(l));
    assert.equal(imports.length, 3, imports.join('\n'));
    assert.ok(!imports.some(l => /apply-actions|social-intel|deduction/.test(l)));
});

// --- the pending-reply flush ---------------------------------------------------------

const pcSrc = readFileSync(join(js, 'minigames/person-chat/person-chat-minigame.js'), 'utf8');
function method(name, params) {
    const m = pcSrc.match(new RegExp(`\\n    ${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    return new Function(...Object.keys(params), `return function (${m[1]}) {\n${m[2]}\n};`)(...Object.values(params));
}

function flushHarness() {
    const env = setup({ npcId: 'someone_else' });
    const deps = {
        processGameActionTags, pushSetGlobalsToStory: () => {}, isVerdictTag: () => false, pushDeductionGlobalsToStory: () => {}, splitReplyTags, partitionSlowTags, tagAction, window,
        npcConversationStateManager: { saveNPCState() {} }, rememberShownText: () => {}, markClosedByExit: () => {},
        isExitTag: t => /^(exit|end)_conversation\b/i.test(String(t).trim()),
        isSessionOverlayShowing: () => false, onSessionOverlayClosed: () => () => {},
        DIALOGUE_AUTO_ADVANCE_DELAY: 1500
    };
    const o = {
        npcId: 'sorensen', ui: {}, inkEngine: null, isClickThroughMode: true,
        autoAdvanceTimer: null, pendingContinueCallback: null, isProcessingDialogue: false,
        _tagOptions() { return {}; },
        // MI2 npcstate settle helpers the lifted methods call (no-ops here)
        _trackTags(run) { return run; }, _settle() {}, _showChoices(c) { this.ui.showChoices?.(c); },
        createDialogueBlocks: () => [], displayDialogueBlocksSequentially() {}
    };
    o.scheduleDialogueAdvance = method('scheduleDialogueAdvance', deps);
    o._deferReply = method('_deferReply', deps);
    o._flushPendingReply = method('_flushPendingReply', deps);
    o._dropPageHideHook = method('_dropPageHideHook', deps);
    o._inkLaunchWaiting = method('_inkLaunchWaiting', deps);
    o.displayAccumulatedDialogue = method('displayAccumulatedDialogue', deps);
    return { o, ...env };
}

test('splitReplyTags puts the deduction tags among the state tags', () => {
    const tags = ['grant_fact:x', 'verdict:trust:s2', 'verdict:accuse', 'verdict_close', 'deduction_favour', 'deduction_favour:s3', 'portrait:wary'];
    const { state, presentation } = splitReplyTags(tags);
    assert.deepEqual(state, tags.slice(0, 6));
    assert.deepEqual(presentation, ['portrait:wary']);
    assert.deepEqual(partitionSlowTags(state).slow, [], 'none is a slow tag');
});

test('a flushed reply with #verdict:report:s2 #verdict_close calls recordVerdict then close once', async () => {
    const { o, calls } = flushHarness();
    o._deferReply({ text: 'Done.', tags: ['speaker:sorensen', 'verdict:report:s2', 'verdict_close'] });
    o._flushPendingReply();
    await drain();
    assert.deepEqual(calls.map(c => c[0]), ['recordVerdict:start', 'recordVerdict:end', 'close']);
    assert.deepEqual(calls[0].slice(1), ['s2', 'guilty', 'report', { source: 'ink' }]);
    o._flushPendingReply();
    await drain();
    assert.equal(calls.filter(c => c[0] === 'close').length, 1, 'a second flush does not repeat it');
});

test('a flushed #verdict:trust:s2 calls recordVerdict once', async () => {
    const { o, calls } = flushHarness();
    o._deferReply({ text: 'x', tags: ['verdict:trust:s2'] });
    o._flushPendingReply();
    await drain();
    const starts = calls.filter(c => c[0] === 'recordVerdict:start');
    assert.equal(starts.length, 1);
    assert.deepEqual(starts[0].slice(1), ['s2', 'clear', 'trust', { source: 'ink' }]);
});

test('a flushed #deduction_favour runs once and not again when the reply is later shown', async () => {
    const { o, calls } = flushHarness();
    const reply = { text: 'Leave it with me.', tags: ['speaker:sorensen', 'deduction_favour'], choices: [], canContinue: false };
    o._deferReply(reply);
    o._flushPendingReply({ keepPending: true });     // pagehide
    await drain();
    assert.equal(calls.filter(c => c[0] === 'doFavour').length, 1);
    o.displayAccumulatedDialogue(reply);             // the reply is shown after a restore
    await drain();
    assert.equal(calls.filter(c => c[0] === 'doFavour').length, 1, 'not run a second time');
});

test('bare #deduction_favour names options.npcId before the conversation NPC', async () => {
    const { calls } = setup();
    await run(['deduction_favour'], { npcId: 'npc_b' });
    assert.deepEqual(calls, [['doFavour', 'npc_b']]);
});

// Personal quests (S4): #quest:<suspect> is awaited so the next ink line sees pq_<s>_handed / pq_<s>_revealed.
test('#quest:<s> is awaited and calls doQuest with that suspect; a bare #quest names options.npcId', async () => {
    const { calls } = setup();
    const results = await run(['quest:s3']);
    assert.deepEqual(calls.map(c => c[0]), ['doQuest:start', 'doQuest:end'], 'finished before run() resolved');
    assert.deepEqual(calls[0].slice(0, 2), ['doQuest:start', 's3']);
    assert.deepEqual(calls[0][2], { signal: null }, 'no chat close signal given');
    assert.equal(results[0].success, true);
    assert.equal(window.gameState.globalVariables.pq_s3_refused, '', 'a landed hand-in clears any refusal');
    calls.length = 0;
    await run(['quest'], { npcId: 'npc_b' });
    assert.deepEqual(calls[0].slice(0, 2), ['doQuest:start', 'npc_b']);
});

test('a refused #quest reports failure without throwing; without the runtime it warns and does nothing', async () => {
    const refused = setup();
    window.deductionRuntime.questAnswer = { ok: false, error: 'steps' };
    const results = await run(['quest:s3']);
    assert.equal(results[0].success, false);
    assert.match(results[0].message, /steps/);
    assert.equal(window.gameState.globalVariables.pq_s3_refused, 'steps', 'the ink reads the refusal code');
    assert.equal(refused.alerts.length, 0);
    setup({ runtime: false });
    const none = await run(['quest:s3']);
    assert.notEqual(none[0].success, true);
});

test('a #quest the player kept writes pq_<s>_refused = kept, and the next landed one clears it', async () => {
    setup();
    window.deductionRuntime.questAnswer = { ok: false, error: 'kept' };
    await run(['quest:s3']);
    assert.equal(window.gameState.globalVariables.pq_s3_refused, 'kept');
    window.deductionRuntime.questAnswer = { ok: true };
    await run(['quest:s3']);
    assert.equal(window.gameState.globalVariables.pq_s3_refused, '');
});

test('a second #quest while the hand-over is still running waits and reads the same settled outcome', async () => {
    setup();
    window.gameState.globalVariables.pq_s3_refused = '';
    let settle;
    const running = new Promise((resolve) => { settle = resolve; });
    window.deductionRuntime.doQuest = () => running;
    let secondDone = false;
    const first = run(['quest:s3']);
    const second = run(['quest:s3']).then((r) => { secondDone = true; return r; });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(secondDone, false, 'the ink after the second tag waits');
    settle({ ok: false, error: 'steps' });
    await first;
    assert.notEqual((await second)[0].success, true);
    assert.equal(window.gameState.globalVariables.pq_s3_refused, 'steps');
});

test('handin-close: a #quest closed before the yes writes no refusal; the chat\'s close signal reaches doQuest', async () => {
    const { calls } = setup();
    window.gameState.globalVariables.pq_s3_refused = 'kept';
    window.deductionRuntime.questAnswer = { ok: false, error: 'closed' };
    const c = new AbortController();
    const results = await run(['quest:s3'], { closedSignal: c.signal });
    assert.equal(calls[0][2].signal, c.signal);
    assert.notEqual(results[0].success, true);
    assert.equal(window.gameState.globalVariables.pq_s3_refused, 'kept', 'left as it was: no line the player did not choose');
});

test('handin-close: questTagPending holds the running tag (its write included) until it finishes', async () => {
    setup();
    window.gameState.globalVariables.pq_s3_refused = 'kept';
    let settle;
    window.deductionRuntime.doQuest = () => new Promise((resolve) => { settle = resolve; });
    assert.equal(questTagPending('s3'), null);
    const first = run(['quest:s3']);
    await new Promise((resolve) => setImmediate(resolve));
    const pending = questTagPending('s3');
    assert.ok(pending && typeof pending.then === 'function', 'pending while the hand-in runs');
    assert.equal(questTagPending('s4'), null);
    settle({ ok: true });
    await pending;
    assert.equal(window.gameState.globalVariables.pq_s3_refused, '', 'the write is done when the pending promise resolves');
    await first;
    assert.equal(questTagPending('s3'), null, 'gone once the tag finished');
});

test('a #quest with no board to run it writes pq_<s>_refused = ignored, so the ink never plays the success line', async () => {
    setup({ runtime: false });
    const results = await run(['quest:s3']);
    assert.notEqual(results[0].success, true);
    assert.equal(window.gameState.globalVariables.pq_s3_refused, 'ignored');
});

// Relic quests: #quest_ask:<suspect> is awaited so the next ink line sees the server's pq_<s>_wants.
test('#quest_ask:<s> is awaited and calls questAsk; a bare #quest_ask names options.npcId; it never calls doQuest', async () => {
    const { calls } = setup();
    const results = await run(['quest_ask:s3']);
    assert.deepEqual(calls.map(c => c[0]), ['questAsk:start', 'questAsk:end'], 'finished before run() resolved');
    assert.deepEqual(calls[0], ['questAsk:start', 's3']);
    assert.equal(results[0].success, true);
    assert.equal(window.gameState.globalVariables.pq_s3_refused, '');
    calls.length = 0;
    await run(['quest_ask'], { npcId: 'npc_b' });
    assert.deepEqual(calls[0], ['questAsk:start', 'npc_b']);
});

test('a refused or offline #quest_ask writes the reason to pq_<s>_refused; with no board it is ignored', async () => {
    setup();
    window.deductionRuntime.askAnswer = { ok: false, reason: 'out_of_reach' };
    const results = await run(['quest_ask:s3']);
    assert.equal(results[0].success, false);
    assert.equal(window.gameState.globalVariables.pq_s3_refused, 'out_of_reach');
    window.deductionRuntime.askAnswer = { ok: false };
    await run(['quest_ask:s3']);
    assert.equal(window.gameState.globalVariables.pq_s3_refused, 'request');
    setup({ runtime: false });
    const none = await run(['quest_ask:s3']);
    assert.notEqual(none[0].success, true);
    assert.equal(window.gameState.globalVariables.pq_s3_refused, 'ignored');
});

test('isVerdictTag matches #quest_ask: so the next line waits for pq_<s>_wants', () => {
    assert.equal(isVerdictTag('quest_ask:ded_pq_ross'), true);
    assert.equal(isVerdictTag('quest_ask'), true, 'a bare #quest_ask waits too');
    assert.equal(isVerdictTag(' quest_ask '), true);
    assert.equal(isVerdictTag('quest_asked:x'), false);
});

test('isVerdictTag matches a bare #quest, so the line after it sees pq_<s>_handed', () => {
    assert.equal(isVerdictTag('quest'), true);
    assert.equal(isVerdictTag(' quest '), true);
    assert.equal(isVerdictTag('quests:x'), false);
});

test('isVerdictTag matches #quest: so the ink waits for the answer like a verdict', () => {
    assert.equal(isVerdictTag('quest:ded_pq_ross'), true);
    assert.equal(isVerdictTag('verdict:accuse:s'), true);
    assert.equal(isVerdictTag('portrait:wary'), false);
});

test('isVerdictTag matches #report_in: (the colon form) so the ink holds the next line for the answer', () => {
    assert.equal(isVerdictTag('report_in:'), true);
    assert.equal(isVerdictTag(' Report_In : '), true);
    assert.equal(isVerdictTag('report_in'), false, 'the colon is part of the tag shape');
});

test('#report_in: is awaited and calls rt.reportIn once; a failure reports not-ok without throwing', async () => {
    const { calls } = setup();
    const results = await run(['report_in:']);
    assert.deepEqual(calls.map(c => c[0]), ['reportIn:start', 'reportIn:end'], 'finished before run() resolved');
    assert.equal(results[0].success, true);
    calls.length = 0;
    window.deductionRuntime.reportAnswer = { ok: false };
    const failed = await run(['report_in:']);
    assert.equal(failed[0].success, false);
});

test('#report_in: with no board sets pq_report_failed so the ink never plays the success line', async () => {
    setup({ runtime: false });
    const results = await run(['report_in:']);
    assert.notEqual(results[0].success, true);
    assert.equal(window.gameState.globalVariables.pq_report_failed, true);
});

test('quest_reveal emits quest_reveal:<npc> on a reload, and nothing while that NPC\'s chat is open', async () => {
    const { applyActions } = await import(url('apply-actions.mjs'));
    setup();
    const seen = [];
    window.eventDispatcher = { emit: (name, data) => seen.push([name, data.npc]) };
    await applyActions([{ type: 'quest_reveal', npc: 'ded_pq_ross' }]);
    await drain();
    assert.deepEqual(seen, [['quest_reveal:ded_pq_ross', 'ded_pq_ross'], ['quest_reveal', 'ded_pq_ross']]);
    seen.length = 0;
    window.MinigameFramework = { currentMinigame: { npcId: 'ded_pq_ross' } };
    await applyActions([{ type: 'quest_reveal', npc: 'ded_pq_ross' }]);
    await drain();
    assert.deepEqual(seen, [], 'the open chat is already on the reveal lines');
});

test('quest_reveal holds the walk-out until the reveal chat closes; lose_ally does not walk her out meanwhile', async () => {
    const { applyActions } = await import(url('apply-actions.mjs'));
    setup();
    const handlers = {};
    const walked = [];
    window.eventDispatcher = {
        emit() {},
        on: (n, f) => { handlers[n] = f; },
        off: (n) => { delete handlers[n]; }
    };
    window.npcManager = { getNPC: () => ({}) };
    window.npcBehaviorManager = { walkNPCOut: (id) => walked.push(id), setNPCVisible: () => {} };
    window.MinigameFramework = { currentMinigame: { npcId: 'ded_hold_a' } };
    await applyActions([{ type: 'quest_reveal', npc: 'ded_hold_a' }, { type: 'lose_ally', npc: 'ded_hold_a', leave: true }]);
    assert.deepEqual(walked, [], 'she stays while the chat is open');
    window.MinigameFramework.currentMinigame = null;
    handlers.minigame_ended({ npcId: 'ded_hold_a', closedByPlayer: true });
    assert.deepEqual(walked, ['ded_hold_a'], 'she leaves when the chat closes');
    handlers.minigame_ended && handlers.minigame_ended({ npcId: 'ded_hold_a', closedByPlayer: true });
    assert.deepEqual(walked, ['ded_hold_a'], 'once');
});

test('the lose_ally toast waits for the reveal chat to close; without a reveal it shows at once', async () => {
    const { applyActions } = await import(url('apply-actions.mjs'));
    const a = setup();
    const handlers = {};
    window.eventDispatcher = { emit() {}, on: (n, f) => { handlers[n] = f; }, off: (n) => { delete handlers[n]; } };
    window.npcManager = { getNPC: () => ({}) };
    window.npcBehaviorManager = { walkNPCOut() {}, setNPCVisible() {} };
    window.MinigameFramework = { currentMinigame: { npcId: 'ded_toast_npc' } };
    await applyActions([{ type: 'quest_reveal', npc: 'ded_toast_npc', quest: 'ded_toast_q' },
        { type: 'lose_ally', npc: 'ded_toast_npc', leave: true, text: 'She is gone.' }]);
    assert.deepEqual(a.alerts, [], 'her lines are still on screen: no toast yet');
    window.MinigameFramework.currentMinigame = null;
    handlers.minigame_ended({ npcId: 'ded_toast_npc', closedByPlayer: true });
    assert.deepEqual(a.alerts.map((x) => x[0]), ['She is gone.'], 'the toast lands on the close');
    handlers.minigame_ended && handlers.minigame_ended({ npcId: 'ded_toast_npc', closedByPlayer: true });
    assert.equal(a.alerts.length, 1, 'once');
    await applyActions([{ type: 'lose_ally', npc: 'ded_plain_npc', text: 'Plain.' }]);
    assert.deepEqual(a.alerts.map((x) => x[0]), ['She is gone.', 'Plain.'], 'a lose_ally with no reveal toasts at once');
});

test('a replayed quest_reveal with no chat to open still lets her leave after the wait', async () => {
    const { applyActions } = await import(url('apply-actions.mjs'));
    setup();
    const seen = [];
    const walked = [];
    window.eventDispatcher = { emit: (n) => seen.push(n), on() {}, off() {} };
    window.npcManager = { getNPC: () => ({}) };
    window.npcBehaviorManager = { walkNPCOut: (id) => walked.push(id), setNPCVisible: () => {} };
    window.MinigameFramework = { currentMinigame: null };
    const realSet = globalThis.setTimeout;
    let fire = null;
    globalThis.setTimeout = (f) => { fire = f; return { unref() {} }; };
    try {
        await applyActions([{ type: 'quest_reveal', npc: 'ded_hold_b' }, { type: 'lose_ally', npc: 'ded_hold_b' }]);
    } finally { globalThis.setTimeout = realSet; }
    assert.deepEqual(seen, ['quest_reveal:ded_hold_b', 'quest_reveal']);
    assert.deepEqual(walked, [], 'held while the replay chat is expected');
    fire();
    assert.deepEqual(walked, ['ded_hold_b']);
});

test('closing the reveal chat before its last line sets pq_<quest>_seen once; a finished chat is left alone', async () => {
    const { applyActions } = await import(url('apply-actions.mjs'));
    setup();
    const handlers = {};
    const walked = [];
    window.eventDispatcher = { emit() {}, on: (n, f) => { handlers[n] = f; }, off: (n) => { delete handlers[n]; } };
    window.npcManager = { getNPC: () => ({}) };
    window.npcBehaviorManager = { walkNPCOut: (id) => walked.push(id), setNPCVisible: () => {} };
    window.gameState = window.gameState || {};
    window.gameState.globalVariables = window.gameState.globalVariables || {};
    const g = window.gameState.globalVariables;
    // the player closes the forced chat early (quest id differs from the npc id on purpose)
    window.MinigameFramework = { currentMinigame: { npcId: 'ded_early_npc' } };
    await applyActions([{ type: 'quest_reveal', npc: 'ded_early_npc', quest: 'ded_early_q' }, { type: 'lose_ally', npc: 'ded_early_npc', leave: true }]);
    assert.notEqual(g.pq_ded_early_q_seen, true, 'open chat: not seen yet');
    window.MinigameFramework.currentMinigame = null;
    handlers.minigame_ended({ npcId: 'ded_early_npc', closedByPlayer: true, success: false });
    assert.equal(g.pq_ded_early_q_seen, true, 'the player closing it early counts as seen');
    assert.deepEqual(walked, ['ded_early_npc'], 'and she walks out');
    // a chat that reached its last line already set it: no second write
    g.pq_ded_done_seen = true;
    let writes = 0;
    const desc = Object.getOwnPropertyDescriptor(g, 'pq_ded_done_seen');
    Object.defineProperty(g, 'pq_ded_done_seen', { get: () => desc.value, set: () => { writes++; }, configurable: true, enumerable: true });
    window.MinigameFramework = { currentMinigame: { npcId: 'ded_done_npc' } };
    await applyActions([{ type: 'quest_reveal', npc: 'ded_done_npc', quest: 'ded_done' }]);
    window.MinigameFramework.currentMinigame = null;
    handlers.minigame_ended({ npcId: 'ded_done_npc', success: true, conversationEnded: true });
    assert.equal(writes, 0);
    assert.deepEqual(walked, ['ded_early_npc', 'ded_done_npc']);
});

/** A fake clock for the reveal's timers: setTimeout calls are queued and run by hand, oldest first. */
function fakeTimers() {
    const real = globalThis.setTimeout, realClear = globalThis.clearTimeout;
    const q = [];
    globalThis.setTimeout = (f, ms) => { const t = { f, ms, live: true, unref() {} }; q.push(t); return t; };
    globalThis.clearTimeout = (t) => { if (t) t.live = false; };
    return {
        restore() { globalThis.setTimeout = real; globalThis.clearTimeout = realClear; },
        pending: () => q.filter(t => t.live),
        // run the newest live timer
        fire() { const t = q.filter(x => x.live).pop(); if (t) { t.live = false; t.f(); } return !!t; }
    };
}

function revealSetup(npc, quest) {
    setup();
    const handlers = {};
    const emitted = [];
    const walked = [];
    window.eventDispatcher = {
        emit: (n, d) => emitted.push(n), on: (n, f) => { handlers[n] = f; }, off: (n) => { delete handlers[n]; }
    };
    window.npcManager = { getNPC: () => ({}) };
    window.npcBehaviorManager = { walkNPCOut: (id) => walked.push(id), setNPCVisible: () => {} };
    window.MinigameFramework = { currentMinigame: null };
    return { handlers, emitted, walked, g: window.gameState.globalVariables, quest, npc };
}

test('quest_reveal waits for the Resume card and an open title-screen minigame, then opens the chat', async () => {
    const { applyActions } = await import(url('apply-actions.mjs'));
    const r = revealSetup('ded_wait_npc', 'ded_wait_q');
    window.breakEscapeSessionOverlayShowing = true;
    window.MinigameFramework = { currentMinigame: { npcId: undefined, constructor: { name: 'TitleScreenMinigame' } } };
    const clock = fakeTimers();
    try {
        await applyActions([{ type: 'quest_reveal', npc: 'ded_wait_npc', quest: 'ded_wait_q' }, { type: 'lose_ally', npc: 'ded_wait_npc', leave: true }]);
        assert.deepEqual(r.emitted, [], 'the Resume card is up: nothing opens the chat over it');
        clock.fire();
        assert.deepEqual(r.emitted, [], 'still blocked on the next look');
        window.breakEscapeSessionOverlayShowing = false;
        clock.fire();
        assert.deepEqual(r.emitted, [], 'the title-screen minigame is still open: opening the chat would end it');
        window.MinigameFramework.currentMinigame = null;
        r.handlers.minigame_ended({ npcId: null, success: true });   // the title screen closes
        clock.fire();
        assert.deepEqual(r.emitted, ['quest_reveal:ded_wait_npc', 'quest_reveal'], 'the replay opens once they are dealt with');
        assert.notEqual(r.g.pq_ded_wait_q_seen, true, 'not seen until the player has had the chat');
        assert.deepEqual(r.walked, [], 'she stays in the hall meanwhile');
    } finally { clock.restore(); delete window.breakEscapeSessionOverlayShowing; }
});

test('quest_reveal waits while a scene has closed talk, then opens the chat once talk is back', async () => {
    const { applyActions } = await import(url('apply-actions.mjs'));
    const r = revealSetup('ded_shut_npc', 'ded_shut_q');
    let closed = true;
    window.talkClosed = { talkClosedByScene: () => closed };
    const clock = fakeTimers();
    try {
        await applyActions([{ type: 'quest_reveal', npc: 'ded_shut_npc', quest: 'ded_shut_q' }, { type: 'lose_ally', npc: 'ded_shut_npc', leave: true }]);
        clock.fire();
        clock.fire();
        assert.deepEqual(r.emitted, [], 'talk is closed: the chat is held, however long it takes');
        assert.deepEqual(r.walked, [], 'the 4 s fallback does not walk her out unheard');
        assert.notEqual(r.g.pq_ded_shut_q_seen, true);
        closed = false;
        clock.fire();
        assert.deepEqual(r.emitted, ['quest_reveal:ded_shut_npc', 'quest_reveal'], 'the chat opens when talk is back');
    } finally { clock.restore(); delete window.talkClosed; }
});

test('quest_reveal waits while the member is hidden or gone, then opens the chat once they are back (tide R1 m5)', async () => {
    const { applyActions } = await import(url('apply-actions.mjs'));
    const r = revealSetup('ded_away_npc', 'ded_away_q');
    const rec = { isVisible: false, _sprite: { visible: false, scene: {} } };
    let hiddenByMapping = true;
    window.npcManager = { getNPC: () => rec, isHiddenByMapping: () => hiddenByMapping };
    const clock = fakeTimers();
    try {
        await applyActions([{ type: 'quest_reveal', npc: 'ded_away_npc', quest: 'ded_away_q' }, { type: 'lose_ally', npc: 'ded_away_npc', leave: true }]);
        clock.fire();
        clock.fire();
        assert.deepEqual(r.emitted, [], 'hidden: no chat opens with someone who is not there');
        assert.deepEqual(r.walked, [], 'the 4 s fallback does not walk her out unheard');
        hiddenByMapping = false;
        rec.isVisible = true;
        clock.fire();
        assert.deepEqual(r.emitted, [], 'record visible but the sprite still hidden: held');
        rec._sprite = { visible: true, scene: null };
        clock.fire();
        assert.deepEqual(r.emitted, [], 'a destroyed sprite is gone: held');
        rec._sprite = { visible: true, scene: {} };
        clock.fire();
        assert.deepEqual(r.emitted, ['quest_reveal:ded_away_npc', 'quest_reveal'], 'the chat opens once she is back');
        assert.notEqual(r.g.pq_ded_away_q_seen, true);
    } finally { clock.restore(); }
});

test('a reveal chat ended by another minigame stays pending: no seen, no walk-out, and it opens again', async () => {
    const { applyActions } = await import(url('apply-actions.mjs'));
    const r = revealSetup('ded_pre_npc', 'ded_pre_q');
    window.MinigameFramework = { currentMinigame: { npcId: 'ded_pre_npc' } };
    const clock = fakeTimers();
    try {
        await applyActions([{ type: 'quest_reveal', npc: 'ded_pre_npc', quest: 'ded_pre_q' }, { type: 'lose_ally', npc: 'ded_pre_npc', leave: true }]);
        // another minigame takes over: the framework ends the chat with displaced set, then installs the new one
        window.MinigameFramework.currentMinigame = null;
        r.handlers.minigame_ended({ npcId: 'ded_pre_npc', success: false, closedByPlayer: false, displaced: true });
        window.MinigameFramework.currentMinigame = { npcId: undefined };
        assert.notEqual(r.g.pq_ded_pre_q_seen, true, 'displaced: not seen');
        assert.deepEqual(r.walked, [], 'displaced: she does not leave');
        clock.fire();
        assert.deepEqual(r.emitted, [], 'the other minigame is still open');
        // a hit or a knockout ends it with no displaced flag and no player close: also not seen
        window.MinigameFramework.currentMinigame = null;
        r.handlers.minigame_ended({ npcId: null, success: true });
        clock.fire();
        assert.deepEqual(r.emitted, ['quest_reveal:ded_pre_npc', 'quest_reveal'], 'the replay runs again when it closes');
        window.MinigameFramework.currentMinigame = { npcId: 'ded_pre_npc' };
        window.MinigameFramework.currentMinigame = null;
        r.handlers.minigame_ended({ npcId: 'ded_pre_npc', success: false, closedByPlayer: false, displaced: false });
        assert.notEqual(r.g.pq_ded_pre_q_seen, true, 'a forced end (hit, knockout) is not the player closing it');
        assert.deepEqual(r.walked, []);
    } finally { clock.restore(); }
});

test('a reveal chat the player closes (X / Esc) is seen and she walks out; the last line is seen once', async () => {
    const { applyActions } = await import(url('apply-actions.mjs'));
    const r = revealSetup('ded_own_npc', 'ded_own_q');
    window.MinigameFramework = { currentMinigame: { npcId: 'ded_own_npc' } };
    await applyActions([{ type: 'quest_reveal', npc: 'ded_own_npc', quest: 'ded_own_q' }, { type: 'lose_ally', npc: 'ded_own_npc', leave: true }]);
    window.MinigameFramework.currentMinigame = null;
    r.handlers.minigame_ended({ npcId: 'ded_own_npc', success: false, closedByPlayer: true, displaced: false });
    assert.equal(r.g.pq_ded_own_q_seen, true);
    assert.deepEqual(r.walked, ['ded_own_npc']);
    // the last line: success with conversationEnded; the second ended event changes nothing
    window.MinigameFramework.currentMinigame = { npcId: 'ded_end_npc' };
    await applyActions([{ type: 'quest_reveal', npc: 'ded_end_npc', quest: 'ded_end_q' }]);
    window.MinigameFramework.currentMinigame = null;
    const ended = r.handlers.minigame_ended;
    ended({ npcId: 'ded_end_npc', success: true, conversationEnded: true });
    ended({ npcId: 'ded_end_npc', success: true, conversationEnded: true });
    assert.equal(r.g.pq_ded_end_q_seen, true);
    assert.deepEqual(r.walked, ['ded_own_npc', 'ded_end_npc'], 'once');
});

/** A reveal with the chat that ran the #quest line still open: that line is number 3 in the chat. */
async function taggedReveal(npc, quest, shownAtArrival = 3) {
    const { applyActions } = await import(url('apply-actions.mjs'));
    const r = revealSetup(npc, quest);
    const chat = { npcId: npc, _questTagLine: 3, _lineSeq: shownAtArrival, _conversationOverAt: 0 };
    window.MinigameFramework = { currentMinigame: chat };
    await applyActions([{ type: 'quest_reveal', npc, quest }, { type: 'lose_ally', npc, leave: true }]);
    const end = (detail = { closedByPlayer: true }) => {
        window.MinigameFramework.currentMinigame = null;
        r.handlers.minigame_ended?.({ npcId: npc, success: false, conversationEnded: false, displaced: false, ...detail });
    };
    return { ...r, chat, end, seen: () => r.g[`pq_${quest}_seen`] === true };
}

test('a close on the #quest line is not seen: the hold stays and the speech opens again; the replay closed at once is seen', async () => {
    const clock = fakeTimers();
    try {
        const r = await taggedReveal('ded_cut_npc', 'ded_cut_q');
        r.end();
        assert.equal(r.seen(), false, 'the speech was never shown');
        assert.deepEqual(r.walked, []);
        clock.fire();
        assert.deepEqual(r.emitted, ['quest_reveal:ded_cut_npc', 'quest_reveal'], 'the speech opens again');
        // the replay starts on the speech: closing it on its first line counts, whatever the chat carries
        window.MinigameFramework.currentMinigame = { npcId: 'ded_cut_npc', _questTagLine: 1, _lineSeq: 1, _conversationOverAt: 0 };
        r.end();
        assert.equal(r.seen(), true);
        assert.deepEqual(r.walked, ['ded_cut_npc']);
        assert.equal(r.emitted.filter((n) => n === 'quest_reveal').length, 1, 'no second reopen');
    } finally { clock.restore(); }
});

test('a server answer that arrives after a later line counts that line as shown', async () => {
    const r = await taggedReveal('ded_late_npc', 'ded_late_q', 4);
    r.end();
    assert.equal(r.seen(), true);
    assert.deepEqual(r.walked, ['ded_late_npc']);
});

test('a close after one later line is seen', async () => {
    const r = await taggedReveal('ded_next_npc', 'ded_next_q');
    r.chat._lineSeq = 4;
    r.end();
    assert.equal(r.seen(), true);
    assert.deepEqual(r.walked, ['ded_next_npc']);
});

test('the last line reached is seen, by the chat ending or by a close on the end message', async () => {
    const a = await taggedReveal('ded_last_npc', 'ded_last_q');
    a.end({ success: true, conversationEnded: true });
    assert.equal(a.seen(), true);
    const b = await taggedReveal('ded_over_npc', 'ded_over_q');
    b.chat._conversationOverAt = 1000;
    b.end();
    assert.equal(b.seen(), true);
});

test('a tagged chat that is displaced stays pending, even after a later line', async () => {
    const clock = fakeTimers();
    try {
        const r = await taggedReveal('ded_disp_npc', 'ded_disp_q');
        r.chat._lineSeq = 5;
        r.end({ closedByPlayer: false, displaced: true });
        assert.equal(r.seen(), false);
        assert.deepEqual(r.walked, []);
    } finally { clock.restore(); }
});

test('a chat closed before the server answers: the speech opens, and closing that one is seen', async () => {
    const { applyActions } = await import(url('apply-actions.mjs'));
    const r = revealSetup('ded_first_npc', 'ded_first_q');
    await applyActions([{ type: 'quest_reveal', npc: 'ded_first_npc', quest: 'ded_first_q' }]);
    assert.deepEqual(r.emitted, ['quest_reveal:ded_first_npc', 'quest_reveal']);
    window.MinigameFramework.currentMinigame = { npcId: 'ded_first_npc', _lineSeq: 1 };
    window.MinigameFramework.currentMinigame = null;
    r.handlers.minigame_ended({ npcId: 'ded_first_npc', closedByPlayer: true });
    assert.equal(r.g.pq_ded_first_q_seen, true);
    assert.deepEqual(r.walked, ['ded_first_npc']);
});

test('the 4 s fallback walks her out without setting seen, so a reload replays the reveal', async () => {
    const { applyActions } = await import(url('apply-actions.mjs'));
    const t = fakeTimers();
    try {
        const { emitted, walked, g } = revealSetup('ded_fb_npc', 'ded_fb_q');
        await applyActions([{ type: 'quest_reveal', npc: 'ded_fb_npc', quest: 'ded_fb_q' }]);
        assert.deepEqual(emitted, ['quest_reveal:ded_fb_npc', 'quest_reveal']);
        t.fire(); // nothing opened and nothing blocks: the fallback
        assert.deepEqual(walked, ['ded_fb_npc']);
        assert.notEqual(g.pq_ded_fb_q_seen, true);
    } finally { t.restore(); }
});

test('the 4 s fallback gives up on the third try for the same member and counts the reveal as seen', async () => {
    const { applyActions } = await import(url('apply-actions.mjs'));
    const t = fakeTimers();
    try {
        const { emitted, walked, g } = revealSetup('ded_cap_npc', 'ded_cap_q');
        for (let i = 1; i <= 2; i++) {
            await applyActions([{ type: 'quest_reveal', npc: 'ded_cap_npc', quest: 'ded_cap_q' }]);
            t.fire();
            assert.notEqual(g.pq_ded_cap_q_seen, true, `fallback ${i}: a reload still replays`);
            assert.equal(g.pq_ded_cap_q_reveal_tries, i);
        }
        await applyActions([{ type: 'quest_reveal', npc: 'ded_cap_npc', quest: 'ded_cap_q' }]);
        t.fire();
        assert.equal(g.pq_ded_cap_q_seen, true, 'the third fallback marks it seen');
        assert.equal(g.pq_ded_cap_q_reveal_tries, 2, 'the count stops growing at the cap');
        assert.equal(walked.length, 3);
        assert.equal(emitted.length, 9, "three rounds of emits");
    } finally { t.restore(); }
});

test('a re-emit clears the onceOnly count for that member\'s reveal mapping only', async () => {
    const { applyActions } = await import(url('apply-actions.mjs'));
    const t = fakeTimers();
    try {
        revealSetup('ded_once_npc', 'ded_once_q');
        window.npcManager.triggeredEvents = new Map([
            ['ded_once_npc:quest_reveal:ded_once_npc:3', { count: 1, lastTime: 1 }],
            ['ded_once_npc:minigame_completed:x:1', { count: 1, lastTime: 1 }],
            ['ded_other:quest_reveal:ded_other:0', { count: 1, lastTime: 1 }]
        ]);
        await applyActions([{ type: 'quest_reveal', npc: 'ded_once_npc', quest: 'ded_once_q' }]);
        assert.deepEqual([...window.npcManager.triggeredEvents.keys()].sort(),
            ['ded_once_npc:minigame_completed:x:1', 'ded_other:quest_reveal:ded_other:0']);
    } finally { t.restore(); }
});

test('a second quest_reveal for the same member while held adds no listeners and no second request', async () => {
    const { applyActions } = await import(url('apply-actions.mjs'));
    const t = fakeTimers();
    try {
        const { emitted } = revealSetup('ded_dup_npc', 'ded_dup_q');
        let ons = 0;
        const base = window.eventDispatcher.on;
        window.eventDispatcher.on = (n, f) => { ons++; base(n, f); };
        await applyActions([{ type: 'quest_reveal', npc: 'ded_dup_npc', quest: 'ded_dup_q' }]);
        await applyActions([{ type: 'quest_reveal', npc: 'ded_dup_npc', quest: 'ded_dup_q' }]);
        assert.equal(ons, 1);
        assert.equal(emitted.length, 2, 'one emit pair, not two');
    } finally { t.restore(); }
});

// Influence and favours: #favour_ask and #favour are awaited; #moment is not.
function favourStubs(calls, answers = {}) {
    const rt = window.deductionRuntime;
    for (const name of ['favourAsk', 'doFavour', 'moment']) {
        rt[name] = async (...a) => {
            calls.push([`${name}:start`, ...a]);
            await Promise.resolve();
            calls.push([`${name}:end`]);
            return answers[name] ?? { ok: true };
        };
    }
}

test('#favour_ask:<s> and #favour:<s> are awaited and write fav_<s>_refused; a bare tag names options.npcId', async () => {
    const { calls, g } = setup();
    favourStubs(calls);
    const results = await run(['favour_ask:s3', 'favour:s3']);
    assert.deepEqual(calls.map(c => c[0]), ['favourAsk:start', 'favourAsk:end', 'doFavour:start', 'doFavour:end']);
    assert.equal(results[0].success, true);
    assert.equal(g.fav_s3_refused, '');
    calls.length = 0;
    await run(['favour'], { npcId: 'npc_b' });
    assert.deepEqual(calls[0], ['doFavour:start', 'npc_b']);
});

test('a refused favour writes the server word; with no board it is ignored', async () => {
    const { calls, g } = setup();
    favourStubs(calls, { favourAsk: { ok: false, reason: 'out_of_reach' }, doFavour: { ok: false, error: 'item not held' } });
    await run(['favour_ask:s3']);
    assert.equal(g.fav_s3_refused, 'out_of_reach');
    await run(['favour:s3']);
    assert.equal(g.fav_s3_refused, 'item not held');
    setup({ runtime: false });
    const none = await run(['favour_ask:s3', 'favour:s4', 'moment:joan_backed']);
    assert.ok(none.every(r => r.success !== true));
    assert.equal(window.gameState.globalVariables.fav_s3_refused, 'ignored');
    assert.equal(window.gameState.globalVariables.fav_s4_refused, 'ignored');
});

test('#moment:<id> reports the id and is not awaited', async () => {
    const { calls } = setup();
    favourStubs(calls);
    const p = run(['moment:joan_backed', 'set_global:y:true']);
    assert.equal(window.gameState.globalVariables.y, true, 'the next tag ran in the same tick');
    await p;
    await drain();
    assert.deepEqual(calls[0], ['moment:start', 'joan_backed']);
});

test('the old #deduction_favour tag still calls doFavour', async () => {
    const { calls } = setup();
    await run(['deduction_favour:s3']);
    assert.deepEqual(calls, [['doFavour', 's3']]);
});

test('isVerdictTag waits for #favour and #favour_ask, not #moment', () => {
    for (const t of ['favour', 'favour:joan', ' favour_ask:joan ']) assert.equal(isVerdictTag(t), true, t);
    for (const t of ['moment:joan_backed', 'favoured:x', 'deduction_favour:s3']) assert.equal(isVerdictTag(t), false, t);
});
