// Which timed texts must not wait behind a chat or minigame ("urgent": true), and which are
// dropped once a global has made them out of date ("skipIfGlobal"), and which countdown warnings
// show over a lock or terminal ("overMinigame"). Rows are found by contact
// and a fragment of the text, in the rendered scenario.
// Run with: node test/js/timed-text-urgent-marks.test.mjs
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

// [scenario, contact, text fragment, rows marked, rows with that text]
const URGENT = [
  ["m03_ghost_in_the_machine","agent_0x99","A car's pulled up at the front, engine running. I ",1,1],
  ["m03_ghost_in_the_machine","agent_0x99","A car's pulled up at the front, engine running. She's about to leave. You've got eight min",1,1],
  ["m03_ghost_in_the_machine","agent_0x99","Her driver's out front with the car door",1,1],
  ["m03_ghost_in_the_machine","agent_0x99","That's all four. And her car's out front",1,1],
  ["m03_ghost_in_the_machine","agent_0x99","A car's pulled up at the front, engine running. She's about to leave. You've got about eig",2,2],
  ["m04_critical_failure","agent_0x99","Hall 2's foreman rang the ops desk. The crew can smell it. Vance can still sound the evacuation. Relay's",1,1],
  ["m04_critical_failure","agent_0x99","Hall 2's foreman just rang the ops desk. The crew can smell it. Re",2,2],
  ["m04_critical_failure","agent_0x99","Bank B's leaking hydrogen. Hall 2 is empty, thanks to Vance's alarm. R",1,1],
  ["m04_critical_failure","agent_0x99","press F and hold Q. Or get clear. They",5,5],
  ["m04_critical_failure","agent_0x99","Static's turned on you, and he'll chase ",1,1],
  ["m04_critical_failure","agent_0x99","Lights are gone, Voltage has the trigger, Relay's hunting yo",1,1],
  ["m04_critical_failure","agent_0x99","Lights are gone, Voltage has the trigger, nobody's",1,1],
  ["m04_critical_failure","agent_0x99","Lights are gone, Voltage has the trigger, Relay's down. The ",1,1],
  ["m04_critical_failure","agent_0x99","Static's in there with Voltage, and Rela",2,2],
  ["m04_critical_failure","agent_0x99","Static's in there with Voltage. Fight hi",4,4],
  ["m04_critical_failure","agent_0x99","Those two aren't on tonight's rota and t",1,1],
  ["m04_critical_failure","agent_0x99","Bank B's leaking hydrogen. The button wo",1,1],
  ["m04_critical_failure","agent_0x99","Hall 2's foreman rang the ops desk. The ",2,2],
  ["m04_critical_failure","agent_0x99","Hall 2's night foreman rang the ops desk. The crew behind the inverter wall can smell it. Vance can still sound the evacuation. Then the but",1,1],
  ["m04_critical_failure","agent_0x99","Hall 2's foreman just rang the ops desk.",4,4],
  ["m04_critical_failure","agent_0x99","Hall 2's night foreman just rang the ops desk. The crew is behind the inverter wall, and they can smell it. Ge",2,2],
  ["m04_critical_failure","agent_0x99","Bank B's leaking hydrogen. Hall 2 is empty, thanks to Vance's alarm. T",1,1],
  ["m04_critical_failure","agent_0x99","Bank B's leaking hydrogen. Hall 2 is empty, thanks to Vance's alarm. N",1,1],
  ["m04_critical_failure","agent_0x99","They know you're on site. Relay's out of",2,2],
  ["m05_insider_trading","agent_0x99_handler","That's the vault reader. You've already ",1,1],
  ["m05_insider_trading","agent_0x99_handler","He's coming for you. Tap Punch and hold ",1,1],
  ["m05_insider_trading","agent_0x99_handler","Can't take him? Leave the data centre, t",1,1],
  ["m05_insider_trading","agent_0x99_handler","Torres is still at that terminal. Tap Pu",1,1],
  ["m05_insider_trading","agent_0x99_handler","Leave QDC's staff alone. They've done no",1,1],
  ["m06_follow_the_money","agent_0x99_handler","That console just logged a slot that was",1,1],
  ["m06_follow_the_money","agent_0x99_handler","He's coming, and he won't wait while you",1,1],
  ["m06_follow_the_money","agent_0x99_handler","He won't wait while you read this. Tap Pu",1,1],
  ["m06_follow_the_money","agent_0x99_handler","The CEO's sending the payout early, into",1,1],
  ["m06_follow_the_money","agent_0x99_handler","A quarter of the balance, $3.2 million, ",1,1],
  ["m06_follow_the_money","agent_0x99_handler","Half of it now. $6.4 million gone.",1,1],
  ["m07_architects_gambit","agent_0x99","You've got the operator's name. Elena sa",2,2],
  ["m07_architects_gambit","agent_0x99","When you submit the operator login flag ",1,1],
  ["m07_architects_gambit","agent_0x99","Seattle's dark. Step one ran. Steps two to four haven't. Get",1,1],
  ["m07_architects_gambit","agent_0x99","Netherton's done waiting, and he wants ",1,1],
  ["m07_architects_gambit","agent_0x99","Netherton's done waiting. The moment the",3,3],
  ["m07_architects_gambit","agent_0x99","Mercer's opening breakers. Close them at",1,1],
  ["m07_architects_gambit","agent_0x99","Mercer's opening breakers. Park, the cab",1,1],
  ["m07_architects_gambit","agent_0x99","Root first. The feeders are a bonus if y",1,1],
  ["m07_architects_gambit","agent_0x99","Park. Plant contractor on the June visit",1,1],
  ["m08_the_mole","agent_0x99","He saw you picking the lockers. He'll talk",1,1],
  ["m08_the_mole","agent_0x99","ATHENA logged your route, and half this ",1,1],
  ["m09_digital_archaeology","agent_0x99","Tran's just sent the guard to your door.",1,1],
  ["m09_digital_archaeology","agent_0x99","Open that cabinet and she'll feed the bo",2,2],
  ["m09_digital_archaeology","agent_0x99","The count's still running. Server closet",1,1],
  ["m09_digital_archaeology","agent_0x99","Server closet. Find his uplink.",1,1],
  ["m09_digital_archaeology","agent_0x99","Dillard saw that. He's not moving yet. D",1,1],
  ["m09_digital_archaeology","agent_0x99","Tran's still wiping the interview reels,",1,1],
  ["sis02_energy","helen_marsh_phone","ESD's in. Now come out of that hall, and",1,1],
  ["sis02_energy","helen_marsh_phone","Hydrogen alarm in Hall 1, from the hall",2,2],
  ["sis02_energy","helen_marsh_phone","Trace of hydrogen on the Hall 1 sensor. ",1,1],
  ["sis02_energy","helen_marsh_phone","Gas alarm in Hall 1. The dial was right.",1,1],
];

