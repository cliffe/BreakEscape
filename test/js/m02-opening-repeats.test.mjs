// m02 PX lift, live run 5: the opening does not say the same thing twice, and the HUD names the step the player is on.
// Run with: node test/js/m02-opening-repeats.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const src = readFileSync(join(DIR, 'scenario.json.erb'), 'utf8');

function story(file) {
    const st = new Story(readFileSync(join(DIR, 'ink', file), 'utf8').replace(/^\uFEFF/, ''));
    st.onError = () => {};
    try { st.BindExternalFunction('player_name', () => 'Agent'); } catch { /* not used by this file */ }
    return st;
}
function run(st) {
    let out = '';
    while (st.canContinue) out += st.Continue();
    return out;
}
function pick(st, text) {
    const c = st.currentChoices.find(x => x.text.includes(text));
    assert.ok(c, `no choice "${text}" in: ${st.currentChoices.map(x => x.text).join(' | ')}`);
    st.ChooseChoiceIndex(c.index);
    return run(st);
}

for (const knot of ['keycard_trusted', 'leverage_payoff']) {
    test(`Gary, ${knot}: he explains the backup login when handing over the card only if he has not already`, () => {
        const fresh = story('m02_npc_gary_whitlock.json');
        fresh.ChoosePathString(knot);
        assert.match(run(fresh), /The vendor said never change it/);

        const told = story('m02_npc_gary_whitlock.json');
        told.ChoosePathString('discuss_passwords');
        assert.match(run(told), /The vendor said never change the password/);
        pick(told, 'completely normal');
        told.ChoosePathString(knot);
        const again = run(told);
        assert.doesNotMatch(again, /never change/);
        assert.match(again, /Filing cabinet, behind you/, 'and goes straight on to the cabinet');
    });
}

test('Kim giving the way to Gary drops HaX\'s text with the same directions; not asking her keeps it', () => {
    const st = story('m02_npc_sarah_kim.json');
    st.ChoosePathString('access_because');
    run(st);
    assert.equal(st.variablesState.kim_gave_route, false);
    pick(st, 'So my route is Gary');
    assert.equal(st.variablesState.kim_gave_route, true);
    const row = src.split('\n').find(l => l.includes("Kim's backing you. Gary's next"));
    assert.match(row, /"skipIfGlobal": "kim_gave_route"/);
    assert.match(src, /^\s*"kim_gave_route": false,$/m);
});

test('the wall-safe text is dropped once the player reaches the server room, where the field kit text comes', () => {
    const row = src.split('\n').find(l => l.includes("Keypad safe on Val's office wall"));
    assert.match(row, /"skipIfGlobal": "server_room_reached"/);
    const at = src.indexOf('"eventPattern": "objective_task_completed:access_server_room"');
    assert.match(src.slice(at, at + 600), /"server_room_reached": true[\s\S]*Plug your field kit/);
    assert.match(src, /^\s*"server_room_reached": false,$/m);
});

test('the ransom note task is optional, so the HUD does not hold on to it past Gary', () => {
    const at = src.indexOf('"taskId": "decode_ransomware_note"');
    assert.match(src.slice(at, src.indexOf('}', at)), /"optional": true/);
});

// Live run 6a: lines that were out of date once the restore was running.
test('Reeves asks for the wards back only until the recovery decision', () => {
    for (const [decided, want, not] of [[false, /Do get those wards back/, /coming back/], [true, /The wards are coming back, I hear/, /Do get those wards/]]) {
        const st = story('m02_npc_asset.json');
        st.variablesState.ransom_decision_made = decided;
        st.ChoosePathString('cover_hub');
        run(st);
        const said = pick(st, 'Nothing for now.');
        assert.match(said, want);
        assert.doesNotMatch(said, not);
    }
});

test("HaX's first ward text is not sent once the recovery decision is made", () => {
    const at = src.indexOf('Those are the patients at risk');
    assert.match(src.slice(at - 300, at), /!globalVars\.ransom_decision_made/);
});

// Live run 6b: the card and Gary's evening were told again, and the HUD held on to Val.
test('Kim says whose card opens the server room without explaining the reader again', () => {
    const st = story('m02_npc_sarah_kim.json');
    st.ChoosePathString('access_because');
    const said = run(st);
    assert.match(said, /That's Gary's card, not mine/);
    assert.doesNotMatch(said, /reader|already exists/);
    assert.doesNotMatch(pick(st, 'So my route is Gary'), /half past ten/);
});

test("HaX's text about the call needs no earlier line to make sense", () => {
    assert.match(src, /Someone inside the hospital rang security and pulled your booking\./);
});

test('Val opening her office completes the task to get past her, but only after the burn', () => {
    const rows = src.split('"eventPattern": "global_variable_changed:val_opened_office"').slice(1).map(r => r.slice(0, r.indexOf('\n            }')));
    const row = rows.find(r => r.includes('"completeTask": "regain_freedom_of_movement"'));
    assert.ok(row, 'a row completes the task when she opens it');
    const cond = new Function('value', 'globalVars', 'return ' + row.match(/"condition": "([^"]+)"/)[1]);
    assert.equal(cond(true, { cover_burned: true }), true);
    assert.equal(cond(true, { cover_burned: false }), false, 'before the burn the aim is still hidden');
    assert.equal(cond(false, { cover_burned: true }), false);
});
