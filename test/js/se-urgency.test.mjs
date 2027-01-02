// SE-C: urgency.rushed (high urgency stands in for one missing detail) and urgency.gates (over a
// careful person's advisoryMax the send fails), on scenarios/test_se_reactions' Jo and Kamal.
// The levelled templates are the test's own, so the scenario's wording can change freely.
//
// Run with: node test/js/se-urgency.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { social, sendThrough } from './se-urgency-unchanged.test.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');

// The import above set up window; record captures instead of dropping them.
const captured = [];
window.submitSECapture = (c) => { captured.push(c); };

const { evaluateMessage, dataOnlyReply, CANONICAL } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/systems/phish-rules.js')));
const { performSend, dataOnlyText, applyFactorBias, renderChecklist } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/minigames/mail-client/mail-bridge.js')));
const { linkInfoFor } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/minigames/landing-page-builder/landing-page-model.js')));

const person = (id) => social.phishTargets.find((t) => t.id === id);
const JO = () => person('jo_mail');
const KAMAL = () => person('kamal_mail');
const IVY = () => person('ivy_mail');

const LEVELS = ['low', 'medium', 'high'];
const levelled = (urgency) => ({
    part: 'pretext', text: 'Here is {document} for {bay}.', urgency,
    slots: [{ id: 'document', type: 'document' }, { id: 'bay', type: 'place' }]
});
const templates = { ...social.templates, t_low: levelled('low'), t_medium: levelled('medium'), t_high: levelled('high') };
const ctx = (priorFailures = 0) => ({
    accounts: social.mailClient.accounts, people: social.people, templates,
    payloadKit: social.mailClient.payloadKit, priorFailures
});

const BAYS = { jo_mail: 'jo_bay_14' };
function mail(urgency, details, { sender = 'facilities', subject = 's_parking', who = 'jo_mail' } = {}) {
    return {
        fromAccount: 'agency', to: 'x', subject,
        headerFrom: { name: `${sender}_full`, address: `${sender}_address` },
        templates: { from: 'from_named', greeting: 'greet_generic', pretext: `t_${urgency}`, ask: 'ask_fill' },
        slots: {
            sender_name: `${sender}_full`, sender_address: `${sender}_address`,
            document: details >= 1 ? 'parking_form' : 'generic_doc',
            bay: details >= 2 ? BAYS[who] || 'other_bay' : 'generic_bay'
        }
    };
}
const factor = (r, id) => r.factors.find((f) => f.id === id);
const without = (t, flag) => {
    const { [flag]: _dropped, ...urgency } = t.urgency;
    return { ...t, urgency };
};
const quiet = (t) => {
    const { onMiss: _dropped, ...replies } = t.replies;
    return { ...t, replies };
};

// ------------------------------------------------------------------ rushed

for (const urgency of LEVELS) {
    for (const details of [0, 1, 2]) {
        const rush = urgency === 'high' && details === 1;
        const lands = details === 2 || rush;
        test(`rushed: ${urgency} urgency, ${details} details -> ${rush ? 'rushed' : lands ? 'lands' : 'misses'}`, () => {
            const r = evaluateMessage(JO(), mail(urgency, details), ctx());
            const pre = factor(r, 'pretextRelevant');
            assert.equal(r.landed, lands);
            assert.equal(pre.pass, lands);
            assert.equal(r.firstFail, lands ? '' : 'pretextRelevant');
            if (rush) {
                assert.equal(r.urgencyEffect, 'rushed');
                assert.equal(pre.detail, 'rushed');
                assert.equal(pre.line, CANONICAL.pretextRelevant.rushed.pass);
                assert.equal(pre.passLine, CANONICAL.pretextRelevant.rushed.pass);
                assert.ok(r.tells.includes('urgencyCalibrated'));
            } else {
                assert.equal('urgencyEffect' in r, false);
                assert.equal(pre.detail, undefined);
                assert.equal(r.tells.includes('urgencyCalibrated'), false);
            }
        });
    }
}

test("rushed: Jo's own templates, the form with the before-noon ask", () => {
    const m = mail('low', 1);
    m.templates = { ...m.templates, pretext: 'pretext_doc', ask: 'ask_noon' };
    const r = evaluateMessage(JO(), m, ctx());
    assert.equal(r.landed, true);
    assert.equal(r.urgencyEffect, 'rushed');
});

