/**
 * A monitor-style PC desktop shows the PC's observations in a slim status line under the
 * top strip, only when it has some, escaped (IDEAS_BACKLOG: monitor desktops showed none).
 * Runs the real createMonitorDesktopUI and headerObservations.
 * Run: bin/test-js test/js/pc-desktop-observations.test.mjs
 */
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'monitor-observations-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel, rewrites = []) => {
    let code = readFileSync(join(js, rel), 'utf8');
    for (const [a, b] of rewrites) code = code.replace(a, b);
    put(rel, code);
};
put('utils/helpers.js', 'export function makeDraggable() {}\n');
// The real dash conversion: the notice must show an en dash for a name typed with " -- "
copy('utils/display-dashes.js');
put('utils/conditional-text.js', 'export function resolveObjectField(o, f, d) { return (o && o[f] != null) ? o[f] : d; }\n');
// The container's inventory is a stub
put('systems/inventory.js',
    'export async function addToInventory() { return { ok: true, reason: "added" }; }\n' +
    'export function removeFromInventory() {}\n' +
    'export function inventoryImageKey(d) { return (typeof d?.sprite === "string" && d.sprite) || d?.type; }\n');
for (const rel of ['utils/escape-html.js', 'utils/more-below.js', 'utils/scroll-cue.js', 'utils/computer-keywords.js', 'utils/pc-monitor.js',
    'utils/npc-headshot.js', 'utils/pc-taskbar.js', 'utils/author-html.js', 'utils/remote-host-text.js', 'utils/compromise-bolt.js',
    'utils/sync-before-fetch.js', 'utils/desktop-answer.js', 'utils/container-read.js', 'minigames/container/container-item-image.js',
    'minigames/framework/base-minigame.js', 'minigames/container/container-minigame.js', 'minigames/container/cached-accounts-panel.js', 'minigames/network-view/ops-model.js', 'minigames/network-view/attack-words.js', 'minigames/network-view/attack-fit.js', 'systems/pc-sessions.js', 'systems/mfa-client.js', 'systems/helpdesk-client.js']) copy(rel);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { ContainerMinigame } = await import(pathToFileURL(join(dir, 'minigames/container/container-minigame.js')));

function render(scenarioData, notices = '') {
    const host = document.createElement('div');
    const proto = ContainerMinigame.prototype;
    const self = {
        containerItem: { scenarioData }, gameContainer: host,
        headerObservations: proto.headerObservations,
        sessionNoticesHtml: () => notices,
        mountTaskbar() {}, mountCachedAccounts() {}, mountRecords() {}, decorateRemoteView() {}, loginSession: () => null, watchDesktopScroll() {}
    };
    proto.createMonitorDesktopUI.call(self);
    return host;
}

test('observations show in a status line, between the top strip and the icons', () => {
    const host = render({ name: 'Danny PC', observations: 'Danny\'s workstation -- a half-eaten sandwich beside it' }, '<div class="desktop-claim-line">x</div>');
    const status = host.querySelector('.pc-desktop-status');
    assert.ok(status, 'status line present');
    assert.equal(status.textContent, 'Danny\'s workstation \u2013 a half-eaten sandwich beside it');
    const kids = [...host.querySelector('.pc-desktop').children].map(c => c.className.split(' ')[0]);
    assert.deepEqual(kids.slice(0, 4), ['pc-desktop-topbar', 'pc-desktop-status', 'pc-desktop-tools', 'desktop-background']);
});

test('the status line stands alone when there is no session notice', () => {
    const host = render({ name: 'Kiosk', observations: 'A dusty kiosk' });
    assert.equal(host.querySelector('.pc-desktop-topbar'), null);
    assert.equal(host.querySelector('.pc-desktop-status').textContent, 'A dusty kiosk');
});

test('no observations, no status line', () => {
    for (const obs of [undefined, '', null]) {
        const host = render({ name: 'Bare PC', observations: obs });
        assert.equal(host.querySelector('.pc-desktop-status'), null);
    }
});

test('observations are escaped', () => {
    const host = render({ name: 'PC', observations: '<img src=x onerror=alert(1)> & <b>bold</b>' });
    const status = host.querySelector('.pc-desktop-status');
    assert.equal(status.querySelector('img'), null);
    assert.equal(status.querySelector('b'), null);
    assert.equal(status.textContent, '<img src=x onerror=alert(1)> & <b>bold</b>');
});

test('a PC with a password or sign-in shows none once open: they describe the lock (PC polish 1)', () => {
    for (const lockType of ['password', 'login']) {
        const host = render({ name: 'Derek PC', type: 'pc', lockType, locked: false, observations: 'Password locked' });
        assert.equal(host.querySelector('.pc-desktop-status'), null, lockType);
    }
    const keyed = render({ name: 'Keyed PC', type: 'pc', lockType: 'key', observations: 'A key-locked case' });
    assert.equal(keyed.querySelector('.pc-desktop-status').textContent, 'A key-locked case');
});
