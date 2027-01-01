// R1 fix 8: a refused command gets its error and no note about its options. Run: node test/js/console-r1fix-08.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewOf, parser, said, MSF } from './support/console-r1fix.mjs';

const p = parser(viewOf('swept_hosts'));

test('run -j with no module: the error alone', () => {
    for (const line of ['run -j', 'exploit -j', 'check -j', 'info -j']) {
        const r = p(line, MSF);
        assert.equal(r.kind, 'message', line);
        assert.doesNotMatch(said(r), /Ignored/, `${line}: ${said(r)}`);
        assert.ok(said(r).length, line);
    }
    assert.match(p('run -j', MSF).lines[0], /^\[-\] Unknown command: run\./);
});

test('an earlier command on the line keeps its note', () => {
    assert.match(said(p('hosts -v; run -j', MSF)), /Ignored by this console: -v/);
    assert.doesNotMatch(said(p('hosts -v; run -j', MSF)), /-j/);
});
