// Backup recovery console (backlog 9): the X sits in the console window's title bar, a box in the
// bar's flow, so it can never cover the cost panel's banner (#backup-recovery-panel-banner) in the
// body below. Built from the real base class and the real scene (no stubs), so a change that moves
// the X back onto the game area (the old absolute corner) fails here.
// Run with: node test/js/backup-recovery-close-clear-of-banner.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../public/break_escape');
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.document = dom.window.document;
globalThis.window = { gameState: { globalVariables: {} }, inventory: { items: [] } };
const { BackupRecoveryMinigame } = await import(pathToFileURL(join(root, 'js/minigames/backup-recovery/backup-recovery-minigame.js')).href);
const framework = readFileSync(join(root, 'css/minigames-framework.css'), 'utf8');

const config = {
    backupRecoverySources: [
        { id: 'escrow', name: 'Escrow', status: 'READY', bullets: ['b'], compromised: false, etaHours: 8,
          bannerText: 'CAUTION: LONG WINDOW', bannerTone: 'warning' }
    ]
};

function open() {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const mg = new BackupRecoveryMinigame(container, { lockable: { scenarioData: { minigameData: config } } });
    mg.init();
    mg.start();
    return { container, mg };
}

test('the X is a child of the console title bar, outside the body that holds the banner', () => {
    const { container } = open();
    const x = container.querySelector('#minigame-close');
    assert.ok(x, 'the X exists');
    assert.ok(x.parentElement.classList.contains('console-titlebar'), 'the X is in the title bar (the frame top strip)');
    const body = container.querySelector('.console-body');
    assert.ok(!body.contains(x), 'the X is not inside the body');
    const bar = container.querySelector('.console-titlebar');
    assert.ok(!bar.contains(body), 'the body is not inside the bar');
    assert.ok(bar.compareDocumentPosition(body) & 4, 'the bar comes before the body in the window');
});

test('the banner is in the body and the bar holds no banner', () => {
    const { container } = open();
    container.querySelector('.backup-recovery-tile[data-source-id="escrow"]').click();
    const banner = container.querySelector('#backup-recovery-panel-banner');
    assert.ok(banner, 'the cost panel banner exists');
    assert.ok(container.querySelector('.console-body').contains(banner), 'the banner is in the body');
    assert.ok(!container.querySelector('.console-titlebar').contains(banner), 'the bar does not hold the banner');
    assert.match(banner.textContent, /CAUTION: LONG WINDOW/, 'the banner reads whole');
});

test('no second close control: no Cancel button, the X is the one way out', () => {
    const { container } = open();
    assert.equal(container.querySelector('#minigame-cancel'), null);
    assert.equal(container.querySelectorAll('.minigame-close-button').length, 1);
});

test('the framework CSS keeps the bar X in the bar flow, not absolutely placed over the body', () => {
    const at = framework.indexOf('.console-titlebar > .minigame-close-button {');
    assert.ok(at >= 0, 'the bar X rule exists');
    const rule = framework.slice(at, framework.indexOf('}', at));
    assert.match(rule, /position:\s*relative/);
    assert.match(rule, /top:\s*auto/);
    assert.match(rule, /right:\s*auto/);
    assert.match(rule, /flex:\s*none/);
    const bar = framework.slice(framework.indexOf('.console-titlebar {'), framework.indexOf('}', framework.indexOf('.console-titlebar {')));
    assert.match(bar, /flex: none/, 'the bar does not shrink under the body');
});

test('the banner rule reserves nothing it needs to dodge: no absolute or fixed placement in the scene sheet', () => {
    const css = readFileSync(join(root, 'css/backup-recovery-minigame.css'), 'utf8');
    assert.ok(!/position:\s*(absolute|fixed)/.test(css), 'no scene rule floats over the window');
    assert.doesNotMatch(css, /minigame-close-button/, 'the scene sheet does not place the X');
});
