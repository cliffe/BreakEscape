// m10 blind-playtest minors (m1 blast-door cue, m2 start-of-mission cutscene spacing,
// m3 trimmed briefing and Ghost call). Run with: node --test test/js/m10-blind-minors.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const dir = join(root, 'scenarios/m10_full_disclosure');
const read = (p) => readFileSync(join(dir, p), 'utf8').replace(/^﻿/, '');
const ERB = read('scenario.json.erb');

// The mapping lines of one NPC's eventMappings block, in order (one mapping per line).
function npcMappings(npcId) {
    const start = ERB.indexOf(`"id": "${npcId}",`);
    assert.ok(start >= 0, `npc ${npcId} found`);
    const open = ERB.indexOf('"eventMappings": [', start);
    const close = ERB.indexOf('\n          ]', open);
    return ERB.slice(open, close).split('\n').filter((l) => /^\s*\{ "eventPattern"/.test(l));
}

function choicesAt(json, knot, setup = () => {}) {
    const s = new Story(json);
    setup(s);
    s.ChoosePathString(knot);
    while (s.canContinue) s.Continue();
    return s.currentChoices.map((c) => c.text);
}

test('m1: HaX says the blast door is unlocked, as a late appended mapping on her list (append-only)', () => {
    const maps = npcMappings('agent_0x99');
    // PX-m6 retired the original blast-door text in place; the live send is the later breach_open append.
    const decodeIdx = maps.findIndex((l) => /item_unlocked/.test(l) && /decode_the_margin/.test(l));
    assert.ok(decodeIdx >= 0, 'decode-task mapping present');
    const retiredIdx = maps.findIndex((l) => /global_variable_changed:breach_open/.test(l) && /The blast door's unlocked/.test(l) && /"condition": "false"/.test(l));
    assert.ok(retiredIdx >= 0 && retiredIdx < decodeIdx, 'retired blast-door mapping stays just before the decode mapping');
    const retired = maps[retiredIdx];
    assert.match(retired, /"onceOnly": true/);
    assert.match(retired, /The blast door's unlocked\. Go on through\./);
    assert.match(retired, /"delay": 2500/);
    const liveIdx = maps.findIndex((l) => /global_variable_changed:breach_open/.test(l) && /The blast door's unlocked/.test(l) && !/"condition": "false"/.test(l));
    assert.ok(liveIdx > decodeIdx, 'live blast-door text is the appended breach_open send');
    const live = maps[liveIdx];
    assert.match(live, /"onceOnly": true/);
    assert.match(live, /The blast door's unlocked\. Go on through\./);
    assert.match(live, /!globalVars\.hax_jammed/);
    assert.match(live, /"delay": 500/);
    assert.doesNotMatch(live, /setGlobal/);
});

test('m2: Arakawa\'s call no longer chains straight off the Netherton send-off', () => {
    const maps = npcMappings('arakawa_gate');
    const callers = maps.filter((l) => /"targetKnot": "gate"/.test(l));
    assert.equal(callers.length, 4);
    for (const l of callers.slice(0, 3)) assert.match(l, /globalVars\.flag1_submitted === true/, l.slice(0, 90));
    const last = maps[maps.length - 1];
    assert.match(last, /global_variable_changed:flag1_submitted/);
    assert.match(last, /"delayMs": 20000/); // Blind 1218 F8: was 4000
    assert.match(last, /"onceOnly": true/, 'the Arakawa call rings once (validator warning count)');
    assert.match(last, /"targetKnot": "gate"/);
    // it sets only arakawa_call_queued (never tested by itself): pinned in the m3 queue test below
    assert.doesNotMatch(last.split('"setGlobal"')[0], /arakawa_call_queued/);
});

test('m3: the briefing offers no filler choice before each answer', () => {
    const DIR = read('ink/m10_director_netherton.json');
    assert.deepEqual(choicesAt(DIR, 'briefing'), ['Go on.']);
    // friction 2: the costing is opt-in, so the pick is a real two-way choice
    assert.deepEqual(choicesAt(DIR, 'briefing_stakes'), ['Has he costed it?', 'Understood.']);
    // two real options (one reply line they share), so the menu is never a lone click (R1 m5)
    assert.deepEqual(choicesAt(DIR, 'briefing_invite'), ["It's a trap.", 'He wants me in there.']);
    const team = choicesAt(DIR, 'briefing_team');
    assert.deepEqual(team, ['What do you need from me first?']);
    assert.deepEqual(choicesAt(DIR, 'aside'), ['Do we know who?', 'Then we bench the team?']);
});

test('m3: the Ghost sale menu has no dead-end bargaining choices', () => {
    const GH = read('ink/m10_ghost_phone.json');
    const c = choicesAt(GH, 'selling');
    assert.deepEqual(c, ['You want your last job to be a hospital\'s worst day?', 'Sell it, then. I want to see who\'s buying.']);
    assert.match(read("ink/m10_ghost_phone.ink"), /leaving fee/, "the setup for the last-job choice is kept");
});

test('L2-1: the outer lock answers a wrong PIN with where the digits come from (wrongPinHint, not an on-open lockedHint)', () => {
    const at = ERB.indexOf('"type": "room_m10_core"');
    assert.ok(at >= 0);
    const block = ERB.slice(at, ERB.indexOf('"npcs": [', at));
    assert.doesNotMatch(block, /"lockedHint"/, 'no hint drawn on the pad from open');
    const m = /"wrongPinHint": "([^"]+)"/.exec(block);
    assert.ok(m, 'core room carries a wrongPinHint');
    assert.match(m[1], /face plate/i);
    assert.doesNotMatch(m[1], /which keys|pad shows/i, 'no claim about the pad (this lock is not dustable)');
    assert.ok(m[1].split(/\s+/).length <= 30, 'hint within the 30-word guide');
    assert.doesNotMatch(m[1], /\d{4}/, 'the hint never spells out a code');
});

test('L2-1: the engine carries wrongPinHint from the room to the door pad and the bootstrap filter', () => {
    const doors = readFileSync(join(root, 'public/break_escape/js/systems/doors.js'), 'utf8');
    assert.match(doors, /wrongPinHint: lockProps\.wrongPinHint \?\? connectedRoomData\?\.wrongPinHint/);
    const pin = readFileSync(join(root, 'public/break_escape/js/minigames/pin/pin-minigame.js'), 'utf8');
    assert.match(pin, /lk\?\.doorProperties\?\.wrongPinHint/);
    const game = readFileSync(join(root, 'app/models/break_escape/game.rb'), 'utf8');
    assert.match(game, /dustHint requiresSample wrongPinHint\]/);
});

test('m2: breach_call rings when the last breach half lands, delay 1500; the door text waits for breach_open', () => {
    const retired = ERB.split('\n').find((l) => /"targetKnot": "breach_call"/.test(l) && /global_variable_changed:breach_open/.test(l));
    assert.ok(retired);
    assert.match(retired, /"condition": "false"/);
    const live = ERB.split('\n').find((l) => /"targetKnot": "breach_call"/.test(l) && /global_variable_changed:flag1_submitted/.test(l) && /pair_back/.test(l) && !/"condition": "false"/.test(l));
    assert.ok(live, 'live breach_call rings on the last breach half');
    assert.match(live, /"delayMs": 1500/);
    const textLine = ERB.split('\n').find((l) => /global_variable_changed:breach_open/.test(l) && /The blast door's unlocked/.test(l) && !/"condition": "false"/.test(l));
    assert.ok(textLine, 'live door text is on breach_open');
    assert.match(textLine, /"delay": 500/);
});

test('m3: the Arakawa call queues once: the flag-1 arm sets arakawa_call_queued, the send-off and blast-door arms test it, the arm itself does not', () => {
    const maps = npcMappings('arakawa_gate');
    const arm = maps.find((l) => /global_variable_changed:flag1_submitted/.test(l));
    assert.ok(arm);
    assert.match(arm, /"setGlobal": \{ "arakawa_call_queued": true \}/);
    assert.doesNotMatch(arm.split('"setGlobal"')[0], /arakawa_call_queued/, 'the arm does not test the flag it sets');
    for (const ev of ['conversation_closed:director_netherton', 'door_unlock_attempt']) {
        const l = maps.find((x) => x.includes(`"eventPattern": "${ev}"`) && /"targetKnot": "gate"/.test(x));
        assert.ok(l, ev);
        assert.match(l, /!globalVars\.arakawa_call_queued/, `${ev} arm tests the queued flag`);
    }
    const reload = maps.find((l) => /"eventPattern": "game_loaded"/.test(l) && /"targetKnot": "gate"/.test(l));
    assert.doesNotMatch(reload, /arakawa_call_queued/, 'a reload empties the queue, so its arm must still fire');
    assert.match(ERB, /"arakawa_call_queued": false/);
});

test('PX R5 t4: no Arakawa row sends a knot without opening a chat (a bare targetKnot on a person NPC is spoken as a bark)', () => {
    for (const id of ['arakawa_post', 'arakawa_gate', 'arakawa_blast']) {
        for (const l of npcMappings(id)) {
            if (/"targetKnot"/.test(l)) assert.match(l, /"conversationMode": "person-chat"/, `${id}: ${l.slice(0, 80)}`);
        }
    }
    const closed = npcMappings('arakawa_gate').find((l) => l.includes('"eventPattern": "conversation_closed:arakawa_gate"'));
    assert.ok(closed, 'the row stays, for its index');
    assert.doesNotMatch(closed, /"targetKnot"|"bark"/);
});

test('L2-2: the hall guard choice no longer cites a photo the player was never shown', () => {
    const G = read('ink/m10_guards.json');
    const c = choicesAt(G, 'hall_a');
    assert.ok(c.includes("I'm going to the core. Let me through."), JSON.stringify(c));
    assert.ok(!c.some((t) => /photo/i.test(t)), JSON.stringify(c));
});

// ---- Leg 3 ----
function playKnot(json, knot, vars = {}, picks = []) {
    const s = new Story(json);
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    const lines = [];
    const run = () => { while (s.canContinue) lines.push(s.Continue().trim()); };
    run();
    for (const p of picks) {
        const c = s.currentChoices.find((x) => x.text.includes(p));
        assert.ok(c, `choice "${p}" offered; got ${s.currentChoices.map((x) => x.text).join(' | ')}`);
        s.ChooseChoiceIndex(c.index);
        run();
    }
    return { lines, choices: s.currentChoices.map((x) => x.text) };
}

test('L3-2: the 06:00 hub lets the player visit everyone it offers (no three-pick cap)', () => {
    const json = read('ink/m10_six_oclock.json');
    const three = playKnot(json, 'walkabout', { imran_outcome: 'ko', wendell_outcome: 'told' }, ['Go to Quintero', 'Go to Imran', 'Go to Wendell']);
    assert.ok(three.choices.some((c) => c.includes('Dr Asante')), 'Asante is still offered after three visits');
    assert.ok(!three.lines.some((l) => l.includes('Agent. With me.')), 'Netherton has not cut in yet');
    assert.ok(three.lines.some((l) => l.includes('Time for one more')), 'the warning comes when one person is left');
    const all = playKnot(json, 'walkabout', { imran_outcome: 'ko', wendell_outcome: 'told' }, ['Go to Quintero', 'Go to Imran', 'Go to Wendell', 'Go to Dr Asante']);
    assert.ok(all.lines.some((l) => l.includes('Agent. With me.')), 'Netherton calls the agent over when the hub is empty');
});

test('L3-2: the warning is not said while two or more people are still offered', () => {
    const json = read('ink/m10_six_oclock.json');
    const two = playKnot(json, 'walkabout', { imran_outcome: 'ko', wendell_outcome: 'told' }, ['Go to Quintero', 'Go to Imran']);
    assert.ok(!two.lines.some((l) => l.includes('Time for one more')));
});

test('L3-3: the cross-examination says which answers landed, once', () => {
    const json = read('ink/m10_tesseract.json');
    const lines = (e1, e2, e3) => playKnot(json, 'exch_3_done', { exchange_1: e1, exchange_2: e2, exchange_3: e3 }).lines.join('\n');
    const two = lines('miss', 'rebuttal', 'record');
    assert.match(two, /Two of your answers landed/);
    assert.match(two, /on the reason/);
    assert.match(two, /on who should do the hurting/);
    assert.doesNotMatch(two, /on the price/);
    const none = lines('miss', 'miss', 'miss');
    assert.doesNotMatch(none, /got through to him/);
    const all = lines('record', 'record', 'record');
    assert.match(all, /All three of your answers landed/);
    assert.doesNotMatch(all, /got through to him/, 'the recap is only for fewer than three');
    // said once: a second pass through the knot repeats only the count line
    const s = new Story(json);
    s.variablesState.exchange_1 = 'rebuttal';
    s.ChoosePathString('exch_3_done');
    while (s.canContinue) s.Continue();
    assert.equal(s.variablesState.tess_recap_said, true);
});

test('L3-1: close_the_backdoor still unlocks from flag 2 when the m07 channel is live (no change needed)', () => {
    assert.match(ERB, /global_variable_changed:flag2_submitted", "condition": "value === true && globalVars\.backdoor_channel_live === true", "onceOnly": true, "unlockTask": "close_the_backdoor"/);
    assert.match(ERB, /game_loaded", "condition": "globalVars\.flag2_submitted === true && globalVars\.backdoor_channel_live === true && !globalVars\.backdoor_closed", "unlockTask": "close_the_backdoor"/);
});

// ---- Restored from 4b112603d8 (blind part 3 minors): accusation gate, Abena, Tesseract, HaX first text, PIN slips ----
const load = (n) => readFileSync(join(dir, 'ink', `m10_${n}.json`), 'utf8').replace(/^﻿/, '');
function story(npc, knot, vars) {
    const s = new Story(load(npc));
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString(knot);
    while (s.canContinue) s.Continue();
    return s;
}
const texts = (s) => s.currentChoices.map((c) => c.text);
const base = { whodunit_live: true, clue_door_log: true };

for (const [npc, knot, re] of [
    ['quintero', 'menu', /You're WREN/], ['malhotra', 'post', /You're WREN/], ['arakawa', 'menu', /You're WREN/],
    ['vector', 'post', /You're WREN/], ['kowalczyk', 'menu', /You're WREN/], ['phone_agent0x99', 'support_hub', /I know who WREN is/],
]) {
    test(`${npc}: accusation needs the bench log`, () => {
        const without = story(npc, knot, { ...base, clue_bench_log: false });
        assert.ok(!texts(without).some((t) => re.test(t)), `offered without the bench log: ${texts(without)}`);
        const withIt = story(npc, knot, { ...base, clue_bench_log: true });
        assert.ok(texts(withIt).some((t) => re.test(t)), `not offered with both logs: ${texts(withIt)}`);
    });
}

test('phantom: accusation needs the bench log', () => {
    const s = story('phantom', 'post', { ...base, pha_list_heard: true, clue_bench_log: true });
    assert.ok(texts(s).some((t) => /You're WREN/.test(t)));
    const n = story('phantom', 'post', { ...base, pha_list_heard: true, clue_bench_log: false });
    assert.ok(!texts(n).some((t) => /You're WREN/.test(t)));
});

test('asante: after Wendell\'s call the corrected model earns one answer', () => {
    const s = story('asante', 'hall', { server_hall_warned: true, margin_note_read: true });
    const i = texts(s).findIndex((t) => /corrected figures/.test(t));
    assert.ok(i >= 0, texts(s).join(' | '));
    s.ChooseChoiceIndex(i);
    const lines = [];
    while (s.canContinue) lines.push(s.Continue());
    assert.ok(lines.some((l) => /Then you've read them/.test(l)));
    assert.equal(s.variablesState.asante_confirmed_sheet, true);
    assert.ok(!texts(s).some((t) => /corrected figures/.test(t)), 'offered once');
    assert.ok(texts(s).some((t) => /Suit yourself/.test(t)));
    const none = story('asante', 'hall', { server_hall_warned: true, margin_note_read: false });
    assert.ok(!texts(none).some((t) => /corrected figures/.test(t)));
});

test('tesseract: the loose-end line states its cost once, per missing log, and never nags', () => {
    const run = (vars) => {
        const s = new Story(load('tesseract'));
        Object.assign(s.variablesState, { whodunit_live: true, backdoor_channel_live: false, casualty_sheet_read: false }, vars);
        s.ChoosePathString('case');
        const out = [];
        for (let k = 0; k < 40 && s.canContinue; k++) out.push(s.Continue());
        return out;
    };
    const bench = run({ clue_door_log: true, clue_bench_log: false });
    assert.ok(bench.some((l) => /WREN's still unnamed\. The bench log's in the workshop, and the count keeps running while you read it\./.test(l)));
    const door = run({ clue_door_log: false, clue_bench_log: false });
    assert.ok(door.some((l) => /WREN's still unnamed\. The door log's in the security office, and the count keeps running while you go\./.test(l)));
    for (const out of [bench, door, run({ clue_door_log: true, clue_bench_log: true })]) {
        assert.ok(!out.some((l) => /We never read|You never read his sheet/.test(l)));
    }
    // The casualty sheet alone is no loose end: HaX names nothing.
    const sheet = run({ whodunit_live: false, clue_door_log: true, clue_bench_log: true });
    assert.ok(!sheet.some((l) => /agent_0x99:.*(never read|log's in)/.test(l)));
});

test('scenario: HaX first text names the hub; both PIN locks have a readable code in the world', () => {
    assert.match(ERB, /Gate's yours\. Field console first, it's slow to boot, then the terminal\./);
    // Blind 1218 F1: the gallery job sheet no longer carries the outer-lock code (it points at the guard's card).
    for (const [id, pin] of [['keypad_reset_slip', 'cupboard_pin']]) {
        const m = ERB.match(new RegExp(`"id": "${id}"[\\s\\S]{0,700}?"text": "[^"]*<%= ${pin} %>`));
        assert.ok(m, `${id} carries ${pin}`);
        assert.match(ERB.slice(ERB.indexOf(`"id": "${id}"`), ERB.indexOf(`"id": "${id}"`) + 400), /"takeable": true,\s*"readable": true/);
    }
});
