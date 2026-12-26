// eh_lodge: every "Hearsay. Noted, unconfirmed." narrator line must follow a #grant_fact for a hearsay fact the scenario
// declares, in the same knot, so the casebook always gets the note the narrator promises (a live player was told
// "Noted" for Kwame's terrace line and found nothing). Both lists are built from the ink and the rendered scenario, so a
// new "Noted" line or a new hearsay fact is covered with no edit here. Then the two fixed (undealt) hearsay entries:
// shown in the right person's casebook row with the speaker named, never a clue (the cell count, the evaluation and
// the grade do not move), settled against the suspect's own cell, and with a debrief line for the case that strikes them.
// Prints fact and knot ids only.
// Run with: node test/js/eh-lodge-hearsay-noted.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import * as D from '../../public/break_escape/js/systems/social-deduction.js';
import { hearsayView } from '../../public/break_escape/js/minigames/intel-board/deduction-model.js';
import { deductionStrings } from '../../public/break_escape/js/systems/deduction-strings.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, 'the lodge scenario renders');
const sc = JSON.parse(r.stdout);
const social = sc.social;
const ded = social.deduction;
const intel = social.intelFacts;

const NOTED = 'Hearsay. Noted, unconfirmed.';
const hearsayIds = Object.keys(intel).filter((id) => intel[id] && intel[id].hearsay && !intel[id].deduction);
const dealtIds = new Set((ded.roleSets?.hearsay || []).map((c) => c && c.id).filter(Boolean));
const fixedIds = hearsayIds.filter((id) => !dealtIds.has(id));

const inkDir = join(root, 'scenarios/eh_lodge/ink');
const inks = readdirSync(inkDir).filter((f) => f.endsWith('.ink')).map((f) => ({ file: f, text: readFileSync(join(inkDir, f), 'utf8') }));
const code = (line) => line.replace(/\/\/.*$/, ''); // a comment line never grants