test('rushed: minDistinct 3 with 1 detail still misses', () => {
    const t = { ...JO(), primedFor: { ...JO().primedFor, minDistinct: 3 } };
    const r = evaluateMessage(t, mail('high', 1), ctx());
    assert.equal(r.landed, false);
    assert.equal(r.firstFail, 'pretextRelevant');
    assert.equal('urgencyEffect' in r, false);
});

test('rushed: a wrong sender still misses', () => {
    const r = evaluateMessage(JO(), mail('high', 1, { sender: 'couriers' }), ctx());
    assert.equal(r.open.opened, true, 'opened on the subject');
    assert.equal(r.landed, false);
    assert.equal(r.firstFail, 'senderTrust');
});

const PAGE = 'ivy_rota_page';
const pageDef = social.landingPages.find((p) => p.id === PAGE);
const LIMIT = pageDef.targets.ivy_mail.linkThreshold;
const record = (credibility) => ({
    pageId: PAGE, targetId: 'ivy_mail',
    choices: { brand: 'kestrel_rota', purpose: 'p_rota', domainId: 'd_rota_look', logo: null, wording: null, fields: ['email', 'password'], padlock: false },
    credibility, gatesPassed: true, meetsThreshold: credibility >= LIMIT, tellsFound: [], victim: null, built: true
});
// Ivy made rushed: two details wanted, the link mail carries one of them.
const rushedIvy = () => ({
    ...IVY(), urgency: { rushed: true },
    primedFor: { ...IVY().primedFor, distinctiveValues: ['rota_link', 'ivy_shift'], minDistinct: 2 }
});
function linkMail({ link = true, ask = 'ask_noon' } = {}) {
    const m = {
        fromAccount: 'agency', to: 'x', subject: 's_rota',
        headerFrom: { name: 'facilities_full', address: 'facilities_address' },
        templates: { from: 'from_named', greeting: 'greet_generic', pretext: 'pretext_link', ask },
        slots: { sender_name: 'facilities_full', sender_address: 'facilities_address', document: 'rota_link' }
    };
    if (link) m.link = 'kit_ivy_page';
    return m;
}

test('rushed on a link target: a wrong or missing page still misses', () => {
    const judge = (rec, m) => evaluateMessage(rushedIvy(), { ...m, linkInfo: linkInfoFor(rec, pageDef, 'kit_ivy_page', 'ivy_mail') }, ctx());
    const good = judge(record(LIMIT), linkMail());
    assert.equal(good.landed, true);
    assert.equal(good.urgencyEffect, 'rushed');
    const wrong = judge(record(LIMIT - 1), linkMail());
    assert.equal(wrong.landed, false);
    assert.equal(wrong.firstFail, 'linkCredible');
    const noLink = evaluateMessage(rushedIvy(), linkMail({ link: false }), ctx());
    assert.equal(noLink.landed, false);
    assert.equal(noLink.firstFail, 'linkCredible');
    const noPage = judge(null, linkMail());
    assert.equal(noPage.landed, false);
    assert.equal(noPage.firstFail, 'linkCredible');
});

function sendLink(t, m, timing) {
    window.gameState.globalVariables = { se_landing_pages: { [PAGE]: record(LIMIT) } };
    captured.length = 0;
    const jobs = [];
    let n = 0;
    const scene = {
        social: { ...social, phishTargets: social.phishTargets.map((x) => (x.id === t.id ? t : x)) },
        globals: window.gameState.globalVariables, account: social.mailClient.accounts[0],
        accounts: social.mailClient.accounts, config: { payloadKit: social.mailClient.payloadKit },
        mailState: { mailboxes: {}, metrics: {} }, checklistTiming: () => timing,
        scheduler: { addMessage: (mailbox) => ({ id: `m${++n}`, mailbox }), scheduleTextJob: (job) => { jobs.push(job); } }
    };
    const out = performSend(scene, { ...m, targetId: t.id });
    return { out, jobs, globals: window.gameState.globalVariables, captures: captured.slice() };
}

