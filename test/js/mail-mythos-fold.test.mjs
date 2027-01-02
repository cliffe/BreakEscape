// Mythos reads mail: a message it read stays folded until the player asks for it.
// Run with: node test/js/mail-mythos-fold.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const fixture = () => JSON.parse(readFileSync(join(here, 'fixtures/social/mail-client-shell.json'), 'utf8'));

// The real files, copied with their relative layout into an ESM folder
const dir = mkdtempSync(join(tmpdir(), 'mail-mythos-fold-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/framework/base-minigame.js', 'minigames/framework/social-overlay.js',
    'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js', 'systems/phish-rules.js',
    'systems/mail-ink.js', 'minigames/mail-client/mail-client-minigame.js', 'systems/se-lure-send-client.js',
    'minigames/mail-client/mail-reader.js', 'minigames/mail-client/mail-data.js',
    'minigames/mail-client/mail-notification.js', 'minigames/mail-client/mail-composer.js',
    'minigames/mail-client/mail-bridge.js', 'systems/captures.js', 'minigames/landing-page-builder/landing-page-model.js', 'systems/global-writer.js', 'systems/social-influence.js', 'ui/influence-bar.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}

const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
console.log = () => {};
console.warn = () => {};

const { MailClientMinigame } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-client-minigame.js')));
const { notifyNewMail } = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-notification.js')));
const data = await import(pathToFileURL(join(dir, 'minigames/mail-client/mail-data.js')));

let ended = null;
let current = null;
function open(params = {}, globals = {}) {
    current?.cleanup();
    const host = document.getElementById('host');
    host.textContent = '';
    ended = null;
    const gm = { globalVariables: globals };
    window.gameState = gm;
    const mailState = params.mailState || data.emptyMailState();
    const scene = new MailClientMinigame(host, {
        mailClient: fixture(), mailState, accountIds: ['guest'], ...params
    });
    window.MinigameFramework = {
        currentMinigame: scene,
        endMinigame(success, result) { ended = { success, result }; scene.cleanup(); }
    };
    scene.init();
    scene.start();
    current = scene;
    return { scene, host, mailState };
}
const press = (key) => document.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
const rows = (host) => [...host.querySelectorAll('.mail-row')];
const text = (host, sel) => host.querySelector(sel)?.textContent ?? null;


const { FOLD_OPEN } = await (async () => {
    const src = readFileSync(join(js, 'minigames/osint-browser/osint-browser-minigame.js'), 'utf8');
    return { FOLD_OPEN: /export const FOLD_OPEN = '([^']*)'/.exec(src)[1] };
})();

window.breakEscapeConfig = { gameId: 'g1' };
const KEY = 'mythos-looked:g1:mail';
let store = {};
let blocked = false;
Object.defineProperty(window, 'localStorage', { configurable: true, get() {
    if (blocked) throw new Error('SecurityError');
    return { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
} });
const marks = (...ids) => { blocked = false; store = ids.length ? { [KEY]: JSON.stringify(ids) } : {}; };
const row = (host, id) => host.querySelector(`.mail-row[data-id="${id}"]`);
const message = (mailState, id) => mailState.mailboxes.guest.messages.find((m) => m.id === id);
const pane = (host) => host.querySelector('.mail-read-pane');
const button = (host) => host.querySelector('.mail-fold-open');
const announce = () => window.dispatchEvent(new window.Event('mythos-mail-read'));

test('1: marks come from this game\'s key; anything unreadable means no marks', () => {
    for (const bad of [undefined, '{oops', '{"welcome":1}', '"welcome"', 'null']) {
        blocked = false;
        store = bad === undefined ? {} : { [KEY]: bad };
        const { host } = open();
        assert.equal(host.querySelector('.mail-row-mythos'), null, String(bad));
        row(host, 'welcome').click();
        assert.ok(host.querySelector('.mail-body'), String(bad));
    }
    marks('welcome');
    blocked = true;
    assert.equal(open().host.querySelector('.mail-row-mythos'), null);
    blocked = false;
    store = { 'mythos-looked:other:mail': '["welcome"]' };
    assert.equal(open().host.querySelector('.mail-row-mythos'), null);
});

test('2: a marked unread message stays unread in the list, with a note', () => {
    marks();
    const plain = row(open().host, 'welcome').outerHTML;
    marks('welcome');
    const { host } = open();
    const r = row(host, 'welcome');
    assert.equal(r.dataset.unread, 'true');
    assert.equal(r.querySelector('.mail-row-mythos').textContent, 'Read by Mythos');
    r.querySelector('.mail-row-mythos').remove();
    assert.equal(r.outerHTML, plain);
});

test('3: selecting shows sender, subject and a button; nothing is read until it is pressed', () => {
    for (const params of [{}, { layout: 'phone' }]) {
        marks('welcome');
        const { scene, host, mailState } = open(params);
        const opened = [];
        const onOpen = scene.reader.opts.onOpen;
        scene.reader.opts.onOpen = (rec) => { opened.push(rec.id); onOpen(rec); };
        const rec = message(mailState, 'welcome');
        const unread = mailState.mailboxes.guest.unread;
        row(host, 'welcome').click();
        assert.equal(text(host, '.mail-subject'), rec.subject);
        assert.match(pane(host).textContent, new RegExp(rec.from.name || rec.from.address));
        assert.equal(button(host).textContent, FOLD_OPEN);
        for (const sel of ['.mail-body', '.mail-highlight', '.mail-chips', '.mail-followup', '.mail-details-toggle']) {
            assert.equal(pane(host).querySelector(sel), null, sel);
        }
        assert.deepEqual(opened, []);
        assert.equal(rec.read === true, false);
        assert.equal(mailState.mailboxes.guest.unread, unread);
        button(host).click();
        assert.deepEqual(opened, ['welcome']);
        assert.equal(rec.read, true);
        assert.equal(mailState.mailboxes.guest.unread, unread - 1);
        assert.equal(button(host), null);
        assert.ok(pane(host).querySelector('.mail-body'));
        assert.equal(document.activeElement, pane(host).querySelector('.mail-subject'));
        assert.equal(row(host, 'welcome').querySelector('.mail-row-mythos'), null);
    }
});

test('3: the button is a focused native button, and Back works on a phone', () => {
    marks('welcome');
    const { host, mailState } = open({ layout: 'phone' });
    row(host, 'welcome').click();
    assert.equal(button(host).tagName, 'BUTTON');
    assert.equal(button(host).type, 'button');
    assert.equal(document.activeElement, button(host));
    host.querySelector('.mail-back').click();
    assert.equal(button(host), null);
    assert.equal(host.querySelector('.mail-reader').classList.contains('has-selection'), false);
    assert.equal(document.activeElement, row(host, 'welcome'));
    assert.equal(message(mailState, 'welcome').read === true, false);
});

test('4: a marked message already read shows as today', () => {
    marks();
    const a = open().host;
    row(a, 'newsletter').click();
    const plain = a.querySelector('.mail-reader').innerHTML;
    marks('newsletter');
    const b = open().host;
    row(b, 'newsletter').click();
    assert.equal(b.querySelector('.mail-reader').innerHTML, plain);
});

test('5: mythos-mail-read redraws the list, leaves an open message open, and stops on close', () => {
    marks();
    const { scene, host } = open();
    row(host, 'welcome').click();
    const body = pane(host).querySelector('.mail-body');
    row(host, 'lookalike').focus();
    marks('welcome', 'lookalike');
    announce();
    assert.ok(row(host, 'lookalike').querySelector('.mail-row-mythos'));
    assert.equal(document.activeElement, row(host, 'lookalike'));
    assert.equal(pane(host).querySelector('.mail-body'), body);
    assert.equal(button(host), null);
    assert.equal(row(host, 'welcome').querySelector('.mail-row-mythos'), null);
    let calls = 0;
    scene.reader.redrawList = () => { calls += 1; };
    announce();
    assert.equal(calls, 1);
    scene.cleanup();
    announce();
    assert.equal(calls, 1);
    current = null;
});

test('6: with no marks the mail program behaves as it did', () => {
    marks();
    const { host, mailState } = open();
    assert.equal(host.querySelector('.mail-row-mythos'), null);
    const before = mailState.mailboxes.guest.unread;
    row(host, 'welcome').click();
    assert.equal(button(host), null);
    assert.ok(pane(host).querySelector('.mail-body'));
    assert.equal(message(mailState, 'welcome').read, true);
    assert.equal(mailState.mailboxes.guest.unread, before - 1);
    assert.equal(document.activeElement, pane(host).querySelector('.mail-subject'));
});

test('7: a message with a clue folds exactly like one without', () => {
    const cfg = fixture();
    const seed = cfg.seededMessages.find((m) => m.id === 'welcome');
    const plain = { ...seed, id: 'twin_plain' };
    const clue = { ...seed, id: 'twin_clue', body: 'The word is heron.', highlights: [{ id: 'h1', text: 'heron', grants: 'f1' }],
        hiddenText: 'heron' };
    cfg.seededMessages = [plain, clue];
    marks('twin_plain', 'twin_clue');
    const { host } = open({ mailClient: cfg });
    const shot = (id) => {
        row(host, id).click();
        const out = [row(host, id).innerHTML, pane(host).innerHTML];
        host.querySelector('.mail-back').click();
        return out;
    };
    assert.deepEqual(shot('twin_clue'), shot('twin_plain'));
});

test('the button is square, 2px bordered, 16px, and the words match the OSINT browser', () => {
    const css = readFileSync(join(root, 'public/break_escape/css/mail-client-minigame.css'), 'utf8');
    const rule = /\.mail-fold-open \{([^}]*)\}/.exec(css)[1];
    assert.match(rule, /font-size: 16px/);
    assert.match(rule, /border: 2px dashed/);
    assert.match(rule, /border-radius: 0/);
    assert.match(readFileSync(join(js, 'minigames/mail-client/mail-reader.js'), 'utf8'), new RegExp(`MAIL_FOLD_OPEN = '${FOLD_OPEN}'`));
    current?.cleanup();
});
