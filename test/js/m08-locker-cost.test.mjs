// m08 fixes v2 (item 1): touching a locker in front of the off-duty agent only warns. The cost
// (HaX's text and the four-minute clock) starts once, when a pick then succeeds; a key, no
// warning yet, him knocked out or hostile, or the mole already named start nothing.
// Renders the real scenario and replays its mappings; the second spoken warning is in
// m08-locker-second-catch.test.mjs.
// Run with: node test/js/m08-locker-cost.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { root, renderScenario, npcsOf, makeSim } from './helpers/mapping-sim.mjs';

const rendered = renderScenario('m08_the_mole');
if (rendered.error) throw new Error(rendered.error);
const sc = rendered.scenario;
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);

const lockers = [];
const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') {
        if (o.locked && typeof o.id === 'string' && o.id.includes('_locker')) lockers.push(o.id);
        Object.values(o).forEach(walk);
    }
};
walk(sc.rooms);
const hax = npcsOf(sc).find((n) => n.id === 'agent_0x99' && n.npcType === 'phone').eventMappings;
const texts = (sim) => sim.fired.filter((id) => id.startsWith('agent_0x99#'))
    .map((id) => hax[Number(id.split('#')[1])].sendTimedMessage).filter(Boolean);
const COST = ['locker_seen_picked', 'locker_breach_logged', 'nightshade_tipped_off'];
const pick = (sim, method = 'lockpick', itemId = lockers[0]) => sim.fire('item_unlocked', { itemId, method });
const nothing = (sim, why) => {
    for (const g of COST) assert.equal(!!sim.globals[g], false, `${why}: ${g}`);
    assert.deepEqual(sim.fired, [], `${why}: mappings fired`);
    assert.equal(sim.pending.length, 0, `${why}: a clock is waiting`);
};
const fresh = async (globals = {}) => {
    const sim = await makeSim(sc, { delays: true });
    for (const [k, v] of Object.entries(globals)) await sim.set(k, v);
    assert.deepEqual(sim.fired, [], `setting ${Object.keys(globals)} fires nothing`);
    return sim;
};

test('there are three staff lockers, and the five v2 HaX mappings sit just before the seven v3 texts', () => {
    assert.equal(new Set(lockers).size, 3);
    const [open, tidy, ...ticks] = hax.slice(-12, -7);
    assert.equal(open.eventPattern, 'item_unlocked');
    assert.equal(tidy.eventPattern, 'global_variable_changed:nightshade_tidied');
    assert.deepEqual(ticks.map((m) => m.completeTask), ['name_the_mole', 'name_the_mole', 'name_the_mole']);
});

test('the first touch sets locker_warned and nothing else', async () => {
    const story = new Story(readFileSync(join(root, 'scenarios/m08_the_mole/ink/m08_background_agent.json'), 'utf8').replace(/^\uFEFF/, ''));
    const declared = Object.keys(sc.globalVariables).filter((k) => story.variablesState[k] !== null);
    const before = Object.fromEntries(declared.map((k) => [k, story.variablesState[k]]));
    story.ChoosePathString('on_locker_picked');
    const tags = [];
    while (story.canContinue) { story.Continue(); tags.push(...(story.currentTags || [])); }
    assert.deepEqual(declared.filter((k) => story.variablesState[k] !== before[k]), ['locker_warned']);
    assert.deepEqual(tags.filter((t) => /set_global|complete_task/.test(t)), ['set_global:locker_warned:true']);
    nothing(await fresh({ locker_warned: true }), 'warned only');
});

test('a successful pick after the warning starts the consequence exactly once, whichever locker', async () => {
    for (const first of lockers) {
        const sim = await fresh({ locker_warned: true });
        await pick(sim, 'lockpick', first);
        for (const id of lockers) await pick(sim, 'lockpick', id);
        assert.equal(sim.globals.locker_seen_picked, true);
        assert.equal(sim.globals.locker_breach_logged, true);
        const sent = texts(sim);
        assert.equal(sent.length, 1);
        assert.match(sent[0].message, /^He saw you picking the lockers\. .*four minutes\.$/);
        assert.ok(sent[0].delay <= 5000, 'the warning comes at once, not after the window');
        assert.equal(sim.pending.length, 1, 'one clock');
        assert.equal(sim.pending[0].m.delayMs, 240000);
        assert.ok(!sim.globals.nightshade_tipped_off, 'not before the clock runs out');
        await sim.tick();
        assert.equal(sim.globals.nightshade_tipped_off, true);
        assert.equal(sim.globals.tipoff_source, 'locker');
    }
});

test('each of these starts nothing: key, no warning, knocked out, hostile, mole named, another lock', async () => {
    const warned = { locker_warned: true };
    const cases = [
        ['key', warned, 'key'],
        ['not warned yet', {}, 'lockpick'],
        ['knocked out', { ...warned, offduty_agent_ko: true }, 'lockpick'],
        ['hostile', { ...warned, offduty_agent_hostile: true }, 'lockpick'],
        ['mole named', { ...warned, mole_identified: true }, 'lockpick'],
        ['not a locker', warned, 'lockpick', 'some_drawer'],
    ];
    for (const [why, globals, method, itemId] of cases) {
        // a knock-out or a naming has its own mappings; only what the pick adds is judged
        const sim = await makeSim(sc, { delays: true });
        Object.assign(sim.globals, globals);
        for (const id of lockers) await pick(sim, method, itemId || id);
        nothing(sim, why);
    }
});

test('the opened locker is tied to the picking only for a locker tip-off', async () => {
    const LOCKER = /heard you'd been seen picking them/;
    for (const source of ['locker', 'breach']) {
        const sim = await makeSim(sc, { delays: true });
        Object.assign(sim.globals, { nightshade_tipped_off: true, tipoff_source: source });
        await sim.set('nightshade_tidied', true);
        const sent = texts(sim).filter((t) => /locker/i.test(t.message));
        assert.equal(sent.length, 1, `${source}: one locker text`);
        assert.equal(LOCKER.test(sent[0].message), source === 'locker', `${source}: wrong locker text`);
    }
});