for (const timing of ['onSend', 'withReply']) {
    test(`rushed landing captures exactly as an ordinary landing does (${timing})`, () => {
        const ordinary = sendLink(IVY(), linkMail(), timing);
        const rushed = sendLink(rushedIvy(), linkMail(), timing);
        assert.equal(ordinary.out.result.landed, true);
        assert.equal('urgencyEffect' in ordinary.out.result, false);
        assert.equal(rushed.out.result.landed, true);
        assert.equal(rushed.out.result.urgencyEffect, 'rushed');
        assert.equal(ordinary.captures.length, 1);
        assert.deepEqual(rushed.captures, ordinary.captures);
        assert.deepEqual(rushed.jobs, ordinary.jobs);
        assert.deepEqual(rushed.globals, ordinary.globals);
        assert.equal(rushed.globals.se_landing_pages[PAGE].victim.submitted, true);
    });
}

// A rushed send that did not land never says the rush worked.
const jpressed = () => ({
    ...JO(), urgency: { ...JO().urgency, advisoryMax: 'medium' }, advisoryFactors: ['urgencyCalibrated']
});
for (const [limit, target] of [['without advisoryMax', JO], ['with advisoryMax', jpressed]]) {
    for (const [subject, opened] of [['s_parking', true], ['s_quick', false]]) {
        test(`rushed miss on the sender, ${opened ? 'opened' : 'unopened'}, ${limit}`, () => {
            const m = () => mail('high', 1, { sender: 'couriers', subject });
            const r = evaluateMessage(target(), m(), ctx());
            assert.equal(r.open.opened, opened);
            assert.equal(r.landed, false);
            const pre = factor(r, 'pretextRelevant');
            assert.equal(pre.detail, 'rushed');
            assert.equal(pre.line, '✓ The deadline made up for one missing detail');
            assert.equal(pre.passLine, pre.line);
            assert.equal('urgencyEffect' in r, false);
            const u = factor(r, 'urgencyCalibrated');
            // A rushed person always has the row now; on a miss it passes quietly and is not shown.
            if (target === JO) return assert.deepEqual([u.mode, u.pass, u.show], ['advisory', true, undefined]);
            const plain = factor(evaluateMessage(without(target(), 'rushed'), m(), ctx()), 'urgencyCalibrated');
            assert.equal(u.pass, false);
            assert.equal(u.line, plain.line);
            assert.equal(u.reply, plain.reply);
        });
    }
}

test('rushed landing under an advisoryMax: the urgency row says it worked', () => {
    const r = evaluateMessage(jpressed(), mail('high', 1), ctx());
    assert.equal(r.landed, true);
    assert.equal(r.urgencyEffect, 'rushed');
    assert.equal(factor(r, 'urgencyCalibrated').line, CANONICAL.urgencyCalibrated.rushed.fail);
});

test('rushed: a pretext that no longer gates (boostIfGlobal) is judged as if there were no rush', () => {
    const boosted = { ...jpressed(), boostIfGlobal: { g: 'pretextRelevant' } };
    const t = applyFactorBias(boosted, { g: true });
    assert.notEqual(t, boosted);
    for (const details of [0, 1, 2]) {
        const r = evaluateMessage(t, mail('high', details), ctx());
        assert.equal(factor(r, 'pretextRelevant').mode, 'advisory');
        assert.equal('urgencyEffect' in r, false);
        assert.deepEqual(r, evaluateMessage(without(t, 'rushed'), mail('high', details), ctx()));
    }
});

// ------------------------------------------------------------------- gates

const OWN = () => KAMAL().factorStrings.urgencyCalibrated.fail;
const kamalAt = (advisoryMax) => ({ ...KAMAL(), urgency: { ...KAMAL().urgency, advisoryMax } });
const kamalMail = (urgency, details = 1, extra = {}) => mail(urgency, details, { who: 'kamal_mail', ...extra });

for (const max of ['low', 'medium']) {
    for (const urgency of LEVELS) {
        const over = LEVELS.indexOf(urgency) > LEVELS.indexOf(max);
        const where = over ? 'over' : urgency === max ? 'at' : 'under';
        test(`gates at ${max}: ${urgency} urgency is ${where}`, () => {
            const t = kamalAt(max);
            const r = evaluateMessage(t, kamalMail(urgency), ctx());
            const u = factor(r, 'urgencyCalibrated');
            assert.equal(r.landed, !over);
            assert.equal(u.pass, !over);
            assert.equal(r.firstFail, over ? 'urgencyCalibrated' : '');
            if (!over) {
                assert.equal('urgencyEffect' in r, false);
                return;
            }
            assert.equal(u.mode, 'required');
            assert.equal(r.urgencyEffect, 'gated');
            assert.equal(u.line, OWN());
            assert.equal(u.reply, OWN());
            // With no onMiss line, the reply is the person's own urgency line.
            assert.equal(dataOnlyReply(quiet(t), r).text, OWN());
            assert.equal(dataOnlyText(quiet(t), r, social, `t_${urgency}`), OWN());
        });
    }
}

