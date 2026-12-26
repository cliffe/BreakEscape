// m08 blind-playtest fixes: audit_case refusal hint, accurate ATHENA attribution,
// softened early Nightshade tells, PIN hops. Run with: node test/js/m08-blind-fixes.test.mjs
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
const dir = join(root, 'scenarios/m08_the_mole');
const read = (p) => readFileSync(join(dir, p), 'utf8').replace(/^﻿/, '');
const DIR = read('ink/m08_director_netherton.json');
const ERB = read('scenario.json.erb');

test('audit_case refusal escalates to a concrete hint on the fourth ask', () => {
    // stopping block is per-story-state: run four visits in one story
    const s = new Story(DIR);
    s.variablesState.found_badge_audit = true;
    s.variablesState.found_timeline = true;
    const texts = [];
    for (let i = 0; i < 4; i++) {
        s.ChoosePathString('audit_case');
        const o = [];
        while (s.canContinue) o.push(s.Continue().trim());
        texts.push(o.join('\n'));
    }
    assert.match(texts[3], /Vector on the operations floor, Nightshade in the Crypto Lab/);
    assert.notEqual(texts[3], texts[2]);
});

test('PIN device: briefing carries no line, the dossier does, no choice credits ATHENA', () => {
    const ink = read('ink/m08_director_netherton.ink');
    assert.doesNotMatch(ink, /ATHENA says he never signed/);
    assert.doesNotMatch(ink, /ATHENA's log has his PIN device/);
    assert.match(ink, /Nightshade. Too calm. Too steady./); // R2 slice 2 (m13): the PIN clause had no source
    const brief = read('ink/m08_opening_briefing.ink');
    assert.doesNotMatch(brief, /PIN device/);
    assert.match(ERB, /Flag: a PIN device signed out since St\. Catherine's, never returned/);
    const conf = read('ink/m08_nightshade_confrontation.ink');
    assert.doesNotMatch(conf, /ATHENA still has it signed out/);
    assert.doesNotMatch(conf, /signed out to you/); // R2 slice 2 (m13)
});

test('early tells no longer name the lab or the ideology', () => {
    assert.doesNotMatch(ERB, /entropy as a moral position/);
    const note = ERB.match(/"text": "MINE\. Not for the file[^"]*"/)[0];
    assert.doesNotMatch(note, /Cryptography Lab/);
    const ph = read('ink/m08_suspect_phantom.ink');
    assert.doesNotMatch(ph, /terminal 03 in the Cryptography Lab|from Cryptography Lab terminal 03/i);
    // the evidence chain still names the lab: auth log and door audit
    assert.match(ERB, /Cryptography Lab terminal 03  OPEN/);
    assert.match(ERB, /Crypto Lab door CL-1|CL-1/);
});

test('every PIN is found away from its door', () => {
    // pin -> [room holding the door, room holding the clue]
    const roomOf = (idRe) => {
        const idx = ERB.search(idRe);
        const before = ERB.slice(0, idx);
        const names = [...before.matchAll(/^    "(main_lobby|director_office|operations_floor|intel_analysis|server_room|security_archives|cryptography_lab|interrogation_room|break_room)": \{/gm)];
        return names.length ? names[names.length - 1][1] : null;
    };
    assert.equal(roomOf(/"id": "badge_printer"/), 'main_lobby');
    assert.equal(roomOf(/"id": "password_sticky_note"/), 'break_room');
    assert.equal(roomOf(/"id": "director_safe"/), 'director_office');
    assert.equal(roomOf(/"id": "nightshade_personnel_record"/), 'operations_floor');
    assert.equal(roomOf(/"id": "interrogation_suite_code"/), 'director_office');
});

test('Nightshade scene resumes in the hub on a reload once the scene has opened', () => {
    const J = read('ink/m08_nightshade_confrontation.json');
    const run = (opened) => {
        const s = new Story(J);
        s.variablesState.nightshade_scene_opened = opened;
        s.ChoosePathString('start');
        const out = [];
        while (s.canContinue) out.push(s.Continue().trim());
        return { out: out.join('\n'), choices: s.currentChoices.map((c) => c.text) };
    };
    const fresh = run(false);
    assert.match(fresh.out, /The room records everything/);
    const resumed = run(true);
    assert.doesNotMatch(resumed.out, /The room records everything/);
    assert.ok(resumed.choices.some((c) => /Two people are dead/.test(c)), 'hub topics offered');
    // PX T3: the topics open with a line on screen, never a blank speech area.
    assert.match(resumed.out, /^Narrator: Nightshade hasn't moved from the table\./);
    // stepping out at the choice still has a line of its own
    const held = new Story(J);
    Object.assign(held.variablesState, { nightshade_scene_opened: true, held_at_choice: true });
    held.ChoosePathString('start');
    const h = [];
    while (held.canContinue) h.push(held.Continue().trim());
    assert.ok(h.join('').length > 0);
    assert.doesNotMatch(h.join('\n'), /hasn't moved from the table/);
    // first choice sets the latch
    const s = new Story(J);
    s.ChoosePathString('start');
    while (s.canContinue) s.Continue();
    // Reading the wall is not the case put to him yet: a reload here must still
    // replay the opening, or his admission is lost.
    s.ChooseChoiceIndex(s.currentChoices.findIndex((c) => /Read the wall/.test(c.text)));
    while (s.canContinue) s.Continue();
    assert.equal(s.variablesState.nightshade_scene_opened, false);
    assert.deepEqual(s.currentChoices.map((c) => c.text), [
        '(Point to the root log.)', '(Point to the mail to the Architect.)', '(Say nothing.)'
    ]);
    // He argues with the root log: no latch yet, and only the mail (or the print) is offered.
    s.ChooseChoiceIndex(0);
    while (s.canContinue) s.Continue();
    assert.equal(s.variablesState.nightshade_scene_opened, false);
    assert.deepEqual(s.currentChoices.map((c) => c.text), ['(Put the mail to the Architect on the table.)']);
    s.ChooseChoiceIndex(0);
    s.Continue();
    s.Continue();
    assert.equal(s.variablesState.nightshade_scene_opened, true);
    assert.equal(s.variablesState.nightshade_broken_by, 'pressed');
    // declared as a synced global in the scenario
    assert.match(ERB, /"nightshade_scene_opened": false/);
    assert.match(ERB, /"nightshade_broken_by": ""/);
    // the fate latches still win over the resume divert
    const f = new Story(J);
    f.variablesState.nightshade_scene_opened = true;
    f.variablesState.fate_decided = true;
    f.ChoosePathString('start');
    const t = [];
    while (f.canContinue) t.push(f.Continue().trim());
    assert.match(t.join('\n'), /police come|expecting you upstairs|Leave him|^$/);
});

// ---- part 2 ----
const NS = read('ink/m08_nightshade_confrontation.json');

function runAuditRight(vars) {
    const s = new Story(DIR);
    Object.assign(s.variablesState, { suite_code: '5386', ...vars });
    s.ChoosePathString('audit_right');
    const out = [];
    while (s.canContinue) out.push(s.Continue().trim());
    // Slice 3: the reading follows the minute question; pick the right minute to reach it.
    const right = s.currentChoices.findIndex(c => /^10:38/.test(c.text));
    assert.ok(right >= 0, 'the minute question offers the right minute');
    s.ChooseChoiceIndex(right);
    while (s.canContinue) out.push(s.Continue().trim());
    return out.join('\n');
}

test('Director does not repeat the suite code or the Okafor evaluation once the player has them', () => {
    const none = runAuditRight({ all_flags_submitted: true });
    assert.match(none, /The code is 5386/);
    assert.match(none, /Dr Okafor's evaluation is in my safe\. Read it before you face him/);
    assert.doesNotMatch(none, /code card/);

    const both = runAuditRight({ all_flags_submitted: true, suite_code_found: true, found_nightshade_profile: true });
    assert.doesNotMatch(both, /5386|Okafor|code card/);
    assert.match(both, /The chain is in\. He goes down to the suite now\./);

    const codeOnly = runAuditRight({ suite_code_found: true });
    assert.doesNotMatch(codeOnly, /5386/);
    assert.match(codeOnly, /Okafor's evaluation is in that safe as well/);
    assert.doesNotMatch(codeOnly, /code card/);

    const evalOnly = runAuditRight({ found_nightshade_profile: true });
    assert.match(evalOnly, /The code is 5386/);
    assert.doesNotMatch(evalOnly, /Okafor/);
});

test('Director reads-it-himself branch gates the same repeats', () => {
    const run = (vars) => {
        const s = new Story(DIR);
        Object.assign(s.variablesState, { suite_code: '5386', found_access_logs: true, deduction_wrong_calls: 2, audit_reply: 3, ...vars });
        s.ChoosePathString('audit_wrong');
        const out = [];
        while (s.canContinue) out.push(s.Continue().trim());
        return out.join('\n');
    };
    assert.match(run({}), /suite code is in my safe, with Dr Okafor's evaluation/);
    assert.doesNotMatch(run({ suite_code_found: true, found_nightshade_profile: true }), /safe|Okafor/);
});

test('"Not yet" at the disposition returns to the disposition, not the top of the scene', () => {
    const s = new Story(NS);
    s.variablesState.fate_decided = false;
    s.ChoosePathString('the_choice');
    while (s.canContinue) s.Continue();
    const notYet = s.currentChoices.findIndex(c => /^Not yet/.test(c.text));
    assert.ok(notYet >= 0);
    s.ChooseChoiceIndex(notYet);
    // the engine reads on past the exit tag, so run the story to its next stop
    while (s.canContinue) s.Continue();
    assert.equal(s.variablesState.held_at_choice, true);
    // next visit: start knot, like the room-entry mapping
    s.ChoosePathString('start');
    const first = s.Continue().trim();
    // re-entry is one short line that keeps the ending warning, not the full narration
    assert.match(first, /disposition screen is waiting/);
    assert.match(first, /the case closes/);
    assert.ok(!/The room records everything/.test(first));
    assert.ok(!/disposition screen behind you/.test(first));
    assert.ok(!s.canContinue || !/A court makes him answer/.test(s.Continue()));
    // a real choice clears the hold
    while (s.canContinue) s.Continue();
    const deal = s.currentChoices.findIndex(c => /^No deals/.test(c.text));
    s.ChooseChoiceIndex(deal);
    while (s.canContinue) s.Continue();
    assert.equal(s.variablesState.held_at_choice, false);
    assert.equal(s.variablesState.nightshade_arrested, true);
});

test('debrief "picked a locker" line only follows a seen lockpick, never a key', () => {
    const bg = read('ink/m08_background_agent.ink');
    // m08 fixes v2: being caught only warns. No ink sets the seen-picked global; the one setter is the
    // HaX mapping on a lock that a pick (never a key) has actually opened, after the warning.
    assert.match(bg, /~ locker_warned = true/);
    assert.doesNotMatch(bg, /~ locker_seen_picked = true|set_global:locker_seen_picked/);
    assert.match(ERB, /eventPattern: "item_unlocked", condition: "data\.method === 'lockpick' &&[^"]*globalVars\.locker_warned === true[^"]*", onceOnly: true, setGlobal: \{ locker_seen_picked: true \}/);
    assert.equal((ERB.match(/locker_seen_picked: true|"locker_seen_picked": true/g) || []).length, 1);
    // the only catch trigger is the lockpick-in-view mapping; keys go to the key minigame, which never runs it
    const m = ERB.match(/"eventPattern": "lockpick_used_in_view",\s*"targetKnot": "on_locker_picked"/);
    assert.ok(m);
    assert.equal((ERB.match(/targetKnot": "on_locker_picked"/g) || []).length, 1);
});

test('Phantom stub question is gated on reading the stub, which sets the global', () => {
    assert.match(ERB, /"id": "phantom_boarding_stub"[\s\S]*?"onRead": \{ "setVariable": \{ "read_phantom_stub": true \} \}/);
    assert.match(ERB, /"read_phantom_stub": false/);
    const ph = read('ink/m08_suspect_phantom.ink');
    assert.match(ph, /\{ read_phantom_stub and not asked_stub \}/);
    assert.doesNotMatch(ph, /\{ gave_locker_key and not asked_stub \}/);
});

test('the evidence picked changes how he answers and what breaks him', () => {
    const J = read('ink/m08_nightshade_confrontation.json');
    const play = (vars, picks) => {
        const s = new Story(J);
        for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
        s.ChoosePathString('start');
        const out = [];
        const run = () => { while (s.canContinue) out.push(s.Continue().trim()); };
        run();
        for (const p of picks) {
            const i = s.currentChoices.findIndex((c) => p.test(c.text));
            assert.ok(i >= 0, `${p} offered, got ${s.currentChoices.map((c) => c.text).join(' | ')}`);
            s.ChooseChoiceIndex(i);
            run();
        }
        return { s, text: out.join('\n') };
    };
    const mail = play({}, [/Point to the mail/]);
    assert.equal(mail.s.variablesState.nightshade_broken_by, 'mail');
    const print = play({ nightshade_print_lifted: true }, [/Point to the thumbprint/]);
    assert.equal(print.s.variablesState.nightshade_broken_by, 'print');
    // the opening does not bring the print up again
    assert.equal(print.text.match(/thumb/gi).length, 1);
    const ticket = play({ go_bag_lining_known: true }, [/Helena ticket/, /Put the mail/]);
    assert.equal(ticket.s.variablesState.nightshade_broken_by, 'pressed');
    // his flight answer is heard once: the hub question retires
    assert.equal((ticket.text.match(/running would have been a confession/gi) || []).length, 1);
    assert.ok(!ticket.s.currentChoices.some((c) => /flight|holdall|Montana|bag/i.test(c.text)));
    // pressed: the closing answer credits the player's proof, not the thumbprint
    assert.match(ticket.text, /caught by someone who could prove it/);
    // no ticket after a tidy or the clear-out he was let finish
    for (const v of [{ nightshade_tidied: true }, { clearout_outcome: 'let' }]) {
        const { s } = play({ go_bag_lining_known: true, ...v }, []);
        assert.ok(!s.currentChoices.some((c) => /Helena/.test(c.text)));
    }
});
