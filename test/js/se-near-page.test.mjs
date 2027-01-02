// SE-B: nearThreshold, a page that nearly works (phish-rules.js isNearPage / linkCause weakPage),
// on scenarios/test_se_reactions' Ivy (nearThreshold 45, her rota page's linkThreshold 60).
// Sends go through performSend with the real payload kit and a saved page record, so the link
// info comes from linkInfoFor as in the game.
//
// Run with: node test/js/se-near-page.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');

const captured = [];
globalThis.window = { gameState: { globalVariables: {} }, addNote: () => {}, submitSECapture: (c) => { captured.push(c); } };

const { evaluateMessage, dataOnlyReply, CANONICAL } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/systems/phish-rules.js')));
const { performSend, dataOnlyText, rejudgeForChecklist } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/minigames/mail-client/mail-bridge.js')));
const { linkInfoFor, scorePage, applyScore, setBuilt } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/minigames/landing-page-builder/landing-page-model.js')));

const scenario = JSON.parse(readFileSync(join(root, 'scenarios/test_se_reactions/scenario.json.erb'), 'utf8'));
const social = scenario.social;
const IVY = () => social.phishTargets.find((t) => t.id === 'ivy_mail');
const PAGE = 'ivy_rota_page';
const pageDef = social.landingPages.find((p) => p.id === PAGE);
const NEAR = IVY().nearThreshold;
const LIMIT = pageDef.targets.ivy_mail.linkThreshold;
const ctx = (priorFailures = 0) => ({ accounts: social.mailClient.accounts, people: social.people, templates: social.templates, priorFailures });

function record(credibility, { gates = true, brand = 'kestrel_rota', targetId = 'ivy_mail' } = {}) {
    return {
        pageId: PAGE, targetId,
        choices: { brand, purpose: 'p_rota', domainId: 'd_rota_look', logo: null, wording: null, fields: ['email', 'password'], padlock: true },
        credibility, gatesPassed: gates, meetsThreshold: gates && credibility >= LIMIT, tellsFound: [], victim: null, built: true
    };
}
function mail({ sender = 'facilities', subject = 's_rota', pretext = 'pretext_link', link = true } = {}) {
    const m = {
        fromAccount: 'agency', to: 'x', subject,
        headerFrom: { name: `${sender}_full`, address: `${sender}_address` },
        templates: { from: 'from_named', greeting: 'greet_generic', pretext, ask: 'ask_link' },
        slots: { sender_name: `${sender}_full`, sender_address: `${sender}_address`, document: 'rota_link' }
    };
    if (link) m.link = 'kit_ivy_page';
    return m;
}
const judge = (t, rec, m = mail(), prior = 0) => evaluateMessage(t, { ...m, linkInfo: linkInfoFor(rec, pageDef, 'kit_ivy_page', t.id) }, ctx(prior));

function send(t, rec, { m = mail(), prior = 0, timing = 'onSend', globals = null } = {}) {
    window.gameState.globalVariables = globals || { se_landing_pages: { [PAGE]: rec } };
    captured.length = 0;
    const jobs = [];
    let n = 0;
    const metrics = prior ? { [t.id]: { sent: prior, failed: prior, landed: 0, firstTryLanded: false } } : {};
    const scene = {
        social: { ...social, phishTargets: social.phishTargets.map((x) => (x.id === t.id ? t : x)) },
        globals: window.gameState.globalVariables, account: social.mailClient.accounts[0],
        accounts: social.mailClient.accounts, config: { payloadKit: social.mailClient.payloadKit },
        mailState: { mailboxes: {}, metrics }, checklistTiming: () => timing,
        scheduler: { addMessage: (mailbox) => ({ id: `m${++n}`, mailbox }), scheduleTextJob: (job) => { jobs.push(job); } }
    };
    const out = performSend(scene, { ...m, targetId: t.id });
    return { out, jobs, scene, globals: window.gameState.globalVariables, captures: captured.slice() };
}

test('the scenario sets the band: 45 under 60', () => {
    assert.equal(NEAR, 45);
    assert.equal(LIMIT, 60);
});

test('under, at and above nearThreshold and linkThreshold', () => {
    const cases = [
        [NEAR - 1, false, 'wrongAddress'], [NEAR, false, 'weakPage'], [NEAR + 1, false, 'weakPage'],
        [LIMIT - 1, false, 'weakPage'], [LIMIT, true, ''], [LIMIT + 1, true, '']
    ];
    for (const [score, landed, cause] of cases) {
        const r = judge(IVY(), record(score));
        assert.equal(r.landed, landed, `score ${score}`);
        assert.equal(r.linkCause, cause, `score ${score}`);
        if (!landed) assert.equal(r.firstFail, 'linkCredible', `score ${score}`);
    }
});

