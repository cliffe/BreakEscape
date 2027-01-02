// After "Attach to email": the player lands back on the email with the page attached, and what
// they had typed is still there. From the laptop desktop, Mail opens at an email with the page,
// or the desktop says the page is attached.
// Run with: node test/js/laptop-page-attach-return.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'page-attach-return-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
cpSync(join(here, '../../public/break_escape/js'), dir, { recursive: true });
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const imp = (rel) => import(pathToFileURL(join(dir, rel)));
const { MailClientMinigame } = await imp('minigames/mail-client/mail-client-minigame.js');
const data = await imp('minigames/mail-client/mail-data.js');
const apps = await imp('minigames/container/laptop-apps.js');
const { ContainerMinigame } = await imp('minigames/container/container-minigame.js');
const { unreadMail } = await imp('minigames/container/laptop-home.js');
const model = await imp('minigames/landing-page-builder/landing-page-model.js');

const ATTACHED = 'Page attached: sign-in page. Fill in any blanks, then press Send.';
const target = (id) => ({
    id, address: `${id}@freight.example`,
    subjects: [{ id: 's1', text: 'Pay' }, { id: 's2', text: 'Hello' }],
    templateSets: { from: ['from_own'], greeting: ['greet'], pretext: ['pre'], ask: ['ask'] }
});
const social = () => ({
    people: [],
    intelFacts: {},
    templates: {
        from_own: { part: 'from', text: '{account_name}', slots: [] },
        greet: { part: 'greeting', text: 'Hello,', slots: [] },
        pre: { part: 'pretext', text: 'Your payslip is ready.', slots: [] },
        ask: { part: 'ask', text: 'Please sign in.', slots: [] }
    },
    phishTargets: [target('ava'), target('ben')],
    landingPages: [
        { id: 'ava_page', targets: { ava: {} }, brands: [] },
        { id: 'ben_page', targets: { ben: {} }, brands: [] }
    ]
});
const config = () => ({
    accounts: [{ id: 'guest', address: 'g@x.example', displayName: 'Op', kind: 'given', person: null, mailbox: 'guest', spoofsFrom: true }],
    mailboxes: [{ id: 'guest' }],
    // Ben first, so a fresh email would otherwise be addressed to the wrong person
    contacts: [
        { id: 'ben', name: 'Ben Osei', addresses: ['ben@freight.example'], targetId: 'ben' },
        { id: 'ava', name: 'Ava Lee', addresses: ['ava@freight.example'], targetId: 'ava' }
    ],
    payloadKit: [
        { id: 'kit_ava', label: 'sign-in page', kind: 'link', landingPageId: 'ava_page' },
        { id: 'kit_ben', label: 'sign-in page', kind: 'link', landingPageId: 'ben_page' }
    ],
    bodyMode: 'freeText'
});

let scene = null;
function openMail(params = {}, { mailState = data.emptyMailState(), built = ['ava_page'], mailClient = config() } = {}) {
    scene?.cleanup();
    document.body.textContent = '';
    const host = document.body.appendChild(document.createElement('div'));
    window.gameState = { globalVariables: { se_landing_pages: Object.fromEntries(built.map((p) => [p, { built: true }])) } };
    scene = new MailClientMinigame(host, { social: social(), mailClient, mailState, accountIds: ['guest'], ...params });
    window.MinigameFramework = { currentMinigame: scene, endMinigame() { scene.cleanup(); } };
    scene.init();
    scene.start();
    return { host, mailState };
}
const line = (host) => host.querySelector('.mail-compose-attached')?.textContent ?? null;
const halfWritten = (contactId) => ({
    contactId, to: `${contactId}@freight.example`, subject: 's2', templates: { pretext: 'pre' },
    slots: {}, attachment: null, link: null, freeText: 'See you Friday'
});
const stateWith = (draft) => ({ ...data.emptyMailState(), drafts: { guest: draft } });

test('back from the builder to a half-written email: typed text kept, page attached and named at the top', () => {
    const { host, mailState } = openMail({ reopenCompose: true, attachLinkKit: 'kit_ava' }, { mailState: stateWith(halfWritten('ava')) });
    const c = scene.composer;
    assert.equal(c.link, 'kit_ava');
    assert.equal(c.freeText, 'See you Friday');
    assert.equal(c.subjectId, 's2');
    assert.equal(mailState.drafts.guest.freeText, 'See you Friday');
    assert.equal(line(host), ATTACHED);
    assert.equal(host.querySelector('.mail-compose-title').nextElementSibling.className, 'mail-compose-attached');
    // taking the page off takes the line off
    host.querySelector('.mail-compose-link').click();
    assert.equal(line(host), null);
});

