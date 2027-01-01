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
const { evaluateMessage, dataOnlyReply } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/systems/phish-rules.js'))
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
