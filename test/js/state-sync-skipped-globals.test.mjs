// bl1 bad value: the server skips a global it cannot store and names it in answer.skippedGlobals, saving the rest.
// The client confirms the whole delta (the skipped key included, so it is not resent until its value changes), the
// sync counts as a save (ok true), and the skip is logged once per name, for names this request sent only.
// Run with: node test/js/state-sync-skipped-globals.test.mjs

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'state-sync-skipped-'));
const copy = (src, name, fix = s => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
const toMjs = s => s.replace(/'\.\/(api-client|config)\.js'/g, "'./$1.mjs'");
copy('config.js', 'config.mjs');
copy('api-client.js', 'api-client.mjs', toMjs);
copy('state-sync.js', 'state-sync.mjs', toMjs);

globalThis.window = { breakEscapeConfig: { gameId: 1, apiBasePath: '/games/1', csrfToken: 't' } };
globalThis.document = { querySelector: () => null };
const warnings = [];
Object.assign(console, { log: () => {}, error: () => {}, warn: (m) => warnings.push(String(m)) });
const { StateSync } = await import(pathToFileURL(join(dir, 'state-sync.mjs')).href);

let requests = [];
let reply = () => ({ success: true });
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body);
  requests.push(body);
  return { ok: true, status: 200, statusText: '', json: async () => reply(body) };
};

function resetGame() {
  requests = [];
  warnings.length = 0;
  reply = () => ({ success: true });
  Object.assign(globalThis.window, {
    gameState: { globalVariables: { a: 1, bad: 'ok' }, notes: [] },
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

test('a skipped global: the good keys and the skipped one are confirmed, the sync counts as saved', async () => {
  const sync = resetGame();
  assert.equal(await sync.sync(), true);

  window.gameState.globalVariables.a = 2;
  window.gameState.globalVariables.bad = 'x\u0000y';
  reply = () => ({ success: true, skippedGlobals: ['bad'] });
  assert.equal(await sync.sync(), true, 'a skipped key is not a failed save');
  assert.deepEqual(requests[1].globalVariables, { a: 2, bad: 'x\u0000y' });
  assert.equal(sync.lastError, null);

  reply = () => ({ success: true });
  assert.equal(await sync.sync(), true);
  assert.equal(requests.length, 2, 'nothing is resent: neither the good key nor the unchanged skipped one');

  window.gameState.globalVariables.bad = 'fixed';
  await sync.sync();
  assert.equal(requests.length, 3);
  assert.deepEqual(requests[2].globalVariables, { bad: 'fixed' }, 'the key goes again once its value changes');
});

test('the skip is logged once per name, never with the value, and only for names the request sent', async () => {
  const sync = resetGame();
  await sync.sync();
  for (const v of ['v1\u0000', 'v2\u0000']) {
    window.gameState.globalVariables.bad = v;
    reply = () => ({ success: true, skippedGlobals: ['bad', 'not_sent', 7] });
    await sync.sync();
  }
  const skipLines = warnings.filter(w => w.includes('could not store'));
  assert.equal(skipLines.length, 1, 'one line for the name');
  assert.match(skipLines[0], /"bad"/);
  assert.ok(!skipLines[0].includes('v1'), 'the value is not logged');
  assert.ok(!warnings.some(w => w.includes('not_sent')), 'a name the request did not send is ignored');
});

test('a stale answer carrying skippedGlobals confirms nothing, as any stale answer', async () => {
  const sync = resetGame();
  await sync.sync();
  window.gameState.globalVariables.bad = 'x\u0000';
  reply = () => ({ success: true, stale: true, skippedGlobals: ['bad'] });
  assert.equal(await sync.sync(), false);
  reply = () => ({ success: true, skippedGlobals: ['bad'] });
  assert.equal(await sync.sync(), true);
  assert.equal(requests.length, 3, 'resent once after the stale answer');
  assert.deepEqual(requests[2].globalVariables, { bad: 'x\u0000' });
  reply = () => ({ success: true });
  await sync.sync();
  assert.equal(requests.length, 3, 'then confirmed by the fresh answer');
});
