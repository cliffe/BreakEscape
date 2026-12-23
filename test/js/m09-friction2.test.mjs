// m09 friction batch 2: identity scene can be left, dock way-in and first job always play,
// briefing wall is opt-in, safe topic reachable on first reopen, HaX texts spaced.
// Run with: node test/js/m09-friction2.test.mjs

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = join(root, 'scenarios/m09_digital_archaeology');
const erb = readFileSync(join(dir, 'scenario.json.erb'), 'utf8');
const hax = readFileSync(join(dir, 'ink/m09_phone_agent0x99.ink'), 'utf8');
const brief = readFileSync(join(dir, 'ink/m09_briefing.ink'), 'utf8');

const knot = (src, name) => {
    const i = src.indexOf(`=== ${name} ===`);
    assert.ok(i >= 0, `knot ${name}`);
    const j = src.indexOf('\n=== ', i + 5);
    return src.slice(i, j < 0 ? undefined : j);
};

test('identity scene calls are not forced, so the player can leave', () => {
    for (const ev of ['global_variable_changed:flag3_submitted", "value === true && globalVars.nightshade_file_held',
                      'global_variable_changed:hand_matched", "value === true && globalVars.flag3_submitted',
                      'room_entered", "globalVars.flag3_submitted && globalVars.nightshade_file_held']) {
        const at = erb.indexOf(ev);
        assert.ok(at > 0, ev);
        const line = erb.slice(at, erb.indexOf('\n', erb.indexOf('"identity_scene"', at)));
        assert.match(line, /forced: false/);
    }
    assert.match(erb, /hax_rerings\("globalVars\.identity_scene_started && !globalVars\.identity_scene_done", "identity_resume", voiced: true, forced: false, close_ring: false\)/);
});

test('a thread opened by hand resumes a pending identity scene', () => {
    const start = knot(hax, 'start');
    const resume = start.indexOf('-> identity_resume');
    const guard = start.indexOf('hax_voiced_scene_pending()');
    assert.ok(resume > 0 && guard > 0 && resume < guard);
});

test('the Albion detail is an opt-in pick after the confession', () => {
    const b = hax.slice(hax.indexOf('= back_to_work'), hax.indexOf('= albion'));
    assert.match(b, /\+ \[Tell me about the notice\.\]\s+-> albion/);
    assert.match(b, /\+ \[Understood\.\]\s+#exit_conversation/);
    assert.ok(!/^-> albion/m.test(b));
});

test('dock: the job line plays before any optional pick', () => {
    const d = knot(hax, 'dock');
    const job = d.indexOf('use the laptop in the reading room');
    const who = d.indexOf('[Who else is inside?]');
    const done = d.indexOf('#set_global:dock_done:true');
    assert.ok(job > 0 && who > job && done > 0 && done < who);
    assert.match(d, /\+ \[On my way\.\]/);
});

test('briefing: the four officers are named once, in the team topic or at the close', () => {
    const line = 'Quintero leads on the ground. Kowalczyk breaches. Malhotra runs comms. Arakawa talks to the Americans.';
    assert.equal(brief.split(line).length - 1, 2);
    assert.ok(knot(brief, 'team_topic').includes(line));
    assert.match(knot(brief, 'close'), /\{ not asked_team:\s*Director Magnus Netherton: Quintero leads on the ground\./);
});

test('briefing: the wall recital is an opt-in hub topic, not on the default path', () => {
    const w = knot(brief, 'the_wall');
    assert.match(w, /-> wall_cards/);
    assert.match(knot(brief, 'questions'), /\[Walk me through the wall\.\]\s+~ asked_wall = true\s+-> the_wall/);
    const core = knot(brief, 'start') + knot(brief, 'the_suspect') + knot(brief, 'the_team');
    assert.ok(!/-> the_wall|-> wall_cards|-> questions/.test(core), 'core never diverts into a topic');
    assert.ok(brief.includes('=== wall_cards ==='));
    assert.ok(brief.includes('=== last_two ==='));
});

test('briefing: the answer menu offers the hub once and still sets the answer global', () => {
    const a = knot(brief, 'the_answer');
    assert.match(a, /\+ \{ not asked_more \} \[Before I answer, a few questions\.\]\s+~ asked_more = true\s+-> questions/);
    assert.match(a, /#set_global:raid_team_answer:quintero/);
    assert.match(a, /#set_global:raid_team_answer:kowalczyk/);
    assert.match(knot(brief, 'questions'), /\+ \[That's enough\.\]\s+-> the_answer/);
});

test('afterwards ends in the hub so the safe topic shows on the first reopen', () => {
    const a = knot(hax, 'afterwards');
    assert.match(a, /\+ \[Understood\.\]\s+-> support_hub/);
});

test('HaX texts around the cage, cabinet and file pickup are at least 5 s apart', () => {
    assert.match(erb, /"That cabinet takes a print\. She stamps everything\.", delay: 2000, msg_delay: 8000,/);
    assert.match(erb, /"A print lock has one weakness\.[^"]*", delay: 2000, msg_delay: 8000\)/);
    assert.match(erb, /"Asking won't do it\. Show her something\.", delay: 16000\)/);
});
