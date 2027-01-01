// waitUntilIdle on a person-chat event mapping (npc-manager.js _idleChatHold), and the lodge's one narrator line that uses it
// (OPENING_BUILD step 5): a few seconds after the first handler call, "Little did I know..." on a no-portrait panel, once.
// It must never close, jump or cover what the player has open. Real NPCManager and dispatcher, mocked timers.
// Run with: node test/js/lodge-narrator-line.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const RUBY = 'print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))';
const scenario = JSON.parse(execFileSync('/usr/bin/ruby', ['-r', join(root, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY,
  join(root, 'scenarios/eh_lodge/scenario.json.erb')], { encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 }));
const mender = Object.values(scenario.rooms).flatMap(r => r.npcs || []).find(n => n.id === 'ded_l_netmender');
const LINE = 'Little did I know that ENTROPY had almost nothing to do with the horrors we were about to uncover.';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
const NPCManager = (await import(pathToFileURL(join(js, 'systems/npc-manager.js')))).default;
const Dispatcher = (await import(pathToFileURL(join(js, 'systems/npc-events.js')))).default;
await import(pathToFileURL(join(js, 'systems/player-idle.js')));
await new Promise(r => setTimeout(r, 20));   // the manager's lazy player-idle.js import has settled

const HOST = (flag = true) => ({
  id: 'host', npcType: 'person', displayName: 'Host', currentKnot: 'start',
  eventMappings: [{
    eventPattern: 'global_variable_changed:go', condition: 'value === true && globalVars.ok === true', onceOnly: true,
    conversationMode: 'person-chat', targetKnot: 'line', ...(flag ? { waitUntilIdle: true, maxWaitMs: 5000 } : {})
  }]
});

function world(record, globals = {}) {
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  const g = { ok: true, go: false, ...globals };
  window.gameState = { globalVariables: g, npcVisibility: {} };
  window.eventDispatcher = new Dispatcher();
  const m = new NPCManager(window.eventDispatcher, null);
  window.npcManager = m;
  window.npcHostileSystem = { isNPCHostile: () => false, isNPCKO: () => false };
  window.npcBehaviorManager = { setNPCVisible() {}, getBehavior: () => null };
  window.showNotification = () => {};
  const chats = [];
  let closedByEngine = 0;
  const framework = {
    currentMinigame: null,
    startMinigame(type, _c, p) {
      const mg = { npcId: p?.npcId, startKnot: p?.startKnot, conversation: {}, _sceneType: type };
      chats.push({ type, knot: p?.startKnot });
      framework.currentMinigame = mg;
      return mg;
    },
    endMinigame() { closedByEngine++; framework.currentMinigame = null; }
  };
  window.MinigameFramework = framework;
  m.barkSystem = { showBark: () => {}, answersInView: () => false };
  m.registerNPC(structuredClone(record));
  const set = (k, value) => { const oldValue = g[k]; g[k] = value; window.eventDispatcher.emit(`global_variable_changed:${k}`, { name: k, value, oldValue }); };
  const tick = (ms) => { for (let t = 0; t < ms; t += 50) mock.timers.tick(50); };
  // The player's own panel (a lock, the casebook): closed only by the player
  const open = () => { framework.currentMinigame = { npcId: null, _sceneType: 'notes', conversation: null }; };
  const shut = () => { framework.currentMinigame = null; };
  const lines = (knot) => chats.filter(c => c.knot === knot).length;
  return { g, m, chats, set, tick, open, shut, lines, framework, closed: () => closedByEngine };
}

test('idle: the scene opens at its knot, and the NPC\'s own next talk is left at its old knot', () => {
  const w = world(HOST());
  w.set('go', true);
  w.tick(1000);
  assert.equal(w.lines('line'), 1);
  assert.equal(w.m.getNPC('host').currentKnot, 'start');
});

test('busy: it waits without closing the open panel, then opens once the player is free', () => {
  const w = world(HOST());
  w.open();
  w.set('go', true);
  w.tick(3000);
  assert.equal(w.lines('line'), 0);
  assert.equal(w.closed(), 0, 'nothing of the player\'s was closed');
  assert.equal(w.m.getNPC('host').currentKnot, 'start', 'a tap on the host meanwhile gets their own talk');
  w.shut();
  w.tick(1500);
  assert.equal(w.lines('line'), 1);
});

test('busy by player-idle.js playerBusy alone (the bond view, no minigame): it waits', () => {
  const w = world(HOST());
  let up = true;
  window.BondVisualiser = { isOpen: () => up };
  try {
    w.set('go', true);
    w.tick(3000);
    assert.equal(w.lines('line'), 0);
    up = false;
    w.tick(1500);
    assert.equal(w.lines('line'), 1);
  } finally { delete window.BondVisualiser; }
});

test('busy past maxWaitMs: dropped, and it never comes back', () => {
  const w = world(HOST());
  w.open();
  w.set('go', true);
  w.tick(6000);
  w.shut();
  w.tick(3000);
  assert.equal(w.lines('line'), 0);
  w.set('go', false);
  w.set('go', true);
  w.tick(3000);
  assert.equal(w.lines('line'), 0, 'onceOnly: a dropped line is spent');
});

test('condition false by the time the player is free: dropped', () => {
  const w = world(HOST());
  w.open();
  w.set('go', true);
  w.tick(1000);
  w.g.ok = false;
  w.shut();
  w.tick(3000);
  assert.equal(w.lines('line'), 0);
  w.g.ok = true;
  w.tick(3000);
  assert.equal(w.lines('line'), 0);
});

test('once only after it has played', () => {
  const w = world(HOST());
  w.set('go', true);
  w.tick(1000);
  w.shut();
  w.set('go', false);
  w.set('go', true);
  w.tick(3000);
  assert.equal(w.lines('line'), 1);
});

test('no flag: unchanged, the scripted chat still closes the open panel and opens', () => {
  const w = world(HOST(false));
  w.open();
  w.set('go', true);
  w.tick(1000);
  assert.equal(w.lines('line'), 1);
  assert.ok(w.closed() >= 1, 'the old path closes what was open');
  assert.equal(w.m.getNPC('host').currentKnot, 'line', 'and moves the NPC\'s knot as before');
});

// ---- the lodge ----

const LODGE = { lodge_turn_on: true, lodge_turn_heard: false, lodge_inside: false, eh_briefing_done: false };

test('lodge: the net-mender has one narrator line mapping, with waitUntilIdle', () => {
  const rows = mender.eventMappings;
  const found = rows.filter(r => r.targetKnot === 'narrator_entropy');
  assert.equal(found.length, 1);
  const line = found[0];
  assert.equal(line.eventPattern, 'global_variable_changed:eh_briefing_done');
  assert.equal(line.conversationMode, 'person-chat');
  assert.equal(line.waitUntilIdle, true);
  assert.equal(line.onceOnly, true);
  assert.equal(rows.filter(r => r.waitUntilIdle).length, 1);
});

test('lodge: the knot says the line exactly, on a no-portrait narrator panel, and exits', () => {
  const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
  const story = new inkjs.Story(readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_netmender.json'), 'utf8').replace(/^\uFEFF/, ''));
  story.ChoosePathString('narrator_entropy');
  const text = story.Continue().trim();
  assert.equal(text, `Narrator[none]: ${LINE}`);
  assert.ok(story.currentTags.includes('exit_conversation'));
  assert.equal(story.canContinue, false);
  assert.equal(story.currentChoices.length, 0);
});

test('lodge: plays once, 3.5 s after the first call', () => {
  const w = world(mender, LODGE);
  w.set('eh_briefing_done', true);
  w.tick(3000);
  assert.equal(w.lines('narrator_entropy'), 0);
  w.tick(1500);
  assert.equal(w.lines('narrator_entropy'), 1);
  assert.equal(w.m.getNPC('ded_l_netmender').currentKnot, 'start');
});

test('lodge: skipped inside the lodge, or once the turn call is heard', () => {
  const inside = world(mender, { ...LODGE, lodge_inside: true });
  inside.set('eh_briefing_done', true);
  inside.tick(6000);
  assert.equal(inside.lines('narrator_entropy'), 0);
  const heard = world(mender, LODGE);
  heard.open();
  heard.set('eh_briefing_done', true);
  heard.tick(4500);
  heard.g.lodge_turn_heard = true;
  heard.shut();
  heard.tick(3000);
  assert.equal(heard.lines('narrator_entropy'), 0);
  const walkedIn = world(mender, LODGE);
  walkedIn.open();
  walkedIn.set('eh_briefing_done', true);
  walkedIn.tick(4500);
  walkedIn.g.lodge_inside = true;
  walkedIn.shut();
  walkedIn.tick(3000);
  assert.equal(walkedIn.lines('narrator_entropy'), 0);
});

test('lodge: off where the in-person opening runs (its narration already covers it)', () => {
  assert.equal(scenario.globalVariables.lodge_inperson_on, true);
  const w = world(mender, { ...LODGE, lodge_inperson_on: true });
  w.set('eh_briefing_done', true);
  w.tick(6000);
  assert.equal(w.lines('narrator_entropy'), 0);
});
