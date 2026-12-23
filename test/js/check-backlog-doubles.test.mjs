// tools/check-backlog-doubles.mjs: an open backlog row that is also struck is reported, nothing else is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { doubledRows } from '../../tools/check-backlog-doubles.mjs';

const ROW = '**Doors: the handle glints when nobody is near it** (seen in a review; S). It should stay dull until someone is.';
const lines = (...rows) => rows.join('\n');

test('an open row whose text is in a struck row is reported, in either order', () => {
    assert.deepEqual(doubledRows(lines('# Ideas', `- ${ROW}`, `- ~~${ROW}~~ DONE (abc1234).`)), [{ open: 2, struck: 3, text: ROW }]);
    assert.deepEqual(doubledRows(lines(`- ~~${ROW}~~ DONE.`, `- ${ROW}`)).map((p) => [p.open, p.struck]), [[2, 1]]);
});

test('markup, spacing and a strike that ends early do not hide a pair', () => {
    const struck = `- ~~${ROW.slice(0, 50)}~~${ROW.slice(50)} DONE.`;
    assert.equal(doubledRows(lines(`* ${ROW.replaceAll('**', '')}  `, struck)).length, 1);
});

test('different rows, struck pairs, open pairs, short rows and plain text are left alone', () => {
    assert.deepEqual(doubledRows(lines(`- ${ROW} On phones too.`, `- ~~${ROW}~~ DONE.`)), []);
    assert.deepEqual(doubledRows(lines(`- ~~${ROW}~~ DONE.`, `- ~~${ROW}~~ DONE.`)), []);
    assert.deepEqual(doubledRows(lines(`- ${ROW}`, `- ${ROW}`)), []);
    assert.deepEqual(doubledRows(lines('- Door handles (S).', '- ~~Door handles (S).~~ DONE.')), []);
    assert.deepEqual(doubledRows(lines(ROW, `- ~~${ROW}~~ DONE.`)), []);
});

test('a row edited after striking on the finished side still counts when the open text is whole', () => {
    assert.equal(doubledRows(lines(`- ${ROW}`, `- ~~${ROW} More detail added later.~~ DONE, see PR.`)).length, 1);
});
