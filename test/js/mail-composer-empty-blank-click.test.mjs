// A click on an empty ("no evidence yet") blank in the composer nudges the player to the research,
// like "Stuck? Show me where to look", without filling the blank or naming its value.
// Run with: bundle exec node --test test/js/mail-composer-empty-blank-click.test.mjs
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

const dir = mkdtempSync(join(tmpdir(), 'mail-composer-blank-'));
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

function make(mutate) {
    const host = document.getElementById('host');
    host.textContent = '';
    const fx = fixture();
    const t = fx.phishTargets.find((x) => x.id === 'pierce');
    t.templateSets = { ...t.templateSets, pretext: ['pretext_sheet'] };
    if (mutate) mutate(fx.templates);
    const composer = new MailComposer(host, {
        people: fx.people, templates: fx.templates, phishTargets: fx.phishTargets, intelFacts: fx.intelFacts,
        payloadKit: [], account: GUEST, contacts: [PIERCE], globals: { se_intel_pierce_role: true }, pushLayer: () => () => {},
        onSend: () => {}, fixSingleOptions: true
    });
    composer.render();
    composer.chooseTemplate('pretext', 'pretext_sheet');
    return { composer, host };
}

const blank = (host, id) => host.querySelector(`.mail-blank[data-slot="${id}"]`);

test('an empty blank is clickable, not disabled', () => {
    const { host } = make();
    const b = blank(host, 'document');
    assert.ok(b, 'empty blank rendered');
    assert.equal(b.dataset.empty, 'true');
    assert.equal(b.disabled, false);
    assert.equal(b.getAttribute('aria-disabled'), 'true');
});

test('with slot.stuck, a click opens the Stuck disclosure and fills nothing', () => {
    const { composer, host } = make((tpls) => { tpls.pretext_sheet.slots[0].stuck = 'Look at the Careers page.'; });
    const d = host.querySelector('.mail-blank-field[data-slot="document"] details.mail-blank-stuck');
    assert.ok(d && !d.open);
    blank(host, 'document').click();
    assert.equal(d.open, true);
    assert.match(d.textContent, /Careers page/);
    assert.equal(blank(host, 'document').dataset.empty, 'true');
    assert.equal(composer.slots.document, undefined);
});

test('without slot.stuck, a click adds a short pin-evidence line built from the label, once', () => {
    const { composer, host } = make((tpls) => { tpls.pretext_sheet.slots[0].label = 'which document'; });
    const b = blank(host, 'document');
    b.click();
    b.click();
    const nudges = host.querySelectorAll('.mail-blank-field[data-slot="document"] .mail-blank-nudge');
    assert.equal(nudges.length, 1);
    assert.match(nudges[0].textContent, /Pin the evidence for "which document"/);
    assert.equal(host.querySelector('.mail-blank-field[data-slot="when"] .mail-blank-nudge'), null);
    assert.equal(composer.slots.document, undefined);
});
