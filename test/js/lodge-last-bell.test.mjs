// eh_lodge last bell (PERSONAL_QUESTS_PLAN section 3, trigger 4): the timer pq_last_bell_t starts on lodge_evening_started, sets
// pq_last_bell after 60 minutes of game time, and does nothing once the finale has started. It is in the timers array of
// both the cp_fed and the pre-penalty renders; the four lodge_fed_* timers come only with cp_fed.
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
        assert.equal(t.startOnGlobal, 'lodge_evening_started');
        assert.equal(t.delayMs, 60 * 60 * 1000);
        assert.deepEqual(t.setGlobal, { pq_last_bell: true });
        assert.match(t.condition, /pq_finale !== true/);
        assert.ok(Object.prototype.hasOwnProperty.call(sc.globalVariables, 'pq_last_bell'));
        assert.ok(Object.prototype.hasOwnProperty.call(sc.globalVariables, 'eh_briefing_done'));
        const fedIds = sc.timers.map((x) => x.id).filter((id) => id.startsWith('lodge_fed_'));
        assert.equal(fedIds.length, fed ? 4 : 0);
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
    assert.match(ink, /pq_seal or pq_last_bell or pq_wrong_ko_finale \} \[Go below #kind:say\]/);
});

// Finale friction (three blind testers called the handler early): "Tell your handler you're ready to go below" is hidden
// until a route opens the way down, and the handler's early answer says what opens it without naming anyone.
import { createRequire } from 'node:module';
import { makeSim, renderScenario } from './helpers/mapping-sim.mjs';

const READY = 'lodge_ready_below';
const ROUTES = ['pq_seal', 'pq_last_bell', 'pq_all_revealed', 'pq_wrong_ko_finale'];
const OPEN_WAY = 'lodge_open_way';
const COMPLETES = new Set(['pq_seal', 'pq_all_revealed']);
const REFUSAL = "Not yet. The way down opens once everyone in on it is unmasked, or once you've done an errand for an honest member.";

for (const fed of [true, false]) {
    test(`the go-below task is authored locked, and the server never completes it, cp_fed ${fed}`, () => {
        const sc = render(fed);
        const aim = sc.objectives.find((a) => a.aimId === 'lodge_members_night');
        const task = aim.tasks.find((t) => t.taskId === READY);
        assert.equal(task.status, 'locked');
        assert.notEqual(task.optional, true, 'still required when the player tells the handler');
        // Some task in the aim is visible from the start, so the panel is never empty
        assert.ok(aim.tasks.some((t) => t.status === 'active'));
        assert.ok(!sc.social.deduction.accusation.onGoBelow.always.some((a) => a.taskId === READY), 'a forced night must not tick it');
        // Hiding it cannot block the ending: the concluding aim requires nothing from Members' Night
        const end = sc.objectives.find((a) => a.missionConclusion);
        assert.deepEqual(end.concludeRequires, {});
    });
}

