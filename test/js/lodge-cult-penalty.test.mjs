// The cult penalty's lodge data and cutscene (CULT_PENALTY_PLAN final 24435d3fe, §3, §4, §8; CP-D). PQ 7e: the server writes
// lodge_fed (accusation.finaleGlobals, value kind "fed") at the stamp; the old onClose rows, the favour and vouch counts, the
// eh_end_a/b globals and the (a) (b) (c) (f) tests over them are gone. Left: the go-below gating by lodge_fed, (e) (g), the
// cutscene's ink and mapping, and the fed scene's clocks with the real timer dispatcher (the 45 s fallback only when the chat never opened; the backstop never re-emits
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
const goBelow = sc.social.deduction.accusation.onGoBelow;
const SUSPECTS = sc.social.deduction.suspects;
const NAMES = { ded_l_quayle: 'Professor Harriet Quayle', ded_l_menon: 'Ravi Menon', ded_l_oduya: 'Delphine Oduya', ded_l_wrona: 'Tomasz Wrona', ded_l_hargreaves: 'Mei Lin Hargreaves' };
const CULTISTS = ['ded_l_quayle', 'ded_l_oduya'];
const INNOCENTS = ['ded_l_menon', 'ded_l_wrona', 'ded_l_hargreaves'];
const holds = (c, g) => c === undefined || evaluateActionCondition(c, g);

test('(a) lodge_fed is server-written: finaleGlobals names it, the client declares it false and nothing client-side sets it', () => {
    assert.equal(sc.social.deduction.accusation.finaleGlobals.lodge_fed, 'fed');
    assert.equal(sc.globalVariables.lodge_fed, false);
    const clientWrites = [...sc.triggers.flatMap((x) => x.actions), ...Object.values(goBelow.byTier).flat(), ...goBelow.always].filter((x) => x.type === 'set_global').map((x) => x.key);
    assert.ok(!clientWrites.includes('lodge_fed'));
    assert.equal(JSON.stringify(sc).includes('eh_end_'), false, 'the eh_end_a/b favour globals are gone');
});

test('(b) going below: unless fed, exactly one Dagon tier per rite tier; fed reveals no tier, crowd, deep one or stair and fires no Below hint', () => {
    const tiers = ['Low water', 'Waking', 'Risen', 'Stands'];
    assert.deepEqual(Object.keys(goBelow.byTier), tiers);
    for (const fed of [false, true]) {
        const g = { ...sc.globalVariables, lodge_fed: fed, pq_finale_tier: 3, pq_altar_waves: 3, lodge_stair_held: true };
        for (const t of tiers) {
            const shown = goBelow.byTier[t].filter((a) => holds(a.condition, g));
            const revealed = shown.filter((a) => a.type === 'reveal_hostiles').flatMap((a) => a.npcs);
            assert.equal(revealed.length, fed ? 0 : 1, `${t} fed ${fed}`);
            assert.equal(shown.filter((a) => a.type === 'hint').length, fed ? 0 : 1, `${t} fed ${fed} hint`);
        }
        const always = goBelow.always.filter((a) => holds(a.condition, g));
        const crowd = always.filter((a) => a.type === 'reveal_hostiles');
        assert.equal(crowd.length > 0, !fed, `crowd, deep ones and doormen reveal only when not fed (fed ${fed})`);
        assert.ok(always.some((a) => a.type === 'set_global' && a.key === 'lodge_gone_below'), 'going below is always recorded');
    }
});

