// Finding 55: a half-written message belongs to the account it was written from. Switching
// account and back brings it back with its blanks and attachment; a send clears it; a second
// game (its own mail state) never sees it. The real client and composer run in jsdom.
// Run with: node test/js/mail-draft-account-switch.test.mjs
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
const dir = mkdtempSync(join(tmpdir(), 'mail-draft-switch-'));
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

function writeHalf(c) {
    c.selectContact('hampshire', true);
    c.chooseTemplate('greeting', 'greet_named');
    c.setSlot('name', 'chris');
    c.chooseTemplate('pretext', 'pretext_apply');
    c.setSlot('role', 'analyst');
    c.setAttachment('kit_cv');
}

function assertHalf(c, label) {
    const d = c.draft();
    assert.equal(d.contactId, 'hampshire', `${label}: recipient`);
    assert.equal(d.templates.greeting, 'greet_named', `${label}: greeting`);
    assert.equal(d.templates.pretext, 'pretext_apply', `${label}: pretext`);
    assert.equal(d.slots.name, 'chris', `${label}: greeting blank`);
    assert.equal(d.slots.role, 'analyst', `${label}: pretext blank`);
    assert.equal(d.attachment, 'kit_cv', `${label}: attachment`);
}

test('55: switching account and straight back brings the draft back whole', () => {
    const { open } = game();
    const s = open();
    s.openCompose();
    writeHalf(s.composer);
    assert.ok(s.switchAccount('freemail'));
    assert.ok(s.switchAccount('guest'));
    assert.ok(s.composeOpen);
    assertHalf(s.composer, 'after away and back');
    s.cleanup();
});

test('55: an edit made on the other account does not wipe the parts it could not carry', () => {
    const { open, scheduler } = game();
    const s = open();
    s.openCompose();
    writeHalf(s.composer);
    s.switchAccount('freemail');
    s.composer.setAttachment('kit_cv');   // a touch on the other account
    s.switchAccount('guest');
    assertHalf(s.composer, 'after an edit away');
    assert.equal(scheduler.state.drafts.guest.templates.pretext, 'pretext_apply', 'saved draft keeps the pretext');
    s.cleanup();
});

test('55: the draft survives closing Compose on the other account and reopening on its own', () => {
    const { open } = game();
    const s = open();
    s.openCompose();
    writeHalf(s.composer);
    s.closeCompose();
    s.switchAccount('freemail');
    s.openCompose();
    s.closeCompose();
    s.switchAccount('guest');
    s.openCompose();
    assertHalf(s.composer, 'reopened on its own account');
    s.cleanup();
});

test('55: sending clears the draft, including the account it was carried from', () => {
    const { open, scheduler } = game();
    const s = open();
    s.openCompose();
    writeHalf(s.composer);
    s.composer.chooseTemplate('ask', 'ask_review_cv');
    s._clearDraft();   // what a judged send does for the open account
    assert.equal(scheduler.state.drafts.guest, undefined);
    s.closeCompose();
    s.openCompose();
    assert.notEqual(s.composer.draft().templates.pretext, 'pretext_apply', 'Compose starts fresh after a send');
    // Carried to freemail and sent from there: guest's copy goes too.
    writeHalf(s.composer);
    s.switchAccount('freemail');
    s._clearDraft();
    assert.equal(scheduler.state.drafts.guest, undefined, 'the source account no longer holds the sent draft');
    s.cleanup();
});

test('55: a second game never sees the first game\'s draft', () => {
    const one = game();
    const s = one.open();
    s.openCompose();
    writeHalf(s.composer);
    s.cleanup();
    const two = game();
    const t = two.open();
    t.openCompose();
    assert.notEqual(t.composer.draft().templates.pretext, 'pretext_apply');
    assert.equal(two.scheduler.state.drafts.guest, undefined);
    t.cleanup();
});

test('m3: carried through a second account untouched to a third, a send clears the first and third drafts', () => {
    const { open, scheduler } = game(['burner']);
    const s = open();
    s.openCompose();
    writeHalf(s.composer);
    assert.ok(s.switchAccount('freemail'));
    assert.ok(s.switchAccount('burner'));
    assert.equal(s.composer.carriedFrom, 'guest', 'still the first account\'s draft');
    s._clearDraft();   // what a judged send does for the open account
    assert.equal(scheduler.state.drafts.burner, undefined);
    assert.equal(scheduler.state.drafts.guest, undefined);
    s.cleanup();
});
