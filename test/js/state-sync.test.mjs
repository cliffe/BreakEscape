// StateSync sends only what changed since the last save the server confirmed
// (plan B): change detection per section, null for a deleted global, the
// clock-only rule, nothing confirmed on failure or a stale answer, one sync in
// flight per page, and clientTs that only increases.
// Run with: node --test test/js/state-sync.test.mjs
//
// The browser modules are copied to a temp dir as .mjs (the repo has no
// "type": "module"), as in phone-reopen-and-persistence.test.mjs.

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'state-sync-test-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
const toMjs = s => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', toMjs);
copy('state-sync.js', 'state-sync.mjs', toMjs);

globalThis.window = { breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' } };
globalThis.document = { querySelector: () => null };
const quiet = { log: () => {}, warn: () => {}, error: () => {} };
const { StateSync, stableJson, seedFromSaved } = await import(pathToFileURL(join(dir, 'state-sync.mjs')).href);

// A fetch that records each request; reply() decides the answer
let requests = [];
let reply = () => ({ ok: true, json: { success: true } });
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body);
  requests.push({ url, init, body });
  const r = await reply(body);
  return { ok: r.ok, status: r.ok ? 200 : 500, statusText: '', json: async () => r.json };
};

let clockMs = 600000;
let timers = { elapsedMs: 600000, fired: [], cancelled: [], started: {} };

// A minimal game: globals, notes, a room, the clock, and an npcManager whose
// phone tracking behaves like the real one (exportPhoneState onlyChanged).
function resetGame() {
  requests = [];
  reply = () => ({ ok: true, json: { success: true } });
  clockMs = 600000;
  timers = { elapsedMs: 600000, fired: [], cancelled: [], started: {} };
  const phone = { hax: { history: [{ type: 'npc', text: 'hi', read: true }] } };
  const sent = new Map();
  Object.assign(globalThis.window, {
    gameState: { globalVariables: { a: 1, b: true }, notes: [{ id: 'n1', title: 'T', text: 'x', sprite: {} }] },
    // The player's room is the detected room id (window.currentPlayerRoom), the source
    // buildPlayerSections now reads. window.currentRoom is the dead legacy global (always null).
    currentPlayerRoom: 'lobby',
    currentRoom: null,
    gameClock: { exportState: () => ({ elapsedMs: clockMs }) },
    scenarioTimerDispatcher: { exportState: () => JSON.parse(JSON.stringify(timers)) },
    npcManager: {
      phone,
      exportPhoneState({ onlyChanged }) {
        const out = {};
        for (const [id, e] of Object.entries(phone)) {
          if (onlyChanged && sent.get(id) === JSON.stringify(e)) continue;
          out[id] = JSON.parse(JSON.stringify(e));
        }
        return out;
      },
      markPhoneStateSynced(exported) {
        for (const [id, e] of Object.entries(exported || {})) sent.set(id, JSON.stringify(e));
      },
      exportTriggeredEvents: () => ({ 'hax:start:0': 1 }),
      exportNpcVisibility: () => ({}),
      exportTimedMessages: () => ({ pending: [], delivered: [] })
    }
  });
  const sync = new StateSync();
  Object.assign(console, quiet);
  return sync;
}

test('the first sync sends a full snapshot; the next, with nothing changed, sends nothing', async () => {
  const sync = resetGame();
  await sync.sync();
  assert.equal(requests.length, 1);
  const first = requests[0].body;
  assert.deepEqual(first.globalVariables, { a: 1, b: true });
  assert.equal(first.currentRoom, 'lobby');
  assert.deepEqual(first.notes.map(n => n.id), ['n1']);
  assert.equal(first.notes[0].sprite, undefined, 'plain note fields only');
  assert.ok(first.phoneState.hax);
  assert.deepEqual(first.triggeredEvents, { 'hax:start:0': 1 });
  assert.ok(first.scenarioClock);

  clockMs += 30000; // time passes, nothing else
  await sync.sync();
  assert.equal(requests.length, 1, 'an idle player makes no request');
});

test('one changed global sends only that key, with the clock', async () => {
  const sync = resetGame();
  await sync.sync();
  window.gameState.globalVariables.a = 2;
  clockMs += 30000;
  await sync.sync();
  const body = requests[1].body;
  assert.deepEqual(body.globalVariables, { a: 2 });
  assert.equal(body.currentRoom, undefined, 'unchanged room not sent');
  assert.equal(body.notes, undefined);
  assert.equal(body.phoneState, undefined);
  assert.equal(body.triggeredEvents, undefined);
  assert.equal(body.scenarioClock.elapsedMs, clockMs, 'the clock rides along');
});

test('a deleted global is sent as null, once', async () => {
  const sync = resetGame();
  await sync.sync();
  delete window.gameState.globalVariables.b;
  await sync.sync();
  assert.deepEqual(requests[1].body.globalVariables, { b: null });
  await sync.sync();
  assert.equal(requests.length, 2, 'the deletion is confirmed and not resent');
});

