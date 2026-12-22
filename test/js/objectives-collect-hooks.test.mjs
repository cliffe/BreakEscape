// Slice 3a hooks driven for real: showBriefWhenClear (flag cleared, onBriefSettled), NPCManager
// registration calling the objectives manager, and an NPC walk's room change calling it.
// Run with: node --test test/js/objectives-collect-hooks.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { makeHarness, task, aimOf, OK, tick, waitFor } from './helpers/objectives-retry-harness.mjs';
import { world, flush } from './helpers/npc-walk-world.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'collect-hooks-'));
const copy = (src, out, rewrites = []) => {
  let code = readFileSync(join(js, src), 'utf8');
  for (const [a, b] of rewrites) code = code.replace(a, b);
  writeFileSync(join(dir, out), code);
  return pathToFileURL(join(dir, out)).href;
};
const stub = (out, code) => { writeFileSync(join(dir, out), code); };

copy('systems/npc-los.js', 'npc-los.mjs');
copy('systems/talk-busy.js', 'talk-busy.mjs');
copy('systems/timed-text-hold.js', 'timed-text-hold.mjs');
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
const npcManagerUrl = copy('systems/npc-manager.js', 'npc-manager.mjs', [
  ["'./npc-los.js'", "'./npc-los.mjs'"],
  ["'./talk-busy.js'", "'./talk-busy.mjs'"],
  ["'./timed-text-hold.js'", "'./timed-text-hold.mjs'"],
  ["'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"],
]);
stub('notifications-stub.mjs', 'export function gameAlert() {}');
stub('crypto-stub.mjs', 'export function createCryptoWorkstation() {} export function openCryptoWorkstation() {} export function closeLaptop() {} export function openCryptoWorkstationInNewTab() {}');
stub('lab-stub.mjs', 'export function createLabWorkstation() {} export function openLabWorkstation() {} export function closeLabWorkstation() {} export function openLabWorkstationInNewTab() {}');
copy('utils/scenario-brief.js', 'scenario-brief.mjs');
copy('ui/load-gates.js', 'load-gates.mjs');
const helpersUrl = copy('utils/helpers.js', 'helpers.mjs', [
  ["'./scenario-brief.js'", "'./scenario-brief.mjs'"],
  ["'../ui/load-gates.js'", "'./load-gates.mjs'"],
  ["'../systems/notifications.js'", "'./notifications-stub.mjs'"],
  ["'./crypto-workstation.js'", "'./crypto-stub.mjs'"],
  ["'./lab-workstation.js'", "'./lab-stub.mjs'"],
]);

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { getElementById: () => null };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true, writable: true });
window.innerWidth = 1400;

const { showBriefWhenClear } = await import(helpersUrl);
const { default: NPCManager } = await import(npcManagerUrl);

const FAST = { firstDelay: 5, poll: 5, maxWait: 60 };
const collect = () => task('collect_items', 'col', { targetItems: ['notes4'], targetCount: 3 });

/** A harness whose saved state holds `col` at target, with the manager exposed to helpers.js. */
function loaded(mf) {
  const h = makeHarness(() => OK, { aims: [aimOf([collect()])], delays: [15, 30], set: {} });
  h.win.gameState.objectives = { aims: {}, tasks: { col: { status: 'active', progress: 3 } } };
  h.m.initialize([aimOf([collect()])]);
  h.win.objectivesManager = h.m;
  // The brief is pending (the real flag is set synchronously before game_loaded)
  h.win.missionBriefPending = true;
  h.win.MinigameFramework = mf;
  h.emit('game_loaded');
  return h;
}

test('brief gives up: flag cleared, onBriefSettled called once, completion released', async (t) => {
  const h = loaded({ currentMinigame: { kind: 'busy' } }); // never clears
  t.after(h.stop);
  let settled = 0;
  const real = h.m.onBriefSettled.bind(h.m);
  h.m.onBriefSettled = () => { settled++; real(); };
  showBriefWhenClear(() => assert.fail('must not show'), FAST);
  await tick(10);
  assert.equal(h.count('col'), 0, 'held while the brief is pending');
  await tick(120);
  assert.equal(h.win.missionBriefPending, false);
  assert.equal(settled, 1);
  h.win.MinigameFramework = null;
  h.m.onBriefSettled();
  await waitFor(() => h.count('col') === 1);
});

test('brief shows a scene: flag cleared at once, nothing posts until minigame_ended', async (t) => {
  const h = loaded({ currentMinigame: null });
  t.after(h.stop);
  showBriefWhenClear(() => { h.win.MinigameFramework.currentMinigame = { container: { isConnected: true } }; }, FAST);
  await tick(60);
  assert.equal(h.win.missionBriefPending, false, 'cleared after show() ran');
  assert.equal(h.count('col'), 0, 'the open brief is a scene: still held');
  h.win.MinigameFramework.currentMinigame = null;
  h.emit('minigame_ended', {});
  await waitFor(() => h.count('col') === 1);
  assert.equal(h.count('col'), 1);
});

test('brief opens no scene: the completion runs at once', async (t) => {
  const h = loaded({ currentMinigame: null });
  t.after(h.stop);
  showBriefWhenClear(() => {}, FAST);
  await waitFor(() => h.count('col') === 1);
  assert.equal(h.win.missionBriefPending, false);
  assert.equal(h.count('col'), 1);
});

test('NPCManager registration tells the objectives manager, and survives a missing or throwing one', () => {
  const dispatcher = { on() {}, off() {}, emit() {} };
  for (const [label, om] of [['spy', null], ['absent', undefined], ['empty', {}], ['throws', { onNpcRegistered() { throw new Error('x'); } }]]) {
    const calls = [];
    window.objectivesManager = label === 'spy' ? { onNpcRegistered: (id) => calls.push(id) } : om;
    const m = new NPCManager(dispatcher, null);
    assert.doesNotThrow(() => m.registerNPC(`guard_${label}`, { npcType: 'person', roomId: 'lab', displayName: 'G' }), label);
    assert.ok(m.getNPC(`guard_${label}`), `${label}: registered`);
    if (label === 'spy') assert.deepEqual(calls, ['guard_spy']);
  }
  window.objectivesManager = undefined;
});

test('an NPC walk changing room calls onNpcRoomChanged, and a throwing manager does not break the walk', async () => {
  const calls = [];
  const saved = globalThis.window;
  globalThis.window = { objectivesManager: { onNpcRoomChanged: (id) => calls.push(id) } };
  try {
    const w = world();
    const b = w.addNpc('guard');
    const p = w.manager.walkNPCIn('guard', { from: 'dock' });
    await flush();
    assert.equal(b.roomId, 'dock');
    assert.ok(calls.includes('guard'), 'hook called on the room change');
    globalThis.window.objectivesManager = { onNpcRoomChanged() { throw new Error('x'); } };
    b.arrive({ x: 160, y: 160 });
    assert.equal(await p, 'walked');
  } finally { globalThis.window = saved; }
});
