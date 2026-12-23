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
    assert.match(open, /The boardroom next\. SC-4471's post is in there: put a name to it\. Then the emergency comms relay/);
    assert.doesNotMatch(open, /^Boardroom\. The emergency comms relay\.$/m);
    const named = lines('hint_press_terminal', { ...OPENED, insider_identified: true });
    assert.doesNotMatch(named, /SC-4471/);
    assert.match(named, /^Boardroom\. The emergency comms relay\.$/m);
});

test('not sure whose badge, both logs read: HaX says a name is missing and where to get it, and never sends the player to a man who is out cold', () => {
    const READ = { ...OPENED, inspected_asset_post: true };
    // doors_nudge is a tunnel: entered on its own it has nowhere to return to, which ink reports as an error after the text
    const nudge = vars => {
        const st = new Story(json);
        st.BindExternalFunction('player_name', () => 'Agent');
        const errors = [];
        st.onError = e => errors.push(e);
        for (const [k, v] of Object.entries(vars)) st.variablesState[k] = v;
        st.ChoosePathString('doors_nudge');
        let out = '';
        while (st.canContinue) out += st.Continue();
        assert.ok(errors.every(e => /tunnel onwards/.test(e)), errors.join());
        return out;
    };
    assert.match(nudge(READ), /What you haven't got is a name/);
    const second = extra => nudge({ ...READ, doors_tier: 6, doors_asks: 1, ...extra });
    assert.match(second({}), /night rota's in the security office\. Or go and ask the man on the post\./);
    const ko = second({ night_security_supervisor_ko: true });
    assert.match(ko, /night rota's in the security office\./);
    assert.doesNotMatch(ko, /ask the man/);
    assert.doesNotMatch(nudge({ ...READ, reeves_known: true }), /haven't got is a name/);
});

test('badge named: HaX offers the talk or the relay, the talk alone before the decision, and neither talk once he is out cold', () => {
    assert.match(lines('badge_named_reeves', DECIDED), /He's still there\. Talk to him, or go straight to the relay\./);
    assert.match(lines('badge_named_reeves', { ransom_decision_made: false }), /He's still there\. Your call how you handle him\./);
    const ko = lines('badge_named_reeves', { ...DECIDED, night_security_supervisor_ko: true });
    assert.match(ko, /He's out cold, so he'll keep\. The comms relay's next\./);
    assert.doesNotMatch(ko, /still there|stood next to|Talk to him/);
    assert.doesNotMatch(lines('badge_named_reeves', { ransom_decision_made: false, night_security_supervisor_ko: true }), /relay's next/);
});

test('remind me: with the lockbox next, HaX sends the player there and nowhere else', () => {
    const shut = lines('general_advice', DECIDED);
    assert.match(shut, /lockbox/);
    assert.doesNotMatch(shut, /drill/);
    assert.match(lines('general_advice', { ...DECIDED, ransom_decision_made: false }), /override held those doors/, 'before the decision the nudge still comes');
    for (const cover_burned of [true, false]) {
        const opened = lines('general_advice', { ...OPENED, cover_burned });
        assert.match(opened, /boardroom next\. SC-4471's post is in there/, 'badge open but not named: the name, then the relay');
        assert.doesNotMatch(opened, /last step/);
        const sent = lines('general_advice', { ...OPENED, cover_burned, relay_decision_sent: true });
        assert.match(sent, /relay's still open/);
        assert.doesNotMatch(sent, /SC-4471|drill/, 'relay sent: only the way to close it');
    }
    assert.match(lines('general_advice', { ...OPENED, insider_identified: true }), /last step/);
});

test('remind me: with the Deployment Log filed, HaX no longer sends the player to the handover board', () => {
    const early = { cover_burned: true, reached_security_office: true, val_opened_office: true, flag_ssh_submitted: true };
    assert.match(lines('general_advice', early), /handover room board logs drills/);
    assert.doesNotMatch(lines('general_advice', { ...early, flag_proftpd_submitted: true }), /handover room/);
});

test('standing in the boardroom, HaX neither sends the player there nor hints at its keypad', () => {
    const inside = { ...OPENED, in_conference_room: true };
    for (const knot of ['general_advice', 'hint_press_terminal']) {
        assert.match(lines(knot, inside), /post is in there with you\. Put a name to it, then use the emergency comms relay\./);
        const named = lines(knot, { ...inside, insider_identified: true });
        assert.match(named, /emergency comms relay, in there with you\./);
        for (const t of [lines(knot, inside), named]) assert.doesNotMatch(t, /boardroom next|^Boardroom\.|keypad|diary/im);
    }
    // Been in and left again: the door is no puzzle any more
    assert.doesNotMatch(lines('general_advice', { ...OPENED, inspected_asset_post: true }), /keypad|diary/);
    assert.match(lines('general_advice', { ...OPENED, insider_identified: true }), /keypad/);
});

// Ask twice in one conversation, as a stuck player does
function secondAsk(vars) {
    const st = new Story(json);
    st.BindExternalFunction('player_name', () => 'Agent');
    for (const [k, v] of Object.entries(vars)) st.variablesState[k] = v;
    let out = '';
    for (let i = 0; i < 2; i++) {
        out = '';
        st.ChoosePathString('general_advice');
        while (st.canContinue) out += st.Continue();
    }
    return out;
}

// "I know whose badge SC-4471 is.", then "I'm not sure yet.", twice
function notSure(vars) {
    const st = new Story(json);
    st.BindExternalFunction('player_name', () => 'Agent');
    for (const [k, v] of Object.entries(vars)) st.variablesState[k] = v;
    let out = '';
    for (let i = 0; i < 2; i++) {
        st.ChoosePathString('name_the_badge');
        while (st.canContinue) st.Continue();
        st.ChooseChoiceIndex(st.currentChoices.findIndex(c => c.text === "I'm not sure yet."));
        out = '';
        while (st.canContinue) out += st.Continue();
    }
    return out;
}

test('Ward 3 live and the pump already pulled: HaX says Doyle has it, not to go and start', () => {
    const t = lines('general_advice', { ...OPENED, ransom_decision_made: false, bed2_crisis_live: true, bed2_pump_isolated: true });
    assert.match(t, /Doyle's resetting it now/);
    assert.doesNotMatch(t, /Ward 3 first/);
});

test('which pump is theirs: offered while the strike is live, gone once the pump is off the network', () => {
    const offered = (isolated) => {
        const st = new Story(json);
        st.BindExternalFunction('player_name', () => 'Agent');
        const vars = { ...OPENED, ransom_decision_made: false, bed2_crisis_live: true, bed2_pump_isolated: isolated };
        for (const [k, v] of Object.entries(vars)) st.variablesState[k] = v;
        st.ChoosePathString('support_hub');
        while (st.canContinue) st.Continue();
        return st.currentChoices.some(c => /one of the Ward 3 pumps is theirs/.test(c.text));
    };
    assert.equal(offered(false), true);
    assert.equal(offered(true), false);
});

test('after the strike, the key-drive text names the offline keys while they are missing', () => {
    const rows = readFileSync(join(DIR, 'scenario.json.erb'), 'utf8').split('\n').filter(l => l.includes("Ghost's key drive next"));
    assert.equal(rows.length, 2);
    assert.match(rows[0], /Then the Recovery Console\./);
    assert.match(rows[1], /Then the offline keys, in the emergency store safe\./);
});

test('remind me, asked twice: the keypad code is pointed at once, and never from inside the boardroom', () => {
    const after = secondAsk({ ...OPENED, read_night_rota: true });
    assert.equal(after.split("Kim's desk diary").length - 1, 1);
    // Ghost's log filed, restore choice open: the hints are there for a player who says they don't know whose badge it is
    const before = { ...OPENED, ransom_decision_made: false, read_night_rota: true };
    assert.match(notSure(before), /The boardroom is a post too\. Kim's desk diary has the keypad code\./);
    assert.match(notSure({ ...before, in_conference_room: true }), /The boardroom's is in there with you\./);
    for (const v of [before, OPENED]) assert.doesNotMatch(secondAsk({ ...v, read_night_rota: true, in_conference_room: true }), /keypad|diary/);
});

test('restore choice open: HaX sends the player to the restore, not the badge, until it is made', () => {
    const open = { ...OPENED, ransom_decision_made: false, flag_ghost_log_submitted: true, read_night_rota: true };
    for (const m of [false, true]) {
        const t = secondAsk({ ...open, restore_manifest_obtained: m });
        assert.doesNotMatch(t, /diary|boardroom|badge/i);
        assert.match(t, /offline keys/);
    }
    assert.match(secondAsk({ ...open, ransom_decision_made: true }), /boardroom/);
});

test('post log read, player elsewhere: HaX asks for the name and no longer sends them to read it', () => {
    for (const knot of ['general_advice', 'hint_press_terminal']) {
        const t = lines(knot, { ...OPENED, read_night_rota: true, inspected_asset_post: true });
        assert.match(t, /You've read the boardroom post log\. Put a name to SC-4471\. Then the emergency comms relay, in the boardroom\./);
        assert.doesNotMatch(t, /boardroom next|keypad/);
    }
});

test("naming Reeves: the rota is only quoted to a player who has read it or heard it from Val", () => {
    const none = lines('badge_named_reeves', {});
    assert.match(none, /boardroom comms post\. And an internal phone/);
    assert.doesNotMatch(none, /rota/);
    for (const g of ['read_night_rota', 'val_named_reeves']) assert.match(lines('badge_named_reeves', { [g]: true }), /a man on nobody's rota/);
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

test('Remind me in the server room gives the server step alone; before it, the badge hint still comes', () => {
    const BEFORE = { cover_burned: true, reached_security_office: true, val_opened_office: true, dr_kim_met: true };
    const badge = /unscheduled fire drill|handover room/;
    const inside = lines('general_advice', { ...BEFORE, keycard_held: true, scanning_guide_offered: true, field_kit_connected: true });
    assert.match(inside, /^You're in the server room\./m);
    assert.doesNotMatch(inside, badge);
    assert.match(lines('general_advice', BEFORE), badge);
});
