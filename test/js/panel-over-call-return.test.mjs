// A panel (Notepad, Casebook) opened over a held call comes back to the call on the player's own
// close (X, Esc), and releases it on a forced close (hit, knock-out). minigame-manager's
// returnTo.onOwnClose; the rest of S12 return-to is covered by social-return-to.test.mjs.
// Run with: node test/js/panel-over-call-return.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const read = (rel) => readFileSync(join(js, rel), 'utf8');

const dir = mkdtempSync(join(tmpdir(), 'panel-over-call-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['minigames/framework/minigame-manager.js', 'minigames/framework/base-minigame.js',
    'minigames/framework/social-overlay.js', 'utils/display-dashes.js', 'utils/escape-html.js', 'utils/author-html.js', 'ui/modal-stack.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), read(rel));
}

const listeners = [];
function el(tag = 'div') {
    const node = {
        tagName: tag.toUpperCase(), children: [], attrs: {}, style: {}, dataset: {}, className: '',
        textContent: '', type: '', parent: null,
        classList: { toggle() {}, add() {}, remove() {} },
        appendChild(c) { c.parent = node; node.children.push(c); return c; },
        remove() {},
        setAttribute(k, v) { node.attrs[k] = String(v); },
        hasAttribute(k) { return k in node.attrs; },
        addEventListener() {}, removeEventListener() {},
        contains() { return false; }, matches() { return false; }, blur() {}, querySelectorAll() { return []; },
    };
    return node;
}
globalThis.document = {
    body: el('body'), activeElement: null, createElement: (t) => el(t),
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener: (type, fn, capture) => { if (type === 'keydown') listeners.push({ fn, capture: !!capture }); },
    removeEventListener: (type, fn) => { const i = listeners.findIndex((l) => l.fn === fn); if (i !== -1) listeners.splice(i, 1); },
};
document.activeElement = document.body;
function press(key) {
    const ev = { key, repeat: false, stopped: false, preventDefault() {}, stopPropagation() { this.stopped = true; }, stopImmediatePropagation() { this.stopped = true; } };
    for (const l of [...listeners.filter((x) => x.capture), ...listeners.filter((x) => !x.capture)]) { if (ev.stopped) break; l.fn(ev); }
}
globalThis.window = {
    pauseKeyboardInput() {}, resumeKeyboardInput() {},
    eventDispatcher: { emit() {} },
};
globalThis.console = { ...console, log() {} };

const { MinigameFramework: FW } = await import(pathToFileURL(join(dir, 'minigames/framework/minigame-manager.js')).href);
const { MinigameScene } = await import(pathToFileURL(join(dir, 'minigames/framework/base-minigame.js')).href);
window.MinigameFramework = FW;
FW.init({ input: { mouse: { enabled: true }, keyboard: { enabled: true } } });

class Plain extends MinigameScene { init() {} }
FW.registerScene('phone-chat', Plain);
FW.registerScene('notes', Plain);
function reset() { while (FW.currentMinigame) FW.forceCloseMinigame(); }

/** The call, held, with a panel started over it the way the phone does it. */
function callUnderPanel(returnToExtra = { onOwnClose: true }) {
    const released = [];
    const call = FW.startMinigame('phone-chat', null, { ringerCall: { id: 'c1' }, onComplete: (s, r) => released.push({ s, r }) });
    call.params.suspended = true;
    const panel = FW.startMinigame('notes', null, {
        returnTo: { sceneType: 'phone-chat', ...returnToExtra, params: { startKnot: undefined, fromTag: true, npcId: 'desk' } }
    });
    return { call, panel, released };
}

test('the panel\'s own X puts the same call back with its params, suspended off, and no release', () => {
    reset();
    const { call, panel, released } = callUnderPanel();
    assert.equal(FW.currentMinigame, panel);
    panel.closeByPlayer();
    const back = FW.currentMinigame;
    assert.equal(back._sceneType, 'phone-chat');
    assert.notEqual(back, call);
    assert.equal(back.params.ringerCall.id, 'c1', 'the held call\'s own params come back');
    assert.equal(back.params.suspended, false);
    assert.equal(back.params.fromTag, true);
    assert.equal(back.params.npcId, 'desk');
    assert.equal(released.length, 0, 'the call was not ended or released');
});

test('Escape on the panel acts as X: the call returns, it is not ended', () => {
    reset();
    const { panel, released } = callUnderPanel();
    press('Escape');
    assert.equal(FW.currentMinigame?._sceneType, 'phone-chat', 'back on the call');
    assert.notEqual(FW.currentMinigame, panel);
    assert.equal(released.length, 0);
});

test('a forced close of the panel (hit, knock-out) releases the call once, as aborted via the child', () => {
    for (const end of [() => FW.forceCloseMinigame(), () => FW.endMinigame(false, null), (p) => p.complete(false)]) {
        reset();
        const { panel, released } = callUnderPanel();
        end(panel);
        assert.equal(FW.currentMinigame, null, 'the call does not reopen');
        assert.equal(released.length, 1);
        assert.equal(released[0].r.viaChild, true);
        assert.equal(released[0].r.aborted, true);
    }
});

test('control: without onOwnClose the panel\'s X does not bring the call back (it releases it)', () => {
    reset();
    const { panel, released } = callUnderPanel({});
    panel.closeByPlayer();
    assert.equal(FW.currentMinigame, null);
    assert.equal(released.length, 1);
});

test('the call comes back again after a second look (open, X, open, X)', () => {
    reset();
    let { panel } = callUnderPanel();
    panel.closeByPlayer();
    const again = FW.currentMinigame;
    again.params.suspended = true;
    const second = FW.startMinigame('notes', null, {
        returnTo: { sceneType: 'phone-chat', onOwnClose: true, params: { fromTag: true } }
    });
    second.closeByPlayer();
    assert.equal(FW.currentMinigame?._sceneType, 'phone-chat');
    assert.equal(FW.currentMinigame.params.ringerCall.id, 'c1');
});
