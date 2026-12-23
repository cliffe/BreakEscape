// recheckAtOpen (npc-manager.js _recheckAtOpenDrops) on m09 Dillard's back-off and ten-second rows.
// A scripted person-chat opens 500 ms after its event. A player who brushed the stacks doorway and
// stepped straight out used to get "I told you" from the loading dock, and he followed them out
// hostile. With the flag the mapping is read again at open: no chat, he stays calm, and the next
// real entry fires it exactly once (the trigger is given back, so the 5 s cooldown does not eat it).
// Real NPCManager and dispatcher with the rendered scenario's rows. The room tracker rows
// (player_in_open_stacks) are registered AFTER the guard: the unfavourable order a room reload can
// give, so the room_entered check must not depend on the tracker.
// Run with: node test/js/m09-guard-recheck-at-open.test.mjs
// BE_JS_DIR points the engine import at another copy of public/break_escape/js (the fix-removed run).
import './helpers/phaser-alive-fs.mjs';
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = process.env.BE_JS_DIR || join(root, 'public/break_escape/js');
const erb = process.env.M09_SCENARIO || join(root, 'scenarios/m09_digital_archaeology/scenario.json.erb');
const RUBY = 'print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))';
const scenario = JSON.parse(execFileSync('/usr/bin/ruby', ['-r', join(root, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY, erb],
  { encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 }));
const guardRecord = scenario.rooms.open_stacks.npcs.find(n => n.id === 'archive_guard');
const hax = scenario.rooms.loading_dock.npcs.find(n => n.id === 'agent_0x99');
// Only HaX's room trackers: the rest of his rows (hints, texts) have nothing to do with this
const trackerRows = hax.eventMappings.filter(m => m.setGlobal && 'player_in_open_stacks' in m.setGlobal);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
const NPCManager = (await import(pathToFileURL(join(js, 'systems/npc-manager.js')))).default;
const Dispatcher = (await import(pathToFileURL(join(js, 'systems/npc-events.js')))).default;

const BACKED_OFF = { tran_alerted: true, archive_guard_warned: true, archive_guard_backed_off: false, archive_guard_ko: false,
  beta_wipe_started: false, beta_uplink_cut: false, beta_wiped: false, player_in_open_stacks: false };

// One page load. `saved` carries the globals of the last one (a reload).
function world(globals = {}, saved = null) {
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  const g = saved ? { ...saved } : { ...structuredClone(scenario.globalVariables), ...BACKED_OFF, ...globals };
  window.gameState = { globalVariables: g, npcVisibility: {} };
  window.eventDispatcher = new Dispatcher();
  window.currentPlayerRoom = 'loading_dock';
  window.lastPlayerRoom = 'loading_dock';
  const m = new NPCManager(window.eventDispatcher, null);
  const hostile = new Set();
  window.npcHostileSystem = { isNPCHostile: id => hostile.has(id), isNPCKO: () => false, setNPCHostile: (id, v) => v ? hostile.add(id) : hostile.delete(id) };
  window.npcBehaviorManager = { setNPCVisible: (id, v) => m.recordNpcVisibility(id, v), walkNPCIn() {}, walkNPCOut() {}, cancelWalk: () => null, getBehavior: () => null };
  window.showNotification = () => {};
  window.playerInCombat = () => false;
  const chats = [];
  const emit = (name, data = {}) => window.eventDispatcher.emit(name, data);
  const set = (k, value) => { const oldValue = g[k]; g[k] = value; emit(`global_variable_changed:${k}`, { name: k, value, oldValue }); };
  // What his knots do once a chat is on screen (m09_archive_guard.ink): back_again clears the
  // back-off and turns him hostile; the player's tap on him after backing off goes there too.
  const framework = {
    currentMinigame: null,
    startMinigame(type, _c, p) {
      const mg = { npcId: p?.npcId, startKnot: p?.startKnot, conversation: {} };
      chats.push({ type, knot: p?.startKnot, at: Date.now() });
      framework.currentMinigame = mg;
      if (p?.startKnot === 'back_again') { set('archive_guard_backed_off', false); hostile.add('archive_guard'); }
      return mg;
    },
    endMinigame() { framework.currentMinigame = null; }
  };
  window.MinigameFramework = framework;
  m.barkSystem = { showBark: () => {}, answersInView: () => false };
  m.registerNPC(structuredClone(guardRecord));
  m.registerNPC({ id: 'tracker', npcType: 'phone', displayName: 'tracker', eventMappings: structuredClone(trackerRows) });
  const tick = (ms) => { for (let t = 0; t < ms; t += 50) mock.timers.tick(50); };
  const enter = (roomId) => {
    window.currentPlayerRoom = roomId;
    window.lastPlayerRoom = roomId;
    emit('room_entered', { roomId });
    emit(`room_entered:${roomId}`, { roomId });
  };
  const close = () => { framework.endMinigame(); emit('conversation_closed:archive_guard', { npcId: 'archive_guard' }); };
  const fights = () => chats.filter(c => c.knot === 'back_again').length;
  return { g, m, chats, hostile, emit, set, enter, tick, close, fights, framework };
}

// He has just let the player go (the back-off choice), with the player still in the stacks
function backedOff(extra = {}) {
  const w = world(extra);
  w.enter('open_stacks');
  w.set('archive_guard_backed_off', true);
  return w;
}

test('scenario: the three back-off rows and the three ten-second rows carry recheckAtOpen, nothing else does', () => {
  const rows = guardRecord.eventMappings;
  const flagged = rows.map((r, i) => r.recheckAtOpen === true ? i : null).filter(i => i !== null);
  const backOff = rows.map((r, i) => r.targetKnot === 'back_again' ? i : null).filter(i => i !== null);
  assert.deepEqual(flagged, backOff);
  assert.equal(flagged.length, 6);
  for (const i of flagged) assert.equal(rows[i].conversationMode, 'person-chat');
});

test('a doorway brush (out at 200 ms) opens no chat, he stays calm, and the back-off stands', () => {
  const w = world({ archive_guard_backed_off: true });
  w.enter('open_stacks');
  w.tick(200);
  w.enter('loading_dock');
  w.tick(1000);
  assert.equal(w.fights(), 0, 'no "I told you" from the loading dock');
  assert.equal(w.hostile.has('archive_guard'), false, 'he does not follow them out hostile');
  assert.equal(w.g.archive_guard_backed_off, true);
  assert.equal(w.m.getNPC('archive_guard').currentKnot, 'start', 'the knot is put back');
});

test('after a brush, the next real entry starts the fight exactly once, inside the old cooldown', () => {
  const w = world({ archive_guard_backed_off: true });
  w.enter('open_stacks');
  w.tick(200);
  w.enter('loading_dock');
  w.tick(800);
  w.enter('open_stacks');   // 1 s after the brush: within the default 5 s cooldown
  w.tick(1000);
  assert.equal(w.fights(), 1);
  w.close();
  w.enter('loading_dock');
  w.tick(200);
  w.enter('open_stacks');
  w.tick(12000);
  assert.equal(w.fights(), 1, 'back_again cleared the back-off: never a second time');
});

test('a reload after the brush: the next entry still fires once', () => {
  const first = world({ archive_guard_backed_off: true });
  first.enter('open_stacks');
  first.tick(200);
  first.enter('loading_dock');
  first.tick(1000);
  assert.equal(first.fights(), 0);
  const w = world({}, first.g);   // the page reloads with the saved globals
  assert.equal(w.g.archive_guard_backed_off, true);
  w.enter('open_stacks');
  w.tick(1000);
  assert.equal(w.fights(), 1);
});

test('a reload inside the start delay leaves nothing pending, and the next entry fires once', () => {
  const first = world({ archive_guard_backed_off: true });
  first.enter('open_stacks');
  first.tick(200);
  const w = world({}, first.g);
  w.tick(2000);
  assert.equal(w.fights() + first.fights(), 0);
  w.enter('open_stacks');
  w.tick(1000);
  assert.equal(w.fights(), 1);
});

test('staying past the ten seconds still starts the fight, once', () => {
  const w = backedOff();
  w.tick(10600);
  assert.equal(w.fights(), 1);
  assert.equal(w.hostile.has('archive_guard'), true);
  w.close();
  w.tick(12000);
  assert.equal(w.fights(), 1);
});

test('leaving at 10.2 s, inside the start delay, counts as leaving in time; coming back fires once', () => {
  const w = backedOff();
  w.tick(10200);
  w.enter('loading_dock');
  w.tick(2000);
  assert.equal(w.fights(), 0, 'he backs off as if they left before ten seconds');
  assert.equal(w.hostile.has('archive_guard'), false);
  assert.equal(w.g.archive_guard_backed_off, true);
  w.enter('open_stacks');
  w.tick(1000);
  assert.equal(w.fights(), 1, 'the room_entered back-off row meets them');
});

test('tapping him after backing off starts the fight once, and neither row adds a second', () => {
  const w = backedOff();
  w.tick(3000);
  // The player taps him: start redirects to back_again (ink), so his own chat runs the fight
  w.framework.startMinigame('person-chat', null, { npcId: 'archive_guard', startKnot: 'back_again' });
  w.tick(9000);
  w.close();
  w.enter('loading_dock');
  w.tick(200);
  w.enter('open_stacks');
  w.tick(2000);
  assert.equal(w.fights(), 1);
});

test('a tap inside the ten-second row\'s start delay: that chat is dropped at open', () => {
  const w = backedOff();
  w.tick(10100);
  w.framework.startMinigame('person-chat', null, { npcId: 'archive_guard', startKnot: 'back_again' });
  w.close();
  w.tick(3000);
  assert.equal(w.fights(), 1);
});

test('without the flag a mapping chat still opens after the player has left (no change to other mappings)', () => {
  const w = world({ archive_guard_backed_off: true });
  const plain = guardRecord.eventMappings.map(r => { const c = { ...r }; delete c.recheckAtOpen; return c; });
  w.m.unregisterNPC('archive_guard');
  w.m.registerNPC({ ...structuredClone(guardRecord), eventMappings: plain });
  w.enter('open_stacks');
  w.tick(200);
  w.enter('loading_dock');
  w.tick(1000);
  assert.equal(w.fights(), 1, 'the old behaviour: opens 500 ms after the event');
});

test('engine: room helpers read the engine room, with the doorway gap counting as the last room', () => {
  assert.equal(NPCManager.roomEnteredRoom('room_entered:open_stacks', {}), 'open_stacks');
  assert.equal(NPCManager.roomEnteredRoom('room_entered', { roomId: 'lobby' }), 'lobby');
  assert.equal(NPCManager.roomEnteredRoom('global_variable_changed:x', { roomId: 'lobby' }), null);
  for (const gap of [null, '']) {   // rooms.js writes null in a gap
    window.currentPlayerRoom = gap;
    window.lastPlayerRoom = 'open_stacks';
    assert.equal(NPCManager.playerStillInRoom('open_stacks'), true);
    window.lastPlayerRoom = 'loading_dock';
    assert.equal(NPCManager.playerStillInRoom('open_stacks'), false, 'in a gap, having left it');
  }
  window.currentPlayerRoom = 'loading_dock';
  assert.equal(NPCManager.playerStillInRoom('open_stacks'), false);
  window.currentPlayerRoom = undefined;
  window.lastPlayerRoom = undefined;
  assert.equal(NPCManager.playerStillInRoom('open_stacks'), true, 'unknown counts as in');
});
