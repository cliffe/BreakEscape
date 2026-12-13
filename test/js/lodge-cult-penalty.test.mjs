// The cult penalty's lodge data and cutscene (CULT_PENALTY_PLAN final 24435d3fe, §3, §4, §8; CP-D). Route a: at M >= 5 mistakes
// (wrong names + cultists vouched or left unnamed + favours done for a cultist) the rite is complete below, no fight, a Dagon
// cutscene names every mistake and the night ends LOST. Tests (a) to (g) of §8, the cutscene's ink and mapping, and the fed
// scene's clocks with the real timer dispatcher (the 45 s fallback only when the chat never opened; the backstop never re-emits
// lodge_lost after LOST; a reload mid-chat still ends LOST).
// Run with: bin/test-js test/js/lodge-cult-penalty.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { evaluateActionCondition } from '../../public/break_escape/js/utils/global-condition.js';
import { consumableHealAmount } from '../../public/break_escape/js/systems/consumables.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const erbSource = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
function renderLodge(replace) {
    let src = erbSource;
    for (const [from, to] of replace || []) { assert.ok(src.includes(from), `the ERB has ${from}`); src = src.replace(from, to); }
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'], { input: src, encoding: 'utf8', env: plainRubyEnv() });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}
const sc = renderLodge();
const onClose = sc.social.deduction.stakes.onClose;
const SUSPECTS = sc.social.deduction.suspects;
const NAMES = { ded_l_quayle: 'Professor Harriet Quayle', ded_l_menon: 'Ravi Menon', ded_l_oduya: 'Delphine Oduya', ded_l_wrona: 'Tomasz Wrona', ded_l_hargreaves: 'Mei Lin Hargreaves' };
const CULTISTS = ['ded_l_quayle', 'ded_l_oduya'];
const INNOCENTS = ['ded_l_menon', 'ded_l_wrona', 'ded_l_hargreaves'];
const holds = (c, g) => c === undefined || evaluateActionCondition(c, g);
const M = (g) => g.deduction_wrong_calls + g.deduction_missed + (g.eh_end_a ? 1 : 0) + (g.eh_end_b ? 1 : 0);

// every (w, m, a, b) the case can reach: w innocents named (0..3), m cultists missed (0..2), the two cultists' favours
const COMBOS = [];
for (let w = 0; w <= 3; w++) for (let m = 0; m <= 2; m++) for (const a of [false, true]) for (const b of [false, true]) {
    COMBOS.push({ deduction_wrong_calls: w, deduction_missed: m, eh_end_a: a, eh_end_b: b });
}
// the latches a run with these counts can hold at Finish (a mark latched once stays latched)
const LATCHES = [[], ['stirs'], ['stirs', 'robes'], ['stirs', 'robes', 'rite']];
function finishGlobals(combo, latches) {
    const g = { ...sc.globalVariables, ...combo, deduction_closed: true, deduction_solved: combo.deduction_wrong_calls + combo.deduction_missed === 0 };
    for (const id of latches) g[`doom_threshold_${id}`] = true;
    return g;
}
function runOnClose(x, globals) {
    const g = { ...globals }; const revealed = []; const hints = []; const sets = [];
    for (const a of x.social.deduction.stakes.onClose) {
        if (!holds(a.condition, g)) continue;
        if (a.type === 'set_global') { g[a.key] = a.value; sets.push(a.key); }
        if (a.type === 'reveal_hostiles') revealed.push(...a.npcs);
        if (a.type === 'hint') hints.push(a);
    }
    return { g, revealed, hints, sets };
}

test('(a) the lodge_fed rows set it exactly at M >= 5, over every (w, m, a, b); the rows are the minimal combinations and none fires at 4', () => {
    const rows = onClose.filter((a) => a.type === 'set_global' && a.key === 'lodge_fed');
    assert.equal(rows.length, 8, 'w3 m2; w3 m1 + a or b; w2 m2 + a or b; w3 m0, w2 m1, w1 m2 + a and b');
    for (const c of COMBOS) {
        const g = finishGlobals(c, []);
        assert.equal(rows.some((r) => holds(r.condition, g)), M(c) >= 5, JSON.stringify(c));
        if (M(c) === 4) assert.ok(!rows.some((r) => holds(r.condition, g)));
    }
    // each row is minimal: lower any one count or drop a favour and it no longer holds
    for (const r of rows) {
        const exact = COMBOS.filter((c) => holds(r.condition, finishGlobals(c, []))).sort((x, y) => M(x) - M(y))[0];
        assert.equal(M(exact), 5, r.condition);
    }
    // the rows come before the Dagon rows and read only server-written counts and favours
    const firstTier = onClose.findIndex((a) => a.type === 'reveal_hostiles' && /manifest/.test(a.npcs[0]));
    assert.ok(onClose.findIndex((a) => a.key === 'lodge_fed') < firstTier);
    for (const r of rows) assert.match(r.condition, /^(globalVars\.(deduction_wrong_calls|deduction_missed) >= \d|globalVars\.eh_end_[ab] === true)( && (globalVars\.(deduction_wrong_calls|deduction_missed) >= \d|globalVars\.eh_end_[ab] === true))*$/);
    assert.equal(sc.globalVariables.lodge_fed, false);
});

function gatedTriggers(x) { return x.triggers.filter((t) => /^t_lodge_(sea_hint|stair_wake|stage_)/.test(t.id) && t.id !== 't_lodge_sea_hint_fed'); }
for (const doormen of [2, 1]) {
    test(`(b) fb_doormen ${doormen}: exactly one Dagon row unless fed; fed shows no tier, crowd, stair, sea or Below row, and no gated trigger or go-down row fires`, () => {
        const x = doormen === 2 ? sc : renderLodge([['<% fb_doormen = 2 %>', '<% fb_doormen = 1 %>']]);
        let fed = 0;
        for (const c of COMBOS) for (const latches of LATCHES) {
            const g0 = finishGlobals(c, latches);
            if (g0.deduction_solved && latches.length) continue; // a solved case cannot latch a mark
            const { g, revealed, hints, sets } = runOnClose(x, g0);
            const tiers = revealed.filter((id) => /manifest/.test(id));
            if (M(c) < 5) { assert.equal(tiers.length, 1, `${JSON.stringify(c)} ${latches}`); continue; }
            fed++;
            assert.equal(g.lodge_fed, true);
            assert.deepEqual(revealed, [], `${JSON.stringify(c)} ${latches}: nothing revealed at Finish`);
            assert.ok(!sets.includes('lodge_stair_held'));
            assert.deepEqual(hints.filter((h) => /^(Below|The stair)$/.test(h.title) || /doormen/.test(h.message)), []);
            // on arrival, by either door, every gated trigger is off (trigger condition), and t_lodge_go_down's rows bar the gate tip are off
            for (const bySea of [false, true]) {
                const ga = { ...g, eh_by_sea: bySea, eh_player_warded: true, eh_gate_known: true, eh_sea_door_known: true, lodge_ko_doorman_1: true, lodge_ko_doorman_2: true, lodge_ko_figure_1: true, lodge_ko_figure_2: true, lodge_stair_clear: true, lodge_circle_clear: true };
                for (const t of gatedTriggers(x)) assert.equal(holds(t.condition, ga), false, `${t.id} fires on a fed run`);
                for (const t of gatedTriggers(x)) for (const a of t.actions) if (a.condition && /lodge_fed/.test(a.condition)) assert.equal(holds(a.condition, ga), false);
                const go = x.triggers.find((t) => t.id === 't_lodge_go_down');
                const on = go.actions.filter((a) => holds(a.condition, ga));
                assert.deepEqual(on.map((a) => a.taskId || a.key || a.title), ['lodge_find_gate'], 'only the gate tip still completes "Find the tide gate"');
            }
        }
        assert.ok(fed >= 8, `${fed} fed cases`);
        // every gated trigger carries a condition (fb_doormen 1 included: t_lodge_stage_door_1 had none)
        for (const t of gatedTriggers(x)) assert.match(t.condition || '', /globalVars\.lodge_fed !== true/, t.id);
        // the sea hint's fed variant is the one sea line on a fed run
        const seaFed = x.triggers.find((t) => t.id === 't_lodge_sea_hint_fed');
        assert.equal(seaFed.actions[0].message, 'The steps are wet and narrow. Below, the chanting has stopped.');
        assert.ok(holds(seaFed.condition, { lodge_fed: true }) && !holds(seaFed.condition, { lodge_fed: false }));
    });
}

test('(c) every all-wrong run, in any order, with 0 to 2 cultist favours, is fed', () => {
    // all wrong: the three innocents named and the two cultists vouched or left unnamed; the order changes the tide, not the counts
    for (const vouched of [0, 1, 2]) for (const fav of [[false, false], [true, false], [false, true], [true, true]]) {
        const g = finishGlobals({ deduction_wrong_calls: 3, deduction_missed: 2, eh_end_a: fav[0], eh_end_b: fav[1] }, ['stirs', 'robes', vouched ? 'rite' : 'robes']);
        assert.equal(runOnClose(sc, g).g.lodge_fed, true, `vouched ${vouched} favours ${fav}`);
    }
});

test('(e) no lodge item heals (the finale has no consumable top-up)', () => {
    const objs = [...(sc.startItemsInInventory || [])];
    for (const room of Object.values(sc.rooms)) for (const o of room.objects || []) objs.push(o, ...(o.contents || []));
    for (const o of objs) assert.equal(consumableHealAmount(o, { inInventory: true }), 0, `${o.id || o.name} (${o.type}) heals`);
    assert.ok(objs.length > 20);
});

test('(f) cp_fed = false renders the pre-penalty data: vouch 27, right_call, backfire 40 HP / 3, no fed rows, stage, timers or LOST ending', () => {
    const old = renderLodge([['<% cp_fed = true %>', '<% cp_fed = false %>']]);
    // the lodge_lost_property noticeboard prop (room dressing) is not the LOST-ending global
    const text = JSON.stringify(old).replace(/lodge_lost_property/g, 'lodge_noticeboard_prop');
    for (const k of ['lodge_fed', 'lodge_lost', 'ded_l_manifest_fed', 'lodge_rite_lost', 'deferToMusic', 'refuseWhenServerGlobal', 'caseClosedLine']) assert.ok(!text.includes(k), k);
    assert.equal(old.timers, undefined);
    assert.equal(old.doom.sources.vouched.amount, 27);
    assert.equal(old.doom.sources.right_call.amount, 1);
    assert.deepEqual(old.social.deduction.stakes.onRightGuilty.map((a) => a.source), ['right_call']);
    const bf = old.rooms.lodge_undercroft.npcs.find((n) => n.id === 'ded_l_backfire_a').behavior.hostile;
    assert.deepEqual([bf.maxHP, bf.attackDamage], [40, 3]);
    assert.equal(old.music.events.length, 1);
    assert.equal(old.music.events[0].condition, 'value === true');
    // the four tiers and the onClose rows are as before (no gate); the shared credits lines are the same in both renders
    assert.ok(old.social.deduction.stakes.onClose.every((a) => !/lodge_fed/.test(a.condition || '')));
    assert.deepEqual(old.music.events[0].credits, sc.music.events[0].credits);
    // and the live data: vouch 30, no right_call, backfire 50 / 4
    assert.equal(sc.doom.sources.vouched.amount, 30);
    assert.equal(sc.doom.sources.right_call, undefined);
});

test('(g) the win and LOST endings are exclusive: their conditions never both hold, whichever is set first', () => {
    const [win, lost] = [sc.music.events.find((e) => e.trigger === 'global_variable_changed:lodge_ending'), sc.music.events.find((e) => e.trigger === 'global_variable_changed:lodge_lost')];
    const fires = (ev, g) => evaluateActionCondition(ev.condition.replace(/^value === true && /, ''), g);
    for (const fed of [false, true]) {
        // both globals true means one fired first; the second is barred either way
        const g = { lodge_fed: fed, lodge_ending: true, lodge_lost: true };
        assert.ok(!fires(win, g) && !fires(lost, g), `fed ${fed}`);
    }
    for (const ev of [win, lost]) assert.match(ev.condition, /^value === true && /);
    // win first: LOST barred; LOST first: win barred; a non-fed game never ends LOST
    assert.ok(fires(win, { lodge_ending: true, lodge_lost: false }));
    assert.ok(!fires(lost, { lodge_fed: true, lodge_lost: true, lodge_ending: true }));
    assert.ok(fires(lost, { lodge_fed: true, lodge_lost: true, lodge_ending: false }));
    assert.ok(!fires(win, { lodge_ending: true, lodge_lost: true }));
    assert.ok(!fires(lost, { lodge_fed: false, lodge_lost: true, lodge_ending: false }), 'a forged lodge_lost without the server-written lodge_fed rolls nothing');
    // the LOST screen
    assert.deepEqual([lost.headerText, lost.statusText, lost.outcome, lost.caseClosedLine, lost.fade], ['THE RITE WAS FINISHED', 'LOST', 'active', false, true]);
    assert.deepEqual(lost.closingCard.lines.map((l) => l.text), ['The rite was finished. Father Dagon took the lodge and everything in it.']);
    assert.ok(!lost.credits.some((l) => l.text === 'Dagon fed on every mistake.'), 'the member lines are the list (c4r1 m18)');
    assert.deepEqual(lost.credits.slice(0, 2).map((l) => l.text), ["MEMBERS' NIGHT", 'LOST']);
    assert.ok(!lost.credits.some((l) => /^Your handler/.test(l.text)));
    // the aim defers its own screen to whichever ending fires
    const aim = sc.objectives.find((o) => o.aimId === 'lodge_stop_the_rite');
    assert.equal(aim.conclusionScreen.deferToMusic, true);
});

test('LOST task and gate keys (E-A1): hidden, server-gated on lodge_fed, skips the gate tasks, unscored; the gate refuses while fed', () => {
    const aim = sc.objectives.find((o) => o.aimId === 'lodge_stop_the_rite');
    const lost = aim.tasks.find((t) => t.taskId === 'lodge_rite_lost');
    assert.deepEqual({ ...lost, title: undefined }, { taskId: 'lodge_rite_lost', title: undefined, type: 'manual', status: 'locked', optional: true, requireServerGlobal: 'lodge_fed', skipsOnComplete: ['lodge_find_gate', 'lodge_close_gate'], endingCheck: false, scored: false, conclusionCredit: false });
    assert.equal(aim.tasks.find((t) => t.taskId === 'lodge_close_gate').refuseWhenServerGlobal, 'lodge_fed');
    const t = sc.triggers.find((x) => x.id === 't_lodge_fed_lost');
    assert.equal(t.on, 'global_variable_changed:lodge_lost');
    assert.deepEqual(t.where, { value: true });
    assert.deepEqual(t.actions, [{ type: 'complete_task', taskId: 'lodge_rite_lost' }]);
    // lodge_fed is written only by onClose (server-owned); the client writes the scene's own globals
    const clientWrites = [...sc.triggers.flatMap((x) => x.actions), ...sc.timers.flatMap((x) => Object.keys(x.setGlobal).map((key) => ({ key })))].map((a) => a.key);
    assert.ok(!clientWrites.includes('lodge_fed'));
    for (const k of ['lodge_fed', 'lodge_fed_below', 'lodge_fed_speaks', 'lodge_fed_chat_open', 'lodge_lost']) assert.equal(sc.globalVariables[k], false, k);
});

test('the fed stage and its scene: not hostile, at dagon_post, revealed once on arrival; the cutscene mapping is on its own NPC', () => {
    const fed = sc.rooms.lodge_undercroft.npcs.find((n) => n.id === 'ded_l_manifest_fed');
    assert.equal(fed.behavior.hostile, undefined);
    assert.equal(fed.globalVarOnKO, undefined, 'no KO global: the gate stays NOT ARMED');
    assert.deepEqual(fed.position, { x: 10, y: 6 }, 'Dagon\'s post in the middle of the 20x10 undercroft (LODGE_REDRESS_PLAN section 5, T0)');
    assert.deepEqual([fed.spriteSheet, fed.spriteTalk], ['dagon', 'assets/characters/male_hacker_hood_v2_talk.png'], 'the dagon walk sprite; the talk portrait is still the stand-in');
    assert.deepEqual(fed.eventMappings, [{ eventPattern: 'global_variable_changed:lodge_fed_speaks', condition: 'value === true', onceOnly: true, fireOnlyWhenLoaded: true, conversationMode: 'person-chat', targetKnot: 'fed', disableClose: true, endingCheck: false }]);
    const scene = sc.triggers.find((t) => t.id === 't_lodge_fed_scene');
    assert.equal(scene.on, 'room_entered:lodge_undercroft');
    assert.equal(scene.condition, 'globalVars.lodge_fed === true && globalVars.lodge_fed_below !== true');
    assert.deepEqual(scene.actions.map((a) => a.type), ['lighting_dip', 'reveal_hostiles', 'set_global']);
    assert.deepEqual(scene.actions[2], { type: 'set_global', key: 'lodge_fed_below', value: true, syncSoon: true });
    // once only: after it ran, a second arrival does not hold
    assert.ok(!evaluateActionCondition(scene.condition, { lodge_fed: true, lodge_fed_below: true }));
    assert.ok(!evaluateActionCondition(scene.condition, { lodge_fed: false }), 'never on a non-fed finale');
});

// ---- the cutscene's ink ---------------------------------------------------------------------------------------------
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const foesJson = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_foes.json'), 'utf8').replace(/^﻿/, '');
function playFed(vars) {
    const story = new inkjs.Story(foesJson);
    for (const [k, v] of Object.entries(vars)) story.variablesState[k] = v;
    story.ChoosePathString('fed');
    const lines = []; const tags = [];
    while (story.canContinue) {
        const text = story.Continue().trim();
        if (text) lines.push(text);
        tags.push(...(story.currentTags || []).map((t) => (text ? `${lines.length - 1}:` : 'end:') + t));
    }
    assert.equal(story.currentChoices.length, 0);
    return { lines, tags };
}
test('cutscene ink: over every verdict and favour combination the cause lines are exactly the mistakes, in board order; the handler follows; lodge_lost is set after the last line', () => {
    const OUT = { quayle: ['', 'right_guilty', 'missed_guilty'], oduya: ['', 'right_guilty', 'missed_guilty'], menon: ['', 'right_clear', 'wrong_guilty'], wrona: ['', 'right_clear', 'wrong_guilty'], hargreaves: ['', 'right_clear', 'wrong_guilty'] };
    let n = 0;
    const ids = Object.keys(OUT);
    const pick = (i) => Object.fromEntries(ids.map((id, k) => [id, OUT[id][Math.floor(i / 3 ** k) % 3]]));
    for (let i = 0; i < 3 ** 5; i++) for (const vouchedQ of [false, true]) for (const a of [false, true]) for (const b of [false, true]) {
        const o = pick(i);
        const vars = { eh_end_a: a, eh_end_b: b };
        for (const id of ids) {
            vars[`deduction_outcome_ded_l_${id}`] = o[id];
            // a missed cultist was vouched for (verdict clear) or never named (no verdict)
            vars[`deduction_verdict_ded_l_${id}`] = o[id] === 'missed_guilty' ? (vouchedQ || id === 'oduya' ? 'clear' : '') : o[id] === '' ? '' : o[id] === 'right_clear' ? 'clear' : 'guilty';
        }
        const { lines, tags } = playFed(vars);
        const want = [];
        for (const s of SUSPECTS) {
            const id = s.replace('ded_l_', ''); const name = NAMES[s];
            if (o[id] === 'wrong_guilty') want.push(`Narrator: ${name}, named for nothing.`);
            if (o[id] === 'missed_guilty') want.push(`Narrator: ${name}, ${vars[`deduction_verdict_ded_l_${id}`] === 'clear' ? 'vouched for' : 'never named'}.`);
        }
        if (a) want.push("Narrator: Professor Harriet Quayle's cane, fetched.");
        if (b) want.push("Narrator: Delphine Oduya's umbrella, fetched.");
        assert.deepEqual(lines, ['Father Dagon in full flood: ...every one of you... mine...', 'Narrator: By then Dagon had fed on every mistake of the night:', ...want, "Handler: It's fed. That's it, then. Get out before the sea comes up those stairs."]);
        // the first line opens the chat (the 45 s fallback stands down); lodge_lost and the exit come on the tags-only step after the last line
        assert.ok(tags.includes('0:set_global:lodge_fed_chat_open:true'), tags.join(' | '));
        assert.deepEqual(tags.filter((t) => /lodge_lost|exit_conversation/.test(t)), ['end:set_global:lodge_lost:true', 'end:exit_conversation']);
        n++;
    }
    assert.ok(n > 1000);
    // the speakers resolve to display names in the scenario (the validator's speaker check, by hand)
    const names = new Set(Object.values(sc.rooms).flatMap((r) => r.npcs || []).map((x) => x.displayName));
    for (const sp of ['Father Dagon in full flood', 'Handler']) assert.ok(names.has(sp), sp);
});

// MCI F1: the mistakes-cost narrator beats are their own parity (lodge-mci-f1.test.mjs), not part of the cult penalty set
const MCI_BEAT = /Narrator: (They would tell you nothing more tonight|Word had got round|They had stopped helping you|A small kindness|You'd pushed too hard|You'd been seen at their things|That was only what you'd been told|What you'd been told didn't match|It worked, but it cost you)/;
test('suspect parity: the cult penalty\'s shared lines are identical across the five inks apart from names and pronouns', () => {
    const FIRST = { quayle: 'Harriet', menon: 'Ravi', oduya: 'Delphine', wrona: 'Tomasz', hargreaves: 'Mei Lin' };
    const ITEM = { quayle: /\bcane\b/g, menon: /\bcable\b/g, oduya: /\bumbrella\b/g, wrona: /\b(tobacco tin|tin)\b/g, hargreaves: /\bnotebook\b/g };
    const norm = (s, id) => s.split(NAMES[`ded_l_${id}`]).join('<Name>').split(FIRST[id]).join('<First>').replace(ITEM[id], '<item>').replace(/\b(her|him|she|he|his|She|He|His|Her|Him)\b/g, '<p>');
    // every shared Narrator line, asides included; only the per-suspect clue and trust-reason lines differ
    // the ask-about knots (after the marker) have their own parity pin in lodge-ask-about.test.mjs
    const rawLines = (id) => readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${id}.ink`), 'utf8').split('// ---- Ask-about')[0].split('\n')
        .filter((l) => /^\s*Narrator: /.test(l) && !/#grant_fact|#verdict:trust/.test(l) && !MCI_BEAT.test(l)).map((l) => l.trim());
    const lines = (id) => rawLines(id).map((l) => norm(l, id));
    // pronouns are the one thing norm() erases: him for Menon and Wrona, her for the other three
    const MALE = new Set(['menon', 'wrona']);
    for (const id of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
        const bad = MALE.has(id) ? /\b(she|her|hers|She|Her)\b/ : /\b(he|him|his|He|Him|His)\b/;
        assert.ok(!bad.test(rawLines(id).join('\n')), `${id}: wrong-gender pronoun in a shared line`);
    }
    const base = lines('quayle');
    assert.equal(base.length, 17);
    assert.ok(base.includes('Narrator: A warning, before you handed it over. Down below, a favour for one of the circle weighed as much as a wrong name.'));
    for (const id of ['menon', 'oduya', 'wrona', 'hargreaves']) assert.deepEqual(lines(id), base, id);
    // F2: the warning shows at the first favour ask of the evening only (lodge-favour-warning-once.test.mjs plays it)
    for (const id of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
        const src = readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${id}.ink`), 'utf8');
        assert.ok(/\{ not lodge_favour_warned:/.test(src), id);
    }
});

