// SE-A: replies.onMiss on scenarios/test_se_reactions. Each habit's reply, array lines, the
// priority order, unopened mail, ignore's silent job, the miss/landed global split and the
// ignore checklist note.
//
// Run with: node test/js/se-reactions.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
globalThis.window = { gameState: { globalVariables: {} }, addNote: () => {}, submitSECapture: () => {} };

const R = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/phish-rules.js')));
const B = await import(pathToFileURL(join(root, 'public/break_escape/js/minigames/mail-client/mail-bridge.js')));
const { evaluateMessage, dataOnlyReply, missReaction } = R;
const { performSend, dataOnlyText, ignoreNoteOf, rejudgeForChecklist } = B;

const scenario = JSON.parse(readFileSync(join(root, 'scenarios/test_se_reactions/scenario.json.erb'), 'utf8'));
const social = scenario.social;
const T = (p) => social.phishTargets.find((t) => t.id === `${p}_mail`);
const ctx = (priorFailures = 0) => ({ accounts: social.mailClient.accounts, people: social.people, templates: social.templates, priorFailures });

function mail({ sender = 'facilities', subject = 's_parking', pretext = 'pretext_doc' } = {}) {
    return {
        fromAccount: 'agency', to: 'x', subject,
        headerFrom: { name: `${sender}_full`, address: `${sender}_address` },
        templates: { from: 'from_named', greeting: 'greet_generic', pretext, ask: 'ask_fill' },
        slots: { sender_name: `${sender}_full`, sender_address: `${sender}_address`, document: 'parking_form' }
    };
}
const GOOD = () => mail();
const MISS = () => mail({ pretext: 'pretext_move' });                    // opened, pretext fails
const UNOPENED = () => mail({ sender: 'couriers', subject: 's_quick' });  // untrusted, off-topic

function send(p, m, prior = 0, timing = 'onSend') {
    window.gameState.globalVariables = {};
    const jobs = [];
    let n = 0;
    const metrics = prior ? { [`${p}_mail`]: { sent: prior, failed: prior, landed: 0, firstTryLanded: false } } : {};
    const scene = {
        social, globals: window.gameState.globalVariables, account: social.mailClient.accounts[0],
        accounts: social.mailClient.accounts, config: {}, mailState: { mailboxes: {}, metrics },
        checklistTiming: () => timing,
        scheduler: { addMessage: (mailbox) => ({ id: `m${++n}`, mailbox }), scheduleTextJob: (job) => { jobs.push(job); } }
    };
    const out = performSend(scene, { ...m, targetId: `${p}_mail` });
    return { out, jobs, scene };
}

test('the judge: good mail lands, the move pretext is an opened miss, couriers off-topic is unopened', () => {
    assert.equal(evaluateMessage(T('gus'), GOOD(), ctx()).landed, true);
    const miss = evaluateMessage(T('gus'), MISS(), ctx());
    assert.equal(miss.landed, false); assert.equal(miss.open.opened, true);
    assert.equal(evaluateMessage(T('gus'), UNOPENED(), ctx()).open.opened, false);
});

for (const [p, habit] of [['eli', 'ask'], ['fay', 'ring'], ['gus', 'question'], ['hana', 'report']]) {
    test(`${habit}: the opened miss gets the person's line and their miss global`, () => {
        const om = T(p).replies.onMiss;
        const first = Array.isArray(om.line) ? om.line[0] : om.line;
        const { out, jobs } = send(p, MISS());
        assert.equal(jobs.length, 1);
        assert.equal(jobs[0].text, first);
        assert.equal(jobs[0].missGlobal, `sr_${p}_missed`);
        assert.equal(out.missHabit, habit);
        assert.equal(out.replyScheduled, true);
        const r = evaluateMessage(T(p), MISS(), ctx());
        const d = dataOnlyReply(T(p), r);
        assert.equal(d.text, first, 'dataOnlyReply and dataOnlyText agree');
        assert.deepEqual(d.setGlobal, { [`sr_${p}_missed`]: true });
        assert.equal(d.habit, habit);
    });
}

