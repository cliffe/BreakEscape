// The framework console's table layout (cli-gen/msf-table.js): title and rules, column widths, the
// empty table, and hostile cell text.
// Run with: node test/js/msf-table.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const { table } = await import(pathToFileURL(join(here, '../../public/break_escape/js/minigames/network-view/cli-gen/msf-table.js')));
const text = (lines) => lines.map(l => l.map(s => s.text).join(''));

test('blank, title, = rule, blank, head, a - rule per column, padded rows, blank', () => {
    assert.deepEqual(text(table('Active sessions', ['Id', 'Type', 'Information'], [[1, 'shell linux', 'a'], [12, 'x', 'bb']])), [
        '',
        'Active sessions',
        '===============',
        '',
        '   Id  Type         Information',
        '   --  ----         -----------',
        '   1   shell linux  a',
        '   12  x            bb',
        ''
    ]);
});

test('cells carry the column width, the last one none', () => {
    const [, , , , head, , row] = table('T', ['#', 'Name', 'Rank'], [['0', 'a/longer/name', 'good']]);
    assert.deepEqual(head.map(s => s.w), [3, 3, 15, undefined]);
    assert.deepEqual(row.map(s => s.w), [3, 3, 15, undefined]);
    assert.ok(head.slice(1).every(s => s.cls === 'head'));
    assert.ok(row.every(s => s.cls === undefined));
});

test('indent, no title and no underline', () => {
    assert.deepEqual(text(table('', ['A'], [['1']], { indent: 0 })), ['A', '-', '1', '']);
    assert.deepEqual(text(table('Opts (x):', ['A'], [['1']], { underline: false, indent: 4 })), ['', 'Opts (x):', '', '    A', '    -', '    1', '']);
});

test('an empty table takes the caller\'s text', () => {
    const lines = table('Active sessions', ['Id'], [], { empty: 'No active sessions.' });
    assert.deepEqual(text(lines), ['', 'Active sessions', '===============', '', 'No active sessions.', '']);
    assert.equal(lines[4][0].cls, 'note');
    assert.deepEqual(text(table('', ['Id'], [])), ['   Id', '   --', '']);
});

test('hostile cell text stays text, on one line, and short rows are filled', () => {
    const long = 'x'.repeat(300);
    const lines = table('T', ['A', 'B', 'C'], [['<b>\u001b[2J', 'one\ntwo\r\u2028', long], [long, null]]);
    const out = text(lines);
    assert.ok(out.some(l => l.includes('<b>\ufffd[2J') && l.includes('one\ufffdtwo\ufffd\ufffd')));
    for (const l of out) assert.ok(!/[\u0000-\u001f\u007f-\u009f\u2028]/.test(l));
    assert.deepEqual(text(table('', ['A'], [['a\u202eb']], { indent: 0 })), ['A', '-', 'a\ufffdb', '']);
    assert.ok(lines.flat().every(s => s.w === undefined || (s.w >= 1 && s.w <= 80)));
    assert.equal(lines.length, 9);
});

test('a column with a max is cut with ..., the others are not', () => {
    const rows = [['1', 'a'.repeat(100), 'b'.repeat(20)], ['2', 'short', 'x']];
    const out = text(table('', ['Id', 'Information', 'Via'], rows, { max: [undefined, 12] }));
    assert.equal(out[2], `   1   ${'a'.repeat(9)}...  ${'b'.repeat(20)}`);
    assert.equal(out[3], '   2   short         x');
    assert.deepEqual(text(table('', ['A'], [['abcdef']], { indent: 0, max: [2] })), ['A', '-', 'ab', '']);
});

test('rows that are not arrays are ignored', () => {
    assert.deepEqual(text(table('', ['A', 'B'], ['ab', null, 7, { 0: 'x' }, ['1', '2']], { indent: 0 })), ['A  B', '-  -', '1  2', '']);
    assert.deepEqual(text(table('', ['A'], ['ab'], { empty: 'None.' })), ['None.', '']);
});