test('the brief, the gauge and the handler say what the penalty is before the choice', () => {
    for (const t of [sc.scenario_brief, sc.social.deduction.stakes.briefText]) {
        // PQ 7b R1 M4: the stakes describe the personal-quest case (help, fight, name an innocent), not the old vouch rule.
        assert.match(t, /Name an innocent and the tide comes in sooner\./);
        assert.match(t, /Help a member with their errand and their file fills in, but if they serve Dagon, you have helped the rite\./);
    }
    assert.equal(sc.doom.description, 'Wrong names and vouching for the circle bring the tide in; clearing an innocent draws it back. Each mark makes Dagon stronger. Click the gauge for the marks.');
    assert.deepEqual(sc.doom.thresholds.map((t) => t.label), ['Wave: the circle stirs (Dagon wakes stronger)', 'Eye: robes on the stair', 'Skull: the rite begins']);
    for (const a of sc.doom.thresholds.find((t) => t.id === 'rite').actions) assert.match(a.text, /Every mistake tonight is down there with Dagon\.$/);
    const sent = sc.triggers.find((t) => t.id === 't_lodge_stage_sent').actions.find((a) => a.type === 'hint');
    assert.equal(sent.message, 'More robes step out of the dark. A favour you did tonight sent them, and each one weighs on the circle like a wrong name.');
    const handler = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.ink'), 'utf8');
    assert.equal(handler.split('Three warnings on your tide gauge. The wave: Dagon wakes stronger. The eye: robes on the stair. The skull: the rite\'s begun.').length - 1, 2, 'in the call and the text brief');
    assert.match(handler, /Make too many mistakes tonight and there'll be nothing left to stop\./);
});

// ---- the fed scene's clocks, on the real timer dispatcher ------------------------------------------------------------
// A small world: the event bus, gameState, the dispatcher with the lodge's own timers, the fed NPC's mapping (opens the chat
// on lodge_fed_speaks, once) and the two LOST listeners (t_lodge_fed_lost and the LOST music event), each counting how often
// lodge_lost reached them as true. The chat is a script: whether it opens, and when its last line sets lodge_lost.
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const listeners = new Map();
globalThis.window = {
    gameState: { globalVariables: {} },
    eventDispatcher: {
        on(ev, fn) { if (!listeners.has(ev)) listeners.set(ev, []); listeners.get(ev).push(fn); },
        off() {},
        emit(ev, p) { for (const fn of listeners.get(ev) || []) fn(p); },
    },
};
const applyUrl = dataUrl('export function applyActions() { return []; }');
const dispSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8').split("'../systems/apply-actions.js'").join(`'${applyUrl}'`);
const { ScenarioTimerDispatcher } = await import(dataUrl(dispSrc));
const realDateNow = Date.now; // the world() below swaps Date.now for its own clock
after(() => { Date.now = realDateNow; });
const quiet = (fn) => { const s = [console.log, console.warn]; console.log = console.warn = () => {}; try { return fn(); } finally { [console.log, console.warn] = s; } };

function world({ chatOpens = true, chatEndsAt = 30000, saved = null, globals = {} } = {}) {
    listeners.clear();
    Date.now = realDateNow; // the previous world's test clock off, so the dispatcher below reads the real time
    const g = { ...sc.globalVariables, lodge_fed: true, ...globals };
    window.gameState.globalVariables = g;
    const log = { chatOpened: 0, lostSeen: 0, lostAt: null, task: 0, music: 0 };
    let clock = 0;
    const set = (k, v) => { g[k] = v; window.eventDispatcher.emit(`global_variable_changed:${k}`, { name: k, value: v }); };
    const lostEv = sc.music.events.find((e) => e.trigger === 'global_variable_changed:lodge_lost');
    let chatAt = null; let mappingUsed = false;
    window.eventDispatcher.on('global_variable_changed:lodge_fed_speaks', (p) => {
        if (p.value !== true || mappingUsed || !chatOpens) return;
        mappingUsed = true; log.chatOpened++; chatAt = clock;
        set('lodge_fed_chat_open', true); // the knot's first line
    });
    let taskDone = false; let musicDone = false;
    window.eventDispatcher.on('global_variable_changed:lodge_lost', (p) => {
        if (p.value !== true) return;
        log.lostSeen++; if (log.lostAt === null) log.lostAt = clock;
        const t = sc.triggers.find((x) => x.id === 't_lodge_fed_lost');
        if (!taskDone && evaluateActionCondition(t.condition, g)) { taskDone = true; log.task++; }
        if (!musicDone && evaluateActionCondition(lostEv.condition.replace(/^value === true && /, ''), g)) { musicDone = true; log.music++; }
    });
    const d = quiet(() => new ScenarioTimerDispatcher(sc, saved ? { saved } : {}));
    const base = realDateNow();
    Date.now = () => base + clock; // a startOnGlobal timer starts when its global is set, on the test clock
    return {
        g, log, d, set,
        // run the clock (ms since lodge_fed_below) in 250 ms steps, the chat ending at chatEndsAt after it opened
        run(toMs) {
            for (; clock <= toMs; clock += 250) {
                if (chatAt !== null && chatEndsAt !== null && clock >= chatAt + chatEndsAt && g.lodge_lost !== true) set('lodge_lost', true);
                quiet(() => d.update(base + clock));
            }
        },
        arrive() { set('lodge_fed_below', true); }, // t_lodge_fed_scene's last action (Date.now() is taken as the start)
    };
}
const timer = (id) => sc.timers.find((t) => t.id === id);

test('fed clocks, the timers: the rise is held 6 s; the 45 s fallback waits for a chat that never opened; the long backstop is cancelled by lodge_lost', () => {
    assert.deepEqual(timer('lodge_fed_rise_t'), { id: 'lodge_fed_rise_t', startOnGlobal: 'lodge_fed_below', delayMs: 6000, setGlobal: { lodge_fed_speaks: true } });
    // LODGE_REDRESS_PLAN section 5 (T0): the fallback is cancelled by the chat-open marker; the backstop runs from it (120 s is the placeholder until S0e sizes it) and is cancelled by lodge_lost
    assert.deepEqual(timer('lodge_fed_end_t'), { id: 'lodge_fed_end_t', startOnGlobal: 'lodge_fed_below', delayMs: 45000, cancelOnGlobal: 'lodge_fed_chat_open', condition: 'globalVars.lodge_fed_chat_open !== true', setGlobal: { lodge_lost: true } });
    assert.deepEqual(timer('lodge_fed_backstop_t'), { id: 'lodge_fed_backstop_t', startOnGlobal: 'lodge_fed_chat_open', delayMs: 120000, cancelOnGlobal: 'lodge_lost', condition: 'globalVars.lodge_lost !== true', setGlobal: { lodge_lost: true } });
});

test('fed clocks: a normal chat opens at the rise and ends LOST by its own last line; no timer sets lodge_lost again', () => {
    const w = world({ chatEndsAt: 30000 });
    w.arrive();
    w.run(130000);
    assert.equal(w.log.chatOpened, 1);
    assert.ok(w.log.lostAt >= 36000 && w.log.lostAt < 37000, `LOST at ${w.log.lostAt}`);
    assert.deepEqual([w.log.lostSeen, w.log.task, w.log.music], [1, 1, 1], 'lodge_lost reached the listeners once');
});

test('fed clocks: the chat never opens, so the 45 s fallback ends LOST, once', () => {
    const w = world({ chatOpens: false });
    w.arrive();
    w.run(130000);
    assert.equal(w.log.chatOpened, 0);
    assert.equal(w.g.lodge_fed_speaks, true, 'the rise timer still ran');
    assert.ok(w.log.lostAt >= 45000 && w.log.lostAt < 46000, `LOST at ${w.log.lostAt}`);
    assert.deepEqual([w.log.lostSeen, w.log.task, w.log.music], [1, 1, 1], 'the backstop does not re-emit lodge_lost over the credits');
});

test('fed clocks: a slow chat (60 s) is not cut off at 45 s, ends LOST itself, and the backstop never fires after it', () => {
    const w = world({ chatEndsAt: 60000 });
    w.arrive();
    w.run(130000);
    assert.ok(w.log.lostAt >= 66000 && w.log.lostAt < 67000, `LOST at ${w.log.lostAt}, after the chat`);
    assert.deepEqual([w.log.lostSeen, w.log.task, w.log.music], [1, 1, 1]);
});

test('fed clocks: a chat that opened and never closed is ended by the 120 s backstop (from the chat opening at 6 s), once', () => {
    const w = world({ chatEndsAt: null });
    w.arrive();
    w.run(140000);
    assert.ok(w.log.lostAt >= 126000 && w.log.lostAt < 127000, `LOST at ${w.log.lostAt}`);
    assert.deepEqual([w.log.lostSeen, w.log.task, w.log.music], [1, 1, 1]);
});

test('fed clocks: a reload mid-chat (20 s in) still ends LOST, once, by the backstop; the scene and chat do not replay', () => {
    // the save before the reload: the scene ran, the rise fired, the chat had opened; 20 s on the started timers
    const saved = { elapsedMs: 20000, fired: ['lodge_fed_rise_t'], cancelled: [], started: { lodge_fed_end_t: 20000, lodge_fed_backstop_t: 14000 } }; // the backstop started with the chat, 6 s in
    const w = world({ saved, globals: { lodge_fed_below: true, lodge_fed_speaks: true, lodge_fed_chat_open: true } });
    const scene = sc.triggers.find((t) => t.id === 't_lodge_fed_scene');
    assert.ok(!evaluateActionCondition(scene.condition, w.g), 'arriving again does not replay the scene');
    w.run(130000);
    assert.equal(w.log.chatOpened, 0, 'lodge_fed_speaks does not change again, so the onceOnly chat does not reopen');
    assert.ok(w.log.lostAt >= 105000 && w.log.lostAt < 107000, `LOST at ${w.log.lostAt} (120 s from the chat opening, 106 s after the reload)`);
    assert.deepEqual([w.log.lostSeen, w.log.task, w.log.music], [1, 1, 1]);
});

test('fed clocks: a reload before the chat opened (10 s in) ends LOST at the 45 s fallback', () => {
    const saved = { elapsedMs: 10000, fired: ['lodge_fed_rise_t'], cancelled: [], started: { lodge_fed_end_t: 10000, lodge_fed_backstop_t: 10000 } };
    const w = world({ chatOpens: false, saved, globals: { lodge_fed_below: true, lodge_fed_speaks: true } });
    w.run(100000);
    assert.ok(w.log.lostAt >= 34000 && w.log.lostAt < 36000, `LOST at ${w.log.lostAt} (45 s from the descent)`);
    assert.deepEqual([w.log.lostSeen, w.log.task, w.log.music], [1, 1, 1]);
});

test('fed scene: the handler brief call stops ringing once lodge_fed is true, and the Mission Brief popup is off once lodge_fed_below is', () => {
    const tc = sc.rooms.lodge_foyer.npcs.concat(Object.values(sc.rooms).flatMap((r) => r.npcs || [])).find((n) => n.id === 'ded_l_handler').timedConversation;
    // Blind R1 5b: also stops once the briefing has been given as texts (opening the thread first), so it never plays twice
    assert.equal(tc.ring.ringWhile, '!globalVars.eh_briefing_done && !globalVars.lodge_fed');
    assert.equal(sc.skip_brief_popup_if_global, 'lodge_fed_below');
    assert.ok(evaluateActionCondition(tc.ring.ringWhile, { lodge_fed: false, eh_briefing_done: false }), 'non-fed: the call still rings');
    assert.ok(!evaluateActionCondition(tc.ring.ringWhile, { lodge_fed: true, eh_briefing_done: false }));
    assert.ok(!evaluateActionCondition(tc.ring.ringWhile, { lodge_fed: false, eh_briefing_done: true }), 'briefed by texts: no second briefing');
});
