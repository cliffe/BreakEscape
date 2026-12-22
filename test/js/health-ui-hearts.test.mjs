// Run: bin/test-js test/js/health-ui-hearts.test.mjs
// A standing player never shows five empty hearts.
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const file = join(here, '../../public/break_escape/js/ui/health-ui.js');
const { heartStates } = await import(pathToFileURL(file).href);

const e = 'empty';
assert.deepEqual(heartStates(100, 100, 5), ['full', 'full', 'full', 'full', 'full']);
for (const hp of [0.5, 1, 5, 9]) assert.deepEqual(heartStates(hp, 100, 5), ['half', e, e, e, e], `${hp} HP`);
assert.deepEqual(heartStates(0, 100, 5), [e, e, e, e, e]);
assert.deepEqual(heartStates(20, 100, 5), ['full', e, e, e, e]);
assert.deepEqual(heartStates(29, 100, 5), ['full', e, e, e, e]);
assert.deepEqual(heartStates(30, 100, 5), ['full', 'half', e, e, e]);
console.log('health-ui-hearts: ok');
