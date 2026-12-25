// Captures the `.tri-actions` HTML the inbox-triage overlay renders at a given git ref, for the
// verdict hint layer's `mode: "always"` snapshot test (test/js/triage-hint-layer.test.mjs).
// Usage: node test/js/fixtures/capture_triage_actions_always.mjs <git-ref>
// Writes test/js/fixtures/triage_actions_always.json. Not run by bin/test-js (it only runs test/js/*.test.mjs).
import { writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { JSDOM } from 'jsdom';

const ref = process.argv[2];
if (!ref) { console.error('usage: capture_triage_actions_always.mjs <git-ref>'); process.exit(2); }
const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '../../..');
const COPY = [
    'minigames/helpers/step-stepper.js',
    'utils/scroll-cue.js', 'minigames/inbox-triage/inbox-triage-minigame.js', 'minigames/inbox-triage/triage-scoring.js', 'minigames/inbox-triage/triage-result.js',
    'minigames/inbox-triage/triage-messages.js', 'minigames/inbox-triage/triage-flags.js',
    'minigames/inbox-triage/triage-kinds.js', 'minigames/inbox-triage/triage-callback.js', 'minigames/landing-page-builder/landing-page-render.js', 'minigames/landing-page-builder/landing-page-model.js', 'minigames/inbox-triage/triage-comparison.js',
    'minigames/inbox-triage/header-panel.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js',
    'utils/global-condition.js', 'minigames/episode-runner/debrief-view.js', 'minigames/episode-runner/flip-view.js'
];
const dir = mkdtempSync(join(tmpdir(), 'triage-actions-capture-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of COPY) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), execFileSync('git', ['-C', repo, 'show', `${ref}:public/break_escape/js/${rel}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
}
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
console.log = () => {}; console.warn = () => {};
window.MinigameFramework = { currentMinigame: null, endMinigame() {} };
window.gameState = { globalVariables: {} };
const { InboxTriageMinigame } = await import(pathToFileURL(join(dir, 'minigames/inbox-triage/inbox-triage-minigame.js')));

const email = { id: 'm1', from: { name: 'Marsh End Eggs', address: 'orders@marshend.example' }, to: 'you@brightwell.example', subject: 'Order 4471', time: '09:00', body: 'Thanks for the order.', auth: { spf: 'pass', dkim: 'pass', dmarc: 'pass' }, truth: { isPhish: false, flags: [], whyFine: { default: 'The supplier you order from.' } } };
const call = { id: 'c1', kind: 'call', callerId: 'Gordon McLeish, Claims', time: '09:20', transcript: [{ who: 'Caller', text: 'Can you reset it?' }], truth: { isPhish: false, flags: [] } };
const push = { id: 'p1', kind: 'push', time: '23:52', push: { app: 'Authenticator', request: 'Are you trying to sign in?', account: 'you@quayholt.example', location: 'Unknown', device: 'Windows PC' }, truth: { isPhish: true, flags: ['unrequested_mfa_push'] } };
const voicemail = { id: 'v1', kind: 'voicemail', from: { name: 'Dana Okafor (CEO)', address: '+44 20 7946 0000' }, time: '08:30', duration: '0:41', transcript: 'Call me back.', truth: { isPhish: true, flags: [] } };
const base = (id, messages, over = {}) => ({ id, title: id, stage: 'training', scoringProfile: 'awareness', verifyVerdict: true, feedbackMode: 'immediate', confirmPrompt: false, outcome: { setGlobalPrefix: `${id}_`, passPercent: 0 }, messages, ...over });
const cases = [
    { name: 'email_verify_noskin', set: base('c1', [email]), params: {} },
    { name: 'call_ca12_labels_noskin', set: base('c2', [call], { labels: { callActions: { comply: { label: 'Let them in', hint: 'I would let them in.' }, escalate: { label: 'Report' }, refuse: { label: 'Turn away' }, verify_callback: { label: 'Check first', hint: 'I would check first.' } } } }), params: {} },
    { name: 'push_noskin', set: base('c3', [push]), params: {} },
    { name: 'voicemail_noskin', set: base('c4', [voicemail]), params: {} },
    { name: 'email_verify_awareness_pre', set: base('c5', [email], { stage: 'pre' }), params: { skin: 'awareness', stage: 'pre' } },
    { name: 'call_awareness_post', set: base('c6', [call], { stage: 'post' }), params: { skin: 'awareness', stage: 'post' } }
];
const out = [];
for (const c of cases) {
    document.body.innerHTML = '';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const s = new InboxTriageMinigame(container, { set: c.set, social: { triageSets: [c.set] }, ...c.params });
    s._sceneType = 'inbox-triage';
    window.MinigameFramework.currentMinigame = s;
    s.init(); s.start();
    const click = (n) => n.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    click(container.querySelector('.tri-start'));
    click(container.querySelector(`.mail-row[data-id="${c.set.messages[0].id}"]`));
    const html = container.querySelector('.tri-actions')?.outerHTML;
    if (!html) throw new Error(`no .tri-actions for ${c.name}`);
    out.push({ name: c.name, set: c.set, params: c.params, actionsHtml: html });
    s.cleanup();
}
const file = join(here, 'triage_actions_always.json');
writeFileSync(file, JSON.stringify({
    capturedFrom: ref,
    _note: 'Captured from the engine at capturedFrom with capture_triage_actions_always.mjs. Re-capture only if main changes the verdict row, with the script run against main\'s hash (no need to revert this branch).',
    cases: out
}, null, 2) + '\n');
process.stdout.write(`wrote ${file} (${out.length} cases from ${ref})\n`);
process.exit(0);
