// Helpdesk client (ops layer S8b unit 08). The real helpdesk-client.js, no DOM. Every server
// answer comes from the shared fixture. Run with: node test/js/helpdesk-client.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { answer, answerWith } from './helpers/helpdesk-answers.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const H = await import(pathToFileURL(join(here, '../../public/break_escape/js/systems/helpdesk-client.js')).href);

// The refused answer from the shared file, with the tries left changed (a vary path of the entry).
function refusedWith(tries) { return answerWith('helpdesk.refused', { 'body.triesLeft': tries }).body; }

function setup(name, patch) {
    const a = patch ? answerWith(name, patch) : answer(name);
    const calls = [];
    const events = [];
    const globals = [];
    const granted = [];
    H.reset();
    H.configure({
        request: async (path, payload) => {
            calls.push({ path, payload });
            if (a.status >= 200 && a.status < 300) return a.body;
            throw Object.assign(new Error('x'), { status: a.status, body: a.body });
        },
        emit: (n, d) => events.push({ n, d }),
        setGlobal: (n, v) => globals.push({ n, v }),
        onGranted: (b) => granted.push(b)
    });
    return { calls, events, globals, granted };
}
const ask = { deskId: 'it_desk', username: 'v.dunne', what: 'password', answers: { staff_no: '1' } };

for (const [name, want] of [
    ['helpdesk.granted_password', 'granted'], ['helpdesk.granted_mfa', 'granted'],
    ['helpdesk.refused', 'refused'], ['helpdesk.refused_last', 'refused'],
    ['helpdesk.blocked', 'blocked'], ['helpdesk.unavailable', 'unavailable'],
    ['helpdesk.not_found', 'error'], ['helpdesk.bad_request', 'error']
]) {
    test(`${name} gives ${want}, the global and both events`, async () => {
        const s = setup(name);
        const out = await H.send(ask);
        assert.equal(out.result, want);
        assert.deepEqual(out.body, answer(name).body);
        assert.deepEqual(s.globals, [{ n: 'helpdesk_it_desk_result', v: want }]);
        const detail = { deskId: 'it_desk', result: want };
        if (want === 'granted') detail.what = answer(name).body.what; // which reset it was
        assert.deepEqual(s.events, [
            { n: 'helpdesk_answered', d: detail },
            { n: 'helpdesk_answered:it_desk', d: detail }
        ]);
        assert.equal(s.granted.length, want === 'granted' ? 1 : 0);
    });
}

test('a refusal that burns the desk mirrors the server globals; a refusal without them writes only the result', async () => {
    const globals = [];
    const refuse = (body) => async () => { throw Object.assign(new Error('x'), { status: 422, body }); };
    H.reset();
    H.configure({ request: refuse({ ...answer('helpdesk.refused_last').body, globals: { it_desk_burned: true } }),
                  emit() {}, setGlobal: (n, v) => globals.push({ n, v }), onGranted() {} });
    assert.equal((await H.send(ask)).result, 'refused');
    assert.deepEqual(globals, [{ n: 'it_desk_burned', v: true }, { n: 'helpdesk_it_desk_result', v: 'refused' }]);
    globals.length = 0;
    H.configure({ request: refuse(refusedWith(1)), emit() {}, setGlobal: (n, v) => globals.push({ n, v }) });
    await H.send(ask);
    assert.deepEqual(globals, [{ n: 'helpdesk_it_desk_result', v: 'refused' }]);
});

test('the burn global is mirrored before helpdesk_answered fires, so a listener reads it as true', async () => {
    const store = {};
    const seen = [];
    H.reset();
    H.configure({
        request: async () => { throw Object.assign(new Error('x'), { status: 422, body: { ...answer('helpdesk.refused_last').body, globals: { it_desk_burned: true } } }); },
        emit: (n) => { if (n === 'helpdesk_answered' || n === 'helpdesk_answered:it_desk') seen.push({ n, burned: store.it_desk_burned }); },
        setGlobal: (n, v) => { store[n] = v; },
        onGranted() {}
    });
    assert.equal((await H.send(ask)).result, 'refused');
    assert.deepEqual(seen, [{ n: 'helpdesk_answered', burned: true }, { n: 'helpdesk_answered:it_desk', burned: true }]);
});

test('a network failure and an unreadable answer are errors', async () => {
    H.reset();
    H.configure({ request: async () => { throw new Error('down'); }, emit() {}, setGlobal() {} });
    assert.equal((await H.send(ask)).result, 'error');
    H.configure({ request: async () => 'not an object', emit() {}, setGlobal() {} });
    assert.equal((await H.send(ask)).result, 'error');
});

