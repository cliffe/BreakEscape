// m03 direct build, review round 1 fixes: the mapping-order fingerprint (append-only lists), A10 (the office
// aim opens when the confrontation is ready), A12 (HaX's report order by approach), A13 (the KO card line),
// A14 (the Zero Day name is offered only once heard), A18 (the reception hide ignores a night knock-out),
// and the M1/M6 Ffion lines. Mappings run through NPCManager's real path, ink through the compiled json.
// Run with: node test/js/m03-direct-build-r1.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const sys = join(root, 'public/break_escape/js/systems');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const inkDir = join(root, 'scenarios/m03_ghost_in_the_machine/ink');
const dir = mkdtempSync(join(tmpdir(), 'm03-r1-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(sys, '../utils/parse-literal.js')).href}'`));

globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m03_ghost_in_the_machine/scenario.json.erb'))
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const scenario = JSON.parse(r.stdout.trim().split('\n').pop());
const NPCS = Object.fromEntries(Object.values(scenario.rooms).flatMap(rm => rm.npcs || []).map(n => [n.id, n]));

function makeDispatcher() {
    const l = new Map();
    return {
        on(n, cb) { l.set(n, [...(l.get(n) || []), cb]); },
        off(n, cb) { l.set(n, (l.get(n) || []).filter(f => f !== cb)); },
        emit(n, d) { (l.get(n) || []).slice().forEach(cb => cb(d)); }
    };
}
function setup(ownerId, globals = {}) {
    window.gameState.globalVariables = { ...globals };
    window.eventDispatcher = null;
    window.npcConversationStateManager = null;
    const hidden = [];
    window.npcBehaviorManager = { setNPCVisible: (id, v) => hidden.push([id, v]) };
    const m = new NPCManager(makeDispatcher(), null);
    const owner = NPCS[ownerId];
    m.npcs.set(owner.id, { id: owner.id, npcType: 'person' });
    m._setupEventMappings(owner.id, owner.eventMappings);
    const emit = async (ev, data) => { m.eventDispatcher.emit(ev, data); await new Promise(res => setImmediate(res)); };
    return { m, emit, hidden, g: () => window.gameState.globalVariables };
}
const quiet = console.log;
test.before(() => { console.log = () => {}; });
test.after(() => { console.log = quiet; });

function story(file) {
    const s = new inkjs.Story(readFileSync(join(inkDir, file), 'utf8'));
    try { s.BindExternalFunction('player_name', () => 'Agent'); } catch (e) { /* no such external in this file */ }
    return s;
}
function run(file, vars, path) {
    const s = story(file);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    if (path) s.ChoosePathString(path);
    const lines = [];
    while (s.canContinue) lines.push(s.Continue().trim());
    return { lines, text: lines.join('\n'), choices: s.currentChoices.map(c => c.text) };
}

// ---- Append order. The server keys once-only records by mapping index, so every list is pinned as a
// prefix; later appends go after the pinned run and need no change here. A fingerprint is the event, the
// target knot, the setGlobal keys and whether it speaks, never the text or the condition.
const fingerprint = m => [m.eventPattern, m.targetKnot || '', Object.keys(m.setGlobal || {}).join('+'),
    m.bark ? 'bark' : m.sendTimedMessage ? 'msg' : m.setVisible !== undefined ? 'vis' : m.unlockAim ? 'aim' : '-'].join(' | ');
const PINNED = {
    ffion_rees: [
        "card_cloned |  | reception_badge_cloned | -",
        "room_entered:reception_lobby |  |  | bark",
        "conversation_closed:ffion_rees |  |  | vis",
        "room_entered:reception_lobby |  |  | vis",
        "global_variable_changed:clone_call_done |  |  | vis",
        "room_entered:reception_lobby |  |  | vis",
        "npc_ko:ffion_rees |  | receptionist_ko_day | -",
    ],
    zainab_hussain: [
        "objective_task_completed:clone_rfid_card |  |  | vis",
        "global_variable_changed:mission_phase |  |  | vis",
        "global_variable_changed:clone_call_done |  |  | vis",
        "room_entered:reception_lobby |  |  | vis",
        "room_entered:main_hallway |  |  | vis",
        "room_entered:reception_lobby |  |  | -",
        "npc_use_started:reception_coffee |  |  | -",
        "npc_caught_at_post:zainab_hussain |  |  | bark",
    ],
    yusuf_demir: [
        "objective_task_completed:clone_rfid_card |  |  | vis",
        "global_variable_changed:mission_phase |  |  | vis",
        "global_variable_changed:clone_call_done |  |  | vis",
        "room_entered:reception_lobby |  |  | vis",
        "room_entered:main_hallway |  |  | vis",
        "conversation_closed:ffion_rees |  |  | -",
        "npc_use_started:hallway_cooler |  |  | -",
        "npc_ko:ffion_rees |  |  | bark",
    ],
    agent_0x99: [
        "global_variable_changed:cloner_explained |  | staff_badge_task_shown | -",
        "door_unlock_attempt |  | conference_reader_tried+staff_badge_task_shown | msg",
        "room_entered:executive_wing_hallway |  | lockpicking_guide_offered+exec_wing_entered+wing_warning_sent | msg",
        "room_entered:server_room |  | netexploit_guide_offered | msg",
        "card_cloned |  | victoria_card_cloned | -",
        "card_emulated |  |  | msg",
        "global_variable_changed:reception_badge_cloned |  |  | msg",
        "npc_ko:ffion_rees |  |  | msg",
        "npc_ko:ffion_rees |  |  | msg",
        "objective_task_completed:clone_rfid_card |  | mission_phase | -",
        "global_variable_changed:clone_call_done |  |  | aim",
        "global_variable_changed:victoria_card_cloned |  |  | msg",
        "global_variable_changed:transaction_log_read |  |  | -",
        "global_variable_changed:directive_decoded |  |  | -",
        "conversation_closed:night_transition |  |  | msg",
        "item_picked_up:workstation |  | cyberchef_guide_offered | msg",
        "global_variable_changed:draft_seen |  | pc_call_done | msg",
        "global_variable_changed:roster_seen |  | pc_call_done | msg",
        "objective_task_completed:lore_fragment_1 |  | lore_history_found | -",
        "objective_task_completed:lore_fragment_2 |  | lore_catalogue_found | -",
        "global_variable_changed:catalogue_seen |  |  | msg",
        "objective_task_completed:lore_fragment_3 |  | lore_directive_found | msg",
        "objective_task_completed:submit_network_scan_flag |  | flag_scan_submitted | msg",
        "objective_task_completed:submit_ftp_flag |  | flag_ftp_submitted | msg",
        "objective_task_completed:submit_ftp_flag |  | flag_ftp_submitted | msg",
        "objective_task_completed:submit_http_flag |  | flag_http_submitted | msg",
        "objective_task_completed:submit_distcc_flag |  | flag_distcc_submitted | msg",
        "global_variable_changed:flag_distcc_submitted | m2_revelation_call | revelation_ring_offered | -",
        "game_loaded | m2_revelation_call | revelation_ring_offered | -",
        "global_variable_changed:flag_scan_submitted |  | night_confrontation_ready | -",
        "global_variable_changed:flag_ftp_submitted |  | night_confrontation_ready | -",
        "global_variable_changed:flag_http_submitted |  | night_confrontation_ready | -",
        "global_variable_changed:flag_distcc_submitted |  | night_confrontation_ready | -",
        "global_variable_changed:night_confrontation_ready |  | danny_pointer_sent | msg",
        "global_variable_changed:night_confrontation_ready |  |  | msg",
        "npc_ko:victoria_sterling |  | victoria_ko+victoria_fate | -",
        "npc_ko:victoria_sterling |  |  | -",
        "npc_ko:victoria_sterling | on_victoria_ko_card |  | -",
        "npc_ko:victoria_sterling |  |  | msg",
        "global_variable_changed:night_confrontation_ready |  |  | msg",
        "global_variable_changed:night_confrontation_ready |  |  | msg",
        "global_variable_changed:revelation_heard |  | danny_pointer_sent | msg",
        "global_variable_changed:revelation_heard |  |  | msg",
        "global_variable_changed:revelation_heard |  |  | msg",
        "global_variable_changed:revelation_heard |  |  | msg",
        "npc_ko:danny_foster |  | danny_fate | -",
        "room_entered:reception_lobby |  |  | -",
        "room_entered:main_hallway |  |  | -",
        "room_entered:conference_room_01 |  |  | -",
        "room_entered:server_room |  |  | -",
        "room_entered:executive_wing_hallway |  |  | -",
        "room_entered:executive_office |  |  | -",
        "room_entered:danny_office |  |  | -",
        "global_variable_changed:whiteboard_decoded |  |  | -",
        "global_variable_changed:roster_decoded |  |  | -",
        "global_variable_changed:usb_seen |  |  | -",
        "npc_attacked:zainab_hussain |  | zainab_attacked+wh_staff_attacked+wh_staff_upset | -",
        "npc_attacked:yusuf_demir |  | yusuf_attacked+wh_staff_attacked+wh_staff_upset | -",
        "global_variable_changed:zainab_ko |  | wh_staff_upset | -",
        "global_variable_changed:yusuf_ko |  | wh_staff_upset | -",
        "npc_ko:ffion_rees |  | wh_staff_upset | -",
        "npc_ko:ffion_rees |  | wh_staff_witnessed | msg",
        "npc_ko:ffion_rees |  | wh_staff_witnessed | msg",
        "global_variable_changed:wh_staff_attacked |  |  | msg",
        "item_picked_up:keycard |  | relay_card_received | -",
        "objective_task_completed:submit_http_flag |  | flag_http_submitted | msg",
        "room_entered:executive_wing_hallway |  | lockpicking_guide_offered+exec_wing_entered | msg",
    ],
    closing_debrief: [
        "objective_task_completed:clone_reception_badge |  |  | -",
        "global_variable_changed:reception_badge_cloned |  |  | -",
        "global_variable_changed:revelation_heard |  |  | -",
        "global_variable_changed:night_confrontation_ready |  |  | -",
        "conversation_closed:victoria_sterling |  | victoria_choice_made | -",
        "room_entered:executive_wing_hallway |  | exec_wing_night+night_explored | aim",
        "global_variable_changed:clone_call_done |  | exec_wing_night | aim",
        "room_entered:server_room |  | night_explored | aim",
        "npc_hostile_state_changed |  | guard_attacking | -",
        "game_loaded |  | guard_attacking | -",
        "npc_hostile_state_changed |  | guard_attacking | -",
        "npc_hostile_state_changed |  | terry_fight_reset | -",
        "room_entered:executive_office |  | exec_office_entered | -",
        "global_variable_changed:victoria_choice_made | start |  | -",
    ],
    night_transition: [
        "room_entered:main_hallway | start |  | -",
        "conversation_closed:night_transition |  | clone_call_done | -",
        "room_entered:reception_lobby |  | victoria_choice_made | -",
        "room_entered:reception_lobby |  | victoria_choice_made | -",
        "room_entered:main_hallway |  | victoria_choice_made | -",
        "room_entered:main_hallway |  | victoria_choice_made | -",
        "room_entered:conference_room_01 |  | victoria_choice_made | -",
        "room_entered:conference_room_01 |  | victoria_choice_made | -",
        "room_entered:server_room |  | victoria_choice_made | -",
        "room_entered:server_room |  | victoria_choice_made | -",
        "room_entered:executive_wing_hallway |  | victoria_choice_made | -",
        "room_entered:executive_wing_hallway |  | victoria_choice_made | -",
        "room_entered:executive_office |  | victoria_choice_made | -",
        "room_entered:executive_office |  | victoria_choice_made | -",
        "room_entered:danny_office |  | victoria_choice_made | -",
        "room_entered:danny_office |  | victoria_choice_made | -",
        "global_variable_changed:night_confrontation_ready |  | moral_choices_ready | aim",
    ],
    victoria_sterling: [
        "global_variable_changed:victoria_choice_made |  |  | vis",
        "room_entered:conference_room_01 |  |  | vis",
    ],
    terry_mott: [
        "player_spotted:terry_mott | on_sighted |  | -",
        "lockpick_used_in_view | on_lockpick_detected |  | -",
    ],
    danny_foster: [
        "room_entered:danny_office |  |  | vis",
    ],
};
test('append order: every m03 mapping list starts with its pinned run', () => {
    for (const [id, run_] of Object.entries(PINNED)) {
        const got = NPCS[id].eventMappings.slice(0, run_.length).map(fingerprint);
        assert.deepEqual(got, run_, `${id}: a mapping was inserted, removed or swapped inside the pinned run`);
    }
});

// ---- M1: Settle Accounts opens only after the revelation call and the fourth flag.
test('M1: night_confrontation_ready opens Settle Accounts only after the revelation call', async () => {
    const t = setup('night_transition', { revelation_heard: true });
    await t.emit('global_variable_changed:night_confrontation_ready', { name: 'night_confrontation_ready', value: true });
    assert.equal(t.g().moral_choices_ready, true);
    assert.notEqual(t.g().exec_wing_night, true);
});
test('M1: last flag alone does not open Settle Accounts or the office aim', async () => {
    const t = setup('night_transition', {});
    await t.emit('global_variable_changed:night_confrontation_ready', { name: 'night_confrontation_ready', value: true });
    assert.notEqual(t.g().moral_choices_ready, true);
    assert.notEqual(t.g().exec_wing_night, true);
});
test('M1: not after the debrief, and not on a false value', async () => {
    const t = setup('night_transition', { debrief_played: true, revelation_heard: true });
    await t.emit('global_variable_changed:night_confrontation_ready', { name: 'night_confrontation_ready', value: true });
    assert.notEqual(t.g().moral_choices_ready, true);
    const u = setup('night_transition', { revelation_heard: true });
    await u.emit('global_variable_changed:night_confrontation_ready', { name: 'night_confrontation_ready', value: false });
    assert.notEqual(u.g().moral_choices_ready, true);
});

// ---- A18: day knock-out hides her at night; a night knock-out does not.
test('A18: knocked out by day, she is hidden when the night turn lands and on re-entry', async () => {
    const t = setup('ffion_rees', { clone_call_done: false });
    await t.emit('npc_ko:ffion_rees', {});
    t.g().receptionist_ko = true;
    assert.equal(t.g().receptionist_ko_day, true);
    t.g().clone_call_done = true;
    await t.emit('global_variable_changed:clone_call_done', { name: 'clone_call_done', value: true });
    assert.ok(t.hidden.some(([id, v]) => id === 'ffion_rees' && v === false), 'hidden at the night turn');
    t.hidden.length = 0;
    await t.emit('room_entered:reception_lobby', {});
    assert.ok(t.hidden.some(([id, v]) => id === 'ffion_rees' && v === false), 'hidden on re-entry');
});
test('A18: knocked out at night, she is not hidden on re-entry', async () => {
    const t = setup('ffion_rees', { clone_call_done: true, mission_phase: 'act2_infiltration' });
    await t.emit('npc_ko:ffion_rees', {});
    t.g().receptionist_ko = true;
    assert.notEqual(t.g().receptionist_ko_day, true);
    await t.emit('room_entered:reception_lobby', {});
    assert.equal(t.hidden.length, 0, 'a night KO stays on the floor');
});
test('A18: the new global is declared and the new mapping is last on her list', () => {
    assert.equal(scenario.globalVariables.receptionist_ko_day, false);
    const list = NPCS.ffion_rees.eventMappings;
    assert.equal(list.length, 8); // friction pass appended list[7] (door_unlocked fallback for clone_reception_badge)
    assert.equal(list[6].eventPattern, 'npc_ko:ffion_rees');
    assert.equal(list[6].setGlobal.receptionist_ko_day, true);
    assert.ok(!/receptionist_ko_day/.test(list[6].condition), 'does not test the flag it sets');
});

// ---- A12: the paper-trail nudge comes before or after the flags report by approach, never both.
const REPORT = { clone_call_done: true, night_confrontation_ready: false };
const NUDGE = "Sterling's office hasn't been searched yet";
const NOTHING = 'Nothing in from their network yet';
test('A12: cautious hears the paper nudge first, once', () => {
    const t = run('m03_phone_agent0x99.json', { ...REPORT, player_approach: 'cautious' }, 'report_progress').text;
    assert.ok(t.includes(NUDGE) && t.includes(NOTHING));
    assert.ok(t.indexOf(NUDGE) < t.indexOf(NOTHING));
    assert.equal(t.split(NUDGE).length - 1, 1);
});
test('A12: other approaches, and an unset one, hear it after the flags, once', () => {
    for (const approach of ['aggressive', 'diplomatic', '']) {
        const t = run('m03_phone_agent0x99.json', { ...REPORT, player_approach: approach }, 'report_progress').text;
        assert.ok(t.indexOf(NOTHING) < t.indexOf(NUDGE), approach || 'unset');
        assert.equal(t.split(NUDGE).length - 1, 1, approach || 'unset');
    }
});

// ---- A13 / M4 / M2: HaX on a knocked-out Sterling, and the directive check.
test('A13: the KO line says the card came off, and does not say she is wearing it', () => {
    const t = run('m03_phone_agent0x99.json', {}, 'on_victoria_ko_card').text;
    assert.ok(t.includes('Her card came off when she went down. Pick it up.'));
    assert.ok(!/wearing|clone it while/.test(t));
    assert.ok(!t.includes('There\'s a spare in your kit'));
});
test('R3 m1: the directive labels test the timing only the decoded text gives', () => {
    const hidden = run('m03_phone_agent0x99.json', {}, 'directive_answer_choices');
    assert.equal(hidden.choices.filter(c => !/read yet/.test(c)).length, 0, 'answers stay hidden until a CyberChef read');
    const s = run('m03_phone_agent0x99.json', { directive_read: true }, 'directive_answer_choices');
    const labels = s.choices.filter(c => !/read yet/.test(c));
    assert.equal(labels.length, 3);
    assert.equal(labels.filter(c => /within weeks/.test(c)).length, 1, 'exactly one label says within weeks');
    assert.ok(!labels.some(c => /hospital|generator|Zero Day|Critical Mass/i.test(c)), 'no label names hospitals or the roles');
    // the right label sets directive_decoded, the others set the guess flag
    const pick = (needle) => {
        const st = story('m03_phone_agent0x99.json');
        st.variablesState.directive_read = true;
        st.ChoosePathString('directive_answer_choices');
        while (st.canContinue) st.Continue();
        st.ChooseChoiceIndex(st.currentChoices.findIndex(c => c.text.includes(needle)));
        while (st.canContinue) st.Continue();
        return st.variablesState;
    };
    assert.equal(pick('within weeks').directive_decoded, true);
    assert.equal(pick('next year').directive_guessed, true);
    assert.equal(pick('on hold').directive_guessed, true);
});

// ---- A14 / M6: the name Zero Day is offered only after Ffion has said it.
const HUB = { night_confrontation_ready: false, recruitment_discussed: true, victoria_influence: 30 };
test('A14/M6: Sterling\'s hub offers the Zero Day question only when the name was heard', () => {
    const heard = run('m03_npc_victoria.json', { ...HUB, ffion_said_zero_day: true }, 'hub').choices;
    const unheard = run('m03_npc_victoria.json', { ...HUB, ffion_said_zero_day: false }, 'hub').choices;
    assert.ok(heard.includes('What is Zero Day actually for?'), 'name heard: named question');
    assert.ok(!heard.some(c => c.startsWith("What is the training network")), 'name heard: no twin');
    assert.ok(!unheard.includes('What is Zero Day actually for?'), 'name unheard: no named question');
    assert.ok(unheard.some(c => c.startsWith("What is the training network")), 'name unheard: the twin');
});
test('A14: the first-impression Zero Day choice is hidden until the name is heard', () => {
    const heard = run('m03_npc_victoria.json', { ffion_said_zero_day: true }, 'first_impression').choices;
    const unheard = run('m03_npc_victoria.json', { ffion_said_zero_day: false }, 'first_impression').choices;
    assert.ok(heard.some(c => c.includes('training programmes')));
    assert.ok(!unheard.some(c => c.includes('training programmes')));
});
test("M6/m3: company_overview names Zero Day and offers its training question, through the real route", () => {
    const s = story('m03_npc_ffion_rees.json');
    s.variablesState.mission_phase = '';
    s.ChoosePathString('badge_process');
    while (s.canContinue) s.Continue();
    s.ChooseChoiceIndex(s.currentChoices.findIndex(c => c.text.startsWith('Before I go in')));
    const lines = [];
    while (s.canContinue) lines.push(s.Continue().trim());
    assert.ok(lines.join('\n').includes('Ms. Sterling calls it Zero Day'));
    assert.ok(s.currentChoices.some(c => c.text.includes('Zero Day offer')));
});

// ---- M1: the phone call comes as she is left, and she owns up to it once.
test('M1: signing in no longer puts her on the phone before her directions', () => {
    const s = story('m03_npc_ffion_rees.json');
    s.variablesState.mission_phase = '';
    s.ChoosePathString('badge_process');
    while (s.canContinue) s.Continue();
    const sign = s.currentChoices.findIndex(c => c.text === 'Where do I sign?');
    s.ChooseChoiceIndex(sign);
    const lines = [];
    while (s.canContinue) lines.push(s.Continue().trim());
    const text = lines.join('\n');
    assert.ok(!text.includes('desk phone starts ringing'), 'no call yet');
    assert.ok(text.includes("I'll buzz you in"));
    const leave = s.currentChoices.findIndex(c => c.text.startsWith('I should head to the conference room'));
    s.ChooseChoiceIndex(leave);
    const out = [];
    while (s.canContinue) out.push(s.Continue().trim());
    const o = out.join('\n');
    assert.ok(o.indexOf('Go on, then') < o.indexOf('desk phone starts ringing'), 'the call comes as the player leaves');
});
// Drives the real path: sign in, leave, save the story state, restore it into a fresh story, and re-enter the hub as a reopen does.
function reopenAfterSignIn(route) {
    const s = story('m03_npc_ffion_rees.json');
    s.variablesState.mission_phase = '';
    s.ChoosePathString('badge_process');
    while (s.canContinue) s.Continue();
    for (const label of route) {
        const i = s.currentChoices.findIndex(c => c.text.startsWith(label));
        assert.ok(i >= 0, label);
        s.ChooseChoiceIndex(i);
        while (s.canContinue) s.Continue();
    }
    const saved = s.state.toJson();
    return { s, saved };
}
function visit(saved, globals) {
    // returns the lines of one reopen (hub entry) and the new saved state
    const r = story('m03_npc_ffion_rees.json');
    r.state.LoadJson(saved);
    for (const [k, v] of Object.entries(globals)) r.variablesState[k] = v;
    r.ChoosePathString('hub');
    const lines = [];
    while (r.canContinue) lines.push(r.Continue().trim());
    return { text: lines.join('\n'), choices: r.currentChoices.map(c => c.text), saved: r.state.toJson(), r };
}
const LINE = "I can't get you through";
const ROUTES = [
    ['Where do I sign?', 'I should head to the conference room'],
    ['I\'ll just sign and go through'],
];
test('M1/R3 m4: back at a locked reader, she owns up to the call once (sign in, leave, save, restore, re-enter)', () => {
    for (const route of ROUTES) {
        const { s, saved } = reopenAfterSignIn(route);
        // the leave choice must have cleared hub_quiet by the time the hub ran
        assert.equal(s.variablesState.badge_received, true, route.join('>'));
        const globals = { conference_reader_tried: true, reception_badge_cloned: false };
        const first = visit(saved, globals);
        assert.ok(first.text.includes(LINE), `${route.join('>')}: line on first return`);
        assert.ok(first.choices.some(c => c.startsWith('Lean in and let the cloner')));
        // leave again and come back: once only
        const second = visit(first.saved, globals);
        assert.ok(!second.text.includes(LINE), `${route.join('>')}: not repeated`);
    }
});
test('R3 m2: after a reload (start) the pending buzzer line is not swallowed by the greeting', () => {
    const vars = { badge_received: true, conference_reader_tried: true, reception_badge_cloned: false, ffion_phone_rang: true };
    const a = run('m03_npc_ffion_rees.json', vars, 'start');
    assert.ok(a.text.includes(LINE), 'line plays at the first return after a reload');
    assert.ok(!/Back again|Hiya again|regular/.test(a.text));
    const b = run('m03_npc_ffion_rees.json', { ...vars, buzzer_line_said: true }, 'start');
    assert.ok(!b.text.includes(LINE));
    assert.ok(/Back again|Hiya again|regular/.test(b.text), 'greeting once the line is said');
});
test('R3 m3: closed before the ring, then tried the reader: the not-ringing variant, once, never both', () => {
    const VARIANT = "Sorry, love. The buzzer's playing up";
    const vars = { badge_received: true, conference_reader_tried: true, reception_badge_cloned: false };
    const a = run('m03_npc_ffion_rees.json', { ...vars, ffion_phone_rang: false }, 'hub');
    assert.ok(a.text.includes(VARIANT));
    assert.ok(!a.text.includes('that call ran on'));
    // via the real flag: said once, and the ring variant never follows
    const s = story('m03_npc_ffion_rees.json');
    for (const [k, v] of Object.entries({ ...vars, ffion_phone_rang: false })) s.variablesState[k] = v;
    s.ChoosePathString('hub');
    while (s.canContinue) s.Continue();
    assert.equal(s.variablesState.buzzer_line_said, true);
    s.variablesState.ffion_phone_rang = true;
    s.ChoosePathString('hub');
    const l = [];
    while (s.canContinue) l.push(s.Continue().trim());
    assert.ok(!l.join('\n').includes(LINE) && !l.join('\n').includes(VARIANT), 'never both, never twice');
    // not after the badge is cloned
    const c = run('m03_npc_ffion_rees.json', { ...vars, ffion_phone_rang: false, reception_badge_cloned: true }, 'hub');
    assert.ok(!c.text.includes(VARIANT));
    // not before the reader was tried
    const d = run('m03_npc_ffion_rees.json', { ...vars, conference_reader_tried: false, ffion_phone_rang: false }, 'hub');
    assert.ok(!d.text.includes(VARIANT));
});

// ---- M5: Sterling says only what she can infer.
test('M5: the recruit line does not leak Danny\'s statement and follows the new label', () => {
    const t = run('m03_npc_victoria.json', { danny_fate: 'protected', usb_seen: true }, 'confrontation_recruit').text;
    assert.ok(!/statement|sealed/.test(t));
    assert.ok(t.includes("You've got my drive. Whatever's on it, I know which week, and where."));
});

// ---- M8: the night task does not name Danny; the induction sheet carries the job id.
test('M8: the aim and the task do not name Danny, and ids are unchanged', () => {
    const aim = scenario.objectives.find(a => a.aimId === 'search_executive_office');
    assert.ok(!/Danny|Foster|consultant/.test(aim.description));
    const task = aim.tasks.find(x => x.taskId === 'danny_choice_made');
    assert.equal(task.title, 'Find who drew survey ZD-S-214');
    assert.ok(!/Danny|Foster/.test(task.description));
});
