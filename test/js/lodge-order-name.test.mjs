// eh_lodge: the Order is named only once Dagon is down. The rendered lodge's timer lodge_order_words_t runs on the real
// ScenarioTimerDispatcher (virtual clock); both credits blocks go through the real expandCredits with the music events'
// own condition evaluator; the font plaque through resolveObjectField. Failure messages name ids only.
// Run with: BUNDLE_PATH=<vendor/bundle> BREAK_ESCAPE_STANDALONE=true bundle exec node test/js/lodge-order-name.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderScenario, root } from './helpers/mapping-sim.mjs';
import { dataUrl, engineModuleUrl } from './helpers/engine-module-url.mjs';

const js = join(root, 'public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');

const rendered = renderScenario('eh_lodge');
assert.ok(rendered.scenario, 'the lodge renders');
const sc = rendered.scenario;

let clock = 1_000_000;
Date.now = () => clock;
let listeners = {};
let fighting = false;
let applied = [];
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: {
        on: (ev, f) => { (listeners[ev] ||= []).push(f); },
        off() {},
        emit: (ev, d) => (listeners[ev] || []).forEach((f) => f(d))
    },
    playerInFight: () => fighting,
    playerIsKnockedOut: () => false,
    __applied: (actions) => applied.push(...actions)
};
['log', 'warn', 'info'].forEach((k) => { console[k] = () => {}; });
await import(join(js, 'utils/global-condition.js'));
const { ScenarioTimerDispatcher } = await import(dataUrl(read('ui/scenario-timer-dispatcher.js')
    .split("'../systems/apply-actions.js'").join(`'${dataUrl('export function applyActions(a) { window.__applied(a); return []; }')}'`)
    .split("'../utils/parse-literal.js'").join(`'${dataUrl(read('utils/parse-literal.js'))}'`)));
const { expandCredits } = await import(engineModuleUrl('music/closing-sequence.js'));
const { resolveObjectField } = await import(engineModuleUrl('utils/conditional-text.js'));
// The music events' own evaluator (not exported): lifted from the module's source.
const evalSrc = read('music/scenario-music-events.js').match(/^function evaluateCondition\(condition, data\) \{[\s\S]*?^\}/m);
assert.ok(evalSrc, 'evaluateCondition is where this test expects it');
const evaluateCondition = new Function('TAG', `${evalSrc[0]}; return evaluateCondition;`)('[test]');

const TIMER = 'lodge_order_words_t';
const timer = sc.timers.find((t) => t.id === TIMER);
assert.ok(timer, `timer ${TIMER}`);
const WALL = /Words are cut into the wall over the font: THE ESOTERIC ORDER OF SUNKEN STARS\./;
const WON = 'The Order of Sunken Stars lost its rite tonight.';
const NAME = /sunken stars|esoteric order/i;

/** A game: globals, the timer on the real dispatcher, and a reload that restores what a save keeps. */
function game(initial = {}) {
    const globals = { ...structuredClone(sc.globalVariables), ...initial };
    let timers = null;
    applied = [];
    fighting = false;
    const set = (key, value) => {
        const oldValue = globals[key];
        globals[key] = value;
        window.eventDispatcher.emit(`global_variable_changed:${key}`, { name: key, value, oldValue });
    };
    const load = () => {
        const saved = timers ? timers.exportState() : undefined;
        listeners = {};
        window.gameState = { globalVariables: globals };
        timers = new ScenarioTimerDispatcher(structuredClone({ timers: [timer] }), { saved });
        timers._executeSetGlobal = (u) => Object.entries(u).forEach(([k, v]) => set(k, v));
    };
    load();
    return {
        globals, set, load,
        timers: () => timers,
        wait(ms = 20000) { for (let t = 0; t < ms; t += 250) { clock += 250; timers.update(clock); } },
        reveals: () => applied.filter((a) => a.type === 'hint' && NAME.test(a.message || '')).length
    };
}

