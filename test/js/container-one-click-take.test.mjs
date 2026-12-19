// One click on a container item takes (or reads) it: there is no select-first step (BE0 19 Dec,
// from MI1's m06 proofs: a double-click was needed in a recording; verified single-click). The
// live click proof is in tmp/handover/be0/container-phone-ko/.
// Run with: node --test test/js/container-one-click-take.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape');
const js = readFileSync(join(root, 'js/minigames/container/container-minigame.js'), 'utf8');

test('a takeable item takes on its first click: no dblclick or selected state in the list', () => {
    assert.doesNotMatch(js, /dblclick/);
    assert.doesNotMatch(js, /classList\.(add|toggle)\(['"]selected['"]/);
    assert.match(js, /else if \(item\.takeable\) \{\s*\/\/ Regular takeable items\s*itemImg\.addEventListener\('click', \(\) => this\.takeItem\(item, itemImg\)\)/);
    // the slot (name and margin) forwards its click to the picture, so a click anywhere on it counts
    assert.match(js, /slot\.addEventListener\('click', \(e\) => \{\s*if \(!acts \|\| e\.target === itemImg\) return;\s*itemImg\.click\(\);/);
});

