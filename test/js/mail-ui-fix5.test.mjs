// Mail screens, fix audit 3 (findings 50 to 67): the composer and mail client friction fixes.
// Run with: node test/js/mail-ui-fix5.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const fixture = () => JSON.parse(readFileSync(join(here, 'fixtures/social/mail/composer-scenario.json'), 'utf8'));

const dir = mkdtempSync(join(tmpdir(), 'mail-ui-fix5-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/phish-rules.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
    'systems/mail-ink.js', 'minigames/mail-client/mail-client-minigame.js', 'systems/se-lure-send-client.js', 'minigames/mail-client/mail-reader.js',
    'minigames/mail-client/mail-data.js', 'minigames/mail-client/mail-notification.js',
    'minigames/mail-client/mail-composer.js', 'minigames/mail-client/mail-bridge.js',
    'minigames/landing-page-builder/landing-page-model.js',
    'systems/global-writer.js', 'systems/captures.js', 'systems/social-influence.js', 'ui/influence-bar.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
console.log = () => {};
console.error = () => {};
const { MailComposer } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-composer.js')));
const { resolveHeaderDisplay, performSend } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-bridge.js')));
const { MailClientMinigame } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-client-minigame.js')));
const { MailReader } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-reader.js')));

const GUEST = { id: 'guest', address: 'guest@workstation.example', displayName: 'Operator', spoofsFrom: true, person: null, mailbox: 'guest' };
const FREEMAIL = { id: 'freemail', address: 'tarnside.test@freemail.example', displayName: 'T. Test', spoofsFrom: false, person: null, mailbox: 'freemail' };
const PIERCE = { id: 'pierce', name: 'Melanie Pierce', role: 'Finance', addresses: ['m.pierce@ledgerwell.example'], targetId: 'pierce' };

function make({ account = GUEST, sets = null, globals = { se_intel_pierce_role: true }, over = {} } = {}) {
    const host = document.getElementById('host');
    host.textContent = '';
    const fx = fixture();
    const t = fx.phishTargets.find((x) => x.id === 'pierce');
    if (sets) t.templateSets = { ...t.templateSets, ...sets };
    const sends = [];
    const composer = new MailComposer(host, {
        people: fx.people, templates: fx.templates, phishTargets: fx.phishTargets, intelFacts: fx.intelFacts,
        payloadKit: [], account, accounts: [GUEST, FREEMAIL], contacts: [PIERCE], globals,
        pushLayer: () => () => {}, onSend: (m) => sends.push(m), ...over
    });
    composer.render();
    return { composer, host, sends };
}

test('50: a From forced to an account that cannot spoof does not count hidden sender blanks', () => {
    // The target offers only a spoofed From; the freemail account cannot spoof, so the From row is
    // hidden and the mail goes out as the account. Its two sender blanks must not hold Send back.
    const { composer, host, sends } = make({ account: FREEMAIL,
        sets: { from: ['from_named'], greeting: ['greet_generic'], pretext: ['pretext_invoice'], ask: ['ask_confirm'] } });
    assert.equal(host.querySelector('.mail-blank[data-slot="sender_name"]'), null, 'no sender blank on screen');
    const gate = composer.evaluateGate();
    assert.equal(gate.ok, true, `Send open, got ${gate.reason}`);
    host.querySelector('.mail-compose-send').click();
    assert.equal(sends.length, 1);
    // The sent mail shows what the player saw: the account itself.
    const shown = resolveHeaderDisplay(sends[0], FREEMAIL);
    assert.equal(shown.address, FREEMAIL.address);
    assert.deepEqual(sends[0].headerFrom, { account: true });
});

test('50: a spoofing account still counts the sender blanks it shows', () => {
    const { composer } = make({ account: GUEST,
        sets: { from: ['from_named'], greeting: ['greet_generic'], pretext: ['pretext_invoice'], ask: ['ask_confirm'] } });
    assert.equal(composer.evaluateGate().ok, false);
});

test('51, 52, m1: empty blanks get one where-to-look line a row; the neutral one waits for a tap under the blank', () => {
    const { composer, host } = make({ globals: {}, sets: { pretext: ['pretext_sheet'] } });
    composer.chooseTemplate('pretext', 'pretext_sheet');
    const fields = [...host.querySelectorAll('.mail-blank-field')].filter((f) => f.querySelector('[data-empty="true"]'));
    assert.ok(fields.length >= 2);
    assert.equal(host.querySelectorAll('.mail-blank-gate').length, 0, '"no evidence yet" is said once, by the blank');
    const all = host.textContent.split("A blank needs evidence you haven't found yet").length - 1;
    assert.equal(all, 1, 'gate sentence once, by Send');
    const btn = fields[0].querySelector('.mail-blank');
    btn.click();
    const line = fields[0].querySelector('.mail-blank-gate');
    assert.ok(line.classList.contains('mail-blank-nudge'));
    assert.equal(line.previousElementSibling, btn, 'the reply sits right under the tapped blank');
    assert.match(line.textContent, /^Pin the evidence for/);

    const named = make({ globals: {}, sets: { pretext: ['pretext_sheet'] }, over: { evidenceWhere: 'Ask around.' } });
    named.composer.chooseTemplate('pretext', 'pretext_sheet');
    const rows = [...named.host.querySelectorAll('.mail-compose-blanks')].filter((r) => r.querySelector('[data-empty="true"]'));
    for (const r of rows) assert.equal(r.querySelectorAll('.mail-blank-gate').length, 1, 'one line a row');
});

test('hint: the Browser and Case file are named only when the game has both; evidenceWhere wins', () => {
    const scene = (social, config = {}) => Object.create(MailClientMinigame.prototype, { params: { value: { social, mailClient: config } } });
    const where = (social, config) => scene(social, config)._evidenceWhere();
    const osint = { sites: [{ id: 'a' }] };
    assert.equal(where({ osint, intelBoard: {} }), 'Look in the Browser or your Case file.');
    assert.equal(where({ osint: { ...osint, title: 'Intranet' }, intelBoard: { labels: { caseButton: 'Casebook' } } }),
        'Look in Intranet or your Casebook.', 'M3: the game\'s own names');
    assert.equal(where({ osint }), '');
    assert.equal(where({ intelBoard: {} }), '');
    assert.equal(where({}), '');
    assert.equal(where({}, { evidenceWhere: 'Ask around the office.' }), 'Ask around the office.');
});

test('56: a sent attachment keeps the label the composer showed; an old record without one looks it up', () => {
    const KIT = [{ id: 'kit_cv', label: 'CV.docx', kind: 'document' }];
    const mailState = { mailboxes: {}, metrics: {} };
    const scene = { scheduler: null, social: { people: [], templates: {}, phishTargets: [], intelFacts: {} }, globals: {},
        account: GUEST, accounts: [GUEST], config: { payloadKit: KIT }, mailState };
    const info = performSend(scene, { fromAccount: 'guest', to: 'someone@else.example', targetId: null, subject: 'Hello',
        headerFrom: { account: true }, templates: {}, slots: {}, attachment: 'kit_cv', attachmentKind: 'document', link: null });
    assert.deepEqual(info.record.attachment, { kitId: 'kit_cv', kind: 'document', label: 'CV.docx' });
    const host = document.getElementById('host');
    host.textContent = '';
    const reader = new MailReader(host, { payloadKit: KIT, influence: false });
    reader.setMessages([{ id: 'm1', folder: 'sent', from: { name: 'Op', address: GUEST.address }, to: 'x@y.example',
        subject: 'Hello', body: 'Hi', attachment: { kitId: 'kit_cv', kind: 'document' }, read: true }], 'sent');
    reader.select('m1');
    assert.equal(host.querySelector('.mail-chip-attachment .mail-chip-label').textContent, 'CV.docx');
});

test('59: with nobody noted, To is one plain line naming the Browser; Send carries no second message', () => {
    const { composer, host } = make({ over: { contacts: [], contactWhere: 'Pin someone in the Browser first.' } });
    assert.equal(host.querySelector('select.mail-compose-to'), null, 'no drop-down that looks usable');
    assert.equal(host.querySelector('.mail-compose-to').textContent, 'Nobody to write to yet. Pin someone in the Browser first.');
    assert.equal(composer.getState().sendEnabled, false);
    assert.equal(composer.getState().gateLine, '');
    assert.doesNotMatch(host.textContent, /Nobody is noted/);
    const neutral = make({ over: { contacts: [] } });
    assert.equal(neutral.host.querySelector('.mail-compose-to').textContent, 'Nobody to write to yet: find who to send it to first.');
});

test('53/65: the mail "More below" strip uses the desktop strip\'s own words', async () => {
    const { MAIL_MORE_BELOW_TEXT } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-reader.js')));
    const { MORE_BELOW_TEXT } = await import(pathToFileURL(join(js, 'utils/more-below.js')));
    assert.equal(MAIL_MORE_BELOW_TEXT, MORE_BELOW_TEXT);
});

test('53/65: attachMoreBelow shows the strip only while the pane runs on, and puts it back after the pane is cleared', async () => {
    const { attachMoreBelow } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-reader.js')));
    const box = document.createElement('div');
    document.body.appendChild(box);
    const size = { scrollHeight: 600, clientHeight: 200 };
    Object.defineProperty(box, 'scrollHeight', { get: () => size.scrollHeight });
    Object.defineProperty(box, 'clientHeight', { get: () => size.clientHeight });
    box.appendChild(document.createElement('p'));
    const more = attachMoreBelow(box);
    assert.equal(box.lastChild, more.cue, 'the strip is the pane\'s last child');
    assert.equal(more.cue.hidden, false, 'shown while there is more below');
    assert.equal(more.cue.dataset.text, 'More below');
    Object.defineProperty(box, 'scrollTop', { value: 400, writable: true });
    more.update();
    assert.equal(more.cue.hidden, true, 'hidden at the foot of the pane');
    // The reader clears its pane with textContent = '' on every render: the strip comes back.
    box.textContent = '';
    box.appendChild(document.createElement('p'));
    box.scrollTop = 0;
    more.update();
    assert.equal(box.lastChild, more.cue, 'the strip is put back, last');
    assert.equal(more.cue.hidden, false);
    size.scrollHeight = 200;
    more.update();
    assert.equal(more.cue.hidden, true, 'a pane that fits shows no strip');
    more.destroy();
    box.remove();
});

test('58: an empty Contacts list says how a person gets there, naming no puzzle', () => {
    const host = document.getElementById('host');
    host.textContent = '';
    const fx = fixture();
    fx.mailClient.contacts = [];
    const mg = new MailClientMinigame(host, { social: fx, mailClient: fx.mailClient, globals: {} });
    mg.init();
    mg.openContacts();
    const empty = host.querySelector('.mail-contacts-panel .mail-empty');
    assert.equal(empty.textContent, 'No contacts yet. A person is added here once you learn their address.');
    mg.closeContacts();
    mg.cleanup();
});

test('M1: a From forced to the account sends no hidden sender wording: no template, blanks or tells', async () => {
    const { evaluateMessage, templateFlagsOf } = await import(pathToFileURL(join(dir, 'systems/phish-rules.js')));
    const { composer } = make({ account: FREEMAIL,
        sets: { from: ['from_named'], greeting: ['greet_generic'], pretext: ['pretext_invoice'], ask: ['ask_confirm'] } });
    composer.templates.from_named = { ...composer.templates.from_named, flags: ['secrecy'] };
    composer.slots.sender_name = 'left over from the other account';
    const message = composer.buildMessage();
    assert.notEqual(message.templates.from, 'from_named');
    assert.equal('sender_name' in message.slots, false);
    const ctx = { templates: composer.templates };
    assert.equal(templateFlagsOf(ctx, message).includes('secrecy'), false);
    const result = evaluateMessage(composer.target, message, ctx);
    assert.equal(result.tells.includes('secrecy'), false);
});

test('m2: the carry notice names the parts filled in from this account\'s earlier draft', () => {
    const draft = { contactId: 'pierce', to: PIERCE.addresses[0], templates: { greeting: 'greet_generic', pretext: 'pretext_invoice' }, slots: {} };
    const carryDraft = { contactId: 'pierce', to: PIERCE.addresses[0], templates: { greeting: 'greet_generic' }, slots: {} };
    const { host } = make({ sets: { greeting: ['greet_generic'], pretext: ['pretext_invoice', 'pretext_sheet'] },
        over: { draft, carryDraft, carriedFrom: 'freemail' } });
    assert.equal(host.querySelector('.mail-compose-carry')?.textContent, "Filled in from this account's earlier draft: pretext.");
});

test('m6: an open picker is placed again when the window changes size, and stops listening when closed', () => {
    const { composer, host } = make({ sets: { pretext: ['pretext_invoice'] } });
    let height = 300;
    Object.defineProperty(composer.root, 'clientHeight', { configurable: true, get: () => height });
    composer.root.getBoundingClientRect = () => ({ top: 0, bottom: height, left: 0, width: 400, height });
    const blank = [...host.querySelectorAll('button.mail-blank[aria-haspopup]')][0] || host.querySelector('button.mail-blank');
    composer.openPicker(composer.activeSlots().find(({ slot }) => composer.optionsFor(slot).length).slot, blank);
    const panel = host.querySelector('.mail-picker');
    assert.equal(panel.style.height, '300px');
    height = 180;
    window.dispatchEvent(new window.Event('resize'));
    assert.equal(panel.style.height, '180px');
    composer._closePicker();
    height = 250;
    window.dispatchEvent(new window.Event('resize'));
    assert.equal(panel.style.height, '180px');
});

/** Give the composer a 667x375 phone's boxes: a 360 px high panel and a blank at `blankTop`. */
function phoneBoxes(host, blankTop) {
    window.matchMedia = () => ({ matches: true });
    const proto = window.HTMLElement.prototype;
    const real = proto.getBoundingClientRect;
    proto.getBoundingClientRect = function () {
        const [top, height] = this.classList.contains('mail-picker') ? [0, 360]
            : this.classList.contains('mail-blank') ? [blankTop, 40] : [0, 0];
        return { top, height, bottom: top + height, left: 0, right: 600, width: 600 };
    };
    Object.defineProperty(proto, 'scrollHeight', { configurable: true, get() { return this.classList.contains('mail-picker-list') ? 500 : 0; } });
    return () => { proto.getBoundingClientRect = real; delete proto.scrollHeight; delete proto.scrollIntoView; delete window.matchMedia; };
}

test('on a phone the pick list never lies over its blank, above or below, after scrolling it into view', () => {
    for (const blankTop of [80, 250]) {
        const { composer, host } = make();
        composer.chooseTemplate('pretext', 'pretext_sheet');
        const blank = host.querySelector('.mail-blank[aria-haspopup]') || host.querySelector('.mail-blank');
        const undo = phoneBoxes(host, blankTop);
        const scrolls = [];
        window.HTMLElement.prototype.scrollIntoView = function (o) { scrolls.push([this, o.block]); };
        composer.optionsFor = () => [{ value: 'a', label: 'A' }];
        composer.openPicker({ id: blank.dataset.slot }, blank);
        const list = host.querySelector('.mail-picker-list');
        const top = parseFloat(list.style.top), h = parseFloat(list.style.maxHeight);
        composer._closePicker();
        undo();
        assert.deepEqual([scrolls[0][0] === blank, scrolls[0][1]], [true, 'center']);
        assert.ok(top + h <= blankTop || top >= blankTop + 40, `list ${top}..${top + h} clear of blank at ${blankTop}`);
        assert.ok(top >= 0 && top + h <= 360 && h > 100);
    }
});

test('on a phone the where-to-look reply is scrolled to the middle, clear of the pinned foot', () => {
    const { host } = make({ sets: { pretext: ['pretext_sheet'] }, globals: { se_intel_pierce_role: true } });
    const blank = host.querySelector('.mail-blank[data-empty="true"]');
    assert.ok(blank, 'an empty blank');
    window.matchMedia = () => ({ matches: true });
    const blocks = [];
    window.HTMLElement.prototype.scrollIntoView = (o) => blocks.push(o.block);
    blank.click();
    delete window.HTMLElement.prototype.scrollIntoView;
    delete window.matchMedia;
    assert.deepEqual(blocks, ['center']);
});