test("gates: Kamal as authored replies with his onMiss line, ahead of the urgency factor's", () => {
    const m = kamalMail('low');
    m.templates = { ...m.templates, pretext: 'pretext_doc', ask: 'ask_noon' };
    const r = evaluateMessage(KAMAL(), m, ctx());
    assert.equal(r.firstFail, 'urgencyCalibrated');
    assert.equal(factor(r, 'urgencyCalibrated').line, OWN());
    assert.equal(dataOnlyReply(KAMAL(), r).text, KAMAL().replies.onMiss.line);
    assert.equal(dataOnlyText(KAMAL(), r, social, 'pretext_doc'), KAMAL().replies.onMiss.line);
});

test('gates: an unopened email was not gated', () => {
    const r = evaluateMessage(KAMAL(), kamalMail('high', 1, { sender: 'couriers', subject: 's_quick' }), ctx());
    assert.equal(r.open.opened, false);
    assert.equal(r.firstFail, 'senderTrust');
    assert.equal('urgencyEffect' in r, false);
});

// Pressure speaks first: a careful person complains about it before the page, and both are listed.
test('gates on a link target: the pressure is the first failure, ahead of a near page', () => {
    const t = {
        ...IVY(), urgency: { gates: true, advisoryMax: 'medium' },
        factorStrings: { ...IVY().factorStrings, urgencyCalibrated: { fail: 'Too pushy.' } },
        replies: { ...IVY().replies, missWeakPage: 'The page put me off.' }
    };
    const m = { ...linkMail(), linkInfo: linkInfoFor(record(t.nearThreshold), pageDef, 'kit_ivy_page', 'ivy_mail') };
    const r = evaluateMessage(t, m, ctx());
    assert.equal(r.linkCause, 'weakPage');
    assert.equal(r.firstFail, 'urgencyCalibrated');
    assert.deepEqual(r.factors.filter((f) => f.mode === 'required' && !f.pass).map((f) => f.id),
        ['urgencyCalibrated', 'linkCredible']);
    assert.equal(dataOnlyReply(quiet(t), r).text, 'Too pushy.');
    assert.notEqual(dataOnlyReply(t, r).text, 'The page put me off.');
});

// When something else fails too, the reply speaks for that earlier factor (senderTrust or
// pretextRelevant), not urgency, and is the same as it would be without gates.
for (const [name, mf, first] of [
    ['sender', () => kamalMail('high', 1, { sender: 'couriers' }), 'senderTrust'],
    ['pretext', () => kamalMail('high', 0), 'pretextRelevant'],
    ['sender and pretext', () => kamalMail('high', 0, { sender: 'couriers' }), 'senderTrust']
]) {
    test(`gates with a failing ${name}: the reply speaks for ${first}, as without gates`, () => {
        for (const t of [KAMAL(), quiet(KAMAL())]) {
            const plain = without(t, 'gates');
            const r = evaluateMessage(t, mf(), ctx());
            const p = evaluateMessage(plain, mf(), ctx());
            assert.equal(r.urgencyEffect, 'gated');
            assert.equal(r.firstFail, first);
            assert.equal(p.firstFail, first);
            assert.deepEqual(dataOnlyReply(t, r), dataOnlyReply(plain, p));
            const text = dataOnlyText(t, r, social, 't_high');
            assert.equal(text, dataOnlyText(plain, p, social, 't_high'));
            assert.equal(text, t.replies.onMiss ? t.replies.onMiss.line : factor(r, first).reply);
            assert.notEqual(text, OWN());
        }
    });
}

