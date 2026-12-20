// ca07: no lapse ("silent") and no done backstop fires less than 30 s after the player closed Graham's chat, an X-close
// included. Runs the real ScenarioTimerDispatcher over ca07's three timers with a stub chat that opens and closes.
// The chat close restarts the idle run (_trackIdle: busy -> _idleSince null, first free frame -> restart) and the
// timers carry idleForMs; the done-after-X-close mapping adds no timer of its own, it runs on the done event.
// Run with: node --test test/js/ca07-chat-close-idle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const full = JSON.parse(readFileSync(join(root, 'scenarios/ca07_voice_ceo/scenario.json.erb'), 'utf8').replace(/<%[\s\S]*?%>/g, ''));

const listeners = new Map();
const bus = {
    on(e, h) { (listeners.get(e) || listeners.set(e, []).get(e)).push(h); },
    off() {},
    emit(e, p) { for (const h of listeners.get(e) || []) h(p); }
};
const fw = { currentMinigame: null, isOpen(s) { const m = this.currentMinigame; return !!m && !m._ending && m._sceneType === s; } };
globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: bus, MinigameFramework: fw };
const applyUrl = dataUrl('export function applyActions() { return []; }');
const src = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8').split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(src));
await import(join(js, 'utils/global-condition.js'));

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const ids = ['kit_ca07_t_tail', 'kit_ca07_t_done'];
const make = () => {
    listeners.clear();
    fw.currentMinigame = null;
    const gv = { ...full.globalVariables };
    window.gameState.globalVariables = gv;
    const d = quiet(() => new ScenarioTimerDispatcher({ timers: full.timers.filter((t) => ids.includes(t.id)) }, {}));
    const set = (k, v) => { gv[k] = v; quiet(() => bus.emit(`global_variable_changed:${k}`, { value: v })); };
    const t0 = Date.now();
    const at = (ms) => quiet(() => d.update(t0 + ms));
    const openChat = (ms) => { fw.currentMinigame = { _sceneType: 'person-chat' }; at(ms); };
    const closeChat = (ms) => { fw.currentMinigame = null; at(ms); };
    set('kit_ca07_out', true); set('kit_ca07_asked', true); set('kit_ca07_call_choice', ''); at(0);
    return { gv, at, openChat, closeChat };
};

// every close time, from before the tail is due to well past the done backstop and its cap
for (const closeAt of [20000, 60000, 100000, 140000, 170000, 260000]) {
    test(`chat closed ${closeAt / 1000} s after the ask: no silent and no done within 30 s, then both can fire`, () => {
        const m = make();
        m.openChat(closeAt - 5000);
        // keep the chat open, then X-close
        m.closeChat(closeAt);
        for (let s = 1; s < 30; s++) {
            m.at(closeAt + s * 1000);
            assert.equal(m.gv.kit_ca07_call_choice, '', `no lapse ${s} s after the close`);
            assert.notEqual(m.gv.kit_ca07_done, true, `no done ${s} s after the close`);
        }
        m.at(closeAt + 300000);
        assert.equal(m.gv.kit_ca07_call_choice, 'silent');
        assert.equal(m.gv.kit_ca07_done, true);
    });
}

test('an open chat holds both timers however late; the quiet spell then counts from the close', () => {
    const m = make();
    m.openChat(10000);
    m.at(200000);
    assert.equal(m.gv.kit_ca07_call_choice, '');
    assert.notEqual(m.gv.kit_ca07_done, true);
    m.closeChat(200000);
    m.at(200000 + 29000);
    assert.equal(m.gv.kit_ca07_call_choice, '');
    assert.notEqual(m.gv.kit_ca07_done, true);
});