test('the password is in no global, event or module state', async () => {
    const s = setup('helpdesk.granted_password');
    const pw = answer('helpdesk.granted_password').body.password;
    await H.send(ask);
    assert.ok(!JSON.stringify(s.globals).includes(pw));
    assert.ok(!JSON.stringify(s.events).includes(pw));
    assert.equal(s.granted[0].password, pw); // only the grant hook sees it
    const mod = await import(pathToFileURL(join(here, '../../public/break_escape/js/systems/helpdesk-client.js')).href);
    assert.ok(!JSON.stringify(Object.entries(mod).map(([k, v]) => (typeof v === 'function' ? k : v))).includes(pw));
});

test('pcId is sent when given and omitted when not', async () => {
    let s = setup('helpdesk.refused');
    await H.send({ ...ask, pcId: 'front_pc' });
    assert.equal(s.calls[0].path, 'helpdesk/request');
    assert.deepEqual(s.calls[0].payload, { desk_id: 'it_desk', username: 'v.dunne', what: 'password', answers: { staff_no: '1' }, pc_id: 'front_pc' });
    s = setup('helpdesk.refused');
    await H.send(ask);
    assert.ok(!('pc_id' in s.calls[0].payload));
});

test('the default onGranted refreshes the keyring and reseeds lockouts, only on a grant', async () => {
    const a = answerWith('helpdesk.granted_password', { 'body.lockoutPcIds': ['vault_pc', 'ops_pc'] });
    const refused = answer('helpdesk.refused');
    let mode = a;
    const seeded = [];
    let refreshed = 0;
    globalThis.window = { keyring: { refresh() { refreshed++; } }, npcReports: { seedLockouts(l) { seeded.push(l); } } };
    try {
        H.reset();
        H.configure({
            request: async () => { if (mode.status === 200) return mode.body; throw Object.assign(new Error('x'), { status: mode.status, body: mode.body }); },
            emit() {}, setGlobal() {}
        });
        await H.send(ask);
        assert.equal(refreshed, 1);
        assert.deepEqual(seeded, [['vault_pc', 'ops_pc']]);
        mode = refused;
        await H.send(ask);
        assert.equal(refreshed, 1);
        assert.equal(seeded.length, 1);
    } finally { delete globalThis.window; }
});

test('formFor reads the bootstrap forms, from configure or window', async () => {
    const forms = answer('bootstrap.helpdesk_forms').body;
    H.reset();
    H.configure({ forms });
    const f = H.formFor('it_desk');
    assert.deepEqual(f, forms.it_desk);
    assert.equal(H.formFor('nope'), null);
    assert.equal(H.formFor('__proto__'), null);
    H.reset();
    assert.equal(H.formFor('it_desk'), null);
    globalThis.window = { gameScenario: { helpdeskForms: forms } };
    try { assert.deepEqual(H.formFor('it_desk'), forms.it_desk); } finally { delete globalThis.window; }
});

const LINE = "One more wrong answer and I'll have to flag this account.";

test('a refusal with one try left shows the desk line as a bark from the desk NPC, over the form', async () => {
    const forms = { it_desk: { npc: 'ria', resets: ['password'], questionLabels: {} } };
    const barks = [];
    globalThis.window = {
        barkSystem: { showBark: (p) => barks.push(p) },
        npcManager: { getNPC: (id) => (id === 'ria' ? { id: 'ria', displayName: 'Ria Desk', npcType: 'person', voice: { name: 'x' } } : null) }
    };
    try {
        H.reset();
        H.configure({
            forms,
            request: async () => { throw Object.assign(new Error('x'), { status: 422, body: { ...refusedWith(1), warning: LINE } }); },
            emit() {}, setGlobal() {}
        });
        const out = await H.send(ask);
        assert.equal(out.result, 'refused');
        assert.equal(barks.length, 1);
        assert.equal(barks[0].npcId, 'ria');
        assert.equal(barks[0].message, LINE);
        assert.equal(barks[0].useTTS, true);
        assert.equal(barks[0].overMinigame, true);
    } finally { delete globalThis.window; }
});

test('no warning in the answer, a non-string one, or a granted answer: no bark and no error', async () => {
    const barks = [];
    globalThis.window = { barkSystem: { showBark: (p) => barks.push(p) }, npcManager: { getNPC: () => ({ id: 'ria' }) } };
    try {
        for (const [status, body] of [[422, refusedWith(1)], [422, { ...refusedWith(1), warning: { x: 1 } }], [422, { ...answer('helpdesk.refused').body, warning: '' }]]) {
            H.reset();
            H.configure({ forms: { it_desk: { npc: 'ria', resets: ['password'], questionLabels: {} } },
                          request: async () => { throw Object.assign(new Error('x'), { status, body }); }, emit() {}, setGlobal() {} });
            await H.send(ask);
        }
        assert.deepEqual(barks, []);
    } finally { delete globalThis.window; }
});

