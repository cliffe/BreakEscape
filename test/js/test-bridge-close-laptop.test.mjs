// The bridge's minigame.close in an app opened from the attack laptop: the frame's X closes the
// whole laptop, so a plain close() presses "< Laptop" and close({ closeLaptop: true }) the X.
// Run with: node test/js/test-bridge-close-laptop.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
// Copy list: minigames.js and its static imports (keep in step with its import lines)
const dir = mkdtempSync(join(tmpdir(), 'bridge-close-laptop-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
mkdirSync(join(dir, 'systems/test-bridge'), { recursive: true });
mkdirSync(join(dir, 'utils'), { recursive: true });
for (const f of ['systems/test-bridge/minigames.js', 'systems/test-bridge/input.js', 'utils/display-dashes.js', 'utils/overlay-open.js']) {
    writeFileSync(join(dir, f), readFileSync(join(js, f), 'utf8'));
}
writeFileSync(join(dir, 'systems/test-bridge/state.js'), 'export const activeMinigameSummary = () => null;\n');
writeFileSync(join(dir, 'systems/test-bridge/log.js'), 'export const logAction = () => {};\n');

const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.PointerEvent = dom.window.PointerEvent || dom.window.MouseEvent;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;

const { minigameBridge } = await import(pathToFileURL(join(dir, 'systems/test-bridge/minigames.js')));
window.HTMLElement.prototype.getBoundingClientRect = function () {
    return { width: 20, height: 20, left: 0, top: 0, right: 20, bottom: 20, x: 0, y: 0 };
};

function rig(framed) {
    const pressed = [];
    const container = document.createElement('div');
    if (framed) container.classList.add('laptop-app-framed');
    container.innerHTML = '<div class="laptop-frame-bar">'
        + (framed ? '<button class="laptop-frame-back">&lt; Laptop</button>' : '')
        + '<button class="minigame-close-button">x</button></div>';
    document.body.appendChild(container);
    window.pendingContainerReturn = null;
    window.MinigameFramework = { currentMinigame: { container, isTestVisible: () => true } };
    for (const b of container.querySelectorAll('button')) {
        b.addEventListener('click', () => {
            pressed.push(b.className);
            window.MinigameFramework.currentMinigame = null;
            container.remove();
        });
    }
    return pressed;
}

test('close() in a laptop app goes back to the laptop, not the X', async () => {
    const pressed = rig(true);
    const res = await minigameBridge.close();
    assert.equal(res.ok, true);
    assert.deepEqual(pressed, ['laptop-frame-back']);
});

test('close({ closeLaptop: true }) presses the X', async () => {
    const pressed = rig(true);
    const res = await minigameBridge.close({ closeLaptop: true });
    assert.equal(res.ok, true);
    assert.deepEqual(pressed, ['minigame-close-button']);
});

test('outside the frame close() presses the X as before', async () => {
    const pressed = rig(false);
    await minigameBridge.close();
    assert.deepEqual(pressed, ['minigame-close-button']);
});
