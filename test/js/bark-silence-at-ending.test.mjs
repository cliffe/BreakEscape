// Mission over: the bark system goes quiet (npc-barks.js silence(), called by bond-visualiser.js
// when it opens with missionOver). Run with: node test/js/bark-silence-at-ending.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'bark-silence-'));
writeFileSync(join(dir, 'policy.mjs'), readFileSync(join(js, 'systems/bark-release-policy.js'), 'utf8'));
writeFileSync(join(dir, 'npc-barks.mjs'), `
import { releaseHeldBarks as realRelease } from './policy.mjs';
const releaseHeldBarks = (q, o) => realRelease(q, { ...o, gapMs: 5, voiceCapMs: 5, pauseMs: 0, sleep: (ms) => (globalThis.__sleep || ((n) => new Promise(r => setTimeout(r, n))))(ms) });
const ASSETS_PATH = '', overlayDepth = () => 0, displayDashes = (s) => s, HELD_BARK_VOICE_CAP_MS = 30000, HELD_BARK_VOICE_PAUSE_MS = 0;
const workstationPopupOpen = () => false, phoneThreadOpenFor = () => false, openPhoneThread = () => null, threadTextKey = () => '';
const dialogLayerOpen = () => false;
const barkLifetimeMs = () => 0, barksToTrim = () => 0, BARK_RESUME_MIN_MS = 0, inventoryBlockedByForcedMinigame = () => false;
const phoneBarkText = (s) => s;
globalThis.__stopped = [];
class TTSManager { stop() { globalThis.__stopped.push(this); } }
` + readFileSync(join(js, 'systems/npc-barks.js'), 'utf8')
  .replace(/^import [\s\S]*?;\s*$/gm, '').replace('export default class', 'export class'));
globalThis.window = globalThis.window || {};
const { NPCBarkSystem } = await import(pathToFileURL(join(dir, 'npc-barks.mjs')).href);

function system() {
  const s = new NPCBarkSystem();
  s.rendered = [];
  // stand-in for the DOM render: records what would reach the screen (the real guard is covered live)
  s._renderBark = async (p) => { if (s.silenced) return null; s.rendered.push(p.text); return null; };
  s.container = { querySelectorAll: () => [] };
  return s;
}
const hold = (v) => { globalThis.window.currentConversationMinigameType = v ? 'person-chat' : null; };
const wait = (ms) => new Promise(r => setTimeout(r, ms));

test('before the ending, barks queue behind a conversation and play on release', async () => {
  const s = system();
  hold(true);
  s.showBark({ npcId: 'a', text: 'one' });
  s.showBark({ npcId: 'b', text: 'two' });
  assert.equal(s.deferredBarkQueue.length, 2);
  hold(false);
  await s.drainDeferredBarks();
  assert.deepEqual(s.rendered, ['one', 'two']);
});

test('silence() clears both queues and stops every voice', () => {
  const s = system();
  hold(true);
  s.showBark({ npcId: 'a', text: 'held' });
  s.barkQueue.push({ npcId: 'a', text: 'queued' });
  s.ttsManagers.set('a', new (class { stop() { globalThis.__stopped.push('a'); } })());
  globalThis.__stopped.length = 0;
  s.silence();
  assert.equal(s.deferredBarkQueue.length, 0);
  assert.equal(s.barkQueue.length, 0);
  assert.deepEqual(globalThis.__stopped, ['a']);
  assert.equal(s.silenced, true);
  hold(false);
});

test('closing the last conversation after the ending drains nothing', async () => {
  const s = system();
  hold(true);
  s.showBark({ npcId: 'a', text: 'held 1' });
  s.showBark({ npcId: 'a', text: 'held 2' });
  s.silence();
  hold(false);
  await s.drainDeferredBarks();
  assert.deepEqual(s.rendered, []);
});

test('new barks are refused for the rest of the session', async () => {
  const s = system();
  s.silence();
  assert.equal(s.showBark({ npcId: 'a', text: 'late' }), null);
  assert.equal(s.barkQueue.length + s.deferredBarkQueue.length, 0);
  await s._processBarkQueue();
  assert.equal(await s._speakBark('a', 'spoken'), null);
  assert.deepEqual(s.rendered, []);
  assert.equal(s.ttsManagers.size, 0);
});

test('a release already running when the ending starts shows nothing further', async () => {
  const s = system();
  // The gap between barks is a gate the test opens, not a wall-clock timer, so machine load
  // cannot let the second bark through before silence() runs.
  let openGap;
  const gap = new Promise(r => { openGap = r; });
  globalThis.__sleep = () => gap;
  try {
    hold(true);
    for (const t of ['a', 'b', 'c']) s.showBark({ npcId: `n-${t}`, text: t });
    hold(false);
    const draining = s.drainDeferredBarks();
    for (let i = 0; i < 50 && s.rendered.length < 1; i++) await Promise.resolve();   // first bark shown, release now waiting on the gap
    assert.deepEqual(s.rendered, ['a']);
    s.silence();
    openGap();
    await draining;
    assert.deepEqual(s.rendered, ['a']);
    assert.equal(s.deferredBarkQueue.length, 0);
  } finally {
    delete globalThis.__sleep;
  }
});

test('bond-visualiser opens with missionOver call silence; an ordinary open does not', () => {
  const src = readFileSync(join(js, 'music/bond-visualiser.js'), 'utf8');
  assert.match(src, /if \(opts\.missionOver\) \{\s*_missionOver = true;[\s\S]*?barkSystem\?\.silence\?\.\(\)/);
});

test('ambient chatter counts a silenced bark system as a closed door', async () => {
  const src = readFileSync(join(js, 'systems/npc-needs-chatter.js'), 'utf8');
  assert.match(src, /win\(\)\.barkSystem\?\.silenced\) return true/);
});
