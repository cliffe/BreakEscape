// The mail judge (systems/phish-rules.js) on scenarios/test_phish_two_pages: a good mail to Ava
// and to Ben lands; each missing factor gives its own reply; Cara never lands; a retry after a
// miss can land. phish-rules.js has no imports, so it is imported straight from its path.
//
// Run with: node test/js/phish-two-pages-judge.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { evaluateMessage, dataOnlyReply, CANONICAL, DEFAULT_MISS_REPLIES } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/systems/phish-rules.js'))
);
const { pageBuiltForSomeoneElse, linkInfoFor, buildRecord, setBuilt } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/minigames/landing-page-builder/landing-page-model.js'))
);

// The scenario has no ERB tags, so its text is plain JSON.
const scenario = JSON.parse(readFileSync(join(root, 'scenarios/test_phish_two_pages/scenario.json.erb'), 'utf8'));
const social = scenario.social;
const target = (id) => social.phishTargets.find((t) => t.id === id);
const ctx = (priorFailures = 0) => ({
    accounts: social.mailClient.accounts,
    people: social.people,
    templates: social.templates,
    payloadKit: social.mailClient.payloadKit,
    priorFailures,
});

const AVA = target('ava_phish');
const BEN = target('ben_phish');
const CARA = target('cara_mail');

function mail({ sender, subject, doc, pretext = 'pretext_link', link, linkInfo }) {
    const m = {
        fromAccount: 'agency',
        to: 'x',
        subject,
        headerFrom: { name: `${sender}_full`, address: `${sender}_address` },
        templates: { from: 'from_named', greeting: 'greet_generic', pretext, ask: 'ask_link' },
        slots: { sender_name: `${sender}_full`, sender_address: `${sender}_address`, document: doc },
    };
    if (link) { m.link = link; m.linkInfo = linkInfo; }
    return m;
}

const AVA_LINK = { state: 'built', meetsThreshold: true, brand: 'quill_payroll', domain: 'quill-payslip.example' };
const BEN_LINK = { state: 'built', meetsThreshold: true, brand: 'harbour_it', domain: 'harbour-it-reset.example' };

const avaGood = () => mail({ sender: 'quill', subject: 's_payslip', doc: 'payslip_link', link: 'kit_ava_page', linkInfo: AVA_LINK });
const benGood = () => mail({ sender: 'harbour_it', subject: 's_reset', doc: 'reset_link', link: 'kit_ben_page', linkInfo: BEN_LINK });

function judge(t, m, prior = 0) {
    const result = evaluateMessage(t, m, ctx(prior));
    return { result, reply: dataOnlyReply(t, result) };
}

test('a good mail lands on Ava and on Ben, with their landed replies', () => {
    const a = judge(AVA, avaGood());
    assert.equal(a.result.landed, true);
    assert.equal(a.reply.text, AVA.replies.landed);
    assert.deepEqual(a.reply.setGlobal, { tp_ava_clicked: true });

    const b = judge(BEN, benGood());
    assert.equal(b.result.landed, true);
    assert.equal(b.reply.text, BEN.replies.landed);
    assert.deepEqual(b.reply.setGlobal, { tp_ben_clicked: true });
});

for (const [name, t, good, other] of [['Ava', AVA, avaGood, 'harbour_it'], ['Ben', BEN, benGood, 'quill']]) {
    test(`${name}: each missing factor gives its own reply`, () => {
        const seen = new Set();

        const wrongSender = { ...good(), headerFrom: { name: `${other}_full`, address: `${other}_address` } };
        const s = judge(t, wrongSender);
        assert.equal(s.result.landed, false);
        assert.equal(s.result.firstFail, 'senderTrust');
        assert.equal(s.reply.text, t.factorStrings.senderTrust.fail);
        seen.add(s.reply.text);

        const wrongPretext = { ...good(), templates: { ...good().templates, pretext: 'pretext_move' } };
        const p = judge(t, wrongPretext);
        assert.equal(p.result.firstFail, 'pretextRelevant');
        assert.equal(p.reply.text, t.factorStrings.pretextRelevant.fail);
        seen.add(p.reply.text);

        const noLink = good();
        delete noLink.link;
        delete noLink.linkInfo;
        const n = judge(t, noLink);
        assert.equal(n.result.firstFail, 'linkCredible');
        assert.equal(n.result.linkCause, 'noPage');
        assert.equal(n.reply.text, t.replies.missNoPage);
        seen.add(n.reply.text);

        const weakLink = good();
        weakLink.linkInfo = { ...weakLink.linkInfo, meetsThreshold: false };
        const w = judge(t, weakLink);
        assert.equal(w.result.linkCause, 'wrongAddress');
        assert.equal(w.reply.text, t.replies.missWrongAddress);
        seen.add(w.reply.text);

        const otherInfo = t === AVA ? BEN_LINK : AVA_LINK;
        const otherKit = t === AVA ? 'kit_ben_page' : 'kit_ava_page';
        const wrongService = { ...good(), link: otherKit, linkInfo: { ...otherInfo, meetsThreshold: false } };
        const ws = judge(t, wrongService);
        assert.equal(ws.result.linkCause, 'wrongService');
        assert.equal(ws.reply.text, t.replies.missWrongService);
        seen.add(ws.reply.text);

        assert.equal(seen.size, 5, 'five different misses give five different replies');
    });
}