test('notes, the room, phone threads and ink variables are sent only when they change', async () => {
  const sync = resetGame();
  window.npcConversationStateManager = { vars: { hax: { met: false }, eve: { met: false } }, exportNpcInkVariables() { return JSON.parse(JSON.stringify(this.vars)); } };
  await sync.sync();

  window.gameState.notes.push({ id: 'n2', title: 'U', text: 'y' });
  window.currentPlayerRoom = 'office';
  window.npcManager.phone.hax.history.push({ type: 'player', text: 'ok', read: true });
  window.npcConversationStateManager.vars.eve.met = true;
  await sync.sync();
  const body = requests[1].body;
  assert.deepEqual(body.notes.map(n => n.id), ['n2'], 'only the new note');
  assert.equal(body.currentRoom, 'office');
  assert.deepEqual(Object.keys(body.phoneState), ['hax']);
  assert.deepEqual(body.npcInkVariables, { eve: { met: true } }, 'only the changed NPC, whole entry');

  window.gameState.notes[0].read = true;
  await sync.sync();
  assert.deepEqual(requests[2].body.notes.map(n => n.id), ['n1'], 'a changed note is resent by id');
  delete window.npcConversationStateManager;
});

test('elapsed time alone is sent at most every 5 minutes; a timer change is sent at once', async () => {
  const sync = resetGame();
  await sync.sync();
  clockMs += 4 * 60 * 1000;
  await sync.sync();
  assert.equal(requests.length, 1, 'under 5 minutes of clock alone: nothing');

  sync.clockConfirmedAt -= 5 * 60 * 1000; // as if 5 minutes have passed since it was confirmed
  await sync.sync();
  assert.equal(requests.length, 2);
  assert.deepEqual(Object.keys(requests[1].body).sort(), ['clientTs', 'scenarioClock', 'timedMessages']);

  timers.fired.push('deadline');
  await sync.sync();
  assert.equal(requests.length, 3, 'a fired timer is a real change');
  assert.deepEqual(requests[2].body.scenarioClock.timers.fired, ['deadline']);

  timers.started.countdown = 1000;
  await sync.sync();
  assert.equal(requests.length, 4, 'a started timer is a real change');
  timers.started.countdown = 31000;
  await sync.sync();
  assert.equal(requests.length, 4, 'a started timer running on is not');
});

test('while a started timer runs, its run time is refreshed every sync tick (a closed browser fires no pagehide)', async () => {
  const sync = resetGame();
  timers.started.countdown = 0;
  await sync.sync();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.scenarioClock.timers.started.countdown, 0, 'the tap saves ~0 run time');

  clockMs += 10000; timers.started.countdown = 10000;
  await sync.sync();
  assert.equal(requests.length, 1, 'inside the interval nothing is sent');

  clockMs += 20000; timers.started.countdown = 30000;
  sync.clockConfirmedAt -= 30000; // one 30 s tick later
  await sync.sync();
  assert.equal(requests.length, 2, 'the next tick sends the run time');
  assert.equal(requests[1].body.scenarioClock.timers.started.countdown, 30000);
  assert.deepEqual(Object.keys(requests[1].body).sort(), ['clientTs', 'scenarioClock', 'timedMessages'], 'only the clock block, no other section re-sent');

  timers.started = {};
  timers.fired.push('countdown');
  await sync.sync();
  assert.equal(requests.length, 3, 'a fired timer is a real change');
  clockMs += 60000;
  sync.clockConfirmedAt -= 30000;
  await sync.sync();
  assert.equal(requests.length, 3, 'with no timer running the 5-minute rule applies again');
});

test('a fired timer waiting for its task to be saved is exported as started, but asks for no fast clock saves', async () => {
  const sync = resetGame();
  let done = true;
  window.scenarioTimerDispatcher.isDone = id => id === 'ending' && done;
  timers.started.ending = 10000;
  await sync.sync();
  assert.equal(requests.length, 1);

  clockMs += 60000; sync.clockConfirmedAt -= 60000;
  await sync.sync();
  assert.equal(requests.length, 1, 'it is done counting, so the 5-minute rule applies');

  done = false;
  await sync.sync();
  assert.equal(requests.length, 2, 'a timer that is still counting sends its run time');
});

test('a plain countdown sends its clock with every sync that is due, so a killed tab gives back half a minute at most', async () => {
  const sync = resetGame();
  let counting = true;
  window.scenarioTimerDispatcher.isCounting = () => counting;
  await sync.sync();
  assert.equal(requests.length, 1);

  clockMs += 4000; sync.clockConfirmedAt -= 4000;
  await sync.sync();
  assert.equal(requests.length, 1, 'a sync 4 s later (another save just sent the clock) sends nothing');

  clockMs += 8000; sync.clockConfirmedAt -= 8000; // a tick 12 s after a save in between: skipping it would lose 42 s
  await sync.sync();
  assert.equal(requests.length, 2, 'the next tick sends the clock');
  assert.deepEqual(Object.keys(requests[1].body).sort(), ['clientTs', 'scenarioClock', 'timedMessages'], 'only the clock block');

  counting = false;
  clockMs += 60000; sync.clockConfirmedAt -= 60000;
  await sync.sync();
  assert.equal(requests.length, 2, 'once every timer is done the 5-minute rule applies again');
});

