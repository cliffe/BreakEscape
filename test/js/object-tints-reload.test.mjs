// tint_objects (a hazard colour on a room's sprites) lasts: it reaches a room made after the action ran, comes back
// after the walk-near highlight, and is replayed on a reload for the timers that really fired.
// Run with: node test/js/object-tints-reload.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
for (const k of ['log', 'info', 'warn']) console[k] = () => {};

globalThis.window = { gameState: { globalVariables: {} }, rooms: {}, eventDispatcher: { on() {}, off() {}, emit() {} } };
// The real action's one line for this type; everything else a timer does is only counted
globalThis.__ran = [];
const applyUrl = dataUrl(`export function applyActions(list) { for (const a of list) { globalThis.__ran.push(a.type);
    if (a.type === 'tint_objects') window.objectTints.tint(a); } return []; }`);
const { ScenarioTimerDispatcher } = await import(dataUrl(readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8')
    .replace("'../systems/apply-actions.js'", `'${applyUrl}'`)
    .replace("'../utils/parse-literal.js'", `'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`)));
await import(join(js, 'utils/global-condition.js'));
const { ObjectTints } = await import(join(js, 'systems/object-tints.js'));

const AMBER = 0xffaa22;
const RED = 0xff2200;
function sprite(key = 'rack') {
    return {
        texture: { key }, active: true, isHighlighted: false, shown: null, alpha: 1, tweens: [],
        setTint(c) { this.shown = c; }, clearTint() { this.shown = null; }, setAlpha(a) { this.alpha = a; },
        get scene() { return { tweens: { add: (t) => { const tw = { ...t, stop() { this.stopped = true; } }; this.tweens.push(tw); return tw; } } }; }
    };
}
const hall = (...s) => ({ objects: Object.fromEntries(s.map((x, i) => [`o${i}`, x])) });
const tint = (color) => ({ type: 'tint_objects', roomId: 'hall', textureKey: 'rack', color, pulse: true });
const alarm = { id: 'alarm', delayMs: 1000, setGlobal: { alarm_on: true, stage: 3 }, actions: [tint(AMBER), { type: 'show_message' }] };
// As in m04: the later event stands earlier in the file
const vent = { id: 'vent', delayMs: 2000, condition: 'globalVars.armed === true', setGlobal: { vented: true, stage: 4 }, actions: [tint(RED), { type: 'play_sound' }] };
const scenario = { timers: [vent, alarm] };

function reload(globals, fired) {
    window.objectTints = new ObjectTints();
    globalThis.__ran = [];
    window.gameState.globalVariables = globals;
    const now = Date.now();
    return ScenarioTimerDispatcher.forGame(scenario, { startTime: now - 60000 }, { elapsedMs: 60000, fired, cancelled: [], started: {} }, 60000);
}

test('only the matching sprites of the room are tinted, with one pulse however often it is asked', () => {
    const a = sprite(), b = sprite('desk');
    window.rooms = { hall: hall(a, b) };
    const t = new ObjectTints();
    assert.equal(t.tint(tint(AMBER)), 1);
    t.tint(tint(RED));
    t.syncRoom('hall');
    assert.equal(a.shown, RED);
    assert.equal(a.tweens.length, 1);
    assert.equal(b.shown, null);
    t.tint({ ...tint(RED), pulse: false });
    assert.equal(a.tweens[0].stopped, true);
});

test('a room made after the action still gets the colour', () => {
    window.rooms = {};
    const t = new ObjectTints();
    assert.equal(t.tint(tint(AMBER)), 0);
    const a = sprite();
    window.rooms = { hall: hall(a) };
    assert.equal(t.syncRoom('hall'), 1);
    assert.equal(a.shown, AMBER);
});

test('a highlighted or marked sprite keeps what it shows, and rests at the colour later', () => {
    const lit = sprite(), marked = sprite();
    lit.isHighlighted = true; lit.shown = 0x4da6ff;
    marked.compromiseTint = 0xff8a8a; marked.shown = 0xff8a8a;
    window.rooms = { hall: hall(lit, marked) };
    new ObjectTints().tint(tint(AMBER));
    assert.equal(lit.shown, 0x4da6ff);
    assert.equal(lit.actionTint, AMBER);
    assert.equal(marked.shown, 0xff8a8a);
});

test('both highlight ends rest at the action colour (interactions.js, fingerprint view)', () => {
    for (const file of ['systems/interactions.js', 'minigames/biometrics/biometrics-minigame.js']) {
        const body = readFileSync(join(js, file), 'utf8').match(/^function restTint\(obj\) \{[\s\S]*?^\}/m)[0];
        const restTint = new Function(`${body}; return restTint;`)();
        const a = sprite(); a.actionTint = AMBER; restTint(a); assert.equal(a.shown, AMBER, file);
        const b = sprite(); b.actionTint = AMBER; b.compromiseTint = 1; restTint(b); assert.equal(b.shown, 1, file);
        const c = sprite(); c.shown = 5; restTint(c); assert.equal(c.shown, null, file);
    }
});

test('a reload puts the colour back, and nothing else the timer did', () => {
    const a = sprite();
    window.rooms = { hall: hall(a) };
    reload({ alarm_on: true, stage: 4 }, ['alarm']);   // the stage has moved on since: only the true ones count
    assert.equal(a.shown, AMBER);
    assert.deepEqual(globalThis.__ran, ['tint_objects']);
});

test('the colour of the timer that fired last wins, whatever the file order', () => {
    const a = sprite();
    window.rooms = { hall: hall(a) };
    reload({ alarm_on: true, vented: true, stage: 4 }, ['alarm', 'vent']);
    assert.equal(a.shown, RED);
});

test('no colour for a timer its condition skipped, one not fired, or an alarm since called off', () => {
    const a = sprite();
    window.rooms = { hall: hall(a) };
    reload({ alarm_on: true }, ['alarm', 'vent']); // vent saved as fired, never ran
    assert.equal(a.shown, AMBER);
    a.shown = null;
    reload({}, []);
    reload({ alarm_on: false }, ['alarm']);
    assert.equal(a.shown, null);
});

test('the engine wires it: action, room build and install before the dispatcher', () => {
    const read = (f) => readFileSync(join(js, f), 'utf8');
    assert.match(read('systems/apply-actions.js'), /case 'tint_objects': \{\s+const tinted = window\.objectTints\?\.tint\?\.\(action\)/);
    assert.match(read('core/rooms.js'), /window\.objectTints\?\.syncRoom\?\.\(roomId\)/);
    const game = read('core/game.js');
    assert.ok(game.indexOf('installObjectTints();') > 0 && game.indexOf('installObjectTints();') < game.indexOf('ScenarioTimerDispatcher.forGame('));
});