test('Cara never lands, whoever the mail claims to be from', () => {
    for (const sender of ['quill', 'harbour_it']) {
        for (const subject of ['s_quick', 's_board']) {
            for (const doc of ['board_paper', 'payslip_link', 'reset_link']) {
                const m = mail({ sender, subject, doc, link: 'kit_ava_page', linkInfo: AVA_LINK });
                const { result, reply } = judge(CARA, m);
                assert.equal(result.landed, false, `${sender}/${subject}/${doc}`);
                assert.equal(reply.setGlobal, null);
            }
        }
    }
});

test('a retry after a miss can land', () => {
    const miss = { ...avaGood(), templates: { ...avaGood().templates, pretext: 'pretext_move' } };
    assert.equal(judge(AVA, miss).result.landed, false);
    const retry = judge(AVA, avaGood(), 1);
    assert.equal(retry.result.landed, true);
    assert.equal(retry.reply.text, AVA.replies.landed);
});

// ── a page built for somebody else (wrong-person send) ─────────────────────────

// The table shared with test/controllers/break_escape/se_phish_send_test.rb: both sides must give
// the same verdict for every row.
const WRONG_PERSON_CASES = JSON.parse(
    readFileSync(join(root, 'test/fixtures/files/phish_wrong_person/cases.json'), 'utf8')
).cases;

test('wrong-person table: the browser verdict matches the server table', () => {
    for (const row of WRONG_PERSON_CASES) {
        const record = { built: true, meetsThreshold: true, pageId: 'payroll_login', choices: { brand: 'b', domainId: 'd' } };
        if (row.recordTarget !== null) record.targetId = row.recordTarget;
        const pageDef = { id: 'payroll_login' };
        if (row.pageTargets !== null) pageDef.targets = Object.fromEntries(row.pageTargets.map((k) => [k, { linkThreshold: 70 }]));
        assert.equal(pageBuiltForSomeoneElse(record, pageDef, row.mailTarget), !row.lands, row.name);
        const info = linkInfoFor(record, pageDef, 'kit', row.mailTarget);
        assert.equal(info.meetsThreshold, row.lands, row.name);
        assert.equal(info.wrongPerson === true, !row.lands, row.name);
    }
});

test('linkInfoFor without a mail target is unchanged', () => {
    const record = { built: true, meetsThreshold: true, targetId: 'lord', pageId: 'p', choices: {} };
    const info = linkInfoFor(record, { id: 'p', targets: { lord: {} } }, 'kit');
    assert.equal(info.meetsThreshold, true);
    assert.ok(!('wrongPerson' in info));
});

const benPageForAva = () => ({ ...avaGood(), link: 'kit_ben_page', linkInfo: { ...BEN_LINK, meetsThreshold: false, wrongPerson: true } });

test("Ben's page mailed to Ava: an ordinary miss with the wrong-person reply and checklist line", () => {
    const { result, reply } = judge(AVA, benPageForAva());
    assert.equal(result.landed, false);
    assert.equal(result.firstFail, 'linkCredible');
    assert.equal(result.linkCause, 'wrongPerson', 'ranked before wrong service');
    const expected = (AVA.replies && AVA.replies.missWrongPerson) || DEFAULT_MISS_REPLIES.missWrongPerson;
    assert.equal(reply.text, expected);
    assert.equal(reply.setGlobal, null);
    const link = result.factors.find((f) => f.id === 'linkCredible');
    assert.equal(link.state, 'fail', 'the state stays fail, so the wrong-page hint still reads it');
    assert.equal(link.line, CANONICAL.linkCredible.wrongPerson.fail, 'the checklist says plainly why');
    assert.equal(link.redFlag, null, 'no look-alike-domain red flag for a page built for somebody else');
});

test('missWrongPerson: a target may override it, and the default is used otherwise', () => {
    const own = { ...AVA, replies: { ...AVA.replies, missWrongPerson: 'OWN' } };
    assert.equal(judge(own, benPageForAva()).reply.text, 'OWN');
    const none = { ...AVA, replies: { landed: 'ok' } };
    assert.equal(judge(none, benPageForAva()).reply.text, DEFAULT_MISS_REPLIES.missWrongPerson);
    // No page at all still ranks first.
    const noLink = avaGood();
    delete noLink.link;
    delete noLink.linkInfo;
    assert.equal(judge(own, noLink).result.linkCause, 'noPage');
});

