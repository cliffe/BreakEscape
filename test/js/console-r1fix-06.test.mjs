// R1 fix 6: NAME=value on run or check lasts for that line only. Run: node test/js/console-r1fix-06.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewOf, setup } from './support/console-r1fix.mjs';

/** One weak login that two held attacks fit, so the module loaded has a USERNAME option. */
function sharedAccounts() {
    const finding = { id: 'h.web.x', alias: 'f1', hostId: 'h', service: 'web', class: 'default_creds', severity: 'high', summary: 'S.', status: 'unconfirmed' };
    const rows = [{ id: 'h', kind: 'device', scanned: true, address: '10.0.0.5', services: [{ name: 'web', label: 'web', port: 80, product: 'Prod', version: '1' }], findings: [finding] }];
    return { id: 'j', via: 'jack', hosts: rows, networks: [{ id: 'n', name: 'N', route: 'up', hosts: rows, swept: true, ops: true }],
        techniques: { shared_accounts: { name: 'Shared accounts', itemId: 'b', worksOn: { class: 'default_creds' } } } };
}

/** A terminal with a module loaded; what reaches the scene is kept with the options in force for it. */
function loaded() {
    const t = setup(sharedAccounts());
    t.enter('msfconsole -q');
    t.enter('search');
    t.enter('use 0');
    assert.ok(t.r.testState().mode.module, t.lines().join('\n'));
    return t;
}
const state = (t) => { const { listing, ...mode } = t.r.testState().mode; return mode; };

test('run NAME=value: known and unknown options are as they were afterwards', () => {
    for (const verb of ['run', 'exploit']) {
        const t = loaded();
        const was = state(t);
        t.enter(`${verb} USERNAME=bob FOO=bar`);
        assert.equal(t.calls.length, 1, t.lines().join('\n'));
        assert.deepEqual(state(t), was);
        assert.equal(t.calls[0][2]?.opts?.USERNAME, 'bob', 'the send carries the option');
        t.enter(verb);
        // (the third argument is the console's own mode, with `enters` for the session it will land in)
        assert.equal(t.calls[1][2]?.opts?.USERNAME, undefined, 'a plain run carries no one-off options');
    }
});

test('an option set before the line survives it', () => {
    const t = loaded();
    t.enter('set USERNAME alice');
    t.enter('run USERNAME=bob');
    assert.equal(t.calls[0][2]?.opts?.USERNAME, 'bob');
    assert.equal(state(t).opts.USERNAME, 'alice');
});

test('check NAME=value leaves nothing behind', () => {
    const t = loaded();
    const was = state(t);
    t.enter('check USERNAME=bob FOO=bar');
    assert.equal(t.calls.length, 1, t.lines().join('\n'));
    assert.deepEqual(state(t), was);
});
