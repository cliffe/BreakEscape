// eh_lodge, T5 tide event "lights fail" (S11), on the REAL rendered lodge and Gwen's compiled ink.
// The fuse board in the hall, the three lights timers, the cost/back/saved triggers, the dim variant in the ground-floor
// rooms, Gwen's barks (appended last) and her hub lines. Handled (fixed before the blackout, confirmed by the server),
// ignored (the cost: dark until the town's fix or the player's reset), the finale (no warning once it has started), and
// a reload ("still out" is the town fix timer's resumeNote; eh-lodge-lights-reload.test.mjs runs the moments).
// Run with: node test/js/eh-lodge-tide-lights.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'eh-lodge-tide-lights-'));
const copy = (from, to, swaps = []) => {
    let src = readFileSync(join(js, from), 'utf8');
    for (const [a, b] of swaps) src = src.replace(a, b);
    writeFileSync(join(dir, to), src);
};
copy('utils/parse-literal.js', 'parse-literal.mjs');
copy('utils/global-condition.js', 'global-condition.mjs', [["'./parse-literal.js'", "'./parse-literal.mjs'"]]);
copy('utils/conditional-text.js', 'conditional-text.mjs', [["'./parse-literal.js'", "'./parse-literal.mjs'"]]);
copy('systems/ink/ink-engine.js', 'ink-engine.mjs');
globalThis.inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const { evaluateActionCondition } = await import(pathToFileURL(join(dir, 'global-condition.mjs')).href);
const { evaluateGlobalCondition } = await import(pathToFileURL(join(dir, 'conditional-text.mjs')).href);
const { default: InkEngine } = await import(pathToFileURL(join(dir, 'ink-engine.mjs')).href);

const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: erb, encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 27 });
assert.equal(r.status, 0, 'the lodge renders');
const SC = JSON.parse(r.stdout);
const ROOMS = SC.rooms;
const BOARD_OBJ = ROOMS.lodge_hall.objects.find((o) => o.id === 'lodge_fuse_board');
const BOARD = BOARD_OBJ.triggerOnInteract;
const timer = (id) => SC.timers.find((t) => t.id === id);
const trigger = (id) => SC.triggers.find((t) => t.id === id);
const fresh = (extra = {}) => ({ ...SC.globalVariables, ...extra });
const reload = (g) => JSON.parse(JSON.stringify(g));
const DIM_ROOMS = ['lodge_foyer', 'lodge_hall', 'lodge_bar', 'lodge_library', 'lodge_office', 'lodge_cloakroom'];
const FINALES = ['pq_finale', 'doom_threshold_rite', 'pq_seal', 'pq_last_bell', 'pq_wrong_ko_finale'];
const WARNED = { tide_lights_due: true, tide_lights_warned: true };
const DARK = { ...WARNED, tide_lights_cost: true };

function useBoard(g) {
    const said = [];
    const tasks = [];
    for (const a of BOARD) {
        if (a.condition !== undefined && evaluateActionCondition(a.condition, g) !== true) continue;
        if (a.type === 'hint') said.push(a.message);
        else if (a.type === 'complete_task') tasks.push(a.taskId);
        else if (a.type === 'set_global') g[a.key] = a.value;
    }
    return { said, tasks };
}
// The server's confirmation of the silent fix task (a refused task never reaches the trigger).
function confirmFix(g) {
    const said = [];
    for (const a of trigger('t_tide_lights_saved').actions) {
        if (a.type === 'hint') said.push(a.message);
        else if (a.type === 'set_global') g[a.key] = a.value;
    }
    return said;
}
function townFix(g) {
    const t = timer('tide_lights_back_t');
    if (!evaluateGlobalCondition(t.condition, g)) return [];
    const out = [];
    for (const [k, v] of Object.entries(t.setGlobal)) {
        g[k] = v;
        for (const tr of SC.triggers) {
            if (tr.on === `global_variable_changed:${k}` && (!tr.where || tr.where.value === v)) {
                out.push(...tr.actions.filter((a) => a.type === 'hint').map((a) => a.message));
            }
        }
    }
    return out;
}
// lighting.js resolveRoomLighting: the first variant whose condition holds wins.
const isDim = (room, g) => {
    const v = (ROOMS[room].lighting?.variants || []).find((x) => evaluateGlobalCondition(x.condition, g));
    return !!v && v.mode === 'dark' && /tide_lights_cost/.test(v.condition);
};
const darkRooms = (g) => DIM_ROOMS.filter((id) => isDim(id, g)).length;