test('from the desktop with no draft: a new email to the person the page is for, page attached', () => {
    const { host } = openMail({ attachPageId: 'ava_page', attachTargetId: 'ava' });
    assert.equal(scene.composer.contactId, 'ava');
    assert.equal(scene.composer.link, 'kit_ava');
    assert.equal(line(host), ATTACHED);
});

test('from the desktop with a half-written email to the same person: nothing typed is lost', () => {
    openMail({ attachPageId: 'ava_page', attachTargetId: 'ava' }, { mailState: stateWith(halfWritten('ava')) });
    const c = scene.composer;
    assert.deepEqual([c.link, c.freeText, c.subjectId, c.choice.pretext], ['kit_ava', 'See you Friday', 's2', 'pre']);
});

test('from the desktop with a half-written email to someone else: it is left alone and says why', () => {
    const { host, mailState } = openMail({ attachPageId: 'ava_page', attachTargetId: 'ava' }, { mailState: stateWith(halfWritten('ben')) });
    const c = scene.composer;
    assert.deepEqual([c.contactId, c.link, c.freeText], ['ben', null, 'See you Friday']);
    assert.equal(mailState.drafts.guest.contactId, 'ben');
    assert.equal(line(host), 'Your page is made for Ava. This email is to someone else, so it is not attached. To use it, write to Ava.');
});

test('a person not yet in contacts: the line names them and says so', () => {
    const cfg = config();
    cfg.contacts = cfg.contacts.filter((c) => c.id !== 'ava');
    const { host } = openMail({ attachPageId: 'ava_page', attachTargetId: 'ava', attachTargetName: 'Ava' }, { mailClient: cfg });
    assert.equal(scene.composer.link, null);
    assert.match(line(host), /^Your page is made for Ava, who is not in your contacts yet, so it is not attached\./);
    assert.doesNotMatch(line(host), /another/);
});

test('no account, or no link for the page: Mail says why in its notice', () => {
    const locked = config();
    locked.accounts[0].unlockedBy = 'not_yet';
    const noKit = config();
    noKit.payloadKit = [];
    for (const [cfg, want] of [[locked, 'Set up a mail account first, then send the page.'],
        [noKit, 'This page cannot be sent from this mail account.']]) {
        const { host } = openMail({ attachPageId: 'ava_page', attachTargetId: 'ava' }, { mailClient: cfg });
        assert.equal(scene.composeOpen, false);
        assert.equal(host.querySelector('.mail-notice').textContent, want);
    }
});

test('the page line is announced once, and a second attach keeps one link', () => {
    const first = openMail({ attachPageId: 'ava_page', attachTargetId: 'ava' });
    const role = () => first.host.querySelector('.mail-compose-attached').getAttribute('role');
    assert.equal(role(), 'status');
    scene.composer.render();
    assert.equal(role(), null);
    openMail({ attachPageId: 'ava_page', attachTargetId: 'ava' }, { mailState: stateWith({ ...halfWritten('ava'), link: 'kit_ava' }) });
    assert.equal(scene.composer.link, 'kit_ava');
});

test('a draft to another "both" contact keeps its view; an ink-only target is started and told why', async () => {
    openMail();
    scene.openCompose();
    const c = scene.composer;
    const kit = config().payloadKit[0];
    let mode = 'both';
    c.opts.inkMode = () => mode;
    c.opts.ink = { labels: {}, prepare: async () => ({ state: 'none', options: [] }) };
    c.selectContact('ben', false);
    c._draftRestored = true;
    c.attachFromDesktop(kit, 'ava', 'Ava');
    assert.equal(c.judgedChosen, false);
    mode = 'ink';
    c._draftRestored = false;
    c.attachFromDesktop(kit, 'ava', 'Ava');
    await tick();
    assert.equal(c.ink.state, 'none');
    assert.equal(c.root.querySelector('.mail-compose-attached').textContent, 'Ava only gets plain emails, so the page is not attached.');
});

const MAIL_APP = { id: 'm', type: 'notes', name: 'Mail', laptopApp: { kind: 'mail' }, minigameData: { accountIds: ['guest'] } };
const PAGE_APP = { id: 'p', type: 'notes', name: 'Pages', laptopApp: { kind: 'page-builder' }, minigameData: { landingPageId: 'ava_page' } };
const NOTICE = model.pageString(null, 'attachedOpenMail');
const tick = () => new Promise((r) => setTimeout(r, 0));

async function attachOnDesktop(contents, result, busy = null) {
    const calls = { mail: [], notice: [] };
    let done = null;
    const w = {
        MinigameFramework: { currentMinigame: busy },
        startLandingPageBuilder: (sprite, options) => { done = options.onComplete; },
        startMailClientMinigame: (sprite, options) => calls.mail.push([sprite.scenarioData.id, options])
    };
    apps.start(PAGE_APP, { contents, notice: (m) => calls.notice.push(m) }, w);
    done(true, result);
    await tick();
    return calls;
}

