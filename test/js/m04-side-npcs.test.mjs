// m04 story slice S7: side NPC ink (guard, Cipher, Relay, Static, Joanne, Ibrahim, Gareth, Dee) and the
// blackout text for an alerted player whose Relay is already down.
// Run with: node --test test/js/m04-side-npcs.test.mjs
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ink = join(root, 'scenarios/m04_critical_failure/ink');
const require = createRequire(import.meta.url);
const { Story } = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const src = n => readFileSync(join(ink, `m04_npc_${n}.ink`), 'utf8');
const compiled = n => readFileSync(join(ink, `m04_npc_${n}.json`), 'utf8');

const render = erb => {
    const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(erb)})
  STDOUT.puts JSON.generate(json)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
};
const findAll = (n, pred, out = []) => { if (Array.isArray(n)) n.forEach(x => findAll(x, pred, out)); else if (n && typeof n === 'object') { if (pred(n)) out.push(n); Object.values(n).forEach(x => findAll(x, pred, out)); } return out; };

// Play the first line the story prints with the given variables set; returns { lines, choices, story }.
const open = (n, vars = {}, knot = 'start') => {
    const s = new Story(compiled(n));
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    if (knot) s.ChoosePathString(knot);
    const lines = [];
    while (s.canContinue) { lines.push(s.Continue().trim()); if (lines.length > 12) break; }
    return { lines, choices: s.currentChoices.map(c => c.text), story: s };
};

const OLD = {
    security_guard: ['or in the control room', 'Or the control room', 'you\'ll hear the radio before I do', 'Sign in anyway'],
    operative_cipher: ['thermal survey', 'wrong door for one', "I'm coming back for you", 'without looking at you again'],
    joanne_pell: ['use the sofa'],
    ibrahim_diallo: ['Nobody knows I\'m in'],
    operative_relay: ['that\'s on them.', 'Has been all week'],
    operative_static: ['(Stand down.)', 'a room that\'s about to catch fire'],
};
test('old anchors are gone from the side-NPC ink', () => {
    for (const [n, list] of Object.entries(OLD)) for (const t of list) {
        if (n === 'operative_relay' && t === "that's on them.") continue; // the new line keeps the phrase
        assert.ok(!src(n).includes(t), `${n} still has "${t}"`);
    }
    assert.ok(src('operative_relay').includes("They're behind that wall."));
});

