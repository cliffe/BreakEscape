// SE-C: a phishTargets entry with no urgency.rushed and no urgency.gates must behave
// byte-identically to before the urgency change. The baseline (test/fixtures/se_urgency_baseline.json)
// was written from the engine as it stood on 3ae4177030, before either flag existed, with:
//   node test/js/se-urgency-unchanged.test.mjs --write
// Each case records evaluateMessage's result, dataOnlyReply, dataOnlyText and what performSend did
// (both checklist timings) for a copy of scenarios/test_se_reactions' Dana, varied by urgency
// limit, how the urgency factor is listed and how many details the pretext needs, sent at every
// urgency level with none, one or two distinctive details. The templates are the test's own, so
// later edits to the scenario's templates do not move the baseline.
//
// Run with: node test/js/se-urgency-unchanged.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const FIXTURE = join(root, 'test/fixtures/se_urgency_baseline.json');

globalThis.window = { gameState: { globalVariables: {} }, addNote: () => {}, submitSECapture: () => {} };

const { evaluateMessage, dataOnlyReply } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/systems/phish-rules.js')));
const { performSend, dataOnlyText } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/minigames/mail-client/mail-bridge.js')));

const scenario = JSON.parse(readFileSync(join(root, 'scenarios/test_se_reactions/scenario.json.erb'), 'utf8'));
const base = scenario.social;
const dana = base.phishTargets.find((t) => t.id === 'dana_mail');

const pre = (urgency, extra = {}) => ({
    part: 'pretext', text: 'Here is {document} for {detail}.', urgency,
    slots: [{ id: 'document', type: 'document' }, { id: 'detail', type: 'document' }], ...extra
});
export const TEMPLATES = {
    u_pre_low: pre('low'),
    u_pre_medium: pre('medium'),
    u_pre_high: pre('high', { urgencyFlag: 'Says it must be done today, before noon' }),
    u_pre_high_plain: pre('high'),
    u_ask_low: { part: 'ask', text: 'Please fill it in.', urgency: 'low', slots: [] },
    u_ask_high: { part: 'ask', text: 'Please fill it in today, before noon.', urgency: 'high', slots: [] }
};
export const social = { ...base, templates: { ...base.templates, ...TEMPLATES } };
export const ctx = (priorFailures = 0) => ({
    accounts: social.mailClient.accounts, people: social.people, templates: social.templates,
    payloadKit: social.mailClient.payloadKit, priorFailures
});

const withSets = (t) => ({
    ...t,
    primedFor: { ...t.primedFor, distinctiveValues: ['parking_form', 'permit_bay'] },
    templateSets: { ...t.templateSets, pretext: Object.keys(TEMPLATES).filter((k) => k.startsWith('u_pre')), ask: ['u_ask_low', 'u_ask_high'] }
});
export const TARGETS = {
    plain: () => withSets(dana),
    two: () => { const t = withSets(dana); return { ...t, primedFor: { ...t.primedFor, minDistinct: 2 } }; },
    lowAdvisory: () => ({ ...withSets(dana), urgency: { advisoryMax: 'low' }, advisoryFactors: ['urgencyCalibrated'] }),
    mediumUnlisted: () => ({ ...withSets(dana), urgency: { advisoryMax: 'medium' } }),
    mediumRequired: () => ({ ...withSets(dana), urgency: { advisoryMax: 'medium' }, requiredFactors: [...dana.requiredFactors, 'urgencyCalibrated'] }),
    mediumOwnLine: () => {
        const t = withSets(dana);
        return { ...t, primedFor: { ...t.primedFor, minDistinct: 2 }, urgency: { advisoryMax: 'medium' }, advisoryFactors: ['urgencyCalibrated'],
            factorStrings: { urgencyCalibrated: { fail: 'Dana: Before noon? Facilities never rush like that.' } } };
    },
    highLimit: () => ({ ...withSets(dana), urgency: { advisoryMax: 'high' }, advisoryFactors: ['urgencyCalibrated'] })
};
export const URGENCIES = {
    low: ['u_pre_low', 'u_ask_low'],
    medium: ['u_pre_medium', 'u_ask_low'],
    high: ['u_pre_high', 'u_ask_low'],
    highPlain: ['u_pre_high_plain', 'u_ask_low'],
    highAsk: ['u_pre_low', 'u_ask_high']
};
export const DETAILS = {
    none: { document: 'generic_doc', detail: 'generic_detail' },
    one: { document: 'parking_form', detail: 'generic_detail' },
    two: { document: 'parking_form', detail: 'permit_bay' }
};
export function mail(urgency, details, { sender = 'facilities', subject = 's_parking' } = {}) {
    const [pretext, ask] = URGENCIES[urgency];
    return {
        fromAccount: 'agency', to: 'x', subject,
        headerFrom: { name: `${sender}_full`, address: `${sender}_address` },
        templates: { from: 'from_named', greeting: 'greet_generic', pretext, ask },
        slots: { sender_name: `${sender}_full`, sender_address: `${sender}_address`, ...DETAILS[details] }
    };
}

export function sendThrough(t, m, prior, timing) {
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
    return { jobs, replyScheduled: out.replyScheduled, gameResult: out.gameResult,
        globals: window.gameState.globalVariables };
}

export const CASES = [];
for (const tk of Object.keys(TARGETS)) {
    for (const uk of Object.keys(URGENCIES)) {
        for (const dk of Object.keys(DETAILS)) CASES.push([`${tk} ${uk} ${dk}`, tk, () => mail(uk, dk), 0]);
    }
}
CASES.push(['mediumOwnLine high one unopened', 'mediumOwnLine', () => mail('high', 'one', { sender: 'couriers', subject: 's_quick' }), 0]);
CASES.push(['mediumOwnLine high one repeat', 'mediumOwnLine', () => mail('high', 'one'), 2]);

export function snapshot() {
    const out = {};
    for (const [name, tk, mf, prior] of CASES) {
        const t = TARGETS[tk]();
        const m = mf();
        const result = evaluateMessage(t, m, ctx(prior));
        out[name] = JSON.parse(JSON.stringify({
            result,
            dataOnlyReply: dataOnlyReply(t, result, { priorFailures: prior }),
            dataOnlyText: dataOnlyText(t, result, social, m.templates.pretext, prior),
            onSend: sendThrough(t, mf(), prior, 'onSend'),
            withReply: sendThrough(t, mf(), prior, 'withReply')
        }));
    }
    return out;
}

if (process.argv.includes('--write')) {
    writeFileSync(FIXTURE, JSON.stringify(snapshot(), null, 1) + '\n');
    console.log('wrote', FIXTURE);
} else if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    const baseline = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    const now = snapshot();
    test('the baseline covers every case', () => assert.deepEqual(Object.keys(baseline).sort(), CASES.map((c) => c[0]).sort()));
    for (const [name] of CASES) {
        // The one accepted change since the baseline: a low-urgency email's pressure row now says
        // there was no pressure. Only that text, and only in the low-urgency cases.
        const expected = name.split(' ')[1] !== 'low' ? baseline[name] : JSON.parse(JSON.stringify(baseline[name])
            .replaceAll('✓ The pressure was believable', '✓ No pressure to hurry, so nothing to be wary of there'));
        test(`no rushed or gates, unchanged: ${name}`, () => assert.deepEqual(now[name], expected));
    }
}
