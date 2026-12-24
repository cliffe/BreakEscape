// The Social Engineering lab's Escalate send to Sofia: the pretext and the ask must match for her
// to run the attached program. A payslip or password notice that asks her to run Setup.exe fails,
// and says why without naming the pretext that works; an ask that names an attachment fails with
// none attached. The new engine keys are optional: without them a send is judged as before.
// Run with: node test/js/social-lab-sofia-program.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'sofia-program-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
mkdirSync(join(dir, 'systems'), { recursive: true });
writeFileSync(join(dir, 'systems/phish-rules.js'), readFileSync(join(js, 'systems/phish-rules.js'), 'utf8'));
const { evaluateMessage } = await import(pathToFileURL(join(dir, 'systems/phish-rules.js')));

const erb = readFileSync(join(here, '../../scenarios/lab_social_engineering/scenario.json.erb'), 'utf8');
const { social } = JSON.parse(erb.replace(/<%#[\s\S]*?%>/g, ''));
const sofia = social.phishTargets.find((t) => t.id === 'lord');
const ctx = { accounts: social.mailClient.accounts, people: social.people, templates: social.templates,
              payloadKit: social.mailClient.payloadKit, priorFailures: 0 };

const GOOD_LINK = 'kit_payroll_page';
// From, greeting and the pretext's two blanks are right in every send here: only pretext, ask
// and payload vary, as in the builder.
function send(pretext, ask, payload) {
    const [portal, when] = sofia.primedFor.distinctiveValues;
    const m = {
        fromAccount: 'guest', headerFrom: { name: 'portal_full', address: 'portal_address' },
        subject: 's_payslip',
        templates: { from: 'from_named', greeting: 'greet_named', pretext, ask },
        slots: { sender_name: 'portal_full', sender_address: 'portal_address', name: sofia.addressedAs[0], portal, when }
    };
    if (payload === 'exe' || payload === 'exe+link') m.attachment = 'kit_installer';
    if (payload === 'link' || payload === 'exe+link') {
        m.link = GOOD_LINK;
        m.linkInfo = { state: 'present', meetsThreshold: true };
    }
    return m;
}
const att = (r) => r.factors.find((f) => f.id === 'attachmentPlausible');

test('the baseline link send lands, so the harness reproduces the lab', () => {
    const r = evaluateMessage(sofia, send('pretext_payslip', 'ask_view_portal', 'link'), ctx);
    assert.equal(r.landed, true, JSON.stringify(r.factors.filter((f) => !f.pass)));
});

test('a payslip notice asking her to run Setup.exe does not land, and says why', () => {
    const r = evaluateMessage(sofia, send('pretext_payslip', 'ask_run_setup', 'exe'), ctx);
    assert.equal(r.landed, false);
    assert.equal(r.firstFail, 'attachmentPlausible');
    assert.equal(att(r).state, 'pretext-mismatch');
    assert.equal(att(r).line, social.templates.pretext_payslip.programMismatch);
    assert.match(att(r).line, /program/);
});

test('a password notice asking her to run Setup.exe does not land either', () => {
    const r = evaluateMessage(sofia, send('pretext_password', 'ask_run_setup', 'exe'), ctx);
    assert.equal(r.landed, false);
    assert.equal(att(r).line, social.templates.pretext_password.programMismatch);
});

test('the portal change notice with the pressured ask and Setup.exe lands', () => {
    const r = evaluateMessage(sofia, send('pretext_viewer_update', 'ask_run_setup', 'exe'), ctx);
    assert.equal(r.landed, true, JSON.stringify(r.factors.filter((f) => !f.pass)));
    assert.match(att(r).line, /program/);
});

test('an ask to run an attached setup with only a link attached does not land', () => {
    for (const pretext of ['pretext_payslip', 'pretext_viewer_update']) {
        const r = evaluateMessage(sofia, send(pretext, 'ask_run_setup', 'link'), ctx);
        assert.equal(r.landed, false, pretext);
        assert.equal(att(r).state, 'missing', pretext);
    }
});

test('Setup.exe without the pressured ask still does not land', () => {
    const r = evaluateMessage(sofia, send('pretext_viewer_update', 'ask_view_portal', 'exe'), ctx);
    assert.equal(r.landed, false);
    assert.equal(att(r).state, 'wrong-type');
});

test('an ask to run an attached setup with a document attached says no setup is attached', () => {
    const docs = social.mailClient.payloadKit.filter((k) => k.kind !== 'executable' && k.kind !== 'link');
    assert.ok(docs.length >= 1);
    for (const pretext of sofia.templateSets.pretext) for (const doc of docs) for (const payload of ['none', 'link']) {
        const m = { ...send(pretext, 'ask_run_setup', payload), attachment: doc.id };
        const r = evaluateMessage(sofia, m, ctx);
        assert.equal(r.landed, false, `${pretext}/${doc.id}/${payload}`);
        assert.equal(att(r).state, 'missing');
        assert.equal(att(r).line, sofia.factorStrings.attachmentPlausible.missing.fail);
        assert.doesNotMatch(att(r).line, /Setup\.exe/);
    }
});

test('a good link beside Setup.exe does not carry the program through', () => {
    for (const pretext of ['pretext_payslip', 'pretext_viewer_update']) {
        const r = evaluateMessage(sofia, send(pretext, 'ask_view_portal', 'exe+link'), ctx);
        assert.equal(r.landed, false, pretext);
        assert.equal(r.firstFail, 'attachmentPlausible', pretext);
    }
});

test('the credential route still lands with either portal pretext', () => {
    for (const pretext of ['pretext_payslip', 'pretext_viewer_update']) {
        assert.equal(evaluateMessage(sofia, send(pretext, 'ask_view_portal', 'link'), ctx).landed, true, pretext);
    }
});

test('every combination the builder offers: only the matching ones land, and no fail line names one', () => {
    const sets = sofia.templateSets;
    const winners = [];
    for (const pretext of sets.pretext) for (const ask of sets.ask) for (const payload of ['link', 'exe', 'exe+link', 'none']) {
        const r = evaluateMessage(sofia, send(pretext, ask, payload), ctx);
        if (r.landed) winners.push(`${pretext}/${ask}/${payload}`);
        for (const f of r.factors.filter((x) => !x.pass)) {
            assert.doesNotMatch(String(f.line), /viewer|new payslip|portal is moving/i, `${pretext}/${ask}/${payload}: ${f.id}`);
        }
    }
    assert.deepEqual(winners.sort(), [
        'pretext_payslip/ask_view_portal/link',
        'pretext_viewer_update/ask_run_setup/exe',
        'pretext_viewer_update/ask_run_setup/exe+link',
        'pretext_viewer_update/ask_view_portal/link'
    ]);
});

test('without the new keys a send is judged exactly as before', () => {
    const plainTarget = structuredClone(sofia);
    delete plainTarget.runsExecutable.pretexts;
    const templates = structuredClone(social.templates);
    delete templates.ask_run_setup.needsAttachment;
    for (const t of Object.values(templates)) delete t.programMismatch;
    const plainCtx = { ...ctx, templates };
    // The old behaviour: the payslip/run-setup mixes land, on the program or on the link.
    assert.equal(evaluateMessage(plainTarget, send('pretext_payslip', 'ask_run_setup', 'exe'), plainCtx).landed, true);
    assert.equal(evaluateMessage(plainTarget, send('pretext_payslip', 'ask_run_setup', 'link'), plainCtx).landed, true);
    const viewNoAtt = evaluateMessage(plainTarget, send('pretext_payslip', 'ask_view_portal', 'link'), plainCtx);
    assert.equal(viewNoAtt.factors.some((f) => f.id === 'attachmentPlausible'), false);
});

test('a repeated refusal of the program hints at the program, not the sender or the portal details', () => {
    const cases = [
        ['pretext_payslip', 'ask_run_setup', 'exe', 'pretext-mismatch'],
        ['pretext_viewer_update', 'ask_view_portal', 'exe', 'wrong-type'],
        ['pretext_viewer_update', 'ask_run_setup', 'none', 'missing']
    ];
    for (const [pretext, ask, payload, state] of cases) for (const priorFailures of [1, 2, 5]) {
        const r = evaluateMessage(sofia, send(pretext, ask, payload), { ...ctx, priorFailures });
        assert.equal(r.firstFail, 'attachmentPlausible', `${pretext}/${ask}/${payload}`);
        assert.equal(att(r).state, state);
        assert.equal(r.hint, sofia.hintsByFactor.attachmentPlausible, `${pretext}/${ask}/${payload} after ${priorFailures}`);
    }
    // It asks questions; it never names the notice that works
    assert.doesNotMatch(sofia.hintsByFactor.attachmentPlausible, /viewer|update|upgrade|Jed/i);
});
