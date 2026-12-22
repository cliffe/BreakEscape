// A countdown phone text marked overMinigame is shown over an open lock or terminal (npc-barks.js
// _shouldDefer), and keeps that opt-in across a reload although the server does not save the field
// (npc-manager.js _timedTextOverMinigame). Person-chats, dialogs, calls, popups, the title screen
// and forced scenes hold it as before. Real NPC manager and real bark system.
// Run with: node test/js/timed-text-over-minigame.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test, { after } from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const sys = join(js, 'systems');
const dir = mkdtempSync(join(tmpdir(), 'over-minigame-'));
for (const [from, to] of [['systems/npc-los.js', 'npc-los.mjs'], ['systems/talk-busy.js', 'talk-busy.mjs'],
  ['systems/timed-text-hold.js', 'timed-text-hold.mjs'],
  ['minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs']]) {
  if (existsSync(join(js, from))) writeFileSync(join(dir, to), readFileSync(join(js, from), 'utf8'));
}
writeFileSync(join(dir, 'npc-manager.mjs'), readFileSync(join(sys, 'npc-manager.js'), 'utf8')
  .replace("'./npc-los.js'", "'./npc-los.mjs'")
  .replace("'./talk-busy.js'", "'./talk-busy.mjs'")
  .replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
  .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

const savedConsole = {};
for (const k of ['log', 'info', 'debug', 'warn']) { savedConsole[k] = console[k]; console[k] = () => {}; }
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = window.requestAnimationFrame = (f) => setTimeout(f, 0);
const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = window.AudioContext = function AudioContext() { return inert(); };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const { default: NPCBarkSystem } = await import(pathToFileURL(join(sys, 'npc-barks.js')).href);

// The real framework, for the body classes the lane's layer keys on
writeFileSync(join(dir, 'base-minigame.mjs'), 'export class MinigameScene {}');
writeFileSync(join(dir, 'minigame-manager.mjs'), readFileSync(join(js, 'minigames/framework/minigame-manager.js'), 'utf8')
  .replace("'./base-minigame.js'", "'./base-minigame.mjs'"));
const { MinigameFramework: realFramework } = await import(pathToFileURL(join(dir, 'minigame-manager.mjs')).href);

const realNow = Date.now;
after(() => { Date.now = realNow; for (const [k, f] of Object.entries(savedConsole)) console[k] = f; });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The framework as minigame-manager.js answers these: every scene but phone-chat holds barks
function setMinigame(sceneType, params = {}) {
  const current = sceneType ? { sceneType, _sceneType: sceneType, params } : null;
  window.MinigameFramework = {
    currentMinigame: current,
    holdsBarks: () => !!current && sceneType !== 'phone-chat',
    isOpen: (s) => s === sceneType,
  };
}

const COUNTDOWN = 'Alarm in the hall. Move.';
const NPC_TEXTS = [{ message: COUNTDOWN, delay: 1000, urgent: true, overMinigame: true }];
const MAPPING = { eventPattern: 'door:opened:vault', sendTimedMessage: { message: COUNTDOWN, delay: 30000, urgent: true, overMinigame: true } };

function world({ timedMessages, eventMappings } = {}) {
  const clock = { t: 1_000_000 };
  Date.now = () => clock.t;
  document.body.innerHTML = '';
  setMinigame(null);
  window.currentConversationMinigameType = null;
  window.phoneRinger = null;
  window.npcWorldBubbles = null;
  window.gameScenario = { holdTimedTexts: false };
  window.gameState = { globalVariables: {} };
  const barks = new NPCBarkSystem(null);
  barks.init();
  barks.playBarkSound = () => {};
  const payloads = [];
  const show = barks.showBark.bind(barks);
  barks.showBark = (p) => { payloads.push({ payload: p, at: clock.t }); return show(p); };
  const mgr = new NPCManager({ on() {}, off() {}, emit() {} }, barks);
  barks.npcManager = window.npcManager = mgr;
  mgr.gameStartTime = clock.t;
  mgr.registerNPC('ops', { displayName: 'Ops', npcType: 'phone', phoneId: 'player_phone',
    ...(timedMessages ? { timedMessages } : {}), ...(eventMappings ? { eventMappings } : {}) });
  const run = (seconds) => { for (let i = 0; i < seconds; i++) { clock.t += 1000; mgr._checkTimedMessages(); } };
  return { mgr, barks, payloads, run, clock };
}

const rowCount = (mgr) => mgr.getConversationHistory('ops').filter((m) => m.text === COUNTDOWN).length;
const toasts = () => document.querySelectorAll('.npc-bark').length;

async function deliverUnder(open) {
  const w = world({ timedMessages: NPC_TEXTS });
  open();
  w.run(2);
  await sleep(60);
  assert.equal(rowCount(w.mgr), 1, 'the thread row is written on time');
  return w;
}

for (const scene of ['lockpicking', 'pin']) {
  test(`an overMinigame text shows over an open ${scene} minigame`, async () => {
    const { barks, payloads } = await deliverUnder(() => setMinigame(scene));
    assert.equal(payloads[0].payload.overMinigame, true);
    assert.equal(payloads[0].payload.channel, 'phone');
    assert.equal(barks.deferredBarkQueue.length, 0, 'not held');
    assert.equal(toasts(), 1);
  });
}

test('guard: a person-chat holds it, and after 8 s it is dropped on close', async () => {
  const w = await deliverUnder(() => { setMinigame('person-chat'); window.currentConversationMinigameType = 'person-chat'; });
  assert.equal(w.barks.deferredBarkQueue.length, 1);
  assert.equal(toasts(), 0);
  w.clock.t += 9000;
  setMinigame(null);
  window.currentConversationMinigameType = null;
  await w.barks.drainDeferredBarks();
  await sleep(60);
  assert.equal(toasts(), 0, 'too old to show');
  assert.equal(rowCount(w.mgr), 1, 'the thread keeps the record');
});

test('guard: a dialog, a workstation popup and a connected call hold it', async () => {
  const cases = {
    dialog: () => { const d = document.createElement('div'); d.className = 'game-confirm-overlay'; document.body.appendChild(d); },
    popup: () => { const d = document.createElement('div'); d.id = 'laptop-popup'; d.style.display = 'flex'; document.body.appendChild(d); },
    call: () => { window.phoneRinger = { callActive: () => true, stateOf: () => null }; },
  };
  for (const [name, open] of Object.entries(cases)) {
    const { barks } = await deliverUnder(() => { setMinigame('lockpicking'); open(); });
    assert.equal(barks.deferredBarkQueue.length, 1, name);
    assert.equal(toasts(), 0, name);
  }
});

test('the title screen and a disableClose scene hold it', async () => {
  for (const [scene, params] of [['title-screen', {}], ['triage', { disableClose: true }]]) {
    const { barks } = await deliverUnder(() => setMinigame(scene, params));
    assert.equal(barks.deferredBarkQueue.length, 1, scene);
    assert.equal(toasts(), 0, scene);
  }
});

// The keys Game#replace_timed_messages! keeps (app/models/break_escape/game.rb)
const SERVER_KEYS = ['id', 'npcId', 'text', 'remainingMs', 'phoneId', 'targetKnot', 'skipIfGlobal',
  'holdWhileGlobal', 'deliverWhileTalking', 'waitUntilIdle', 'maxWaitMs'];
function savedByServer(mgr) {
  const out = JSON.parse(JSON.stringify(mgr.exportTimedMessages()));
  out.pending = out.pending.map((m) => Object.fromEntries(Object.entries(m).filter(([k]) => SERVER_KEYS.includes(k))));
  return out;
}

// Queue a mapping text through the real path, save it, and load it into a game whose mapping is `later`
async function reloaded(later, savedId) {
  const a = world({ eventMappings: [MAPPING] });
  a.mgr._handleEventMapping('ops', MAPPING.eventPattern, { handlerIndex: 0, sendTimedMessage: MAPPING.sendTimedMessage }, {});
  const out = savedByServer(a.mgr);
  assert.equal('overMinigame' in out.pending[0], false, 'the server would strip it');
  if (savedId) out.pending[0].id = savedId(out.pending[0].id);
  const b = world({ eventMappings: [later] });
  b.mgr.restoreTimedMessages(out);
  setMinigame('lockpicking');
  b.run(31);
  await sleep(60);
  assert.equal(rowCount(b.mgr), 1);
  return b;
}

test('a mapping text keeps the opt-in across a reload', async () => {
  const { payloads, barks } = await reloaded(MAPPING);
  assert.equal(payloads[0].payload.overMinigame, true);
  assert.equal(barks.deferredBarkQueue.length, 0);
  assert.equal(toasts(), 1);
});

test('guard: a saved text whose mapping has changed since the save gets no opt-in', async () => {
  const changed = {
    'event pattern': [{ ...MAPPING, eventPattern: 'door:opened:other' }],
    message: [{ ...MAPPING, sendTimedMessage: { ...MAPPING.sendTimedMessage, message: 'Something else.' } }],
    'id cut short': [MAPPING, (id) => id.slice(0, id.lastIndexOf(':'))],
  };
  for (const [name, [later, savedId]] of Object.entries(changed)) {
    const { payloads } = await reloaded(later, savedId);
    assert.notEqual(payloads[0].payload.overMinigame, true, name);
    assert.equal(toasts(), 0, name);
  }
});

test('guard: two such texts due together keep the 4.5 s gap', async () => {
  const w = world({ timedMessages: [NPC_TEXTS[0], { ...NPC_TEXTS[0], message: 'Second alarm.' }] });
  setMinigame('lockpicking');
  w.run(10);
  await sleep(60);
  assert.equal(w.payloads.length, 2);
  assert.ok(w.payloads[1].at - w.payloads[0].at >= 4500);
});

test('a countdown toast already up goes under a person-chat, the title screen or a forced scene', () => {
  const covers = (sceneType, params = {}) => {
    realFramework.currentMinigame = sceneType ? { _sceneType: sceneType, params } : null;
    realFramework._updateBarkLayer();
    return document.body.classList.contains('minigame-covers-texts');
  };
  assert.equal(covers('person-chat'), true);
  assert.equal(covers('title-screen'), true);
  assert.equal(covers('triage', { disableClose: true }), true);
  for (const scene of ['lockpicking', 'pin', 'container', 'phone-chat', null]) assert.equal(covers(scene), false, String(scene));
  const css = readFileSync(join(js, '../css/npc-barks.css'), 'utf8');
  // two body classes, so it outranks the lift to 2002
  assert.match(css, /body\.minigame-holds-barks\.minigame-covers-texts #npc-bark-container:has\(\.npc-bark--over-minigame\)\s*\{\s*z-index: 1400 !important/);
});

test('a close whose onComplete throws still takes the bark classes off the body', () => {
  realFramework.currentMinigame = {
    _sceneType: 'person-chat', params: { onComplete() { throw new Error('test'); } }, cleanup() {}, container: null
  };
  realFramework._restoreAfterClose = () => {};   // loads the player module, which this folder doesn't have
  realFramework._updateBarkLayer();
  assert.ok(document.body.classList.contains('minigame-covers-texts'));
  assert.throws(() => realFramework.endMinigame(true), /test/);
  assert.ok(!document.body.classList.contains('minigame-covers-texts'));
  assert.ok(!document.body.classList.contains('minigame-holds-barks'));
});