test('a failed sync confirms nothing, so the next one resends the change with its current value', async () => {
  const sync = resetGame();
  await sync.sync();
  window.gameState.globalVariables.a = 2;
  window.npcManager.phone.hax.history.push({ type: 'npc', text: 'new', read: false });
  reply = () => ({ ok: false, json: { error: 'boom' } });
  await sync.sync();
  window.gameState.globalVariables.a = 3;
  reply = () => ({ ok: true, json: { success: true } });
  await sync.sync();
  const body = requests[2].body;
  assert.deepEqual(body.globalVariables, { a: 3 });
  assert.ok(body.phoneState.hax, 'the phone thread is resent too');
  await sync.sync();
  assert.equal(requests.length, 3);
});

test('a stale answer confirms nothing', async () => {
  const sync = resetGame();
  reply = () => ({ ok: true, json: { success: true, stale: true } });
  await sync.sync();
  reply = () => ({ ok: true, json: { success: true } });
  await sync.sync();
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[1].body.globalVariables, { a: 1, b: true }, 'everything is sent again');
  assert.equal(requests[1].body.currentRoom, 'lobby');
  assert.ok(requests[1].body.phoneState.hax);
});

// R4 MINOR 1: the server now skips (not rolls back) a currentRoom it refuses and
// reports it in notSaved while the rest of the batch commits. The client must confirm
// the rest of the batch, not loop re-sending the refused room, and send a room again
// only when the room changes.
test('a notSaved currentRoom does not loop: the rest of the batch is confirmed and the room is resent only when it changes', async () => {
  const sync = resetGame();
  await sync.sync(); // full snapshot, all accepted

  // Move to a room the server refuses; a global changes in the same batch.
  window.currentPlayerRoom = 'secure_area';
  window.gameState.globalVariables.a = 2;
  reply = () => ({ ok: true, json: { success: true, notSaved: ['currentRoom'] } });
  await sync.sync();
  const refusedBody = requests[1].body;
  assert.equal(refusedBody.currentRoom, 'secure_area', 'the room was sent');
  assert.deepEqual(refusedBody.globalVariables, { a: 2 }, 'the global rode along');

  // The rest of the batch is confirmed (not resent) and the refused room is not resent.
  reply = () => ({ ok: true, json: { success: true } });
  await sync.sync();
  assert.equal(requests.length, 2, 'nothing is resent: the global is confirmed and the refused room is not looped');

  // The room is sent again only when it actually changes.
  window.currentPlayerRoom = 'vault';
  await sync.sync();
  assert.equal(requests.length, 3);
  assert.equal(requests[2].body.currentRoom, 'vault', 'a new room is sent');
  assert.equal(requests[2].body.globalVariables, undefined, 'only the changed room, not the confirmed global');
});

test('one sync in flight: calls meanwhile share one run straight after it', async () => {
  const sync = resetGame();
  let release;
  let inFlight = 0;
  let maxInFlight = 0;
  reply = () => {
    inFlight++; maxInFlight = Math.max(maxInFlight, inFlight);
    return new Promise(resolve => { release = () => { inFlight--; resolve({ ok: true, json: { success: true } }); }; });
  };
  const first = sync.sync();
  await new Promise(r => setImmediate(r));
  window.gameState.globalVariables.a = 5;
  const second = sync.sync();
  const third = sync.sync();
  assert.equal(second, third, 'queued callers share the follow-up run');
  assert.equal(requests.length, 1, 'nothing runs in parallel');
  release();
  await first;
  await new Promise(r => setImmediate(r));
  assert.equal(requests.length, 2, 'the queued sync runs straight after');
  release();
  await second;
  assert.equal(maxInFlight, 1);
  assert.deepEqual(requests[1].body.globalVariables, { a: 5 });
});

test('clientTs always increases, even within one millisecond or with the clock set back', async () => {
  const sync = resetGame();
  const realNow = Date.now;
  try {
    Date.now = () => 1000;
    const a = sync.nextClientTs();
    const b = sync.nextClientTs();
    Date.now = () => 500;
    const c = sync.nextClientTs();
    assert.ok(a < b && b < c, `${a} < ${b} < ${c}`);
  } finally {
    Date.now = realNow;
  }
  await sync.sync();
  window.gameState.globalVariables.a = 9;
  await sync.sync();
  assert.ok(requests[1].body.clientTs > requests[0].body.clientTs);
});

