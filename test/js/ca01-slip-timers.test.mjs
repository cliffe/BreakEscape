// ca01 slip scene: run the real ScenarioTimerDispatcher over ca01's tail and done timers. A slip run (key not
// caught) lapses to "silent" only 75 s after the question is put, the clean tail never runs in a slip run, and the
// done backstops never leave a stuck player waiting.
// Run with: node --test test/js/ca01-slip-timers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const full = JSON.parse(readFileSync(join(root, 'scenarios/ca01_invoice_fraud/scenario.json.erb'), 'utf8').replace(/<%[\s\S]*?%>/g, ''));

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
    .split("'../systems/apply-actions.js'").join(`'${applyUrl}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(src));
await import(join(js, 'utils/global-condition.js'));

const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };
const ids = ['kit_ca01_t_there', 'kit_ca01_t_tail', 'kit_ca01_t_tail_slip', 'kit_ca01_t_done', 'kit_ca01_t_done_out', 'kit_ca01_t_done_late'];
const make = (caught, only = ids) => {
    listeners.clear();
    const gv = { ...full.globalVariables, kit_key_caught: caught };
    window.gameState.globalVariables = gv;
    const d = quiet(() => new ScenarioTimerDispatcher({ timers: full.timers.filter((t) => only.includes(t.id)) }, {}));
    const set = (k, v) => { gv[k] = v; quiet(() => bus.emit(`global_variable_changed:${k}`, { value: v })); };
    const t0 = Date.now();
    return { gv, set, at: (ms) => quiet(() => d.update(t0 + ms)) };
};
const out = (m) => { m.set('kit_ca01_out', true); m.at(0); };
const ask = (m) => { m.set('kit_ca01_out', true); m.set('kit_ca01_asked', true); m.set('kit_ca01_form_choice', ''); m.at(0); };

test('slip run: no silent at 50 s or 70 s after the question, silent after 75 s', () => {
    const m = make(false);
    ask(m);
    m.at(50000);
    assert.equal(m.gv.kit_ca01_form_choice, '', 'the clean tail does not run on a slip');
    m.at(70000);
    assert.equal(m.gv.kit_ca01_form_choice, '');
    m.at(80000);
    assert.equal(m.gv.kit_ca01_form_choice, 'silent');
});

test('the clean tail is never the one that fires in a slip run, and the slip tail never fires in a clean run', () => {
    const slip = full.timers.find((t) => t.id === 'kit_ca01_t_tail_slip');
    const clean = full.timers.find((t) => t.id === 'kit_ca01_t_tail');
    assert.match(slip.condition, /kit_key_caught !== true/);
    assert.match(clean.condition, /kit_key_caught === true/);
    assert.equal(slip.delayMs, 75000);
    const m = make(true);
    ask(m);
    m.at(80000);
    assert.equal(m.gv.kit_ca01_form_choice, 'silent', 'a clean run lapses on the clean tail');
});

test('a made choice is never overwritten by either tail', () => {
    for (const caught of [false, true]) {
        const m = make(caught);
        ask(m);
        m.set('kit_ca01_form_choice', 'ring');
        m.at(120000);
        assert.equal(m.gv.kit_ca01_form_choice, 'ring');
    }
});

test('the walk timer sets there four seconds after out', () => {
    const m = make(false);
    out(m);
    m.at(3000);
    assert.equal(m.gv.kit_ca01_there, false);
    m.at(5000);
    assert.equal(m.gv.kit_ca01_there, true);
});

test('done backstop: not set 60 s after the question, set once the delay and idle spell have passed', () => {
    const m = make(false);
    ask(m);
    m.set('kit_ca01_form_choice', 'ring');
    m.at(60000);
    assert.equal(m.gv.kit_ca01_done, false);
    m.at(200000);
    assert.equal(m.gv.kit_ca01_done, true);
});

test('out backstop: a player who goes out and is never asked is released at out + 155 s', () => {
    // the walk timer is left out here: it sets `there` four seconds in, which is what normally stops this backstop
    const m = make(false, ['kit_ca01_t_done_out']);
    out(m);
    m.at(150000);
    assert.equal(m.gv.kit_ca01_done, false);
    m.at(170000);
    assert.equal(m.gv.kit_ca01_done, true);
});

test('late backstop: set by out + 300 s plus the 30 s idle cap, even when asked and there', () => {
    const m = make(false);
    out(m);
    m.set('kit_ca01_asked', true);
    m.set('kit_ca01_there', true);
    m.set('kit_ca01_form_choice', 'asked');
    m.at(290000);
    assert.equal(m.gv.kit_ca01_done, true, 'the 95 s asked backstop has long since run');
    const late = full.timers.find((t) => t.id === 'kit_ca01_t_done_late');
    assert.equal(late.delayMs, 300000);
    assert.equal(late.idleMaxWaitMs, 30000);
});
