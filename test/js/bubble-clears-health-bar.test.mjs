// A speaker's health bar draws over the speech bubbles, so the bubble's tail ends above the bar.
// Run with: bin/test-js test/js/bubble-clears-health-bar.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

globalThis.window = {};
const here = dirname(fileURLToPath(import.meta.url));
const file = join(here, '../../public/break_escape/js/systems/npc-world-bubbles.js');
const { clearOfHealthBar } = await import(pathToFileURL(file).href);

test('no health bar: the bubble stays at the head', () => {
    const pos = { x: 40, y: 100 };
    assert.deepEqual(clearOfHealthBar(pos, null), pos);
    assert.deepEqual(clearOfHealthBar(pos, undefined), pos);
});

test('a bar at the head: the tail ends 2 px above the hostile gauge', () => {
    assert.deepEqual(clearOfHealthBar({ x: 40, y: 100 }, 98), { x: 40, y: 89 });
});

test('a bar well below the anchor moves nothing', () => {
    assert.deepEqual(clearOfHealthBar({ x: 40, y: 100 }, 130), { x: 40, y: 100 });
});
