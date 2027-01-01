// Mail composer: changing "Send as" keeps the draft parts the new account still offers and
// names the ones it cleared (lab R19 F19-1). The real composer runs in jsdom.
// Run with: bundle exec node --test test/js/social-mail-send-as-carry.test.mjs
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
const fixture = () => JSON.parse(readFileSync(join(here, 'fixtures/social/mail/composer-scenario.json'), 'utf8'));

// The real files, copied with their relative layout into an ESM folder.
const dir = mkdtempSync(join(tmpdir(), 'social-mail-sendas-carry-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/phish-rules.js',
    'minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js',
    'systems/mail-ink.js', 'minigames/mail-client/mail-client-minigame.js', 'systems/se-lure-send-client.js', 'minigames/mail-client/mail-reader.js',
    'minigames/mail-client/mail-data.js', 'minigames/mail-client/mail-notification.js',
    'minigames/mail-client/mail-composer.js', 'minigames/mail-client/mail-bridge.js', 'systems/captures.js',
    'minigames/landing-page-builder/landing-page-model.js',
    'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
console.log = () => {};
console.error = () => {};

const mod = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-composer.js')));
const { MailComposer, optionsForSlot, heldFactIds, heldProvides, PRE_SEND_GATE_LINE } = mod;
const data = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-data.js')));
const { MailClientMinigame } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-client-minigame.js')));

const GUEST = { id: 'guest', address: 'guest@workstation.example', displayName: 'Operator', spoofsFrom: true, person: null, mailbox: 'guest' };
const FREE = { id: 'freemail', address: 'tarnside.test@freemail.example', displayName: 'T. Test', spoofsFrom: false, person: null, mailbox: 'freemail' };
const globals = { se_intel_pierce_role: true };

function make(account, over = {}) {
    const host = document.getElementById('host');
    host.textContent = '';
    const fx = fixture();
    return new MailComposer(host, {
        people: fx.people, templates: fx.templates, phishTargets: fx.phishTargets,
        intelFacts: fx.intelFacts, payloadKit: fx.mailClient.payloadKit,
        account, accounts: [GUEST, FREE],
        contacts: data.visibleContacts(fx.mailClient, account.id, globals), globals,
        pushLayer: () => () => {}, ...over
    });
}

test('Send as: recipient, subject, greeting, pretext and ask carry over; an unavailable From is named', () => {
    const a = make(GUEST);
    a.selectContact('pierce', false);
    a.choice = { from: 'from_named', greeting: 'greet_generic', pretext: 'pretext_sheet', ask: 'ask_confirm' };
    a._subjectId = 's_review';
    const prev = a.draft();
    const b = make(FREE, { carryDraft: prev });
    const d = b.draft();
    assert.equal(d.contactId, 'pierce');
    assert.equal(d.to, 'm.pierce@ledgerwell.example');
    assert.equal(d.subject, 's_review');
    assert.equal(d.templates.greeting, 'greet_generic');
    assert.equal(d.templates.pretext, 'pretext_sheet');
    assert.equal(d.templates.ask, 'ask_confirm');
    assert.equal(d.templates.from, 'from_own');   // this account cannot send as someone else
    assert.match(b.carryNotice, /^Cleared for this account: From\.$/);
    assert.ok(b.root.querySelector('.mail-compose-carry'));
    // The next edit drops the notice
    b.setSubject('s_quick');
    assert.ok(b.root.querySelector('.mail-compose-carry') === null);
});

test('Send as: a recipient the new account does not list is cleared and named', () => {
    const a = make(GUEST);
    a.selectContact('pierce', false);
    a.choice.pretext = 'pretext_sheet';
    const prev = a.draft();
    const fx = fixture();
    const only = data.visibleContacts(fx.mailClient, 'freemail', globals).filter((c) => c.id !== 'pierce');
    const b = make(FREE, { carryDraft: prev, contacts: only });
    assert.notEqual(b.draft().contactId, 'pierce');
    assert.match(b.carryNotice, /^Cleared for this account: .*To/);
});

test('Send as: with no differences nothing is reported', () => {
    const a = make(GUEST);
    a.selectContact('pierce', false);
    a.choice = { from: 'from_own', greeting: 'greet_generic', pretext: 'pretext_sheet', ask: 'ask_confirm' };
    const b = make(FREE, { carryDraft: a.draft() });
    assert.equal(b.carryNotice, '');
    assert.equal(b.draft().templates.pretext, 'pretext_sheet');
});

test('Send as: the carried draft wins over an older unsent draft the new account holds (lab R20 F20-3)', () => {
    const a = make(GUEST);
    a.selectContact('pierce', false);
    const b = make(FREE, { carryDraft: a.draft(), draft: { contactId: 'hampshire', to: 'careers@ledgerwell.example', templates: {}, slots: {} } });
    assert.equal(b.draft().contactId, 'pierce');
    assert.equal(b.draft().to, 'm.pierce@ledgerwell.example');
});

test('Send as: the composer is not "edited" until something changes; a carry is not an edit (55)', () => {
    const a = make(GUEST);
    assert.equal(a.edited, false);
    a.selectContact('pierce', true);
    assert.equal(a.edited, true);
    const b = make(FREE, { carryDraft: a.draft(), carriedFrom: 'guest' });
    assert.equal(b.edited, false);
    assert.equal(b.carriedFrom, 'guest');
    b.setSubject('s_quick');
    assert.equal(b.edited, true);
});

test('Send as: a part the carried draft cannot use here falls back to this account\'s own draft (55)', () => {
    const own = { contactId: 'pierce', to: 'm.pierce@ledgerwell.example', subject: 's_review',
        templates: { greeting: 'greet_generic', pretext: 'pretext_sheet' }, slots: {} };
    const b = make(FREE, { draft: own, carryDraft: { contactId: 'nobody', to: 'x@nowhere.example', templates: {}, slots: {}, attachment: 'kit_cv' } });
    const d = b.draft();
    assert.equal(d.contactId, 'pierce');
    assert.equal(d.templates.greeting, 'greet_generic');
    assert.equal(d.templates.pretext, 'pretext_sheet');
    assert.equal(d.subject, 's_review');
    assert.equal(d.attachment, 'kit_cv');
    assert.equal(b.carryNotice, "Filled in from this account's earlier draft: To, greeting, pretext, subject.");
});

test('Send as: a page link is dropped when the new recipient is not offered it', () => {
    const fx = fixture();
    const kit = { id: 'kit_page', kind: 'link', landingPageId: 'page', label: 'Page' };
    const over = {
        payloadKit: [...fx.mailClient.payloadKit, kit],
        landingPages: [{ id: 'page', targets: { [fx.mailClient.contacts.find((c) => c.id === 'pierce').targetId]: {} } }]
    };
    const a = make(GUEST, over);
    a.selectContact('pierce', false);
    a.choice.pretext = 'pretext_sheet';
    a.link = 'kit_page';
    a._subjectId = 's_review';
    const prev = a.draft();
    assert.equal(prev.link, 'kit_page');

    const same = make(FREE, { ...over, carryDraft: prev });
    assert.equal(same.draft().link, 'kit_page', 'the same recipient keeps the page');

    const only = data.visibleContacts(fx.mailClient, 'freemail', globals).filter((c) => c.id !== 'pierce');
    const b = make(FREE, { ...over, carryDraft: prev, contacts: only });
    assert.notEqual(b.draft().contactId, 'pierce');
    assert.equal(b.draft().link, null);
});

// ── changing To keeps the sender the player set up ──────────────────────────

/** The composer with both people offering the spoofed sender, and a captured name to fill it with. */
function twoSpoofable(hampshireFrom, over = {}, pierceFrom = null) {
    const fx = fixture();
    const targets = fx.phishTargets.map((t) => (t.id === 'hampshire'
        ? { ...t, templateSets: { ...t.templateSets, from: hampshireFrom } }
        : pierceFrom && t.id === 'pierce' ? { ...t, templateSets: { ...t.templateSets, from: pierceFrom } } : t));
    const held = { ...globals, se_intel_hampshire_careers: true, se_intel_pierce_trusts_jed: true };
    const c = make(GUEST, {
        phishTargets: targets, globals: held, contacts: data.visibleContacts(fx.mailClient, 'guest', held), ...over
    });
    c.selectContact('pierce');
    return c;
}

/** Change the To select, as the player does. */
function pickTo(c, id) {
    const sel = c.root.querySelector('select.mail-compose-to');
    sel.value = id;
    sel.dispatchEvent(new window.Event('change'));
}

/** Fill the sender's blanks as the player would, from the form's own options. */
function fillSender(c) {
    const filled = {};
    for (const { part, slot } of c.activeSlots()) {
        if (part !== 'from') continue;
        const o = c.optionsFor(slot)[0];
        if (o) filled[slot.id] = o.value;
    }
    Object.assign(c.slots, filled);
    return filled;
}

test('To: the chosen sender and its blanks stay when the next person\'s form offers them', () => {
    const c = twoSpoofable(['from_own', 'from_named']);
    c.choice.from = 'from_named';
    const filled = fillSender(c);
    assert.ok(Object.keys(filled).length, 'the fixture offers something to fill the sender with');
    c.choice.pretext = 'pretext_sheet';
    pickTo(c, 'hampshire');
    const d = c.draft();
    assert.equal(d.contactId, 'hampshire');
    assert.equal(d.templates.from, 'from_named');
    for (const [k, v] of Object.entries(filled)) assert.equal(d.slots[k], v);
    assert.equal(d.templates.pretext, undefined, 'the pretext is still theirs to pick again');
});

test('To: a sender the next person\'s form does not offer falls back to the default', () => {
    const c = twoSpoofable(['from_own']);
    c.choice.from = 'from_named';
    fillSender(c);
    pickTo(c, 'hampshire');
    assert.equal(c.draft().templates.from, 'from_own');
    assert.deepEqual(c.draft().slots, {});
});

test('To: a sender nobody touched is not carried, so the next person opens on their own default', () => {
    const c = twoSpoofable(['from_own', 'from_named']);
    assert.equal(c.draft().templates.from, 'from_named', 'the first person\'s default');
    pickTo(c, 'hampshire');
    assert.equal(c.draft().templates.from, 'from_own');
});

test('To: a stale value in a blank is dropped, and the wording stays', () => {
    const c = twoSpoofable(['from_own', 'from_named']);
    c.choice.from = 'from_named';
    c.slots.sender_name = 'no-such-evidence';
    pickTo(c, 'hampshire');
    assert.equal(c.draft().templates.from, 'from_named');
    assert.equal(c.draft().slots.sender_name, undefined);
});

test('To: a program that fills the form itself (selectContact) starts from the default sender', () => {
    const c = twoSpoofable(['from_own', 'from_named']);
    c.choice.from = 'from_named';
    fillSender(c);
    c.selectContact('hampshire');
    assert.equal(c.draft().templates.from, 'from_own');
});

test('To: a draft kept for a person comes back with its own sender, and Mythos\'s sender never follows the player', () => {
    const c = twoSpoofable(['from_own', 'from_named'], { keptDrafts: new Map() });
    // The player's own draft to Hampshire, sent as themselves
    pickTo(c, 'hampshire');
    c.chooseTemplate('from', 'from_own');
    c.chooseTemplate('pretext', 'pretext_enquiry');
    // Mythos fills in Pierce's
    c.selectContact('pierce');
    c.chooseTemplate('from', 'from_named');
    const filled = fillSender(c);
    c.edited = false;
    c.filled = true;
    pickTo(c, 'hampshire');
    assert.equal(c.draft().templates.from, 'from_own');
    assert.deepEqual(Object.keys(c.draft().slots).filter((k) => k in filled), []);

    const d = twoSpoofable(['from_own', 'from_named'], { keptDrafts: new Map() });
    d.chooseTemplate('from', 'from_named');
    fillSender(d);
    d.edited = false;
    d.filled = true;
    pickTo(d, 'hampshire');
    assert.equal(d.draft().templates.from, 'from_own', 'nobody kept: the default, not the sender Mythos chose');
});

test('To: picked again, a person gets their kept draft, not the sender of the one just left', () => {
    const c = twoSpoofable(['from_own', 'from_named'], { keptDrafts: new Map() });
    pickTo(c, 'hampshire');
    c.chooseTemplate('from', 'from_own');
    c.chooseTemplate('pretext', 'pretext_enquiry');
    pickTo(c, 'pierce');
    c.chooseTemplate('from', 'from_named');
    fillSender(c);
    pickTo(c, 'hampshire');
    assert.equal(c.draft().templates.from, 'from_own');
    assert.equal(c.draft().templates.pretext, 'pretext_enquiry');
});

test('To: a sender the form filled in by itself (fixSingleOptions) is not carried, so a From with a choice opens unpicked', () => {
    const c = twoSpoofable(['from_own', 'from_named'], { fixSingleOptions: true }, ['from_named']);
    c.render();
    assert.ok(Object.keys(c.slots).length, 'the form filled a blank with one option');
    pickTo(c, 'hampshire');
    assert.equal(c.draft().templates.from, undefined);
});
