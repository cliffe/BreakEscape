// Short screens: a PC desktop scrolled down to a file keeps that position after the file is closed
// (the desktop is rebuilt on the way back). Taller screens open at the top, as before.
// Same harness as access-from-desktop.test.mjs; run it the same way:
// (ulimit -v 2000000; node --max-old-space-size=300 test/js/desktop-scroll-return.test.mjs)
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
const dir = mkdtempSync(join(tmpdir(), 'desktop-scroll-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
const copy = (rel) => put(rel, readFileSync(join(js, rel), 'utf8'));
put('utils/constants.js', 'export const DOOR_ALIGN_OVERLAP = 64;\n');
put('core/rooms.js', 'export const rooms = {};\n');
put('systems/doors.js', 'export function unlockDoor() {}\n');
put('systems/minigame-starters.js', ['startLockpickingMinigame', 'startKeySelectionMinigame', 'startPinMinigame', 'startPasswordMinigame',
    'startRansomwareDisplayMinigame', 'startBackupRecoveryMinigame', 'startInfusionPumpMinigame'].map(n => `export function ${n}() {}`).join('\n'));
put('systems/ui-sounds.js', 'export function playUISound() {}\n');
put('minigames/biometrics/fingerprint-reader-minigame.js', 'export function startFingerprintReader() {}\n');
put('minigames/ble-scanner/ble-scanner-minigame.js', 'export function applyBlePairEffects() {}\n');
put('systems/lockpick-catch.js', 'export function catchLockpickInView() { return false; } export function anyKeyMightFitLock() { return true; } export function lockKeyPinsOf() { return undefined; }\n');
put('utils/helpers.js', 'export function makeDraggable() {}\n');
put('utils/display-dashes.js', 'export function displayDashes(s) { return s; }\n');
put('systems/inventory.js',
    'export async function addToInventory() { return { ok: true }; }\n' +
    'export function removeFromInventory() {}\n' +
    'export function inventoryImageKey(d) { return d?.type; }\n');
for (const rel of ['utils/escape-html.js', 'utils/lock-scope-refusal.js', 'utils/dispense-on-unlock.js', 'utils/more-below.js', 'utils/scroll-cue.js',
    'utils/computer-keywords.js', 'utils/pc-monitor.js', 'utils/npc-headshot.js', 'utils/pc-taskbar.js', 'utils/author-html.js',
    'utils/locked-hint.js', 'utils/conditional-text.js', 'utils/parse-literal.js', 'systems/global-writer.js', 'systems/captures.js',
    'utils/remote-host-text.js', 'utils/compromise-bolt.js', 'systems/unlock-system.js', 'systems/pc-sessions.js', 'systems/mfa-client.js',
    'systems/helpdesk-client.js', 'utils/sync-before-fetch.js', 'utils/desktop-answer.js', 'utils/container-read.js', 'systems/keyring.js',
    'systems/network-links.js', 'minigames/framework/base-minigame.js', 'minigames/container/container-item-image.js',
    'minigames/container/container-minigame.js', 'minigames/container/cached-accounts-panel.js', 'minigames/network-view/ops-model.js',
    'minigames/network-view/attack-words.js', 'minigames/network-view/attack-fit.js']) copy(rel);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const at = (rel) => pathToFileURL(join(dir, rel)).href;
const { ContainerMinigame, returnToContainerAfterNotes } = await import(at('minigames/container/container-minigame.js'));

const FILES = Array.from({ length: 12 }, (_, i) => ({ id: `file_${i}`, type: 'text_file', name: `File ${i}.txt`, text: 'x' }));
const PC = { objectId: 'desk_pc', scenarioData: { id: 'desk_pc', type: 'pc', name: 'Front desk', locked: false, contents: FILES } };
let shortScreen = true;

function setup() {
    document.body.innerHTML = '';
    window.breakEscapeConfig = { gameId: 5 };
    window.gameState = { globalVariables: {} };
    window.gameScenario = { rooms: {} };
    window.eventDispatcher = { emit: () => {}, on: () => {} };
    window.gameAlert = () => {};
    window.playUISound = () => {};
    window.pendingContainerReturn = null;
    // A reopen reloads the files from the server
    window.gameId = 5;
    window.fetch = globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ contents: FILES }) });
    window.matchMedia = (q) => ({ matches: q === '(max-height: 450px)' && shortScreen });
    // The reader a file opens: it takes the desktop's place, as the text file window does
    window.handleObjectInteraction = () => window.MinigameFramework.startMinigame('text-file', null, {});
    window.MinigameFramework = {
        mainGameScene: {},
        currentMinigame: null,
        startMinigame(type, container, params) {
            if (this.currentMinigame) this.endMinigame(false, null);
            let m = { params, cleanup() {} };
            if (type === 'container') {
                const el = document.createElement('div');
                document.body.appendChild(el);
                m = new ContainerMinigame(el, params);
                this.currentMinigame = m;
                m.init();
                m.start();
            }
            this.currentMinigame = m;
            return m;
        },
        endMinigame() {
            const m = this.currentMinigame;
            if (!m || m._ending) return;
            m._ending = true;
            m.cleanup();
            if (this.currentMinigame === m) this.currentMinigame = null;
            m.container?.remove?.();
        }
    };
    window.startContainerMinigame = (item, contents, takeable, desktop, extra = {}) =>
        window.MinigameFramework.startMinigame('container', null, { title: item.scenarioData.name, containerItem: item, contents, isTakeable: takeable, desktopMode: desktop, ...extra });
}

const settle = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 30)); };
const desk = () => document.querySelector('.pc-desktop > .desktop-background');
const openDesktop = async () => { window.startContainerMinigame(PC, FILES, false, true); await settle(); };

async function openFileAndClose() {
    desk().scrollTop = 140;
    document.querySelectorAll('.desktop-icon')[8].click();
    await settle();
    assert.ok(window.pendingContainerReturn, 'the file was opened with the desktop due back');
    assert.equal(desk(), null, 'the desktop is gone while the file is read');
    window.MinigameFramework.endMinigame();
    returnToContainerAfterNotes();
    await settle();
}

test('short screen: closing a file leaves the desktop scrolled where it was', async () => {
    shortScreen = true;
    setup();
    await openDesktop();
    await openFileAndClose();
    assert.equal(desk().scrollTop, 140);
});

test('short screen: a desktop closed and opened afresh starts at the top', async () => {
    shortScreen = true;
    setup();
    await openDesktop();
    await openFileAndClose();
    window.pendingContainerReturn = null;
    window.MinigameFramework.endMinigame();
    await openDesktop();
    assert.equal(desk().scrollTop, 0);
});

test('taller screen: the desktop opens at the top, as before', async () => {
    shortScreen = false;
    setup();
    await openDesktop();
    await openFileAndClose();
    assert.equal(desk().scrollTop, 0);
});