// [scenario, contact, text fragment, global, rows marked, rows with that text]
const SKIP = [
  ["m01_first_contact","agent_0x99","That door's locked. A lockpick or a spar","derek_office_entered",1,1],
  ["m01_first_contact","agent_0x99","Patricia kept her things in the manager'","manager_office_seen",1,1],
  ["m03_ghost_in_the_machine","agent_0x99","That reader won't take a visitor pass.","reception_badge_cloned",1,1],
  ["m03_ghost_in_the_machine","agent_0x99","That's all four. And her car's out front","victoria_night_started",1,1],
  ["m03_ghost_in_the_machine","agent_0x99","A car's pulled up at the front, engine running. She's about to leave. You've got about eig","victoria_night_started",2,2],
  ["m04_critical_failure","agent_0x99","The sixty-one degrees is on record, and ","attack_prevented",3,3],
  ["m04_critical_failure","agent_0x99","He's out through the dock. Let him go; t","attack_prevented",3,3],
  ["m07_architects_gambit","agent_0x99","If you're moving them, now's the time.","redirect_window_closed",1,1],
  // eh_lodge errand and seal texts: no longer urgent (2b11a7556a: every live handler text waits until idle); dropped at the finale
  ["eh_lodge","ded_l_handler","They're off to put it away. Their thing","pq_finale",1,1],
  ["eh_lodge","ded_l_handler","One honest member trusts you now. The ri","pq_finale",1,1]
];

const cache = new Map();
function rendered(name) {
    if (!cache.has(name)) {
        const script = `require 'json'
          require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
          STDOUT.write JSON.generate(JSON.parse(BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios', name, 'scenario.json.erb'))}, encoding: 'UTF-8'))))`;
        const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
        assert.equal(r.status, 0, r.stderr);
        cache.set(name, JSON.parse(r.stdout));
    }
    return cache.get(name);
}

// Every sendTimedMessage of one contact, wherever its eventMappings sit.
function textsOf(node, contact, out = []) {
    if (Array.isArray(node)) node.forEach(v => textsOf(v, contact, out));
    else if (node && typeof node === 'object') {
        if (node.id === contact && Array.isArray(node.eventMappings)) {
            out.push(...node.eventMappings.map(m => m.sendTimedMessage).filter(Boolean));
        }
        Object.values(node).forEach(v => textsOf(v, contact, out));
    }
    return out;
}