test('flush sends the changes since the last confirmed sync, with the clock, by keepalive', async () => {
  const sync = resetGame();
  await sync.sync();
  window.gameState.globalVariables.a = 7;
  sync.flush();
  await new Promise(r => setImmediate(r));
  const req = requests[1];
  assert.equal(req.init.keepalive, true);
  assert.deepEqual(req.body.globalVariables, { a: 7 });
  assert.equal(req.body.notes, undefined);
  assert.ok(req.body.scenarioClock, 'the clock is always on a flush');
  assert.ok(req.body.clientTs > requests[0].body.clientTs);

  // Nothing changed at all: the flush still saves the clock
  const idle = resetGame();
  await idle.sync();
  idle.flush();
  await new Promise(r => setImmediate(r));
  assert.deepEqual(Object.keys(requests[1].body).sort(), ['clientTs', 'scenarioClock', 'timedMessages']);
});

test('an oversized flush falls back to the reload-critical sections and keeps clientTs', async () => {
  const sync = resetGame();
  window.gameState.notes = [{ id: 'big', title: 'B', text: 'x'.repeat(70000) }];
  sync.flush();
  await new Promise(r => setImmediate(r));
  const body = requests[0].body;
  assert.equal(body.notes, undefined);
  assert.ok(body.globalVariables);
  assert.ok(body.phoneState);
  assert.equal(typeof body.clientTs, 'number');
});

test('scenarioBriefShown is sent once, then not again once confirmed', async () => {
  const sync = resetGame();
  await sync.sync();
  assert.equal(requests[0].body.scenarioBriefShown, undefined, 'not shown yet');
  window.gameState.scenarioBriefShown = true;
  await sync.sync();
  assert.equal(requests[1].body.scenarioBriefShown, true);
  window.gameState.globalVariables.a = 2;
  await sync.sync();
  assert.equal(requests[2].body.scenarioBriefShown, undefined);
});

// stableJson: an order-independent string for comparing a current value with
// the jsonb-reordered copy the bootstrap sends back (plan 2.1).
test('stableJson sorts object keys at every depth and keeps array order', () => {
  assert.equal(
    stableJson({ b: 1, a: { d: 2, c: 3 } }),
    stableJson({ a: { c: 3, d: 2 }, b: 1 }),
    'two objects differing only in key order compare equal'
  );
  assert.equal(stableJson({ b: 1, a: 2 }), '{"a":2,"b":1}');
  // arrays keep their order; nested objects inside them are still sorted
  assert.equal(stableJson([{ y: 1, x: 2 }]), '[{"x":2,"y":1}]');
  assert.notEqual(stableJson([1, 2]), stableJson([2, 1]), 'array order is significant');
  // undefined is dropped from objects and nulled in arrays, as JSON.stringify does
  assert.equal(stableJson({ a: undefined, b: 1 }), '{"b":1}');
  assert.equal(stableJson([undefined]), '[null]');
  // reachable as a static on the class for callers holding the instance
  assert.equal(StateSync.stableJson({ b: 1, a: 2 }), '{"a":2,"b":1}');
});

// --- R1: seed confirmed from the bootstrap (SYNC_DELTAS_PLAN 3.2, 3.7) ---

// The saved blocks that match resetGame()'s current state, so a seed from them
// leaves buildChanges with nothing to send.
const matchingSaved = (over = {}) => ({
  savedGlobalVariables: { a: 1, b: true },
  savedNotes: [{ id: 'n1', title: 'T', text: 'x' }],
  savedTriggeredEvents: { 'hax:start:0': 1 },
  savedCurrentRoom: 'lobby',
  savedScenarioClock: { elapsedMs: 600000, timers: { fired: [], cancelled: [], started: {} } },
  savedTimedMessages: { pending: [], delivered: [] },
  ...over
});
// restorePhoneState marks the saved phone threads on load; the mock does the same.
const markPhone = () => window.npcManager.markPhoneStateSynced(window.npcManager.exportPhoneState({ onlyChanged: false }));

test('seedFromSaved: a reordered saved object seeds the same string as the ordered one', () => {
  const a = seedFromSaved({ savedGlobalVariables: { x: { id: 'm1', read: true } } });
  const b = seedFromSaved({ savedGlobalVariables: { x: { read: true, id: 'm1' } } });
  assert.equal(a.globalVariables.x, b.globalVariables.x);
});

test('after a seed that matches the loaded state, the first buildChanges sends nothing', () => {
  const sync = resetGame();
  markPhone();
  sync.seedFromBootstrap(matchingSaved());
  assert.equal(sync.buildChanges(), null);
});

test('when the page starts in a different room, the first buildChanges sends only currentRoom (with the clock, timed texts)', () => {
  const sync = resetGame();
  markPhone();
  sync.seedFromBootstrap(matchingSaved({ savedCurrentRoom: 'vault' }));
  const changes = sync.buildChanges();
  assert.equal(changes.body.currentRoom, 'lobby');
  assert.equal(changes.body.globalVariables, undefined);
  assert.equal(changes.body.notes, undefined);
  assert.equal(changes.body.triggeredEvents, undefined);
});

