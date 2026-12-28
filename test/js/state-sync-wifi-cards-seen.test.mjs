// Found Wi-Fi keys: the fixed cards read in place ride the sync as the wifiCardsSeen delta
// ({ id: true }), sent once, and a reload seeded from savedWifiCardsSeen does not resend them.
// Run with: node test/js/state-sync-wifi-cards-seen.test.mjs

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'state-sync-wifi-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
const toMjs = s => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', toMjs);
copy('state-sync.js', 'state-sync.mjs', toMjs);

globalThis.window = { breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' } };
globalThis.document = { querySelector: () => null };
Object.assign(console, { log: () => {}, error: () => {}, warn: () => {} });
const { StateSync, seedFromSaved } = await import(pathToFileURL(join(dir, 'state-sync.mjs')).href);

let requests = [];
globalThis.fetch = async (url, init) => {
  requests.push(JSON.parse(init.body));
  return { ok: true, status: 200, statusText: '', json: async () => ({ success: true }) };
};

function resetGame() {
  requests = [];
  Object.assign(globalThis.window, {
    gameState: { globalVariables: {}, notes: [] },
    currentPlayerRoom: 'lobby',
    currentRoom: null,
    npcManager: {
      exportPhoneState: () => ({}),
      markPhoneStateSynced() {},
      exportTriggeredEvents: () => ({}),
      exportNpcVisibility: () => ({}),
      exportTimedMessages: () => ({ pending: [], delivered: [] })
    }
  });
  return new StateSync();
}

test('a card read is sent once as a delta, and a second card sends only itself', async () => {
  const sync = resetGame();
  await sync.sync();
  requests = [];
  window.gameState.wifiCardsSeen = { wallcard: true };
  await sync.sync();
  assert.deepEqual(requests.at(-1).wifiCardsSeen, { wallcard: true });
  requests = [];
  await sync.sync();
  assert.equal(requests.at(-1)?.wifiCardsSeen, undefined, 'not resent once confirmed');
  window.gameState.wifiCardsSeen.board = true;
  await sync.sync();
  assert.deepEqual(requests.at(-1).wifiCardsSeen, { board: true });
});

test('no card read: no wifiCardsSeen section', async () => {
  const sync = resetGame();
  await sync.sync();
  assert.ok(requests.every(r => r.wifiCardsSeen === undefined));
});

test('seedFromSaved confirms the saved ids, ignoring junk', () => {
  const seed = seedFromSaved({ savedWifiCardsSeen: ['wallcard', 7, '', null] });
  assert.deepEqual(Object.keys(seed.wifiCardsSeen), ['wallcard']);
  assert.deepEqual(seedFromSaved({}).wifiCardsSeen, undefined);
});
