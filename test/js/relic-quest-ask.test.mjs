// Relic quests on the page: the casebook's source lines for a request (hearsay) and a relic hand-in (errand with the
// relic's name), and the #quest_ask tag wiring.
// Run with: bin/test-js test/js/relic-quest-ask.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const { deductionStrings, relicOriginLine } = await import(pathToFileURL(join(js, 'systems/deduction-strings.js')).href);
const S = deductionStrings();

test('a request reads "<name> asked you for <relic>." and a relic hand-in "<name> was delighted when you brought back <relic>."', () => {
    assert.equal(relicOriginLine(S, { how: 'request', from: 's1', item: 'the brass compass' }, 'Cole'), 'Cole asked you for the brass compass.');
    assert.equal(relicOriginLine(S, { how: 'errand', from: 's1', item: ' the brass compass ' }), 'Someone was delighted when you brought back the brass compass.');
});

test('any other record gives null, so the casebook keeps its own line', () => {
    for (const o of [null, undefined, 'x', {}, { how: 'errand', from: 's1' }, { how: 'errand', item: '  ' }, { how: 'request' },
        { how: 'heard', item: 'the brass compass' }, { how: 'errand', item: 7 }]) {
        assert.equal(relicOriginLine(S, o), null, JSON.stringify(o));
    }
});

test('a relic name that looks like a slot is kept as written', () => {
    assert.equal(relicOriginLine(S, { how: 'request', item: '<item>' }, 'Cole'), 'Cole asked you for <item>.');
});