test('one global changed after a matching seed sends only that key', () => {
  const sync = resetGame();
  markPhone();
  sync.seedFromBootstrap(matchingSaved());
  window.gameState.globalVariables.a = 2;
  const changes = sync.buildChanges();
  assert.deepEqual(changes.body.globalVariables, { a: 2 });
});

test('a saved section key the client never holds this page is not sent as null', () => {
  const sync = resetGame();
  markPhone();
  sync.seedFromBootstrap(matchingSaved({ savedNpcInkVariables: { eve: { met: true } } }));
  assert.equal(sync.buildChanges(), null, 'eve is confirmed but never held, so not deleted');
});

test('a saved global the client deletes before the first sync is sent as null', () => {
  const sync = resetGame();
  markPhone();
  sync.seedFromBootstrap(matchingSaved({ savedGlobalVariables: { a: 1, b: true, siem: 'x' } }));
  // window.gameState holds a and b only (siem deleted after the Object.assign)
  const changes = sync.buildChanges();
  assert.deepEqual(changes.body.globalVariables, { siem: null });
});

test('a seed after a confirmed sync keeps the acknowledgement; a second seed does nothing', () => {
  const sync = resetGame();
  sync.confirmed.globalVariables = { a: stableJson(2) };
  sync.seedFromBootstrap({ savedGlobalVariables: { a: 1, b: true } });
  assert.equal(sync.confirmed.globalVariables.a, stableJson(2), 'the ack is kept');
  assert.equal(sync.confirmed.globalVariables.b, stableJson(true), 'the new key is seeded');
  const snapshot = JSON.stringify(sync.confirmed);
  sync.seedFromBootstrap({ savedGlobalVariables: { a: 999, z: 9 } });
  assert.equal(JSON.stringify(sync.confirmed), snapshot, 'the second seed is a no-op');
});

// --- se_captures is server-owned: never sent, never seeded (SYNC_DELTAS_PLAN 3.2, 6a) ---

test('se_captures in the live globals is left out of the outgoing body', () => {
  const sync = resetGame();
  markPhone();
  sync.seedFromBootstrap(matchingSaved());
  window.gameState.globalVariables.se_captures = { len: { targetId: 'len', kind: 'credential', at: 1 } };
  assert.equal(sync.buildChanges(), null, 'the capture mirror is not a change and is not sent');
});

test('se_captures in the saved globals is not seeded and not deleted', () => {
  const sync = resetGame();
  markPhone();
  sync.seedFromBootstrap(matchingSaved({ savedGlobalVariables: { a: 1, b: true, se_captures: { len: {} } } }));
  assert.equal(sync.confirmed.globalVariables.se_captures, undefined, 'the server-owned global is not seeded');
  assert.equal(sync.buildChanges(), null, 'and the client never holds it, so it is never sent as null');
});

test('a registered part with a build value makes buildChanges non-null when nothing else changed', () => {
  const sync = resetGame();
  markPhone();
  sync.seedFromBootstrap(matchingSaved());
  assert.equal(sync.buildChanges(), null, 'nothing else changed');
  sync.registerPart('captures', { build: () => [{ targetId: 'len', kind: 'credential' }] });
  const changes = sync.buildChanges();
  assert.ok(changes, 'the part alone is a change');
  assert.deepEqual(changes.body.captures, [{ targetId: 'len', kind: 'credential' }]);
});

// Defect fix (GATED_DOOR §3.3a): the real client reads window.currentPlayerRoom (a room id
// string), not the dead window.currentRoom. These assert the sync body carries the actual room
// and that an unchanged room is a no-op, so the viaPass credit's currentRoom actually arrives.
test('a real currentPlayerRoom change is sent in the body', () => {
  const sync = resetGame();
  markPhone();
  sync.seedFromBootstrap(matchingSaved());           // confirmed room = lobby (the current one)
  assert.equal(sync.buildChanges(), null, 'standing still sends nothing');
  window.currentPlayerRoom = 'secure_area';          // the player slips into the route room
  const changes = sync.buildChanges();
  assert.ok(changes, 'moving room is a change');
  assert.equal(changes.body.currentRoom, 'secure_area', 'the body carries the real room id');
});

test('an unchanged currentPlayerRoom is not re-sent', () => {
  const sync = resetGame();
  markPhone();
  sync.seedFromBootstrap(matchingSaved());
  window.currentPlayerRoom = 'secure_area';
  const first = sync.buildChanges();
  assert.equal(first.body.currentRoom, 'secure_area');
  sync.confirm(first);                                // the server accepted it
  assert.equal(sync.buildChanges(), null, 'the same room is not sent again');
});

