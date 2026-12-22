// m02 PX lift, live run 4: HaX's status answers name the step the player's own list has open, one place at a time,
// and the key-drive text waits out the whole Ward 3 emergency. Run with: node test/js/m02-hax-next-step.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const json = readFileSync(join(DIR, 'ink/m02_phone_agent0x99.json'), 'utf8').replace(/^\uFEFF/, '');

function lines(knot, vars) {
    const st = new Story(json);
    st.BindExternalFunction('player_name', () => 'Agent');
    for (const [k, v] of Object.entries(vars)) st.variablesState[k] = v;
    st.ChoosePathString(knot);
    let out = '';
    while (st.canContinue) out += st.Continue();
    return out;
}
const DECIDED = { cover_burned: true, reached_security_office: true, val_opened_office: true, flag_ssh_submitted: true, flag_proftpd_submitted: true,
    flag_database_submitted: true, restore_manifest_obtained: true, ransom_decision_made: true };
const OPENED = { ...DECIDED, flag_ghost_log_submitted: true, insider_badge_id_found: true };

test("what's left: naming the badge comes before the relay while it is open, and goes once he is named", () => {
    const open = lines('hint_press_terminal', OPENED);
    assert.match(open, /Put a name to SC-4471 first\. Then the boardroom/);
    assert.doesNotMatch(open, /^Boardroom\. The emergency comms relay\.$/m);
    const named = lines('hint_press_terminal', { ...OPENED, insider_identified: true });
    assert.doesNotMatch(named, /SC-4471/);
    assert.match(named, /^Boardroom\. The emergency comms relay\.$/m);
});

test('remind me: with the lockbox next, HaX sends the player there and nowhere else', () => {
    const shut = lines('general_advice', DECIDED);
    assert.match(shut, /lockbox/);
    assert.doesNotMatch(shut, /drill/);
    assert.match(lines('general_advice', { ...DECIDED, ransom_decision_made: false }), /drill/, 'before the decision the nudge still comes');
    for (const cover_burned of [true, false]) {
        const opened = lines('general_advice', { ...OPENED, cover_burned });
        assert.match(opened, /SC-4471 first\. Then the boardroom/, 'badge open but not named: the name, then the relay');
        assert.doesNotMatch(opened, /last step/);
        const sent = lines('general_advice', { ...OPENED, cover_burned, relay_decision_sent: true });
        assert.match(sent, /relay's still open/);
        assert.doesNotMatch(sent, /SC-4471|drill/, 'relay sent: only the way to close it');
    }
    assert.match(lines('general_advice', { ...OPENED, insider_identified: true }), /last step/);
});

test('the key-drive text waits for the end of the Ward 3 emergency, arrest included', () => {
    const src = readFileSync(join(DIR, 'scenario.json.erb'), 'utf8');
    const row = src.slice(src.indexOf('F1: the key-drive pairing text')).split('sendTimedMessage')[0];
    assert.match(row, /"holdWhileGlobal": "bed2_ward_busy"/);
    // Every way the crisis ends clears it, or the text would never come
    const over = src.split('\n').filter(l => l.includes('"bed2_crisis_over": true') && l.includes('setGlobal'));
    assert.ok(over.length >= 4);
    for (const l of over) assert.match(l, /"bed2_ward_busy": false/);
});
