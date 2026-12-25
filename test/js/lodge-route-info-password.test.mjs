// MCI J2 (J R3 m2): the password lock screen (device picture, case lock and PC monitor) shows a route object's preview,
// held or faded line as plain text in a role="note" element with data-route-info, like the other minigames.
// Run with: node --test test/js/lodge-route-info-password.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const src = join(js, 'minigames/password/password-minigame.js');
const root = mkdtempSync(join(tmpdir(), 'password-route-'));
const dir = join(root, 'minigames');
mkdirSync(join(dir, 'password'), { recursive: true });
mkdirSync(join(dir, 'framework'));
mkdirSync(join(root, 'utils'));
writeFileSync(join(root, 'package.json'), '{"type":"module"}');
writeFileSync(join(root, 'config.js'), 'export const ASSETS_PATH = "";\n');
writeFileSync(join(root, 'utils', 'helpers.js'), 'export function makeDraggable() {}\n');
writeFileSync(join(root, 'utils', 'display-dashes.js'), 'export function displayDashes(s) { return s; }\n');
for (const f of ['escape-html', 'scroll-cue', 'lock-scope-refusal', 'computer-keywords', 'pc-monitor', 'npc-headshot', 'remote-host-text']) {
    writeFileSync(join(root, 'utils', `${f}.js`), readFileSync(join(js, 'utils', `${f}.js`), 'utf8'));
}
writeFileSync(join(dir, 'framework', 'base-minigame.js'), 'export class MinigameScene { constructor() {} }\n');
writeFileSync(join(dir, 'password', 'password-minigame.mjs'), readFileSync(src, 'utf8'));

const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
window.breakEscapeConfig = { gameId: 1 };
console.log = () => {};
const { PasswordMinigame } = await import(pathToFileURL(join(dir, 'password', 'password-minigame.mjs')).href);

const PREVIEW = 'The portal PC. It may show who signed in, and when.';

function render({ routeInfo, observations = PREVIEW, pcMonitor = false, scenarioData = {}, routeInfoBind } = {}) {
    const host = document.getElementById('host');
    host.innerHTML = '';
    const g = Object.create(PasswordMinigame.prototype);
    const sprite = { texture: { key: 'pc' }, name: 'pc', scenarioData: { name: 'Portal PC', observations, ...scenarioData } };
    Object.assign(g, {
        params: { sprite, lockable: sprite, type: 'pc', ...(routeInfo !== undefined ? { routeInfo } : {}), ...(routeInfoBind ? { routeInfoBind } : {}) },
        gameData: { showPostit: false, postitNote: '', showKeyboard: false },
        gameContainer: host,
        pcMonitor: pcMonitor ? { controls: null } : null,
        addLockedHintLine() {},
    });
    g.setupPasswordInterface();
    return host;
}

test('the device picture shows the route line as plain text in a note element', () => {
    const host = render({ routeInfo: 'Nothing here you don\'t already have.' });
    const el = host.querySelector('[data-route-info]');
    assert.ok(el, 'route line present');
    assert.equal(el.getAttribute('role'), 'note');
    assert.equal(el.textContent, 'Nothing here you don\'t already have.');
    assert.equal(host.querySelectorAll('.password-info p').length, 1);
    assert.ok(!host.textContent.includes('may show who signed in'), 'the raw preview is not shown beside it');
});

test('the faded line replaces the preview too', () => {
    const host = render({ routeInfo: 'The trace here has been destroyed.' });
    assert.equal(host.querySelector('[data-route-info]').textContent, 'The trace here has been destroyed.');
});

test('markup in the line stays text', () => {
    const host = render({ routeInfo: '<b>x</b><img src=x>' });
    const el = host.querySelector('[data-route-info]');
    assert.equal(el.textContent, '<b>x</b><img src=x>');
    assert.equal(el.querySelector('b, img'), null);
});

test('the PC monitor shows it in the screen note', () => {
    const host = render({ routeInfo: PREVIEW, pcMonitor: true });
    const el = host.querySelector('.pc-screen-note[data-route-info]');
    assert.ok(el);
    assert.equal(el.getAttribute('role'), 'note');
    assert.equal(el.textContent, PREVIEW);
    assert.equal(host.querySelectorAll('.pc-screen-note').length, 1, 'no second note from the raw observations');
});

