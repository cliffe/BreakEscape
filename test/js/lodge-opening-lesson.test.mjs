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
const SLOTS = { location_0: 'Where', interests_0: 'Online', belongings_1: 'Bag' };
const MEMBERS = ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves'];
const CELLS = MEMBERS.flatMap((m) => Object.keys(SLOTS).map((s) => `tc_ded_l_${m}_${s}`));
const nameOf = (member) => npcs.find((n) => n.id === `ded_l_${member}`).displayName;
const LESSON_RE = /^global_variable_changed:lodge_lesson_(who|what)$/;
const lessonMaps = handler.eventMappings.filter((m) => LESSON_RE.test(m.eventPattern));
const hearsayMaps = handler.eventMappings.filter((m) => m.setGlobal && 'lodge_lesson_hs_told' in m.setGlobal);
const URGENT = ['pq_seal', 'pq_last_bell', 'pq_wrong_ko_finale', 'pq_finale', 'deduction_closed'];
const inkVars = new Set([...ink.matchAll(/^VAR (\w+)/gm)].map((m) => m[1]));
const CLIENT_BACK = ['lodge_lesson_on', 'lodge_lesson_off', 'lodge_lesson_waiting', 'lodge_lesson_n', 'lodge_lesson_quiet', 'eh_briefing_done', 'lodge_turn_heard'];

