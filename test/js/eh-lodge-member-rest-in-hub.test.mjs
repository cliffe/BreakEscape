// Each lodge member's resting choices belong to the `hub` knot. person-chat re-enters the knot that owns the
// first choice on a revisit, so choices kept in a knot of their own would skip hub's greeting and its beaten,
// wronged, cold and after-the-tide lines. Prints ids only, never a story line.
// Run with: node test/js/eh-lodge-member-rest-in-hub.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));

for (const who of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
    test(`${who}: every resting choice is owned by hub`, () => {
        const s = new Story(readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${who}.json`), 'utf8').replace(/^\uFEFF/, ''));
        s.allowExternalFunctionFallbacks = true;
        s.ChoosePathString('hub.topics');
        while (s.canContinue) s.Continue();
        assert.ok(s.currentChoices.length > 1, 'choices at rest');
        const owners = [...new Set(s.currentChoices.map((c) => String(c.sourcePath).split('.')[0]))];
        assert.deepEqual(owners, ['hub']);
    });
}