test('(e) no lodge item heals (the finale has no consumable top-up)', () => {
    const objs = [...(sc.startItemsInInventory || [])];
    for (const room of Object.values(sc.rooms)) for (const o of room.objects || []) objs.push(o, ...(o.contents || []));
    for (const o of objs) assert.equal(consumableHealAmount(o, { inInventory: true }), 0, `${o.id || o.name} (${o.type}) heals`);
    assert.ok(objs.length > 20);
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
    assert.deepEqual(lost.closingCard.lines.map((l) => l.text), ['The rite was finished. Father Dagon took the lodge and everything in it.', 'SAFETYNET has filed it as a blocked storm drain. The council has been asked to check the pumps.']);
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
    assert.deepEqual({ ...lost, title: undefined }, { taskId: 'lodge_rite_lost', title: undefined, type: 'manual', status: 'locked', optional: true, requireServerGlobal: 'lodge_fed', failedWhenGlobal: 'lodge_fed', skipsOnComplete: ['lodge_find_gate', 'lodge_close_gate'], endingCheck: false, scored: false, conclusionCredit: false });
    assert.equal(aim.tasks.find((t) => t.taskId === 'lodge_close_gate').refuseWhenServerGlobal, 'lodge_fed');
    const t = sc.triggers.find((x) => x.id === 't_lodge_fed_lost');
    assert.equal(t.on, 'global_variable_changed:lodge_lost');
    assert.deepEqual(t.where, { value: true });
    assert.deepEqual(t.actions, [{ type: 'complete_task', taskId: 'lodge_rite_lost' }]);
    // lodge_fed is written only by onClose (server-owned); the client writes the scene's own globals
    const clientWrites = [...sc.triggers.flatMap((x) => x.actions), ...sc.timers.flatMap((x) => [...Object.keys(x.setGlobal || {}), ...(x.actions || []).map((a) => a.key)].map((key) => ({ key })))].map((a) => a.key);
    assert.ok(!clientWrites.includes('lodge_fed'));
    for (const k of ['lodge_fed', 'lodge_fed_below', 'lodge_fed_speaks', 'lodge_fed_chat_open', 'lodge_lost']) assert.equal(sc.globalVariables[k], false, k);
});

// Walking back in after a reload replays the scene from the top: not once only, until its last line has set lodge_lost
const FED_REPLAY = { eventPattern: 'room_entered:lodge_undercroft', condition: 'globalVars.lodge_fed === true && globalVars.lodge_fed_speaks === true && globalVars.lodge_lost !== true', delayMs: 3000, cooldown: 0, conversationMode: 'person-chat', targetKnot: 'fed', disableClose: true, endingCheck: false };