// ---- a small game: globals, the two mappings as the engine runs them, the server's earn -----------------------
function game(extra = {}) {
    const G = { ...sc.globalVariables, ...extra };
    window.gameState.globalVariables = G;
    const g = { G, nudges: [], pending: [] };
    // the texts that reach the phone: skipIfGlobal is read at delivery, not at the event
    g.deliver = () => g.pending.splice(0).filter((t) => !G[t.skipIfGlobal]).map((t) => t.message);
    // the handler mappings the engine would run for one event; returns how many passed their condition
    g.emit = (event, value) => {
        const name = event.replace('global_variable_changed:', '');
        let passed = 0;
        for (const m of handler.eventMappings) {
            if (m.eventPattern !== event) continue;
            if (!safeEvaluateCondition(m.condition, { name, value })) continue;
            passed += 1;
            for (const [k, v] of Object.entries(m.setGlobal || {})) g.write(k, v); // _applyMappingSetGlobal, synchronous
            if (m.sendTimedMessage) {
                g.nudges.push(m.sendTimedMessage.message);
                g.pending.push(m.sendTimedMessage);
            }
        }
        return passed;
    };
    g.write = (name, value) => {
        const prev = G[name];
        G[name] = value;
        if (prev === value) return; // writeGlobal emits only on a change
        g.emit(`global_variable_changed:${name}`, value);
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
        const tagged = {};
        const run = () => {
            while (story.canContinue) {
                lines.push(story.Continue().trim());
                for (const t of story.currentTags || []) {
                    const [, k, v] = t.match(/^set_global:(\w+):(.*)$/) || [];
                    if (k) tagged[k] = v;
                }
            }
        };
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
        const briefed = G.eh_briefing_done;
        for (const k of CLIENT_BACK) {
            const v = story.variablesState[k];
            // the engine learns of a write only through its tag
            if (v !== G[k] && k !== 'eh_briefing_done') assert.equal(tagged[k], String(v), `set_global tag for ${k}`);
            G[k] = v;
        }
        // the brief heard is an event too: a player already inside gets the turn call rung off it
        if (!briefed && G.eh_briefing_done) g.emit('global_variable_changed:eh_briefing_done', true);
        assert.equal(story.variablesState.lodge_lesson_who, G.lodge_lesson_who, 'the ink never writes who');
        assert.equal(story.variablesState.lodge_lesson_what, G.lodge_lesson_what, 'the ink never writes what');
        return { lines, text: lines.join('\n'), choices: shown };
    };
    return g;
}
// The new game's real order: the first call, then (in the foyer) the turn call, where the lesson is offered
function openingCalls(g, answer) {
    const brief = g.talk('brief_call', ['Go on', 'Go on']);
    g.write('lodge_inside', true); // no-op for a player who answered inside: eh_briefing_done rang it
    assert.equal(g.G.lodge_turn_rung, true, 'the turn call rang');
    const turn = g.talk('turn_call', ['What does that change?', answer]);
    assert.equal(g.G.lodge_turn_heard, true);
    return { brief, turn, lines: [...brief.lines, ...turn.lines], text: `${brief.text}\n${turn.text}` };
}
const optIn = (g) => openingCalls(g, 'Talk me through');
const lessonLine = (text) => (text.match(/New on (.+?)'s row in your casebook: the (\w+) card\./) || []).slice(1);

// ---- structure --------------------------------------------------------------------------------------------------
test('mappings: exactly two lesson mappings (who, what), last on the handler but for the early-fight and go-below entries, no cell reads', () => {
    assert.equal(lessonMaps.length, 2);
    assert.equal(hearsayMaps.length, 0, 'the hearsay lesson is gone');
    // Order is pinned up to the Deep One's warning text; later work appends after it (older indexes still hold)
    const pinned = handler.eventMappings.slice(0, handler.eventMappings.findIndex((m) => m.eventPattern === 'global_variable_changed:tide_deep_warned') + 1);
    // The early Deep One fights' three entries were appended after these twelve
    const early = (m) => /^global_variable_changed:lodge_(ko_deep_a|eddie_badge_read|eddie_notice_read)$/.test(m.eventPattern);
    // Everything appended after the early-fight entries belongs to the go-below stamp or its reload
    const below = (m) => /lodge_(gone_below|ready_below|fed_resumed)/.test(JSON.stringify(m));
    const at = pinned.findIndex(early);
    assert.ok(pinned.slice(at, at + 3).every(early), 'the three early-fight entries sit together');
    // 1be186da8e: the laptop text's pair (the desktop opened, then the nudge) is appended last, after the go-below entries
    const laptop = ['laptop_desktop_opened', 'global_variable_changed:lodge_laptop_nudge'];
    // The gun warning's two texts (pickup, first draw) are appended after the laptop pair
    // The Deep One's warning text (tide slice 5) is appended after the gun warning pair
    assert.deepEqual(pinned.slice(-1).map((m) => m.eventPattern), ['global_variable_changed:tide_deep_warned'], 'the tide warning is last');
    assert.deepEqual(pinned.slice(-3, -1).map((m) => m.eventPattern), ['item_picked_up:revolver', 'global_variable_changed:lodge_gun_warned'], 'the gun warning pair comes just before it');
    assert.deepEqual(pinned.slice(-5, -3).map((m) => m.eventPattern), laptop, 'the laptop pair comes just before that');
    assert.ok(pinned.slice(at + 3, -5).every(below), 'only go-below entries come between them and the laptop pair');
    const tail = pinned.slice(at - 2, at);
    assert.deepEqual(tail, lessonMaps, 'the lesson pair comes just before the early fights');
    // DL32: no handler mapping reads a cell earn global
    for (const m of pinned) {
        assert.doesNotMatch(`${m.eventPattern} ${m.condition || ''}`, /se_intel_tc_ded_l_/);
    }
});

test('lesson mappings: repeatable, set only waiting, one short nudge that waits for idle and names nobody', () => {
    for (const m of lessonMaps) {
        const t = m.sendTimedMessage;
        assert.ok(t, 'sends a timed text');
        // the nudge is under 90 characters
        assert.ok(t.message.length < 90, t.message);
        assert.equal(t.waitUntilIdle, true);
        assert.equal(t.skipIfGlobal, 'lodge_lesson_quiet');
        assert.ok(!('targetKnot' in t) && !('knot' in m), 'no targetKnot: the hub routes');
        assert.doesNotMatch(t.message, /Quayle|Menon|Oduya|Wrona|Hargreaves|cultist|clean|is a sign/i);
    }
    for (const m of lessonMaps) {
        assert.ok(!m.onceOnly && !m.once, 'fires for each lesson, not once');
        assert.equal(m.cooldown, 0);
        assert.deepEqual(m.setGlobal, { lodge_lesson_waiting: true, lodge_lesson_quiet: false }, 'never writes who/what (server-owned)');
        for (const g of URGENT) assert.ok(m.condition.includes(`!globalVars.${g}`), `${g} guard`);
    }
    assert.equal(lessonMaps[0].sendTimedMessage.message, lessonMaps[1].sendTimedMessage.message);
});

test('onEarn: every cell writes who (the casebook row name) and what (the column), set_global only, never waiting', () => {
    // coats in plain sight open with no lesson; every other earn entry is one of the cells that teach
    assert.deepEqual(Object.keys(onEarn).filter((k) => onEarn[k].some((a) => /^lodge_lesson_/.test(a.key))).sort(), [...CELLS].sort());
    for (const cell of CELLS) {
        const [, member, slot] = cell.match(/^tc_ded_l_(\w+?)_(location_0|interests_0|belongings_1)$/);
        const list = onEarn[cell];
        assert.ok(list.every((a) => a.type === 'set_global'), cell);
        assert.deepEqual(list.filter((a) => a.key === 'lodge_lesson_who').map((a) => a.value), [nameOf(member)], cell);
        assert.deepEqual(list.filter((a) => a.key === 'lodge_lesson_what').map((a) => a.value), [SLOTS[slot]], cell);
        assert.ok(!list.some((a) => a.key === 'lodge_lesson_waiting'), cell);
    }
    assert.ok(onEarn.tc_ded_l_menon_location_0.some((a) => a.key === 'acct_lodge_menon'), 'account grant kept');
    assert.ok(onEarn.tc_ded_l_oduya_location_0.some((a) => a.key === 'acct_lodge_oduya'), 'account grant kept');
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
            const [, member, slot] = b.match(/^tc_ded_l_(\w+?)_(location_0|interests_0|belongings_1)$/);
            assert.deepEqual([g.G.lodge_lesson_who, g.G.lodge_lesson_what], [nameOf(member), SLOTS[slot]], `${a} then ${b}`);
            assert.equal(g.nudges.length, 2, `${a} then ${b}: one nudge each (same member or same column still changes one)`);
        }
    }
    const g = game({ lodge_lesson_on: true, eh_briefing_done: true });
    g.earn('tc_ded_l_wrona_interests_0');
    assert.deepEqual(lessonLine(g.talk('hub').text), [nameOf('wrona'), 'Online']);
});

