// CA R5 E2: the skip-path claims guard. test/fixtures/ca_debrief_claims.json lists lines a CA debrief
// or flip may only say when the learner did something optional. This renders the real flip and debrief
// with the minimum-path globals (the scenario's declared defaults: nothing optional done) and fails if
// a claimed fragment shows while its `requires` is false. Entries with `pending` are listed, not enforced.
// Run with: node --test test/js/ca-debrief-skip-path.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';
import { renderScenario } from './helpers/mapping-sim.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const claims = JSON.parse(readFileSync(join(root, 'test/fixtures/ca_debrief_claims.json'), 'utf8')).claims;

const dir = mkdtempSync(join(tmpdir(), 'ca-skip-path-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/episode-runner/flip-view.js', 'utils/global-condition.js', 'utils/parse-literal.js', 'minigames/episode-runner/debrief-view.js',
    'minigames/inbox-triage/triage-flags.js', 'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js',
    'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-scoring.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js', 'utils/display-dashes.js', 'ui/influence-bar.js',
    'systems/social-influence.js', 'systems/phish-rules.js', 'systems/global-writer.js', 'utils/escape-html.js', 'utils/author-html.js'
]) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {};
console.warn = () => {};
window.gameState = { globalVariables: {} };
const mod = (rel) => import(pathToFileURL(join(dir, rel)));
const { renderFlipView } = await mod('minigames/episode-runner/flip-view.js');
const { renderDebrief } = await mod('minigames/episode-runner/debrief-view.js');
const { evaluateActionCondition } = await mod('utils/global-condition.js');

const sent = { id: 's', kind: 'email', playerSent: true, from: { name: 'A', address: 'a@x.example' }, to: 'b@x.example', subject: 'Hi', time: '09:00', body: 'Body', links: [], attachments: [], truth: { isPhish: true, flags: ['senderTrust'] } };

/** Every learner-facing line the flip and debrief draw for `strings` under `globals`. */
export function renderedText(strings, globals, haul = null) {
    document.body.textContent = '';
    const a = document.createElement('div'); const b = document.createElement('div');
    document.body.append(a, b);
    renderFlipView(a, { message: sent, strings, globals, haul, onContinue() {} });
    renderDebrief(b, { result: { answers: [], score: 0, total: 0 }, set: { messages: [] }, strings, globals, onFinish() {} });
    return document.body.textContent;
}

test('the claims fixture is well formed', () => {
    assert.ok(claims.length > 0);
    for (const c of claims) {
        assert.match(c.episode, /^ca/);
        assert.ok(typeof c.fragment === 'string' && c.fragment.length > 2, 'fragment');
        assert.ok(typeof c.requires === 'string' && c.requires.includes('globalVars.'), 'requires is a global condition');
    }
});

test('guard self-check: an unconditional claim is caught, a conditional one is not', () => {
    const claimed = { flipDefenderLine: 'You played the voicemail.' };
    assert.match(renderedText(claimed, {}).toLowerCase(), /voicemail/);
    const gated = { flipDefenderLine: [{ condition: 'globalVars.heard === true', text: 'You played the voicemail.' }, { text: 'Fine.' }] };
    assert.doesNotMatch(renderedText(gated, {}).toLowerCase(), /voicemail/);
    assert.match(renderedText(gated, { heard: true }).toLowerCase(), /voicemail/);
});

test('guard self-check: a haul row shows only while its condition holds', () => {
    const haul = [{ condition: 'globalVars.took === true', label: 'Sign-ins', value: 'Two captured.' }];
    assert.doesNotMatch(renderedText({}, {}, haul), /Two captured/);
    assert.match(renderedText({}, { took: true }, haul), /Two captured/);
});

for (const c of claims) {
    const { scenario, error } = renderScenario(c.episode);
    const skip = error ? `render failed: ${String(error).slice(0, 80)}` : (c.pending ? `pending ${c.pending}` : false);
    test(`${c.episode}: "${c.fragment}" is not said on the skip path`, { skip }, () => {
        const ep = scenario.social.awarenessEpisode;
        const globals = {};
        for (const [k, v] of Object.entries(scenario.globalVariables || {})) globals[k] = v;
        assert.equal(evaluateActionCondition(c.requires, globals), false, 'the minimum path must not satisfy requires');
        const text = renderedText(ep.strings || {}, globals, ep.flipHaul || null).toLowerCase();
        assert.ok(!text.includes(c.fragment.toLowerCase()), `"${c.fragment}" shows on the skip path of ${c.episode}`);
    });
}