test('S7-05 the guard line has a speaker prefix', () => {
    assert.match(src('security_guard'), /Security Guard: A visit\? I've an audit/);
});

for (const [n, ev, old] of [['joanne_pell', 'Out we go', 'kept your distance'], ['ibrahim_diallo', "I'm off out", 'keep to my work']]) {
    test(`S7-06/07 ${n} declares aes_staff_evacuated and gives the alarm line only when evacuated`, () => {
        assert.match(src(n), /^VAR aes_staff_evacuated = false/m);
        assert.match(open(n, { aes_staff_off: true, aes_staff_evacuated: true }).lines.join(' '), new RegExp(ev));
        const trouble = open(n, { aes_staff_off: true }).lines.join(' ');
        assert.match(trouble, new RegExp(old));
        assert.ok(!trouble.includes(ev));
        assert.ok(!open(n, { aes_staff_evacuated: true }).lines.join(' ').includes(ev));
    });
}

test('S7-20 Static opens with Relay\'s call only when alerted, and the talk-past choice is gated', () => {
    const a = open('operative_static', { cell_alert_1: true });
    assert.ok(a.lines.join(' ').includes('Relay called you in. You took your time.'));
    assert.ok(!a.lines.join(' ').includes('Voltage. Company.'));
    assert.ok(!a.choices.some(c => /Talk past him/.test(c)));
    const q = open('operative_static', {});
    assert.ok(q.lines.join(' ').includes('Voltage. Company.'));
    assert.ok(q.choices.some(c => /Talk past him/.test(c)));
});

test('S7-21 Gareth: permit line, then the lights line, then the Dee line, only when each is true', () => {
    assert.ok(open('gareth_price').lines.join(' ').includes("Bay's closed unless you've a permit."));
    assert.ok(open('gareth_price', { blackout_on: true }).lines.join(' ').includes('Who killed the lights?'));
    const d = open('gareth_price', { blackout_on: true, dee_window_over: true, crew_hurt: true }).lines.join(' ');
    assert.ok(d.includes("Dee went for the breaker. She's not back."));
    assert.ok(!d.includes('Who killed the lights'));
});

test('S7-22 Dee: freeing her sets dee_freed, leaving her tied does not', () => {
    const f = open('dee_okafor');
    assert.equal(f.lines[0], "Dee Okafor: Get these off me. She said she'd be back.");
    f.story.ChooseChoiceIndex(f.choices.findIndex(c => /Cut the ties/.test(c)));
    const out = [];
    const tags = [];
    while (f.story.canContinue) { out.push(f.story.Continue()); tags.push(...(f.story.currentTags || [])); }
    assert.ok(tags.includes('set_global:dee_freed:true'));
    const l = open('dee_okafor');
    l.story.ChooseChoiceIndex(l.choices.findIndex(c => /Leave her tied/.test(c)));
    const tags2 = [];
    while (l.story.canContinue) { l.story.Continue(); tags2.push(...(l.story.currentTags || [])); }
    assert.ok(!tags2.some(t => t.startsWith('set_global:dee_freed')));
});

test('S7-23 Relay sets the relay_alerted_team global with a tag', () => {
    assert.match(src('operative_relay'), /~ relay_alerted_team = true\n#set_global:relay_alerted_team:true/);
});

const SC = render(join(root, 'scenarios/m04_critical_failure/scenario.json.erb'));
const hax = findAll(SC.rooms, n => n.id === 'agent_0x99' && n.eventMappings)[0];
const blackout = hax.eventMappings.filter(m => m.eventPattern === 'global_variable_changed:attack_mechanism_known' && m.sendTimedMessage && /Lights are gone/.test(m.sendTimedMessage.message));
test('blackout text: the hunt line needs Relay not defeated; a defeated Relay gets a no-hunt line, after it only the F1 door warnings', () => {
    assert.equal(blackout.length, 3);
    const hunt = blackout.find(m => /hunting you\./.test(m.sendTimedMessage.message));
    assert.match(hunt.condition, /operative_relay_defeated !== true/);
    const down = blackout.find(m => /Relay's down/.test(m.sendTimedMessage.message));
    assert.match(down.condition, /cell_alert_1 === true/);
    assert.match(down.condition, /operative_relay_defeated === true/);
    // F1 (post-rework playtest) appended three plant-door warnings after it.
    const idx = hax.eventMappings.indexOf(down);
    // The office delta (4.1 to 4.3) then appended nine mappings after the door warnings.
    const after = hax.eventMappings.slice(idx + 1);
    assert.ok(after.slice(0, 3).every(m => m.eventPattern === 'door_unlocked'));
    const delta = after.slice(3, 12);
    assert.equal(delta.length, 9);
    assert.ok(delta.every(m => /^m04 office delta/.test(m._comment || '')));
    // PX R1 M1 then appended the two ESD backstops (attack_mechanism_known from all_flags_in).
    const backstop = after.slice(12, 14);
    assert.equal(backstop.length, 2);
    assert.ok(backstop.every(m => /^m04 PX M1: ESD backstop/.test(m._comment || '') && m.setGlobal.attack_mechanism_known === true));
    assert.deepEqual(backstop.map(m => m.eventPattern), ['global_variable_changed:all_flags_in', 'room_entered']);
    // MI2 story slice B (19 Dec) appended six more after the backstops.
    const story = after.slice(14, 20);
    assert.equal(story.length, 6);
    assert.ok(story.every(m => /^m04 story /.test(m._comment || '')));
    // PX R2 then appended the early-hydrogen text and the plant-reader-tried setter.
    const r2 = after.slice(20, 22);
    assert.equal(r2.length, 2);
    // R4 (21 Dec) appended 20 more after the plant-reader setter.
    assert.ok(after.slice(22, 42).every(m => /^m04 R4 /.test(m._comment || '')));
    // R5 n3 (21 Dec) appended the two Relay-down/calmed dee_freed twins.
    const r5 = after.slice(42, 44);
    assert.equal(r5.length, 2);
    assert.ok(r5.every(m => /^m04 R5 n3: /.test(m._comment || '') && m.eventPattern === 'global_variable_changed:dee_freed'));
    // R6 (21 Dec) appended the two relay_hunting twins: alarm after the mechanism, and both true at load.
    const r6 = after.slice(44, 46);
    assert.equal(r6.length, 2);
    assert.deepEqual(r6.map(m => m.eventPattern), ['global_variable_changed:cell_alert_1', 'room_entered']);
    assert.ok(r6.every(m => /^m04 R6 hunt twin: /.test(m._comment || '') && m.setGlobal.relay_hunting === true && m.onceOnly === true));
    assert.ok(r6.every(m => /relay_hunting !== true/.test(m.condition) && /operative_relay_defeated !== true/.test(m.condition) && /relay_calmed !== true/.test(m.condition)));
    // R7 (PX #488): the alarm twin skips the alarm Relay raises herself by turning hostile in front of the player.
    // Proof A5: both twins also skip the alarm she raises herself in the bay chat, and the room twin waits out her fight.
    assert.ok(r6.every(m => /globalVars\.relay_engaged !== true/.test(m.condition) && /globalVars\.relay_alerted_team !== true/.test(m.condition)));
    // R7 (21 Dec): each twin texts the hunt cue; the hunter's reveal moved here from the bay Relay (lazily registered).
    assert.ok(r6.every(m => m.sendTimedMessage && /Relay's out of Hall 2/.test(m.sendTimedMessage.message) && m.sendTimedMessage.skipIfGlobal === 'attack_prevented'));
    const r7 = after.slice(46, 47);
    assert.equal(r7.length, 1);
    assert.equal(r7[0].eventPattern, 'global_variable_changed:relay_hunting');
    assert.equal(r7[0].onceOnly, true);
    assert.deepEqual(r7[0].actions, [{ type: 'reveal_hostiles', npcs: ['relay_hunter'] }]);
    // Proof A: HaX's warning (2 s) lands before she appears.
    assert.ok(r7[0].delayMs > r6[0].sendTimedMessage.delay + 3000);
    assert.deepEqual(r7[0].setGlobal, { relay_hunter_out: true });
    // R8 (PX P04e): the kit text twins on minigame_ended, one text in all (shared kit_text_sent).
    const r8 = after.slice(47, 49);
    assert.equal(r8.length, 2);
    assert.ok(r8.every(m => /^m04 R8/.test(m._comment || '') && m.eventPattern === 'minigame_ended' && m.onceOnly === true));
    assert.ok(r8.every(m => m.setGlobal.kit_text_sent === true && /kit_text_sent !== true/.test(m.condition)));
    assert.ok(r8.every(m => /fingerprint_kit_found === true/.test(m.condition) && /vance_print_lifted !== true/.test(m.condition)));
    assert.match(r8[0].condition, /attack_mechanism_known !== true/);
    // MI2 VM wording (22 Dec): the page-source nudge for the web flag, once, while flag 1 is unsubmitted.
    const vm = after.slice(49, 50);
    assert.equal(vm.length, 1);
    assert.equal(vm[0].eventPattern, 'global_variable_changed:server_room_reached');
    assert.match(vm[0].condition, /flag_network_scan_submitted !== true/);
    assert.equal(vm[0].sendTimedMessage.skipIfGlobal, 'flag_network_scan_submitted');
    // MI2 PX lift (22 Dec): the hunter's first-fight text (keyed on her sight line, not her reveal) and the three
    // plant-door twins that drop the controls once the first-fight text has been sent (t10).
    const px = after.slice(50, 54);
    assert.equal(px.length, 4);
    // Proof A: the reveal's backup, for a reload that loses the pending 8 s timer.
    // Then the card task's own tick (has_l2_card), asserted in m04-siege-wiring.
    assert.equal(after.length, 58);
    // PX F2: backing off from Voltage texts the next step, one of two on whether Static is down.
    const f2 = after.slice(56);
    assert.ok(f2.every(m => m.eventPattern === 'global_variable_changed:voltage_backed_off' && m.onceOnly === true && m.sendTimedMessage.skipIfGlobal === 'voltage_neutralised'));
    assert.match(f2[0].condition, /operative_static_defeated !== true/);
    assert.match(f2[1].condition, /operative_static_defeated === true/);
    // PX N1: alarm already up at mapping, so the lights text is the only hunt warning. It lands before she appears.
    const lights = blackout.find(m => m.sendTimedMessage && /Relay's hunting you/.test(m.sendTimedMessage.message));
    assert.ok(r7[0].delayMs > lights.sendTimedMessage.delay + 3000);
    assert.equal(after[55].completeTask, 'neutralize_operative_relay');
    const back = after[54];
    assert.equal(back.eventPattern, 'room_entered');
    assert.match(back.condition, /relay_hunting === true && globalVars\.relay_hunter_out !== true/);
    assert.ok(/operative_relay_defeated !== true/.test(back.condition) && /relay_calmed !== true/.test(back.condition));
    assert.deepEqual(back.actions, r7[0].actions);
    // Proof A4: hiddenIf hides the bay Relay, but her Hall 2 opener still ran. It must stay shut for the whole hunt.
    const bayRelay = findAll(SC.rooms, n => n.id === 'operative_relay' && n.eventMappings)[0];
    const opener = bayRelay.eventMappings.find(m => m.eventPattern === 'room_entered:battery_hall_2' && m.conversationMode === 'person-chat');
    assert.ok(/relay_hunting !== true/.test(opener.condition) && /relay_hunter_out !== true/.test(opener.condition));
    assert.deepEqual(back.setGlobal, r7[0].setGlobal);
    assert.equal(back.delayMs, r7[0].delayMs, 'a room change just after the hunt starts must not bring her out before the text');
    assert.equal(px[0].eventPattern, 'player_spotted:relay_hunter');
    assert.match(px[0].condition, /fight_phone_texted !== true/);
    assert.equal(px[0].setGlobal.fight_phone_texted, true);
    assert.ok(/^Tap Punch and hold Block, bottom right, or press F and hold Q\./.test(px[0].sendTimedMessage.message));
    assert.ok(px.slice(1).every(m => m.eventPattern === 'door_unlocked' && m.setGlobal.plant_door_warned === true && /fight_phone_texted === true/.test(m.condition) && !/hold Q/.test(m.sendTimedMessage.message)));
    // The three originals are now disjoint from the twins.
    assert.ok(after.slice(0, 3).every(m => /fight_phone_texted !== true/.test(m.condition) && /Tap Punch and hold Block, bottom right, or press F and hold Q\.$/.test(m.sendTimedMessage.message)));
    assert.match(r8[1].condition, /attack_mechanism_known === true/);
    assert.ok(/Hurry\.$/.test(r8[1].sendTimedMessage.message) && !/Hurry/.test(r8[0].sendTimedMessage.message));
    assert.ok(r2.every(m => /^m04 PX R2 /.test(m._comment || '')));
    assert.equal(r2[1].setGlobal.plant_reader_tried, true);
    assert.ok(down.sendTimedMessage.message.split(/\s+/).length <= 30);
    assert.equal(down.setGlobal.blackout_on, true);
});

test('R7: the bay Relay no longer reveals the hunter; she hides on relay_hunting, also when Hall 2 loads after the hunt began', () => {
    const bay = findAll(SC.rooms, n => n.id === 'operative_relay' && n.eventMappings)[0];
    const s104 = bay.eventMappings.find(m => m.eventPattern === 'global_variable_changed:attack_mechanism_known');
    assert.equal(s104.setVisible, false);
    assert.ok(!JSON.stringify(s104).includes('reveal_hostiles'));
    const tail = bay.eventMappings.slice(-3, -1);
    assert.deepEqual(tail.map(m => m.eventPattern), ['global_variable_changed:relay_hunting', 'room_entered']);
    assert.ok(tail.every(m => /^m04 R7: /.test(m._comment) && m.setVisible === false && m.onceOnly === true));
    assert.equal(tail[1].condition, 'globalVars.relay_hunting === true');
    // PX X10: a hunter KO also hides her (the hunter's body holds the card), with no card term.
    const x10 = bay.eventMappings.slice(-1)[0];
    assert.equal(x10.eventPattern, 'room_entered:battery_hall_2');
    assert.equal(x10.condition, 'globalVars.relay_hunter_ko === true');
    assert.ok(x10.setVisible === false && x10.onceOnly === true);
});

test('R8: a second minigame after the kit text sends nothing, whether or not the clock started in between', () => {
    const r8 = hax.eventMappings.filter(m => m.eventPattern === 'minigame_ended');
    assert.equal(r8.length, 2);
    const run = (globalVars, ends) => {
        const fired = new Set(); let texts = 0;
        for (const change of ends) {
            Object.assign(globalVars, change);
            for (const m of r8) {
                if (fired.has(m)) continue;
                if (!new Function('globalVars', `return (${m.condition});`)(globalVars)) continue;
                fired.add(m); Object.assign(globalVars, m.setGlobal); texts++;
            }
        }
        return texts;
    };
    // No kit yet: a minigame ending sends nothing.
    assert.equal(run({ fingerprint_kit_found: false }, [{}]), 0);
    // Case closes before the mechanism is known, then the clock starts and a lockpick ends.
    assert.equal(run({ fingerprint_kit_found: true }, [{}, { attack_mechanism_known: true }, {}]), 1);
    // Print already lifted: no text.
    assert.equal(run({ fingerprint_kit_found: true, vance_print_lifted: true }, [{}]), 0);
});
