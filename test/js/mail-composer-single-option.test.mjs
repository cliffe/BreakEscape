// E3 (CA R5): with the composer option fixSingleOptions (the awareness skin), a one-option To, From
// or blank is fixed text that records its value, a multi-option part opens on the placeholder, and
// the red-flag meter carries a one-line toggle for 600px and narrower. Off, nothing changes.
// Run with: bundle exec node --test test/js/mail-composer-single-option.test.mjs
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

const dir = mkdtempSync(join(tmpdir(), 'mail-composer-single-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/phish-rules.js', 'minigames/mail-client/mail-composer.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
console.log = () => {};
console.error = () => {};
const { MailComposer } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-composer.js')));

const GUEST = { id: 'guest', address: 'guest@workstation.example', displayName: 'Operator', spoofsFrom: true, person: null, mailbox: 'guest' };
const PIERCE = { id: 'pierce', name: 'Melanie Pierce', role: 'Finance', addresses: ['m.pierce@ledgerwell.example'], targetId: 'pierce' };
const HAMP = { id: 'hampshire', name: 'Chris Hampshire', role: 'Careers', addresses: ['careers@ledgerwell.example'], targetId: 'hampshire' };
const grant = (...ids) => Object.fromEntries(ids.map((id) => [`se_intel_${id}`, true]));

function make(globals, { contacts = [PIERCE], sets = {}, fix = true, extra = {} } = {}) {
    const host = document.getElementById('host');
    host.textContent = '';
    const fx = fixture();
    const t = fx.phishTargets.find((x) => x.id === 'pierce');
    t.templateSets = { ...t.templateSets, ...sets };
    const composer = new MailComposer(host, {
        people: fx.people, templates: fx.templates, phishTargets: fx.phishTargets, intelFacts: fx.intelFacts,
        payloadKit: [], account: GUEST, contacts, globals, pushLayer: () => () => {},
        onSend: () => {}, fixSingleOptions: fix, ...extra
    });
    composer.render();
    return { composer, host };
}

test('one contact gives fixed text and no To select; two contacts keep the select', () => {
    let { host } = make(grant('pierce_role'));
    assert.equal(host.querySelector('select.mail-compose-to'), null);
    assert.match(host.querySelector('.mail-compose-to-fixed').textContent, /Melanie Pierce \(Finance\)/);
    ({ host } = make(grant('pierce_role'), { contacts: [PIERCE, HAMP] }));
    assert.ok(host.querySelector('select.mail-compose-to'));
});

test('option off keeps the To select for one contact', () => {
    const { host } = make(grant('pierce_role'), { fix: false });
    assert.ok(host.querySelector('select.mail-compose-to'));
    assert.equal(host.querySelector('.mail-compose-to-fixed'), null);
});

test('one From wording is fixed text and is recorded', () => {
    const { composer, host } = make(grant('pierce_role', 'pierce_trusts_jed', 'email_pattern'), { sets: { from: ['from_named'] } });
    const row = [...host.querySelectorAll('.mail-compose-part')].find((r) => r.textContent.startsWith('From'));
    assert.ok(row, 'From row present');
    assert.equal(row.querySelector('select'), null);
    assert.ok(row.querySelector('.mail-compose-fixed'));
    assert.equal(composer.choice.from, 'from_named');
});

test('a one-option sender blank is fixed text, the value is recorded, and it carries no found tag', () => {
    const { composer, host } = make(grant('pierce_role', 'pierce_trusts_jed', 'email_pattern'), { sets: { from: ['from_named'] } });
    // sender name has one held option (baker_full); the address is built from it.
    assert.equal(host.querySelector('.mail-blank[data-slot="sender_name"]'), null);
    const fixed = host.querySelector('.mail-blank-fixed[data-slot="sender_name"]');
    assert.ok(fixed);
    assert.match(fixed.textContent, /Jed Baker/);
    assert.equal(composer.slots.sender_name, 'baker_full');
    assert.equal(composer.slots.sender_address, 'baker_address');
    // E3 R1 m4: From blanks and address blanks carry no "found" tag.
    assert.equal(host.querySelector('.mail-blank-found'), null);
    assert.equal(host.querySelector('.mail-compose-blanks[data-part="from"] .mail-blank-found'), null);
});

test('a non-spoofing account still gates Send on an unchosen ask (R1 B1)', () => {
    const { composer, host } = make(grant('pierce_role'), {
        sets: { from: ['from_own'] }, extra: { account: { ...GUEST, spoofsFrom: false } }
    });
    assert.ok(host.querySelector('select[data-part="ask"]'));
    composer.chooseTemplate('pretext', 'pretext_invoice');
    composer.chooseTemplate('greeting', 'greet_generic');
    let gate = composer.evaluateGate();
    assert.equal(gate.ok, false);
    assert.equal(gate.reason, 'ask-unchosen');
    assert.equal(gate.line, 'Choose your ask.');
    assert.equal(host.querySelector('.mail-compose-send').disabled, true);
});

test('a blank with two options still opens a picker', () => {
    const { composer, host } = make(grant('pierce_role', 'pierce_trusts_jed', 'baker_namesake'), { sets: { from: ['from_named'] } });
    assert.ok(host.querySelector('.mail-blank[data-slot="sender_name"]'));
    assert.equal(composer.slots.sender_name, undefined);
});

test('option off: blanks stay buttons and nothing is recorded', () => {
    const { composer, host } = make(grant('pierce_role', 'pierce_trusts_jed', 'email_pattern'), { sets: { from: ['from_named'] }, fix: false });
    assert.ok(host.querySelector('.mail-blank[data-slot="sender_name"]'));
    assert.equal(host.querySelector('.mail-blank-fixed'), null);
    assert.equal(composer.slots.sender_name, undefined);
});

test('multi-option parts open on the placeholder and gate Send; option off defaults them', () => {
    let { composer, host } = make(grant('pierce_role'));
    const ask = host.querySelector('select[data-part="ask"]');
    assert.ok(ask);
    assert.equal(ask.value, '');
    assert.equal(composer.choice.ask, undefined);
    assert.equal(composer.choice.greeting, undefined);
    composer.chooseTemplate('pretext', 'pretext_invoice');
    composer.chooseTemplate('greeting', 'greet_generic');
    assert.equal(composer.evaluateGate().reason, 'from-unchosen');
    composer.chooseTemplate('from', 'from_own');
    assert.equal(composer.evaluateGate().reason, 'ask-unchosen');
    ({ composer } = make(grant('pierce_role'), { fix: false }));
    assert.ok(composer.choice.ask, 'defaulted when the option is off');
});

test('the red-flag meter has a disclosure toggle with a marker, aria-controls and the hint kept', () => {
    const { host } = make(grant('pierce_role'), { extra: { meterDefault: true } });
    const panel = host.querySelector('.mail-redflag-meter');
    assert.ok(panel, 'meter present');
    const toggle = panel.querySelector('.mail-redflag-toggle');
    assert.match(toggle.textContent, /^\+ Show red flags: \d+$/);
    assert.equal(toggle.classList.contains('minigame-button'), false);
    assert.equal(toggle.getAttribute('aria-controls'), panel.id);
    assert.equal(panel.getAttribute('role'), null, 'toggle is outside the live region');
    assert.ok(panel.querySelector('.mail-redflag-head[role="status"]'));
    assert.equal(panel.dataset.open, 'false');
    toggle.click();
    assert.equal(panel.dataset.open, 'true');
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    assert.match(toggle.textContent, /^- Hide red flags: \d+$/);
    const css = readFileSync(join(root, 'public/break_escape/css/mail-client-minigame.css'), 'utf8');
    assert.match(css, /@media \(max-width: 600px\)\s*\{[^}]*\.mail-redflag-meter--collapsible \.mail-redflag-toggle \{ display: block; \}[^}]*:not\(\.mail-redflag-toggle\):not\(\.mail-redflag-sub\) \{ display: none; \}/);
    assert.match(css, /\.mail-client--phone \.mail-redflag-meter--collapsible \.mail-redflag-toggle \{ display: block; \}/);
    assert.match(css, /\.mail-redflag-toggle \{ display: none;[^}]*border-radius: 0/);
});

test('option off: the meter has no toggle and keeps its live region (R1 m1)', () => {
    const { host } = make(grant('pierce_role'), { fix: false, extra: { meterDefault: true } });
    const panel = host.querySelector('.mail-redflag-meter');
    assert.ok(panel);
    assert.equal(panel.querySelector('.mail-redflag-toggle'), null);
    assert.equal(panel.dataset.open, undefined);
    assert.equal(panel.classList.contains('mail-redflag-meter--collapsible'), false);
    assert.equal(panel.getAttribute('role'), 'status');
});

test('a single-option body blank holding earned evidence shows the found tag (R2 n1)', () => {
    // pierce_expects_balance_sheet is the only source of a document, so the document blank has
    // exactly one held option; the date blank gets none, so it stays a picker.
    const { composer, host } = make(grant('pierce_role', 'pierce_expects_balance_sheet'), { sets: { from: ['from_own'] } });
    composer.chooseTemplate('pretext', 'pretext_sheet');
    const fixed = host.querySelector('.mail-compose-blanks[data-part="pretext"] .mail-blank-fixed[data-slot="document"]');
    assert.ok(fixed, 'document blank is fixed text');
    assert.match(fixed.textContent, /the Q3 balance sheet/);
    const tag = fixed.querySelector('.mail-blank-found');
    assert.ok(tag, 'found tag present');
    assert.equal(tag.textContent, 'found');
    assert.equal(composer.slots.document, 'balance_sheet');
});

test('non-spoofing account, fixSingleOptions on: From is forced and greeting gates (R2 n3)', () => {
    const own = { ...GUEST, spoofsFrom: false };
    const { composer, host } = make(grant('pierce_role'), {
        sets: { from: ['from_own'] }, extra: { account: own }
    });
    // From line: one blank-free option, so it is recorded and shows the account, with no picker.
    assert.equal(composer.choice.from, 'from_own');
    assert.equal(host.querySelector('select[data-part="from"]'), null);
    assert.match(host.textContent, /Operator/);
    assert.match(host.textContent, /guest@workstation\.example/);
    // Greeting offers two wordings and opens on the placeholder.
    const greeting = host.querySelector('select[data-part="greeting"]');
    assert.ok(greeting);
    assert.equal(greeting.value, '');
    assert.equal(composer.choice.greeting, undefined);
    composer.chooseTemplate('pretext', 'pretext_invoice');
    let gate = composer.evaluateGate();
    assert.equal(gate.ok, false);
    assert.equal(gate.reason, 'greeting-unchosen');
    assert.equal(gate.line, 'Choose how to word your message.');
    assert.equal(host.querySelector('.mail-compose-send').disabled, true);
    // Choosing it clears that gate; the From never gates.
    composer.chooseTemplate('greeting', 'greet_generic');
    gate = composer.evaluateGate();
    assert.notEqual(gate.reason, 'greeting-unchosen');
    assert.notEqual(gate.reason, 'from-unchosen');
});

test('non-spoofing account with a one-option greeting: it is recorded, not gated (R2 n3)', () => {
    const { composer, host } = make(grant('pierce_role'), {
        sets: { from: ['from_own'], greeting: ['greet_generic'] }, extra: { account: { ...GUEST, spoofsFrom: false } }
    });
    assert.equal(composer.choice.greeting, 'greet_generic');
    assert.equal(host.querySelector('select[data-part="greeting"]'), null);
    composer.chooseTemplate('pretext', 'pretext_invoice');
    composer.chooseTemplate('ask', 'ask_confirm');
    assert.notEqual(composer.evaluateGate().reason, 'greeting-unchosen');
});

test('a closed dropdown shows its whole chosen wording, and follows a new choice', () => {
    const { composer, host } = make(grant('pierce_role', 'pierce_trusts_jed', 'email_pattern'), { contacts: [PIERCE, HAMP], fix: false });
    const selects = [...host.querySelectorAll('select.mail-compose-to, select.mail-compose-subject, select.mail-compose-template')];
    assert.ok(selects.length >= 2);
    const shown = (s) => s.parentElement.querySelector('.mail-compose-pick-text');
    for (const s of selects) {
        assert.ok(s.parentElement.classList.contains('mail-compose-pick'), s.className);
        assert.equal(shown(s).textContent, s.options[s.selectedIndex].textContent);
        assert.equal(shown(s).getAttribute('aria-hidden'), 'true', 'read out once, by the select');
    }
    const find = () => [...host.querySelectorAll('select.mail-compose-template')].find((s) => s.options.length > 1);
    const pick = find();
    const part = pick.dataset.part;
    const other = [...pick.options].find((o) => o.value && o.value !== pick.value);
    pick.value = other.value;
    pick.dispatchEvent(new dom.window.Event('change'));
    assert.equal(composer.choice[part], other.value);
    const after = host.querySelector(`select.mail-compose-template[data-part="${part}"]`);
    assert.equal(shown(after).textContent, after.options[after.selectedIndex].textContent);
    assert.equal(after.value, other.value);
});
