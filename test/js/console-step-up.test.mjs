// H7a: a step-up run reads like a local module; a local run lands in the admin session
// Run with: node test/js/console-step-up.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadFixture, settle } from './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const tmp = mkdtempSync(join(tmpdir(), 'console-step-up-'));
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
const copy = (f) => { mkdirSync(dirname(join(tmp, f)), { recursive: true }); writeFileSync(join(tmp, f), readFileSync(join(js, f), 'utf8')); };
const copyFolder = (rel) => {
    for (const name of readdirSync(join(js, rel))) {
        const sub = `${rel}/${name}`;
        if (statSync(join(js, sub)).isDirectory()) copyFolder(sub);
        else if (name.endsWith('.js')) copy(sub);
    }
};
copyFolder('minigames/network-view');
for (const f of ['utils/desktop-answer.js', 'utils/sync-before-fetch.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/container-read.js', 'utils/read-action.js', 'systems/pc-sessions.js', 'systems/mfa-client.js', 'systems/helpdesk-client.js']) copy(f);
const load = (f) => import(pathToFileURL(join(tmp, 'minigames/network-view', f)).href);
const { TerminalRenderer, _resetShells, keptPrompt } = await load('network-view-terminal.js');
const { offers: offersOf } = await load('view-controls.js');
const { commandFor, allModules, moduleOptions } = await load('terminal-grammar.js');
const GEN = await load('cli-gen/framework-console.js');
const FMT = await load('terminal-format.js');
const LC = await load('local-console.js');

const clone = (v) => JSON.parse(JSON.stringify(v));
const text = (lines) => lines.map(l => l.map(s => s.text).join('').trimEnd());

/** test_ops_privilege's RecordKeep: a network service that needs a user session on its own machine. */
function recordView({ windows = false } = {}) {
    const row = { id: 'store_pc', kind: 'pc', name: windows ? 'Windows PC' : 'Linux PC', scanned: true, address: '10.0.0.9',
        services: [{ name: 'records', label: 'records', port: 8081, product: 'Tallowmere RecordKeep', version: '4.2' }],
        session: { username: 'svc_print', displayName: 'svc_print', via: 'technique', access: 'user' },
        findings: [{ id: 'store_pc.records.stale_build', alias: 'f1', hostId: 'store_pc', service: 'records', class: 'unpatched', severity: 'high',
            summary: 'The records service is behind its published fixes.', status: 'confirmed',
            needs: [{ kind: 'session', label: windows ? 'Windows PC' : 'Linux PC', met: true }] }] };
    return { id: 'j', via: 'jack', hosts: [], networks: [{ id: 'n', name: 'N', route: 'up', hosts: [row], swept: true, ops: true }],
        techniques: { field_release_notes: { name: 'Release notes: records build', itemId: 'rn', worksOn: { class: 'unpatched', product: 'Tallowmere RecordKeep', versions: ['4.2'] } } } };
}
const useOffer = (v) => offersOf(v, {}).find(o => o.action === 'use');
const ADMIN = { success: true, grant: 'session', session: { username: 'adel', displayName: 'Adel Quay', access: 'admin', via: 'technique' } };
const after = (v, session) => { const out = clone(v); out.networks[0].hosts[0].session = session; return out; };
const msf = { prompt: 'msf' };

for (const windows of [false, true]) {
    test(`a step-up on ${windows ? 'Windows' : 'Linux'}: two lines, the session keeps its number`, () => {
        const v = recordView({ windows });
        const offer = useOffer(v);
        const began = text(GEN.started(offer, v, msf, {}));
        assert.equal(began.length, 1);
        assert.match(began[0], /^\[\*\] Running against session 1 \(svc_print @ \S+\)$/);
        const done = text(GEN.result(offer, ADMIN, after(v, ADMIN.session), msf, {}));
        assert.match(done[0], new RegExp(`^\\[\\+\\] Session 1 is now an admin session \\(${windows ? 'Adel Quay' : 'root'} @ \\S+\\)$`));
        assert.deepEqual(done.slice(1), ['Type sessions -i 1 to use it.']);
        assert.deepEqual(text(GEN.result(offer, ADMIN, after(v, ADMIN.session), { ...msf, enters: () => true }, {})).slice(1), [], 'landing says nothing more');
    });
}

test('a step-up that gives a record: the first line, then the lines an ordinary run prints', () => {
    const v = recordView();
    const offer = useOffer(v);
    const ordinary = clone(v);
    delete ordinary.networks[0].hosts[0].findings[0].needs;
    const answer = { success: true, grant: 'record' };
    const usual = [...text(GEN.started(offer, ordinary, msf, {})), ...text(GEN.result(offer, answer, ordinary, msf, {}))];
    const got = [...text(GEN.started(offer, v, msf, {})), ...text(GEN.result(offer, answer, v, msf, {}))];
    assert.match(got[0], /^\[\*\] Running against session 1 /);
    assert.deepEqual(got.slice(1), usual);
});

test('a step-up that fails: the first line, then today\'s sentence', () => {
    const v = recordView();
    const offer = useOffer(v);
    const answer = { success: false, reason: 'not_vulnerable' };
    assert.match(text(GEN.started(offer, v, msf, {}))[0], /^\[\*\] Running against session 1 /);
    const ordinary = clone(v);
    delete ordinary.networks[0].hosts[0].findings[0].needs;
    assert.deepEqual(text(GEN.result(offer, answer, v, msf, {})), text(GEN.result(offer, answer, ordinary, msf, {})));
});

