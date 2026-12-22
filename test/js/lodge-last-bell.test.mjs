// eh_lodge last bell (PERSONAL_QUESTS_PLAN section 3, trigger 4): the timer pq_last_bell_t starts on eh_briefing_done, sets
// pq_last_bell after 60 minutes of game time, and does nothing once the finale has started. It is in the timers array of
// both the cp_fed and the pre-penalty renders; the three lodge_fed_* timers come only with cp_fed.
// Run with: node test/js/lodge-last-bell.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
function render(fed) {
    const src = erb.replace(/<% cp_fed = (true|false) %>/, `<% cp_fed = ${fed} %>`);
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { input: src, encoding: 'utf8', env: plainRubyEnv() });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

for (const fed of [true, false]) {
    test(`last bell timer, cp_fed ${fed}`, () => {
        const sc = render(fed);
        assert.ok(Array.isArray(sc.timers), 'timers array is always emitted');
        const t = sc.timers.find((x) => x.id === 'pq_last_bell_t');
        assert.ok(t, 'pq_last_bell_t exists');
        assert.equal(t.startOnGlobal, 'eh_briefing_done');
        assert.equal(t.delayMs, 60 * 60 * 1000);
        assert.deepEqual(t.setGlobal, { pq_last_bell: true });
        assert.match(t.condition, /pq_finale !== true/);
        assert.ok(Object.prototype.hasOwnProperty.call(sc.globalVariables, 'pq_last_bell'));
        assert.ok(Object.prototype.hasOwnProperty.call(sc.globalVariables, 'eh_briefing_done'));
        const fedIds = sc.timers.map((x) => x.id).filter((id) => id.startsWith('lodge_fed_'));
        assert.equal(fedIds.length, fed ? 3 : 0);
        assert.equal(new Set(sc.timers.map((x) => x.id)).size, sc.timers.length, 'timer ids are unique');
    });
}

test('the trigger opens the rite and the handler texts the plan line', () => {
    const sc = render(true);
    const trig = sc.triggers.find((x) => x.id === 't_pq_last_bell');
    assert.equal(trig.on, 'global_variable_changed:pq_last_bell');
    assert.deepEqual(trig.actions, [{ type: 'open_rite', trigger: 'auto' }]);
    const handler = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
    const m = handler.eventMappings.find((x) => x.eventPattern === 'global_variable_changed:pq_last_bell');
    assert.equal(m.sendTimedMessage.message, "The last bell's gone. They're starting without you. Go below when you're ready.");
    const ink = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.ink'), 'utf8');
    assert.match(ink, /pq_seal or pq_last_bell or pq_wrong_ko_finale \} \[Go below\]/);
});

// Finale friction (three blind testers called the handler early): "Tell your handler you're ready to go below" is hidden
// until a route opens the way down, and the handler's early answer says what opens it without naming anyone.
import { createRequire } from 'node:module';
import { makeSim, renderScenario } from './helpers/mapping-sim.mjs';

const READY = 'lodge_ready_below';
const ROUTES = ['pq_seal', 'pq_last_bell', 'pq_all_revealed', 'pq_wrong_ko_finale'];
const REFUSAL = "Not yet. The way down opens once every cultist is unmasked, or once you've done an errand for an honest member.";

for (const fed of [true, false]) {
    test(`the go-below task is authored locked, and onGoBelow still completes it, cp_fed ${fed}`, () => {
        const sc = render(fed);
        const aim = sc.objectives.find((a) => a.aimId === 'lodge_members_night');
        const task = aim.tasks.find((t) => t.taskId === READY);
        assert.equal(task.status, 'locked');
        assert.notEqual(task.optional, true, 'still required: going below always completes it');
        // Some task in the aim is visible from the start, so the panel is never empty
        assert.ok(aim.tasks.some((t) => t.status === 'active'));
        assert.ok(sc.social.deduction.accusation.onGoBelow.always.some((a) => a.type === 'complete_task' && a.taskId === READY));
        // Hiding it cannot block the ending: the concluding aim requires nothing from Members' Night
        const end = sc.objectives.find((a) => a.missionConclusion);
        assert.deepEqual(end.concludeRequires, {});
    });
}