test('the board is in the hall, every globals it reads is declared false, and there is no || in its conditions', () => {
    assert.ok(BOARD_OBJ, 'lodge_fuse_board in lodge_hall');
    for (const k of ['tide_lights_due', 'tide_lights_warned', 'tide_lights_cost', 'tide_lights_back', 'tide_lights_reset', 'tide_lights_dip2', 'tide_lights_saved']) {
        assert.equal(SC.globalVariables[k], false, k);
    }
    for (const a of BOARD) assert.doesNotMatch(a.condition || '', /\|\|/);
    assert.ok(SC.tideEvents.pool.some((p) => p.id === 'lights' && p.fixedTask === 'tide_lights_fixed' && p.notSlots.includes('ev_1')));
});

test('the dim variant is first in every ground-floor room and darkens them only while the fuse is out', () => {
    assert.equal(darkRooms(fresh()), 0);
    assert.equal(darkRooms(fresh(WARNED)), 0);
    assert.equal(darkRooms(fresh(DARK)), DIM_ROOMS.length);
    for (const id of DIM_ROOMS) assert.match(ROOMS[id].lighting.variants[0].condition, /tide_lights_cost/, `${id}: first variant`);
});

test('lights out: every dim room is dark with the phone light free to show; otherwise the block is untouched', () => {
    // lighting.js resolveRoomLighting: the block with the first holding variant merged over it.
    const resolve = (id, g) => {
        const { variants = [], ...base } = ROOMS[id].lighting;
        const v = variants.find((x) => evaluateGlobalCondition(x.condition, g));
        return { base, cfg: v ? { ...base, ...v } : base };
    };
    for (const id of DIM_ROOMS) {
        const { base, cfg } = resolve(id, fresh(DARK));
        assert.equal(cfg.mode, 'dark', id);
        assert.equal(cfg.darkAmbient, '#5e5a6e', id);
        // player-torch.js hides the phone in a playerLantern room
        assert.equal(cfg.playerLantern, undefined, id);
        // lights that stay on: fire-lit rooms keep theirs, the rest go out
        if (id === 'lodge_library') assert.deepEqual(cfg.lights, base.lights, id);
        else assert.deepEqual(cfg.lights, [], id);
        const lit = resolve(id, fresh(WARNED));
        assert.deepEqual(lit.cfg, { ...lit.base }, id);
        assert.deepEqual(resolve(id, fresh({ ...DARK, tide_lights_reset: true })).cfg, lit.base, `${id}: after the reset`);
    }
});

test('handled: before the blackout the board asks for the fix task, and the server confirmation says so and sets saved', () => {
    const g = fresh(WARNED);
    assert.deepEqual(useBoard(g), { said: [], tasks: ['tide_lights_fixed'] });
    assert.notEqual(g.tide_lights_saved, true, 'not saved until the server confirms');
    assert.deepEqual(confirmFix(g), ['You reset the main fuse. The lights steady.']);
    assert.equal(g.tide_lights_saved, true);
    assert.notEqual(g.tide_lights_reset, true, 'reset is for the dark path only');
    assert.deepEqual(useBoard(g), { said: ['The fuses look fine.'], tasks: [] });
    assert.equal(evaluateGlobalCondition(timer('tide_lights_warning_2_t').condition, g), false, 'no second dip after the fix');
    assert.deepEqual(useBoard(reload(g)).said, ['The fuses look fine.'], 'after a reload too');
});

test('a fix refused at the deadline: the blackout still happens, is announced, and the board works in the dark', () => {
    const g = fresh(WARNED);
    useBoard(g);
    g.tide_lights_cost = true;
    assert.equal(darkRooms(g), DIM_ROOMS.length);
    assert.equal(evaluateActionCondition(trigger('t_tide_lights_cost').condition, g), true);
    assert.match(trigger('t_tide_lights_cost').actions[0].message, /hall/, 'the cost hint names where the board is');
    assert.deepEqual(useBoard(g), { said: ['You reset the main fuse. The lights come back on.'], tasks: [] });
    assert.equal(darkRooms(g), 0);
    assert.deepEqual(townFix(g), [], 'no town fix after the player reset it');
    assert.deepEqual(townFix(reload(g)), [], 'nor after a reload');
});