test('without routeInfo the screen is unchanged: raw observations, no data-route-info', () => {
    const host = render({});
    assert.equal(host.querySelector('[data-route-info]'), null);
    assert.equal(host.querySelector('.password-info p').textContent, PREVIEW);
    const mon = render({ pcMonitor: true });
    assert.equal(mon.querySelector('.pc-screen-note').textContent, PREVIEW);
    assert.equal(render({ routeInfo: '' }).querySelector('[data-route-info]'), null);
});

test('the starters share the one routeInfoOf helper and keep no private copy', () => {
    for (const f of ['systems/minigame-starters.js', 'systems/interactions.js']) {
        const text = readFileSync(join(js, f), 'utf8');
        assert.match(text, /conditionalText\.routeInfoOf\?\.\(/, `${f} reads routeInfoOf from the conditional-text namespace`);
    }
    // The behaviour (the starter hands routeInfo to the screen) is run in lodge-route-info-starter.test.mjs
});

// J2 R1 m1: the sign-in (login) screen shows the line too
test('the sign-in screen shows the route line as plain text, and nothing without one', () => {
    const binds = [];
    const run = (routeInfo) => {
        const host = document.getElementById('host');
        host.innerHTML = '';
        const g = Object.create(PasswordMinigame.prototype);
        Object.assign(g, {
            params: { ...(routeInfo !== undefined ? { routeInfo } : {}), routeInfoBind: (c) => binds.push(c) },
            signIn: { pcName: 'Portal PC', picker: false, tiles: [] },
            signInState: {},
            gameData: { showPostit: false, postitNote: '' },
            headerElement: document.createElement('div'),
            gameContainer: host,
            pcMonitor: null,
            signInTilesInnerHtml: () => '',
        });
        try { g.initSignIn(); } catch (e) { /* the wiring after the markup needs the framework; the markup is what is read */ }
        return host;
    };
    const el = run('A <b>trace</b> here.').querySelector('[data-route-info]');
    assert.ok(el, 'line present');
    assert.equal(el.getAttribute('role'), 'note');
    assert.equal(el.textContent, 'A <b>trace</b> here.');
    assert.equal(el.querySelector('b'), null, 'text, not markup');
    assert.equal(binds.length, 1, 'the sign-in screen binds once, for the screen that shows a line (MCI J3)');
    assert.equal(run().querySelector('[data-route-info]'), null);
    assert.equal(binds.length, 1, 'and not for one without');
});

test('the lock screen calls the live-update binder with its container, only when it shows a route line (MCI J3)', () => {
    const calls = [];
    const host = render({ routeInfo: PREVIEW, routeInfoBind: (c) => calls.push(c) });
    assert.deepEqual(calls, [host]);
    calls.length = 0;
    render({ routeInfoBind: (c) => calls.push(c) });
    assert.equal(calls.length, 0, 'no route line, no bind');
});

// J3 R1 M2: a screen that really ends releases its live-update watch; a mid-flow cleanup() (screen stays up) does not
test('cleanup() ends the live route-line watch only when the screen really ends', () => {
    const run = (ending) => {
        const host = document.getElementById('host');
        let offs = 0;
        host.__routeInfoOff = () => { offs += 1; };
        const g = Object.create(PasswordMinigame.prototype);
        Object.assign(g, { gameContainer: host, _ending: ending, stopFrameSnap() {}, pcMonitor: null });
        try { g.cleanup(); } catch (e) { /* the stub base class has no cleanup() */ }
        return offs;
    };
    assert.equal(run(false), 0, 'a mid-flow cleanup leaves the watch alone');
    assert.equal(run(true), 1, 'the real end releases it');
});

test('the mail, OSINT and ops-log screens release the watch in cleanup()', () => {
    for (const f of ['mail-client/mail-client-minigame.js', 'osint-browser/osint-browser-minigame.js', 'ops-log/ops-log-minigame.js']) {
        const text = readFileSync(join(js, 'minigames', f), 'utf8');
        const body = text.slice(text.indexOf('    cleanup() {'));
        assert.match(body.slice(0, 400), /__routeInfoOff/, `${f} cleanup() unbinds`);
    }
});