test('one nudge per lesson: a lesson waiting holds every later cell back, the next one after the answer nudges again', () => {
    const g = optInGame();
    g.earn('tc_ded_l_quayle_belongings_1');
    assert.equal(g.nudges.length, 1);
    assert.equal(g.G.lodge_lesson_waiting, true);
    g.earn('tc_ded_l_quayle_interests_0'); // same member: only what changes
    g.earn('tc_ded_l_hargreaves_belongings_1'); // same column: only who changes
    g.earn('tc_ded_l_menon_interests_0'); // both change
    assert.equal(g.nudges.length, 1, 'still one nudge for the waiting lesson');
    g.talk('hub', ['It does.', 'Thanks']);
    assert.equal(g.G.lodge_lesson_n, 1);
    assert.equal(g.G.lodge_lesson_waiting, false);
    g.earn('tc_ded_l_wrona_location_0');
    assert.equal(g.nudges.length, 2);
});

test('two clues in quick succession: one nudge, the later clue is taught, n counts lessons not cells', () => {
    const g = optInGame();
    g.earn('tc_ded_l_oduya_interests_0');
    g.earn('tc_ded_l_wrona_belongings_1');
    assert.equal(g.nudges.length, 1);
    const open = g.talk('hub', ['Not yet.', 'Thanks']);
    assert.deepEqual(lessonLine(open.text), [nameOf('wrona'), 'Bag']);
    assert.equal(g.G.lodge_lesson_n, 1);
    assert.doesNotMatch(g.talk('hub').text, /in your casebook: the \w+ card\./, 'no second lesson for the skipped cell');
});

test('reopen mid-lesson (R1 m4): the knot top writes nothing, so the same lesson shows and n is unchanged', () => {
    const g = optInGame();
    g.earn('tc_ded_l_quayle_location_0');
    const first = g.talk('hub');
    const second = g.talk('hub');
    assert.equal(first.text, second.text);
    assert.match(first.text, /Does their row match a line of the key now\?/);
    assert.equal(g.G.lodge_lesson_n, 0);
    assert.equal(g.G.lodge_lesson_waiting, true);
    g.talk('hub', ['It does.']);
    assert.equal(g.G.lodge_lesson_n, 1);
    assert.equal(g.G.lodge_lesson_waiting, false);
});