test('desktop route: Attach opens Mail; closing without attaching does not', async () => {
    const attached = await attachOnDesktop([PAGE_APP, MAIL_APP], { saved: true, targetId: 'ava', targetFirstName: 'Ava', attachedNotice: NOTICE });
    assert.deepEqual(attached.mail, [['m', { attachPageId: 'ava_page', attachTargetId: 'ava', attachTargetName: 'Ava' }]]);
    assert.deepEqual(attached.notice, []);
    const closed = await attachOnDesktop([PAGE_APP, MAIL_APP], { saved: false });
    assert.deepEqual([closed.mail, closed.notice], [[], []]);
});

test('with no Mail app on the laptop, the desktop is given the message', async () => {
    assert.equal(NOTICE, 'Page attached. Open Mail to send it.');
    const calls = await attachOnDesktop([PAGE_APP], { saved: true, targetId: 'ava', attachedNotice: NOTICE });
    assert.deepEqual([calls.mail, calls.notice], [[], [NOTICE]]);
});

test('a Mail that cannot send, or is not shown yet, is not told to be opened', async () => {
    const result = { saved: true, targetId: 'ava', attachedNotice: NOTICE,
        attachedNoSendNotice: model.pageString(null, 'attachedNoSendMail') };
    for (const mail of [{ ...MAIL_APP, minigameData: { readOnly: true } },
        { ...MAIL_APP, laptopApp: { kind: 'mail', showWhen: { global: 'not_yet' } } }]) {
        const calls = await attachOnDesktop([PAGE_APP, mail], result);
        assert.deepEqual([calls.mail, calls.notice], [[], ['Page attached. Send it from a mail terminal.']]);
    }
});

test('something else open at once: the desktop is still given the message', async () => {
    const calls = await attachOnDesktop([PAGE_APP, MAIL_APP],
        { saved: true, targetId: 'ava', attachedNotice: NOTICE }, {});
    assert.deepEqual([calls.mail, calls.notice], [[], [NOTICE]]);
});

test('the desktop that comes back after the builder is handed the message', async () => {
    const reopened = [];
    let handler = null;
    let done = null;
    window.eventDispatcher = { on: (n, fn) => { if (n === 'minigame_completed') handler = fn; }, off: () => {}, emit: () => {} };
    window.MinigameFramework = { currentMinigame: null };
    window.startLandingPageBuilder = (sprite, options) => { done = options.onComplete; window.MinigameFramework.currentMinigame = {}; };
    window.startContainerMinigame = (...args) => reopened.push(args);
    const desktop = { containerItem: { scenarioData: { id: 'lap' } }, contents: [PAGE_APP], complete() {} };
    ContainerMinigame.prototype.openLaptopApp.call(desktop, PAGE_APP);
    window.MinigameFramework.currentMinigame = null;
    done(true, { saved: true, targetId: 'ava', attachedNotice: NOTICE });
    handler({ success: true });
    await tick();
    await tick();
    assert.equal(reopened.length, 1);
    assert.deepEqual(reopened[0][5], { laptopNotice: NOTICE });
});

test('a delivered email redraws the open desktop', () => {
    const on = [];
    window.eventDispatcher = { on: (n) => on.push(n), off: () => {} };
    window.laptopApps = null;
    ContainerMinigame.prototype.watchLaptop.call({ contents: [] });
    assert.ok(on.includes('mail_delivered'));
});

test('the Mail icon count is the unread inbox mail of the app\'s own accounts', () => {
    const box = (...m) => ({ messages: m });
    const w = {
        gameScenario: { social: { mailClient: { accounts: [{ id: 'guest', address: 'g@x.example', mailbox: 'guest' }, { id: 'other', address: 'o@x.example', mailbox: 'other' }] } } },
        mailState: { mailboxes: { guest: box({ read: false }, { read: true }, { folder: 'sent', read: false }), other: box({ read: false }) } }
    };
    assert.equal(unreadMail(MAIL_APP, w), 1);
    assert.equal(unreadMail(PAGE_APP, w), 0);
    // An account with no mailbox field counts; a locked one does not; an empty list means all
    const cfg = w.gameScenario.social.mailClient;
    cfg.accounts = [{ id: 'guest', address: 'g@x.example' }, { id: 'other', address: 'o@x.example', unlockedBy: 'got_other' }];
    assert.equal(unreadMail(MAIL_APP, w), 1);
    const all = { ...MAIL_APP, minigameData: { accountIds: [] } };
    assert.equal(unreadMail(all, w), 1);
    w.gameState = { globalVariables: { got_other: true } };
    assert.equal(unreadMail(all, w), 2);
});
