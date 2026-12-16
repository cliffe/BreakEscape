// ca03 Part C1a: the phone-side half of the open-book call.
//   `# lookup:<blank>|<question>` tag (parse, handler, ignored outside pretext calls),
//   the forced re-evaluation gated by params.lookupReturn, the hold tone,
//   the osint-browser answer mode and the unchanged default paths.
// _startLookup and _applyLineTags are lifted out of the phone source and run on stubs;
// the osint browser is the real file in jsdom.
// Run with: node test/js/phone-lookup-open-book.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const src = readFileSync(join(js, 'minigames/phone-chat/phone-chat-minigame.js'), 'utf8');
const { startHoldTone, stopHoldTone, HOLD_NOTES } = await import(join(js, 'minigames/phone-chat/phone-dial.js'));
const { partitionSlowTags } = await import(join(js, 'minigames/person-chat/person-chat-pending-reply.js'));
const clone = (o) => JSON.parse(JSON.stringify(o));
console.log = () => {};
// console.warn kept

// lookupFromTags lives in the phone file (the phone tests rebuild it with a fixed import list)
const lookupFromTags = new Function(`${src.match(/export function lookupFromTags\(tags\) \{[\s\S]*?\n\}\n/)[0].replace('export ', '')}\nreturn lookupFromTags;`)();
function lift(name, deps, isAsync = false) {
    const m = src.match(new RegExp(`\\n    ${isAsync ? 'async ' : ''}${name}\\(([^)]*)\\) \\{\\n([\\s\\S]*?)\\n    \\}\\n`));
    assert.ok(m, `${name} found`);
    const keys = Object.keys(deps);
    return new Function(...keys, `return ${isAsync ? 'async ' : ''}function (${m[1]}) {\n${m[2]}\n};`)(...keys.map((k) => deps[k]));
}

// ── the tag ────────────────────────────────────────────────────────────
test('lookup tag: blank and question parse, the pipe (not the colon) ends the blank', () => {
    assert.deepEqual(lookupFromTags(['lookup:team|Which team are you in?']),
        { found: true, blank: 'team', question: 'Which team are you in?' });
    assert.deepEqual(lookupFromTags(['speaker:leila', ' lookup : manager | Who is your manager: name and team? ']),
        { found: true, blank: 'manager', question: 'Who is your manager: name and team?' });
    assert.deepEqual(lookupFromTags(['lookup:team']), { found: true, blank: 'team', question: '' });
    assert.equal(lookupFromTags(['lookup:']).found, false);
    assert.equal(lookupFromTags(['place_call:x', 'set_global:lookup:true']).found, false);
    assert.equal(lookupFromTags(undefined).found, false);
});

// ── _applyLineTags never runs a lookup tag as a game action ───────────
test('_applyLineTags strips lookup tags before the game-action processor; others unchanged', async () => {
    const seen = [];
    const fn = lift('_applyLineTags', { partitionSlowTags, processGameActionTags: async (tags) => { seen.push([...tags]); } });
    const mg = { conversation: 'c', ui: {}, _tagOptions: () => ({}), _pushSetGlobalsToStory() {}, _slowTagChain: null };
    fn.call(mg, ['lookup:team|Which team?', 'set_global:x:true'], 'leila', 'c');
    fn.call(mg, ['lookup:team|Which team?'], 'leila', 'c');
    fn.call(mg, ['set_global:y:true'], 'leila', 'c');
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(seen, [['set_global:x:true'], ['set_global:y:true']]);
});

// ── _startLookup ──────────────────────────────────────────────────────
function lookupHarness({ pretext = {}, params = {}, start = (type, c, p) => ({ type, p }) } = {}) {
    const events = [];
    globalThis.window = { MinigameFramework: { startMinigame: (...a) => { events.push(['start', ...a]); return start(...a); } } };
    const fn = lift('_startLookup', { lookupFromTags });
    const mg = {
        _pretext: pretext, _sceneType: 'phone-chat', _pendingNpcMessages: ['x'],
        params: { pretextCallId: 'helpdesk_reset', lookupSites: ['company', 'social'], ...params },
        saveStoryState() { events.push(['save']); },
        _holdTone(on) { events.push([on ? 'hold-start' : 'hold-stop-any']); }
    };
    mg._startLookup = fn;
    return { mg, events };
}