// The block openers ("{ cond:" lines) still open at line i of a knot: a one-line "{a: b}" is balanced and ignored
function openersAt(lines, i) {
    const stack = [];
    for (let j = 0; j < i; j += 1) {
        const l = code(lines[j]);
        for (const ch of l) {
            if (ch === '{') stack.push(l.trim());
            else if (ch === '}') stack.pop();
        }
    }
    return stack;
}
const underDealt = (openers) => openers.some((o) => /^\{\s*hearsay_dealt\s*:/.test(o));

// Every knot, by name: its lines, and the grants in it with whether each sits under a "{ hearsay_dealt:" block
const knots = {};
for (const { file, text } of inks) {
    for (const part of text.split(/^(?====\s*\w+)/m)) {
        const m = part.match(/^===\s*(\w+)/);
        if (!m) continue;
        const lines = part.split('\n');
        const grants = [];
        lines.forEach((line, i) => {
            for (const g of code(line).matchAll(/#grant_fact:\s*([A-Za-z0-9_]+)/g)) grants.push({ id: g[1], dealt: underDealt(openersAt(lines, i)) });
        });
        knots[m[1]] = { file, lines, grants };
    }
}

// Each "Noted" line, with the grants on its path: those before it in its own knot, and those of a tunnel it calls first
// (-> knot ->) when the line and every grant in that tunnel sit under "{ hearsay_dealt:" (both said, or neither). A grant
// in a tunnel that may say nothing never covers a "Noted" line that is always said.
const notedKnots = [];
for (const [name, k] of Object.entries(knots)) {
    k.lines.forEach((line, i) => {
        if (!code(line).includes(NOTED)) return;
        const before = k.lines.slice(0, i).map(code).join('\n');
        const grants = [...before.matchAll(/#grant_fact:\s*([A-Za-z0-9_]+)/g)].map((g) => g[1]);
        const lineDealt = underDealt(openersAt(k.lines, i));
        for (const t of before.matchAll(/->\s*(\w+)\s*->/g)) {
            const callee = knots[t[1]];
            if (!callee || callee.grants.length === 0) continue;
            if (lineDealt && callee.grants.every((g) => g.dealt)) grants.push(...callee.grants.map((g) => g.id));
        }
        notedKnots.push({ where: `${k.file}:${name}`, grants });
    });
}

test('the lists are not empty', () => {
    assert.ok(notedKnots.length >= 11, `at least 11 "Noted" lines (found ${notedKnots.length})`);
    assert.ok(hearsayIds.length >= 12, `at least 12 hearsay facts (found ${hearsayIds.length})`);
});

test('every "Noted, unconfirmed" line follows a grant of a hearsay fact the scenario declares, on its own path', () => {
    const bad = notedKnots.filter((k) => !k.grants.some((id) => hearsayIds.includes(id))).map((k) => k.where);
    assert.deepEqual(bad, [], 'knots that say Noted without granting a declared hearsay fact');
});

test('every hearsay fact in the scenario is granted by some lodge ink line', () => {
    const all = inks.map((i) => i.text.split('\n').map(code).join('\n')).join('\n');
    const missing = hearsayIds.filter((id) => !new RegExp(`#grant_fact:\\s*${id}(?![A-Za-z0-9_])`).test(all));
    assert.deepEqual(missing, [], 'hearsay facts no ink line grants');
});

// A fixed fact's global is written twice: by the grant (social-intel.js grantFact, which skips when the global is already
// true: "held") and by the ink after the Narrator line, so a test-driven or engine-less story still sees it. The chat runs
// one line per Continue() and handles that line's tags before the next (ink-engine.js continue, person-chat
// displayAccumulatedDialogue), so the ink write is safe only if ink's look-ahead has not already run it by the time the
// grant line's Continue() returns. Checked on the compiled story, with hearsay_dealt off and on.
test('a fixed hearsay fact\'s global is still false when its grant line is returned, and true once the knot rests', () => {
    const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
    for (const id of fixedIds) {
        const owner = inks.find((i) => i.text.split('\n').some((l) => new RegExp(`#grant_fact:\\s*${id}(?![A-Za-z0-9_])`).test(code(l))));
        assert.ok(owner, `${id}: an ink file grants it`);
        const lines = owner.text.split('\n');
        const at = lines.findIndex((l) => new RegExp(`#grant_fact:\\s*${id}(?![A-Za-z0-9_])`).test(code(l)));
        const knot = lines.slice(0, at).reverse().find((l) => /^===\s*\w+\s*===/.test(l))?.match(/^===\s*(\w+)/)[1];
        assert.ok(knot, `${id}: grant knot found`);
        for (const dealt of [false, true]) {
            const story = new inkjs.Story(readFileSync(join(inkDir, owner.file.replace(/\.ink$/, '.json')), 'utf8'));
            story.allowExternalFunctionFallbacks = true;
            story.variablesState.hearsay_dealt = dealt;
            story.ChoosePathString(knot);
            let seen = false;
            while (story.canContinue) {
                story.Continue();
                if (story.currentTags.some((t) => t.trim() === `grant_fact:${id}`)) {
                    seen = true;
                    assert.equal(story.variablesState[`se_intel_${id}`], false,
                        `${id} (${knot}, dealt=${dealt}): the global is unset when the grant line is returned, so the grant is not skipped`);
                }
            }
            assert.ok(seen, `${id} (${knot}, dealt=${dealt}): the grant line is spoken`);
            assert.equal(story.variablesState[`se_intel_${id}`], true, `${id} (${knot}, dealt=${dealt}): the ink sets the global by the rest`);
        }
    }
    const undeclared = fixedIds.filter((id) => !Object.prototype.hasOwnProperty.call(sc.globalVariables || {}, `se_intel_${id}`));
    assert.deepEqual(undeclared, [], 'fixed hearsay facts with no declared se_intel global (the ink option would not see the grant)');
});

// The two fixed items from the "Noted" fix, with the suspect, slot and speaker each must show under
const FIXED = {
    lodge_hs_kwame_wrona_terrace: { suspect: 'ded_l_wrona', slot: 'W', source: 'ded_l_barman', says: 'clean' },
    lodge_hs_oduya_hargreaves_codex: { suspect: 'ded_l_hargreaves', slot: 'B', source: 'ded_l_oduya', says: 'mark' }
};

test('the two fixed entries are hearsay, not dealt, and read the same in every deal', () => {
    for (const [id, want] of Object.entries(FIXED)) {
        assert.ok(fixedIds.includes(id), `${id} is a fixed hearsay fact`);
        const item = D.hearsayOf(ded, intel).find((h) => h.fact === id);
        assert.ok(item, `${id} is read as hearsay`);
        assert.equal(item.suspect, want.suspect, `${id} suspect`);
        assert.equal(item.slot, want.slot, `${id} slot`);
        assert.equal(item.source, want.source, `${id} source`);
        assert.equal(item.says, want.says, `${id} stance`);
        assert.ok(typeof intel[id].debriefText === 'string' && intel[id].debriefText.trim(), `${id} has a debrief line`);
    }
});

test('the two entries show in the casebook rows, with the speaker named, and leave the clue count, evaluation and grade alone', () => {
    const cellsBefore = D.cellsOf(ded, intel).map((c) => c.fact).sort();
    const without = new Set(D.heldFromGlobals({}, intel));
    const g = Object.fromEntries(Object.keys(FIXED).map((id) => [`se_intel_${id}`, true]));
    const held = new Set(D.heldFromGlobals(g, intel));
    assert.deepEqual([...held].sort(), Object.keys(FIXED).sort(), 'held from their se_intel globals');

    const S = deductionStrings(ded.strings);
    const people = Object.fromEntries((social.people || []).map((p) => [p.id, p]));
    const rows = hearsayView(ded, intel, S, people, held, D.buildContext(held, ded, intel));
    for (const [id, want] of Object.entries(FIXED)) {
        const row = (rows[want.suspect] || []).find((x) => x.fact === id);
        assert.ok(row, `${id} shows in ${want.suspect}'s row`);
        assert.equal(row.state, 'pencil', `${id} unconfirmed with no cell held`);
        assert.ok(people[want.source]?.name && row.heard.includes(people[want.source].name), `${id} names its speaker`);
    }
    for (const s of Object.keys(rows)) {
        for (const x of rows[s]) assert.ok(Object.prototype.hasOwnProperty.call(FIXED, x.fact), `only the held facts show (${x.fact})`);
    }

    // The same reads with the two entries taken out of the scenario: nothing that counts or grades may differ
    const bare = structuredClone(intel);
    for (const id of Object.keys(FIXED)) delete bare[id];
    assert.deepEqual(cellsBefore, D.cellsOf(ded, bare).map((c) => c.fact).sort(), 'the cells are the same list');
    assert.equal(cellsBefore.length, 20, 'twenty clues');
    assert.deepEqual(D.evaluateAll(held, ded, intel), D.evaluateAll(without, ded, bare), 'evaluation unchanged');
    for (const v of ['guilty', 'clear']) {
        const verdicts = Object.fromEntries((ded.suspects || []).map((s) => [s, v]));
        assert.deepEqual(D.grade(verdicts, ded, intel), D.grade(verdicts, ded, bare), `grade unchanged (all ${v})`);
    }
});

test('each fixed entry settles against its own suspect\'s cell: inked when the cell agrees, struck when it contradicts', () => {
    // Cells are dealt per game; set the one cell each claim reads to each value its slot can take, in a copy
    const cellOf = (suspect, slot) => D.cellsOf(ded, intel).find((c) => c.suspect === suspect && c.slot === slot);
    const slotClues = (slot) => Object.keys(ded.clues).filter((c) => ded.clues[c].slot === slot);
    for (const [id, want] of Object.entries(FIXED)) {
        const cell = cellOf(want.suspect, want.slot);
        assert.ok(cell, `${id}: its suspect has a ${want.slot} cell`);
        const mark = intel[id].hearsay.markClue;
        for (const clue of slotClues(want.slot)) {
            const copy = structuredClone(intel);
            copy[cell.fact].deduction.clue = clue;
            const item = D.hearsayOf(ded, copy).find((h) => h.fact === id);
            const ctx = D.buildContext(new Set([cell.fact, id]), ded, copy);
            const isMark = clue === mark;
            const expected = (want.says === 'mark') === isMark ? 'T' : 'F';
            assert.equal(D.hearsayState(item, ctx), expected, `${id} with the cell on ${isMark ? 'the mark' : 'a clean value'}`);
        }
    }
});
