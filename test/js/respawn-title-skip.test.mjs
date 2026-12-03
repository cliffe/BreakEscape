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

test('main.js passes the peeked mark and the title screen auto-continues on it', () => {
  const main = readFileSync(join(js, 'main.js'), 'utf8');
  assert.match(main, /autoContinue: peekRespawnMark\(\)/);
  const t = readFileSync(join(js, 'minigames/title-screen/title-screen-minigame.js'), 'utf8');
  assert.match(t, /this\.autoContinue = !!params\?\.autoContinue/);
  assert.match(t, /if \(this\.autoContinue\) this\._playerClicked = true;/);
});
