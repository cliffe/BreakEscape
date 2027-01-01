// SE-A: a phishTargets entry with no replies.onMiss must behave byte-identically to before the
// miss-reaction change. The baseline (test/fixtures/se_reactions_baseline.json) was written from
// the engine as it stood on 1102060452, before onMiss existed, with:
//   node test/js/se-reactions-unchanged.test.mjs --write
// Each case records evaluateMessage's result, dataOnlyReply, dataOnlyText and what performSend
// scheduled (both checklist timings), on scenarios/test_phish_two_pages' targets: a landed send,
// an opened miss, an unopened send, each link cause, replies.missed, byChoice and a repeat miss.
//
// Run with: node test/js/se-reactions-unchanged.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const FIXTURE = join(root, 'test/fixtures/se_reactions_baseline.json');

globalThis.window = { gameState: { globalVariables: {} }, addNote: () => {}, submitSECapture: () => {} };

const { evaluateMessage, dataOnlyReply } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/systems/phish-rules.js')));
const { performSend, dataOnlyText } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/minigames/mail-client/mail-bridge.js')));

const { MailReaders } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/systems/mail-readers.js')));

const scenario = JSON.parse(readFileSync(join(root, 'scenarios/test_phish_two_pages/scenario.json.erb'), 'utf8'));
const social = scenario.social;
const target = (id) => social.phishTargets.find((t) => t.id === id);
const ctx = (priorFailures = 0) => ({
    accounts: social.mailClient.accounts, people: social.people, templates: social.templates,
    payloadKit: social.mailClient.payloadKit, priorFailures
});

// A link id that is not in the payload kit, so performSend keeps the linkInfo given here.
const LINK = 'kit_fixed_info';
function mail({ sender, subject, doc, pretext = 'pretext_link', linkInfo = null }) {
    const m = {
        fromAccount: 'agency', to: 'x', subject,
        headerFrom: { name: `${sender}_full`, address: `${sender}_address` },
        templates: { from: 'from_named', greeting: 'greet_generic', pretext, ask: 'ask_link' },
        slots: { sender_name: `${sender}_full`, sender_address: `${sender}_address`, document: doc }
    };
    if (linkInfo) { m.link = LINK; m.linkInfo = linkInfo; }
    return m;
}
const AVA_OK = { state: 'built', meetsThreshold: true, brand: 'quill_payroll', domain: 'quill-payslip.example' };
const avaGood = (extra = {}) => mail({ sender: 'quill', subject: 's_payslip', doc: 'payslip_link', linkInfo: AVA_OK, ...extra });

const byChoiceAva = () => ({ ...target('ava_phish'), replies: { ...target('ava_phish').replies, byChoice: { pretext_link: { missed: 'BC missed', landed: 'BC landed' }, pretext_move: 'BC plain' } } });
const missedAva = () => ({ ...target('ava_phish'), replies: { landed: 'L', missed: 'Ava: not for me.' } });

export const CASES = [
    ['ava landed', () => target('ava_phish'), () => avaGood(), 0],
    ['ava opened miss: sender', () => target('ava_phish'), () => avaGood({ sender: 'harbour_it' }), 0],
    ['ava opened miss: pretext', () => target('ava_phish'), () => avaGood({ pretext: 'pretext_move' }), 0],
    ['ava unopened', () => target('ava_phish'), () => avaGood({ sender: 'harbour_it', subject: 's_quick' }), 0],
    ['ava link noPage', () => target('ava_phish'), () => mail({ sender: 'quill', subject: 's_payslip', doc: 'payslip_link' }), 0],
    ['ava link wrongPerson', () => target('ava_phish'), () => avaGood({ linkInfo: { ...AVA_OK, wrongPerson: true, meetsThreshold: false } }), 0],
    ['ava link wrongService', () => target('ava_phish'), () => avaGood({ linkInfo: { state: 'built', meetsThreshold: false, brand: 'harbour_it', domain: 'harbour-it-reset.example' } }), 0],
    ['ava link wrongAddress', () => target('ava_phish'), () => avaGood({ linkInfo: { ...AVA_OK, meetsThreshold: false } }), 0],
    ['ava repeat miss', () => target('ava_phish'), () => avaGood({ sender: 'harbour_it' }), 2],
    ['cara missed reply', () => target('cara_mail'), () => mail({ sender: 'quill', subject: 's_board', doc: 'board_paper' }), 0],
    ['cara unopened', () => target('cara_mail'), () => mail({ sender: 'quill', subject: 's_quick', doc: 'board_paper' }), 0],
    ['ava replies.missed', missedAva, () => avaGood({ sender: 'harbour_it' }), 0],
    ['ava byChoice missed', byChoiceAva, () => avaGood({ sender: 'harbour_it' }), 0],
    ['ava byChoice landed', byChoiceAva, () => avaGood(), 0],
    ['ava byChoice plain miss', byChoiceAva, () => avaGood({ pretext: 'pretext_move' }), 0]
];

