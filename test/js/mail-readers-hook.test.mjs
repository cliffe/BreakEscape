// The mail client's two calls to mail-readers.js, and the read through the real performSend:
// the same buzz and the same read whether the email landed, missed, was ignored or never opened.
//
// Run with: node test/js/mail-readers-hook.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');

const dir = mkdtempSync(join(tmpdir(), 'mail-readers-hook-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
    'systems/phish-rules.js', 'systems/global-writer.js', 'systems/captures.js', 'systems/capture-client.js', 'systems/social-influence.js', 'ui/influence-bar.js', 'systems/mail-scheduler.js',
    'systems/mail-ink.js', 'minigames/mail-client/mail-client-minigame.js', 'systems/se-lure-send-client.js', 'minigames/mail-client/mail-reader.js',
    'minigames/mail-client/mail-data.js', 'minigames/mail-client/mail-notification.js',
    'minigames/mail-client/mail-composer.js', 'minigames/mail-client/mail-bridge.js', 'minigames/landing-page-builder/landing-page-model.js',
    'systems/mail-readers.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
console.log = () => {};
console.warn = () => {};

const bridge = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-bridge.js')));
const { MailClientMinigame } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-client-minigame.js')));
const { MailScheduler } = await import(pathToFileURL(join(dir, 'systems/mail-scheduler.js')));
// The capture client sets window.submitSECapture, which mail-bridge's recordCapture now calls.
// A stub stateSync is enough for the mirror write; the same-tick sync-body test uses a fuller one.
const { installCaptureClient } = await import(pathToFileURL(join(dir, 'systems/capture-client.js')));
installCaptureClient({ registerPart: () => {}, sync: () => {} });

// A slice-shaped social block (as in social-mail-bridge.test.mjs): Hampshire, a data-only open inbox (trusts "*").
function social() {
    return {
        people: [{ id: 'hampshire', kind: 'cast', address: 'careers@ledgerwell.example', forms: { full: 'Chris Hampshire' } }],
        intelFacts: {
            hampshire_cv_backlog: { provides: [{ type: 'date', value: 'friday', label: 'Friday', kind: 'generic' }] },
            careers_attachment: { provides: [{ type: 'document', value: 'cv', label: 'my CV', kind: 'distinctive' }] }
        },
        templates: {
            from_own: { part: 'from', text: '{account_name} <{account_address}>', slots: [] },
            greet_generic: { part: 'greeting', text: 'Hello,', slots: [] },
            pretext_apply: { part: 'pretext', text: "I'm applying for the open role.", slots: [], implies: [{ type: 'document', value: 'cv' }], urgency: 'low' },
            pretext_enquiry: { part: 'pretext', text: 'I have a general enquiry.', slots: [], urgency: 'low' },
            ask_review_cv: { part: 'ask', text: 'Could you review my CV?', slots: [] }
        },
        mailClient: {
            accounts: [{ id: 'guest', address: 'guest@workstation.example', displayName: 'Operator', kind: 'given', person: null, mailbox: 'guest', spoofsFrom: true }],
            mailboxes: [{ id: 'guest' }],
            contacts: [{ id: 'hampshire', person: 'hampshire', name: 'Chris Hampshire', addresses: ['careers@ledgerwell.example'], role: 'Careers', revealedBy: 'se_intel_hampshire_careers', targetId: 'hampshire' }],
            payloadKit: [{ id: 'kit_cv', label: 'CV.docx', kind: 'document' }],
            checklistTiming: 'onSend'
        },
        phishTargets: [{
            id: 'hampshire', address: 'careers@ledgerwell.example', character: null,
            subjects: [{ id: 's_application', text: 'Application', topic: 'recruitment' }, { id: 's_hello', text: 'Hello', topic: 'general' }],
            interests: { topics: ['recruitment'] }, emailReplyDelay: 15,
            templateSets: { from: ['from_own'], greeting: ['greet_generic'], pretext: ['pretext_apply', 'pretext_enquiry'], ask: ['ask_review_cv'] },
            primedFor: { distinctiveValues: ['cv'], minDistinct: 1, expectedAttachment: 'document', trusts: ['*'] },
            requiredFactors: ['senderTrust', 'pretextRelevant', 'attachmentPlausible'],
            advisoryFactors: ['senderAuth', 'urgencyCalibrated'],
            replies: { landed: "Thanks, I'll get to this CV before Friday." },
            outcome: { setGlobal: { phish_hampshire_landed: true } }
        }]
    };
}

function message(overrides = {}) {
    return {
        fromAccount: 'guest', to: 'careers@ledgerwell.example', targetId: 'hampshire',
        subject: 's_application', headerFrom: { account: true },
        templates: { from: 'from_own', greeting: 'greet_generic', pretext: 'pretext_apply', ask: 'ask_review_cv' },
        slots: {}, attachment: 'kit_cv', attachmentKind: 'document', link: null, linkInfo: null,
        ...overrides
    };
}

let clock = 0;
function openClient(globals = {}, change = () => {}) {
    const sc = social();
    change(sc.phishTargets[0], sc);
    window.gameScenario = { social: sc };
    window.gameState = { globalVariables: { phish_hampshire_attempts: 0, phish_hampshire_landed: false, ...globals } };
    const scheduler = new MailScheduler({ now: () => clock });
    scheduler.init({ scenario: window.gameScenario, saved: null });
    const host = document.getElementById('host');
    host.textContent = '';
    const scene = new MailClientMinigame(host, {
        social: sc, mailClient: sc.mailClient, accountIds: ['guest'],
        scheduler, mailState: scheduler.state, globals: window.gameState.globalVariables
    });
    window.MinigameFramework = { currentMinigame: scene, endMinigame() {} };
    scene.init();
    scene.start();
    return { scene, scheduler, host, social: sc };
}

const { MailReaders } = await import(pathToFileURL(join(dir, 'systems/mail-readers.js')));

const linked = t => { t.inRoom = 'ann'; t.replies.missed = 'Not for me, sorry.'; };

// ── the hooks ───────────────────────────────────────────────────────────────

test('compose send hands mailReaders only the target and the message id; closing tells it', () => {
    clock = 0;
    const calls = [];
    window.mailReaders = { onSent: (...a) => calls.push(['sent', ...a]), onMailClosed: () => calls.push(['closed']) };
    try {
        const { scene, scheduler, social: sc } = openClient({}, linked);
        scene._handleComposeSend(message());
        const rec = scheduler.state.mailboxes.guest.messages.find(m => m.folder === 'sent');
        assert.equal(calls.length, 1);
        assert.equal(calls[0][0], 'sent');
        assert.equal(calls[0].length, 2);
        assert.deepEqual(Object.keys(calls[0][1]).sort(), ['msgId', 'target']);
        assert.equal(calls[0][1].msgId, rec.id);
        assert.equal(calls[0][1].target.id, sc.phishTargets[0].id);
        assert.equal(calls[0][1].target.inRoom, 'ann');
        scene.cleanup();
        assert.deepEqual(calls.at(-1), ['closed']);
    } finally { delete window.mailReaders; }
});

test('a throwing mailReaders does not stop the send', () => {
    clock = 0;
    window.mailReaders = { onSent: () => { throw new Error('x'); }, onMailClosed: () => {} };
    try {
        const { scene, scheduler, host } = openClient({}, linked);
        scene._handleComposeSend(message());
        assert.equal(scheduler.state.jobs.length, 1);
        assert.ok(host.querySelector('.mail-checklist'));
        scene.cleanup();
    } finally { delete window.mailReaders; }
});

test('a send to a contact nobody judges closes the composer and says it went; a judged one is as before', () => {
    clock = 0;
    const { scene, scheduler } = openClient();
    scene.openCompose();
    assert.equal(scene.composeOpen, true);
    scene._handleComposeSend(message({ targetId: null, to: 'nobody@ledgerwell.example' }));
    assert.equal(scheduler.state.mailboxes.guest.messages.filter(m => m.folder === 'sent').length, 1);
    assert.equal(scene.composeOpen, false);
    assert.equal(scene.noticeEl.textContent, 'Message sent.');
    scene.openCompose();
    scene._handleComposeSend(message());
    assert.equal(scene.composeOpen, true, 'the checklist sits on the open composer');
    scene.cleanup();
});

// ── the same read for every result ──────────────────────────────────────────

const OUTCOMES = {
    landed: { msg: {}, change: () => {} },
    missed: { msg: { attachment: null, attachmentKind: null }, change: () => {} },
    ignored: { msg: { attachment: null, attachmentKind: null }, change: t => { t.replies.onMiss = { habit: 'ignore' }; } },
    unopened: { msg: { subject: 's_hello' }, change: t => { t.primedFor.trusts = ['elsewhere.example']; } }
};

function play(name, timing) {
    clock = 0;
    const { msg, change } = OUTCOMES[name];
    const moments = [];
    const listeners = new Map();
    const readers = [];
    window.mailReaders = null;
    const { scene, scheduler } = openClient({}, (t, sc) => { linked(t); change(t); sc.mailClient.checklistTiming = timing; });
    const r = new MailReaders({
        scheduler, now: () => clock,
        lookup: () => ({ state: 'free', nearDesk: false, noPhone: false }),
        dispatcher: { on: (e, f) => listeners.set(e, f), off: e => listeners.delete(e) },
        phoneMoment: {
            stateOf: () => ({ state: 'free' }),
            buzz: (id, o) => moments.push({ at: clock, buzz: id, ...o }),
            start: (id, o) => { moments.push({ at: clock, start: id, ...o }); return { id }; },
            end: () => moments.push({ at: clock, end: true })
        }
    });
    window.mailReaders = r;
    try {
        scene._handleComposeSend(message(msg));
        const record = scheduler.state.mailboxes.guest.messages.find(m => m.folder === 'sent');
        const landed = record.landed;
        const jobs = scheduler.exportJobs().map(j => ({ msgId: j.msgId, remainingMs: j.remainingMs, text: j.text }));
        const D = r.waiting.get('ann').D;
        scene.cleanup();
        for (let s = 0; s < 7; s++) { clock += 1000; r.check(); scheduler.tick(); }
        const start = moments.find(m => m.start);
        assert.equal(start.owner, `mail:${record.id}`);
        const inbox = () => scheduler.state.mailboxes.guest.messages.filter(m => m.folder !== 'sent');
        assert.equal(inbox().length, 0, 'no reply before the read ends');
        listeners.get('npc_phone_moment_ended:ann')({ kind: 'read', owner: start.owner, reason: 'done' });
        scheduler.tick();
        return {
            moments: moments.map(({ owner, ...m }) => m), D, jobs, landed,
            delivered: inbox().length, left: scheduler.state.jobs.length
        };
    } finally { delete window.mailReaders; }
}

for (const timing of ['onSend', 'withReply']) {
    test(`${timing}: landed, missed, ignored and unopened look and sound the same`, () => {
        const got = Object.fromEntries(Object.keys(OUTCOMES).map(n => [n, play(n, timing)]));
        // the four really are four different results
        assert.deepEqual([got.landed.landed, got.missed.landed, got.ignored.landed, got.unopened.landed], [true, false, false, false]);
        assert.equal(got.missed.jobs[0].text, 'Not for me, sorry.');
        assert.equal(got.ignored.jobs[0].text, '', 'opened and ignored: a silent job');
        // unopened: no job at all, or a silent one in assessment timing
        assert.deepEqual(got.unopened.jobs.map(j => j.text), timing === 'withReply' ? [''] : []);

        assert.deepEqual(got.landed.moments, [
            { at: 1000, buzz: 'ann', sound: 'muffled_buzz' },
            { at: 2000, start: 'ann', kind: 'read', where: 'phone', ms: 5000, sound: null }
        ]);
        for (const n of ['missed', 'ignored', 'unopened']) {
            assert.deepEqual(got[n].moments, got.landed.moments, n);
            assert.equal(got[n].D, got.landed.D, n);
        }
        // D is the delay the real job was given
        for (const n of Object.keys(OUTCOMES)) {
            for (const j of got[n].jobs) assert.equal(j.remainingMs, got[n].D, n);
            assert.equal(got[n].left, 0, `${n}: any job completes when the read ends`);
        }
        assert.deepEqual([got.landed.delivered, got.missed.delivered, got.ignored.delivered, got.unopened.delivered], [1, 1, 0, 0]);
    });
}
