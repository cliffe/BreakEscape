// eh_lodge opening lesson (tmp/handover/eh/release/OPENING_LESSON_R1.md, plan §8, R1 m4, DL32 redesign in
// OPENING_LESSON_BUILD.md). Earning a cell runs onEarn.<cell> on the server, which writes lodge_lesson_who and
// lodge_lesson_what; the answer's serverGlobals are applied one by one (state-sync applyServerWrites -> writeGlobal,
// which emits global_variable_changed:<name> on a change, synchronously). Two handler mappings watch who and what;
// the first to fire sets waiting and sends the nudge, the second is held by !waiting. The handler ink teaches
// whatever who/what hold when the thread opens. Conditions go through the real safeEvaluateCondition.
// Run with: node test/js/lodge-opening-lesson.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

globalThis.window = globalThis.window || {};
window.gameState = { globalVariables: {} };
const { safeEvaluateCondition } = await import('../../public/break_escape/js/systems/npc-manager.js');

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const ink = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.ink'), 'utf8');
const compiled = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.json'), 'utf8').replace(/^\uFEFF/, '');
const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));

const npcs = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []);
const handler = npcs.find((n) => n.id === 'ded_l_handler');
const onEarn = sc.social.deduction.onEarn;
const SLOTS = { w: 'Where', o: 'Online', b: 'Bag', m: 'Mail' };
const MEMBERS = ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves'];
const CELLS = MEMBERS.flatMap((m) => Object.keys(SLOTS).map((s) => `lodge_${m}_${s}`));
const nameOf = (member) => npcs.find((n) => n.id === `ded_l_${member}`).displayName;
const LESSON_RE = /^global_variable_changed:lodge_lesson_(who|what)$/;
const lessonMaps = handler.eventMappings.filter((m) => LESSON_RE.test(m.eventPattern));
const hearsayMaps = handler.eventMappings.filter((m) => m.setGlobal && 'lodge_lesson_hs_told' in m.setGlobal);
const URGENT = ['pq_seal', 'pq_last_bell', 'pq_wrong_ko_finale', 'pq_finale', 'deduction_closed'];
const inkVars = new Set([...ink.matchAll(/^VAR (\w+)/gm)].map((m) => m[1]));
const CLIENT_BACK = ['lodge_lesson_on', 'lodge_lesson_off', 'lodge_lesson_waiting', 'lodge_lesson_n', 'eh_briefing_done'];

// ---- a small game: globals, the two mappings as the engine runs them, the server's earn -----------------------
function game(extra = {}) {
    const G = { ...sc.globalVariables, ...extra };
    window.gameState.globalVariables = G;
    const g = { G, nudges: [] };
    g.write = (name, value) => {
        const prev = G[name];
        G[name] = value;
        if (prev === value) return; // writeGlobal emits only on a change
        for (const m of handler.eventMappings) {
            if (m.eventPattern !== `global_variable_changed:${name}`) continue;
            if (!safeEvaluateCondition(m.condition, { name, value })) continue;
            for (const [k, v] of Object.entries(m.setGlobal || {})) g.write(k, v); // _applyMappingSetGlobal, synchronous
            if (m.sendTimedMessage) g.nudges.push(m.sendTimedMessage.message);
        }
    };
    // the earn answer's serverGlobals, in list order (set_global only, as run_on_earn! keeps)
    g.earn = (cell) => {
        g.write(`se_intel_${cell}`, true);
        for (const a of onEarn[cell]) if (a.type === 'set_global') g.write(a.key, a.value);
    };
    // open the handler thread or call: globals into the story, run, picks by text, client writes back
    g.talk = (knot, picks = []) => {
        const story = new Story(compiled);
        for (const [k, v] of Object.entries(G)) if (inkVars.has(k)) story.variablesState[k] = v;
        story.ChoosePathString(knot);
        const lines = [];
        const run = () => { while (story.canContinue) lines.push(story.Continue().trim()); };
        run();
        const choices = () => story.currentChoices.map((c) => c.text);
        let shown = choices();
        for (const p of picks) {
            const i = story.currentChoices.findIndex((c) => c.text.includes(p));
            assert.ok(i >= 0, `choice "${p}" offered in ${JSON.stringify(choices())}`);
            story.ChooseChoiceIndex(i);
            run();
            shown = choices();
        }
        for (const k of CLIENT_BACK) G[k] = story.variablesState[k];
        assert.equal(story.variablesState.lodge_lesson_who, G.lodge_lesson_who, 'the ink never writes who');
        assert.equal(story.variablesState.lodge_lesson_what, G.lodge_lesson_what, 'the ink never writes what');
        return { lines, text: lines.join('\n'), choices: shown };
    };
    return g;
}
const optIn = (g) => g.talk('brief_call', ['Go on', 'Talk me through']);
const lessonLine = (text) => (text.match(/That's (.+?)'s (\w+) tile\./) || []).slice(1);

