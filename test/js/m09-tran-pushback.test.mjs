// m09 Tran pushback: warned in the closet, then the uplink pulled, means he attacks (`pulled`);
// unwarned means his old bark only. Drives the real npc-manager with the rendered scenario's rows:
// Tran's own, plus the three HaX rows that track whether the player is in the closet.
// Run with: node test/js/m09-tran-pushback.test.mjs

import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const sys = join(root, 'public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'm09-tran-pushback-'));
for (const f of ['npc-los', 'talk-busy', 'timed-text-hold']) writeFileSync(join(dir, `${f}.mjs`), readFileSync(join(sys, `${f}.js`), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'), readFileSync(join(sys, 'npc-manager.js'), 'utf8')
  .replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'")
  .replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
  .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
  .replace("'../utils/parse-literal.js'", JSON.stringify(pathToFileURL(join(sys, '../utils/parse-literal.js')).href)));

globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

const RUBY = 'print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))';
const scenario = JSON.parse(execFileSync('/usr/bin/ruby', ['-r', join(root, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY,
  join(root, 'scenarios/m09_digital_archaeology/scenario.json.erb')], { encoding: 'utf8', env: plainRubyEnv() }));
const tran = scenario.rooms.server_closet.npcs.find(n => n.id === 'jesse_tran');
const hax = scenario.rooms.loading_dock.npcs.find(n => n.id === 'agent_0x99');
const trackers = hax.eventMappings.filter(m => m.setGlobal && 'player_in_server_closet' in m.setGlobal);

const WARNING = "That's my uplink. Touch it and we've got a problem.";
const OLD = "You pulled my line. There goes my whole night.";

function setup(globals = {}) {
  const G = window.gameState.globalVariables = { ...scenario.globalVariables, tran_outcome: 'left', ...globals };
  const listeners = new Map();
  const dispatcher = {
    on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
    off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
    emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
  };
  window.eventDispatcher = dispatcher;
  window.MinigameFramework = { currentMinigame: null };
  const shown = [], queue = [], chats = [];
  const state = { held: false };
  const show = (p) => { p.onShown?.(); shown.push(p.message); };
  const barks = { showBark(p) { if (state.held) queue.push(p); else show(p); } };
  const m = new NPCManager(dispatcher, barks);
  m.npcs.set('jesse_tran', { id: 'jesse_tran', npcType: 'person', displayName: tran.displayName, roomId: 'server_closet', storyPath: tran.storyPath });
  m.npcs.set('agent_0x99', { id: 'agent_0x99', npcType: 'phone', displayName: 'HaX' });
  m._queueScriptedConversation = (c) => chats.push(c);
  m._setupEventMappings('agent_0x99', trackers);
  m._setupEventMappings('jesse_tran', tran.eventMappings);
  const set = (key, value) => { G[key] = value; dispatcher.emit(`global_variable_changed:${key}`, { name: key, value }); };
  return {
    m, G, shown, chats, state, set,
    enter(room) { window.currentPlayerRoom = window.lastPlayerRoom = room; dispatcher.emit(`room_entered:${room}`, { roomId: room }); },
    release() { state.held = false; for (const p of queue.splice(0)) if (p.stillValid?.() !== false) show(p); else p.onDropped?.(); },
    race() { set('beta_wipe_started', true); },
    pull() { set('beta_uplink_cut', true); }
  };
}

test('the closet tracker: three rows, never once-only', () => {
  assert.equal(trackers.length, 3);
  assert.ok(trackers.every(r => !r.onceOnly));
});

test('entered during the race: one warning, then the pull opens `pulled` once', () => {
  const t = setup();
  t.race();
  t.enter('open_stacks');
  t.enter('server_closet');
  assert.deepEqual(t.shown, [WARNING]);
  assert.equal(t.G.tran_uplink_warned, true);
  t.enter('open_stacks');
  t.enter('server_closet');
  assert.equal(t.shown.length, 1, 'never warned twice');
  t.pull();
  assert.equal(t.chats.length, 1);
  assert.equal(t.chats[0].knot, 'pulled');
  t.pull();
  assert.equal(t.chats.length, 1);
  assert.deepEqual(t.shown, [WARNING], 'no old bark on the warned route');
});

test('already in the closet at the start, warning held behind the phone: set on show, then `pulled`', () => {
  const t = setup();
  t.enter('server_closet');
  assert.equal(t.G.player_in_server_closet, true);
  t.state.held = true;
  t.race();
  assert.equal(t.G.tran_uplink_warned, false, 'not warned while the line is held');
  t.release();
  assert.deepEqual(t.shown, [WARNING]);
  assert.equal(t.G.tran_uplink_warned, true);
  t.enter('open_stacks');
  t.enter('server_closet');
  assert.equal(t.shown.length, 1, 'one warning only');
  t.pull();
  assert.equal(t.chats.length, 1);
});

test('left the closet before the race: no warning until they come back', () => {
  const t = setup();
  t.enter('server_closet');
  t.enter('open_stacks');
  assert.equal(t.G.player_in_server_closet, false);
  t.race();
  assert.deepEqual(t.shown, []);
  assert.equal(t.G.tran_uplink_warned, false);
  t.enter('server_closet');
  assert.deepEqual(t.shown, [WARNING]);
});

test('a reload starts in the loading dock and clears a stale closet flag', () => {
  const t = setup({ player_in_server_closet: true });
  t.enter('loading_dock');
  assert.equal(t.G.player_in_server_closet, false);
});

test('pulled with no warning shown: the old bark only', () => {
  const t = setup({ beta_wipe_started: true });
  window.currentPlayerRoom = 'server_closet';
  t.pull();
  assert.deepEqual(t.shown, [OLD]);
  assert.equal(t.chats.length, 0);
});

test('reload between the pull and the chat: entering the closet opens it once', () => {
  const t = setup({ beta_wipe_started: true, beta_uplink_cut: true, tran_uplink_warned: true });
  t.enter('server_closet');
  t.enter('open_stacks');
  t.enter('server_closet');
  assert.equal(t.chats.length, 1);
  assert.deepEqual(t.shown, []);
});

test('warning held back, then the pull: it is dropped, the old bark plays and there is no fight', () => {
  const t = setup();
  t.enter('server_closet');
  t.state.held = true;
  t.race();
  t.pull();
  t.release();
  assert.deepEqual(t.shown, [OLD]);
  assert.equal(t.G.tran_uplink_warned, false);
  t.enter('open_stacks');
  t.enter('server_closet');
  assert.equal(t.chats.length, 0);
  assert.deepEqual(t.shown, [OLD]);
});

test('warned, then hostile some other way, then the pull: the old bark once, no chat', () => {
  const t = setup({ beta_wipe_started: true, tran_uplink_warned: true, tran_hostile: true });
  window.currentPlayerRoom = 'server_closet';
  t.pull();
  t.pull();
  t.enter('server_closet');
  assert.deepEqual(t.shown, ['You pulled my line. I warned you.']);
  assert.equal(t.chats.length, 0);
});

test('nothing when he was talked round or knocked out, warned or not', () => {
  for (const g of [{ tran_outcome: 'talked' }, { tran_outcome: 'ko' }]) {
    for (const extra of [{ tran_uplink_warned: false }, { tran_uplink_warned: true }, { tran_uplink_warned: true, tran_hostile: true }]) {
      const t = setup({ ...g, ...extra, beta_wipe_started: true });
      window.currentPlayerRoom = 'server_closet';
      t.pull();
      t.enter('server_closet');
      const label = JSON.stringify({ ...g, ...extra });
      assert.equal(t.chats.length, 0, label);
      assert.deepEqual(t.shown, [], label);
    }
  }
});

test('nothing when already hostile and never warned', () => {
  const t = setup({ tran_hostile: true, beta_wipe_started: true });
  window.currentPlayerRoom = 'server_closet';
  t.pull();
  t.enter('server_closet');
  assert.equal(t.chats.length, 0);
  assert.deepEqual(t.shown, []);
});

test('a value-false uplink event does nothing, warned or not', () => {
  for (const extra of [{ tran_uplink_warned: false }, { tran_uplink_warned: true }, { tran_uplink_warned: true, tran_hostile: true }]) {
    const t = setup({ ...extra, beta_wipe_started: true });
    window.currentPlayerRoom = 'server_closet';
    t.set('beta_uplink_cut', false);
    assert.equal(t.chats.length, 0, JSON.stringify(extra));
    assert.deepEqual(t.shown, [], JSON.stringify(extra));
  }
});

test('the new conditions are && only', () => {
  for (const r of tran.eventMappings.slice(-6)) assert.ok(!/\|\||[()](?!')/.test(r.condition.replace(/'[^']*'/g, '')), r.condition);
});
