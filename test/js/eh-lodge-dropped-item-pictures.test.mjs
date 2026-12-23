// Everything a lodge character can drop has a picture the game loads. A drop with none shows as the
// key when it falls and as a black "missing picture" square after a reload (rooms.js draws a stored
// item from its sprite, else its type).
// Assertion messages carry ids and types only, never scenario text.
// Run with: bin/test-js test/js/eh-lodge-dropped-item-pictures.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderScenario } from './helpers/mapping-sim.mjs';

const { scenario, error } = renderScenario('eh_lodge');
const gameJs = readFileSync(new URL('../../public/break_escape/js/core/game.js', import.meta.url), 'utf8');
const loaded = new Set([...gameJs.matchAll(/load\.(?:image|spritesheet)\(\s*'([^']+)'/g)].map((m) => m[1]));

test('every item a lodge character holds is drawn from a loaded picture', () => {
    assert.ok(scenario, `the lodge renders: ${String(error || '').slice(0, 200)}`);
    assert.ok(loaded.has('phone') && loaded.has('key'), 'game.js pictures were read');
    const held = Object.values(scenario.rooms).flatMap((r) => (r.npcs || []).flatMap((n) => (n.itemsHeld || []).map((i) => ({ npc: n.id, item: i }))));
    assert.ok(held.length > 0, 'characters hold items');
    const bare = held.filter(({ item }) => !loaded.has(item.sprite || item.type)).map(({ npc, item }) => `${npc}:${item.id || ''}:${item.sprite || item.type}`);
    assert.deepEqual(bare, []);
});
