// H7a: a step-up run reads like a local module; a local run lands in the admin session
// Run with: node test/js/console-step-up.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadFixture, mount, settle } from './support/network-view-harness.mjs';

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
copyFolder('minigames/ops-cracker');
for (const f of ['utils/desktop-answer.js', 'utils/sync-before-fetch.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/container-read.js', 'minigames/container/container-item-image.js', 'utils/read-action.js', 'systems/pc-sessions.js', 'systems/mfa-client.js', 'systems/helpdesk-client.js']) copy(f);
const load = (f) => import(pathToFileURL(join(tmp, 'minigames/network-view', f)).href);
const { TerminalRenderer, _resetShells, keptPrompt } = await load('network-view-terminal.js');
const { offers: offersOf } = await load('view-controls.js');
const { commandFor, allModules, moduleOptions } = await load('terminal-grammar.js');
const GEN = await load('cli-gen/framework-console.js');
const FMT = await load('terminal-format.js');
const LC = await load('local-console.js');
const G = await load('terminal-grammar.js');
const EX = await load('cli-gen/explain.js');
const { suggestions } = await load('terminal-suggest.js');

const clone = (v) => JSON.parse(JSON.stringify(v));
const text = (lines) => lines.map(l => l.map(s => s.text).join('').trimEnd());

/** test_ops_privilege's RecordKeep: a network service that needs a user session on its own machine. */
function recordView({ windows = false, card = 'field_release_notes' } = {}) {
    const row = { id: 'store_pc', kind: 'pc', name: windows ? 'Windows PC' : 'Linux PC', scanned: true, address: '10.0.0.9',
        services: [{ name: 'records', label: 'records', port: 8081, product: 'Tallowmere RecordKeep', version: '4.2' }],
        session: { username: 'svc_print', displayName: 'svc_print', via: 'technique', access: 'user' },
        findings: [{ id: 'store_pc.records.stale_build', alias: 'f1', hostId: 'store_pc', service: 'records', class: 'unpatched', severity: 'high',
            summary: 'The records service is behind its published fixes.', status: 'confirmed',
            needs: [{ kind: 'session', label: windows ? 'Windows PC' : 'Linux PC', met: true }] }] };
    return { id: 'j', via: 'jack', hosts: [], networks: [{ id: 'n', name: 'N', route: 'up', hosts: [row], swept: true, ops: true }],
        techniques: { [card]: { name: 'Release notes: records build', itemId: 'rn', worksOn: { class: 'unpatched', product: 'Tallowmere RecordKeep', versions: ['4.2'] } } } };
}
const useOffer = (v) => offersOf(v, {}).find(o => o.action === 'use');
const ADMIN = { success: true, grant: 'session', session: { username: 'adel', displayName: 'Adel Quay', access: 'admin', via: 'technique' } };
const after = (v, session) => { const out = clone(v); (out.networks[0]?.hosts ?? out.hosts)[0].session = session; return out; };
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