test('the unlock mappings are the last eight on the handler, one live and one on load per route', () => {
    const sc = render(true);
    const handler = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
    const tail = handler.eventMappings.slice(-8);
    assert.ok(tail.every((m) => m.unlockTask === READY && !m.sendTimedMessage && !m.knot), 'unlock only, no call or text');
    assert.deepEqual(tail.slice(0, 4).map((m) => m.eventPattern), ROUTES.map((g) => `global_variable_changed:${g}`));
    assert.ok(tail.slice(4).every((m) => m.eventPattern === 'game_loaded'));
    assert.equal(handler.eventMappings.filter((m) => m.unlockTask === READY).length, 8, 'nothing earlier in the list unlocks it');
});

const { scenario: lodge, error: renderError } = renderScenario('eh_lodge');

test('hidden from the start; the evening opens with a task the player can do', async () => {
    assert.ok(lodge, renderError);
    const sim = await makeSim(lodge);
    assert.equal(sim.status(READY), 'locked');
    assert.equal(sim.status('lodge_answer_handler'), 'active');
    // Events that do not open the way down leave it hidden
    await sim.set('eh_briefing_done', true);
    await sim.set('pq_gate_count', 0);
    await sim.fire('game_loaded');
    assert.equal(sim.status(READY), 'locked');
});

for (const g of ROUTES) {
    test(`${g} shows the task live`, async () => {
        const sim = await makeSim(lodge);
        await sim.set(g, true);
        assert.equal(sim.status(READY), 'active');
    });
    test(`a save with ${g} already set shows it on load (saves made before the change)`, async () => {
        const sim = await makeSim(lodge);
        sim.globals[g] = true;
        await sim.fire('game_loaded');
        assert.equal(sim.status(READY), 'active');
    });
}

test('once the finale has started nothing unlocks it again, and a completed task stays completed', async () => {
    const sim = await makeSim(lodge);
    sim.globals.pq_finale = true;
    await sim.set('pq_last_bell', true);
    await sim.fire('game_loaded');
    assert.equal(sim.status(READY), 'locked');
    const done = await makeSim(lodge);
    await done.set('pq_seal', true);
    done.mgr.taskIndex[READY].status = 'completed';
    await done.fire('game_loaded');
    assert.equal(done.status(READY), 'completed');
});

const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const handlerJson = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.json'), 'utf8').replace(/^\uFEFF/, '');
function askReady(vars = {}) {
    const story = new Story(handlerJson);
    story.variablesState.eh_briefing_done = true;
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    story.ChoosePathString('hub');
    while (story.canContinue) story.Continue();
    const i = story.currentChoices.findIndex((c) => c.text === "I'm ready to go below.");
    if (i < 0) return null;
    story.ChooseChoiceIndex(i);
    const lines = [];
    while (story.canContinue) lines.push(story.Continue().trim());
    return lines.filter(Boolean);
}

test('an early call is answered in one plain line that says what opens the way and names nobody', () => {
    const lines = askReady();
    assert.deepEqual(lines, ['Checking the board.', REFUSAL]);
    const names = ['Quayle', 'Menon', 'Oduya', 'Wrona', 'Hargreaves', 'Gwen', 'Kwame', 'Siobhan'];
    assert.ok(names.every((n) => !REFUSAL.includes(n)));
    assert.ok(REFUSAL.split(/\s+/).length <= 25, 'phone lines stay within 25 words');
});

test('with every cultist unmasked the same call goes to the rite choice, not the refusal', () => {
    const lines = askReady({ pq_all_revealed: true });
    assert.ok(lines.includes("That's every cultist unmasked. Say when and the rite starts."));
    assert.ok(!lines.includes(REFUSAL));
});

test('the early choice is gone once a route has opened the way (Go below takes its place)', () => {
    assert.equal(askReady({ pq_seal: true }), null);
    assert.equal(askReady({ pq_last_bell: true }), null);
});