test('an onWarning hook replaces the default bark and receives the desk id and the line', async () => {
    const seen = [];
    H.reset();
    H.configure({
        request: async () => { throw Object.assign(new Error('x'), { status: 422, body: { ...refusedWith(1), warning: LINE } }); },
        emit() {}, setGlobal() {}, onWarning: (d, t) => seen.push([d, t])
    });
    await H.send(ask);
    assert.deepEqual(seen, [['it_desk', LINE]]);
});

// --- triesLeftGlobal (opt-in desk key): the refusal's triesLeft goes into a story global ---------

function triesSetup(forms, status, body) {
    const globals = [];
    const order = [];
    H.reset();
    H.configure({
        forms,
        request: async () => {
            if (status === 200) return body;
            throw Object.assign(new Error('x'), { status, body });
        },
        emit: (n) => order.push(`event:${n}`),
        setGlobal: (n, v) => { globals.push({ n, v }); order.push(`global:${n}`); },
        onGranted() {}
    });
    return { globals, order };
}
const triesForms = { it_desk: { npc: 'ria', resets: ['password'], questionLabels: {}, triesLeftGlobal: 'ria_tries_left' } };

test('triesLeftGlobal: a refusal writes the server triesLeft into it, before the result global and the events', async () => {
    const s = triesSetup(triesForms, 422, refusedWith(2));
    assert.equal((await H.send(ask)).result, 'refused');
    assert.deepEqual(s.globals, [{ n: 'ria_tries_left', v: 2 }, { n: 'helpdesk_it_desk_result', v: 'refused' }]);
    assert.deepEqual(s.order, ['global:ria_tries_left', 'global:helpdesk_it_desk_result',
        'event:helpdesk_answered', 'event:helpdesk_answered:it_desk']);
});

test('triesLeftGlobal: the last refusal writes 0, after the burn globals and before the result', async () => {
    const s = triesSetup(triesForms, 422, { ...answer('helpdesk.refused_last').body, globals: { it_desk_burned: true } });
    await H.send(ask);
    assert.deepEqual(s.globals, [
        { n: 'it_desk_burned', v: true },
        { n: 'ria_tries_left', v: answer('helpdesk.refused_last').body.triesLeft },
        { n: 'helpdesk_it_desk_result', v: 'refused' }
    ]);
});

test('triesLeftGlobal: not written on a grant, a block or an unavailable answer', async () => {
    for (const name of ['helpdesk.granted_password', 'helpdesk.blocked', 'helpdesk.unavailable']) {
        const a = answer(name);
        const s = triesSetup(triesForms, a.status, a.body);
        await H.send(ask);
        assert.ok(!s.globals.some(g => g.n === 'ria_tries_left'), `${name} wrote the tries global`);
    }
});

test('triesLeftGlobal: a cancelled form sends nothing, so nothing is written', async () => {
    // Cancelling closes the form without calling send: no request, no global
    const s = triesSetup(triesForms, 422, refusedWith(2));
    assert.deepEqual(s.globals, []);
});

test('triesLeftGlobal: a refusal with no whole-number triesLeft writes nothing', async () => {
    for (const triesLeft of [undefined, '2', 1.5, null]) {
        const body = { ...answer('helpdesk.refused').body, triesLeft };
        const s = triesSetup(triesForms, 422, body);
        await H.send(ask);
        assert.deepEqual(s.globals, [{ n: 'helpdesk_it_desk_result', v: 'refused' }]);
    }
});

test('a desk without triesLeftGlobal is unchanged: only the result global, and formFor has no such key', async () => {
    const plain = { it_desk: { npc: 'ria', resets: ['password'], questionLabels: {} } };
    const s = triesSetup(plain, 422, refusedWith(2));
    await H.send(ask);
    assert.deepEqual(s.globals, [{ n: 'helpdesk_it_desk_result', v: 'refused' }]);
    assert.ok(!('triesLeftGlobal' in H.formFor('it_desk')));
    triesSetup(triesForms, 422, refusedWith(2));
    assert.equal(H.formFor('it_desk').triesLeftGlobal, 'ria_tries_left');
    triesSetup({ it_desk: { ...triesForms.it_desk, triesLeftGlobal: 7 } }, 422, refusedWith(2));
    assert.ok(!('triesLeftGlobal' in H.formFor('it_desk')));
});
