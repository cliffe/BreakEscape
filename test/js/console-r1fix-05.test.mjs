// R1 fix 5: a typed password, hash, key or token is not kept or repeated. Run: node test/js/console-r1fix-05.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { G, viewOf, setup } from './support/console-r1fix.mjs';

const view = viewOf('swept_hosts');
const addr = G.hostAddress(view, view.hosts.find(r => r.kind === 'pc').id);
const SECRET = 'Zq9secretvalue';

const lines = [
    ...['PASSWORD', 'Pass', 'SMBPass', 'hash', 'KEY', 'Token'].map(n => `set ${n} ${SECRET}`),
    `set PASSWORD ${SECRET} ${SECRET}`, `setg password ${SECRET}`, `run PASSWORD=${SECRET}`, `check HASH=${SECRET}`,
    `unset PASSWORD=${SECRET}`, `run PASSWORD ${SECRET}`, `signin ${addr} admin ${SECRET}`, `login ${addr} ${SECRET}`,
    `signin admin ${SECRET} ${addr}`, `sweep; set token ${SECRET}`, `msf6 > set PASSWORD ${SECRET}`, `nmap --script-args password=${SECRET} ${addr}`
];

for (const prompt of ['shell', 'msf']) {
    test(`no typed secret is repeated or kept (${prompt} prompt)`, () => {
        for (const line of lines) {
            const t = setup(viewOf('swept_hosts'));
            if (prompt === 'msf') t.enter('msfconsole -q');
            t.enter(line);
            const kept = [t.lines().join('\n'), JSON.stringify(t.r.testState()), JSON.stringify(t.r.history),
                JSON.stringify(t.calls), JSON.stringify(G.parse(line, t.offers(), t.view, t.r.testState().mode))];
            for (const k of kept) assert.ok(!k.includes(SECRET), `${line}: ${k.slice(0, 400)}`);
        }
    });
}

test('the echo shows asterisks; the name is what is stored', () => {
    const t = setup(viewOf('swept_hosts'));
    t.enter('msfconsole -q');
    t.enter(`set PASSWORD ${SECRET}`);
    assert.ok(t.lines().includes('PASSWORD => ********'), t.lines().join('\n'));
    assert.deepEqual(t.r.testState().mode.extra, { PASSWORD: '' });
});

test('other values and addresses are shown as typed', () => {
    for (const line of [`signin ${addr}`, 'search password reuse', 'set USERNAME bob', `scan ${addr}`]) {
        assert.equal(G.maskLine(line), line);
    }
});
