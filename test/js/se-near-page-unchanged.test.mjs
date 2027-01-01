// SE-B: a phishTargets entry with no nearThreshold must behave byte-identically to before the
// near-page change. The baseline (test/fixtures/se_near_page_baseline.json) was written from the
// engine as it stood on dad001dac8, before nearThreshold existed, with:
//   node test/js/se-near-page-unchanged.test.mjs --write
// Each case records evaluateMessage's result, dataOnlyReply, dataOnlyText and what performSend
// did (both checklist timings, the saved page record and captures) on
// scenarios/test_phish_two_pages' Ava, for built pages scored across the whole range: far under
// the threshold, just under it, at it, above it, and above it with a failed gate. The sends go
// through the real payload kit, so linkInfoFor fills the link info from the saved page record.
//
// Run with: node test/js/se-near-page-unchanged.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const FIXTURE = join(root, 'test/fixtures/se_near_page_baseline.json');

globalThis.window = { gameState: { globalVariables: {} }, addNote: () => {}, submitSECapture: () => {} };

const { evaluateMessage, dataOnlyReply } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/systems/phish-rules.js')));
const { performSend, dataOnlyText } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/minigames/mail-client/mail-bridge.js')));
const { linkInfoFor } = await import(
    pathToFileURL(join(root, 'public/break_escape/js/minigames/landing-page-builder/landing-page-model.js')));

const scenario = JSON.parse(readFileSync(join(root, 'scenarios/test_phish_two_pages/scenario.json.erb'), 'utf8'));
const social = scenario.social;
const target = (id) => social.phishTargets.find((t) => t.id === id);
const PAGE = 'ava_pay_page';
const pageDef = social.landingPages.find((p) => p.id === PAGE);
const ctx = (priorFailures = 0) => ({
    accounts: social.mailClient.accounts, people: social.people, templates: social.templates,
    payloadKit: social.mailClient.payloadKit, priorFailures
});

// A saved page record (landing-page-model buildRecord shape) scored at `credibility`.
function record(credibility, { meets, gates = true, domainId = 'd_quill_look', brand = 'quill_payroll' } = {}) {
    return {
        pageId: PAGE, targetId: 'ava_phish',
        choices: { brand, purpose: 'p_payslip', domainId, logo: null, wording: null, fields: ['email', 'password'], padlock: true },
        credibility, gatesPassed: gates, meetsThreshold: meets, tellsFound: [], victim: null, built: true
    };
}
function mail({ sender = 'quill', pretext = 'pretext_link', subject = 's_payslip' } = {}) {
    return {
        fromAccount: 'agency', to: 'x', subject, link: 'kit_ava_page',
        headerFrom: { name: `${sender}_full`, address: `${sender}_address` },
        templates: { from: 'from_named', greeting: 'greet_generic', pretext, ask: 'ask_link' },
        slots: { sender_name: `${sender}_full`, sender_address: `${sender}_address`, document: 'payslip_link' }
    };
}
const withOnMiss = (habit, line) => () => ({ ...target('ava_phish'), replies: { ...target('ava_phish').replies, onMiss: line ? { habit, line } : { habit } } });

export const CASES = [
    ['weak 20', () => target('ava_phish'), () => record(20, { meets: false }), mail, 0],
    ['weak 45', () => target('ava_phish'), () => record(45, { meets: false }), mail, 0],
    ['weak 59', () => target('ava_phish'), () => record(59, { meets: false }), mail, 0],
    ['at 60', () => target('ava_phish'), () => record(60, { meets: true }), mail, 0],
    ['above 80', () => target('ava_phish'), () => record(80, { meets: true }), mail, 0],
    ['gate fail 80', () => target('ava_phish'), () => record(80, { meets: false, gates: false }), mail, 0],
    ['weak 59 unopened', () => target('ava_phish'), () => record(59, { meets: false }), () => mail({ sender: 'harbour_it', subject: 's_quick' }), 0],
    ['weak 59 repeat', () => target('ava_phish'), () => record(59, { meets: false }), mail, 2],
    ['weak 59 onMiss ask', withOnMiss('ask', 'Ava: Is this from Quill?'), () => record(59, { meets: false }), mail, 0],
    ['weak 59 onMiss ignore', withOnMiss('ignore'), () => record(59, { meets: false }), mail, 0],
    ['weak 59 wrong service', () => target('ava_phish'), () => record(59, { meets: false, brand: 'other_brand' }), mail, 0]
];

function sendThrough(t, rec, m, prior, timing) {
    window.gameState.globalVariables = { se_landing_pages: { [PAGE]: rec } };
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
    const g = window.gameState.globalVariables;
    return { jobs, replyScheduled: out.replyScheduled, gameResult: out.gameResult,
        page: g.se_landing_pages && g.se_landing_pages[PAGE], captures: g.se_captures || null };
}

export function snapshot() {
    const out = {};
    for (const [name, tf, rf, mf, prior] of CASES) {
        const t = tf();
        const m = { ...mf(), linkInfo: linkInfoFor(rf(), pageDef, 'kit_ava_page', t.id) };
        const result = evaluateMessage(t, m, ctx(prior));
        out[name] = JSON.parse(JSON.stringify({
            result,
            dataOnlyReply: dataOnlyReply(t, result, { priorFailures: prior }),
            dataOnlyText: dataOnlyText(t, result, social, m.templates.pretext),
            onSend: sendThrough(t, rf(), mf(), prior, 'onSend'),
            withReply: sendThrough(t, rf(), mf(), prior, 'withReply')
        }));
    }
    return out;
}

if (process.argv.includes('--write')) {
    writeFileSync(FIXTURE, JSON.stringify(snapshot(), null, 1) + '\n');
    console.log('wrote', FIXTURE);
} else if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    const base = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    const now = snapshot();
    test('the baseline covers every case', () => assert.deepEqual(Object.keys(base).sort(), CASES.map((c) => c[0]).sort()));
    for (const [name] of CASES) {
        test(`no nearThreshold, unchanged: ${name}`, () => assert.deepEqual(now[name], base[name]));
    }
}
