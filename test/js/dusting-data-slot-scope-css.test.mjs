// dusting.css once had a global `[data-slot] { display: inline-block; line-height: 0 }` that reached every view using
// data-slot (mail composer blanks, reply board, intel boards, blockchain mixer). Every rule there must name the dusting root.
// Run with: bin/test-js test/js/dusting-data-slot-scope-css.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const css = readFileSync(join(root, 'public/break_escape/css/dusting.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const selectors = [...css.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter((x) => x && !x.startsWith('@') && !/^\d+%$/.test(x))
  .flatMap((x) => x.split(',').map((y) => y.trim()));

test('every dusting.css selector that targets [data-slot] is scoped to a dusting class', () => {
  const hits = selectors.filter((s) => s.includes('[data-slot]'));
  assert.ok(hits.length >= 3, 'the slot rules exist');
  for (const sel of hits) assert.match(sel, /\.dusting-[\w-]+/, `unscoped: ${sel}`);
  assert.ok(selectors.includes('.dusting-root [data-slot]'), 'the display/line-height rule hangs off .dusting-root');
});

test('the slot hosts are drawn inside .dusting-root', () => {
  const game = readFileSync(join(root, 'public/break_escape/js/minigames/dusting/dusting-game.js'), 'utf8');
  assert.match(game, /class="dusting-root[^"]*"/);
  assert.match(game, /this\.panel = [^\n]*dusting-root|querySelector\('\.dusting-panel'\)|dusting-panel/);
});
