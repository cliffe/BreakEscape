// E6 (b): timed phone texts due together arrive as a paced sequence, not a burst.
// npc-manager.js _checkTimedMessages delivers at most one text per phoneTextGapMs (default 4500 ms),
// in trigger order. A text dropped by skipIfGlobal does not take a slot. Held texts leave the hold
// at the same pace (bark-release-policy.js HELD_BARK_GAP_MS).
// Run with: node --test test/js/e6-timed-message-gap.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const sys = join(js, 'systems');
const dir = mkdtempSync(join(tmpdir(), 'e6-gap-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
  readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'../utils/parse-literal.js'", "'./parse-literal.mjs'").replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
    .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const policy = await import(pathToFileURL(join(sys, 'bark-release-policy.js')).href);

const dispatcher = () => ({ on() {}, off() {}, emit() {} });

// A fake clock: Date.now() follows `clock.t`; the manager's tick is called once per fake second.
const realNow = Date.now;
function world({ gapMs } = {}) {
  const clock = { t: 1_000_000 };
  Date.now = () => clock.t;
  const shown = [];
  const barkSystem = { showBark: (p) => { shown.push({ text: p.message, at: clock.t - start }); }, answersInView: () => false };
  const mgr = new NPCManager(dispatcher(), barkSystem);
  const start = clock.t;
  mgr.gameStartTime = start;
  if (gapMs !== undefined) mgr.phoneTextGapMs = gapMs;
  mgr.registerNPC('hax', { displayName: 'Agent HaX', npcType: 'phone', phoneId: 'hax_phone' });
  const run = (seconds) => { for (let i = 0; i < seconds; i++) { clock.t += 1000; mgr._checkTimedMessages(); } };
  return { mgr, shown, run, clock };
}
const queue = (mgr, id, text, triggerTime, extra = {}) =>
  mgr.scheduleTimedMessage({ id, npcId: 'hax', text, triggerTime, phoneId: 'hax_phone', ...extra });

test.after(() => { Date.now = realNow; });

test('three texts due within 1 s show at least the gap apart, in order', () => {
  const { mgr, shown, run } = world();
  queue(mgr, 'a', 'First', 500);
  queue(mgr, 'b', 'Second', 700);
  queue(mgr, 'c', 'Third', 900);
  run(20);
  assert.deepEqual(shown.map((s) => s.text), ['First', 'Second', 'Third']);
  assert.ok(shown[1].at - shown[0].at >= 4500, `gap 1 was ${shown[1].at - shown[0].at}`);
  assert.ok(shown[2].at - shown[1].at >= 4500, `gap 2 was ${shown[2].at - shown[1].at}`);
});

test('order follows trigger time, not the order they were scheduled in', () => {
  const { mgr, shown, run } = world();
  queue(mgr, 'late', 'Late', 900);
  queue(mgr, 'early', 'Early', 100);
  run(15);
  assert.deepEqual(shown.map((s) => s.text), ['Early', 'Late']);
});

test('a lone text is not delayed', () => {
  const { mgr, shown, run } = world();
  queue(mgr, 'a', 'Only', 2000);
  run(4);
  assert.equal(shown.length, 1);
  assert.ok(shown[0].at <= 3000);
});

test('the gap is configurable on the manager', () => {
  const { mgr, shown, run } = world({ gapMs: 1000 });
  queue(mgr, 'a', 'One', 0);
  queue(mgr, 'b', 'Two', 0);
  run(4);
  assert.equal(shown.length, 2);
  assert.ok(shown[1].at - shown[0].at >= 1000 && shown[1].at - shown[0].at < 3000);
});

test('a text dropped by skipIfGlobal does not take a slot', () => {
  const { mgr, shown, run } = world();
  window.gameState.globalVariables.done = true;
  queue(mgr, 'a', 'Skipped', 100, { skipIfGlobal: 'done' });
  queue(mgr, 'b', 'Shown', 200);
  run(3);
  assert.deepEqual(shown.map((s) => s.text), ['Shown']);
  assert.ok(shown[0].at <= 2000, `shown at ${shown[0].at}`);
  window.gameState.globalVariables.done = false;
});

test('held texts leave the hold at the same pace (4.5 s)', () => {
  assert.ok(policy.HELD_BARK_GAP_MS >= 4500);
});
