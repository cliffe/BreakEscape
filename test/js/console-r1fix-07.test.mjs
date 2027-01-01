// R1 fix 7: setg RHOSTS carries into the next module. Run: node test/js/console-r1fix-07.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { G, viewOf, setup } from './support/console-r1fix.mjs';

const ROWS = ['web01', 'web02'];
/** One weak login on each of two hosts, and a third host with nothing the module takes. */
function view() {
    const rows = [...ROWS, 'bare'].map((id, i) => ({ id, kind: 'device', scanned: true, address: `10.0.0.${i + 5}`,
        services: [{ name: 'web', label: 'web', port: 80, product: 'Prod', version: '1' }],
        findings: id === 'bare' ? [] : [{ id: `${id}.web.x`, alias: `f${i + 1}`, hostId: id, service: 'web', class: 'default_creds', severity: 'high', summary: 'S.', status: 'confirmed' }] }));
    return { id: 'j', via: 'jack', hosts: rows, networks: [{ id: 'n', name: 'N', route: 'up', hosts: rows, swept: true, ops: true }],
        techniques: { shared_accounts: { name: 'Shared accounts', itemId: 'b', worksOn: { class: 'default_creds' } } } };
}
function console_(...lines) {
    const t = setup(view());
    t.enter('msfconsole -q');
    t.enter('search');
    for (const l of lines) t.enter(l);
    return t;
}
const addr = (id) => G.hostAddress(view(), id);
const module = (t) => t.r.testState().mode.module;

test('setg RHOSTS then use is set RHOSTS straight after use', () => {
    for (const host of ROWS) {
        const a = console_(`setg RHOSTS ${addr(host)}`, 'use 0');
        const b = console_('use 0', `set RHOSTS ${addr(host)}`);
        assert.equal(module(a), module(b), a.lines().join('\n'));
        assert.equal(module(a), `${host}.web.x`);
        a.enter('run');
        assert.equal(a.calls[0][0].ids.findingId, `${host}.web.x`);
    }
});

test('where it cannot apply, use says what set would say, and nothing after it runs', () => {
    for (const value of [addr('bare'), '10.9.9.9']) {
        const b = console_('use 0');
        const at = b.lines().length;
        b.enter(`set RHOSTS ${value}`);
        const told = b.lines().slice(at + 1);
        const a = console_(`setg RHOSTS ${value}`);
        const from = a.lines().length;
        a.enter('use 0; run');
        const out = a.lines().slice(from);
        for (const l of told) assert.ok(out.includes(l), `${l}\n---\n${out.join('\n')}`);
        assert.equal(a.calls.length, 0, 'the run after it is not sent');
        assert.ok(module(a), 'the module is still loaded');
    }
});

test('setg with a module loaded moves it and is remembered; unsetg stops it', () => {
    const t = console_('use 0', `setg RHOSTS ${addr('web02')}`);
    assert.equal(module(t), 'web02.web.x');
    t.enter('back');
    t.enter('use 0');
    assert.equal(module(t), 'web02.web.x');
    t.enter('unsetg RHOSTS');
    t.enter('back');
    t.enter('use 0');
    assert.equal(module(t), 'web01.web.x', t.lines().join('\n'));
});

test('a refused setg is still the global, and setg without a module has no note', () => {
    const t = console_(`setg RHOSTS ${addr('web02')}`);
    const out = t.lines().join('\n');
    assert.ok(out.includes(`RHOSTS => ${addr('web02')}`), out);
    assert.doesNotMatch(out, /Select a module first|null/);
    const u = console_('use 0', 'setg RHOSTS 10.9.9.9', 'back', 'use 0');
    assert.equal(u.lines().filter(l => /No host 10\.9\.9\.9/.test(l)).length, 2, u.lines().join('\n'));
});
