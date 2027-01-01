// Run (view-controls.js runAttack) and the console's "no hint" and USERNAME rules
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const NV = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/minigames/network-view');
const load = (f) => import(pathToFileURL(join(NV, f)));
const C = await load('view-controls.js');
const G = await load('terminal-grammar.js');
const F = await load('cli-gen/framework-console.js');

const finding = (status) => ({ id: 'h.web.x', alias: 'f1', hostId: 'h', service: 'web', class: 'default_creds', severity: 'high', summary: 'S.', status });
// Two attacks on one finding: the first fits its class, the second does not
const view = (status = 'unconfirmed') => {
    const rows = [{ id: 'h', kind: 'device', scanned: true, services: [{ name: 'web', label: 'web', port: 80, product: 'Prod', version: '1' }], findings: [finding(status)] }];
    return { id: 'j', via: 'jack', hosts: rows, networks: [{ id: 'n', name: 'N', route: 'up', hosts: rows, swept: true, ops: true }],
        techniques: { default_logins: { name: 'Default logins', itemId: 'a', worksOn: { class: 'default_creds' } }, shared_accounts: { name: 'Shared accounts', itemId: 'b', worksOn: { class: 'default_creds' } } } };
};
const use = { action: 'use', ids: { findingId: 'h.web.x', techniqueId: 'default_logins', itemId: 'a' }, target: 'default_logins@h.web.x' };
const confirm = { action: 'confirm', ids: { findingId: 'h.web.x' }, target: 'h.web.x' };
const run = async (status, first) => {
    const sent = [];
    await C.runAttack(use, [confirm, use], view(status), async (o) => { sent.push(o.action); return o.action === 'confirm' ? first : { sent: true }; });
    return sent;
};

test('Run tests an untested finding first, and stops unless it is real', async () => {
    assert.deepEqual(await run('unconfirmed', { sent: true, answer: { success: true, finding: finding('confirmed') } }), ['confirm', 'use']);
    for (const first of [{ sent: false }, { sent: true, answer: null }, { sent: true, answer: { success: false } }, { sent: true, answer: { success: true, finding: finding('false') } }]) {
        assert.deepEqual(await run('unconfirmed', first), ['confirm']);
    }
    assert.deepEqual(await run('confirmed'), ['use']);
});

const text = (lines) => lines.map(l => l.map(s => s.text).join('')).join('\n');

test('no hint: info, options and the lines before an attack works differ only in its own names', () => {
    const v = view();
    const mods = G.modulesOf(v);
    assert.equal(mods.length, 2);
    const printed = mods.map(m => {
        const mode = { prompt: 'msf', module: m.findingId, technique: m.attackId };
        const offer = { ...use, ids: { ...use.ids, techniqueId: m.attackId } };
        return { check: text(F.started(confirm, v, mode)), heads: [F.info(v, mode), F.showOptions(v, mode)].map(t => t.map(l => l[0].text.split(' ')[0])),
            started: F.started(offer, v, mode) };
    });
    assert.equal(printed[0].check, printed[1].check);
    assert.deepEqual(printed[0].heads[0], printed[1].heads[0]);
    for (const p of printed) assert.doesNotMatch(text(p.started), /\[\+\]|fits|does not/i);
});

test('the running lines name the USERNAME the player set', () => {
    const v = view('confirmed');
    const m = G.modulesOf(v).find(x => x.attackId === 'shared_accounts');
    const mode = { prompt: 'msf', module: m.findingId, technique: m.attackId, opts: { USERNAME: 'spat' } };
    const offer = { ...use, ids: { ...use.ids, techniqueId: m.attackId } };
    const all = text(F.started(offer, v, mode)) + text(F.result(offer, { success: true, grant: 'credential' }, v, mode));
    assert.match(all, /spat/);
});

test('commandFor gives back the same request', () => {
    const v = view();
    const offers = C.offers(v, {});
    assert.ok(offers.some(o => o.action === 'use') && offers.some(o => o.action === 'confirm'));
    for (const o of offers.filter(x => x.action === 'use' || x.action === 'confirm')) {
        const r = G.parse(G.commandFor(o, v), offers, v, { prompt: 'shell', module: null, technique: null });
        assert.deepEqual(r.offer, o, G.commandFor(o, v));
    }
});
