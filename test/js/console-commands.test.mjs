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
test('info <n> and info <path> describe that module as use would load it, and select nothing', () => {
    const v = view();
    const m = G.modulesOf(v).find(x => x.attackId === 'shared_accounts');
    for (const word of [String(m.number), m.module]) {
        const r = local(parse(`info ${word}`, MSF, v), 'msf.info');
        assert.equal(r.args.findingId, 'h.web.x');
        assert.equal(r.args.attackId, 'shared_accounts');
        assert.equal(r.args.other, true, 'no module was selected, so its own defaults are shown');
        assert.equal(r.mode, undefined, 'info selects nothing');
        const text = F.info(v, { prompt: 'msf', module: r.args.findingId, technique: r.args.attackId, opts: {} }).map(l => l.map(x => x.text).join('')).join('\n');
        assert.ok(text.includes(m.module));
    }
    // The selected module itself: the settings the player made are kept
    const mode = parse(`use ${m.number}`, MSF, v).mode;
    assert.equal(local(parse(`info ${m.number}`, mode, v), 'msf.info').args.other, undefined);
});
test('info with a number or path the console does not have: the real tool\'s Invalid module line, our note after', () => {
    const r = parse('info 99');
    assert.equal(r.kind, 'message');
    assert.deepEqual(r.lines, ['[-] Invalid module: 99']);
    assert.match(r.after[0], /no module 99/);
    assert.deepEqual(parse('info exploit/nothing/here').lines, ['[-] Invalid module: exploit/nothing/here']);
    assert.ok(!JSON.stringify(parse('info 1 2')).includes('Invalid module'));
});
test('services -u, -s and hosts -u filter as msfconsole does; an option this console lacks is said once', () => {
    const v = view();
    v.hosts[0].services.push({ name: 'ssh', label: 'ssh', port: 22 });
    const text = (fn, args) => fn(v, args).map(l => l.map(x => x.text).join('')).join('\n');
    const up = local(parse('services -u', MSF, v), 'msf.services');
    assert.equal(up.args.up, true);
    assert.match(text(F.services, up.args), /80 +tcp +web/);
    const names = local(parse('services -s SSH,ftp --up', MSF, v), 'msf.services');
    assert.deepEqual(names.args.names, ['ssh', 'ftp']);
    const only = text(F.services, names.args);
    assert.match(only, /22 +tcp +ssh/);
    assert.doesNotMatch(only, / 80 /);
    assert.equal(local(parse('hosts --up', MSF, v), 'msf.hosts').args.up, true);
    assert.deepEqual(parse('services -s', MSF, v).lines, ['[-] Argument required for -s']);
    for (const [line, verb] of [['hosts -a 10.0.0.9', 'hosts'], ['services -d -o out.csv', 'services']]) {
        const r = parse(line, MSF, v);
        assert.equal(r.kind, 'message');
        assert.equal(r.notes.length, 1, 'said once');
        assert.match(r.notes[0], new RegExp(`^This console does not take -[a-z]+.* with ${verb}\\. It takes `));
        assert.doesNotMatch(r.notes[0], /Not read here/);
    }
});
test('set -h on its own is the help page; after a name, -h is the value', () => {
    for (const line of ['set -h', 'set --help']) {
        const r = local(parse(line, used()), 'help');
        assert.equal(r.args.verb, 'set');
    }
    assert.equal(local(parse('set -h'), 'help').args.verb, 'set');
    const v = parse('set USERNAME -h', used());
    assert.notEqual(v.name, 'help');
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
        // Kind hidden: no class reaches the view, and no date column is filled whatever it really is
        const hidden = (cls) => { const v = view(cls); const f = v.hosts[0].findings[0]; delete f.class; f.kindHidden = true; return v; };
        assert.equal(text(hidden('default_creds'), word), text(hidden('unpatched'), word));
        assert.doesNotMatch(text(hidden('unpatched'), word), /\d{4}-\d\d-\d\d/);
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
    // Typing the id lists every attack held for that finding, the same rows as its alias does, so it points at none of them
    const rows = (word) => G.modulesOf(v, word).map(m => [m.findingId, m.attackId]);
    assert.ok(rows(id).length > 1, 'more than one attack is listed');
    assert.deepEqual(rows(id), rows('all').concat(rows(id).slice(rows('all').length)), 'matching ones first, in the plain list order');
    assert.equal(rows(id).length, G.allModules(v).filter(m => m.findingId === 'h.web.x').length, 'every held attack, whether or not it fits');
    for (const m of mods) {
        const said = [m.module, m.title, ...(m.entry?.checking || []), ...(m.entry?.running || [])].join('\n');
        assert.doesNotMatch(said, /\{advisory\}|CVE-/);
    }
});

test('sessions -i <n> enters that session (nothing sent); a number not listed says so', () => {
    const v = view();
    v.networks = [];
    Object.assign(v.hosts[0], { kind: 'pc', session: { username: 'sam' } });
    const r = parse('sessions -i 1', MSF, v);
    assert.equal(r.kind, 'local', JSON.stringify(r));
    assert.equal(r.name, 'msf.interact');
    assert.deepEqual(r.args, { number: 1, rowId: 'h' });
    assert.match(JSON.stringify(parse('sessions -i 2', MSF, v)), /No session 2\./);
});
