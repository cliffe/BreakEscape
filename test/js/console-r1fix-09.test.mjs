// R1 fix 9: our own sentences are notes; "[-]" and the red style are the tool's. Run: node test/js/console-r1fix-09.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { G, viewOf, setup, parser, MSF, SHELL } from './support/console-r1fix.mjs';

const view = viewOf('swept_hosts');
const [a, b] = view.hosts.filter(r => r.kind === 'pc' || r.kind === 'device').map(r => r.id);
const OURS = [/Select a module first/, /One target at a time/, /No host .* is listed/, /Type services to see/, /Check it first/];

const p = parser(view);
const noted = (r) => [...(r.notes || []), ...(r.after || [])];
const own = (r, re) => {
    assert.ok(noted(r).some(l => re.test(l)), `${re}: ${JSON.stringify(r)}`);
    assert.ok(!(r.lines || []).some(l => OURS.some(o => o.test(l))), JSON.stringify(r.lines));
};

test('our sentences are in the note class', () => {
    for (const line of ['set', 'set RHOSTS', 'info', 'use', 'show info', 'unset']) {
        const r = p(line, MSF);
        if (r.lines?.length) assert.ok(!r.lines.some(l => /Select a module/.test(l)), `${line}: ${r.lines}`);
    }
    for (const line of ['set', 'info', 'use']) own(p(line, MSF), /Select a module first/);
    own(p(`scan ${a} ${b}`, SHELL), /One target at a time/);
});

test('the terminal prints them as notes, never in the error style', () => {
    const t = setup(viewOf('swept_hosts'));
    t.enter('msfconsole -q');
    t.enter('info');
    t.enter(`scan ${a} ${b}`);
    for (const re of [/Select a module first/, /One target at a time/]) {
        const line = t.log.lines.find(l => re.test(l.map(s => s.text).join('')));
        assert.ok(line && line.every(s => s.cls === 'note'), `${re}: ${JSON.stringify(line)}`);
    }
});

/** A module loaded on web01, and a second host and port it does not fit. */
function moved() {
    const finding = { id: 'web01.web.x', alias: 'f1', hostId: 'web01', service: 'web', class: 'default_creds', severity: 'high', summary: 'S.', status: 'confirmed' };
    const rows = ['web01', 'bare'].map((id, i) => ({ id, kind: 'device', scanned: true, address: `10.0.0.${i + 5}`,
        services: [{ name: 'web', label: 'web', port: 80, product: 'Prod', version: '1' }], findings: i ? [] : [finding] }));
    const v = { id: 'j', via: 'jack', hosts: rows, networks: [{ id: 'n', name: 'N', route: 'up', hosts: rows, swept: true, ops: true }],
        techniques: { shared_accounts: { name: 'Shared accounts', itemId: 'b', worksOn: { class: 'default_creds' } } } };
    const q = parser(v);
    const search = q('search', MSF);
    const used = q('use f1', { ...MSF, ...(search.mode || {}) });
    return { v, q, mode: used.mode };
}

test('the tool line keeps its style; what we add to it is a note', () => {
    const { v, q, mode } = moved();
    const host = q(`set RHOSTS ${G.hostAddress(v, 'bare')}`, mode);
    assert.equal(host.lines.length, 1, JSON.stringify(host));
    assert.match(host.lines[0], /^\[-\] No .* finding is listed on .*\.$/);
    own(host, /^Check it first: db_nmap -sV --script vuln -p 80 /);
    const port = q('set RPORT 1', mode);
    assert.equal(port.lines.length, 1);
    assert.match(port.lines[0], /^\[-\] /);
    own(port, /^Type services to see the ports\.$/);
    own(q('set RHOSTS nowhere', mode), /^No host nowhere is listed\./);
});