test('ignored: dark until the town fixes it (3 minutes), one announcement, the board has nothing to do; reload keeps it', () => {
    const g = fresh(DARK);
    assert.equal(darkRooms(reload(g)), DIM_ROOMS.length, 'still dark after a reload');
    assert.equal(timer('tide_lights_back_t').delayMs, 180000);
    assert.deepEqual(townFix(g), ['Someone from the town has fixed the fuse. The lights are back.']);
    const hint = trigger('t_tide_lights_back').condition;
    assert.equal(evaluateActionCondition(hint, fresh(DARK)), true);
    assert.equal(evaluateActionCondition(hint, fresh({ ...DARK, pq_finale: true })), false, 'no town-fix hint in the finale');
    assert.equal(darkRooms(g), 0);
    assert.deepEqual(useBoard(g), { said: ['The fuses look fine.'], tasks: [] });
    assert.deepEqual(townFix(reload(g)), []);
});

test('not dealt: the board only says the fuses look fine', () => {
    assert.deepEqual(useBoard(fresh()), { said: ['The fuses look fine.'], tasks: [] });
});

test('finale: no warning and no second dip once any finale global (or the go-below) is set', () => {
    const w = timer('tide_lights_warning_t');
    const w2 = timer('tide_lights_warning_2_t');
    assert.equal(evaluateGlobalCondition(w.condition, fresh({ tide_lights_due: true })), true);
    assert.equal(evaluateGlobalCondition(w2.condition, fresh(WARNED)), true);
    for (const f of [...FINALES, 'lodge_gone_below', 'deduction_closed']) {
        assert.equal(evaluateGlobalCondition(w.condition, fresh({ tide_lights_due: true, [f]: true })), false, f);
        assert.equal(evaluateGlobalCondition(w2.condition, fresh({ ...WARNED, [f]: true })), false, f);
    }
    assert.equal(evaluateGlobalCondition(w.condition, fresh({ tide_lights_due: true, doom_threshold_robes: true })), false, 'dropped');
    assert.deepEqual(w.setGlobal, { tide_lights_warned: true });
    assert.deepEqual(w2.setGlobal, { tide_lights_dip2: true });
});

const GWEN = ROOMS.lodge_foyer.npcs.find((n) => n.id === 'ded_l_steward');
const maps = GWEN.eventMappings;
// The mapping's value === true term holds (the global was just set true); the rest is read against the globals.
const ok = (m, g) => {
    assert.match(m.condition, /^value === true && /);
    return evaluateGlobalCondition(m.condition.replace(/^value === true && /, ''), g);
};

test('Gwen: the lights barks and the frightened line are appended after the tide runs, and fire when they should', () => {
    // In the joined lodge the caller's cost bark (another tide event) follows these four, so find the block, then check
    // that it sits after the tide runs and that only later events' mappings follow it.
    const start = maps.findIndex((m) => m.eventPattern === 'global_variable_changed:tide_lights_dip2');
    assert.ok(start > 0, 'the dip2 bark is there');
    const tail = maps.slice(start, start + 4);
    const lastRun = maps.reduce((at, m, i) => (/^global_variable_changed:tide_deep_/.test(m.eventPattern) ? i : at), -1);
    assert.ok(start > lastRun, 'after the tide runs');
    // The caller's cost bark comes straight after; later slices (office-life holds) append after that, so pin the
    // order and positions of the old rows, not the end of the list.
    assert.deepEqual(maps.slice(start + 4, start + 5).map((m) => m.eventPattern), ['global_variable_changed:tide_caller_cost']);
    assert.ok(!maps.slice(start + 5).some((m) => /^global_variable_changed:tide_(lights|deep)_|^npc_left_post:/.test(m.eventPattern)),
        'no lights bark, tide run or frightened line is appended after the block');
    assert.deepEqual(tail.map((m) => m.eventPattern), [
        'global_variable_changed:tide_lights_dip2', 'global_variable_changed:tide_lights_saved',
        'global_variable_changed:tide_lights_reset', 'npc_left_post:ded_l_steward']);
    const [dip2, saved, reset, scared] = tail;
    assert.match(dip2.bark, /back wall of the hall/);
    assert.equal(ok(dip2, fresh(WARNED)), true);
    assert.equal(ok(dip2, fresh(DARK)), false, 'the dark has its own hint');
    assert.equal(ok(dip2, fresh({ ...WARNED, tide_deep_up: true })), false);
    assert.equal(ok(saved, fresh()), true);
    assert.equal(ok(reset, fresh()), true);
    assert.equal(ok(saved, fresh({ ded_l_steward_down: true })), false);
    const tea = maps.find((m) => m.bark === "Kettle on, love. Won't be long.");
    assert.match(tea.condition, /^data\.need === "tea" && /);
    const teaOk = (g) => evaluateGlobalCondition(tea.condition.replace(/^data\.need === "tea" && /, ''), g);
    assert.equal(teaOk(fresh()), true);
    assert.equal(teaOk(fresh({ tide_deep_up: true })), false, 'no cheerful kettle line with the Deep One up');
    assert.equal(evaluateGlobalCondition(scared.condition, fresh({ tide_deep_up: true })), true);
    assert.equal(evaluateGlobalCondition(scared.condition, fresh()), false);
});