// ---- structure --------------------------------------------------------------------------------------------------
test('mappings: exactly two lesson mappings (who, what) then the 10 hearsay ones, last on the handler, no cell reads', () => {
    assert.equal(lessonMaps.length, 2);
    assert.equal(hearsayMaps.length, 10);
    const tail = handler.eventMappings.slice(-12);
    assert.deepEqual(tail, [...lessonMaps, ...hearsayMaps], 'appended last, lesson pair first');
    // DL32: no handler mapping reads a cell earn global
    for (const m of handler.eventMappings) {
        assert.doesNotMatch(`${m.eventPattern} ${m.condition || ''}`, /se_intel_lodge_(quayle|menon|oduya|wrona|hargreaves)_[wobm]\b/);
    }
});

test('lesson mappings: repeatable, set only waiting, one short nudge that waits for idle and names nobody', () => {
    for (const m of [...lessonMaps, ...hearsayMaps]) {
        const t = m.sendTimedMessage;
        assert.ok(t, 'sends a timed text');
        // the nudge is under 90 characters; R1's hearsay text is 92 (R1 counted 88), kept word for word
        assert.ok(t.message.length < (lessonMaps.includes(m) ? 90 : 100), t.message);
        assert.equal(t.waitUntilIdle, true);
        assert.equal(t.skipIfGlobal, 'lodge_lesson_off');
        assert.ok(!('targetKnot' in t) && !('knot' in m), 'no targetKnot: the hub routes');
        assert.doesNotMatch(t.message, /Quayle|Menon|Oduya|Wrona|Hargreaves|cultist|clean|is a sign/i);
    }
    for (const m of lessonMaps) {
        assert.ok(!m.onceOnly && !m.once, 'fires for each lesson, not once');
        assert.equal(m.cooldown, 0);
        assert.deepEqual(m.setGlobal, { lodge_lesson_waiting: true }, 'never writes who/what (server-owned)');
        for (const g of URGENT) assert.ok(m.condition.includes(`!globalVars.${g}`), `${g} guard`);
    }
    assert.equal(lessonMaps[0].sendTimedMessage.message, lessonMaps[1].sendTimedMessage.message);
});

test('onEarn: every cell writes who (the casebook row name) and what (the column), set_global only, never waiting', () => {
    assert.deepEqual(Object.keys(onEarn).sort(), [...CELLS].sort());
    for (const cell of CELLS) {
        const [, member, slot] = cell.match(/^lodge_(\w+)_([wobm])$/);
        const list = onEarn[cell];
        assert.ok(list.every((a) => a.type === 'set_global'), cell);
        assert.deepEqual(list.filter((a) => a.key === 'lodge_lesson_who').map((a) => a.value), [nameOf(member)], cell);
        assert.deepEqual(list.filter((a) => a.key === 'lodge_lesson_what').map((a) => a.value), [SLOTS[slot]], cell);
        assert.ok(!list.some((a) => a.key === 'lodge_lesson_waiting'), cell);
    }
    assert.ok(onEarn.lodge_menon_w.some((a) => a.key === 'acct_lodge_menon'), 'account grant kept');
    assert.ok(onEarn.lodge_oduya_w.some((a) => a.key === 'acct_lodge_oduya'), 'account grant kept');
    assert.doesNotMatch(ink, /~\s*lodge_lesson_(who|what)\s*=|set_global:lodge_lesson_(who|what)/, 'the ink never writes who/what');
    assert.ok(!('lodge_lesson_done' in sc.globalVariables) && !/lodge_lesson_done/.test(ink), 'the unread done flag is gone');
});