function sendThrough(t, m, prior, timing) {
    window.gameState.globalVariables = {};
    const jobs = [];
    let n = 0;
    const metrics = prior ? { [t.id]: { sent: prior, failed: prior, landed: 0, firstTryLanded: false } } : {};
    const scene = {
        social: { ...social, phishTargets: social.phishTargets.map((x) => (x.id === t.id ? t : x)) },
        globals: window.gameState.globalVariables,
        account: social.mailClient.accounts[0], accounts: social.mailClient.accounts,
        config: { payloadKit: social.mailClient.payloadKit },
        mailState: { mailboxes: {}, metrics },
        checklistTiming: () => timing,
        scheduler: { addMessage: (mailbox) => ({ id: `m${++n}`, mailbox }), scheduleTextJob: (job) => { jobs.push(job); } }
    };
    const out = performSend(scene, { ...m, targetId: t.id });
    return { jobs, replyScheduled: out.replyScheduled, gameResult: out.gameResult };
}

function snapshot() {
    const out = {};
    for (const [name, tf, mf, prior] of CASES) {
        const t = tf();
        const result = evaluateMessage(t, mf(), ctx(prior));
        out[name] = JSON.parse(JSON.stringify({
            result,
            dataOnlyReply: dataOnlyReply(t, result),
            dataOnlyText: dataOnlyText(t, result, social, mf().templates.pretext),
            onSend: sendThrough(t, mf(), prior, 'onSend'),
            withReply: sendThrough(t, mf(), prior, 'withReply')
        }));
    }
    return out;
}

if (process.argv.includes('--write')) {
    writeFileSync(FIXTURE, JSON.stringify(snapshot(), null, 1) + '\n');
    console.log('wrote', FIXTURE);
} else {
    const base = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    const now = snapshot();
    test('the baseline covers every case', () => assert.deepEqual(Object.keys(base).sort(), CASES.map((c) => c[0]).sort()));
    for (const [name] of CASES) {
        test(`no onMiss, unchanged: ${name}`, () => assert.deepEqual(now[name], base[name]));
    }

    // Mail readers: linking a person (inRoom) changes no job, and without the link the
    // shared phone moment is never called.
    for (const [name, tf, mf, prior] of CASES) {
        test(`inRoom changes no job: ${name}`, () => {
            const t = { ...tf(), inRoom: 'someone' };
            for (const timing of ['onSend', 'withReply']) {
                const key = timing === 'onSend' ? 'onSend' : 'withReply';
                assert.deepEqual(JSON.parse(JSON.stringify(sendThrough(t, mf(), prior, timing))), base[name][key]);
            }
        });
    }
    test('no inRoom: the phone moment is never called', () => {
        const calls = [];
        const called = (what) => () => { calls.push(what); return { state: 'free' }; };
        let clock = 0;
        const readers = new MailReaders({
            scheduler: { replyDelayMs: called('delay'), hastenReplies: called('hasten') },
            phoneMoment: { stateOf: called('stateOf'), buzz: called('buzz'), start: called('start'), end: called('end') },
            lookup: called('lookup'), now: () => clock
        });
        for (const [, tf] of CASES) readers.onSent({ target: tf(), msgId: 'm1' });
        readers.onMailClosed();
        for (let i = 0; i < 30; i++) { clock += 1000; readers.check(); }
        assert.deepEqual(calls, []);
    });
}
