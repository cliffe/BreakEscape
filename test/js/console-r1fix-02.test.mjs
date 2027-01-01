// R1 fix 2: jobs -l, jobs -v and version x. Run: node test/js/console-r1fix-02.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewOf, parser, said, MSF } from './support/console-r1fix.mjs';

const p = parser(viewOf('swept_hosts'));

test('jobs -l and jobs -v answer as jobs', () => {
    for (const line of ['jobs', 'jobs -l', 'jobs -v', 'jobs -l -v']) {
        const r = p(line, MSF);
        assert.equal(r.name, 'msf.jobs', `${line}: ${said(r)}`);
    }
    const r = p('jobs x', MSF);
    assert.equal(r.kind, 'message');
    assert.match(said(r), /^Nothing was sent\. Not read here: x$/);
});

test('version with a word after it prints the version', () => {
    assert.equal(p('version x', MSF).name, 'msf.version');
});
