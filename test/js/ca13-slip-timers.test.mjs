// ca13 slip scene: run the real ScenarioTimerDispatcher over ca13's tail timers. A slip run (key not caught)
// lapses to "silent" only 75 s after the question is put; a clean run keeps the 45 s tail.
// Run with: node --test test/js/ca13-slip-timers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const full = JSON.parse(readFileSync(join(root, 'scenarios/ca13_ai_assistant/scenario.json.erb'), 'utf8').replace(/<%[\s\S]*?%>/g, ''));

const listeners = new Map();
const bus = {
    on(e, h) { (listeners.get(e) || listeners.set(e, []).get(e)).push(h); },
    off() {},
    emit(e, p) { for (const h of listeners.get(e) || []) h(p); }
};
globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: bus };
globalThis.__hints = [];
const applyUrl = dataUrl('export function applyActions(a) { for (const x of a) globalThis.__hints.push(x.message); return []; }');
const src = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
    .split("'../utils/parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(src));
await import(join(js, 'utils/global-condition.js'));

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const ids = ['kit_ca13_t_tail', 'kit_ca13_t_tail_slip', 'kit_ca13_t_done'];
const make = (caught) => {
    listeners.clear();
    const gv = { ...full.globalVariables, kit_key_caught: caught };
    window.gameState.globalVariables = gv;
    const d = quiet(() => new ScenarioTimerDispatcher({ timers: full.timers.filter((t) => ids.includes(t.id)) }, {}));
    const set = (k, v) => { gv[k] = v; quiet(() => bus.emit(`global_variable_changed:${k}`, { value: v })); };
    const t0 = Date.now();
    return { gv, set, at: (ms) => quiet(() => d.update(t0 + ms)) };
};
const ask = (m) => { m.set('kit_ca13_out', true); m.set('kit_ca13_asked', true); m.set('kit_ca13_send_choice', ''); m.at(0); };

test('slip run: no silent at 50 s or 70 s after the question, silent after 75 s', () => {
    const m = make(false);
    ask(m);
    m.at(50000);
    assert.equal(m.gv.kit_ca13_send_choice, '', 'the clean 45 s tail does not run on a slip');
    m.at(70000);
    assert.equal(m.gv.kit_ca13_send_choice, '');
    m.at(80000);
    assert.equal(m.gv.kit_ca13_send_choice, 'silent');
});

test('clean run: the 45 s tail still lapses to silent', () => {
    const m = make(true);
    ask(m);
    m.at(30000);
    assert.equal(m.gv.kit_ca13_send_choice, '');
    m.at(50000);
    assert.equal(m.gv.kit_ca13_send_choice, 'silent');
});

test('a made choice is never overwritten by either tail', () => {
    for (const caught of [false, true]) {
        const m = make(caught);
        ask(m);
        m.set('kit_ca13_send_choice', 'ring');
        m.at(120000);
        assert.equal(m.gv.kit_ca13_send_choice, 'ring');
    }
});

test('done backstop: not set at 60 s after the question, set once the 85 s delay and idle spell have passed', () => {
    const m = make(false);
    ask(m);
    m.set('kit_ca13_send_choice', 'ring');
    m.at(60000);
    assert.equal(m.gv.kit_ca13_done, false);
    m.at(160000);
    assert.equal(m.gv.kit_ca13_done, true);
});