test('a real page built in the builder scores into the band, and a better one clears it', () => {
    const score = (choices) => scorePage(pageDef, choices, { id: 'ivy_mail', firstName: 'Ivy' });
    const built = (choices) => {
        const s = score(choices);
        return setBuilt(applyScore(null, { ...s, pageId: PAGE, targetId: 'ivy_mail', choices }), true);
    };
    const near = { brand: 'kestrel_rota', purpose: 'p_rota', domainId: 'd_rota_look', fields: [], padlock: false };
    const s = score(near);
    assert.ok(s.credibility >= NEAR && s.credibility < LIMIT && s.gatesPassed, `near page scored ${s.credibility}`);
    assert.equal(judge(IVY(), built(near)).linkCause, 'weakPage');
    // A padlock proves nothing about who runs a site, so this page scores it at 0: adding one
    // doesn't help. Asking for what the real rota page asks for is what gets Ivy to sign in.
    const locked = { ...near, padlock: true };
    assert.equal(score(locked).credibility, s.credibility, 'a padlock adds nothing');
    assert.equal(judge(IVY(), built(locked)).linkCause, 'weakPage');
    const better = { ...near, fields: ['email', 'password'] };
    assert.ok(score(better).meetsThreshold);
    assert.equal(judge(IVY(), built(better)).landed, true);
});

test('precedence: noPage, wrongPerson, wrongService, then weakPage, then wrongAddress', () => {
    const near = record(50);
    assert.equal(judge(IVY(), near, mail({ link: false })).linkCause, 'noPage');
    const elsewhere = { ...near, targetId: 'dana_mail' };
    const info = linkInfoFor(elsewhere, { ...pageDef, targets: { dana_mail: {} } }, 'kit_ivy_page', 'ivy_mail');
    assert.equal(info.wrongPerson, true);
    assert.equal(evaluateMessage(IVY(), { ...mail(), linkInfo: info }, ctx()).linkCause, 'wrongPerson');
    assert.equal(judge(IVY(), record(50, { brand: 'other_brand' })).linkCause, 'wrongService');
    assert.equal(judge(IVY(), near).linkCause, 'weakPage');
    assert.equal(judge(IVY(), record(50, { gates: false })).linkCause, 'wrongAddress', 'a failed gate gave the address away');
    assert.equal(judge(IVY(), record(80, { gates: false })).linkCause, 'wrongAddress');
});

test('the reply: missWeakPage beats the onMiss line and missed; the checklist line says they were close', () => {
    const t = { ...IVY(), replies: { ...IVY().replies, missed: 'MISSED' } };
    const r = judge(t, record(50));
    assert.equal(dataOnlyText(t, r, social, 'pretext_link'), t.replies.missWeakPage);
    assert.equal(dataOnlyReply(t, r).text, t.replies.missWeakPage);
    const f = r.factors.find((x) => x.id === 'linkCredible');
    assert.equal(f.state, 'fail');
    assert.equal(f.line, CANONICAL.linkCredible.weakPage.fail);
    assert.doesNotMatch(f.line, /logo|wording|padlock|field|address/i, 'does not say what to fix');
    assert.equal(f.redFlag, CANONICAL.linkCredible.redFlag, 'the look-alike address flag stays');
    const noLine = { ...t, replies: { landed: 'L' } };
    assert.equal(dataOnlyText(noLine, judge(noLine, record(50)), social, 'pretext_link'), CANONICAL.linkCredible.weakPage.fail,
        'with no reply authored, the factor line is the fallback');
    const byChoice = { ...t, replies: { ...t.replies, byChoice: { pretext_link: { missed: 'BY' } } } };
    assert.equal(dataOnlyText(byChoice, judge(byChoice, record(50)), social, 'pretext_link'), 'BY', 'byChoice still wins');
});

test('a padlock worth 0 points says it makes no difference; a page that scores it, or words the row itself, keeps its line', () => {
    const row = (page, padlock = true) => scorePage(page, { brand: 'kestrel_rota', purpose: 'p_rota', domainId: 'd_rota_look', fields: [], padlock }, { id: 'ivy_mail', firstName: 'Ivy' }).factors.find((f) => f.id === 'padlock');
    assert.equal(pageDef.points.padlock, 0);
    assert.match(row(pageDef).line, /makes no difference/);
    assert.equal(row(pageDef).result, 'pass');
    assert.equal(row(pageDef).points, 0);
    assert.doesNotMatch(row(pageDef, false).line, /makes no difference/);
    assert.doesNotMatch(row({ ...pageDef, points: { padlock: 10 } }).line, /makes no difference/);
    assert.equal(row({ ...pageDef, strings: { ...pageDef.strings, padlockPass: 'OWN' } }).line, 'OWN');
});