// ---- behaviour --------------------------------------------------------------------------------------------------
test('who and what always come from the same clue, whatever was earned before', () => {
    for (const a of CELLS) {
        for (const b of CELLS) {
            if (a === b) continue;
            const g = game({ lodge_lesson_on: true, eh_briefing_done: true });
            g.earn(a);
            g.G.lodge_lesson_waiting = false; // the first was taught
            g.earn(b);
            const [, member, slot] = b.match(/^lodge_(\w+)_([wobm])$/);
            assert.deepEqual([g.G.lodge_lesson_who, g.G.lodge_lesson_what], [nameOf(member), SLOTS[slot]], `${a} then ${b}`);
            assert.equal(g.nudges.length, 2, `${a} then ${b}: one nudge each (same member or same column still changes one)`);
        }
    }
    const g = game({ lodge_lesson_on: true, eh_briefing_done: true });
    g.earn('lodge_wrona_o');
    assert.deepEqual(lessonLine(g.talk('hub').text), [nameOf('wrona'), 'Online']);
});

test('one nudge per lesson: a lesson waiting holds every later cell back, the next one after the answer nudges again', () => {
    const g = optInGame();
    g.earn('lodge_quayle_b');
    assert.equal(g.nudges.length, 1);
    assert.equal(g.G.lodge_lesson_waiting, true);
    g.earn('lodge_quayle_m'); // same member: only what changes
    g.earn('lodge_hargreaves_m'); // same column: only who changes
    g.earn('lodge_menon_o'); // both change
    assert.equal(g.nudges.length, 1, 'still one nudge for the waiting lesson');
    g.talk('hub', ['It shows the sign', 'Thanks']);
    assert.equal(g.G.lodge_lesson_n, 1);
    assert.equal(g.G.lodge_lesson_waiting, false);
    g.earn('lodge_wrona_w');
    assert.equal(g.nudges.length, 2);
});

test('two clues in quick succession: one nudge, the later clue is taught, n counts lessons not cells', () => {
    const g = optInGame();
    g.earn('lodge_oduya_m');
    g.earn('lodge_wrona_b');
    assert.equal(g.nudges.length, 1);
    const open = g.talk('hub', ['It shows something else', 'Thanks']);
    assert.deepEqual(lessonLine(open.text), [nameOf('wrona'), 'Bag']);
    assert.equal(g.G.lodge_lesson_n, 1);
    assert.doesNotMatch(g.talk('hub').text, /tile\./, 'no second lesson for the skipped cell');
});

test('reopen mid-lesson (R1 m4): the knot top writes nothing, so the same lesson shows and n is unchanged', () => {
    const g = optInGame();
    g.earn('lodge_quayle_w');
    const first = g.talk('hub');
    const second = g.talk('hub');
    assert.equal(first.text, second.text);
    assert.match(first.text, /Does it show the sign\?/);
    assert.equal(g.G.lodge_lesson_n, 0);
    assert.equal(g.G.lodge_lesson_waiting, true);
    g.talk('hub', ['It shows the sign']);
    assert.equal(g.G.lodge_lesson_n, 1);
    assert.equal(g.G.lodge_lesson_waiting, false);
});

