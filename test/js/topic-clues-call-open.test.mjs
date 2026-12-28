// test_topic_clues: the player is told once that the final call is open, and never again after a reload.
// Run with: bin/test-js test/js/topic-clues-call-open.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');
const FIX = JSON.parse(readFileSync(join(here, 'fixtures/social_deduction/runtime-core.json'), 'utf8'));
const writerUrl = dataUrl(read('systems/global-writer.js'));
const evalUrl = dataUrl(read('systems/social-deduction.js'));
const stringsUrl = dataUrl(read('systems/deduction-strings.js'));
const idleUrl = dataUrl(read('systems/player-idle.js'));
const intelUrl = dataUrl(read('systems/social-intel.js').split("'./global-writer.js'").join(`'${writerUrl}'`));
const RT = await import(dataUrl(read('systems/deduction-runtime.js')
    .split("'./body-search.js'").join(`'${dataUrl(read('systems/body-search.js'))}'`)
    .split("'./social-deduction.js'").join(`'${evalUrl}'`)
    .split("'./deduction-strings.js'").join(`'${stringsUrl}'`)
    .split("'./player-idle.js'").join(`'${idleUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)
    .split("'./social-intel.js'").join(`'${intelUrl}'`)));
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));

const clone = (v) => JSON.parse(JSON.stringify(v));
const LINE = 'The case file is ready for your final call.';
const tick = () => new Promise((r) => setTimeout(r, 5));

function setup({ globals = {}, topic = true } = {}) {
    const social = clone(FIX.social);
    social.deduction.quests = { s: { title: 'T', room: 'r' } };
    if (topic) social.deduction.topicClues = {}; else delete social.deduction.topicClues;
    const scenario = { social, doom: { max: 100 } };
    const toasts = [];
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ attrs: {}, style: {}, setAttribute() {}, remove() {} }) };
    globalThis.window = {
        gameState: { globalVariables: globals }, gameScenario: scenario, eventDispatcher: new Dispatcher(),
        gameAlert(text) { toasts.push(text); }, MinigameFramework: { currentMinigame: null }, addEventListener() {}, removeEventListener() {},
        stateSync: { nextClientTs() { return 1; }, applyServerWrites() {}, async sync() {}, async syncConfirmed() { return true; } }
    };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher: window.eventDispatcher, api: { async post() { return {}; } } });
    const set = (k, v) => { globals[k] = v; window.eventDispatcher.emit(`global_variable_changed:${k}`, { name: k, value: v }); };
    const load = async () => { window.eventDispatcher.emit('game_loaded', {}); await tick(); };
    return { rt, set, load, said: () => toasts.filter((x) => x === LINE).length, globals };
}

for (const [name, key, value] of [['an outsider errand', 'pq_seal', true], ['everyone unmasked and reported in', 'pq_all_revealed', true], ['the threat full', 'doom_level', 100]]) {
    test(`the call opening by ${name} is said once, and not again after a reload`, async () => {
        const t = setup();
        await t.load();
        assert.equal(t.said(), 0);
        t.set(key, value);
        t.set(key, value);
        t.set('pq_last_bell', true);
        assert.equal(t.said(), 1);
        assert.equal(t.globals.case_call_open, true);
        t.rt.uninstall();
        const again = setup({ globals: t.globals });
        await again.load();
        again.set(key, value);
        assert.equal(again.said(), 0);
        again.rt.uninstall();
    });
}

test('a case without topic clues says nothing', async () => {
    const t = setup({ topic: false });
    await t.load();
    t.set('pq_seal', true);
    assert.equal(t.said(), 0);
    assert.equal(t.globals.case_call_open, undefined);
    t.rt.uninstall();
});