for (const misses of [1, 2]) {
    for (const timing of ['onSend', 'withReply']) {
        test(`no lockout: after ${misses} gated miss(es) a calm send lands (${timing})`, () => {
            for (let prior = 0; prior < misses; prior++) {
                const miss = sendThrough(KAMAL(), scenarioMail('ask_noon'), prior, timing);
                assert.equal(miss.gameResult.landed, false);
                assert.notEqual(miss.globals.sr_kamal_landed, true);
                assert.equal(miss.jobs[0].landed, false);
            }
            const calm = sendThrough(KAMAL(), scenarioMail('ask_fill'), misses, timing);
            assert.equal(calm.jobs[0].landed, true);
            assert.equal(calm.jobs[0].outcomeGlobal, 'sr_kamal_landed');
            assert.equal(calm.jobs[0].text, KAMAL().replies.landed);
        });
    }
}
// The scenario's own templates: sendThrough's scene does not hold the levelled ones above.
function scenarioMail(ask) {
    const m = kamalMail('low');
    m.templates = { ...m.templates, pretext: 'pretext_doc', ask };
    return m;
}

// ------------------------------------------------------- ignored or absent

test('serverJudge ignores rushed and gates', () => {
    for (const urgency of LEVELS) {
        for (const details of [0, 1, 2]) {
            for (const [t, flag, who] of [[JO(), 'rushed', 'jo_mail'], [KAMAL(), 'gates', 'kamal_mail']]) {
                const judged = { ...t, serverJudge: true };
                const r = evaluateMessage(judged, mail(urgency, details, { who }), ctx());
                assert.equal('urgencyEffect' in r, false, `${flag} ${urgency} ${details}`);
                assert.deepEqual(r, evaluateMessage(without(judged, flag), mail(urgency, details, { who }), ctx()));
            }
        }
    }
});

test('a target with neither flag has no urgencyEffect key', () => {
    for (const t of [without(JO(), 'rushed'), without(KAMAL(), 'gates'), IVY()]) {
        for (const urgency of LEVELS) {
            for (const details of [0, 1, 2]) {
                const r = evaluateMessage(t, mail(urgency, details), ctx());
                assert.equal('urgencyEffect' in r, false, `${t.id} ${urgency} ${details}`);
            }
        }
    }
});

// ------------------------------------------------------------ the pressure row

const CALM = '✓ No pressure to hurry, so nothing to be wary of there';
const BELIEVED = '✓ The pressure was believable';
// IVY lists no urgency factor, so list it. No limit, so high urgency passes too.
const pressed = (over = {}) => ({ ...JO(), urgency: {}, advisoryFactors: ['urgencyCalibrated'], ...over });

for (const [urgency, text] of [['low', CALM], ['medium', BELIEVED], ['high', BELIEVED]]) {
    test(`pressure row: ${urgency} urgency passes with "${text}"`, () => {
        const u = factor(evaluateMessage(pressed(), mail(urgency, 2), ctx()), 'urgencyCalibrated');
        assert.equal(u.pass, true);
        assert.equal(u.line, text);
        assert.equal(u.passLine, text);
    });
}

test("pressure row: a mission's own pass wording wins on a calm email", () => {
    const t = pressed({ factorStrings: { urgencyCalibrated: { pass: 'Nothing odd about the timing.' } } });
    const u = factor(evaluateMessage(t, mail('low', 2), ctx()), 'urgencyCalibrated');
    assert.equal(u.line, 'Nothing odd about the timing.');
    assert.equal(u.passLine, 'Nothing odd about the timing.');
});

// The judge's own row goes through the real result panel, so a new wording in either file is caught.
const panelRows = (t, m) => {
    globalThis.document ??= new JSDOM('<!doctype html><body></body>').window.document;
    const r = evaluateMessage(t, m, ctx());
    return { landed: r.landed, rows: [...renderChecklist(r, t, {}).querySelectorAll('.mail-check-text')].map((e) => e.textContent) };
};
const CALM_HELPED = 'Staying calm helped: nothing in it rushed them';
const aboutPressure = (rows) => rows.filter((l) => /pressure|calm|hurry|rush/i.test(l));

test('result panel: a calm mail that lands with a careful person says staying calm helped', () => {
    const { landed, rows } = panelRows(KAMAL(), mail('low', 2, { who: 'kamal_mail' }));
    assert.equal(landed, true);
    assert.deepEqual(aboutPressure(rows), [CALM_HELPED]);
});

test('result panel: a calm mail that fails for another reason never mentions pressure', () => {
    const { landed, rows } = panelRows(KAMAL(), mail('low', 2, { who: 'kamal_mail', sender: 'stranger' }));
    assert.equal(landed, false);
    assert.ok(rows.length > 1);
    assert.deepEqual(aboutPressure(rows), []);
});
