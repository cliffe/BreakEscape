// ca20 slip scene: run the real ScenarioTimerDispatcher over ca20's tail and done timers. A slip run (key not
// caught) lapses to "silent" only 75 s after the question is put, the clean tail never runs in a slip run, and the
// done backstops never leave a stuck player waiting.
// Run with: node --test test/js/ca20-slip-timers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const full = JSON.parse(readFileSync(join(root, 'scenarios/ca20_remote_and_mobile_working/scenario.json.erb'), 'utf8').replace(/<%[\s\S]*?%>/g, ''));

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
const ids = ['kit_ca20_t_there', 'kit_ca20_t_tail', 'kit_ca20_t_tail_slip', 'kit_ca20_t_done', 'kit_ca20_t_done_out', 'kit_ca20_t_done_late'];
const make = (caught, only = ids) => {
    listeners.clear();
    const gv = { ...full.globalVariables, kit_key_caught: caught };
    window.gameState.globalVariables = gv;
    const d = quiet(() => new ScenarioTimerDispatcher({ timers: full.timers.filter((t) => only.includes(t.id)) }, {}));
    const set = (k, v) => { gv[k] = v; quiet(() => bus.emit(`global_variable_changed:${k}`, { value: v })); };
    const t0 = Date.now();
    return { gv, set, at: (ms) => quiet(() => d.update(t0 + ms)) };
};
const out = (m) => { m.set('kit_ca20_out', true); m.at(0); };
const ask = (m) => { m.set('kit_ca20_out', true); m.set('kit_ca20_asked', true); m.set('kit_ca20_login_choice', ''); m.at(0); };

test('slip run: no silent at 50 s or 70 s after the question, silent after 75 s', () => {
    const m = make(false);
    ask(m);
    m.at(50000);
    assert.equal(m.gv.kit_ca20_login_choice, '', 'the clean tail does not run on a slip');
    m.at(70000);
    assert.equal(m.gv.kit_ca20_login_choice, '');
    m.at(80000);
    assert.equal(m.gv.kit_ca20_login_choice, 'silent');
});

test('the clean tail is never the one that fires in a slip run, and the slip tail never fires in a clean run', () => {
    const slip = full.timers.find((t) => t.id === 'kit_ca20_t_tail_slip');
    const clean = full.timers.find((t) => t.id === 'kit_ca20_t_tail');
    assert.match(slip.condition, /kit_key_caught !== true/);
    assert.match(clean.condition, /kit_key_caught === true/);
    assert.equal(slip.delayMs, 75000);
    const m = make(true);
    ask(m);
    m.at(80000);
    assert.equal(m.gv.kit_ca20_login_choice, 'silent', 'a clean run lapses on the clean tail');
});

test('a made choice is never overwritten by either tail', () => {
    for (const caught of [false, true]) {
        const m = make(caught);
        ask(m);
        m.set('kit_ca20_login_choice', 'close');
        m.at(120000);
        assert.equal(m.gv.kit_ca20_login_choice, 'close');
    }
});

test('the walk timer sets there four seconds after out', () => {
    const m = make(false);
    out(m);
    m.at(3000);
    assert.equal(m.gv.kit_ca20_there, false);
    m.at(5000);
    assert.equal(m.gv.kit_ca20_there, true);
});

test('done backstop: not set 60 s after the question, set once the delay and idle spell have passed', () => {
    const m = make(false);
    ask(m);
    m.set('kit_ca20_login_choice', 'close');
    m.at(60000);
    assert.equal(m.gv.kit_ca20_done, false);
    m.at(200000);
    assert.equal(m.gv.kit_ca20_done, true);
});

test('out backstop: a player who goes out and is never asked is released at out + 155 s', () => {
    // the walk timer is left out here: it sets `there` four seconds in, which is what normally stops this backstop
    const m = make(false, ['kit_ca20_t_done_out']);
    out(m);
    m.at(150000);
    assert.equal(m.gv.kit_ca20_done, false);
    m.at(170000);
    assert.equal(m.gv.kit_ca20_done, true);
});

test('late backstop: set by out + 300 s plus the 30 s idle cap, even when asked and there', () => {
    const m = make(false);
    out(m);
    m.set('kit_ca20_asked', true);
    m.set('kit_ca20_there', true);
    m.set('kit_ca20_login_choice', 'asked');
    m.at(290000);
    assert.equal(m.gv.kit_ca20_done, true, 'the 95 s asked backstop has long since run');
    const late = full.timers.find((t) => t.id === 'kit_ca20_t_done_late');
    assert.equal(late.delayMs, 300000);
    assert.equal(late.idleMaxWaitMs, 30000);
});

