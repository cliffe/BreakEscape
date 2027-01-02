// The mail judge (systems/phish-rules.js) on Innsmouth (scenarios/eh02_low_season), modelled on
// phish-two-pages-judge.test.mjs: a good mail to Samira and to Grace lands; each kind of miss gives
// its own reply; Colin never lands; a retry after a miss lands. The mission is ERB, so it is
// rendered through the same Ruby binding the server uses.
//
// Run with: node test/js/eh02-mail-judge.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const { evaluateMessage, dataOnlyReply } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/systems/phish-rules.js'))
);

const rendered = execFileSync('ruby', [
    '-I', join(root, 'lib'),
    '-e', "require 'break_escape/scenario_binding'; print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))",
    join(root, 'scenarios/eh02_low_season/scenario.json.erb'),
], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const social = JSON.parse(rendered).social;
const target = (id) => social.phishTargets.find((t) => t.id === id);
const ctx = (priorFailures = 0) => ({
    accounts: social.mailClient.accounts,
    people: social.people,
    templates: social.templates,
    payloadKit: social.mailClient.payloadKit,
    priorFailures,
});

const SAMIRA = target('samira_mail_phish');
const GRACE = target('grace_laptop_phish');
const COLIN = target('colin_mail');

function mail({ sender, subject, doc, pretext = 'pre_change', link, linkInfo }) {
    const m = {
        fromAccount: 'agency',
        to: 'x',
        subject,
        headerFrom: { name: `${sender}_full`, address: `${sender}_address` },
        templates: { from: 'from_named', greeting: 'greet_hello', pretext, ask: 'ask_signin' },
        slots: { sender_name: `${sender}_full`, sender_address: `${sender}_address`, document: doc },
    };
    if (link) { m.link = link; m.linkInfo = linkInfo; }
    return m;
}

const SAMIRA_LINK = { state: 'built', meetsThreshold: true, brand: 'quayside', domain: 'quayside-mail.example' };
const GRACE_LINK = { state: 'built', meetsThreshold: true, brand: 'esg_portal', domain: 'estuary-science.example' };

const samiraGood = () => mail({ sender: 'pennine', subject: 's_coach', doc: 'thursday_times', link: 'kit_samira_page', linkInfo: SAMIRA_LINK });
const graceGood = () => mail({ sender: 'kendal', subject: 's_booking', doc: 'spectrometer_booking', link: 'kit_grace_page', linkInfo: GRACE_LINK });

function judge(t, m, prior = 0) {
    const result = evaluateMessage(t, m, ctx(prior));
    return { result, reply: dataOnlyReply(t, result) };
}

test('the three targets are in the mission', () => {
    assert.ok(SAMIRA && GRACE && COLIN, 'Samira, Grace and Colin are mail targets');
});

test('a good mail lands on Samira and on Grace, with their landed replies', () => {
    const s = judge(SAMIRA, samiraGood());
    assert.equal(s.result.landed, true, `Samira: first fail ${s.result.firstFail}`);
    assert.equal(s.reply.text, SAMIRA.replies.landed);
    assert.deepEqual(s.reply.setGlobal, { v_phish_samira_landed: true });

    const g = judge(GRACE, graceGood());
    assert.equal(g.result.landed, true, `Grace: first fail ${g.result.firstFail}`);
    assert.equal(g.reply.text, GRACE.replies.landed);
    assert.deepEqual(g.reply.setGlobal, { v_phish_grace_landed: true });
});

for (const [name, t, good, otherSender, otherKit, otherInfo] of [
    ['Samira', SAMIRA, samiraGood, 'kendal', 'kit_grace_page', GRACE_LINK],
    ['Grace', GRACE, graceGood, 'pennine', 'kit_samira_page', SAMIRA_LINK],
]) {
    test(`${name}: each kind of miss gives its own reply`, () => {
        const seen = new Set();
        const add = (text) => { assert.ok(text, 'a reply is given'); seen.add(text); };

        const s = judge(t, { ...good(), headerFrom: { name: `${otherSender}_full`, address: `${otherSender}_address` } });
        assert.equal(s.result.landed, false);
        assert.equal(s.result.firstFail, 'senderTrust');
        assert.equal(s.reply.text, t.factorStrings.senderTrust.fail);
        add(s.reply.text);

        const p = judge(t, { ...good(), templates: { ...good().templates, pretext: 'pre_prize' } });
        assert.equal(p.result.landed, false);
        assert.equal(p.result.firstFail, 'pretextRelevant');
        assert.equal(p.reply.text, t.factorStrings.pretextRelevant.fail);
        add(p.reply.text);

        const noLink = good();
        delete noLink.link;
        delete noLink.linkInfo;
        const n = judge(t, noLink);
        assert.equal(n.result.linkCause, 'noPage');
        assert.equal(n.reply.text, t.replies.missNoPage);
        add(n.reply.text);

        const weak = good();
        weak.linkInfo = { ...weak.linkInfo, meetsThreshold: false };
        const w = judge(t, weak);
        assert.equal(w.result.linkCause, 'wrongAddress');
        assert.equal(w.reply.text, t.replies.missWrongAddress);
        add(w.reply.text);

        const ws = judge(t, { ...good(), link: otherKit, linkInfo: { ...otherInfo, meetsThreshold: false } });
        assert.equal(ws.result.linkCause, 'wrongService');
        assert.equal(ws.reply.text, t.replies.missWrongService);
        add(ws.reply.text);

        const wp = judge(t, { ...good(), link: otherKit, linkInfo: { ...otherInfo, meetsThreshold: false, wrongPerson: true } });
        assert.equal(wp.result.linkCause, 'wrongPerson');
        assert.equal(wp.reply.text, t.replies.missWrongPerson);
        add(wp.reply.text);

        assert.equal(seen.size, 6, 'six different misses give six different replies');
        assert.ok(!seen.has(t.replies.landed), 'no miss uses the landed reply');
    });
}

test('Colin never lands, whoever the mail claims to be from', () => {
    // He trusts only the harbourmaster, and no note gives that sender, so the compose menus never offer it.
    const offered = Object.values(social.intelFacts).flatMap((f) => (f.provides || []).map((p) => p.value));
    for (const value of ['harbourmaster_full', 'harbourmaster_address']) {
        assert.ok(!offered.includes(value), 'no note gives the sender Colin trusts');
    }
    for (const sender of ['pennine', 'kendal']) {
        for (const subject of ['s_match', 's_quick']) {
            for (const doc of ['sunday_match', 'thursday_times', 'spectrometer_booking']) {
                for (const [link, linkInfo] of [[null, null], ['kit_samira_page', SAMIRA_LINK], ['kit_grace_page', GRACE_LINK]]) {
                    const m = mail({ sender, subject, doc, link, linkInfo });
                    const { result, reply } = judge(COLIN, m);
                    assert.equal(result.landed, false, `${sender}/${subject}/${doc}/${link}`);
                    assert.equal(reply.setGlobal, null);
                    assert.equal(reply.text, COLIN.replies.missed);
                }
            }
        }
    }
});

test('a retry after a miss lands', () => {
    for (const [t, good] of [[SAMIRA, samiraGood], [GRACE, graceGood]]) {
        const miss = { ...good(), templates: { ...good().templates, pretext: 'pre_invoice' } };
        assert.equal(judge(t, miss).result.landed, false);
        const retry = judge(t, good(), 1);
        assert.equal(retry.result.landed, true);
        assert.equal(retry.reply.text, t.replies.landed);
    }
});