const entries = sc.music.events.filter((e) => e.credits?.length);
const winEntry = entries.find((e) => e.trigger === 'global_variable_changed:lodge_ending');
const lostEntry = entries.find((e) => e !== winEntry);
const creditsOf = (entry, globals) => {
    window.gameState = { globalVariables: globals };
    return expandCredits(entry.credits, (c) => evaluateCondition(c, { value: true })).map((l) => l.text);
};

test('the lodge has one win and one LOST credits block', () => {
    assert.equal(entries.length, 2);
    assert.ok(winEntry && lostEntry);
    assert.ok(lostEntry.credits.some((l) => l.text === 'LOST'), 'the second block is the LOST one');
});

test('the reveal plays once, after the dreamer is down and the fight is over', () => {
    const g = game();
    g.wait();
    assert.equal(g.reveals(), 0, 'nothing before lodge_dreamer_down');
    fighting = true;
    g.set('lodge_dreamer_down', true);
    g.wait();
    assert.equal(g.reveals(), 0, 'held while the player is in a fight');
    fighting = false;
    g.wait();
    assert.equal(g.reveals(), 1);
    assert.equal(g.globals.lodge_order_named, true);
    g.set('lodge_dreamer_down', true);
    g.wait();
    g.load();
    g.wait();
    assert.equal(g.reveals(), 1, 'not again, in this page or after a reload');
});

test('the reveal does not play once lodge_order_named is true', () => {
    // no saved timer state: only the global says it has been seen
    const g = game({ lodge_order_named: true });
    g.set('lodge_dreamer_down', true);
    g.wait();
    assert.equal(g.reveals(), 0);
    // named while the timer is already counting: the condition stops it
    const h = game();
    h.set('lodge_dreamer_down', true);
    h.set('lodge_order_named', true);
    h.wait();
    assert.equal(h.reveals(), 0);
});

test('the reveal never plays in a fed game', () => {
    const g = game({ lodge_fed: true });
    g.set('lodge_dreamer_down', true);
    g.wait(60000);
    assert.equal(g.reveals(), 0);
    assert.equal(g.globals.lodge_order_named, false);
});

test('gate closed first: the timer is cancelled and the win credits carry the wall words line', () => {
    const g = game();
    fighting = true;
    g.set('lodge_dreamer_down', true);
    g.wait(2000);
    g.set('lodge_gate_closed', true);
    fighting = false;
    g.wait();
    assert.equal(g.reveals(), 0);
    assert.equal(g.timers()._cancelledTimers.has(TIMER), true, `${TIMER} is cancelled`);
    const lines = creditsOf(winEntry, g.globals);
    assert.ok(lines.some((l) => WALL.test(l)), 'wall words line');
    assert.ok(lines.includes(WON), 'win line');
});

test('win credits after the reveal: the Order lost its rite, and no wall words line', () => {
    const g = game();
    g.set('lodge_dreamer_down', true);
    g.wait();
    g.set('lodge_gate_closed', true);
    const lines = creditsOf(winEntry, g.globals);
    assert.ok(lines.includes(WON), 'win line');
    assert.ok(!lines.some((l) => WALL.test(l)), 'no wall words line');
});

test('LOST credits name the Order and carry neither win line', () => {
    for (const named of [false, true]) {
        const lines = creditsOf(lostEntry, { ...sc.globalVariables, lodge_fed: true, lodge_lost: true, lodge_order_named: named });
        assert.ok(lines.some((l) => NAME.test(l) && /finished its rite\.$/.test(l)), `LOST line, named ${named}`);
        assert.ok(!lines.includes(WON), `no win line, named ${named}`);
        assert.ok(!lines.some((l) => WALL.test(l)), `no wall words line, named ${named}`);
    }
});

test('the font plaque says the circle before the reveal and the Order after', () => {
    const font = Object.values(sc.rooms).flatMap((r) => r.objects || []).find((o) => o.id === 'lodge_font');
    assert.ok(font, 'lodge_font');
    const before = resolveObjectField(font, 'observations', '', { lodge_order_named: false });
    const after = resolveObjectField(font, 'observations', '', { lodge_order_named: true });
    assert.ok(before.includes("the circle's words") && !before.includes("the Order's"), 'before');
    assert.ok(after.includes("the Order's words") && !after.includes("the circle's words"), 'after');
});