// An empty detection ('' before the first detect) must not send a bare '' the server guard
// would refuse; it collapses to undefined and is skipped.
test('an empty currentPlayerRoom is never sent', () => {
  const sync = resetGame();
  markPhone();
  sync.seedFromBootstrap(matchingSaved({ savedCurrentRoom: undefined }));
  window.currentPlayerRoom = '';
  const changes = sync.buildChanges();
  if (changes) assert.equal(changes.body.currentRoom, undefined, 'no bare empty-string room');
});

// --- Phone delta sync (PHONE_STATE_DELTA_SYNC_PLAN 3.5): what StateSync passes on from the answer ---

test('confirm passes phoneSeq and phoneResync on, and a contact left needing a whole form asks for a sync soon', async () => {
  const sync = resetGame();
  const calls = [];
  window.npcManager.markPhoneStateSynced = (exported, opts) => { calls.push(opts); return opts.resync ? opts.resync : []; };
  let soon = 0;
  sync.requestSoon = () => { soon++; };
  reply = () => ({ ok: true, json: { success: true, phoneSeq: { hax: 3 }, phoneResync: ['ghost'] } });
  await sync.sync();
  assert.deepEqual(calls[0].serverSeq, { hax: 3 });
  assert.deepEqual(calls[0].resync, ['ghost']);
  assert.equal(typeof calls[0].keyOf, 'function');
  assert.equal(soon, 1);
});

test('a stale answer with phoneResync is read before the stale return; notSaved phoneState flags nothing', async () => {
  const sync = resetGame();
  const required = [];
  window.npcManager.requirePhoneResync = ids => { required.push(ids); return ids; };
  let marked = 0;
  window.npcManager.markPhoneStateSynced = () => { marked++; return []; };
  sync.requestSoon = () => {};
  reply = () => ({ ok: true, json: { success: true, stale: true, phoneResync: ['hax'] } });
  await sync.sync();
  assert.deepEqual(required, [['hax']]);
  assert.equal(marked, 0, 'a stale answer confirms nothing');
  reply = () => ({ ok: true, json: { success: true, notSaved: ['phoneState'] } });
  window.gameState.globalVariables.a = 9;
  await sync.sync();
  assert.equal(marked, 0, 'notSaved phoneState is not confirmed');
  assert.equal(required.length, 1, 'and nothing is flagged');
});

// MCI J2 (R1 M2): the answer's routeFaded ids join window.routeFadedIds, in memory only (mirrors routeHeld)
test('the answer routeFaded ids join window.routeFadedIds; a missing set is created, nothing is sent back, a stale answer adds none', async () => {
  const sync = resetGame();
  delete globalThis.window.routeFadedIds;
  reply = () => ({ ok: true, json: { success: true, routeFaded: ['lodge_a', 'lodge_b', 7, ''] } });
  await sync.sync();
  assert.deepEqual([...globalThis.window.routeFadedIds].sort(), ['lodge_a', 'lodge_b'], 'created, strings only');

  globalThis.window.routeFadedIds = new Set(['keep_me']);
  window.gameState.globalVariables.c = 2;
  reply = () => ({ ok: true, json: { success: true, routeFaded: ['lodge_c'] } });
  await sync.sync();
  assert.deepEqual([...globalThis.window.routeFadedIds].sort(), ['keep_me', 'lodge_c'], 'added to the existing set');
  assert.ok(!JSON.stringify(requests.at(-1).body).includes('routeFaded'), 'the set is never sent back');

  window.gameState.globalVariables.d = 3;
  reply = () => ({ ok: true, json: { success: true, stale: true, routeFaded: ['lodge_d'] } });
  await sync.sync();
  assert.ok(!globalThis.window.routeFadedIds.has('lodge_d'), 'a stale answer is not read');
  delete globalThis.window.routeFadedIds;
});

// MCI J3 (J2 R1 m4): a sync answer that lists held or faded ids raises one window event, so an open screen can update its line
test('an answer with routeHeld or routeFaded ids raises break-escape:route-info with those ids; one with none raises nothing', async () => {
  const sync = resetGame();
  const seen = [];
  const oldCE = globalThis.CustomEvent;
  globalThis.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init?.detail; } };
  globalThis.window.dispatchEvent = (ev) => { if (ev.type === 'break-escape:route-info') seen.push(ev); };
  try {
    reply = () => ({ ok: true, json: { success: true, routeHeld: ['lodge_a', 7], routeFaded: ['lodge_b'] } });
    await sync.sync();
    assert.equal(seen.length, 1);
    assert.equal(seen[0].type, 'break-escape:route-info');
    assert.deepEqual(seen[0].detail.ids, ['lodge_a', 'lodge_b']);
    window.gameState.globalVariables.e = 5;
    reply = () => ({ ok: true, json: { success: true } });
    await sync.sync();
    assert.equal(seen.length, 1, 'nothing listed, nothing raised');
    window.gameState.globalVariables.f = 6;
    reply = () => ({ ok: true, json: { success: true, stale: true, routeHeld: ['lodge_z'] } });
    await sync.sync();
    assert.equal(seen.length, 1, 'a stale answer is not read');
  } finally {
    delete globalThis.window.dispatchEvent;
    globalThis.CustomEvent = oldCE;
    delete globalThis.window.routeHeldIds; delete globalThis.window.routeFadedIds;
  }
});

