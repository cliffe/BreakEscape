/**
 * The Knock button on a lock screen closes it as the X does: cancelled, no "rejected" notice,
 * no wrong try. The real starters, MinigameFramework.endMinigame and lock screens run under jsdom.
 * Run: node test/js/own-rooms-knock-screens.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'own-rooms-knock-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
cpSync(join(here, '../../public/break_escape/js'), join(dir, 'js'), { recursive: true });
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
globalThis.window = dom.window;
for (const k of ['document', 'localStorage', 'HTMLElement', 'Node', 'MutationObserver']) globalThis[k] = dom.window[k];
// lockpicking makes its sound context at import; none of it is heard here
globalThis.AudioContext = dom.window.AudioContext = class { createGain() { return { connect() {}, gain: {} }; } };
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const load = rel => import(pathToFileURL(join(dir, 'js', rel)));
const starters = await load('systems/minigame-starters.js');
const { MinigameFramework } = await load('minigames/framework/minigame-manager.js');
const { MinigameScene } = await load('minigames/framework/base-minigame.js');
const { PinMinigame } = await load('minigames/pin/pin-minigame.js');
const { PasswordMinigame } = await load('minigames/password/password-minigame.js');
const { OwnRooms } = await load('systems/npc-own-rooms.js');

// Phaser draws the lock itself, which jsdom cannot: the screen is the framework's own base class
class Lockpick extends MinigameScene {}

const toasts = [], events = [];
window.MinigameFramework = MinigameFramework;
window.inventory = { items: [] };
window.gameAlert = (msg, kind, title) => toasts.push({ msg, kind, title });
window.eventDispatcher = { emit: (name, data) => events.push({ name, data }), on() {} };
window.minigameClosedByDamage = () => false;
MinigameFramework.init({ input: { mouse: {}, keyboard: {} } });
for (const [type, C] of [['pin', PinMinigame], ['password', PasswordMinigame], ['lockpicking', Lockpick]]) MinigameFramework.registerScene(type, C);

const lockable = { doorProperties: { locked: true, connectedRoom: 'x' } };
const SCREENS = {
    PIN: cb => starters.startPinMinigame(lockable, 'door', '1234', cb),
    password: cb => starters.startPasswordMinigame(lockable, 'door', 'pw', cb),
    lockpicking: cb => starters.startLockpickingMinigame(lockable, {}, 'medium', cb),
};

for (const [name, open] of Object.entries(SCREENS)) {
    test(`Knock on the ${name} screen closes it as cancelled: no rejected notice, no wrong try`, async () => {
        toasts.length = 0; events.length = 0;
        const rooms = new OwnRooms();
        window.npcOwnRooms = rooms;
        const g = { securedRoom: 'bunk', cfg: { ownRoom: true, knock: {}, openFor: ['ana'] } };
        rooms.armKnock(g);
        const results = [];
        open((ok, result) => results.push({ ok, result }));
        const mg = MinigameFramework.currentMinigame;
        assert.ok(mg, 'the lock screen opened');
        const btn = document.querySelector('.minigame-knock-button');
        assert.ok(btn, 'it has the Knock button');
        btn.click();
        await new Promise(r => setTimeout(r, 20));
        assert.equal(MinigameFramework.currentMinigame, null);
        assert.equal(results.length, 1);
        assert.equal(results[0].ok, false);
        assert.deepEqual(toasts.filter(t => t.kind === 'error' || /Rejected|Failed/i.test(`${t.title} ${t.msg}`)), []);
        assert.ok(!results[0].result?.failed && !results[0].result?.wrongKey);
        if (name !== 'lockpicking') assert.equal(results[0].result?.cancelled, true);
        assert.ok(!events.some(e => /unlock_failed|password_failed/.test(e.name)), JSON.stringify(events.map(e => e.name)));
        assert.ok(events.some(e => e.name === 'call_out:ana'));
    });
}

test('a success already shown is kept when the Knock button is pressed over it', () => {
    const rooms = new OwnRooms();
    const results = [];
    MinigameFramework.startMinigame('lockpicking', null, { onComplete: ok => results.push(ok) });
    MinigameFramework.currentMinigame.markSuccessPending();
    rooms.env.endMinigame();
    assert.deepEqual(results, [true]);
});

test('sideways phone: the rules that make room for Knock match the real PIN and password screens', () => {
    const q = '@media (max-height: 500px) and (min-width: 601px) {';
    for (const [name, sheet] of [['PIN', 'pin.css'], ['password', 'password-minigame.css']]) {
        const css = readFileSync(join(here, '../../public/break_escape/css', sheet), 'utf8');
        const block = css.split(q).slice(1).map(b => b.slice(0, b.indexOf('\n}'))).find(b => b.includes('minigame-knock-button'));
        const rooms = new OwnRooms();
        window.npcOwnRooms = rooms;
        rooms.armKnock({ securedRoom: 'bunk', cfg: { ownRoom: true, knock: {}, openFor: ['ana'] } });
        SCREENS[name](() => {});
        const selectors = [...block.matchAll(/^ {4}(\S[^{]*?) \{/gm)].map(m => m[1]);
        assert.ok(selectors.length >= 3, name);
        // jsdom has no reliable :has(), and every rule here is for a screen that has the button
        for (const sel of selectors) assert.ok(document.querySelector(sel.replace(/:has\([^)]*\)/g, '')), `${name}: ${sel}`);
        assert.match(block, /\.minigame-knock-button \{[^}]*height: 40px;/);
        MinigameFramework.endMinigame(false, null);
    }
});