test('ignore: no text whatever else is authored, a silent job that still carries the miss global', () => {
    const t = { ...T('dana'), replies: { ...T('dana').replies, missed: 'should not show' } };
    const r = evaluateMessage(t, MISS(), ctx());
    assert.equal(dataOnlyText(t, r, social, 'pretext_move'), '');
    assert.equal(dataOnlyReply(t, r).text, '');
    const { out, jobs } = send('dana', MISS());
    assert.equal(jobs.length, 1, 'the silent job is scheduled (HACK1 reads it by msgId)');
    assert.equal(jobs[0].text, '');
    assert.equal(jobs[0].msgId, out.record.id);
    assert.equal(jobs[0].delayMs, undefined, 'the normal reply delay');
    assert.equal(jobs[0].missGlobal, 'sr_dana_missed');
    assert.equal(out.replyScheduled, false);
    assert.equal(out.missHabit, 'ignore');
    assert.match(ignoreNoteOf(t), /^No reply from Dana Whitlock, and none is coming\. Some people never answer an odd email/);
});

test('array lines: indexed by earlier failures, holding at the last', () => {
    const lines = T('hana').replies.onMiss.line;
    for (const [prior, want] of [[0, lines[0]], [1, lines[1]], [5, lines[1]]]) {
        assert.equal(send('hana', MISS(), prior).jobs[0].text, want);
        assert.equal(dataOnlyReply(T('hana'), evaluateMessage(T('hana'), MISS(), ctx(prior)), { priorFailures: prior }).text, want);
    }
});

test('priority: byChoice missed, then the link cause, then onMiss.line, then replies.missed', () => {
    const base = T('gus');
    const r = evaluateMessage(base, MISS(), ctx());
    const withMissed = { ...base, replies: { ...base.replies, missed: 'MISSED' } };
    assert.equal(dataOnlyText(withMissed, r, social, 'pretext_move'), base.replies.onMiss.line, 'onMiss beats missed');
    const withBy = { ...withMissed, replies: { ...withMissed.replies, byChoice: { pretext_move: { missed: 'BY' } } } };
    assert.equal(dataOnlyText(withBy, r, social, 'pretext_move'), 'BY', 'byChoice beats onMiss');
    const linkMiss = { ...r, firstFail: 'linkCredible', linkCause: 'noPage' };
    const withCause = { ...withMissed, replies: { ...withMissed.replies, missNoPage: 'CAUSE' } };
    assert.equal(dataOnlyText(withCause, linkMiss, social, 'pretext_move'), 'CAUSE', 'the link cause beats onMiss');
    assert.equal(dataOnlyReply(withCause, linkMiss).text, 'CAUSE');
});

test('unopened mail: no reply, no habit, no global, as before', () => {
    const { out, jobs } = send('hana', UNOPENED());
    assert.equal(jobs.length, 0);
    assert.equal(out.missHabit, undefined);
    assert.equal(missReaction(T('hana'), out.result), null);
    const w = send('hana', UNOPENED(), 0, 'withReply');
    assert.deepEqual(w.jobs.map((j) => [j.text, j.outcomeGlobal, j.missGlobal]), [['', null, undefined]]);
});

test('a landing carries the landed global only; a miss never does', () => {
    const land = send('eli', GOOD());
    assert.equal(land.jobs[0].outcomeGlobal, 'sr_eli_landed');
    assert.equal(land.jobs[0].missGlobal, undefined);
    assert.equal(land.out.missHabit, undefined);
    assert.deepEqual(dataOnlyReply(T('eli'), land.out.result).setGlobal, { sr_eli_landed: true });
});

test('character and serverJudge targets ignore onMiss at runtime', () => {
    const r = evaluateMessage(T('gus'), MISS(), ctx());
    assert.equal(missReaction({ ...T('gus'), character: 'x' }, r), null);
    assert.equal(missReaction({ ...T('gus'), serverJudge: true }, r), null);
});

test('withReply timing: the job runs with the line and global; a rejudge after reload keeps the habit', () => {
    const { out, jobs, scene } = send('dana', MISS(), 0, 'withReply');
    assert.equal(jobs[0].missGlobal, 'sr_dana_missed');
    assert.ok(out.record.pendingMessage, 'the composed message is kept for the rejudge');
    const again = rejudgeForChecklist(scene, { ...out.record, targetId: 'dana_mail' });
    assert.equal(again.result.landed, false);
    assert.equal(again.missHabit, 'ignore');
});