// ---- Gwen's ink ----
const INK = JSON.parse(readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_steward.json'), 'utf8').replace(/^\uFEFF/, ''));
let n = 0;
async function talk(gs, savedJson = null) {
    const engine = new InkEngine(`gwen${n++}`);
    await engine.loadStory(INK);
    const story = engine.story;
    try { story.BindExternalFunction('se_influence', () => 0); } catch { /* fallback */ }
    if (savedJson) story.state.LoadJson(savedJson);
    for (const [k, v] of Object.entries(gs)) if (story.variablesState.GlobalVariableExistsWithName(k)) story.variablesState[k] = v;
    story.variablesState.gwen_met = true;
    const c = { story, said: [] };
    c.run = () => {
        let res;
        do {
            res = engine.continue();
            if (res.text && res.text.trim()) c.said.push(res.text.trim());
        } while (!res.choices.length && res.canContinue);
    };
    c.open = () => { story.ChoosePathString('start'); c.run(); return c; };
    c.choices = () => story.currentChoices.map((x) => x.text);
    c.pick = (re) => {
        const i = c.choices().findIndex((t) => re.test(t));
        assert.ok(i >= 0, `choice ${re} offered, got ${JSON.stringify(c.choices())}`);
        story.ChooseChoiceIndex(i);
        c.run();
        return c;
    };
    c.heard = () => { const t = c.said.join('\n'); c.said = []; return t; };
    return c;
}

test('Gwen: one line per lights state, the board topic while it is out, and nothing repeated on the next visit', async () => {
    const gs = fresh(WARNED);
    let c = (await talk(gs)).open();
    assert.match(c.heard(), /main fuse is on its way out, love/);
    c.pick(/Where's the fuse board/);
    assert.match(c.heard(), /In the hall, love, on the back wall/);
    let saved = c.story.state.ToJson();
    c = (await talk(gs, saved)).open();
    assert.doesNotMatch(c.heard(), /fuse/, 'said once');
    gs.tide_lights_cost = true;
    saved = c.story.state.ToJson();
    c = (await talk(gs, saved)).open();
    assert.match(c.heard(), /That's the fuse gone/);
    assert.ok(c.choices().some((t) => /fuse board/.test(t)), 'the board topic stays open in the dark');
    gs.tide_lights_reset = true;
    saved = c.story.state.ToJson();
    c = (await talk(gs, saved)).open();
    assert.match(c.heard(), /That was you at the fuse board/);
    assert.ok(!c.choices().some((t) => /fuse board/.test(t)), 'no board topic once fixed');
});

test('Gwen: no "back on" line if she never spoke of the fuse; the town fix after she did', async () => {
    let c = (await talk(fresh({ ...DARK, tide_lights_back: true }))).open();
    assert.doesNotMatch(c.heard(), /Back on|holding/);
    const gs = fresh(DARK);
    c = (await talk(gs)).open();
    assert.match(c.heard(), /That's the fuse gone/);
    gs.tide_lights_back = true;
    c = (await talk(gs, c.story.state.ToJson())).open();
    assert.match(c.heard(), /got them back on at last/);
});

test('reload in the blackout: "still out" is the town fix timer\'s resumeNote, not a game_loaded row', () => {
    // The moments themselves run on the real dispatcher in eh-lodge-lights-reload.test.mjs
    const handler = Object.values(ROOMS).flatMap((x) => x.npcs || []).find((n) => n.id === 'ded_l_handler');
    assert.deepEqual(handler.eventMappings.filter((m) => m.eventPattern === 'game_loaded' && /tide_lights/.test(m.condition || '')), []);
    const note = timer('tide_lights_back_t').resumeNote;
    assert.deepEqual(note.actions.map((a) => a.message), ['The lights are still out.']);
    assert.equal(evaluateGlobalCondition(note.condition, fresh(DARK)), true);
    assert.equal(evaluateGlobalCondition(note.condition, fresh({ ...DARK, pq_finale: true })), false, 'not in the finale');
});