function rows(name, contact, fragment, total) {
    const found = textsOf(rendered(name), contact).filter(t => t.message.includes(fragment));
    assert.equal(found.length, total, `${name} ${contact} "${fragment}"`);
    return found;
}

test('time-critical texts are urgent', () => {
    for (const [name, contact, fragment, marked, total] of URGENT) {
        const n = rows(name, contact, fragment, total).filter(t => t.urgent === true).length;
        assert.ok(n >= marked, `${name} ${contact} "${fragment}": ${n} urgent, want ${marked}`);
    }
});

test('out-of-date texts are skipped by a declared global', () => {
    for (const [name, contact, fragment, global, marked, total] of SKIP) {
        const n = rows(name, contact, fragment, total).filter(t => t.skipIfGlobal === global).length;
        assert.ok(n >= marked, `${name} ${contact} "${fragment}": ${n} skip on ${global}, want ${marked}`);
        assert.ok(Object.hasOwn(rendered(name).globalVariables, global), `${name}: ${global} is not declared`);
    }
});

// Countdown warnings shown over an open minigame: a clock is running, or a threat must be acted on
// in time. Keyed by the audit's mapping index (new mappings go last, so these stay put).
// [scenario, contact, mapping indices]
const OVER = [
  ['eh03_dead_reckoning', 'handler', [41, 42, 43, 44, 48, 49, 50]],
  ['eh04_rlyeh', 'handler', [8, 9, 35, 36, 37, 38, 39]],
  ['m03_ghost_in_the_machine', 'agent_0x99', [71, 72, 81, 86, 90, 92]],
  ['m04_critical_failure', 'agent_0x99', [17, 18, 19, 20, 103, 104, 112, 133, 135, 136, 137, 138, 139, 140, 141, 142, 157, 158]],
  ['m06_follow_the_money', 'agent_0x99_handler', [152, 153, 154]],
  ['m07_architects_gambit', 'agent_0x99', [31, 98, 182]],
  ['m08_the_mole', 'agent_0x99', [82, 98]],
  ['m09_digital_archaeology', 'agent_0x99', [168, 173]],
  ['sis02_energy', 'helen_marsh_phone', [12, 20, 21]],
  ['eh02_low_season', 'v_handler', [21, 22, 23, 24, 25, 26, 27, 28]],
];
// The demo scenario for this feature carries the flag too; its mappings are not mission rows
const DEMO = 'test_timed_text_default_hold';

// Every text with the flag in one scenario, as the audit ids them
function flagged(node, out = []) {
    if (Array.isArray(node)) node.forEach(v => flagged(v, out));
    else if (node && typeof node === 'object') {
        (node.timedMessages || []).forEach((t, i) => { if (t.overMinigame !== undefined) out.push([`npc:${node.id}:${i}`, t]); });
        if (Array.isArray(node.eventMappings)) {
            node.eventMappings.forEach((m, i) => { const t = m.sendTimedMessage; if (t?.overMinigame !== undefined) out.push([`map:${node.id}:${i}`, t]); });
        }
        Object.values(node).forEach(v => flagged(v, out));
    }
    return out;
}

test('only the countdown rows show over a minigame, each urgent and classed c', () => {
    const scenarios = join(root, 'scenarios');
    const using = readdirSync(scenarios).filter((name) => {
        const file = join(scenarios, name, 'scenario.json.erb');
        return name !== DEMO && existsSync(file) && /overMinigame|over_minigame/.test(readFileSync(file, 'utf8'));
    });
    const classes = readFileSync(join(root, 'tools/timed_text_chat_audit_classes.yml'), 'utf8');
    const got = [];
    for (const name of using) {
        const block = classes.split(/^(?=\S)/m).find(b => b.startsWith(`"${name}":`) || b.startsWith(`${name}:`)) || '';
        for (const [id, text] of flagged(rendered(name))) {
            assert.equal(text.overMinigame, true, `${name} ${id}`);
            assert.equal(text.urgent, true, `${name} ${id} is not urgent`);
            assert.match(block, new RegExp(`"${id}": (c\\b|\\{ class: c\\b)`), `${name} ${id} is not class c`);
            got.push(`${name} ${id}`);
        }
    }
    const want = OVER.flatMap(([name, contact, rows]) => rows.map(i => `${name} map:${contact}:${i}`));
    assert.deepEqual(got.sort(), want.sort());
});