test('clue earned before opting in: no nudge then; the opt-in points at the thread and that clue is taught', () => {
    const g = game();
    g.earn('tc_ded_l_menon_interests_0');
    assert.equal(g.nudges.length, 0, 'lesson not on yet');
    const call = optIn(g);
    assert.match(call.text, /You've found something already\. Open my thread after this call/);
    assert.doesNotMatch(call.text, /find Professor Quayle|I'll text you/i);
    assert.equal(g.G.lodge_lesson_waiting, true);
    assert.deepEqual(lessonLine(g.talk('hub').text), [nameOf('menon'), 'Online']);
    // and the next cell after that lesson still nudges
    g.talk('hub', ['It does.', 'Thanks']);
    g.earn('tc_ded_l_quayle_location_0');
    assert.equal(g.nudges.length, 1);
});

test('nothing earned at the opt-in: the first step names Quayle and promises a text', () => {
    const g = game();
    const call = optIn(g);
    assert.match(call.text, /Find Professor Quayle in the library/);
    assert.match(call.text, /When you've found something, I'll text you\./);
    assert.equal(g.G.lodge_lesson_waiting, false);
});

test('skip path is silent: no nudge, no lesson in the thread', () => {
    const g = game();
    const call = openingCalls(g, "I'll work it out myself");
    assert.match(call.text, /Fine\. It's all in your casebook\. Call me if you're stuck\./);
    assert.equal(g.G.lodge_lesson_off, true);
    for (const c of ['tc_ded_l_quayle_belongings_1', 'tc_ded_l_hargreaves_belongings_1', 'tc_ded_l_menon_location_0', 'tc_ded_l_wrona_interests_0']) g.earn(c);
    assert.equal(g.nudges.length, 0);
    const hub = g.talk('hub');
    assert.doesNotMatch(hub.text, /in your casebook: the \w+ card\./);
    assert.ok(hub.choices.includes('Nothing for now.'));
});

test('last bell guard: no nudge after an urgent global, and a waiting lesson never stands in front of Go below', () => {
    for (const urgent of ['pq_seal', 'pq_last_bell', 'pq_wrong_ko_finale']) {
        const g = optInGame();
        g.G[urgent] = true;
        g.earn('tc_ded_l_oduya_belongings_1');
        assert.equal(g.nudges.length, 0, urgent);
        g.G.lodge_lesson_waiting = true; // a nudge queued before the bell
        const hub = g.talk('hub');
        assert.doesNotMatch(hub.text, /in your casebook: the \w+ card\./, urgent);
        assert.ok(hub.choices.includes('Go below'), `${urgent}: ${hub.choices}`);
    }
    for (const urgent of URGENT) {
        window.gameState.globalVariables = { ...sc.globalVariables, lodge_lesson_on: true, [urgent]: true };
        for (const m of lessonMaps) assert.equal(safeEvaluateCondition(m.condition, { value: 'Bag' }), false, urgent);
    }
});

test('stops after three: lessons 1-3 then nothing, even with waiting forced on', () => {
    const g = optInGame();
    const said = [];
    for (const [cell, pick] of [['tc_ded_l_quayle_belongings_1', 'It does.'], ['tc_ded_l_hargreaves_belongings_1', 'Not yet.'], ['tc_ded_l_menon_interests_0', 'It does.']]) {
        g.earn(cell);
        said.push(g.talk('hub', [pick]).text);
        if (g.G.lodge_lesson_n < 3) g.talk('hub', []);
    }
    assert.equal(g.G.lodge_lesson_n, 3);
    assert.equal(g.nudges.length, 3);
    assert.match(said[0], /One card only does that if it's the pendant/);
    assert.match(said[1], /A lifeboat medal there cancels line two/);
    assert.match(said[2], /That's the lot/);
    g.earn('tc_ded_l_wrona_interests_0');
    assert.equal(g.nudges.length, 3, 'no fourth nudge');
    g.G.lodge_lesson_waiting = true;
    assert.doesNotMatch(g.talk('hub').text, /in your casebook: the \w+ card\./);
});

test('stop part-way: "That\'s enough lessons" ends the nudges', () => {
    const g = optInGame();
    g.earn('tc_ded_l_quayle_belongings_1');
    g.talk('hub', ['It does.', "That's enough lessons"]);
    assert.equal(g.G.lodge_lesson_off, true);
    g.earn('tc_ded_l_wrona_location_0');
    assert.equal(g.nudges.length, 1);
});

// the lines heard after a call's first choice, up to its next choice or its end
function bodyAfter(knot, pick, vars) {
    const story = new Story(compiled);
    for (const [k, v] of Object.entries({ call_answer_seconds: 3, lodge_topic_mode: true, ...vars })) story.variablesState[k] = v;
    story.ChoosePathString(knot);
    while (story.canContinue) story.Continue();
    story.ChooseChoiceIndex(story.currentChoices.findIndex((c) => c.text.includes(pick)));
    const body = [];
    while (story.canContinue) body.push(story.Continue().trim());
    return body;
}
function assertShort(body, what, maxWords = 150, maxLines = 8) {
    const words = body.join(' ').split(/\s+/).filter(Boolean).length;
    // tide-story: the tide and "higher tide, stronger Dagon" (was 145 / 7); the gauge's marks are said in tide_how
    assert.ok(words <= maxWords, `${what}: ${words} words`);
    assert.ok(body.length <= maxLines, `${what}: ${body.length} lines`);
    assert.ok(body.every((l) => !l.includes('{')), what);
}

test('the calls before their first real choice stay short: at most 150 words and 8 body lines, no ink braces shown', () => {
    assert.equal(sc.globalVariables.lodge_turn_on, true);
    assertShort(bodyAfter('brief_call', 'Go on', { lodge_turn_on: true }), 'brief_call');
    assertShort(bodyAfter('turn_call', 'What does that change?', { lodge_turn_on: true }), 'turn_call');
});

test('an old save (no turn call): its one call carries the rules too, at most 180 words and 11 body lines', () => {
    // only a save made before the turn call existed, with its first call still unheard
    assertShort(bodyAfter('brief_call', 'Go on', { lodge_turn_on: false }), 'old-save brief_call', 180, 11);
});

// ---- the two-call opening ---------------------------------------------------------------------------------------
const OFFER = 'Talk me through';
// every choice a call shows, taking the first one until it ends or reaches the offer
function walk(g, knot) {
    const seen = [];
    const picks = [];
    for (;;) {
        window.gameState.globalVariables = { ...g.G };
        const story = new Story(compiled);
        for (const [k, v] of Object.entries(g.G)) if (inkVars.has(k)) story.variablesState[k] = v;
        story.ChoosePathString(knot);
        while (story.canContinue) story.Continue();
        for (const i of picks) {
            story.ChooseChoiceIndex(i);
            while (story.canContinue) story.Continue();
        }
        const now = story.currentChoices.map((c) => c.text);
        seen.push(...now);
        if (!now.length || now.some((c) => c.includes(OFFER))) break;
        picks.push(0);
    }
    window.gameState.globalVariables = g.G;
    return seen;
}
const offers = (list) => list.filter((c) => c.includes(OFFER)).length;

test('old save (lodge_turn_on false): the first call offers the lesson once, and no turn call rings', () => {
    for (const extra of [{ lodge_turn_on: false }, { lodge_turn_on: undefined }]) {
        const g = game(extra);
        assert.equal(offers(walk(g, 'brief_call')), 1);
        g.talk('brief_call', ['Go on', 'Go on', OFFER]);
        assert.equal(g.G.lodge_lesson_on, true);
        g.write('lodge_inside', true);
        g.emit('game_loaded');
        assert.ok(!g.G.lodge_turn_rung);
        assert.ok(!g.talk('hub').choices.some((c) => c.includes(OFFER)));
    }
});

test('new game: the first call never offers the lesson, the turn call does', () => {
    for (const lodge_inside of [false, true]) {
        const g = game({ lodge_inside });
        for (const first of ['Who opened it?', 'Go on']) {
            const story = game({ lodge_inside }).talk('brief_call', [first, 'Go on']);
            assert.deepEqual(story.choices, [], first);
        }
        window.gameState.globalVariables = g.G;
        assert.equal(offers(walk(g, 'brief_call')), 0);
        g.talk('brief_call', ['Go on', 'Go on']);
        assert.equal(offers(walk(g, 'turn_call')), 1);
    }
});

test('missed first call: entering the foyer rings no turn call until the first call has been heard, then once', () => {
    const g = game();
    g.write('lodge_inside', true);
    assert.equal(g.emit('game_loaded'), handler.eventMappings.filter((m) => m.eventPattern === 'game_loaded' && m.targetKnot !== 'turn_call' && safeEvaluateCondition(m.condition, {})).length);
    assert.equal(g.G.lodge_turn_rung, false);
    g.talk('brief_call', ['Go on', 'Go on']); // called back: heard now, already inside
    assert.equal(g.G.lodge_turn_rung, true);
    const rows = handler.eventMappings.filter((m) => m.targetKnot === 'turn_call');
    assert.equal(rows.length, 3);
    for (const m of rows) assert.equal(safeEvaluateCondition(m.condition, { value: true }), false, `no second ring: ${m.eventPattern}`);
});

// ---- R1 fixes: the late opt-in and the stale text ---------------------------------------------------------------
const LATE = 'Show me how the clues work';
const offersLate = (g) => g.talk('hub').choices.some((c) => c.includes(LATE));
function refusedGame() {
    const g = game({ eh_briefing_done: false });
    openingCalls(g, "I'll work it out myself");
    return g;
}

test('refused, then asked for in the thread with nothing found: same directions, and the first clue is texted', () => {
    const g = refusedGame();
    assert.ok(offersLate(g));
    const reply = g.talk('hub', ['Show me how the clues work.']);
    assert.match(reply.text, /Find Professor Quayle in the library/);
    assert.match(reply.text, /When you've found something, I'll text you\./);
    assert.ok(reply.choices.includes('Nothing for now.'));
    assert.deepEqual([g.G.lodge_lesson_on, g.G.lodge_lesson_off, g.G.lodge_lesson_waiting], [true, false, false]);
    assert.ok(!offersLate(g), 'offered once');
    g.earn('tc_ded_l_quayle_belongings_1');
    assert.equal(g.deliver().length, 1);
    assert.deepEqual(lessonLine(g.talk('hub').text), [nameOf('quayle'), 'Bag']);
});

test('refused, then asked for in the thread with one clue found: that clue is taught at once', () => {
    const g = refusedGame();
    g.earn('tc_ded_l_menon_interests_0');
    assert.equal(g.deliver().length, 0);
    const reply = g.talk('hub', [LATE]);
    assert.deepEqual(lessonLine(reply.text), [nameOf('menon'), 'Online']);
    assert.match(reply.text, /You've found something already\./);
    assert.doesNotMatch(reply.text, /after this call|I'll text you/);
    assert.equal(g.G.lodge_lesson_waiting, true);
    g.talk('hub', ['It does.']);
    g.earn('tc_ded_l_wrona_location_0');
    assert.equal(g.deliver().length, 1, 'the next clue still texts');
});

test('the late offer is only for a refusal: not before the call, not after "That\'s enough lessons", not when urgent', () => {
    assert.ok(!offersLate(game({ eh_briefing_done: true })), 'call not answered with a refusal');
    const stopped = optInGame();
    stopped.earn('tc_ded_l_quayle_belongings_1');
    stopped.talk('hub', ['It does.', "That's enough lessons"]);
    assert.ok(!offersLate(stopped));
    for (const urgent of ['pq_seal', 'pq_last_bell', 'pq_wrong_ko_finale', 'pq_finale']) {
        const g = refusedGame();
        g.G[urgent] = true;
        assert.ok(!offersLate(g), urgent);
    }
});

test('no stale text once the lesson has been read in the thread; the next clue still texts', () => {
    for (const answer of [['It does.'], ['Not yet.'], ['It does.', "That's enough lessons"]]) {
        const g = optInGame();
        g.earn('tc_ded_l_quayle_belongings_1'); // text queued, held while a chat is open
        g.talk('hub', answer);
        assert.deepEqual(g.deliver(), [], answer.join());
        if (answer.length > 1) continue;
        g.earn('tc_ded_l_wrona_location_0');
        assert.equal(g.deliver().length, 1, answer.join());
    }
});

test('a text still queued when the lessons are refused never arrives', () => {
    const g = game();
    g.pending.push(lessonMaps[0].sendTimedMessage);
    openingCalls(g, "I'll work it out myself");
    assert.deepEqual(g.deliver(), []);
});

test('after the third lesson: no queued text arrives, no new one is sent', () => {
    const g = optInGame();
    for (const cell of ['tc_ded_l_quayle_belongings_1', 'tc_ded_l_hargreaves_belongings_1', 'tc_ded_l_menon_interests_0']) {
        g.earn(cell);
        g.talk('hub', ['It does.']);
    }
    assert.equal(g.G.lodge_lesson_n, 3);
    assert.deepEqual(g.deliver(), []);
    g.earn('tc_ded_l_wrona_interests_0');
    assert.deepEqual(g.deliver(), []);
});

test('the first lesson points at the key without telling the player to open it', () => {
    const g = optInGame();
    g.earn('tc_ded_l_quayle_belongings_1');
    const { text } = g.talk('hub');
    assert.match(text, /Put their row beside the key on your board\./);
    assert.doesNotMatch(text, /\bopen\b/i);
});

function optInGame() {
    const g = game();
    optIn(g);
    assert.equal(g.G.lodge_lesson_on, true);
    return g;
}

test('the next step never names a member who has refused, gone cold or been knocked out', () => {
    const next = (extra) => {
        const g = optInGame();
        Object.assign(g.G, extra);
        g.earn('tc_ded_l_oduya_interests_0');
        return g.talk('hub', ['Not yet.']).text;
    };
    assert.match(next({}), /Next, Mei Lin Hargreaves/);
    for (const why of ['ded_l_hargreaves_show_refused', 'ded_l_hargreaves_cold', 'pq_ded_l_hargreaves_beaten']) {
        assert.ok(why in sc.globalVariables, why);
        assert.match(next({ [why]: true }), /Next, Professor Quayle/, why);
        for (const both of ['ded_l_quayle_show_refused', 'ded_l_quayle_cold', 'pq_ded_l_quayle_beaten']) {
            assert.ok(both in sc.globalVariables, both);
            const text = next({ [why]: true, [both]: true });
            assert.match(text, /Next, get another member/, `${why} ${both}`);
            assert.doesNotMatch(text, /Next, (Mei|Prof)/);
        }
    }
});

test('a call answered inside the lodge does not send the player in from the porch', () => {
    assert.match(optIn(game()).text, /Go north through the porch/);
    const inside = optIn(game({ lodge_inside: true }));
    assert.doesNotMatch(inside.text, /go north|porch/i);
    assert.match(inside.text, /Call me when you know who\./);
    assert.equal('lodge_inside' in sc.globalVariables, true);
});

test('no lesson on a member already unmasked, beaten or handed over (playtest 08); the others still teach', () => {
    for (const member of MEMBERS) {
        for (const state of ['revealed', 'beaten', 'handed']) {
            const g = optInGame();
            g.earn(`tc_ded_l_${member}_belongings_1`);
            g.G[`pq_ded_l_${member}_${state}`] = true;
            const hub = g.talk('hub');
            assert.doesNotMatch(hub.text, /Does their row match a line of the key now\?/, `${member} ${state}`);
            assert.match(hub.text, /already settled that row/, `${member} ${state}: the text's promise is answered`);
            assert.ok(hub.choices.includes('Nothing for now.'));
            assert.deepEqual([g.G.lodge_lesson_waiting, g.G.lodge_lesson_n], [false, 0], 'not counted as a lesson');
            assert.doesNotMatch(g.talk('hub').text, /settled/, 'said once');
        }
        const g = optInGame();
        g.earn(`tc_ded_l_${member}_belongings_1`);
        assert.match(g.talk('hub').text, /Does their row match a line of the key now\?/, `${member} still open`);
    }
});

test('a clue on a settled member never holds back the text for the next clue on an open row (follow-ups R1)', () => {
    const g = optInGame();
    g.G.pq_ded_l_oduya_beaten = true;
    g.earn('tc_ded_l_oduya_belongings_1');
    assert.equal(g.deliver().length, 1);
    assert.match(g.talk('hub').text, /already settled that row/);
    g.earn('tc_ded_l_wrona_interests_0');
    assert.equal(g.deliver().length, 1, 'the next clue is texted');
    assert.deepEqual(lessonLine(g.talk('hub').text), [nameOf('wrona'), 'Online']);
});

test('settled before the thread is opened: the queued text is dropped once the thread has answered it', () => {
    const g = optInGame();
    g.earn('tc_ded_l_oduya_belongings_1');
    g.G.pq_ded_l_oduya_revealed = true;
    g.talk('hub');
    assert.deepEqual(g.deliver(), []);
});

test('asked for late with the only clue on a settled member: the directions are given, not an empty promise', () => {
    const g = refusedGame();
    g.earn('tc_ded_l_oduya_belongings_1');
    g.G.pq_ded_l_oduya_beaten = true;
    const reply = g.talk('hub', [LATE]);
    assert.doesNotMatch(reply.text, /found something already|settled/);
    assert.match(reply.text, /I'll text you\./);
    assert.equal(g.G.lodge_lesson_waiting, false);
});