test('_startLookup: saves, holds, suspends and opens the browser in answer mode with a lookupReturn returnTo', () => {
    const { mg, events } = lookupHarness();
    assert.equal(mg._startLookup(['lookup:team|Which team are you in?']), true);
    assert.equal(mg.params.suspended, true);
    assert.deepEqual(mg._pendingNpcMessages, []);
    const start = events.find((e) => e[0] === 'start');
    assert.equal(start[1], 'osint-browser');
    assert.deepEqual(start[3].siteIds, ['company', 'social']);
    assert.deepEqual(start[3].answer, { blank: 'team', question: 'Which team are you in?', callId: 'helpdesk_reset' });
    assert.deepEqual(start[3].returnTo, { sceneType: 'phone-chat', params: { startKnot: undefined, blanks: {}, lookupReturn: true } });
    assert.ok('startKnot' in start[3].returnTo.params, 'startKnot present so it overrides the parent');
    assert.ok(events.findIndex((e) => e[0] === 'save') < events.findIndex((e) => e[0] === 'start'), 'story saved first');
    assert.ok(events.some((e) => e[0] === 'hold-start'));
});

test('_startLookup: no tag, not a pretext call, or already suspended: nothing happens', () => {
    for (const [tags, opts] of [
        [['speaker:leila'], {}],
        [['lookup:team|Q'], { pretext: null }],
        [['lookup:team|Q'], { params: { pretextCallId: undefined } }],
        [['lookup:team|Q'], { params: { suspended: true } }]
    ]) {
        const { mg, events } = lookupHarness(opts);
        assert.equal(mg._startLookup(tags), false, JSON.stringify([tags, opts]));
        assert.equal(events.some((e) => e[0] === 'start' || e[0] === 'save'), false);
    }
});

test('_startLookup: a browser that does not start leaves the call open and the tone off', () => {
    const { mg, events } = lookupHarness({ start: () => null });
    assert.equal(mg._startLookup(['lookup:team|Q']), false);
    assert.equal(mg.params.suspended, false);
    assert.ok(events.some((e) => e[0] === 'hold-stop-any'), 'tone stopped');
});

// ── forced re-evaluation ──────────────────────────────────────────────
test('force re-eval: only a fresh call or lookupReturn forces; default open is unchanged', () => {
    const m = src.match(/const forcePretextRebake = ([\s\S]*?);\n/);
    assert.ok(m, 'expression found');
    const force = (self) => new Function('self', `const f = (function(){ return ${m[1].replace(/this\./g, 'self.').replace(/this\b/g, 'self')}; })(); return f;`)(self);
    assert.equal(force({ _pretext: { resuming: false }, params: {} }), true, 'fresh call (existing rule)');
    assert.equal(force({ _pretext: { resuming: true }, params: {} }), false, 'mid-call reload (existing rule)');
    assert.equal(force({ _pretext: null, params: {} }), false, 'no pretext');
    assert.equal(force({ _pretext: null, params: { lookupReturn: true } }), false, 'lookupReturn needs a pretext');
    assert.equal(force({ _pretext: { resuming: true }, params: { lookupReturn: true } }), true, 'look-up return forces');
    assert.equal(force({ _pretext: { resuming: true }, params: { lookupReturn: 'yes' } }), false, 'strictly true');
});

test('_holdTone: starts phone-dial lazily (no static import), stops any earlier tone', async () => {
    assert.doesNotMatch(src, /^import[^\n]*startHoldTone/m);
    const fn = lift('_holdTone', {});
    let stops = 0;
    globalThis.window = { __beHoldTone: { stop() { stops++; } } };
    const mg = { params: { suspended: true } };
    fn.call(mg, false);
    assert.equal(stops, 1);
    assert.equal(window.__beHoldTone, null);
});

test('every _startLookup call site is optional-chained so an old phone object is unaffected', () => {
    const calls = src.match(/this\._startLookup\?\.\(accumulatedTags\)/g) || [];
    assert.equal(calls.length, 2, 'continue path and choice path');
    assert.match(src, /accumulatedTags\.filter\(t => !\/\^\\s\*lookup\\s\*:\/i\.test\(String\(t\)\)\)/);
});

// ── hold tone ─────────────────────────────────────────────────────────
function audioWin({ master = 1 } = {}) {
    const log = [];
    const param = () => ({ value: 0, setValueAtTime: (...a) => log.push(['set', ...a]), linearRampToValueAtTime() {}, cancelScheduledValues() {} });
    const ctx = {
        currentTime: 0, state: 'running', destination: {},
        createGain: () => ({ gain: param(), connect() {}, disconnect() { log.push(['disconnect']); } }),
        createOscillator: () => ({ frequency: param(), connect() {}, start() { log.push(['osc-start']); }, stop() { log.push(['osc-stop']); } }),
        close() { log.push(['close']); }
    };
    return { win: { AudioContext: function () { return ctx; }, soundManager: { masterVolume: master, volumeSettings: { notifications: 1 }, enabled: true } }, log };
}