test('the route mappings are one live and one on load per route then the tide pair, before the lesson, early-fight and go-below entries', () => {
    const sc = render(true);
    const handler = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
    // Order is pinned up to the Deep One's warning text; later work appends after it (older indexes still hold)
    const pinned = handler.eventMappings.slice(0, handler.eventMappings.findIndex((m) => m.eventPattern === 'global_variable_changed:tide_deep_warned') + 1);
    // The nudge towards Eddie after an early tablet case is appended after everything else
    const nudge = (m) => m.eventPattern === 'global_variable_changed:lodge_wrona_case_opened';
    // The tide's go-below pairs (skip untold, complete with everyone unmasked) were appended after the nudge
    // The handler's one text after the public clues (three entries) was appended after those
    const told = (m) => /^global_variable_changed:lodge_public_(mail|prints|coats)$/.test(m.eventPattern);
    // The laptop pair (9D item 2: laptop_desktop_opened sets lodge_laptop_opened, then the one laptop text) was appended after those
    // The gun warning's two texts (pickup, first draw) were appended after the laptop pair
    // The Deep One's warning text (tide slice 5) was appended after the gun warning pair
    assert.deepEqual(pinned.slice(-1).map((m) => m.eventPattern), ['global_variable_changed:tide_deep_warned'], 'the tide warning comes last');
    const beforeTide = pinned.slice(0, -1);
    assert.deepEqual(beforeTide.slice(-2).map((m) => m.eventPattern), ['item_picked_up:revolver', 'global_variable_changed:lodge_gun_warned'], 'the gun warning pair comes just before it');
    const maps = beforeTide.slice(0, -2);
    assert.deepEqual(maps.slice(-2).map((m) => m.eventPattern),
        ['laptop_desktop_opened', 'global_variable_changed:lodge_laptop_nudge'], 'the laptop pair comes just before it');
    const all = maps.slice(0, -2);
    assert.ok(all.slice(-3).every(told), 'the public-clues text comes just before the laptop pair');
    const rows = all.slice(0, -3);
    const late = rows.slice(-4);
    assert.deepEqual(late.map((m) => [m.eventPattern === 'game_loaded', m.skipTask || m.completeTask, m.skipTask ? 'skip' : 'complete']),
        [[false, READY, 'skip'], [true, READY, 'skip'], [false, READY, 'complete'], [true, READY, 'complete']]);
    assert.ok(late.every((m) => m.condition.includes('globalVars.rite_call < 1 && globalVars.doom_threshold_rite === true')));
    assert.ok(nudge(rows.at(-5)), 'the Eddie nudge comes just before them');
    const mappings = rows.slice(0, -4).filter((m) => !nudge(m));
    // The opening lesson's 12 mappings (who/what nudges, hearsay) come after these ten
    const forced = (m) => /lodge_(ready_below|fed_resumed)/.test(JSON.stringify(m)) && !m.unlockTask;
    const lesson = (m) => Object.keys(m.setGlobal || {}).some((k) => k.startsWith('lodge_lesson_'));
    // The early Deep One fights' three entries were appended after those
    const early = (m) => /^global_variable_changed:lodge_(ko_deep_a|eddie_badge_read|eddie_notice_read)$/.test(m.eventPattern);
    assert.ok(mappings.slice(-5).every(forced), 'the go-below and reload entries are last');
    assert.ok(mappings.slice(-9, -6).every(early), 'the early-fight entries come before the go-below ones');
    assert.ok(mappings.slice(-21, -9).every(lesson), 'the lesson mappings come just before them');
    const below = mappings.at(-6);
    assert.deepEqual([below.eventPattern, below.skipTask], ['global_variable_changed:lodge_gone_below', 'lodge_read_profiles']);
    const tail = mappings.filter((m) => !lesson(m) && !early(m) && !forced(m) && m !== below).slice(-10);
    // pq_all_revealed is written mid report call, so its live row unlocks nothing (the call-closed row does)
    assert.ok(tail.slice(0, 8).every((m, i) => (i === 2 ? !m.unlockTask : m.unlockTask === READY)), 'each route unlocks');
    assert.ok(tail.every((m) => !m.sendTimedMessage && !m.knot), 'no call or text');
    assert.ok(tail.slice(8).every((m) => !m.unlockTask), 'the tide never unlocks it: its rite cannot be closed');
    assert.deepEqual(tail.slice(0, 4).map((m) => m.eventPattern), ROUTES.map((g) => `global_variable_changed:${g}`));
    assert.ok(tail.slice(4, 8).every((m) => m.eventPattern === 'game_loaded'));
    assert.deepEqual(tail.slice(8).map((m) => m.eventPattern), ['doom_threshold:rite', 'game_loaded']);
    assert.equal(mappings.filter((m) => m.unlockTask === READY).length, 7, 'nothing earlier in the list unlocks it');
    // Each route also settles the open-way task: unmasking or an errand completes it, the other routes skip it
    const act = (m) => (m.completeTask ? 'complete' : m.skipTask ? 'skip' : 'none');
    assert.deepEqual(tail.map((m) => [m.completeTask || m.skipTask, act(m)]).map(([t, a]) => `${t}:${a}`),
        ['complete', 'skip', 'complete', 'skip', 'complete', 'skip', 'complete', 'skip', 'skip', 'skip'].map((a) => `${OPEN_WAY}:${a}`));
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

test('a call ended early still leaves both opening tasks doable: the pick-up line and any casebook opening tick them', () => {
    const board = lodge.triggers.find((t) => t.id === 't_lodge_board_read');
    assert.equal(board.condition, undefined);
    const ink = readFileSync(new URL('../../scenarios/eh_lodge/ink/ded_l_handler.ink', import.meta.url), 'utf8');
    const opening = ink.split('=== brief_call ===')[1].split('+ [')[0];
    const lines = opening.split('\n').filter((l) => /vestry door open/.test(l));
    assert.equal(lines.length, 3);
    for (const l of lines) assert.match(l, /#complete_task:lodge_answer_handler$/);
});

const CLOSED = 'conversation_closed:ded_l_handler';
// A live route; the all-unmasked one arrives mid report call, so its task shows when that call ends without a rite.
async function openRoute(sim, g) {
    await sim.set(g, true);
    if (g === 'pq_all_revealed') await sim.fire(CLOSED);
}

for (const g of ROUTES) {
    test(`${g} shows the task live`, async () => {
        const sim = await makeSim(lodge);
        await openRoute(sim, g);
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
    story.variablesState.rite_call = 0; // every case declares it; unset means an old case (lodge-old-case-message)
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

// The Members' Night aim keeps one required, visible task until a route opens the way (the casebook tasks alone left only
// the optional "Accuse everyone in on it, and no innocent"), and every route settles it without a success message it did not earn.
test('lodge_open_way is a required active task placed before the go-below task', () => {
    const aim = lodge.objectives.find((a) => a.aimId === 'lodge_members_night');
    const ids = aim.tasks.map((t) => t.taskId);
    assert.ok(ids.indexOf(OPEN_WAY) >= 0 && ids.indexOf(OPEN_WAY) < ids.indexOf(READY));
    const t = aim.tasks[ids.indexOf(OPEN_WAY)];
    assert.equal(t.status, 'active');
    assert.notEqual(t.optional, true);
    assert.equal(t.title, 'Unmask everyone in on it, or do an errand for an honest member');
});

async function doEarlyTasks(sim) {
    await sim.mgr.completeTask('lodge_answer_handler');
    await sim.mgr.completeTask('lodge_read_profiles');
}

test('after the handler and profile tasks, a required task is still open until a route fires', async () => {
    const sim = await makeSim(lodge);
    await doEarlyTasks(sim);
    assert.equal(sim.status(OPEN_WAY), 'active');
    const open = lodge.objectives.find((a) => a.aimId === 'lodge_members_night').tasks
        .filter((t) => t.optional !== true && sim.status(t.taskId) === 'active');
    assert.ok(open.length >= 1, 'a non-optional task is still active');
    assert.equal(sim.status(READY), 'locked');
});

for (const g of ROUTES) {
    for (const onLoad of [false, true]) {
        test(`${g} ${onLoad ? 'on load' : 'live'} ${COMPLETES.has(g) ? 'completes' : 'skips'} the open-way task, shows the go-below task, and the aim still completes`, async () => {
            const sim = await makeSim(lodge);
            await doEarlyTasks(sim);
            if (onLoad) { sim.globals[g] = true; await sim.fire('game_loaded'); } else { await openRoute(sim, g); }
            assert.equal(sim.status(OPEN_WAY), COMPLETES.has(g) ? 'completed' : 'skipped');
            assert.equal(sim.status(READY), 'active');
            // Firing again changes nothing
            await sim.fire('game_loaded');
            assert.equal(sim.status(OPEN_WAY), COMPLETES.has(g) ? 'completed' : 'skipped');
            await sim.mgr.completeTask(READY);
            assert.equal(sim.mgr.aimIndex.lodge_members_night.status, 'completed');
        });
    }
}

for (const onLoad of [false, true]) {
    test(`the tide ${onLoad ? 'on load' : 'live'} never opens the go-below task, skips the open-way task, and the aim still completes`, async () => {
        const sim = await makeSim(lodge);
        await doEarlyTasks(sim);
        // The server writes doom_threshold_rite as the tide stands, live or before a load
        sim.globals.doom_threshold_rite = true;
        if (onLoad) await sim.fire('game_loaded'); else await sim.fire('doom_threshold:rite', { id: 'rite' });
        assert.equal(sim.status(READY), 'locked');
        assert.equal(sim.status(OPEN_WAY), 'skipped');
        await sim.set('lodge_gone_below', true);
        assert.equal(sim.status(READY), 'skipped');
        // A skipped task is shown, so it says why the player never did it
        assert.equal(sim.mgr.taskIndex[READY].skippedLabel, 'too late');
        assert.equal(sim.mgr.aimIndex.lodge_members_night.status, 'completed');
    });
}

test('the tide after the finale has started changes nothing', async () => {
    const sim = await makeSim(lodge);
    sim.globals.pq_finale = true;
    await sim.fire('doom_threshold:rite', { id: 'rite' });
    assert.equal(sim.status(READY), 'locked');
    assert.equal(sim.status(OPEN_WAY), 'active');
});

test('a locked go-below task is completed by the descent, as on the tide route before the tide mapping ran', async () => {
    const sim = await makeSim(lodge);
    assert.equal(sim.status(READY), 'locked');
    await sim.mgr.completeTask(READY);
    assert.equal(sim.status(READY), 'completed');
});

test('an open-way task skipped by one route is completed, not skipped again, when an unmasking route follows', async () => {
    const sim = await makeSim(lodge);
    await sim.set('pq_last_bell', true);
    assert.equal(sim.status(OPEN_WAY), 'skipped');
    await sim.set('pq_all_revealed', true);
    assert.equal(sim.status(OPEN_WAY), 'completed');
});

test('ready_below goes straight to the Go below question once a route has opened the way, and refuses before', () => {
    for (const g of ['pq_seal', 'pq_last_bell', 'pq_wrong_ko_finale']) {
        const story = new Story(handlerJson);
        story.variablesState.eh_briefing_done = true;
        story.variablesState.rite_call = 0; // every case declares it; unset means an old case (lodge-old-case-message)
        story.variablesState[g] = true;
        story.ChoosePathString('ready_below');
        const lines = [];
        while (story.canContinue) lines.push(story.Continue().trim());
        assert.ok(!lines.includes(REFUSAL) && !lines.includes('Checking the board.'), g);
        // She asks first, and nothing opens until the player says yes.
        assert.deepEqual(lines.filter(Boolean), ["Any cultist you haven't unmasked will be waiting down there. Go now?"], g);
        assert.equal(story.variablesState.rite_call, 0, g);
        assert.deepEqual(story.currentChoices.map(c => c.text), ["Yes. I'm going down.", 'Not yet.'], g);
        const asked = story.state.toJson();
        story.ChooseChoiceIndex(1);
        while (story.canContinue) story.Continue();
        assert.equal(story.variablesState.rite_call, 0, `${g}: Not yet opens nothing`);
        const menu = story.currentChoices.map(c => c.text);
        assert.equal(menu[menu.length - 1], 'Go below', `${g}: last in the menu`);
        story.state.LoadJson(asked);
        story.ChooseChoiceIndex(0);
        const after = [];
        while (story.canContinue) after.push(story.Continue().trim());
        assert.ok(after.includes('Opening the way down. Go when you\'re ready, and not before.'), g);
        assert.equal(story.variablesState.rite_call, 1, g);
    }
    const early = new Story(handlerJson);
    early.variablesState.eh_briefing_done = true;
    early.variablesState.rite_call = 0; // every case declares it; unset means an old case (lodge-old-case-message)
    early.ChoosePathString('ready_below');
    const lines = [];
    while (early.canContinue) lines.push(early.Continue().trim());
    assert.ok(lines.includes(REFUSAL));
});

test('going below closes an unopened casebook task, so the panel moves on to the gate', async () => {
    const sim = await makeSim(lodge);
    await sim.mgr.completeTask('lodge_answer_handler');
    await sim.set('pq_wrong_ko_finale', true);
    await sim.mgr.completeTask(READY);
    assert.equal(sim.status('lodge_read_profiles'), 'active');
    await sim.set('lodge_gone_below', true);
    assert.equal(sim.status('lodge_read_profiles'), 'skipped');
    assert.equal(sim.mgr.aimIndex.lodge_members_night.status, 'completed');
});

// Going below with the game's own Go below button is the intended finish, so the task ticks whether or not the
// handler was told first (lodge playtests 07 and 08): a skipped task stays in the score's total. Only a night the tide
// forced, with the handler never told and a cultist still masked, strikes it off as "too late" (the tide tests above).
for (const onLoad of [false, true]) {
    for (const told of [false, true]) {
        test(`gone below ${onLoad ? 'on load' : 'live'}, ${told ? 'told the handler' : 'never told'}: ticked`, async () => {
            const sim = await makeSim(lodge);
            await doEarlyTasks(sim);
            await sim.set('pq_seal', true);
            sim.globals.rite_call = told ? 1 : 0;
            if (onLoad) { sim.globals.lodge_gone_below = true; await sim.fire('game_loaded'); } else { await sim.set('lodge_gone_below', true); }
            assert.equal(sim.status(READY), 'completed');
            assert.equal(sim.mgr.aimIndex.lodge_members_night.status, 'completed');
        });
    }
}

for (const g of ROUTES) {
    for (const onLoad of [false, true]) {
        test(`route ${g}, never told, gone below ${onLoad ? 'on load' : 'live'}: ticked`, async () => {
            const sim = await makeSim(lodge);
            await doEarlyTasks(sim);
            await openRoute(sim, g);
            assert.equal(sim.status(READY), 'active');
            if (onLoad) { sim.globals.lodge_gone_below = true; await sim.fire('game_loaded'); } else { await sim.set('lodge_gone_below', true); }
            assert.equal(sim.status(READY), 'completed');
        });
    }
}

for (const onLoad of [false, true]) {
    test(`the tide with everyone already unmasked, never told, gone below ${onLoad ? 'on load' : 'live'}: ticked`, async () => {
        const sim = await makeSim(lodge);
        await doEarlyTasks(sim);
        await sim.set('pq_all_revealed', true);
        sim.globals.doom_threshold_rite = true;
        await sim.fire('doom_threshold:rite', { id: 'rite' });
        if (onLoad) { sim.globals.lodge_gone_below = true; await sim.fire('game_loaded'); } else { await sim.set('lodge_gone_below', true); }
        assert.equal(sim.status(READY), 'completed');
    });
}

// A reload during the lost cutscene replays it when the player walks back into the undercroft (test/js/lodge-cult-penalty.test.mjs),
// so a load only starts a long fallback that waits for an idle moment; in play nothing starts it.
test('a load before the lost cutscene has ended starts the long fallback; in play nothing does', async () => {
    const t = lodge.timers.find((x) => x.id === 'lodge_fed_resume_t');
    assert.ok(t && t.startOnGlobal === 'lodge_fed_resumed' && t.delayMs >= 120000 && t.waitUntilIdle === true);
    assert.deepEqual([t.setGlobal, t.cancelOnGlobal], [{ lodge_lost: true }, 'lodge_lost']);
    assert.equal(lodge.globalVariables.lodge_fed_resumed, false);
    const live = await makeSim(lodge);
    await live.set('lodge_fed_below', true);
    await live.set('lodge_fed_chat_open', true);
    assert.equal(live.globals.lodge_fed_resumed, false);
    for (const saved of [{}, { lodge_fed_speaks: true }, { lodge_fed_speaks: true, lodge_fed_chat_open: true }]) {
        const reloaded = await makeSim(lodge);
        Object.assign(reloaded.globals, { lodge_fed_below: true, ...saved });
        await reloaded.fire('game_loaded');
        assert.equal(reloaded.globals.lodge_fed_resumed, true);
    }
    for (const saved of [{}, { lodge_fed_below: true, lodge_fed_chat_open: true, lodge_lost: true }]) {
        const other = await makeSim(lodge);
        Object.assign(other.globals, saved);
        await other.fire('game_loaded');
        assert.equal(other.globals.lodge_fed_resumed, false);
    }
});

// Build 9C: a thread last left on the kit menu reopens there (the phone re-runs the knot that owns the choices on
// screen under today's globals). Once the way down is open, Go below is on that menu too, last, with its warning.
test('the kit menu offers Go below, last, once the way down is open, and asks first', () => {
    for (const g of ['pq_seal', 'pq_last_bell', 'pq_wrong_ko_finale']) {
        const story = new Story(handlerJson);
        story.variablesState.eh_briefing_done = true;
        story.variablesState.rite_call = 0;
        story.ChoosePathString('kit_menu');
        while (story.canContinue) story.Continue();
        assert.ok(!story.currentChoices.some((c) => c.text === 'Go below'), `${g}: not before the way opens`);
        story.variablesState[g] = true;
        story.ChoosePathString('kit_menu');
        while (story.canContinue) story.Continue();
        const menu = story.currentChoices.map((c) => c.text);
        assert.equal(menu[0], "That's enough for now.", g);
        assert.equal(menu[menu.length - 1], 'Go below', `${g}: last on the kit menu`);
        story.ChooseChoiceIndex(menu.length - 1);
        const lines = [];
        while (story.canContinue) lines.push(story.Continue().trim());
        assert.deepEqual(lines.filter(Boolean), ["Any cultist you haven't unmasked will be waiting down there. Go now?"], g);
        assert.equal(story.variablesState.rite_call, 0, `${g}: nothing opens before yes`);
    }
});

// Starting the rite from the phone is telling the handler: the task ticks there, with no New Task toast first.
function watchUnlocks(sim) {
    const seen = [];
    const unlock = sim.mgr.unlockTask.bind(sim.mgr);
    sim.mgr.unlockTask = (id) => { if (sim.status(id) === 'locked') seen.push(id); unlock(id); };
    return seen;
}

test('unmask everyone on the call and start the rite: ticked at once, never unlocked, stays ticked', async () => {
    const sim = await makeSim(lodge);
    await doEarlyTasks(sim);
    const unlocked = watchUnlocks(sim);
    await sim.set('pq_all_revealed', true);
    assert.equal(sim.status(READY), 'locked');
    assert.equal(sim.status(OPEN_WAY), 'completed');
    assert.notEqual(sim.mgr.aimIndex.lodge_members_night.status, 'completed', 'the night is not over yet');
    await sim.set('rite_call', 1);
    await sim.fire(CLOSED);
    assert.equal(sim.status(READY), 'completed');
    assert.ok(!unlocked.includes(READY));
    await sim.set('lodge_gone_below', true);
    await sim.fire('game_loaded');
    assert.equal(sim.status(READY), 'completed');
    assert.equal(sim.mgr.aimIndex.lodge_members_night.status, 'completed');
});

test('Go below from the phone after a seal ticks it; after the finale rite_call ticks nothing', async () => {
    const sim = await makeSim(lodge);
    await sim.set('pq_seal', true);
    await sim.set('rite_call', 1);
    assert.equal(sim.status(READY), 'completed');
    const late = await makeSim(lodge);
    late.globals.pq_finale = true;
    await late.set('rite_call', 1);
    await late.fire('game_loaded');
    assert.equal(late.status(READY), 'locked');
});

test('a save with the rite already started ticks it on load', async () => {
    const sim = await makeSim(lodge);
    sim.globals.rite_call = 1;
    await sim.fire('game_loaded');
    assert.equal(sim.status(READY), 'completed');
});
