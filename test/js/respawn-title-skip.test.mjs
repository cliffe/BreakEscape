// After a KO Respawn the reload skips the title screen's "Continue?" click.
// Run with: bin/test-js test/js/respawn-title-skip.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'respawn-title-'));
writeFileSync(join(dir, 'player-health.mjs'), readFileSync(join(js, 'systems/player-health.js'), 'utf8')
  .replace(/from '(\.\.?\/[^']+)'/g, (m, p) => `from '${pathToFileURL(join(js, 'systems', p)).href}'`));
globalThis.window = { breakEscapeConfig: { gameId: 7 } };
globalThis.document = { querySelector: () => null };
const { markRespawn, peekRespawnMark, takeRespawnMark } = await import(pathToFileURL(join(dir, 'player-health.mjs')).href);
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), size: () => m.size }; };

test('peekRespawnMark reads the mark without using it up, and only for this game', () => {
  const s = mem();
  assert.equal(peekRespawnMark(s, 7), false);
  markRespawn(s, 7);
  assert.equal(peekRespawnMark(s, 7), true);
  assert.equal(peekRespawnMark(s, 7), true, 'still there');
  assert.equal(peekRespawnMark(s, 8), false, 'another game');
  assert.equal(takeRespawnMark(s, 7), true);
  assert.equal(peekRespawnMark(s, 7), false, 'gone once taken');
});

test('S4-M2: main.js asks at game_loaded; the title card only auto-continues when asked and told yes', () => {
  const main = readFileSync(join(js, 'main.js'), 'utf8');
  assert.match(main, /autoContinueWhen: respawnMayAutoContinue/);
  assert.doesNotMatch(main, /autoContinue: peekRespawnMark\(\)/);
  const t = readFileSync(join(js, 'minigames/title-screen/title-screen-minigame.js'), 'utf8');
  assert.match(t, /this\.autoContinue = !!params\?\.autoContinue/);
  assert.match(t, /this\.autoContinueWhen = typeof params\?\.autoContinueWhen === 'function'/);
  assert.match(t, /if \(this\.autoContinue\) this\._playerClicked = true;/);
  assert.match(t, /!this\._playerClicked && this\.autoContinueWhen/);
});

test('S4-M2: game.js marks loadFollowsRespawn only when respawnCheckpointFor applies, and clears it on the fallback', () => {
  const g = readFileSync(join(js, 'core/game.js'), 'utf8');
  assert.match(g, /window\.loadFollowsRespawn = !!respawnCheckpointFor\(gameScenario, window\.gameState\?\.globalVariables, afterRespawn\)/);
  // the chooser says whether the load follows a Respawn: true for a checkpoint or KO wake room, false once refused
  assert.match(g, /window\.loadFollowsRespawn = boot\.loadFollowsRespawn;/);
});

test('S4-M2: the mark still works for the checkpoint boot path (game.js peeks it before the restore uses it up)', () => {
  const g = readFileSync(join(js, 'core/game.js'), 'utf8');
  assert.ok(g.indexOf('const afterRespawn = peekRespawnMark()') < g.indexOf('initPlayerHealth()'));
  assert.match(g, /respawnCheckpointFor\(gameScenario, window\.gameState\?\.globalVariables, afterRespawn\)/);
});

test('S4-M2: respawnMayAutoContinue needs the opt-in flag and a prior user gesture', async () => {
  const { respawnMayAutoContinue } = await import(pathToFileURL(join(js, 'core/respawn-checkpoint.js')).href);
  const active = { userActivation: { hasBeenActive: true } };
  assert.equal(respawnMayAutoContinue({ loadFollowsRespawn: true }, active), true);
  assert.equal(respawnMayAutoContinue({ loadFollowsRespawn: false }, active), false, 'plain respawn keeps the click');
  assert.equal(respawnMayAutoContinue({}, active), false);
  assert.equal(respawnMayAutoContinue({ loadFollowsRespawn: true }, { userActivation: { hasBeenActive: false } }), false, 'no gesture: keep the click for audio');
  assert.equal(respawnMayAutoContinue({ loadFollowsRespawn: true }, {}), false, 'unknown: keep the click');
});
