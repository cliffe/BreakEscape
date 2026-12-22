// A phone text (timed message) reaches the bark system once, and the bark system renders it once.
// The m02 "Ghost toast twice" report (5 Dec 2026) was a MutationObserver artefact: the first bark
// creates #npc-bark-container, so an observer that matches added nodes by `.npc-bark` or by
// `querySelector('.npc-bark')` sees the container (holding the toast) and then the toast. These
// tests guard the real paths against a genuine second render.
// Run with: node --test test/js/phone-text-toast-once.test.mjs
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
const dir = mkdtempSync(join(tmpdir(), 'toast-once-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
  readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
    .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
writeFileSync(join(dir, 'policy.mjs'), readFileSync(join(sys, 'bark-release-policy.js'), 'utf8'));
writeFileSync(join(dir, 'npc-barks.mjs'), `
import { releaseHeldBarks as realRelease } from './policy.mjs';
const releaseHeldBarks = (q, o) => realRelease(q, { ...o, gapMs: 1, voiceCapMs: 5, pauseMs: 0 });
const ASSETS_PATH = '', overlayDepth = () => 0, displayDashes = (s) => s, HELD_BARK_VOICE_CAP_MS = 30000, HELD_BARK_VOICE_PAUSE_MS = 0;
const workstationPopupOpen = () => false, phoneThreadOpenFor = () => false, openPhoneThread = () => null, threadTextKey = () => '';
const dialogLayerOpen = () => false;
const barkLifetimeMs = () => 0, barksToTrim = () => 0, BARK_RESUME_MIN_MS = 0, inventoryBlockedByForcedMinigame = () => false;
const phoneBarkText = (s) => s;
class TTSManager { stop() {} }
` + readFileSync(join(sys, 'npc-barks.js'), 'utf8').replace(/^import [\s\S]*?;\s*$/gm, '').replace('export default class', 'export class'));

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
const { NPCBarkSystem } = await import(pathToFileURL(join(dir, 'npc-barks.mjs')).href);

const dispatcher = () => {
  const l = new Map();
  return { on(n, cb) { l.set(n, [...(l.get(n) || []), cb]); }, off(n, cb) { l.set(n, (l.get(n) || []).filter(f => f !== cb)); },
    emit(n, d) { (l.get(n) || []).slice().forEach(cb => cb(d)); } };
};
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const text = 'You read my log. Three minutes.';

function world() {
  const rendered = [];
  const bs = new NPCBarkSystem();
  bs._renderBark = async (p) => { rendered.push(p.text || p.message); return null; };
  bs.container = { querySelectorAll: () => [] };
  const mgr = new NPCManager(dispatcher(), bs);
  mgr.gameStartTime = Date.now() - 5000;
  mgr.registerNPC('ghost', { displayName: 'Ghost', npcType: 'phone', phoneId: 'ghost_terminal', eventMappings: [
    { eventPattern: 'global_variable_changed:bed2_pump_hijacked', cooldown: 0, onceOnly: true,
      sendTimedMessage: { message: text, delay: 0 } }] });
  return { bs, mgr, rendered };
}

test('one mapping event, many ticks: the text is delivered and rendered once', async () => {
  const { mgr, bs, rendered } = world();
  mgr.eventDispatcher.emit('global_variable_changed:bed2_pump_hijacked', { name: 'bed2_pump_hijacked', value: true });
  for (let i = 0; i < 4; i++) mgr._checkTimedMessages();
  await wait(20);
  assert.deepEqual(rendered, [text]);
  assert.equal(bs.barkQueue.length, 0);
});

test('the same event twice in one tick still gives one text (cooldown / once-only)', async () => {
  const { mgr, rendered } = world();
  const e = 'global_variable_changed:bed2_pump_hijacked';
  mgr.eventDispatcher.emit(e, { value: true });
  mgr.eventDispatcher.emit(e, { value: true });
  mgr._checkTimedMessages();
  await wait(20);
  assert.deepEqual(rendered, [text]);
});

test('re-registering the NPC (a second room load) leaves one listener and one text', async () => {
  const { mgr, rendered } = world();
  mgr.registerNPC('ghost', { displayName: 'Ghost', npcType: 'phone', phoneId: 'ghost_terminal', eventMappings: [
    { eventPattern: 'global_variable_changed:bed2_pump_hijacked', cooldown: 0, sendTimedMessage: { message: text, delay: 0 } }] });
  mgr.eventDispatcher.emit('global_variable_changed:bed2_pump_hijacked', { value: true });
  mgr._checkTimedMessages();
  await wait(20);
  assert.deepEqual(rendered, [text]);
});

test('a text held behind a conversation is rendered once when released, even if drained twice', async () => {
  const { mgr, bs, rendered } = world();
  window.currentConversationMinigameType = 'person-chat';
  mgr.eventDispatcher.emit('global_variable_changed:bed2_pump_hijacked', { value: true });
  mgr._checkTimedMessages();
  assert.equal(bs.deferredBarkQueue.length, 1);
  assert.deepEqual(rendered, []);
  window.currentConversationMinigameType = null;
  await Promise.all([bs.drainDeferredBarks(), bs.drainDeferredBarks()]);
  await wait(20);
  assert.deepEqual(rendered, [text]);
  delete window.currentConversationMinigameType;
});
