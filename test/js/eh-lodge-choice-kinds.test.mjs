// eh_lodge chats: every choice carries exactly one known `#kind:` tag inside its brackets (player feedback, 27 Dec:
// long option lists need icons for "the kind of thing the option is aiming to do"), and the five members' matching
// choices have the same kind, so the icon never tells one suspect from another.
// Matching choices are paired by the knot they sit in and the knot they lead to, with the member's name taken out
// (hargreaves_relic_ask becomes _relic_ask); small-talk targets all count as one.
// Plain node: node test/js/eh-lodge-choice-kinds.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHOICE_KIND_NAMES } from '../../public/break_escape/js/minigames/helpers/choice-kinds.js';

const here = dirname(fileURLToPath(import.meta.url));
const inkDir = join(here, '../../scenarios/eh_lodge/ink');
const MEMBERS = ['hargreaves', 'menon', 'oduya', 'quayle', 'wrona'];
const STORIES = [...MEMBERS.map((m) => `ded_l_${m}`), 'ded_l_barman', 'ded_l_steward', 'ded_l_secretary', 'ded_l_eddie',
    'ded_l_netmender', 'ded_l_tide_caller', 'tide_sleeper', 'tide_guest'];

let failed = 0;
function test(name, fn) {
    try { fn(); console.log(`ok - ${name}`); } catch (e) { failed++; console.log(`not ok - ${name}\n  ${e.message}`); }
}

// Every choice line with the knot or stitch it sits in, its bracket text, what follows the bracket and its target.
function choices(story) {
    const out = [];
    let knot = '(root)';
    let index = 0;
    readFileSync(join(inkDir, `${story}.ink`), 'utf8').split('\n').forEach((line, i) => {
        const k = line.match(/^\s*={1,3}\s*(\w+)/);
        if (k) { knot = k[1]; index = 0; return; }
        if (!/^\s*[*+]/.test(line)) return;
        const a = line.indexOf('[');
        const b = line.indexOf(']', a);
        assert.ok(a >= 0 && b > a, `${story}:${i + 1} choice without brackets: ${line.trim()}`);
        const target = (line.slice(b).match(/->\s*([\w.]+)/) || [])[1] || null;
        out.push({ line: i + 1, knot, index: index++, inside: line.slice(a + 1, b), after: line.slice(b + 1), target });
    });
    return out;
}

test('every choice has exactly one known kind, inside its brackets', () => {
    let n = 0;
    for (const story of STORIES) {
        for (const c of choices(story)) {
            n++;
            const kinds = [...c.inside.matchAll(/#\s*kind:(\w*)/g)].map((m) => m[1]);
            assert.equal(kinds.length, 1, `${story}:${c.line} has ${kinds.length} kind tags: [${c.inside}]`);
            assert.ok(CHOICE_KIND_NAMES.includes(kinds[0]), `${story}:${c.line} unknown kind "${kinds[0]}"`);
            assert.doesNotMatch(c.after, /#\s*kind:/, `${story}:${c.line} has a kind tag after the bracket`);
            c.kind = kinds[0];
        }
    }
    assert.ok(n > 135, `only ${n} choices found: the file list or the parser is wrong`);
});

test('the compiled stories carry kinds as tags, never as choice text', () => {
    for (const story of STORIES) {
        const json = readFileSync(join(inkDir, `${story}.json`), 'utf8');
        assert.doesNotMatch(json, /"\^[^"]*#\s*kind:/, `${story}.json shows a kind tag as text: recompile with bin/inklecate`);
        assert.match(json, /kind:/, `${story}.json has no kind tags: recompile with bin/inklecate`);
    }
});

test('the five members\' matching choices have equal kinds', () => {
    const strip = (s, m) => (s || '-').replaceAll(m, '').replace(/^_talk_\w+$/, '_talk');
    const roles = new Map(); // role -> [{member, kind, where}]
    for (const m of MEMBERS) {
        for (const c of choices(`ded_l_${m}`)) {
            const kind = c.inside.match(/#\s*kind:(\w+)/)?.[1];
            // A choice with no target is paired by its place in the knot (the first-meeting favour replies).
            const role = `${strip(c.knot, m)} -> ${c.target ? strip(c.target, m) : `#${c.index}`}`;
            if (!roles.has(role)) roles.set(role, []);
            roles.get(role).push({ m, kind, where: `ded_l_${m}:${c.line}` });
        }
    }
    let shared = 0;
    for (const [role, list] of roles) {
        if (new Set(list.map((x) => x.m)).size < 2) continue;
        // Using what someone posted: each person has their own opener, honest or a pretext, fixed by the
        // person and the same in every deal, so its kind says nothing about the case.
        if (role === 'topics -> _rapport') continue;
        shared++;
        const kinds = new Set(list.map((x) => x.kind));
        assert.equal(kinds.size, 1, `${role}: ${list.map((x) => `${x.where}=${x.kind}`).join(', ')}`);
    }
    // The hub choices are shared; if pairing found few, the key has drifted from the ink.
    assert.ok(shared >= 10, `only ${shared} roles shared by two or more members`);
});

if (failed) { console.log(`${failed} failed`); process.exit(1); }
console.log('all passed');
