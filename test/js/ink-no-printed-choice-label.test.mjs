// In ink a choice's label goes before its condition: `* (label) {cond} [Text]`. Written the
// other way round, `* {cond} (label) [Text]`, the label is printed on the button.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// Choice start text that is only a lower-case word in round brackets
const PRINTED_LABEL = /"s":\["\^ *\([a-z][a-z0-9_]*\) *"/;

test('the pattern finds a printed label and leaves ordinary text alone', () => {
    assert.ok('{"s":["^(keylogger) ",{"->":"$r"}]}'.match(PRINTED_LABEL));
    assert.ok(!'{"s":["^(quietly) Hello",{"->":"$r"}]}'.match(PRINTED_LABEL));
});

test('no compiled story prints a choice label on its button', () => {
    const files = execFileSync('git', ['ls-files', 'scenarios/*.json'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 })
        .split('\n').filter(f => f && existsSync(path.join(root, f.replace(/\.json$/, '.ink'))));
    assert.ok(files.length > 100, `only ${files.length} compiled stories found`);
    const bad = files.filter(f => PRINTED_LABEL.test(readFileSync(path.join(root, f), 'utf8')));
    assert.deepEqual(bad, []);
});
