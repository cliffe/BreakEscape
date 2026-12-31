// One test per console command (terminal-grammar.js parse), and "no hint" for search
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const NV = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/minigames/network-view');
const load = (f) => import(pathToFileURL(join(NV, f)));
const C = await load('view-controls.js');
const G = await load('terminal-grammar.js');
const F = await load('cli-gen/framework-console.js');

const view = (cls = 'default_creds') => {
    const finding = { id: 'h.web.x', alias: 'f1', hostId: 'h', service: 'web', class: cls, severity: 'high', summary: 'S.', status: 'unconfirmed' };
    const rows = [{ id: 'h', kind: 'device', scanned: true, address: '10.0.0.5', services: [{ name: 'web', label: 'web', port: 80, product: 'Prod', version: '1' }], findings: [finding] }];
    return { id: 'j', via: 'jack', hosts: rows, networks: [{ id: 'n', name: 'N', route: 'up', hosts: rows, swept: true, ops: true }],
        techniques: { default_logins: { name: 'Default logins', itemId: 'a', worksOn: { class: 'default_creds' } }, shared_accounts: { name: 'Shared accounts', itemId: 'b', worksOn: { class: 'default_creds' } } } };
};
const SHELL = { prompt: 'shell', module: null, technique: null };
const MSF = { prompt: 'msf' };
const parse = (line, mode = MSF, v = view()) => G.parse(line, C.offers(v, {}), v, mode);
const used = () => parse('use 1').mode;
const local = (r, name) => { assert.equal(r.kind, 'local', JSON.stringify(r)); assert.equal(r.name, name); return r; };

test('msfconsole opens the console', () => assert.equal(local(parse('msfconsole', SHELL), 'msfconsole').mode.prompt, 'msf'));
test('search carries the word', () => assert.equal(local(parse('search prod web'), 'msf.search').args.word, 'prod web'));
test('use picks a module by number and sends nothing', () => {
    const r = parse('use 1');
    assert.equal(r.kind, 'local');
    assert.equal(r.mode.module, 'h.web.x');
    assert.ok(r.mode.technique);
});
test('info describes the picked module', () => {
    assert.equal(local(parse('info', used()), 'msf.info').args.findingId, 'h.web.x');
    assert.equal(parse('info').kind, 'message');
});
test('show options is answered locally', () => assert.equal(parse('show options', used()).kind, 'local'));
test('set keeps a value and unset drops it', () => {
    const v = view();
    const mods = G.modulesOf(v);
    const m = mods.find(x => x.attackId === 'shared_accounts');
    const set = local(parse('set USERNAME spat', parse(`use ${m.number}`).mode), 'msf.set');
    assert.equal(set.mode.opts.USERNAME, 'spat');
    assert.equal('USERNAME' in local(parse('unset USERNAME', set.mode), 'msf.unset').mode.opts, false);
});
test('check asks to confirm the module\'s finding', () => {
    const r = parse('check', used());
    assert.equal(r.kind, 'offer');
    assert.equal(r.offer.action, 'confirm');
    assert.equal(r.offer.ids.findingId, 'h.web.x');
});
test('run offers the module\'s attack', () => {
    const mode = used();
    const r = parse('run', mode);
    assert.equal(r.kind, 'offer');
    assert.equal(r.offer.action, 'use');
    assert.equal(r.offer.ids.techniqueId, mode.technique);
    assert.equal(parse('run').kind, 'message');
});
test('sessions lists sessions and takes no argument', () => {
    local(parse('sessions'), 'msf.sessions');
    assert.equal(parse('sessions 1').kind, 'message');
});
test('back leaves the module', () => assert.equal(local(parse('back', used()), 'back').mode.module, null));
test('exit returns to the shell', () => assert.equal(local(parse('exit', used()), 'exit').mode.prompt, 'shell'));
test('help names a command', () => assert.equal(local(parse('help search'), 'help').args.verb, 'search'));
test('clear takes no argument', () => { local(parse('clear'), 'clear'); assert.equal(parse('clear all').kind, 'message'); });
test('panels takes no argument', () => { local(parse('panels'), 'panels'); assert.equal(parse('panels now').kind, 'message'); });

test('no hint: search prints the same whatever the finding\'s kind is, and no verdict', () => {
    const text = (v, w) => F.search(v, w).map(l => l.map(s => s.text).join('')).join('\n');
    for (const word of ['', 'prod']) {
        assert.equal(text(view('default_creds'), word), text(view('unpatched'), word));
        assert.doesNotMatch(text(view(), word), /fits|does not|recommended|\[\+\]/i);
    }
    // Both attacks are listed, the one that fits and the one that does not
    for (const m of G.modulesOf(view())) assert.match(text(view(), ''), new RegExp(m.module));
});

test('an advisory id is a reference only: searching for it singles out no attack, and no title or running line names it', async () => {
    const A = await load('realism/advisory.js');
    const id = A.advisoryId('h.web.x');
    const v = view('unpatched');
    v.techniques.missing_updates = { name: 'Published flaw', itemId: 'c', worksOn: { class: 'unpatched' } };
    const mods = G.modulesOf(v);
    assert.ok(mods.some(m => m.attackId === 'missing_updates'));
    assert.deepEqual(F.search(v, id).map(l => l.map(s => s.text).join('')), ['No modules match.']);
    for (const m of mods) {
        const said = [m.module, m.title, ...(m.entry?.checking || []), ...(m.entry?.running || [])].join('\n');
        assert.doesNotMatch(said, /\{advisory\}|VDB-/);
    }
});

test('sessions -i <n> opens that session; a number not listed says so', () => {
    const v = view();
    v.networks = [];
    Object.assign(v.hosts[0], { kind: 'pc', session: { username: 'sam' } });
    const r = parse('sessions -i 1', MSF, v);
    assert.equal(r.kind, 'offer', JSON.stringify(r));
    assert.equal(r.offer.action, 'open');
    assert.equal(r.offer.ids.hostId, 'h');
    assert.match(JSON.stringify(parse('sessions -i 2', MSF, v)), /No session 2\./);
});
