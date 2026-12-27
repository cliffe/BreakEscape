// Review item 2 minor: the toast lanes (ui/hud-lanes.js) hold a toast that was up before a panel opened. The
// lanes' body observer stamped the panel's opening only in a microtask after the minigame's start() returned,
// so a toast the minigame raised from its own constructor, init or start could count as "before" and wait
// for the close. startMinigame now stamps the container (_hudOpenedAt) as it adds it, before the minigame runs.
// Run with: node test/js/minigame-open-stamp.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'minigame-open-stamp-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
mkdirSync(join(dir, 'framework'), { recursive: true });
writeFileSync(join(dir, 'framework/base-minigame.js'), 'export class MinigameScene {}\n');
writeFileSync(join(dir, 'framework/minigame-manager.js'),
    readFileSync(join(js, 'minigames/framework/minigame-manager.js'), 'utf8'));
const { MinigameFramework } = await import(pathToFileURL(join(dir, 'framework/minigame-manager.js')));
const { waitsBehindPanel } = await import(pathToFileURL(join(js, 'ui/hud-lanes.js')));

console.log = () => {};
console.warn = () => {};

function stubElement() {
    return {
        className: '', dataset: {},
        classList: { add() {}, remove() {}, toggle() {} },
        setAttribute() {}, appendChild() {}, remove() {}, hasAttribute() { return false; },
        querySelector() { return null; }, querySelectorAll() { return []; }
    };
}
const added = [];
globalThis.document = {
    body: { classList: { toggle() {} }, appendChild(el) { added.push(el); } },
    createElement: () => stubElement(),
    querySelector: () => null,
    querySelectorAll: () => []
};
globalThis.window = {
    pauseKeyboardInput() {}, resumeKeyboardInput() {},
    cancelClickToMove() {}, holdRecentNotifications() {},
    barkSystem: { drainDeferredBarks() {} }
};

const spin = (ms) => { const end = Date.now() + ms; while (Date.now() < end) { /* a slow init */ } };

test('the container is stamped as it is added, so a toast from the minigame\'s own init never waits', () => {
    const seen = {};
    class Slow {
        constructor(container) { this.container = container; seen.stampAtConstruct = container._hudOpenedAt; spin(3); }
        init() { spin(3); seen.toast = { type: 'info', shownAt: Date.now() }; }
        start() {}
        cleanup() {}
    }
    const fw = Object.create(MinigameFramework);
    fw.currentMinigame = null;
    fw.registeredScenes = {};
    fw._releasedParents = new WeakSet();
    fw.registerScene('slow', Slow);
    fw.startMinigame('slow', null, {});
    const container = added.find((el) => el.className === 'minigame-container');
    assert.ok(container, 'the manager made and added the container');
    assert.equal(typeof seen.stampAtConstruct, 'number', 'stamped before the minigame was built');
    assert.equal(container._hudOpenedAt, seen.stampAtConstruct);
    assert.ok(seen.toast.shownAt - container._hudOpenedAt >= 3, 'the init toast came well after the stamp');
    assert.equal(waitsBehindPanel(seen.toast, container._hudOpenedAt), false, 'so it is not "before" the panel');
});