// ── the mail bridge: no capture, no note, no victim outcome from a wrong-person send ──

const notes = [];
const captures = [];
globalThis.window = {
    gameState: { globalVariables: {} },
    addNote: (...args) => { notes.push(args); },
    submitSECapture: (input) => { captures.push(input); },
};
const { performSend } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/minigames/mail-client/mail-bridge.js'))
);

function bridgeScene(pages) {
    const globals = window.gameState.globalVariables;
    for (const k of Object.keys(globals)) delete globals[k];
    globals.se_landing_pages = pages;
    const jobs = [];
    let n = 0;
    const scene = {
        social,
        globals,
        account: social.mailClient.accounts[0],
        accounts: social.mailClient.accounts,
        config: { payloadKit: social.mailClient.payloadKit },
        mailState: { mailboxes: {}, metrics: {} },
        scheduler: {
            addMessage: (mailbox) => ({ id: `m${++n}`, mailbox }),
            scheduleTextJob: (job) => { jobs.push(job); },
        },
    };
    return { scene, jobs, globals };
}

function builtPage(pageId, targetId) {
    return setBuilt(buildRecord({ pageId, targetId, choices: {}, credibility: 90, gatesPassed: true, meetsThreshold: true }), true);
}

test("the bridge: Ben's page mailed to Ava records no capture, no note and no victim change", () => {
    notes.length = 0;
    captures.length = 0;
    const benRec = builtPage('ben_it_page', 'ben_phish');
    const { scene, jobs, globals } = bridgeScene({ ben_it_page: benRec });
    const m = { ...avaGood(), targetId: 'ava_phish', link: 'kit_ben_page' };
    delete m.linkInfo;
    const out = performSend(scene, m);
    assert.equal(out.result.landed, false);
    assert.equal(out.result.firstFail, 'linkCredible', 'only the link fails');
    assert.equal(out.result.linkCause, 'wrongPerson');
    assert.equal(m.linkInfo.wrongPerson, true, 'the bridge marks the link');
    assert.equal(captures.length, 0, 'no capture');
    assert.equal(notes.length, 0, 'no note');
    assert.equal(globals.se_landing_pages.ben_it_page, benRec, 'no victim outcome written');
    if (!AVA.character) {
        const expected = (AVA.replies && AVA.replies.missWrongPerson) || DEFAULT_MISS_REPLIES.missWrongPerson;
        assert.equal(jobs.length, 1, 'one reply is scheduled');
        assert.equal(jobs[0].text, expected);
    }
});

test("the bridge: Ava's own page then lands and records her capture", () => {
    notes.length = 0;
    captures.length = 0;
    const { scene } = bridgeScene({
        ben_it_page: builtPage('ben_it_page', 'ben_phish'),
        ava_pay_page: builtPage('ava_pay_page', 'ava_phish'),
    });
    const m = { ...avaGood(), targetId: 'ava_phish', link: 'kit_ava_page' };
    delete m.linkInfo;
    const out = performSend(scene, m);
    assert.equal(out.result.landed, true, `first fail: ${out.result.firstFail}, open: ${JSON.stringify(out.result.open)}`);
    assert.equal(captures.length, 1, 'her capture is recorded');
    assert.equal(captures[0].targetId, 'ava_phish');
});

test('a page built for somebody else misses even a target that does not ask for the link check', () => {
    const { expectedLink, ...rest } = AVA;
    const lax = { ...rest, requiredFactors: (AVA.requiredFactors || []).filter((f) => f !== 'linkCredible'),
        advisoryFactors: (AVA.advisoryFactors || []).filter((f) => f !== 'linkCredible') };
    const { result, reply } = judge(lax, benPageForAva());
    assert.equal(result.landed, false);
    assert.equal(result.firstFail, 'linkCredible');
    assert.equal(result.linkCause, 'wrongPerson');
    assert.equal(reply.text, (AVA.replies && AVA.replies.missWrongPerson) || DEFAULT_MISS_REPLIES.missWrongPerson);
    assert.equal(reply.setGlobal, null);

    // Without the wrong-person mark the same weak link does not gate this target.
    const weak = benPageForAva();
    weak.linkInfo = { ...BEN_LINK, meetsThreshold: false };
    assert.equal(judge(lax, weak).result.landed, true);
    const noLink = avaGood();
    delete noLink.link;
    delete noLink.linkInfo;
    assert.equal(judge(lax, noLink).result.landed, true);
});
