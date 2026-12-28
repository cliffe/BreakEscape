// A topic-clue case that is over (the finale is stamped): the casebook's foot no longer says to knock
// people out, to name everyone, or where the call is made. Run with: node test/js/casebook-foot-after-end.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const load = (rel) => import(pathToFileURL(join(root, rel)));
const { renderScenario } = await load('test/js/helpers/mapping-sim.mjs');
const { buildDeductionModel } = await load('public/break_escape/js/minigames/intel-board/deduction-model.js');
const social = renderScenario('test_topic_clues').scenario.social;

test('the foot lines go once the run is over, by either sign', () => {
    const before = buildDeductionModel(social, {}, { heard: [] }, { allowSubmit: false });
    assert.ok(before.footerLine);
    assert.ok(before.notesLine);
    for (const [g, cv] of [[{ pq_finale: true }, { heard: [] }], [{}, { heard: [], finale: true }]]) {
        const after = buildDeductionModel(social, g, cv, { allowSubmit: false });
        assert.equal(after.footerLine, null);
        assert.equal(after.notesLine, null);
        assert.equal(after.notesMarkedLine, null);
    }
});
