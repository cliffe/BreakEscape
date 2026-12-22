// S7 R2-5: a flag-lock unlock answer carries `rewards` with a grant_fact and its `entry`; the real
// ApiClient.unlock hands them to the real applyActions, so the fact has its words at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync, mkdirSync, rmSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
globalThis.window = { gameAlert() {}, gameScenario: { social: { intelFacts: {} } } };
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'api-unlock-fact-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
mkdirSync(join(dir, 'systems')); mkdirSync(join(dir, 'utils'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
writeFileSync(join(dir, 'config.js'), 'export const getApiBase = () => "/api";\nexport const getCsrfToken = () => "t";\n');
const copy = (rel) => writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
copy('api-client.js'); copy('systems/apply-actions.js');
for (const f of ['display-dashes', 'author-html', 'escape-html', 'lock-scope-refusal', 'flag-wording']) copy(`utils/${f}.js`);
writeFileSync(join(dir, 'utils/conditional-text.js'), 'export function resolveObjectField(o, k) { return o && o[k]; }\n');
writeFileSync(join(dir, 'systems/global-writer.js'), 'export function writeGlobal() {}\n');
writeFileSync(join(dir, 'systems/social-intel.js'),
    'export function grantFact(fact, opts) { (globalThis.__granted ||= []).push(fact);'
    + " return { granted: true, label: 'L', readiness: { newlyReady: [] } }; }\n"
    + "export function readyToastText() { return ''; }\nexport function readyToastTitle() { return ''; }\n");
const { ApiClient } = await import(pathToFileURL(join(dir, 'api-client.js')));

test('R2-5: an unlock answer with a grant_fact reward merges its entry and grants the fact', async () => {
    const entry = { text: 'Dana was born in 1990', label: 'Dana born 1990', source: 'flag', subject: 'dana' };
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ success: true, rewards: [{ type: 'grant_fact', fact: 'dana_year', entry }] }) });
    await ApiClient.unlock('object', 'safe1', 'flag{x}', 'flag');
    assert.deepEqual(window.gameScenario.social.intelFacts.dana_year, entry);
    assert.deepEqual(globalThis.__granted, ['dana_year']);
});

test('R2-5: an answer with no rewards, or no grant_fact, does nothing extra', async () => {
    globalThis.__granted = [];
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ success: true, rewards: [{ type: 'hint', message: 'x' }] }) });
    await ApiClient.unlock('object', 'safe1', 'flag{x}', 'flag');
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ success: true }) });
    await ApiClient.unlock('object', 'safe1', 'flag{x}', 'flag');
    assert.deepEqual(globalThis.__granted, []);
});

test('EQ13 R1 minor 2: an unlock answer with a grant_facts reward merges its entries and grants each fact once', async () => {
    globalThis.__granted = [];
    const toasts = [];
    window.gameAlert = (...a) => toasts.push(a);
    const entries = {
        c_b_flag: { text: 'B was logged in.', label: 'Server log', deduction: { suspect: 'ded_b', clue: 'login' } },
        plain_fact: { text: 'Not a cell.', label: 'Plain' }
    };
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ success: true,
        rewards: [{ type: 'grant_facts', facts: ['c_b_flag', 'plain_fact'], entries, place: 'the server logs' },
            { type: 'unknown', data: { type: 'grant_facts', facts: ['other_fact'] } }] }) });
    await ApiClient.unlock('object', 'station', 'flag{x}', 'flag');
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(window.gameScenario.social.intelFacts.c_b_flag, entries.c_b_flag);
    assert.deepEqual(window.gameScenario.social.intelFacts.plain_fact, entries.plain_fact);
    assert.deepEqual(globalThis.__granted, ['c_b_flag', 'plain_fact'], 'each fact once; the unknown reward is left alone');
    assert.equal(window.gameScenario.social.intelFacts.other_fact, undefined);
    assert.deepEqual(toasts.map((t) => t[0]), ['Noted: 2 clues from the server logs']);
    window.gameAlert = () => {};
});

// pc-open R1 M2: unlock-system.js must know a late answer came through a second-step pane
test('the final answer of a second step is marked afterSecondStep, a plain one is not', async () => {
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ success: false, secondStep: true }) });
    window.lockStep = { run: async () => ({ success: true }) };
    assert.equal((await ApiClient.unlock('object', 'safe1', null, 'unlocked')).afterSecondStep, true);
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ success: true }) });
    assert.equal((await ApiClient.unlock('object', 'safe1', null, 'unlocked')).afterSecondStep, undefined);
    delete window.lockStep;
});