test('clue earned before opting in: no nudge then; the opt-in points at the thread and that clue is taught', () => {
    const g = game();
    g.earn('lodge_menon_o');
    assert.equal(g.nudges.length, 0, 'lesson not on yet');
    const call = optIn(g);
    assert.match(call.text, /You've found something already\. Open my thread after this call/);
    assert.doesNotMatch(call.text, /Find Professor Quayle|I'll text you/);
    assert.equal(g.G.lodge_lesson_waiting, true);
    assert.deepEqual(lessonLine(g.talk('hub').text), [nameOf('menon'), 'Online']);
    // and the next cell after that lesson still nudges
    g.talk('hub', ['It shows the sign', 'Thanks']);
    g.earn('lodge_quayle_w');
    assert.equal(g.nudges.length, 1);
});

test('nothing earned at the opt-in: the first step names Quayle and promises a text', () => {
    const g = game();
    const call = optIn(g);
    assert.match(call.text, /Find Professor Quayle in the library/);
    assert.match(call.text, /When you've found something, I'll text you\./);
    assert.equal(g.G.lodge_lesson_waiting, false);
});

test('skip path is silent: no nudge, no hearsay text, no lesson in the thread', () => {
    const g = game();
    const call = g.talk('brief_call', ['Go on', "I'll work it out myself"]);
    assert.match(call.text, /It's all in your casebook/);
    assert.equal(g.G.lodge_lesson_off, true);
    for (const c of ['lodge_quayle_b', 'lodge_hargreaves_b', 'lodge_menon_w', 'lodge_wrona_m']) g.earn(c);
    assert.equal(g.nudges.length, 0);
    for (const m of hearsayMaps) assert.equal(safeEvaluateCondition(m.condition, { value: true }), false);
    const hub = g.talk('hub');
    assert.doesNotMatch(hub.text, /tile\./);
    assert.ok(hub.choices.includes('Nothing for now.'));
});

test('last bell guard: no nudge after an urgent global, and a waiting lesson never stands in front of Go below', () => {
    for (const urgent of ['pq_seal', 'pq_last_bell', 'pq_wrong_ko_finale']) {
        const g = optInGame();
        g.G[urgent] = true;
        g.earn('lodge_oduya_b');
        assert.equal(g.nudges.length, 0, urgent);
        g.G.lodge_lesson_waiting = true; // a nudge queued before the bell
        const hub = g.talk('hub');
        assert.doesNotMatch(hub.text, /tile\./, urgent);
        assert.ok(hub.choices.includes('Go below'), `${urgent}: ${hub.choices}`);
    }
    for (const urgent of URGENT) {
        window.gameState.globalVariables = { ...sc.globalVariables, lodge_lesson_on: true, [urgent]: true };
        for (const m of [...lessonMaps, ...hearsayMaps]) assert.equal(safeEvaluateCondition(m.condition, { value: 'Bag' }), false, urgent);
    }
});

test('stops after three: lessons 1-3 then nothing, even with waiting forced on', () => {
    const g = optInGame();
    const said = [];
    for (const [cell, pick] of [['lodge_quayle_b', 'It shows the sign'], ['lodge_hargreaves_b', 'something else'], ['lodge_menon_o', 'It shows the sign']]) {
        g.earn(cell);
        said.push(g.talk('hub', [pick]).text);
        if (g.G.lodge_lesson_n < 3) g.talk('hub', []);
    }
    assert.equal(g.G.lodge_lesson_n, 3);
    assert.equal(g.nudges.length, 3);
    assert.match(said[0], /One proves nothing/);
    assert.match(said[1], /Three ruled out, and they can't reach two any more/);
    assert.match(said[2], /That's the lot/);
    g.earn('lodge_wrona_m');
    assert.equal(g.nudges.length, 3, 'no fourth nudge');
    g.G.lodge_lesson_waiting = true;
    assert.doesNotMatch(g.talk('hub').text, /tile\./);
});

test('stop part-way: "That\'s enough lessons" ends the nudges', () => {
    const g = optInGame();
    g.earn('lodge_quayle_b');
    g.talk('hub', ['It shows the sign', "That's enough lessons"]);
    assert.equal(g.G.lodge_lesson_off, true);
    g.earn('lodge_wrona_w');
    assert.equal(g.nudges.length, 1);
});

test('the call before the first real choice stays short: at most 145 words and 6 body lines, no ink braces shown', () => {
    const g = game({ call_answer_seconds: 3 });
    const story = new Story(compiled);
    story.ChoosePathString('brief_call');
    while (story.canContinue) story.Continue();
    story.ChooseChoiceIndex(story.currentChoices.findIndex((c) => c.text.includes('Go on')));
    const body = [];
    while (story.canContinue) body.push(story.Continue().trim());
    const words = body.join(' ').split(/\s+/).filter(Boolean).length;
    assert.ok(words <= 145, `${words} words`);
    assert.ok(body.length <= 7, `${body.length} lines`);
    assert.ok(body.every((l) => !l.includes('{')));
    assert.ok(g);
});

function optInGame() {
    const g = game();
    optIn(g);
    assert.equal(g.G.lodge_lesson_on, true);
    return g;
}