test('a step-up that gives a record: the first line, then an ordinary run without its remote lines', () => {
    const v = recordView();
    const offer = useOffer(v);
    const ordinary = clone(v);
    delete ordinary.networks[0].hosts[0].findings[0].needs;
    const answer = { success: true, grant: 'record' };
    const usual = [...text(GEN.started(offer, ordinary, msf, {})), ...text(GEN.result(offer, answer, ordinary, msf, {}))];
    const got = [...text(GEN.started(offer, v, msf, {})), ...text(GEN.result(offer, answer, v, msf, {}))];
    assert.match(got[0], /^\[\*\] Running against session 1 /);
    const remote = usual.filter(l => !/reverse TCP handler| - Running /.test(l));
    assert.ok(usual.length > remote.length, usual.join('\n'));
    assert.deepEqual(got.slice(1), remote);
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

test('options and info for a step-up list SESSION, blank until set, and not RHOSTS or RPORT', () => {
    const v = recordView();
    const m = allModules(v)[0];
    const names = moduleOptions(m).map(o => o.name);
    assert.ok(names.includes('SESSION') && !names.includes('RHOSTS') && !names.includes('RPORT'), names.join());
    const mode = { prompt: 'msf', module: m.findingId, technique: m.attackId, opts: {} };
    for (const shown of [text(GEN.showOptions(v, mode)), text(GEN.info(v, mode))]) {
        assert.ok(shown.some(l => /^\s*SESSION\s+yes\b/.test(l)), shown.join('\n'));
        assert.ok(!shown.some(l => /^\s*(RHOSTS|RPORT)\b/.test(l)), shown.join('\n'));
    }
    const set = text(GEN.showOptions(v, { ...mode, session: '1' }));
    assert.ok(set.some(l => /^\s*SESSION\s+1\s+yes\b/.test(l)), set.join('\n'));
    delete v.networks[0].hosts[0].findings[0].needs;
    assert.deepEqual(moduleOptions(allModules(v)[0]).map(o => o.name).slice(0, 2), ['RHOSTS', 'RPORT']);
});

/** A Terminal with a local finding on a PC held by a user; the run is posted here, not through the scene. */
let n = 0;
/** A PC held by sam with a local finding on it; `other`: a second PC with a session of its own. */
function localView({ other = false } = {}) {
    const view = clone({ ...loadFixture('swept_hosts').footholds[0], techniques: { local_misconfig: { name: 'Local misconfiguration', itemId: 'card_local_misconfig', worksOn: { class: 'misconfig' } } } });
    view.networks = [];
    view.localLook = true;
    const pc = view.hosts[0].id;
    const id = `${pc}.this_machine.rule`;
    const finding = { id, alias: 'f9', hostId: pc, service: 'this_machine', local: true, class: 'misconfig', status: 'confirmed', summary: 'S.',
        needs: [{ kind: 'session', label: 'Linux PC', met: true }] };
    Object.assign(view.hosts[0], { kind: 'pc', name: 'Linux PC', session: { username: 'sam', displayName: 'Sam' }, findings: [finding] });
    if (other) view.hosts[1] = { id: 'other_pc', kind: 'pc', name: 'Other PC', scanned: true, address: '10.9.9.9', findings: [], services: [],
        session: { username: 'kit', displayName: 'Kit' } };
    return view;
}
function localSetup({ other = false, refetch = undefined, view: given = undefined } = {}) {
    LC.resetLocal();
    _resetShells();
    delete window.pcSessions;
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.pauseKeyboardInput = () => {};
    const view = given || localView({ other });
    window.ApiClient = { networkTechnique: async () => ({ success: true, grant: 'session',
        session: { username: 'root', displayName: 'Desk administrator', via: 'technique', access: 'admin' } }) };
    window.fetch = async () => ({ ok: true, status: 200, json: async () => ({ contents: [] }) });
    window.gameId = 1;
    const footholdId = `step_${(n += 1)}`;
    const log = FMT.logFor(footholdId, { create: true });
    const r = new TerminalRenderer({});
    r.mount(root, { perform() {}, requestClose() {}, requestSkin: () => false, refetch });
    r.render(view, offersOf(view, {}).map(o => ({ ...o, command: commandFor(o, view) })), { footholdId });
    const input = root.querySelector('input');
    const enter = async (line) => {
        input.value = line;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        await settle(); await settle(); await settle();
    };
    return { r, enter, view, footholdId, lines: () => text(log.lines) };
}

async function runLocal(command, setup = {}) {
    const t = localSetup(setup);
    await t.enter('msfconsole -q');
    await t.enter('search');
    await t.enter('use 0');
    await t.enter('set SESSION 1');
    await t.enter(command);
    return t;
}

test('a local run lands in the admin session', async () => {
    const t = await runLocal('run');
    assert.ok(t.lines().some(l => /Running against session 1 \(Sam @ /.test(l)), t.lines().join('\n'));
    assert.ok(t.lines().some(l => /Session 1 is now an admin session \(root @ /.test(l)), t.lines().join('\n'));
    assert.equal(t.r.testState().shell, 1);
});

test('a local module leaves SESSION to the player: blank in show options, run and check refused until it is set', async () => {
    const t = localSetup({ other: true });
    for (const line of ['msfconsole -q', 'search', 'use 0', 'show options']) await t.enter(line);
    assert.ok(t.lines().some(l => /^\s*SESSION\s+yes\s/.test(l)), t.lines().join('\n'));
    for (const line of ['run', 'check']) {
        const before = t.lines().length;
        await t.enter(line);
        const said = t.lines().slice(before).join('\n');
        assert.match(said, /failed to validate: SESSION\./);
        assert.match(said, /Type sessions to list them, then set SESSION <number>\./);
        assert.doesNotMatch(said, /Running against|Checking/);
    }
    const chips = () => suggestions(t.view, offersOf(t.view, {}), t.r.mode).map(c => c.command);
    assert.deepEqual(chips(), ['set SESSION 1', 'set SESSION 2', 'show options', 'sessions', 'back']);
    await t.enter(`set SESSION ${G.numberedSessions(t.view).find(e => e.row.id === t.view.hosts[0].id).number}`);
    assert.ok(chips().includes('run'));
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

test('the step-up lines each have their own "?" note', () => {
    const v = recordView();
    const offer = useOffer(v);
    const done = after(v, ADMIN.session);
    const lines = [...GEN.started(offer, v, msf, {}), ...GEN.result(offer, ADMIN, done, msf, {}),
        ...GEN.result(offer, { ...ADMIN, already: true }, done, msf, {})];
    const noted = lines.map(l => EX.explain(l)).filter(Boolean);
    for (const start of ['Running against session:', 'Admin session: the same machine', 'Admin session: you already']) {
        assert.ok(noted.some(t => t.startsWith(start)), `${start}\n${text(lines).join('\n')}`);
    }
});

const REMOTE = /reverse TCP handler| - Running /;
// field_release_notes (the test mission's card) has no console text; missing_updates prints a full framework run
for (const [where, make] of [['a network service', () => recordView()],
    ['a network service with console text', () => recordView({ card: 'missing_updates' })], ['a local finding', () => localView()]]) {
    test(`a step-up on ${where}: repeat, record and sign-in wins have no handler or remote running line`, () => {
        const v = make();
        const offer = useOffer(v);
        const done = after(v, ADMIN.session);
        for (const answer of [{ ...ADMIN, already: true }, { success: true, grant: 'record' }, { success: true, grant: 'record', already: true },
            { success: true, grant: 'credential' }, { success: true, grant: 'credential', already: true }]) {
            const got = [...text(GEN.started(offer, v, msf, {})), ...text(GEN.result(offer, answer, answer.grant === 'session' ? done : v, msf, {}))];
            assert.ok(!got.some(l => REMOTE.test(l)), got.join('\n'));
        }
    });

    test(`a repeat of a step-up on ${where}: already an admin session, nothing opened`, () => {
        const v = make();
        const offer = useOffer(v);
        const done = after(v, ADMIN.session);
        const got = text(GEN.result(offer, { ...ADMIN, already: true }, done, msf, {}));
        assert.ok(got.some(l => /^\[\*\] Session \d+ is already an admin session \(root @ \S+\)$/.test(l)), got.join('\n'));
        assert.ok(!got.some(l => /session( \d+)? opened/i.test(l)), got.join('\n'));
    });
}

test('set SESSION of another machine is refused on a step-up, and run still works', async () => {
    const t = localSetup({ other: true });
    await t.enter('msfconsole -q');
    await t.enter('search');
    await t.enter('use 0');
    const number = (id) => G.numberedSessions(t.view).find(e => e.row.id === id).number;
    const own = number(t.view.hosts[0].id), theirs = number('other_pc');
    assert.notEqual(own, theirs);
    const host = G.hostDnsName(t.view, t.view.hosts[0]) || G.hostAddress(t.view, t.view.hosts[0]);
    await t.enter(`set SESSION ${theirs}`);
    assert.ok(t.lines().includes(`Session ${theirs} is on another machine. This module needs session ${own}, on ${host}.`), t.lines().join('\n'));
    assert.equal(t.r.mode.session ?? null, null);
    await t.enter(`set SESSION ${own}`);
    assert.equal(t.r.mode.session, String(own));
    await t.enter(`set SESSION ${theirs}`);
    assert.equal(t.r.mode.session, String(own), 'left as it was');
    await t.enter('run');
    assert.ok(t.lines().some(l => l.includes(`Session ${own} is now an admin session`)), t.lines().join('\n'));
});

const deferred = () => { let done; const p = new Promise(r => { done = r; }); return { p, done }; };

test('a local landing whose refetch answers late still lands, then runs the lines typed meanwhile', async () => {
    const late = deferred();
    const t = await runLocal('run', { refetch: () => late.p });
    await t.enter('id');
    assert.equal(t.r.testState().shell, null, 'waiting for the refetch');
    late.done();
    await settle(); await settle();
    assert.equal(t.r.testState().shell, 1);
    assert.ok(t.lines().some(l => l.startsWith('uid=0(root)')), t.lines().join('\n'));
});

test('a refetch later than the console waits leaves the player at msf with the line that says how', async () => {
    const real = globalThis.setTimeout;
    // Only the console's own 8 s wait is shortened
    globalThis.setTimeout = (fn, ms, ...a) => real(fn, ms === 8000 ? 1 : ms, ...a);
    try {
        const late = deferred();
        const t = await runLocal('run', { refetch: () => late.p });
        await new Promise(r => real(r, 20));
        late.done();
        await settle(); await settle();
        assert.equal(t.r.testState().shell, null);
        assert.ok(t.lines().includes('Type sessions -i 1 to use it.'), t.lines().join('\n'));
    } finally { globalThis.setTimeout = real; }
});

// The scene itself, on the test mission's kind of finding: a network service the server answers for
const serverBody = () => ({ footholds: [recordView()] });
function serverAnswers(h, body) {
    const after_ = clone(body);
    after_.footholds[0].networks[0].hosts[0].session = ADMIN.session;
    let run = false;
    window.ApiClient.networkTechnique = async () => { run = true; return clone(ADMIN); };
    window.ApiClient.network = async () => clone(run ? after_ : body);
}
const click = async (h, sel) => { h.view().container.querySelector(sel).click(); await settle(); };
const sceneType = async (h, line) => {
    const input = h.view().container.querySelector('.network-term-input');
    input.value = line;
    input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await settle(); await settle(); await settle();
};

test('a server step-up through the scene prints its admin line and lands in the session', async () => {
    const body = serverBody();
    const h = await mount(body, { params: { skin: 'cli' } });
    serverAnswers(h, body);
    for (const line of ['msfconsole -q', 'search', 'use 0', 'set SESSION 1', 'run']) await sceneType(h, line);
    const lines = h.view().getTestState().log;
    assert.ok(lines.some(l => /^\[\+\] Session 1 is now an admin session \(root @ /.test(l)), lines.join('\n'));
    assert.ok(!lines.some(l => REMOTE.test(l)), lines.join('\n'));
    assert.equal(h.view().renderer.testState().shell, 1);
    h.end();
});

/** The same mission with the finding not checked yet: as the server sends it, with no `needs` until the check. */
function uncheckedScene(h, body) {
    const calls = [];
    const now = clone(body);
    const f = now.footholds[0].networks[0].hosts[0].findings[0];
    const real = serverBody().footholds[0].networks[0].hosts[0].findings[0];
    window.ApiClient.networkConfirm = async () => { calls.push('confirm'); Object.assign(f, clone(real)); return { success: true, finding: clone(real) }; };
    window.ApiClient.networkTechnique = async () => { calls.push('technique'); now.footholds[0].networks[0].hosts[0].session = ADMIN.session; return clone(ADMIN); };
    window.ApiClient.network = async () => clone(now);
    return calls;
}
const uncheckedBody = () => {
    const body = serverBody();
    const f = body.footholds[0].networks[0].hosts[0].findings[0];
    f.status = 'unconfirmed';
    delete f.needs;
    return body;
};

const SESSION_UNSET = ['[-] Msf::OptionValidateError One or more options failed to validate: SESSION.',
    'This module runs inside a session you hold. Type sessions to list them, then set SESSION <number>.'];

test('run on an unchecked finding: when its own check shows it needs a session, it asks for SESSION and sends no attack', async () => {
    const body = uncheckedBody();
    const h = await mount(body, { params: { skin: 'cli' } });
    const calls = uncheckedScene(h, body);
    for (const line of ['msfconsole -q', 'search', 'use 0', 'run']) await sceneType(h, line);
    let lines = h.view().getTestState().log;
    assert.deepEqual(calls, ['confirm'], lines.join('\n'));
    assert.deepEqual(lines.slice(-2), SESSION_UNSET, lines.join('\n'));
    assert.ok(!lines.some(l => /did not run/.test(l)), lines.join('\n'));
    // The next run still waits for it, in the same words, and setting it lets the attack go
    await sceneType(h, 'run');
    assert.deepEqual(calls, ['confirm']);
    for (const line of ['set SESSION 1', 'run']) await sceneType(h, line);
    lines = h.view().getTestState().log;
    assert.deepEqual(calls, ['confirm', 'technique'], lines.join('\n'));
    assert.ok(lines.some(l => /^\[\+\] Session 1 is now an admin session/.test(l)), lines.join('\n'));
    h.end();
});

test('a Panels Run on the same unchecked finding checks it and goes on, as before', async () => {
    const body = uncheckedBody();
    const h = await mount(body, { params: { skin: 'panels' } });
    const calls = uncheckedScene(h, body);
    await click(h, '[data-finding="f1"] [data-action="select-finding"]');
    await click(h, '[data-technique="field_release_notes"] [data-action="select-technique"]');
    await click(h, '[data-techniques] [data-action="use"]');
    await settle(); await settle(); await settle();
    assert.deepEqual(calls, ['confirm', 'technique']);
    h.end();
});

test('a Panels win with the console left at msf says sessions -i <n>', async () => {
    const body = serverBody();
    const h = await mount(body, { params: { skin: 'cli' } });
    serverAnswers(h, body);
    await sceneType(h, 'msfconsole -q');
    await click(h, '[data-skin-switch]');
    await click(h, '[data-finding="f1"] [data-action="select-finding"]');
    await click(h, '[data-technique="field_release_notes"] [data-action="select-technique"]');
    await click(h, '[data-techniques] [data-action="use"]');
    await settle(); await settle();
    await click(h, '[data-skin-switch]');
    const lines = h.view().getTestState().log;
    assert.ok(lines.includes('Type sessions -i 1 to use it.'), lines.join('\n'));
    assert.ok(!lines.some(l => /^Type open /.test(l)), lines.join('\n'));
    h.end();
});

/** `localView` with a second PC that has a local finding of its own: the local module's path then has two targets. */
function twoTargetView() {
    const view = localView({ other: true });
    view.hosts[1].kind = 'pc';
    view.hosts[1].name = 'Other PC';
    view.hosts[1].findings = [{ id: 'other_pc.this_machine.rule', alias: 'f8', hostId: 'other_pc', service: 'this_machine', local: true,
        class: 'misconfig', status: 'confirmed', summary: 'S.', needs: [{ kind: 'session', label: 'Other PC', met: true }] }];
    return view;
}

for (const targets of [1, 2]) {
    test(`a local module with ${targets} target${targets > 1 ? 's' : ''}: SESSION is asked for, picks the machine, and unset clears it`, async () => {
        const t = localSetup({ other: true, view: targets > 1 ? twoTargetView() : undefined });
        const said = async (line) => { const before = t.lines().length; await t.enter(line); return t.lines().slice(before); };
        const chips = () => suggestions(t.view, offersOf(t.view, {}), t.r.mode).map(c => c.command);
        const number = (id) => String(G.numberedSessions(t.view).find(e => e.row.id === id).number);
        // With two targets the second PC is the one picked, so the first the module loaded is not simply kept
        const pc = targets > 1 ? 'other_pc' : t.view.hosts[0].id;
        await t.enter('msfconsole -q');
        await t.enter('search local');
        await t.enter('use 0');
        let out = await said('show options');
        assert.ok(out.some(l => /^\s*SESSION\s+yes\s/.test(l)), out.join('\n'));
        assert.ok(!out.some(l => /^\s*(RHOSTS|RPORT)\b/.test(l)), out.join('\n'));
        assert.ok(!chips().some(c => /RHOSTS/.test(c)), chips().join());
        out = await said('run');
        assert.ok(out.includes('[-] Msf::OptionValidateError One or more options failed to validate: SESSION.'), out.join('\n'));
        assert.ok(out.includes('This module runs inside a session you hold. Type sessions to list them, then set SESSION <number>.'), out.join('\n'));
        assert.ok(!out.some(l => /RHOSTS/.test(l)), out.join('\n'));
        out = await said('set RHOSTS 10.9.9.9');
        assert.ok(out.includes('This module runs inside a session, so the session picks the machine. Type sessions, then set SESSION <number>.'), out.join('\n'));
        out = await said(`set SESSION ${number(pc)}`);
        assert.deepEqual(out.slice(1), [`SESSION => ${number(pc)}`]);
        out = await said('show options');
        assert.ok(out.some(l => new RegExp(`^\\s*SESSION\\s+${number(pc)}\\s+yes\\s`).test(l)), out.join('\n'));
        out = await said('unset SESSION');
        assert.deepEqual(out.slice(1), ['Unsetting SESSION...']);
        out = await said('show options');
        assert.ok(out.some(l => /^\s*SESSION\s+yes\s/.test(l)), out.join('\n'));
        out = await said('run');
        assert.ok(out.includes('[-] Msf::OptionValidateError One or more options failed to validate: SESSION.'), out.join('\n'));
        await t.enter(`set SESSION ${number(pc)}`);
        out = await said('run');
        const host = G.hostDnsName(t.view, pc) || G.hostAddress(t.view, pc);
        assert.ok(out.some(l => l.startsWith(`[*] Running against session ${number(pc)} (`) && l.includes(`@ ${host})`)), out.join('\n'));
        assert.ok(out.some(l => l.startsWith(`[+] Session ${number(pc)} is now an admin session (`) && l.endsWith(`@ ${host})`)), out.join('\n'));
        assert.ok(!t.lines().some(l => /failed to validate: RHOSTS|Type set RHOSTS/.test(l)), t.lines().join("\n"));
    });
}

test('a shared local path refuses a session on a machine it has nothing for, in plain words', async () => {
    const view = twoTargetView();
    view.hosts[1].findings = [];
    view.hosts.push({ id: 'third_pc', kind: 'pc', name: 'Third PC', scanned: true, address: '10.9.9.10', services: [],
        session: { username: 'lee', displayName: 'Lee' },
        findings: [{ id: 'third_pc.this_machine.rule', alias: 'f7', hostId: 'third_pc', service: 'this_machine', local: true, class: 'misconfig',
            status: 'confirmed', summary: 'S.', needs: [{ kind: 'session', label: 'Third PC', met: true }] }] });
    const t = localSetup({ view });
    for (const line of ['msfconsole -q', 'search local', 'use 0']) await t.enter(line);
    const other = G.numberedSessions(t.view).find(e => e.row.id === 'other_pc');
    const host = G.hostDnsName(t.view, other.row) || G.hostAddress(t.view, other.row);
    await t.enter(`set SESSION ${other.number}`);
    assert.ok(t.lines().includes(`Session ${other.number} is on ${host}. This module has nothing to run against there. Pick another session.`), t.lines().join('\n'));
    assert.equal(t.r.mode.session ?? null, null);
});

test('use <attack> on <alias> still runs a local attack straight away', async () => {
    const t = localSetup({ other: true, view: twoTargetView() });
    await t.enter('msfconsole -q');
    await t.enter('use local_misconfig on f8');
    assert.ok(t.lines().some(l => /is now an admin session \(.+ @ other-pc\./.test(l)), t.lines().join('\n'));
});
