// Signature slice 2 (Menon quid pro quo): the batteries trigger and the two item-3 thaw triggers share one event,
// npc_picked_up:lodge_lv_menon_3. The dispatcher runs listeners in registration order and the triggers are armed in list
// order (npc-events.js emit, scenario-triggers.js arm), so t_lodge_qpq_menon must come before both thaw triggers: the
// Cool thaw clears ded_l_menon_wary, and a pickup that thawed him must not also earn the favour.
// This test renders the real scenario, installs its real trigger list on the real dispatcher and the real trigger module,
// and drives the three cases from the plan. applyActions is a stand-in that applies only set_global and the thaw's
// "once" latch, which is all these triggers need.
// Run with: bin/test-js test/js/lodge-menon-qpq-order.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');

const condUrl = dataUrl(read('utils/global-condition.js').split("'./parse-literal.js'").join(`'${dataUrl(read('utils/parse-literal.js'))}'`));
const writerUrl = dataUrl(read('systems/global-writer.js'));
const modSrc = read('systems/scenario-triggers.js')
    .split("'../utils/global-condition.js'").join(`'${condUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`);
const { installScenarioTriggers } = await import(dataUrl(modSrc));
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));

const r = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);

const EVENT = 'npc_picked_up:lodge_lv_menon_3';
const ids = sc.triggers.map((t) => t.id);
const qpq = sc.triggers.find((t) => t.id === 't_lodge_qpq_menon');
const thaws = sc.triggers.filter((t) => t.on === EVENT && t.id.startsWith('t_lodge_thaw_menon_3'));

test('the favour trigger exists, matches Menon only, and sits before both item-3 thaw triggers', () => {
    assert.ok(qpq, 't_lodge_qpq_menon is in the trigger list');
    assert.equal(qpq.on, EVENT);
    assert.deepEqual(qpq.where, { npcId: 'ded_l_menon' });
    assert.equal(thaws.length, 2, 'the Cool and Cold thaw triggers');
    for (const t of thaws) assert.ok(ids.indexOf(qpq.id) < ids.indexOf(t.id), `${qpq.id} before ${t.id}`);
    assert.ok(Object.hasOwn(sc.globalVariables, 'lodge_menon_qpq'), 'lodge_menon_qpq is declared');
    assert.ok(Object.hasOwn(sc.globalVariables, 'menon_qpq_seen'), 'menon_qpq_seen is declared');
});

// Install the whole real list; return the globals after one pickup by `npcId`.
function pickup(npcId, over = {}) {
    const globals = { ...sc.globalVariables, ...over };
    const lure = sc.triggers.find((t) => t.id === 't_lodge_lure_menon_3');
    const lureSet = lure?.actions?.find((a) => a.key === 'ded_l_menon_lure');
    if (lureSet && over.ded_l_menon_lure === undefined) globals.ded_l_menon_lure = lureSet.value;
    const dispatcher = new Dispatcher();
    globalThis.window = { gameState: { globalVariables: globals }, breakEscapeConfig: {}, gameScenario: {}, inventory: { items: [] } };
    const applyActions = (actions) => {
        for (const a of actions) {
            if (a.type === 'set_global') globals[a.key] = a.value;
            else if (a.type === 'influence' && a.once) globals[a.once] = true;
        }
    };
    installScenarioTriggers({ scenario: { triggers: sc.triggers }, dispatcher, applyActions });
    dispatcher.emit('game_loaded', {});
    dispatcher.emit(EVENT, { npcId, itemId: 'lodge_lv_menon_3', tag: 'lodge_av_kit' });
    return globals;
}

test('a pickup while Friendly sets the favour and leaves ded_l_menon_recovered alone', () => {
    const g = pickup('ded_l_menon');
    assert.equal(g.lodge_menon_qpq, true);
    assert.equal(g.ded_l_menon_recovered, false);
});

test('a pickup while Cool thaws him and does not set the favour', () => {
    const g = pickup('ded_l_menon', { ded_l_menon_wary: true, ded_l_menon_influence: -25 });
    assert.equal(g.ded_l_menon_recovered, true, 'the Cool thaw ran');
    assert.equal(g.ded_l_menon_wary, false, 'and cleared Cool');
    assert.equal(g.lodge_menon_qpq, false);
});

test('a pickup while Cold thaws him and does not set the favour', () => {
    const g = pickup('ded_l_menon', { ded_l_menon_wary: true, ded_l_menon_cold: true, ded_l_menon_influence: -45 });
    assert.equal(g.ded_l_menon_recovered, true, 'the Cold thaw ran');
    assert.equal(g.lodge_menon_qpq, false);
});

test('a pickup by another NPC sets nothing', () => {
    const before = { ...sc.globalVariables };
    const g = pickup('ded_l_oduya');
    assert.equal(g.lodge_menon_qpq, false);
    assert.equal(g.ded_l_menon_recovered, false);
    for (const k of ['ded_l_menon_wary', 'ded_l_menon_cold', 'ded_l_menon_burned', 'ded_l_menon_influence']) assert.equal(g[k], before[k]);
});