for (const habit of ['ask', 'ring', 'question', 'report']) {
    test(`${habit}: a near page gets missWeakPage and the miss global`, () => {
        const t = { ...IVY(), replies: { ...IVY().replies, onMiss: { habit, line: 'ONMISS', setGlobal: 'sr_ivy_missed' } } };
        const { out, jobs } = send(t, record(50));
        assert.equal(out.result.linkCause, 'weakPage');
        assert.equal(jobs.length, 1);
        assert.equal(jobs[0].text, t.replies.missWeakPage);
        assert.equal(jobs[0].missGlobal, 'sr_ivy_missed');
        assert.equal(out.missHabit, habit);
        assert.deepEqual(dataOnlyReply(t, out.result).setGlobal, { sr_ivy_missed: true });
    });
}

test('ignore: a near page sends nothing, and the silent job still carries the miss global', () => {
    const t = { ...IVY(), replies: { ...IVY().replies, onMiss: { habit: 'ignore', setGlobal: 'sr_ivy_missed' } } };
    const { out, jobs } = send(t, record(50));
    assert.equal(out.result.linkCause, 'weakPage');
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].text, '');
    assert.equal(jobs[0].missGlobal, 'sr_ivy_missed');
    assert.equal(out.replyScheduled, false);
    assert.equal(dataOnlyText(t, out.result, social, 'pretext_link'), '');
});

for (const timing of ['onSend', 'withReply']) {
    test(`still a miss (${timing}): nothing captured, no landed global, victim only noticed`, () => {
        const { out, jobs, globals, captures } = send(IVY(), record(55), { timing });
        assert.equal(out.result.landed, false);
        assert.equal(captures.length, 0);
        assert.equal(jobs[0].landed, false, 'the scheduler keeps outcomeGlobal only on a landing');
        assert.equal(jobs[0].missGlobal, 'sr_ivy_missed');
        assert.notEqual(globals.sr_ivy_landed, true);
        const victim = globals.se_landing_pages[PAGE].victim;
        assert.deepEqual([victim.visited, victim.submitted, victim.noticed], [true, false, true]);
        assert.equal(globals.phish_ivy_mail_attempts, 1);
    });
}

test('no lockout: after a near miss, a better page lands and captures', () => {
    const first = send(IVY(), record(55));
    assert.equal(first.out.result.linkCause, 'weakPage');
    const pages = first.globals.se_landing_pages;
    const better = { ...record(70), victim: pages[PAGE].victim };
    const second = send(IVY(), better, { prior: 1, globals: { ...first.globals, se_landing_pages: { [PAGE]: better } } });
    assert.equal(second.out.result.landed, true);
    assert.equal(second.jobs[0].outcomeGlobal, 'sr_ivy_landed');
    assert.equal(second.captures.length, 1);
    assert.equal(second.globals.se_landing_pages[PAGE].victim.submitted, true);
});

test('the checklist rejudges the page as it was sent, not as it was improved since', () => {
    const { out, scene, globals } = send(IVY(), record(50), { timing: 'withReply' });
    globals.se_landing_pages[PAGE] = record(70);
    const again = rejudgeForChecklist(scene, out.record);
    assert.equal(again.result.linkCause, 'weakPage');
    assert.equal(again.result.landed, false);
});

test('unopened: a near page sent from an unknown sender off-topic gets nothing', () => {
    const { out, jobs } = send(IVY(), record(50), { m: mail({ sender: 'couriers', subject: 's_quick' }) });
    assert.equal(out.result.open.opened, false);
    assert.equal(jobs.length, 0);
});

test('character and serverJudge targets ignore nearThreshold at runtime', () => {
    assert.equal(judge({ ...IVY(), character: 'x' }, record(50)).linkCause, 'wrongAddress');
    assert.equal(judge({ ...IVY(), serverJudge: true }, record(50)).linkCause, 'wrongAddress');
    const noBand = { ...IVY() };
    delete noBand.nearThreshold;
    assert.equal(judge(noBand, record(50)).linkCause, 'wrongAddress');
    assert.equal(judge({ ...IVY(), nearThreshold: '45' }, record(50)).linkCause, 'wrongAddress', 'a string is not a threshold');
});

test('evaluateMessage keeps its factor ids and result keys', () => {
    const r = judge(IVY(), record(50));
    assert.deepEqual(r.factors.map((f) => f.id), ['senderTrust', 'pretextRelevant', 'linkCredible', 'urgencyCalibrated'].filter((id) => r.factors.some((f) => f.id === id)));
    assert.deepEqual(Object.keys(r).sort(), Object.keys(judge(IVY(), record(70))).sort());
});
