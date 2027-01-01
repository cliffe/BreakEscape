// The console's new commands (db_nmap, hosts, services, vulns, creds, desktop): nothing found, something found,
// masked kinds and hostile names; a whole attack in five typed commands; and what a layout reads while Run is out.
// Run with: node test/js/console-new-commands.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const NV = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/minigames/network-view');
const load = (f) => import(pathToFileURL(join(NV, f)));
const C = await load('view-controls.js');
const G = await load('terminal-grammar.js');
const F = await load('cli-gen/framework-console.js');
const { maskKinds, classWord } = await load('ops-model.js');

const HOSTILE = '<img src=x onerror=alert(1)>';
const service = (product = 'Prod') => ({ name: 'web', label: 'web', port: 80, product, version: '1' });
const finding = (status) => ({ id: 'h.web.x', alias: 'f1', hostId: 'h', service: 'web', class: 'default_creds', severity: 'high', summary: 'S.', status });
const view = ({ scanned = true, status = 'unconfirmed', name = 'box', product = 'Prod', session = null } = {}) => {
    const row = { id: 'h', name, kind: 'pc', address: '10.0.0.5', scanned, services: scanned ? [service(product)] : [], findings: scanned ? [finding(status)] : [] };
    if (session) row.session = session;
    return { id: 'j', via: 'jack', hosts: [], networks: [{ id: 'n', name: 'N', route: 'up', hosts: [row], swept: true, ops: true }],
        techniques: { default_logins: { name: 'Default logins', itemId: 'a', worksOn: { class: 'default_creds' } } } };
};
const EMPTY = { id: 'j', via: 'jack', hosts: [], networks: [], techniques: {} };
const MSF = { prompt: 'msf', module: null, technique: null };
const parse = (line, v, mode = MSF) => G.parse(line, C.offers(v, {}), v, mode);
const text = (lines) => lines.map(l => l.map(s => s.text).join('')).join('\n');

test('a whole attack takes six typed commands: msfconsole, db_nmap twice (list, then check), search, use, run', async () => {
    let v = view({ scanned: false });
    let mode = { prompt: 'shell', module: null, technique: null };
    const sent = [];
    const send = async (o) => {
        sent.push(o.action);
        // The version scan lists the service and no finding; the check finds it
        if (o.action === 'scan') { v = view(); v.networks[0].hosts[0].findings = []; return { sent: true }; }
        if (o.action === 'check') { v = view(); return { sent: true }; }
        if (o.action === 'confirm') return { sent: true, answer: { success: true, finding: finding('confirmed') } };
        return { sent: true, answer: { success: true, grant: 'session', session: { displayName: 'Sam' } } };
    };
    const typed = ['msfconsole', 'db_nmap -sV 10.0.0.5', 'db_nmap -sV --script vuln -p 80 10.0.0.5', 'search prod', 'use 0', 'run'];
    let last = null;
    for (const line of typed) {
        const r = parse(line, v, mode);
        assert.notEqual(r.kind, 'message', `${line}: ${JSON.stringify(r)}`);
        if (r.mode) mode = r.mode;
        if (r.kind !== 'offer') continue;
        if (r.offer.action === 'use') last = F.result(r.offer, (await C.runAttack(r.offer, C.offers(v, {}), v, send)).answer, v, mode);
        else await send(r.offer);
    }
    assert.equal(typed.length, 6);
    assert.deepEqual(sent, ['scan', 'check', 'confirm', 'use']);
    assert.match(text(last), /session 1 opened|You now hold a session/);
});

test('db_nmap: nothing there, a host to scan, no kind named, a hostile target', () => {
    // nothing there: nmap's host-down report, nothing sent (FIX_L1 item 4)
    assert.deepEqual(parse('db_nmap 10.0.0.9', EMPTY), { kind: 'local', name: 'nmap.error', args: { kind: 'nohost', pn: false } });
    const found = parse('db_nmap 10.0.0.5', view({ scanned: false }));
    assert.equal(found.kind, 'offer', JSON.stringify(found));
    assert.equal(found.offer.action, 'scan');
    assert.doesNotMatch(JSON.stringify(found), /default_creds/);
    const bad = parse(`db_nmap ${HOSTILE}`, view({ scanned: false }));
    assert.equal(bad.kind, 'message');
});

for (const [command, needle] of [['hosts', '10.0.0.5'], ['services', 'Prod'], ['vulns', 'f1']]) {
    test(`${command}: nothing found, something found, masked, hostile names`, () => {
        assert.equal(parse(command, view()).name, `msf.${command}`);
        assert.match(text(F[command](EMPTY)), /\S/);
        assert.doesNotMatch(text(F[command](EMPTY)), /10\.0\.0\.5|Prod/);
        assert.ok(text(F[command](view())).includes(needle));
        // The class word shows only where the view holds it: a masked view never names it
        assert.ok(!text(F[command](maskKinds({ ...view(), techniqueHints: 'ask' }, new Set()))).includes(classWord('default_creds')));
        // Names are plain span text (the renderer sets textContent): kept whole or left out, never markup of their own
        const lines = F[command](view({ name: HOSTILE, product: HOSTILE }));
        for (const span of lines.flat()) assert.equal(typeof span.text, 'string');
        assert.ok(lines.flat().every(s => !('html' in s)));
    });
}

test('creds: nothing captured, a failed read, a row always masked, hostile names', () => {
    assert.match(text(F.creds([])), /\S/);
    assert.notEqual(text(F.creds(null)), text(F.creds([])));
    const out = text(F.creds([{ owner: HOSTILE, source: 'x', where: HOSTILE, value: 'Sw0rdfish!' }]));
    assert.ok(!out.includes('Sw0rdfish!'));
    assert.ok(out.includes(F.MASKED_SECRET));
});

test('desktop: no session, one session, a number not held, hostile names', () => {
    assert.equal(parse('desktop', view()).kind, 'message');
    const held = view({ session: { username: HOSTILE }, name: HOSTILE });
    const r = parse('desktop', held);
    assert.equal(r.kind, 'offer', JSON.stringify(r));
    assert.equal(r.offer.action, 'open');
    assert.equal(r.offer.ids.hostId, 'h');
    assert.equal(parse('desktop 2', held).kind, 'message');
    assert.equal(parse(`desktop ${HOSTILE}`, held).kind, 'message');
});

test('runPhase: testing while the check is out, running while the attack is, else nothing', () => {
    const v = view();
    const at = (keys, running) => C.runPhase(C.offers(v, { pending: new Set(keys) }), 'h.web.x', running);
    assert.equal(at([], null), null);
    const offers = C.offers(v, {});
    const mark = (action) => offers.map(o => ({ ...o, pending: o.action === action }));
    assert.equal(C.runPhase(mark('confirm'), 'h.web.x', 'h.web.x'), 'testing');
    assert.equal(C.runPhase(mark('confirm'), 'h.web.x', null), null);
    assert.equal(C.runPhase(mark('use'), 'h.web.x', 'h.web.x'), 'running');
});