test('an admin-session need, and a card with no session need, read as before', () => {
    for (const needs of [undefined, [{ kind: 'session', level: 'admin', label: 'Linux PC', met: true }]]) {
        const v = recordView();
        v.networks[0].hosts[0].findings[0].needs = needs;
        assert.ok(!text(GEN.started(useOffer(v), v, msf, {})).some(l => /Running against session/.test(l)));
    }
});

test('options and info for a step-up list SESSION and not RHOSTS or RPORT', () => {
    const v = recordView();
    const m = allModules(v)[0];
    const names = moduleOptions(m).map(o => o.name);
    assert.ok(names.includes('SESSION') && !names.includes('RHOSTS') && !names.includes('RPORT'), names.join());
    const mode = { prompt: 'msf', module: m.findingId, technique: m.attackId, opts: {} };
    for (const shown of [text(GEN.showOptions(v, mode)), text(GEN.info(v, mode))]) {
        assert.ok(shown.some(l => /^\s*SESSION\s+1\b/.test(l)), shown.join('\n'));
        assert.ok(!shown.some(l => /^\s*(RHOSTS|RPORT)\b/.test(l)), shown.join('\n'));
    }
    delete v.networks[0].hosts[0].findings[0].needs;
    assert.deepEqual(moduleOptions(allModules(v)[0]).map(o => o.name).slice(0, 2), ['RHOSTS', 'RPORT']);
});

/** A Terminal with a local finding on a PC held by a user; the run is posted here, not through the scene. */
let n = 0;
function localSetup() {
    LC.resetLocal();
    _resetShells();
    delete window.pcSessions;
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.pauseKeyboardInput = () => {};
    const view = clone({ ...loadFixture('swept_hosts').footholds[0], techniques: { local_misconfig: { name: 'Local misconfiguration', itemId: 'card_local_misconfig', worksOn: { class: 'misconfig' } } } });
    view.networks = [];
    view.localLook = true;
    const pc = view.hosts[0].id;
    const id = `${pc}.this_machine.rule`;
    const finding = { id, alias: 'f9', hostId: pc, service: 'this_machine', local: true, class: 'misconfig', status: 'confirmed', summary: 'S.',
        needs: [{ kind: 'session', label: 'Linux PC', met: true }] };
    Object.assign(view.hosts[0], { kind: 'pc', name: 'Linux PC', session: { username: 'sam', displayName: 'Sam' }, findings: [finding] });
    window.ApiClient = { networkTechnique: async () => ({ success: true, grant: 'session',
        session: { username: 'root', displayName: 'Desk administrator', via: 'technique', access: 'admin' } }) };
    window.fetch = async () => ({ ok: true, status: 200, json: async () => ({ contents: [] }) });
    window.gameId = 1;
    const footholdId = `step_${(n += 1)}`;
    const log = FMT.logFor(footholdId, { create: true });
    const r = new TerminalRenderer({});
    r.mount(root, { perform() {}, requestClose() {}, requestSkin: () => false });
    r.render(view, offersOf(view, {}).map(o => ({ ...o, command: commandFor(o, view) })), { footholdId });
    const input = root.querySelector('input');
    const enter = async (line) => {
        input.value = line;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        await settle(); await settle(); await settle();
    };
    return { r, enter, footholdId, lines: () => text(log.lines) };
}

async function runLocal(command) {
    const t = localSetup();
    await t.enter('msfconsole -q');
    await t.enter('search');
    await t.enter('use 0');
    await t.enter(command);
    return t;
}

test('a local run lands in the admin session', async () => {
    const t = await runLocal('run');
    assert.ok(t.lines().some(l => /Running against session 1 \(Sam @ /.test(l)), t.lines().join('\n'));
    assert.ok(t.lines().some(l => /Session 1 is now an admin session \(root @ /.test(l)), t.lines().join('\n'));
    assert.equal(t.r.testState().shell, 1);
});

test('run -z of a local module stays at msf and says how to use it', async () => {
    const t = await runLocal('run -z');
    assert.equal(t.r.testState().shell, null);
    assert.ok(t.lines().includes('Type sessions -i 1 to use it.'), t.lines().join('\n'));
});

test('a console left at msf is remembered, so a Panels run is worded for it', async () => {
    const t = localSetup();
    await t.enter('msfconsole -q');
    t.r.unmount();
    assert.equal(keptPrompt(t.footholdId), 'msf');
    const plain = localSetup();
    plain.r.unmount();
    assert.equal(keptPrompt(plain.footholdId), null);
});

test('a paced scan report times the request and the drawing of it', () => {
    const view = loadFixture('swept_hosts').footholds[0];
    const row = view.hosts?.[0] ?? view.networks[0].hosts[0];
    const offer = { action: 'scan', target: row.id, ids: { hostId: row.id } };
    const answer = { success: true, host: clone(row) };
    const last = (env) => text(SC.result(offer, answer, view, null, env)).find(l => l.startsWith('Nmap done'));
    assert.match(last({ seconds: 0.03 }), / in 0\.03 seconds$/);
    assert.match(last({ seconds: 0.03, drawMs: REVEAL.revealMs }), / in 0\.93 seconds$/);
});

const SC = await load('cli-gen/scanner-output.js');
const REVEAL = await load('cli-gen/reveal.js');
