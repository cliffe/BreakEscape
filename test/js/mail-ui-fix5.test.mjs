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
const { resolveHeaderDisplay } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-bridge.js')));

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
