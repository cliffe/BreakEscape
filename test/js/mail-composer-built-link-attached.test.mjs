// MI3 (ca05 M2): with fixSingleOptions, a page the player attached in the landing-page builder
// ("Attach to email", which alone sets the saved record's built: true) is attached when the mail
// opens. A link the player removes stays removed across close, reopen and reload (the draft's
// `link` key carries the removal marker); attaching again in the mail or after the builder brings
// it back. A stale or unbuilt page never starts attached; two links on offer behave as before.
// Off, nothing changes.
// Run with: node test/js/mail-composer-built-link-attached.test.mjs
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

const dir = mkdtempSync(join(tmpdir(), 'mail-composer-link-'));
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
const KIT = { id: 'kit_signin', kind: 'link', label: 'Sign-in page', landingPageId: 'page_signin' };
const KIT2 = { id: 'kit_portal', kind: 'link', label: 'Portal page', landingPageId: 'page_portal' };
const PAGES = [
    { id: 'page_signin', linkText: 'Sign in', targets: { pierce: {} } },
    { id: 'page_portal', linkText: 'Portal', targets: { pierce: {} } }
];
const record = (built, choices = { domainId: 'd1', brand: 'b1' }, credibility = 80) =>
    ({ pageId: 'page_signin', targetId: 'pierce', choices, credibility, gatesPassed: true, meetsThreshold: true, tellsFound: [], victim: null, built });

function make({ rec = record(true), fix = true, kits = [KIT], draft = undefined, pages = null } = {}) {
    const host = document.getElementById('host');
    host.textContent = '';
    const fx = fixture();
    const drafts = [];
    const se = pages || { page_signin: rec };
    const composer = new MailComposer(host, {
        people: fx.people, templates: fx.templates, phishTargets: fx.phishTargets, intelFacts: fx.intelFacts,
        payloadKit: kits, landingPages: PAGES, account: GUEST, contacts: [PIERCE],
        globals: { se_landing_pages: se }, pushLayer: () => () => {},
        onSend: () => {}, onChange: (d) => drafts.push(d), onAttachLink: () => {},
        fixSingleOptions: fix, draft
    });
    composer.render();
    return { composer, host, drafts, last: () => drafts[drafts.length - 1], se };
}
// The saved draft as it comes back from the server: through JSON, keys reordered.
const reload = (d) => JSON.parse(JSON.stringify(d));

test('1. a page attached in the builder (built: true) starts attached', () => {
    const { composer, host, last } = make();
    assert.equal(composer.link, 'kit_signin');
    assert.equal(last().link, 'kit_signin');
    assert.match(host.querySelector('.mail-compose-link').textContent, /attached/);
});

test('1. option off: the built page still opens unattached (as today)', () => {
    const { composer, host } = make({ fix: false });
    assert.equal(composer.link, null);
    assert.match(host.querySelector('.mail-compose-link').textContent, /^Attach /);
});

test('2. removed stays removed after close and reopen, and after a reload', () => {
    const a = make();
    a.composer.setLink(KIT);
    assert.equal(a.composer.link, null);
    const saved = a.last();
    assert.equal(saved.link.off, 'kit_signin');
    // Reopen with the kept draft.
    const b = make({ draft: saved });
    assert.equal(b.composer.link, null);
    // Reload: the draft and the record both come back through JSON (record keys reordered).
    const rec = record(true);
    const shuffled = { built: rec.built, victim: null, choices: { brand: 'b1', domainId: 'd1' }, credibility: 80,
        meetsThreshold: true, gatesPassed: true, tellsFound: [], targetId: 'pierce', pageId: 'page_signin' };
    const c = make({ draft: reload(saved), rec: shuffled });
    assert.equal(c.composer.link, null);
    assert.match(c.host.querySelector('.mail-compose-link').textContent, /^Attach /);
});

test('2. pressing attach in the mail attaches again and clears the removal', () => {
    const a = make();
    a.composer.setLink(KIT);
    a.composer.setLink(KIT);
    assert.equal(a.composer.link, 'kit_signin');
    assert.equal(a.last().link, 'kit_signin');
    const b = make({ draft: reload(a.last()) });
    assert.equal(b.composer.link, 'kit_signin');
});

test('2. attaching again from the builder (host attachLinkIfBuilt) attaches again', () => {
    const a = make();
    a.composer.setLink(KIT);
    const b = make({ draft: reload(a.last()) });
    assert.equal(b.composer.link, null);
    b.composer.attachLinkIfBuilt('kit_signin');
    assert.equal(b.composer.link, 'kit_signin');
    assert.equal(b.last().link, 'kit_signin');
});

test('2. a page rebuilt with other choices since the removal starts attached', () => {
    const a = make();
    a.composer.setLink(KIT);
    const b = make({ draft: reload(a.last()), rec: record(true, { domainId: 'd2', brand: 'b1' }, 70) });
    assert.equal(b.composer.link, 'kit_signin');
});

test('2. a page that went stale after the removal drops the marker, so a later attach counts', () => {
    const a = make();
    a.composer.setLink(KIT);
    const b = make({ draft: reload(a.last()), rec: record(false) });
    assert.equal(b.composer.link, null);
    assert.equal(b.last().link, null);
    const c = make({ draft: reload(b.last()), rec: record(true) });
    assert.equal(c.composer.link, 'kit_signin');
});

test('2. option off: removal saves link null, as today', () => {
    const a = make({ fix: false });
    a.composer.setLink(KIT);
    a.composer.setLink(KIT);
    assert.equal(a.last().link, null);
});

test('2. two links on offer: neither starts attached', () => {
    const both = { page_signin: record(true), page_portal: { ...record(true), pageId: 'page_portal' } };
    const { composer } = make({ kits: [KIT, KIT2], pages: both });
    assert.equal(composer.link, null);
});

test('2. two links on offer: a kept draft with a stale link keeps it, as before', () => {
    const draft = { contactId: 'pierce', to: PIERCE.addresses[0], templates: {}, slots: {}, attachment: null, link: 'kit_signin' };
    const both = { page_signin: record(false), page_portal: { ...record(true), pageId: 'page_portal' } };
    assert.equal(make({ kits: [KIT, KIT2], pages: both, draft }).composer.link, 'kit_signin');
});

test('3. a stale page (changed after attaching, built: false) does not start attached', () => {
    const { composer, host } = make({ rec: record(false, { domainId: 'd1' }, 0) });
    assert.equal(composer.link, null);
    assert.match(host.querySelector('.mail-compose-link').textContent, /Build & attach/);
});

test('3. a page not built (no record) does not start attached', () => {
    const { composer } = make({ pages: {} });
    assert.equal(composer.link, null);
});

test('3. a kept draft naming a link whose page went stale is not attached; option off keeps it', () => {
    const draft = { contactId: 'pierce', to: PIERCE.addresses[0], templates: {}, slots: {}, attachment: null, link: 'kit_signin' };
    assert.equal(make({ draft, rec: record(false) }).composer.link, null);
    assert.equal(make({ draft, rec: record(false), fix: false }).composer.link, 'kit_signin');
});

test('the built message carries the attached link', () => {
    const { composer } = make();
    assert.equal(composer.buildMessage().link, 'kit_signin');
});