// MCI J (B): a sync answer's routeHeld ids join window.routeHeldIds, in memory only
test('the answer routeHeld ids join window.routeHeldIds; nothing is sent back, and a stale answer adds none', async () => {
  const sync = resetGame();
  delete globalThis.window.routeHeldIds;
  reply = () => ({ ok: true, json: { success: true, routeHeld: ['lodge_a', 'lodge_b', 7, ''] } });
  await sync.sync();
  assert.deepEqual([...globalThis.window.routeHeldIds].sort(), ['lodge_a', 'lodge_b'], 'strings only, merged into a new set');

  globalThis.window.routeHeldIds = new Set(['keep_me']);
  window.gameState.globalVariables.c = 2;
  reply = () => ({ ok: true, json: { success: true, routeHeld: ['lodge_c'] } });
  await sync.sync();
  assert.deepEqual([...globalThis.window.routeHeldIds].sort(), ['keep_me', 'lodge_c'], 'added to the existing set');
  assert.ok(!JSON.stringify(requests.at(-1).body).includes('routeHeld'), 'the set is never sent back');

  window.gameState.globalVariables.d = 3;
  reply = () => ({ ok: true, json: { success: true, stale: true, routeHeld: ['lodge_d'] } });
  await sync.sync();
  assert.ok(!globalThis.window.routeHeldIds.has('lodge_d'), 'a stale answer is not read');
  delete globalThis.window.routeHeldIds;
});

// ---- MI2: per-NPC person-chat story states (npcStoryStates), fail-first tests 11-14 ----
// Plan: tmp/handover/mi2/npcstate/PLAN.md sections 5 and 8. Run with: node test/js/state-sync.test.mjs

const { createRequire } = await import('node:module');
const inkjsLib = createRequire(import.meta.url)(join(js, '../assets/vendor/ink.js'));
const storyFixture = JSON.parse(readFileSync(join(here, 'fixtures/npc_story_states.json'), 'utf8').replace(/^﻿/, ''));
const { default: realManager } = await import(pathToFileURL(join(js, 'systems/npc-conversation-state.js')).href);

/** The fixture story at its first choice rest, and at the rest after taking choice `pick`. */
function fixtureRests() {
  const story = new inkjsLib.Story(storyFixture);
  while (story.canContinue) story.Continue();
  const first = { s: story.state.ToJson(), choices: story.currentChoices.map(c => c.text) };
  story.ChooseChoiceIndex(0);
  while (story.canContinue) story.Continue();
  const second = { s: story.state.ToJson(), choices: story.currentChoices.map(c => c.text) };
  return { first, second };
}
const storyEntry = (s, at) => ({ s, h: '0123456789abcd', k: 'hub', c: 'start', at });
const storyKeys = (body) => Object.keys(body?.npcStoryStates || {}).sort();

async function withStoryManager(manager, fn) {
  const before = window.npcConversationStateManager;
  window.npcConversationStateManager = manager;
  try { await fn(); } finally { window.npcConversationStateManager = before; }
}

test('11 one NPC changed: the delta carries exactly that NPC, and its s loads at the same choice set', async () => {
  const sync = resetGame();
  const { first, second } = fixtureRests();
  let states = { a: storyEntry(first.s, 1000), b: storyEntry(first.s, 1001) };
  await withStoryManager({ exportNpcStoryStates: () => JSON.parse(JSON.stringify(states)) }, async () => {
    await sync.sync();
    assert.deepEqual(storyKeys(requests[0]?.body), ['a', 'b'], 'the first sync sends every NPC');
    states = { ...states, a: storyEntry(second.s, 2000) };
    clockMs += 30000;
    await sync.sync();
    assert.equal(requests.length, 2);
    assert.deepEqual(storyKeys(requests[1].body), ['a'], 'only the changed NPC');
    const fresh = new inkjsLib.Story(storyFixture);
    fresh.state.LoadJson(requests[1].body.npcStoryStates.a.s);
    assert.deepEqual(fresh.currentChoices.map(c => c.text), second.choices, 'the sent s resumes at the same choice set');
  });
});

