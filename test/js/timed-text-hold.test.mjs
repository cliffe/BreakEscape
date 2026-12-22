// E1: opt-in hold of timed phone texts while the player is talking.
// npc-manager.js _checkTimedMessages: with scenario.holdTimedTextsWhileTalking set, a due text waits
// (undelivered, no pacing slot, still in the timed-message export) while a person-chat, phone-chat or
// notes minigame is open, then is released in trigger order at the phoneTextGapMs pace.
// Run with: bin/test-js test/js/timed-text-hold.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const sys = join(js, 'systems');
const dir = mkdtempSync(join(tmpdir(), 'e1-hold-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
let busyFix = (s) => s;
if (existsSync(join(sys, 'talk-busy.js'))) {
  writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
  busyFix = (s) => s.replace("'./talk-busy.js'", "'./talk-busy.mjs'");
}
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
  busyFix(readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
    .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")));

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
// The real StateSync, for the no-growth check on the synced body (test 13)
{
  const toMjs = (s) => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
  writeFileSync(join(dir, 'config.mjs'), readFileSync(join(js, 'config.js'), 'utf8'));
  writeFileSync(join(dir, 'api-client.mjs'), toMjs(readFileSync(join(js, 'api-client.js'), 'utf8')));
  writeFileSync(join(dir, 'state-sync.mjs'), toMjs(readFileSync(join(js, 'state-sync.js'), 'utf8')));
}
const { StateSync } = await import(pathToFileURL(join(dir, 'state-sync.mjs')).href);
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const dispatcher = () => ({ on() {}, off() {}, emit() {} });

const realNow = Date.now;
test.after(() => { Date.now = realNow; delete window.MinigameFramework; });

// A stand-in MinigameFramework: `open` is the current minigame (or null).
// A phone-chat stand-in: view is 'contact-list' or 'conversation'; the rest are the exchange flags
// talk-busy.js reads (choices showing, ink lines still to read, a line typing, a choice in flight).
function phoneStub({ view = 'conversation', choices = true, canContinue = false, typing = false, handling = false } = {}) {
  const phone = {
    ui: {
      getCurrentView: () => phone._view,
      isTypewriting: () => phone._typing,
      _choicesUp: () => phone._choices
    },
    conversation: { engine: { story: { get canContinue() { return phone._canContinue; } } } },
    _pendingNpcMessages: [],
    _handlingChoice: handling, _endingAsking: false,
    _view: view, _choices: choices, _canContinue: canContinue, _typing: typing
  };
  return phone;
}
// The default phone is mid-exchange (choices showing), so the plain `setMinigame('phone-chat')` of
// the hold tests keeps meaning "the player is in a conversation".
function setMinigame(sceneType, extra = {}) {
  // A passed phoneStub is used as the minigame itself, so the test can flip its flags later.
  const own = sceneType === 'phone-chat' && 'ui' in extra && 'conversation' in extra;
  const base = sceneType === 'phone-chat' && !('ui' in extra) ? phoneStub() : {};
  const cur = !sceneType ? null
    : own ? Object.assign(extra, { sceneType, _sceneType: sceneType, params: extra.params || {} })
    : { sceneType, _sceneType: sceneType, params: {}, ...base, ...extra };
  window.MinigameFramework = cur
    ? { currentMinigame: cur, isOpen: (s) => s === sceneType }
    : { currentMinigame: null, isOpen: () => false };
  return cur;
}

function world({ optIn = true, gapMs } = {}) {
  const clock = { t: 1_000_000 };
  Date.now = () => clock.t;
  setMinigame(null);
  // Opted out of the default hold: this file covers holdTimedTextsWhileTalking on its own
  window.gameScenario = { holdTimedTexts: false, ...(optIn ? { holdTimedTextsWhileTalking: true } : {}) };
  window.gameState.globalVariables = {};
  const start = clock.t;
  const shown = [];
  const barkSystem = { showBark: (p) => { shown.push({ text: p.message, at: clock.t - start }); }, answersInView: () => false };
  const mgr = new NPCManager(dispatcher(), barkSystem);
  mgr.gameStartTime = start;
  if (gapMs !== undefined) mgr.phoneTextGapMs = gapMs;
  mgr.registerNPC('hax', { displayName: 'Agent HaX', npcType: 'phone', phoneId: 'hax_phone' });
  mgr.registerNPC('ghost', { displayName: 'Ghost', npcType: 'phone', phoneId: 'ghost_phone' });
  const run = (seconds) => { for (let i = 0; i < seconds; i++) { clock.t += 1000; mgr._checkTimedMessages(); } };
  return { mgr, shown, run, clock, start };
}
const queue = (mgr, id, text, triggerTime, extra = {}) =>
  mgr.scheduleTimedMessage({ id, npcId: extra.npcId || 'hax', text, triggerTime, phoneId: 'hax_phone', ...extra });
const hist = (mgr, npc = 'hax') => (mgr.conversationHistory.get(npc) || []).map((m) => m.text);

test('1 phone-chat open: the due text is held, then delivered once after the chat closes, after the last row', () => {
  const { mgr, shown, run } = world();
  mgr.addMessage('hax', 'player', 'Player reply');
  setMinigame('phone-chat');
  queue(mgr, 'a', 'Held text', 1000);
  run(10);
  assert.equal(shown.length, 0);
  assert.deepEqual(hist(mgr), ['Player reply']);
  assert.equal(mgr.timedMessages[0].delivered, false);
  setMinigame(null);
  run(3);
  assert.equal(shown.length, 1);
  assert.deepEqual(hist(mgr), ['Player reply', 'Held text']);
  run(10);
  assert.equal(shown.length, 1, 'delivered once only');
});

test('2 person-chat open: a different contact\'s text is held, then delivered on close', () => {
  const { mgr, shown, run } = world();
  setMinigame('person-chat');
  queue(mgr, 'g', 'From Ghost', 500, { npcId: 'ghost' });
  run(8);
  assert.equal(shown.length, 0);
  assert.deepEqual(hist(mgr, 'ghost'), []);
  setMinigame(null);
  run(2);
  assert.deepEqual(shown.map((s) => s.text), ['From Ghost']);
});

test('3 two texts held: released in trigger order, second not before phoneTextGapMs', () => {
  const { mgr, shown, run } = world();
  setMinigame('phone-chat');
  queue(mgr, 'late', 'Second', 900);
  queue(mgr, 'early', 'First', 300);
  run(10);
  assert.equal(shown.length, 0);
  setMinigame(null);
  run(12);
  assert.deepEqual(shown.map((s) => s.text), ['First', 'Second']);
  assert.ok(shown[1].at - shown[0].at >= 4500, `gap was ${shown[1].at - shown[0].at}`);
});

test('4 skipIfGlobal that turns true during the hold: dropped on release', () => {
  const { mgr, shown, run } = world();
  setMinigame('phone-chat');
  queue(mgr, 'a', 'Stale', 500, { skipIfGlobal: 'done' });
  run(5);
  assert.equal(mgr.timedMessages[0].delivered, false);
  window.gameState.globalVariables.done = true;
  setMinigame(null);
  run(3);
  assert.equal(shown.length, 0);
  assert.deepEqual(hist(mgr), []);
  assert.equal(mgr.timedMessages[0].delivered, true);
});

test('5 opt-in off: delivered while a chat is open, as today', () => {
  const { mgr, shown, run } = world({ optIn: false });
  setMinigame('phone-chat');
  queue(mgr, 'a', 'Straight in', 500);
  run(3);
  assert.deepEqual(shown.map((s) => s.text), ['Straight in']);
  assert.deepEqual(hist(mgr), ['Straight in']);
});

test('6 deliverWhileTalking: true is delivered while a chat is open even with the opt-in', () => {
  const { mgr, shown, run } = world();
  setMinigame('person-chat');
  queue(mgr, 'a', 'Urgent', 500, { deliverWhileTalking: true });
  queue(mgr, 'b', 'Waits', 600);
  run(3);
  assert.deepEqual(shown.map((s) => s.text), ['Urgent']);
  setMinigame(null);
  run(8);
  assert.deepEqual(shown.map((s) => s.text), ['Urgent', 'Waits']);
});

test('6b a mapping sendTimedMessage carries deliverWhileTalking onto the queued text', () => {
  const { mgr } = world();
  mgr.scheduleTimedMessage({ npcId: 'hax', text: 'x', triggerTime: 0, deliverWhileTalking: true });
  mgr.scheduleTimedMessage({ npcId: 'hax', text: 'y', triggerTime: 0 });
  assert.equal(mgr.timedMessages[0].deliverWhileTalking, true);
  assert.equal(!!mgr.timedMessages[1].deliverWhileTalking, false);
});

test('7 export while held, restore on a fresh manager: undelivered, delivered once after load when idle', () => {
  const a = world();
  setMinigame('phone-chat');
  queue(a.mgr, 'map:ev:1', 'Survives reload', 500);
  a.run(5);
  const saved = JSON.parse(JSON.stringify(a.mgr.exportTimedMessages()));
  assert.equal(saved.pending.length, 1);
  assert.equal(a.shown.length, 0);
  const b = world();
  b.mgr.restoreTimedMessages(saved);
  setMinigame('phone-chat');
  b.run(3);
  assert.equal(b.shown.length, 0, 'still held after the load while a chat is open');
  setMinigame(null);
  b.run(3);
  assert.deepEqual(b.shown.map((s) => s.text), ['Survives reload']);
  b.run(10);
  assert.equal(b.shown.length, 1);
  assert.equal(b.mgr.exportTimedMessages().pending.length, 0, 'released entry leaves the export');
});

test('8 notes counts as busy; a recovery console does not; a child of a chat does', () => {
  let w = world();
  setMinigame('notes');
  queue(w.mgr, 'a', 'Notes hold', 100);
  w.run(4);
  assert.equal(w.shown.length, 0);

  w = world();
  setMinigame('backup-recovery');
  queue(w.mgr, 'a', 'Console ok', 100);
  w.run(4);
  assert.deepEqual(w.shown.map((s) => s.text), ['Console ok']);

  w = world();
  setMinigame('lookup', { params: { returnTo: { sceneType: 'phone-chat' } } });
  queue(w.mgr, 'a', 'Child hold', 100);
  w.run(4);
  assert.equal(w.shown.length, 0);

  w = world();
  setMinigame('phone-chat', { _ending: true });
  queue(w.mgr, 'a', 'Closing', 100);
  w.run(4);
  assert.deepEqual(w.shown.map((s) => s.text), ['Closing'], 'a chat mid-close no longer counts');
});

test('9 long hold: 6 texts due in one open chat all release in order, gaps kept, none lost or doubled', () => {
  const { mgr, shown, run } = world();
  setMinigame('phone-chat');
  for (let i = 1; i <= 6; i++) queue(mgr, `t${i}`, `Text ${i}`, 1000 * i);
  run(30);
  assert.equal(shown.length, 0);
  setMinigame(null);
  run(40);
  assert.deepEqual(shown.map((s) => s.text), [1, 2, 3, 4, 5, 6].map((i) => `Text ${i}`));
  for (let i = 1; i < 6; i++) assert.ok(shown[i].at - shown[i - 1].at >= 4500);
  assert.deepEqual(hist(mgr), [1, 2, 3, 4, 5, 6].map((i) => `Text ${i}`));
});

test('10 sync: the export does not grow across repeated reads while held, and shrinks as texts release', () => {
  const { mgr, run } = world();
  setMinigame('phone-chat');
  for (let i = 1; i <= 6; i++) queue(mgr, `t${i}`, `Text ${i}`, 100 * i);
  run(5);
  const first = mgr.exportTimedMessages();
  run(20);
  const second = mgr.exportTimedMessages();
  assert.equal(first.pending.length, 6);
  assert.deepEqual(second.pending.map((p) => p.id), first.pending.map((p) => p.id));
  assert.equal(JSON.stringify(second).length, JSON.stringify(first).length, 'payload size is stable while held');
  assert.equal(second.delivered.length, 0);
  setMinigame(null);
  run(60);
  assert.equal(mgr.exportTimedMessages().pending.length, 0, 'released entries are cleared');
});

test('12a phone open on the contact list: the text is delivered', () => {
  const { mgr, shown, run } = world();
  setMinigame('phone-chat', { ui: phoneStub({ view: 'contact-list', choices: false }).ui });
  queue(mgr, 'a', 'On the list', 500);
  run(3);
  assert.deepEqual(shown.map((s) => s.text), ['On the list']);
});

test('12b phone open on a thread idle at its end: the text is delivered', () => {
  const { mgr, shown, run } = world();
  const idle = phoneStub({ choices: false });
  setMinigame('phone-chat', idle);
  queue(mgr, 'a', 'Into the idle thread', 500);
  run(3);
  assert.deepEqual(shown.map((s) => s.text), ['Into the idle thread']);
});

test('12c choices showing, ink lines to read or a line typing: the text is held', () => {
  for (const state of [{ choices: true }, { choices: false, canContinue: true }, { choices: false, typing: true }, { choices: false, handling: true }]) {
    const { mgr, shown, run } = world();
    setMinigame('phone-chat', phoneStub(state));
    queue(mgr, 'a', 'Held', 500);
    run(4);
    assert.equal(shown.length, 0, `held for ${JSON.stringify(state)}`);
  }
});

test('12d burst: opening the first released toast\'s thread does not hold the rest for good', () => {
  const { mgr, shown, run } = world();
  // Mid-exchange in another thread: three texts held.
  const thread = setMinigame('phone-chat', phoneStub({ choices: true }));
  queue(mgr, 'a', 'One', 300);
  queue(mgr, 'b', 'Two', 400);
  queue(mgr, 'c', 'Three', 500);
  run(6);
  assert.equal(shown.length, 0);
  // The exchange ends (the choice is made and answered); the first releases, the player clicks its
  // toast and reopens the thread, where the thread sits idle at its end.
  thread._choices = false;
  run(1);
  assert.deepEqual(shown.map((s) => s.text), ['One']);
  setMinigame('phone-chat', phoneStub({ choices: false }));
  run(14);
  assert.deepEqual(shown.map((s) => s.text), ['One', 'Two', 'Three']);
});

test('12e burst where the reopened thread has a new exchange: held until it ends, then released', () => {
  const { mgr, shown, run } = world();
  setMinigame('phone-chat', phoneStub({ choices: true }));
  queue(mgr, 'a', 'One', 300);
  queue(mgr, 'b', 'Two', 400);
  run(4);
  const reopened = setMinigame('phone-chat', phoneStub({ choices: false }));
  run(1);
  assert.equal(shown.length, 1, 'first text released into the idle thread');
  reopened._choices = true;                       // the player starts a new exchange
  run(8);
  assert.equal(shown.length, 1, 'second held during the exchange');
  reopened._choices = false;                      // the exchange ends
  run(6);
  assert.deepEqual(shown.map((s) => s.text), ['One', 'Two']);
});

test('13 sync: StateSync.buildChanges sends nothing new while texts are held, and one change on release', () => {
  const { mgr, run } = world();
  window.breakEscapeConfig = { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' };
  window.currentPlayerRoom = 'lobby';
  window.npcManager = mgr;
  const sync = new StateSync();
  setMinigame('phone-chat', phoneStub({ choices: true }));
  for (let i = 1; i <= 4; i++) queue(mgr, `t${i}`, `Text ${i}`, 100 * i);
  run(2);
  const first = sync.buildChanges();
  assert.ok(first, 'queuing the texts is a change the first time');
  sync.confirm(first);
  const sizes = [];
  for (let n = 0; n < 5; n++) {
    run(10);
    const again = sync.buildChanges();
    if (again) { sizes.push(JSON.stringify(again.body).length); sync.confirm(again); }
  }
  assert.equal(first.ack.timedMessagesKey !== undefined, true);
  assert.deepEqual(sizes, [], 'no re-send across repeated ticks while held');
  assert.equal(mgr.exportTimedMessages().pending.length, 4);
  setMinigame(null);
  run(30);
  const after = sync.buildChanges();
  assert.ok(after, 'release changes the pending ids once');
  assert.equal(JSON.parse(JSON.stringify(after.body.timedMessages.pending)).length, 0);
  delete window.npcManager;
});

test('14a a mapping sendTimedMessage with deliverWhileTalking goes through _handleEventMapping and is delivered while a chat is open', () => {
  const { mgr, shown, run } = world();
  setMinigame('person-chat');
  mgr._handleEventMapping('hax', 'test_event', { handlerIndex: 0, sendTimedMessage: { message: 'Urgent map', delay: 0, deliverWhileTalking: true } }, {});
  mgr._handleEventMapping('hax', 'test_event2', { handlerIndex: 1, sendTimedMessage: { message: 'Quiet map', delay: 0 } }, {});
  assert.equal(mgr.timedMessages.length, 2);
  assert.equal(mgr.timedMessages[0].deliverWhileTalking, true);
  assert.equal(mgr.timedMessages[1].deliverWhileTalking, false);
  run(3);
  assert.deepEqual(shown.map((s) => s.text), ['Urgent map']);
  setMinigame(null);
  run(8);
  assert.deepEqual(shown.map((s) => s.text), ['Urgent map', 'Quiet map']);
});

test('14b an NPC-level timedMessages entry with deliverWhileTalking goes through registerNPC and is delivered while a chat is open', () => {
  const { mgr, shown, run } = world();
  mgr.registerNPC('cass', {
    displayName: 'Cass', npcType: 'phone', phoneId: 'cass_phone',
    timedMessages: [
      { message: 'Cass urgent', delay: 500, deliverWhileTalking: true },
      { message: 'Cass quiet', delay: 600 }
    ]
  });
  setMinigame('phone-chat');
  run(3);
  assert.deepEqual(shown.map((s) => s.text), ['Cass urgent']);
  setMinigame(null);
  run(8);
  assert.deepEqual(shown.map((s) => s.text), ['Cass urgent', 'Cass quiet']);
});

test('11 a held text takes no pacing slot: a text after the hold is not delayed by an earlier one', () => {
  const { mgr, shown, run } = world();
  queue(mgr, 'a', 'Before', 100);
  run(2);
  assert.equal(shown.length, 1);
  setMinigame('phone-chat');
  queue(mgr, 'b', 'Held', 2500);
  run(10);
  assert.equal(shown.length, 1);
  setMinigame(null);
  run(1);
  assert.equal(shown.length, 2, 'released at once: gap since "Before" already passed');
});

test('E1 R2 N2: the phone-chat members talk-busy reads still exist in the real phone-chat source', () => {
    // talk-busy guards _choicesUp and isTypewriting with typeof, so a rename would fail silently
    // and let texts land mid-exchange. Pin the names against the source.
    const pc = join(js, 'minigames/phone-chat');
    const ui = readFileSync(join(pc, 'phone-chat-ui.js'), 'utf8');
    const mg = readFileSync(join(pc, 'phone-chat-minigame.js'), 'utf8');
    for (const m of ['getCurrentView', 'isTypewriting', '_choicesUp']) {
        assert.match(ui, new RegExp(`^\\s+${m}\\s*\\(`, 'm'), `PhoneChatUI.${m}() is defined`);
    }
    for (const m of ['_handlingChoice', '_endingAsking', '_pendingNpcMessages']) {
        assert.match(mg, new RegExp(`this\\.${m}\\s*=`), `PhoneChatMinigame sets this.${m}`);
    }
});

// MI2: a text for a contact waits while that contact's call is connected (window.phoneRinger.stateOf),
// so it does not land between two call lines. deliverWhileTalking exempts it; the idle-hold cap bounds it.
function onCall(states) {
  window.phoneRinger = { stateOf: (id) => states[id] ?? null };
  return states;
}
test.afterEach(() => { delete window.phoneRinger; });

test('MI2-1 a text for the contact on a connected call is held, unmarked, then delivered on the first tick after', () => {
  const { mgr, shown, run } = world({ optIn: false });
  const states = onCall({ hax: 'connected' });
  queue(mgr, 'a', 'Mid-call text', 1000);
  run(10);
  assert.equal(shown.length, 0);
  assert.deepEqual(hist(mgr), []);
  assert.equal(mgr.timedMessages[0].delivered, false);
  assert.equal(mgr._lastTimedTextAt || 0, 0, 'no pacing slot used while held');
  states.hax = null;
  run(1);
  assert.deepEqual(hist(mgr), ['Mid-call text']);
  assert.equal(mgr.timedMessages[0].delivered, true);
});

test('MI2-2 deliverWhileTalking: true delivers during the call', () => {
  const { mgr, run } = world({ optIn: false });
  onCall({ hax: 'connected' });
  queue(mgr, 'a', 'Countdown', 1000, { deliverWhileTalking: true });
  run(3);
  assert.deepEqual(hist(mgr), ['Countdown']);
});

test('MI2-3 another contact\'s call does not hold the text', () => {
  const { mgr, run } = world({ optIn: false });
  onCall({ ghost: 'connected' });
  queue(mgr, 'a', 'For HaX', 1000);
  run(3);
  assert.deepEqual(hist(mgr), ['For HaX']);
});

test('MI2-4 a ringing or held call does not hold the text, only a connected one', () => {
  const { mgr, run } = world({ optIn: false });
  onCall({ hax: 'ringing' });
  queue(mgr, 'a', 'While ringing', 1000);
  run(3);
  assert.deepEqual(hist(mgr), ['While ringing']);
});

test('MI2-5 the hold is bounded by DEFAULT_WAIT_IDLE_MAX_MS past the due time', () => {
  const { mgr, run } = world({ optIn: false });
  onCall({ hax: 'connected' });
  queue(mgr, 'a', 'Long call', 1000);
  run(100);
  assert.deepEqual(hist(mgr), [], 'still held at 100 s');
  run(30);
  assert.deepEqual(hist(mgr), ['Long call'], 'out once 120 s past due');
});