test('hold tone: starts, stops once, is quieter than ring-back, a no-op without audio or volume', () => {
    const { win, log } = audioWin();
    const tone = startHoldTone(win);
    assert.ok(tone.gain > 0 && tone.gain < 0.2, 'quiet');
    assert.deepEqual(HOLD_NOTES.length, 2);
    assert.ok(log.some((e) => e[0] === 'osc-start'));
    tone.stop(); tone.stop();
    assert.equal(log.filter((e) => e[0] === 'osc-stop').length, 1);
    assert.equal(startHoldTone({}).gain, 0);
    assert.equal(startHoldTone(audioWin({ master: 0 }).win).gain, 0);
    const w = { __beHoldTone: tone };
    stopHoldTone(w);
    assert.equal(w.__beHoldTone, null);
    stopHoldTone({});
    stopHoldTone(null);
});

// ── osint-browser answer mode ─────────────────────────────────────────
const fixture = JSON.parse(readFileSync(join(here, 'fixtures/social/osint-browser-social.json'), 'utf8'));
const dir = mkdtempSync(join(tmpdir(), 'phone-lookup-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const files = readdirSync(join(js, 'minigames/osint-browser')).filter((f) => f.endsWith('.js')).map((f) => `minigames/osint-browser/${f}`);
for (const rel of [...files, 'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'minigames/pretext-prep/pretext-card.js', 'minigames/pretext-prep/pretext-hint.js', 'minigames/mail-client/mail-composer.js', 'systems/phish-rules.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/global-writer.js', 'systems/social-intel.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://game.example/break_escape/games/1' });
const domWindow = dom.window;
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
const ended = [];
window.stateSync = { sync() {} };
window.addNote = () => {};
window.eventDispatcher = { emit() {} };
window.MinigameFramework = { currentMinigame: null, endMinigame(success, result) { ended.push({ success, result }); }, startMinigame() { return {}; } };
const { OsintBrowserMinigame } = await import(pathToFileURL(join(dir, 'minigames/osint-browser/osint-browser-minigame.js')));

let current = null;
function open(params = {}, { held = [], extraFacts = null } = {}) {
    globalThis.window = domWindow;
    current?.cleanup();
    const social = clone(fixture);
    social.pretextNpcs = [{ callId: 'c1', character: 'x', knows: { team: { value: 'finance' } } }];
    if (extraFacts) Object.assign(social.intelFacts, extraFacts);
    window.gameState = { globalVariables: Object.fromEntries(held.map((f) => [`se_intel_${f}`, true])) };
    window.gameScenario = { social };
    ended.length = 0;
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const scene = new OsintBrowserMinigame(container, params);
    scene._sceneType = 'osint-browser';
    window.MinigameFramework.currentMinigame = scene;
    scene.init();
    scene.start();
    current = scene;
    return scene;
}
const ret = () => ({ sceneType: 'phone-chat', params: { startKnot: undefined, blanks: {}, lookupReturn: true } });
const click = (s, id) => s.container.querySelector(`.ob-block[data-id="${id}"]`).dispatchEvent(new domWindow.MouseEvent('click', { bubbles: true, cancelable: true }));
const settle = () => new Promise((r) => setTimeout(r, 20));

test('answer mode: banner pinned with textContent; right-slot fact writes the blank and completes', async () => {
    const returnTo = ret();
    const s = open({ answer: { blank: 'team', question: 'Which team are you in? <b>x</b>', callId: 'c1' }, returnTo });
    const banner = s.container.querySelector('.ob-answer');
    assert.equal(banner.textContent, 'Which team are you in? <b>x</b>');
    assert.equal(banner.querySelector('b'), null, 'no markup from the question');
    assert.match(s.container.querySelector('.ob-answer-hint').textContent, /back to the call/);
    await settle();
    click(s, 'row_pierce');
    await settle();
    assert.deepEqual(returnTo.params.blanks, { team: { value: 'finance', label: 'Finance' } });
    assert.equal(window.gameState.globalVariables.se_intel_pierce_role, true, 'fact still noted');
    assert.equal(s.gameResult?.success ?? true, true);
    assert.equal(s._answered, true);
});

test('answer mode: a fact for another slot says so, stays open, writes nothing', async () => {
    const returnTo = ret();
    const s = open({ answer: { blank: 'team', question: 'Which team?', callId: 'c1' }, returnTo });
    await settle();
    s.selectBlock({ id: 'x', fact: 'hampshire_careers' });
    await settle();
    assert.deepEqual(returnTo.params.blanks, {});
    assert.equal(s._answered, undefined);
    assert.equal(s._liveText, 'That doesn\'t answer her question.');
    assert.equal(s._last.answer, 'wrong');
});

test('answer mode: the wrong-answer line carries the cross marker, not the green tick', async () => {
    const s = open({ answer: { blank: 'team', question: 'Which team?', callId: 'c1' }, returnTo: ret() });
    await settle();
    s.selectBlock({ id: 'row_baker', fact: 'hampshire_careers' });
    await settle();
    const fb = s.container.querySelector('.ob-feedback[data-for="row_baker"]');
    assert.ok(fb, 'the feedback line is drawn under the block');
    assert.match(fb.textContent, /doesn't answer her question/);
    assert.ok(fb.classList.contains('is-wrong'));
    assert.match(fb.querySelector('img.ob-icon').getAttribute('src'), /mark-cross\.png$/);
});

test('answer mode: a block with no fact, or Close with nothing picked, writes nothing', async () => {
    const returnTo = ret();
    const s = open({ answer: { blank: 'team', question: 'Which team?', callId: 'c1' }, returnTo });
    await settle();
    click(s, 'row_baker');
    await settle();
    assert.deepEqual(returnTo.params.blanks, {});
    s.cleanup();
    assert.deepEqual(returnTo.params.blanks, {});
});

test('answer mode: the hold tone stops when the browser ends, but not when it only steps aside', async () => {
    let stops = 0;
    open();   // clears any scene a previous test left open
    window.__beHoldTone = { stop() { stops++; } };
    const s = open({ answer: { blank: 'team', callId: 'c1' }, returnTo: ret(), suspended: true });
    window.__beHoldTone = { stop() { stops++; } };
    s.cleanup();
    assert.equal(stops, 0, 'suspended for the case file: tone kept');
    current = null;
    window.__beHoldTone = { stop() { stops++; } };
    const t = open({ answer: { blank: 'team', callId: 'c1' }, returnTo: ret() });
    assert.match(t.container.querySelector('.ob-answer').textContent, /find the team/);
    t.cleanup();
    assert.equal(stops, 1);
});

test('default path: without params.answer there is no banner, no loader, and a fact pick is unchanged', async () => {
    const returnTo = ret();
    const s = open({ returnTo });
    assert.equal(s.container.querySelector('.ob-answer'), null);
    assert.equal(s._answerLibP, undefined);
    click(s, 'row_pierce');
    await settle();
    assert.deepEqual(returnTo.params.blanks, {}, 'nothing written');
    assert.equal(s._answered, undefined);
    assert.equal(s._last.outcome, 'noted');
    assert.equal(s._last.answer, undefined);
    const ok = open({ answer: {}, returnTo: ret() });
    assert.equal(ok.container.querySelector('.ob-answer'), null, 'an answer with no blank is ignored');
});

// ── conversation_closed is not emitted while a call is only suspended for a look-up ──
test('_emitConversationClosed: a look-up suspension emits nothing; the final close emits once', () => {
    const emitted = [];
    globalThis.window = { eventDispatcher: { emit: (name) => emitted.push(name) } };
    const emit = lift('_emitConversationClosed', {});
    // Suspended for the look-up: manager tears the phone down (cleanup) with params.suspended true
    const held = { conversation: {}, params: { pretextCallId: 'helpdesk_reset', suspended: true } };
    emit.call(held, 'leila');
    assert.deepEqual(emitted, []);
    held._suspendedForChild = true;
    held.params.suspended = false;
    emit.call(held, 'leila');
    assert.deepEqual(emitted, [], 'the manager flag alone also suppresses it');
    // The reopened call (returnTo clears suspended) closes for real: closeConversation then cleanup
    const reopened = { conversation: {}, params: { pretextCallId: 'helpdesk_reset', suspended: false, lookupReturn: true } };
    emit.call(reopened, 'leila');
    reopened.conversation = null; // closeConversation clears it, so cleanup cannot double-emit
    emit.call(reopened, 'leila');
    assert.deepEqual(emitted, ['conversation_closed:leila']);
});

// ── notes carry across questions ──────────────────────────────────────
test('carry notes: exactly one held note that fills the blank is used when the question opens', async () => {
    const returnTo = ret();
    const s = open({ answer: { blank: 'team', question: 'Which team?', callId: 'c1' }, returnTo }, { held: ['pierce_role'] });
    await settle();
    assert.equal(s._carrying, true);
    assert.match(document.body.textContent, /Already in your notes: Finance/);
    assert.match(s.container.querySelector('.ob-answer-hint').textContent, /Your notes already answer this: Finance/, 'the banner line says why the call is coming back');
    await new Promise((r) => setTimeout(r, 1000));
    assert.equal(s._answered, undefined, 'still on screen after 1 s: long enough to read');
    assert.deepEqual(returnTo.params.blanks, {});
    await new Promise((r) => setTimeout(r, 1800));
    assert.deepEqual(returnTo.params.blanks, { team: { value: 'finance', label: 'Finance' } });
    assert.equal(s._answered, true);
});

test('two look-ups in a row: pin the first, the repeat of the same question is carried and shown, another blank is not', async () => {
    // First look-up: pin the answer (the fact becomes a held note)
    const first = ret();
    const s1 = open({ answer: { blank: 'team', question: 'Which team?', callId: 'c1' }, returnTo: first });
    await settle();
    click(s1, 'row_pierce');
    await settle();
    assert.deepEqual(first.params.blanks, { team: { value: 'finance', label: 'Finance' } });
    assert.equal(window.gameState.globalVariables.se_intel_pierce_role, true);
    // "One second..." again on the SAME question (the phone's _startLookup builds a fresh returnTo each time)
    const { mg, events } = lookupHarness();
    assert.equal(mg._startLookup(['lookup:team|Which team?']), true);
    mg.params.suspended = false;
    assert.equal(mg._startLookup(['lookup:team|Which team?']), true, 'a second look-up opens a second time');
    assert.equal(events.filter((e) => e[0] === 'start').length, 2);
    globalThis.window = domWindow;
    const second = ret();
    const held = Object.fromEntries(Object.entries(window.gameState.globalVariables));
    const s2 = open({ answer: { blank: 'team', question: 'Which team?', callId: 'c1' }, returnTo: second }, { held: ['pierce_role'] });
    assert.ok(Object.keys(held).length > 0);
    await settle();
    assert.equal(s2._carrying, true, 'the browser opens and carries the pinned note');
    assert.ok(document.body.querySelector('.ob-note-toast'), 'the carry line is on screen');
    assert.equal(document.body.querySelector('.ob-root') !== null, true, 'the browser is still up');
    await new Promise((r) => setTimeout(r, 2000));
    assert.equal(s2._answered, undefined, 'still up two seconds in');
    await new Promise((r) => setTimeout(r, 900));
    assert.deepEqual(second.params.blanks, { team: { value: 'finance', label: 'Finance' } });
    // A different blank the held note does not answer: no carry, the browser stays open
    const third = ret();
    const s3 = open({ answer: { blank: 'manager', question: 'Who is your manager?', callId: 'c1' }, returnTo: third }, { held: ['pierce_role'] });
    await settle();
    await new Promise((r) => setTimeout(r, 2900));
    assert.notEqual(s3._carrying, true);
    assert.equal(s3._answered, undefined);
    assert.deepEqual(third.params.blanks, {});
});

test('carry notes: two different held values for the blank are left to the player', async () => {
    const returnTo = ret();
    const extra = { ops_role: { text: 'Sam is in Operations.', subject: 'pierce', provides: [{ type: 'team', value: 'ops', label: 'Operations', kind: 'generic' }], source: 'row_pierce' } };
    const s = open({ answer: { blank: 'team', question: 'Which team?', callId: 'c1' }, returnTo }, { held: ['pierce_role', 'ops_role'], extraFacts: extra });
    await settle();
    await new Promise((r) => setTimeout(r, 1000));
    assert.notEqual(s._carrying, true);
    assert.equal(s._answered, undefined);
    assert.deepEqual(returnTo.params.blanks, {});
});

test('carry notes: nothing held keeps the existing behaviour (stays open until a fact is picked)', async () => {
    const returnTo = ret();
    const s = open({ answer: { blank: 'team', question: 'Which team?', callId: 'c1' }, returnTo });
    await settle();
    await new Promise((r) => setTimeout(r, 1000));
    assert.notEqual(s._carrying, true);
    assert.equal(s._answered, undefined);
    assert.deepEqual(returnTo.params.blanks, {});
    click(s, 'row_pierce');
    await settle();
    assert.deepEqual(returnTo.params.blanks, { team: { value: 'finance', label: 'Finance' } });
});