test('12 an s under 24K characters but over 24 KB is not exported; the other NPCs in the body are', async () => {
  const sync = resetGame();
  const { first } = fixtureRests();
  const wide = JSON.stringify({ ...JSON.parse(first.s), pad: 'é'.repeat(13000) });
  assert.ok(wide.length < 24 * 1024 && Buffer.byteLength(wide) > 24 * 1024, 'the padded s is under 24K characters and over 24 KB');
  realManager.conversationStates.clear();
  realManager.conversationStates.set('wide', { timestamp: 1, hasEnded: false, settled: { ...storyEntry(wide, 3000), rest: 1 } });
  realManager.conversationStates.set('normal', { timestamp: 1, hasEnded: false, settled: { ...storyEntry(first.s, 3001), rest: 1 } });
  try {
    await withStoryManager(realManager, async () => {
      await sync.sync();
      assert.deepEqual(storyKeys(requests[0]?.body), ['normal'], 'the multi-byte entry is left out, the other goes');
    });
  } finally {
    realManager.conversationStates.clear();
  }
});

test('13 an answer that refuses an NPC does not confirm it, its value is not re-sent, and a new settle goes and is confirmed', async () => {
  const sync = resetGame();
  const { first, second } = fixtureRests();
  let states = { a: storyEntry(first.s, 1000), b: storyEntry(first.s, 1001) };
  await withStoryManager({ exportNpcStoryStates: () => JSON.parse(JSON.stringify(states)) }, async () => {
    reply = () => ({ ok: true, json: { success: true, npcStoryRefused: ['a'] } });
    await sync.sync();
    assert.deepEqual(storyKeys(requests[0]?.body), ['a', 'b']);
    reply = () => ({ ok: true, json: { success: true } });

    states = { ...states, b: storyEntry(second.s, 3000) };
    clockMs += 30000;
    await sync.sync();
    assert.equal(requests.length, 2);
    assert.deepEqual(storyKeys(requests[1].body), ['b'], "the refused value of 'a' is not sent again");

    states = { ...states, a: storyEntry(second.s, 4000) };
    clockMs += 30000;
    await sync.sync();
    assert.equal(requests.length, 3);
    assert.deepEqual(storyKeys(requests[2].body), ['a'], 'a new settle is sent');

    const sentSoFar = requests.length;
    clockMs += 30000;
    await sync.sync();
    assert.equal(requests.length, sentSoFar, "and confirmed: nothing to send after a clean answer");
  });
});

test('14 three 24 KB entries: the pagehide body fits 60 KB and keeps the newest settle', async () => {
  const sync = resetGame();
  const { first } = fixtureRests();
  const big = (pad) => JSON.stringify({ ...JSON.parse(first.s), pad: 'x'.repeat(pad) });
  const room = 24 * 1024 - 60 - big(0).length;
  const states = { x: storyEntry(big(room), 1000), y: storyEntry(big(room), 2000), z: storyEntry(big(room), 3000) };
  await withStoryManager({ exportNpcStoryStates: () => JSON.parse(JSON.stringify(states)) }, async () => {
    const changes = sync.buildChanges();
    assert.deepEqual(storyKeys(changes?.body), ['x', 'y', 'z'], 'the full delta holds all three');
    const sized = sync._sizeFlushBody(changes, Date.now(), 60 * 1024);
    assert.ok(sized, 'a body fits the budget');
    assert.ok(Buffer.byteLength(sized.body) <= 60 * 1024, 'within 60 KB');
    assert.deepEqual(storyKeys(sized.sent), ['z'], 'only the entry with the newest at');
  });
});

// BL1 item 3: the last reduced flush list used to drop phoneState but keep timedMessages,
// so a delivered timed text could reload without its thread. They now go together.
test('15 an oversized phone thread: no reduced flush body has timedMessages without phoneState', () => {
  const sync = resetGame();
  const timedMessages = { delivered: ['t1'], held: [] };
  const triggeredEvents = ['ev1'];
  const globalVariables = { g: 1 };
  const row = (i) => ({ type: 'npc', text: 'x'.repeat(200), timestamp: i, read: true });
  const phoneState = { npc_a: { messages: Array.from({ length: 400 }, (_, i) => row(i)) } };
  const changes = { body: { globalVariables, timedMessages, triggeredEvents, phoneState, mailState: { pad: 'm'.repeat(1000) } } };
  const sized = sync._sizeFlushBody(changes, Date.now(), 4 * 1024);
  assert.ok(sized && sized.reduced, 'the thread does not fit, a reduced body does');
  assert.equal(sized.sent.phoneState, undefined);
  assert.equal(sized.sent.timedMessages, undefined, 'timed texts dropped with the thread');
  assert.equal(sized.sent.triggeredEvents, undefined, 'and the handlers that scheduled them');
  assert.deepEqual(sized.sent.globalVariables, globalVariables);
  // A small thread that fits without mail keeps all three.
  const small = { body: { ...changes.body, phoneState: { npc_a: { messages: [row(1)] } }, mailState: { pad: 'm'.repeat(8000) } } };
  const kept = sync._sizeFlushBody(small, Date.now(), 4 * 1024);
  assert.equal(kept.sent.mailState, undefined);
  assert.ok(kept.sent.phoneState && kept.sent.timedMessages && kept.sent.triggeredEvents);
});