// R1 M1: the X-close closing bark under the real timers. The player opens the chat, X-closes it at N s after the
// ask, and the timers and Chidi's done mappings run on their own for 400 s. Exactly one closing bark must play
// whatever order t_tail_slip and t_done come due in, none may overlap, and no timer may write within 30 s of the close.
const chidi = full.rooms ? Object.values(full.rooms).flatMap((r) => r.npcs || []).find((n) => n.id === 'kit_chidi_okeke') : null;
const chidiMaps = (chidi && chidi.eventMappings) || [];
const CLOSING_BARKS = [
    "The service desk locked it. They're checking nothing is set to send your mail elsewhere.",
    "Someone set your mail to forward. A new password won't stop it.",
    "I'll ask the service desk to lock it, then."
];
const runMappings = (m, barks, clock, used) => {
    // a minimal host: any change to a global fires the mappings that listen on it, in order, with onceOnly kept
    // each event is handled twice here by design: once by the bus listener below and once by the direct recursive fire (harmless only while the mapping is onceOnly)
    const fire = (eventPattern, payload) => {
        chidiMaps.forEach((map, i) => {
            if (map.eventPattern !== eventPattern) return;
            if (map.onceOnly && used.has(i)) return;
            const ok = !map.condition || new Function('value', 'data', 'globalVars', `return (${map.condition});`)(payload.value, payload, m.gv);
            if (!ok) return;
            if (map.onceOnly) used.add(i);
            if (map.bark) barks.push({ text: map.bark, at: clock.now + (map.delayMs || 0) });
            for (const [k, v] of Object.entries(map.setGlobal || {})) {
                if (m.gv[k] === v) continue;
                const old = m.gv[k];
                m.gv[k] = v;
                quiet(() => bus.emit(`global_variable_changed:${k}`, { value: v, oldValue: old }));
                fire(`global_variable_changed:${k}`, { value: v, oldValue: old });
            }
        });
    };
    for (const k of ['kit_ca20_done', 'kit_ca20_login_choice']) bus.on(`global_variable_changed:${k}`, (p) => fire(`global_variable_changed:${k}`, p));
    return fire;
};

for (const closeAt of [20, 60, 90, 150]) {
    test(`X-close ${closeAt} s after the ask: one closing bark, no overlap, no lapse within 30 s of the close`, () => {
        assert.ok(chidiMaps.length > 0, 'found Chidi mappings');
        const m = make(false);
        const clock = { now: 0 };
        const barks = [];
        const used = new Set();
        // listeners for the mapping host must be registered after make() clears them
        const fire = runMappings(m, barks, clock, used);
        const writes = [];
        for (const k of ['kit_ca20_done', 'kit_ca20_login_choice']) bus.on(`global_variable_changed:${k}`, (p) => writes.push({ k, v: p.value, at: clock.now }));
        let open = false;
        window.MinigameFramework = { isOpen: (s) => open && s === 'person-chat', currentMinigame: null };
        ask(m);
        m.at(1000);
        open = true;
        m.set('kit_ca20_login_choice', 'asked');
        for (let t = 5000; t < closeAt * 1000; t += 1000) { clock.now = t; m.at(t); }
        open = false;
        clock.now = closeAt * 1000;
        fire('conversation_closed:kit_chidi_okeke', { value: undefined });
        assert.equal(m.gv.kit_ca20_login_talked, true, 'the X-close mapping records talked');
        const closedAt = clock.now;
        writes.length = 0;
        for (let t = closedAt; t <= 400000; t += 500) { clock.now = t; m.at(t); }
        const closing = barks.filter((b) => CLOSING_BARKS.includes(b.text));
        assert.equal(closing.length, 1, `one closing bark, got ${JSON.stringify(barks.map((b) => b.text))}`);
        assert.equal(closing[0].text, CLOSING_BARKS[2]);
        assert.equal(m.gv.kit_ca20_done, true, 'the scene ends');
        assert.ok(writes.length > 0 && writes.every((w) => w.at - closedAt >= 30000), `no timer write within 30 s of the close: ${JSON.stringify(writes)}`);
        const times = barks.map((b) => b.at).sort((a, b) => a - b);
        for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= 3000, 'barks do not overlap');
    });
}
