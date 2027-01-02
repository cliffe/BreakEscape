// Mythos at a person: the hooks the mail program offers a program working it for the player
// (judgeDraft, canSend, switchAccount's return, mountFoot, useJudgedForm). The real client and
// composer run in jsdom, set up as in mail-draft-account-switch.test.mjs.
// Run with: node test/js/mythos-mail-hooks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'mythos-mail-hooks-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of [
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
    'systems/phish-rules.js', 'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js', 'systems/mail-scheduler.js',
    'systems/mail-ink.js', 'minigames/mail-client/mail-client-minigame.js', 'systems/se-lure-send-client.js', 'minigames/mail-client/mail-reader.js',
    'minigames/mail-client/mail-data.js', 'minigames/mail-client/mail-notification.js',
    'minigames/mail-client/mail-composer.js', 'minigames/mail-client/mail-bridge.js', 'systems/captures.js',
    'minigames/landing-page-builder/landing-page-model.js'
]) { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8')); }

const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
console.log = () => {};
console.warn = () => {};
console.error = () => {};

const { MailClientMinigame } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-client-minigame.js')));
const { MailScheduler } = await import(pathToFileURL(join(dir, 'systems/mail-scheduler.js')));

function social() {
    return {
        people: [
            { id: 'hampshire', kind: 'cast', address: 'careers@ledgerwell.example', forms: { full: 'Chris Hampshire' } },
            { id: 'quill', kind: 'cast', address: 'quill@ledgerwell.example', forms: { full: 'Dana Quill' } }
        ],
        intelFacts: {
            hampshire_name: { text: 'Chris runs careers.', subject: 'hampshire', provides: [{ type: 'name', about: 'recipient', value: 'chris', label: 'Chris' }] },
            open_role: { text: 'An analyst role is open.', subject: 'hampshire', provides: [{ type: 'role', value: 'analyst', label: 'analyst' }] }
        },
        templates: {
            from_own: { part: 'from', text: '{account_name}', slots: [] },
            greet_generic: { part: 'greeting', text: 'Hello,', slots: [] },
            greet_named: { part: 'greeting', text: 'Hi {name},', slots: [{ id: 'name', type: 'name', about: 'recipient' }] },
            pretext_apply: { part: 'pretext', text: "I'm applying for the {role} role.", slots: [{ id: 'role', type: 'role' }], urgency: 'low' },
            pretext_enquiry: { part: 'pretext', text: 'I have an enquiry.', slots: [], urgency: 'low' },
            ask_review_cv: { part: 'ask', text: 'Could you review my CV?', slots: [] }
        },
        mailClient: {
            accounts: [
                { id: 'guest', address: 'guest@workstation.example', displayName: 'Operator', kind: 'given', person: null, mailbox: 'guest', spoofsFrom: true },
                { id: 'freemail', address: 'test@freemail.example', displayName: 'T. Test', kind: 'given', person: null, mailbox: 'freemail', spoofsFrom: false }
            ],
            mailboxes: [{ id: 'guest' }, { id: 'freemail' }],
            contacts: [
                { id: 'hampshire', person: 'hampshire', name: 'Chris Hampshire', addresses: ['careers@ledgerwell.example'], role: 'Careers', targetId: 'hampshire', accountIds: ['guest'] },
                { id: 'quill', person: 'quill', name: 'Dana Quill', addresses: ['quill@ledgerwell.example'], role: 'Office', accountIds: ['freemail'] }
            ],
            payloadKit: [{ id: 'kit_cv', label: 'CV.docx', kind: 'attachment' }],
            checklistTiming: 'onSend'
        },
        phishTargets: [{
            id: 'hampshire', address: 'careers@ledgerwell.example', character: null,
            subjects: [{ id: 's_application', text: 'Application', topic: 'recruitment' }],
            templateSets: { from: ['from_own'], greeting: ['greet_generic', 'greet_named'], pretext: ['pretext_apply', 'pretext_enquiry'], ask: ['ask_review_cv'] },
            requiredFactors: ['senderTrust'], outcome: { setGlobal: { phish_hampshire_landed: true } }
        }]
    };
}

function game(extra = []) {
    const sc = social();
    for (const id of extra) {
        sc.mailClient.accounts.push({ id, address: `${id}@freemail.example`, displayName: 'B', kind: 'given', person: null, mailbox: id, spoofsFrom: false });
        sc.mailClient.mailboxes.push({ id });
    }
    window.gameScenario = { social: sc };
    window.gameState = { globalVariables: { se_intel_hampshire_name: true, se_intel_open_role: true } };
    const scheduler = new MailScheduler({ now: () => 0 });
    scheduler.init({ scenario: window.gameScenario, saved: null });
    const open = () => {
        const host = document.getElementById('host');
        host.textContent = '';
        const scene = new MailClientMinigame(host, {
            social: sc, mailClient: sc.mailClient, accountIds: ['guest', 'freemail', ...extra], scheduler,
            mailState: scheduler.state, globals: window.gameState.globalVariables,
            maxSends: 3, returnTo: { sceneType: 'episode-runner' }
        });
        window.MinigameFramework = { currentMinigame: scene, endMinigame() {} };
        scene.init();
        scene.start();
        if (scene.account?.id !== 'guest') scene.switchAccount('guest');
        return scene;
    };
    return { scheduler, open };
}

function writeJudged(c) {
    c.selectContact('hampshire', true);
    c.chooseTemplate('greeting', 'greet_named');
    c.setSlot('name', 'chris');
    c.chooseTemplate('pretext', 'pretext_apply');
    c.setSlot('role', 'analyst');
}

const alerts = [];
window.gameAlert = (...a) => alerts.push(a);
window.showNotification = (...a) => alerts.push(a);

/** Everything a judgement could leave behind: mail state, globals, what is drawn and what was shouted. */
const snapshot = (s) => JSON.stringify([s.mailState, window.gameState.globalVariables, s.gameContainer.innerHTML, alerts.length]);

test('judgeDraft gives the send path\'s verdict and leaves nothing behind', () => {
    const { open } = game();
    const s = open();
    s.openCompose();
    writeJudged(s.composer);
    const message = s.composer.buildMessage();
    const before = snapshot(s);
    const verdict = s.judgeDraft(message);
    assert.equal(snapshot(s), before);
    assert.equal(verdict.landed, s._liveJudge(message).landed);
    assert.ok(Array.isArray(verdict.factors) && verdict.factors.some((f) => f.id === 'senderTrust'));
    assert.equal(s.judgeDraft({ ...message, targetId: null }), null);
    s.cleanup();
});

test('canSend: yes on an open draft, and it shows nothing', () => {
    const { open } = game();
    const s = open();
    s.openCompose();
    writeJudged(s.composer);
    const before = snapshot(s);
    assert.deepEqual(s.canSend(), { ok: true, why: '' });
    assert.equal(snapshot(s), before);
    s.cleanup();
});

test('canSend: no at the send cap and in a read-only mailbox, with a reason', () => {
    const { open } = game();
    const s = open();
    s.sentThisSession = 3;
    assert.equal(s.canSend().ok, false);
    assert.ok(s.canSend().why);
    s.sentThisSession = 0;
    s.params.readOnly = true;
    assert.equal(s.canSend().ok, false);
    assert.ok(s.canSend().why);
    s.cleanup();
});

test('canSend: a recipient who has stopped reading, found without the lockout alert', () => {
    const { open } = game();
    const s = open();
    s.social.phishTargets[0].character = 'chris_npc';
    window.socialInfluence = {
        isLockedOut: (id, channel) => id === 'chris_npc' && channel === 'email',
        getCharacterConfig: () => ({ displayName: 'Chris' })
    };
    s.openCompose();
    writeJudged(s.composer);
    const before = snapshot(s);
    assert.deepEqual(s.canSend(), { ok: false, why: 'Chris will not read your mail right now.' });
    assert.equal(s.canSend(s.composer.buildMessage()).ok, false);
    assert.equal(snapshot(s), before);
    delete window.socialInfluence;
    assert.equal(s.canSend().ok, true);
    s.cleanup();
});

test('switchAccount hands back the new composer while Compose is open, true while it is shut', () => {
    const { open } = game();
    const s = open();
    assert.equal(s.switchAccount('freemail'), true);
    assert.equal(s.switchAccount('guest'), true);
    s.openCompose();
    const old = s.composer;
    const next = s.switchAccount('freemail');
    assert.ok(next && next === s.composer && next !== old);
    assert.equal(next.account.id, 'freemail');
    assert.equal(s.switchAccount('freemail'), false, 'already on it');
    assert.equal(s.switchAccount('nobody'), false);
    s.cleanup();
});

test('mountFoot puts the strip in the mail program and marks it, and Compose opens as before', () => {
    const { open } = game();
    const s = open();
    assert.equal(s.root.classList.contains('mail-client--mythos'), false, 'the player\'s own mail is unmarked');
    const strip = document.createElement('div');
    assert.equal(s.mountFoot(null), false);
    assert.equal(s.mountFoot(strip), true);
    assert.equal(strip.parentNode, s.root);
    assert.ok(s.root.classList.contains('mail-client--mythos'));
    s.openCompose();
    assert.ok(s.composeOpen);
    s.switchAccount('freemail');
    assert.equal(strip.parentNode, s.root, 'the strip outlives an account switch');
    s.cleanup();
});

/** A contact who offers suggested replies ('ink'), blanks ('none') or both. */
function withReplies(mode) {
    const { open } = game();
    const s = open();
    s.openCompose();
    s.composer.opts.inkMode = () => mode;
    s.composer.opts.ink = { labels: { writeYourOwn: 'Write your own' }, prepare: () => new Promise(() => {}) };
    s.composer.selectContact('hampshire', true);
    return s;
}

test('useJudgedForm does what "Write your own" does', () => {
    const s = withReplies('both');
    assert.equal(s.composer._inkActive(), true);
    assert.equal(s.composer.useJudgedForm(), true);
    assert.equal(s.composer._inkActive(), false);
    assert.equal(s.composer.judgedChosen, true);
    assert.equal(s.composer.useJudgedForm(), true);
    s.cleanup();
});

test('useJudgedForm: false where there are only suggested replies, and nothing to do for a plain contact', () => {
    const only = withReplies('ink');
    assert.equal(only.composer.useJudgedForm(), false);
    assert.equal(only.composer.judgedChosen, false);
    only.cleanup();
    const plain = withReplies('none');
    const html = plain.root.innerHTML;
    assert.equal(plain.composer.useJudgedForm(), true);
    assert.equal(plain.root.innerHTML, html);
    plain.cleanup();
});
