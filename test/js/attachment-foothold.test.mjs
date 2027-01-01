// Attachment foothold, client side: compromisedOf/postLureSend read the machine the server took; the
// network map tags it "Opened from your email"; the composer already offers file attachments to a
// serverJudge target and the posted send carries the kit id (the setting itself is never in the browser).
// Run with: node test/js/attachment-foothold.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { mount, loadFixture } from './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'attachment-foothold-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/phish-rules.js', 'systems/se-lure-send-client.js', 'minigames/mail-client/mail-composer.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const lure = await import(pathToFileURL(join(dir, 'systems/se-lure-send-client.js')));
const { MailComposer } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-composer.js')));

const TAKEN = { pcId: 'sam_pc', host: 'HB-DESK-01', line: 'Your attachment was opened.' };

test('compromisedOf reads a landed answer only, and bounds the shape', () => {
    assert.deepEqual(lure.compromisedOf({ landed: true, compromised: TAKEN }), { ...TAKEN, already: false });
    assert.equal(lure.compromisedOf({ landed: true, compromised: { ...TAKEN, already: true } }).already, true);
    for (const json of [null, {}, { landed: false, compromised: TAKEN }, { landed: true }, { landed: true, compromised: 'sam_pc' },
        { landed: true, compromised: { pcId: '' } }, { landed: true, compromised: { pcId: 7 } }]) {
        assert.equal(lure.compromisedOf(json), null, JSON.stringify(json));
    }
    assert.deepEqual(lure.compromisedOf({ landed: true, compromised: { pcId: 'a', host: 1, line: {}, already: 'yes' } }),
        { pcId: 'a', host: '', line: '', already: false });
});

const post = async (answer, message = { attachment: 'kit_doc' }) => {
    let sent = null;
    const out = await lure.postLureSend({ message, targetId: 'pierce' }, {
        window: { breakEscapeConfig: { apiBasePath: '/g/1', csrfToken: 't' } },
        fetch: async (url, opts) => { sent = JSON.parse(opts.body); return { ok: true, json: async () => answer }; }
    });
    return { out, sent };
};

test('compromisedOf keeps the session, the ended PCs and the capture entry the server sent', () => {
    const session = { npcId: 'sam', username: 'sam', via: 'technique' };
    const capture = { targetId: 'pierce', kind: 'foothold', host: 'HB-DESK-01', at: 5 };
    const out = lure.compromisedOf({ landed: true, compromised: { ...TAKEN, session, endedPcIds: ['a', 7, ''], capture } });
    assert.deepEqual(out.session, session);
    assert.deepEqual(out.endedPcIds, ['a']);
    assert.deepEqual(out.capture, capture);
    const bad = lure.compromisedOf({ landed: true, compromised: { ...TAKEN, session: { npcId: '' }, endedPcIds: 'a', capture: [1] } });
    assert.deepEqual(Object.keys(bad).sort(), ['already', 'host', 'line', 'pcId']);
});

test('a landed attachment records the session and capture in the page, terminal open or closed', () => {
    const src = readFileSync(join(js, 'minigames/mail-client/mail-client-minigame.js'), 'utf8');
    const method = (name) => {
        const start = src.indexOf(`\n    ${name}(`);
        const end = src.indexOf('\n    }\n', start);
        assert.ok(start > 0 && end > start, `${name} found`);
        return src.slice(start, end + 6);
    };
    const calls = [];
    const win = {
        pcSessions: { noteTechniqueSession: (...a) => calls.push(['session', ...a]) },
        mirrorSECapture: (c) => calls.push(['capture', c])
    };
    // The two real methods, run on a closed terminal (no root)
    const host = new Function('window', `return { ${method('_noteTaken')}, ${method('_onLureLanded')}, _notify() {} };`)(win);
    const session = { npcId: 'sam', via: 'technique' };
    const capture = { targetId: 'pierce', kind: 'foothold', at: 5 };
    host._onLureLanded({}, { compromised: { ...TAKEN, already: false, session, endedPcIds: ['x'], capture } });
    assert.deepEqual(calls, [['session', 'sam_pc', session, ['x'], null, false], ['capture', capture]]);
    calls.length = 0;
    host._onLureLanded({}, { compromised: { ...TAKEN, already: true } });
    host._onLureLanded({}, {});
    assert.deepEqual(calls, []);
});

test('postLureSend passes compromised through, and adds no key without it', async () => {
    const taken = await post({ success: true, landed: true, compromised: TAKEN });
    assert.deepEqual(taken.out.compromised, { ...TAKEN, already: false });
    const plain = await post({ success: true, landed: true });
    assert.equal('compromised' in plain.out, false);
});

test('the map tags a machine a landed attachment took, and only that one', async () => {
    const tags = async (mark) => {
        const view = loadFixture('technique_session');
        const walk = (n) => {
            if (!n || typeof n !== 'object') return;
            if (n.session && typeof n.session === 'object') Object.assign(n.session, mark);
            Object.values(n).forEach(walk);
        };
        walk(view);
        const h = await mount(view);
        const found = [...h.view().container.querySelectorAll('.network-access-tag[data-access="email"]')].map((e) => e.textContent);
        h.end();
        return found;
    };
    const marked = await tags({ phish: true });
    assert.ok(marked.length >= 1, 'tag drawn');
    assert.ok(marked.every((t) => t === 'Opened from your email'));
    assert.deepEqual(await tags({}), []);
    assert.deepEqual(await tags({ phish: 'true' }), []);
});

test('the composer offers file attachments to a serverJudge target and the send carries the kit id', async () => {
    const fx = JSON.parse(readFileSync(join(here, 'fixtures/social/mail/composer-scenario.json'), 'utf8'));
    const phishTargets = JSON.parse(JSON.stringify(fx.phishTargets));
    const list = Array.isArray(phishTargets) ? phishTargets : Object.values(phishTargets);
    list.find((t) => t.id === 'pierce').serverJudge = true;
    const host = document.createElement('div');
    document.body.appendChild(host);
    const guest = { id: 'guest', address: 'guest@workstation.example', displayName: 'Operator', spoofsFrom: true, person: null, mailbox: 'guest' };
    const composer = new MailComposer(host, {
        people: fx.people, templates: fx.templates, phishTargets, intelFacts: fx.intelFacts,
        payloadKit: [{ id: 'kit_doc', kind: 'document', label: 'Rota' }], landingPages: [], account: guest,
        contacts: [{ id: 'pierce', name: 'Melanie Pierce', addresses: ['m.pierce@ledgerwell.example'], targetId: 'pierce' }],
        globals: {}, pushLayer: () => () => {}, onSend: () => {}, onChange: () => {}
    });
    composer.render();
    const select = host.querySelector('select.mail-compose-attach');
    assert.ok(select, 'an Attach control is offered');
    select.value = 'kit_doc';
    select.dispatchEvent(new window.Event('change'));
    const message = composer.buildMessage();
    assert.equal(message.attachment, 'kit_doc');
    const { sent } = await post({ success: true, landed: false }, message);
    assert.equal(sent.attachment, 'kit_doc');
    assert.equal(sent.targetId, 'pierce');
});