test('the fed stage and its scene: not hostile, at dagon_post, revealed on every arrival until the scene has ended; the cutscene mapping is on its own NPC', () => {
    const fed = sc.rooms.lodge_undercroft.npcs.find((n) => n.id === 'ded_l_manifest_fed');
    assert.equal(fed.behavior.hostile, undefined);
    assert.equal(fed.globalVarOnKO, undefined, 'no KO global: the gate stays NOT ARMED');
    assert.deepEqual(fed.position, { x: 10, y: 6 }, 'Dagon\'s post in the middle of the 20x10 undercroft (LODGE_REDRESS_PLAN section 5, T0)');
    assert.deepEqual([fed.spriteSheet, fed.spriteTalk], ['dagon', 'assets/characters/male_hacker_hood_v2_talk.png'], 'the dagon walk sprite; the talk portrait is still the stand-in');
    assert.deepEqual(fed.eventMappings.map(({ _why, ...m }) => m), [{ eventPattern: 'global_variable_changed:lodge_fed_speaks', condition: 'value === true', onceOnly: true, fireOnlyWhenLoaded: true, conversationMode: 'person-chat', targetKnot: 'fed', disableClose: true, endingCheck: false }, FED_REPLAY]);
    const scene = sc.triggers.find((t) => t.id === 't_lodge_fed_scene');
    assert.equal(scene.on, 'room_entered:lodge_undercroft');
    assert.equal(scene.condition, 'globalVars.lodge_fed === true && globalVars.lodge_lost !== true');
    assert.deepEqual(scene.actions.map((a) => a.type), ['lighting_dip', 'reveal_hostiles', 'set_global']);
    assert.deepEqual(scene.actions[2], { type: 'set_global', key: 'lodge_fed_below', value: true, syncSoon: true });
    assert.ok(evaluateActionCondition(scene.condition, { lodge_fed: true, lodge_fed_below: true, lodge_lost: false }), 'a reload cut it short: he rises again');
    assert.ok(!evaluateActionCondition(scene.condition, { lodge_fed: true, lodge_fed_below: true, lodge_lost: true }), 'the scene has ended');
    // the replay row: silent on the first arrival (the 6 s rise opens that one), then on every arrival until the end
    const arrive = (g) => evaluateActionCondition(FED_REPLAY.condition, { lodge_fed: true, lodge_lost: false, ...g });
    assert.ok(!arrive({ lodge_fed_below: true, lodge_fed_speaks: false }));
    assert.ok(arrive({ lodge_fed_speaks: true }) && arrive({ lodge_fed_speaks: true, lodge_fed_chat_open: true }));
    assert.ok(!arrive({ lodge_fed_speaks: true, lodge_lost: true }) && !arrive({ lodge_fed: false, lodge_fed_speaks: true }));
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
test('cutscene ink: over every wronged / handed-in / beaten / missed combination the cause lines are exactly the mistakes, in board order; the handler follows; lodge_lost is set after the last line', () => {
    const ids = ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves'];
    // beaten: revealed by the fight, never handed; handed: revealed by the errand; missed: a cultist never caught
    const STATE = ['none', 'wronged', 'handed', 'beaten', 'missed'];
    let n = 0;
    for (let i = 0; i < 5 ** 5; i++) {
        const st = Object.fromEntries(ids.map((id, k) => [id, STATE[Math.floor(i / 5 ** k) % 5]]));
        const vars = { lodge_fed: true };
        for (const id of ids) { vars[`pq_ded_l_${id}_wronged`] = st[id] === 'wronged'; vars[`pq_ded_l_${id}_revealed`] = st[id] === 'handed' || st[id] === 'beaten'; vars[`pq_ded_l_${id}_handed`] = st[id] === 'handed'; }
        // the server's lost ids: everyone struck, on the altar or never caught
        vars.lodge_lost_ids = ids.filter((id) => ['wronged', 'handed', 'missed'].includes(st[id])).map((id) => `ded_l_${id}`).sort().join(',');
        const { lines, tags } = playFed(vars);
        const want = [];
        for (const s of SUSPECTS) {
            const id = s.replace('ded_l_', '');
            if (st[id] === 'wronged') want.push(`Narrator[none]: ${NAMES[s]}, struck for nothing.`);
            if (st[id] === 'handed') want.push(`Narrator[none]: ${NAMES[s]}, whose errand you ran.`);
            if (st[id] === 'missed') want.push(`Narrator[none]: ${NAMES[s]}, one of the circle, never caught.`);
        }
        const head = want.length ? 'Narrator[none]: Four mistakes are enough to finish the rite. These were yours:' : 'Narrator[none]: The tide came in while the board was still open.';
        assert.deepEqual(lines, ['Father Dagon in full flood: ...every one of you... mine...', head, ...want, "Handler: It's fed. That's it, then. Get out before the sea comes up those stairs."], JSON.stringify(st));
        // the first line opens the chat (the 45 s fallback stands down); lodge_lost and the exit come on the tags-only step after the last line
        assert.ok(tags.includes('0:set_global:lodge_fed_chat_open:true'), tags.join(' | '));
        assert.deepEqual(tags.filter((t) => /lodge_lost|exit_conversation/.test(t)), ['end:set_global:lodge_lost:true', 'end:exit_conversation']);
        n++;
    }
    assert.equal(n, 3125);
    // not fed: the cause lines stay hidden, whatever the member states
    const quiet = playFed({ lodge_fed: false, pq_ded_l_quayle_wronged: true, pq_ded_l_menon_revealed: true, pq_ded_l_menon_handed: true, lodge_lost_ids: 'ded_l_oduya' });
    assert.equal(quiet.lines.filter((l) => /struck for nothing|whose errand you ran|never caught/.test(l)).length, 0);
    // the speakers resolve to display names in the scenario (the validator's speaker check, by hand)
    const names = new Set(Object.values(sc.rooms).flatMap((r) => r.npcs || []).map((x) => x.displayName));
    for (const sp of ['Father Dagon in full flood', 'Handler']) assert.ok(names.has(sp), sp);
});

// MCI F1: the mistakes-cost narrator beats are their own parity (lodge-mci-f1.test.mjs), not part of the cult penalty set
const MCI_BEAT = /Narrator: (They would tell you nothing more tonight|Word had got round|They had stopped helping you|A small kindness|You'd pushed too hard|You'd been seen at their things|That was only what you'd been told|What you'd been told didn't match|It worked, but it cost you)/;
// Priya round 1: Quayle's "step still open" line names her own open step (the helpdesk reset), so it is per-suspect like the clue lines
const OPEN_STEP = /step is still open/;
// The favour rule is said once, from lodge_favours_shared.ink, so no guest's ink names anyone as "one of them".
// Oduya and Wrona also state a plain fact about what their job leaves open. Matched exactly.
const NAMED_STAKE = /Narrator: If (Quayle|Menon|Oduya|Wrona|Hargreaves)('s| is) one of them/;
const FAV_COST = {
    oduya: 'Narrator: With the alarm silenced, nobody will hear the water coming.',
    wrona: 'Narrator: With the storm bar off, anyone can open the sea door.',
};
// Favours v4: the narration when an innocent's own favour is wound up after the hand-in (approved words, WORDS_V4).
// Not penalty lines. Hargreaves's wind-up is spoken, so has none. Matched exactly, so a new or changed line still fails.
const FAV_WIND_UP = {
    quayle: 'Narrator: She takes her recorder back and deletes the recording while you watch.',
    menon: 'Narrator: He zooms in on the photo, goes quiet, and puts his phone away.',
    oduya: 'Narrator: She goes to the panel by the hall window and switches the alarm back on. #set_global:lodge_fav_alarm_off:false',
    wrona: "Narrator: He's gone a minute. When he comes back, the sea door is barred. #set_global:lodge_fav_door_open:false",
};
test('suspect parity: the cult penalty\'s shared lines are identical across the five inks apart from names and pronouns', () => {
    const FIRST = { quayle: 'Harriet', menon: 'Ravi', oduya: 'Delphine', wrona: 'Tomasz', hargreaves: 'Mei Lin' };
    const ITEM = { quayle: /\bcane\b/g, menon: /\bcable\b/g, oduya: /\bumbrella\b/g, wrona: /\b(tobacco tin|tin)\b/g, hargreaves: /\bnotebook\b/g };
    const norm = (s, id) => s.split(NAMES[`ded_l_${id}`]).join('<Name>').split(FIRST[id]).join('<First>').replace(ITEM[id], '<item>').replace(/\b(her|him|she|he|his|She|He|His|Her|Him)\b/g, '<p>');
    // every shared Narrator line, asides included; only the per-suspect clue and trust-reason lines differ
    // the signature-trick knots (Quayle, Hargreaves) are per-suspect and have their own fixtures
    // the ask-about knots (after the marker) have their own parity pin in lodge-ask-about.test.mjs
    const rawLines = (id) => readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${id}.ink`), 'utf8').split('// ---- Ask-about')[0].replace(/^=== \w+_show_grant ===\n[\s\S]*?(?=^===)/gm, '').replace(/^=== \w+_trick\w* ===\n[\s\S]*?(?=^===)/gm, '').split('\n')
        .filter((l) => /^\s*Narrator: /.test(l) && !/#grant_fact|#verdict:trust|#quest:|#set_global:pq_ded_l_|Give [A-Z]|in the circle, this helps the rite/.test(l) && !MCI_BEAT.test(l) && !OPEN_STEP.test(l)).map((l) => l.trim());
    const lines = (id) => rawLines(id).filter((l) => l !== FAV_COST[id] && l !== FAV_WIND_UP[id]).map((l) => norm(l, id));
    for (const id of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
        assert.equal(rawLines(id).filter((l) => NAMED_STAKE.test(l)).length, 0, `${id}: no named favour stake line`);
        assert.equal(rawLines(id).filter((l) => l === FAV_COST[id]).length, FAV_COST[id] ? 1 : 0, `${id}: favour cost line`);
        assert.equal(rawLines(id).filter((l) => l === FAV_WIND_UP[id]).length, FAV_WIND_UP[id] ? 1 : 0, `${id}: favour wind-up line`);
    }
    // pronouns are the one thing norm() erases: him for Menon and Wrona, her for the other three
    const MALE = new Set(['menon', 'wrona']);
    for (const id of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
        const bad = MALE.has(id) ? /\b(she|her|hers|She|Her)\b/ : /\b(he|him|his|He|Him|His)\b/;
        assert.ok(!bad.test(rawLines(id).join('\n')), `${id}: wrong-gender pronoun in a shared line`);
    }
    const base = lines('quayle');
    assert.ok(base.length >= 1, 'there are shared narrator lines to compare');
    assert.ok(!base.some((l) => /A warning, before you handed it over/.test(l)), 'the favour warning went with the favours (PQ 7e)');
    for (const id of ['menon', 'oduya', 'wrona', 'hargreaves']) assert.deepEqual(lines(id), base, id);
    for (const id of ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves']) {
        assert.ok(!/lodge_favour_warned/.test(readFileSync(join(root, `scenarios/eh_lodge/ink/ded_l_${id}.ink`), 'utf8')), id);
    }
});

test('the brief, the gauge and the handler say what the penalty is before the choice', () => {
    for (const t of [sc.scenario_brief, sc.social.deduction.stakes.briefText]) {
        // PQ 7b R1 M4: the stakes describe the personal-quest case (help, fight, name an innocent), not the old vouch rule.
        assert.match(t, /Name an innocent and the tide comes in sooner\./);
        assert.match(t, /Help a member with their errand and their file fills in, but if they're in on it, you have helped them\./);
    }
    assert.equal(sc.doom.description, 'Knocking out the wrong person, and helping anyone who\'s in on it, bring the tide in. Helping the honest and beating the guilty push it back. It also creeps up on its own as time passes, 0.6 ft at most. The higher it is when you go below, the harder it goes for you down there.');
    // the stated most is the drift's own cap, (until - start) levels in feet
    assert.equal(((sc.doom.drift.until - sc.doom.start) * sc.doom.display.scale).toFixed(1), '0.6');
    assert.deepEqual(sc.doom.thresholds.map((t) => t.label), ['Wave: trouble on the stairs', 'Eye: a harder fight below', 'Skull: too late, it begins']);
    // The tide panel and the casebook's signs can be read before the second call, which is the first to
    // speak of a rite, so none of these may.
    const early = [sc.doom.description, ...sc.doom.thresholds.map((t) => t.label),
        ...Object.values(sc.social.deduction.clues).flatMap((c) => [c.label, c.clause])];
    for (const line of early.filter(Boolean)) assert.doesNotMatch(line, /\b(rite|circle|cult\w*|dagon|robes?)\b/i, line);
    const handler = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.ink'), 'utf8');
    // The gauge line is said once in the handler, in tide_how (the hub's "How does the tide work?")
    assert.equal(handler.split('Your tide gauge: the wave means robed members on the stair, the eye means Dagon is awake below, the skull means the rite has started.').length - 1, 1, 'said once, in tide_how');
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
const dispSrc = readFileSync(join(js, 'ui/scenario-timer-dispatcher.js'), 'utf8').split("'../systems/apply-actions.js'").join(`'${applyUrl}'`)
  .split("'../utils/parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`);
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
    assert.deepEqual(timer('lodge_fed_rise_t'), { id: 'lodge_fed_rise_t', startOnGlobal: 'lodge_fed_below', delayMs: 6000, condition: 'globalVars.lodge_fed_resumed !== true', setGlobal: { lodge_fed_speaks: true } });
    // LODGE_REDRESS_PLAN section 5 (T0): the fallback is cancelled by the chat-open marker; the backstop runs from it (120 s is the placeholder until S0e sizes it) and is cancelled by lodge_lost
    assert.deepEqual(timer('lodge_fed_end_t'), { id: 'lodge_fed_end_t', startOnGlobal: 'lodge_fed_below', delayMs: 45000, cancelOnGlobal: 'lodge_fed_chat_open', condition: 'globalVars.lodge_fed_chat_open !== true && globalVars.lodge_fed_resumed !== true', setGlobal: { lodge_lost: true } });
    assert.deepEqual(timer('lodge_fed_backstop_t'), { id: 'lodge_fed_backstop_t', startOnGlobal: 'lodge_fed_chat_open', delayMs: 120000, cancelOnGlobal: 'lodge_lost', condition: 'globalVars.lodge_lost !== true && globalVars.lodge_fed_resumed !== true', setGlobal: { lodge_lost: true } });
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

// After a reload the player is back in the vestry. game_loaded sets lodge_fed_resumed (lodge-last-bell.test.mjs has that row).
for (const [name, savedTimers, globals] of [
    ['mid-chat (20 s in)', { elapsedMs: 20000, fired: ['lodge_fed_rise_t'], cancelled: ['lodge_fed_end_t'], started: { lodge_fed_backstop_t: 14000 } }, { lodge_fed_speaks: true, lodge_fed_chat_open: true }],
    ['before the chat opened (10 s in)', { elapsedMs: 10000, fired: ['lodge_fed_rise_t'], cancelled: [], started: { lodge_fed_end_t: 10000 } }, { lodge_fed_speaks: true }],
]) {
    test(`fed clocks: a reload ${name} leaves the evening open for the replay; a player who never goes back gets LOST once, by the 180 s fallback`, () => {
        const w = world({ chatOpens: false, saved: savedTimers, globals: { lodge_fed_below: true, ...globals } });
        w.set('lodge_fed_resumed', true);
        w.run(178000);
        assert.equal(w.log.lostSeen, 0, 'neither the 45 s nor the 120 s clock cuts the replay off');
        w.run(200000);
        assert.ok(w.log.lostAt >= 179000 && w.log.lostAt < 182000, `LOST at ${w.log.lostAt}`);
        assert.deepEqual([w.log.lostSeen, w.log.task, w.log.music], [1, 1, 1]);
    });
}

test('fed clocks: after a reload the replayed chat ends LOST by its own last line, and no clock sets it again', () => {
    const w = world({ chatOpens: false, saved: { elapsedMs: 20000, fired: ['lodge_fed_rise_t'], cancelled: ['lodge_fed_end_t'], started: { lodge_fed_backstop_t: 14000 } }, globals: { lodge_fed_below: true, lodge_fed_speaks: true, lodge_fed_chat_open: true } });
    w.set('lodge_fed_resumed', true);
    w.run(60000);
    w.set('lodge_lost', true);
    w.run(400000);
    assert.deepEqual([w.log.lostSeen, w.log.task, w.log.music], [1, 1, 1]);
});

test('fed clocks: a reload before the rise leaves the scene for the walk back in, not for the vestry', () => {
    const w = world({ chatOpens: false, saved: { elapsedMs: 3000, fired: [], cancelled: [], started: { lodge_fed_rise_t: 0, lodge_fed_end_t: 0 } }, globals: { lodge_fed_below: true } });
    w.set('lodge_fed_resumed', true);
    w.run(60000);
    assert.equal(w.g.lodge_fed_speaks, false, 'the spent timer does not speak in the vestry');
    assert.equal(w.log.lostSeen, 0);
    const handler = Object.values(sc.rooms).flatMap((r) => r.npcs || []).find((n) => n.id === 'ded_l_handler');
    const row = handler.eventMappings.find((m) => m.eventPattern === 'room_entered:lodge_undercroft' && m.setGlobal?.lodge_fed_speaks === true);
    assert.deepEqual([row.eventPattern, row.delayMs, row.cooldown, row.setGlobal], ['room_entered:lodge_undercroft', 6000, 0, { lodge_fed_speaks: true }]);
    assert.ok(!row.onceOnly, 'a second reload in those 6 s gets the same walk back in');
    const on = (g) => evaluateActionCondition(row.condition, { lodge_fed_resumed: true, lodge_fed_speaks: false, lodge_lost: false, ...g });
    assert.ok(on({}));
    assert.ok(!on({ lodge_fed_resumed: false }), 'an unbroken evening keeps its own timer');
    assert.ok(!on({ lodge_fed_speaks: true }), 'later reloads use the replay row');
    assert.ok(!on({ lodge_lost: true }));
});

test('fed scene: the Handler has a talking portrait for the last line', () => {
    const handler = Object.values(sc.rooms).flatMap((r) => r.npcs || []).find((n) => n.id === 'ded_l_handler');
    for (const k of ['spriteTalk', 'spriteVisemes']) assert.ok(readFileSync(join(root, 'public/break_escape', handler[k])).length > 0, k);
});

test('fed scene: no briefing call rings (the in-person opening replaced it), and the Mission Brief popup is off once lodge_fed_below is', () => {
    const npcs = Object.values(sc.rooms).flatMap((r) => r.npcs || []);
    // In-person opening (27 Dec): the handler briefs in person once (skipIfGlobal), so a fed game never hears a brief again
    assert.equal(npcs.find((n) => n.id === 'ded_l_handler').timedConversation, undefined, 'the phone brief no longer rings');
    assert.equal(npcs.find((n) => n.id === 'ded_l_opening_handler').timedConversation.skipIfGlobal, 'ded_l_opening_done');
    assert.equal(sc.skip_brief_popup_if_global, 'lodge_fed_below');
});
