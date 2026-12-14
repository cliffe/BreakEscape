// The m01-m10 position golden (R4 plan, S3a): room dimensions, room positions and door positions for every
// shipped mission must be identical to what they were before horizontal stacking existed. The fixture was
// captured from the commit before S3a (test/js/support/position-golden-capture.mjs --write <file>), through the
// real rooms.js and doors.js over the real Tiled maps and the scenarios rendered by the validator's ERB binding.
// Run with: node test/js/room-position-golden.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { capture, rubyOk, MISSIONS } from './support/position-golden-capture.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const golden = JSON.parse(readFileSync(join(here, 'fixtures/m01-m10-position-golden.json'), 'utf8'));
const skip = rubyOk() ? false : 'ruby is not available';
const now = skip ? {} : await capture();

for (const m of MISSIONS) {
    test(`${m}: room dimensions, positions and door positions are unchanged`, { skip }, () => {
        assert.deepEqual(Object.keys(now[m].positions), Object.keys(golden[m].positions), 'same rooms placed');
        assert.deepEqual(now[m].positions, golden[m].positions, 'room positions');
        assert.deepEqual(now[m].dims, golden[m].dims, 'room dimensions (tiles, widthPx, heightPx, stackingHeightPx)');
        assert.deepEqual(now[m].doors, golden[m].doors, 'door positions');
    });
}

test('the golden covers all ten missions and every room', { skip }, () => {
    assert.equal(Object.keys(golden).length, 10);
    for (const m of MISSIONS) assert.ok(Object.keys(golden[m].positions).length >= 6, m);
});
