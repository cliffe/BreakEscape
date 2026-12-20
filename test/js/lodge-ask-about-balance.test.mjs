// ASK_ABOUT_PLAN 2.3: the balance guard. What talk alone can reach in eh_lodge, to a fixed point, must not
// complete a guilty suspect's profile. Talk set = every cell any lodge ink grants by #grant_fact, plus the highlight
// grants of the `given` mail accounts (the guest PC is ungated), plus an allowed list of ungated world grants; then
// onEarn set_global actions open found mail accounts whose mailbox highlights add more cells, until nothing new.
// Also pins: the ask-about knots grant no cell, no tide source or trigger exists for asking, no ask line emits doom_add.
// Run with: bin/test-js test/js/lodge-ask-about-balance.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'lodge-ask-about-balance-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/social-deduction.js', 'systems/deduction-strings.js', 'utils/global-condition.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const D = await import(pathToFileURL(join(dir, 'systems/social-deduction.js')).href);

const erbSource = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'], { input: erbSource, encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const facts = sc.social.intelFacts;
const ded = sc.social.deduction;
const CELLS = new Set(Object.keys(facts).filter((k) => facts[k].deduction));
const inkDir = join(root, 'scenarios/eh_lodge/ink');
const inkFiles = readdirSync(inkDir).filter((f) => f.endsWith('.ink'));
const inkText = (f) => readFileSync(join(inkDir, f), 'utf8');

// Ungated world grants of a cell (an object's triggerOnInteract, no lock). Each needs a comment saying why it is free.
// PQ 7e: the notice board's tattoo photos (lodge_wrona_have_1, lodge_quayle_have_1) went with the old profiles; nothing is ungated now.
const ALLOWED_UNGATED = {};

// Signature tricks: Hargreaves and Quayle each give two of their own cells by talk, show-me (B) and the trick (W), but the
// two are exclusive: taking either one (paid or failed) removes the other option and closes its server route. So the
// talk set may hold only ONE member of each group, and the guard is checked for every choice of member (worst case).
const EXCLUSIVE_GROUPS = [['lodge_hargreaves_b', 'lodge_hargreaves_w'], ['lodge_quayle_b', 'lodge_quayle_w']];
function inkGrantedCells() {
    const out = new Set();
    for (const f of inkFiles) for (const m of inkText(f).matchAll(/#\s*grant_fact\s*:\s*(\w+)/g)) if (CELLS.has(m[1])) out.add(m[1]);
    return out;
}
/** Every talk set an exclusive choice allows: one member of each group kept, the others dropped. */
function exclusiveTalkSets(all) {
    let sets = [new Set(all)];
    for (const group of EXCLUSIVE_GROUPS) {
        const present = group.filter((c) => all.has(c));
        if (present.length < 2) continue;
        sets = sets.flatMap((st) => present.map((keep) => new Set([...st].filter((c) => !present.includes(c) || c === keep))));
    }
    return sets;
}
function ungatedObjectGrants() {
    const found = [];
    const walk = (x, objId) => {
        if (Array.isArray(x)) return x.forEach((v) => walk(v, objId));
        if (!x || typeof x !== 'object') return;
        if (x.type === 'grant_fact' && CELLS.has(x.fact) && objId) found.push([x.fact, objId]);
        const here = typeof x.id === 'string' && 'triggerOnInteract' in x ? x.id : objId;
        for (const [k, v] of Object.entries(x)) walk(v, k === 'triggerOnInteract' ? here : (k === 'actions' ? objId : objId));
    };
    for (const room of Object.values(sc.rooms)) for (const o of room.objects || []) if (o.triggerOnInteract) walk(o.triggerOnInteract, o.id);
    return found;
}
function mailboxGrants(mailbox) {
    const out = [];
    for (const m of sc.social.mailClient.seededMessages) if (m.mailbox === mailbox) for (const h of m.highlights || []) if (CELLS.has(h.grants)) out.push(h.grants);
    return out;
}

/** The talk-reachable set for a starting set of cells, followed through onEarn globals and found mail accounts. */
function talkReach(start) {
    const held = new Set(start);
    const globals = new Set();
    for (const a of sc.social.mailClient.accounts) if (a.kind === 'given') mailboxGrants(a.mailbox).forEach((c) => held.add(c));
    for (let changed = true; changed;) {
        changed = false;
        for (const c of [...held]) for (const act of (ded.onEarn || {})[c] || []) if (act.type === 'set_global' && act.value === true) globals.add(act.key);
        for (const a of sc.social.mailClient.accounts) {
            if (a.kind === 'found' && globals.has(a.unlockedBy)) {
                for (const c of mailboxGrants(a.mailbox)) if (!held.has(c)) { held.add(c); changed = true; }
            }
        }
    }
    return held;
}
/** The guard: [] when talk alone gives a member two of their own cells (a dealt profile is two marks, so two cells could settle it). */
function guard(held) {
    const problems = [];
    for (const [sid, cells] of Object.entries(sc.social.deduction.roleSets.cells)) {
        const mine = Object.values(cells).filter((c) => held.has(c));
        if (mine.length >= 2) problems.push(`${sid} has ${mine.length} of their own cells by talk alone (${mine.join(', ')})`);
    }
    return problems;
}

test('the allowed list of ungated world grants is exactly what the template has', () => {
    const found = ungatedObjectGrants().map(([f, o]) => `${f}@${o}`).sort();
    const allowed = Object.entries(ALLOWED_UNGATED).map(([f, o]) => `${f}@${o}`).sort();
    assert.deepEqual(found, allowed, 'a new ungated cell grant has to be added to ALLOWED_UNGATED by hand, with its reason');
});

test('talk alone, followed through onEarn to found mail, gives no member two of their own cells', () => {
    const all = new Set([...inkGrantedCells(), ...Object.keys(ALLOWED_UNGATED)]);
    const sets = exclusiveTalkSets(all);
    assert.equal(sets.length, 4, 'two exclusive groups give four worst cases');
    for (const start of sets) {
        const held = talkReach(start);
        assert.ok(held.size >= start.size);
        assert.deepEqual(guard(held), [], `worst case ${[...start].filter((c) => /hargreaves|quayle/.test(c)).join(', ')}`);
        assert.ok(!held.has('lodge_menon_w') && !held.has('lodge_oduya_w'), 'talk grants neither whereabouts cell, which open the found mailboxes');
    }
});

test('the exclusive groups are real: each option is hidden and each route closed once the other is taken', () => {
    for (const [s, name] of [['hargreaves', 'ded_l_hargreaves'], ['quayle', 'ded_l_quayle']]) {
        const ink = inkText(`${name}.ink`);
        const showLine = ink.split('\n').find((l) => l.startsWith('+') && l.endsWith(`-> ${s}_show`));
        const trickLine = ink.split('\n').find((l) => l.startsWith('+') && l.endsWith(`-> ${s}_trick`));
        for (const cond of [`not ${s}_trick_done`, `not ${s}_trick_won`]) assert.ok(showLine.includes(cond), `${s}: show-me hidden once the trick is taken (${cond})`);
        for (const cond of [`not ${s}_show_won`, `not ded_l_${s}_show_refused`]) assert.ok(trickLine.includes(cond), `${s}: the trick hidden once show-me is taken (${cond})`);
        assert.ok(ink.includes(`#set_global:${s}_show_won:true`) && ink.includes(`#set_global:${s}_trick_won:true`), `${s}: success tags the server globals`);
        const routeOn = (cell) => (facts[cell].deduction.routes || []).find((x) => x.via === 'npc');
        const b = routeOn(`lodge_${s}_b`), w = routeOn(`lodge_${s}_w`);
        for (const g of [`${s}_trick_done`, `${s}_trick_won`]) assert.ok(b.closedBy.includes(g), `${s}: the show-me route closes on ${g}`);
        for (const g of [`${s}_show_won`, `ded_l_${s}_show_refused`]) assert.ok(w.closedBy.includes(g), `${s}: the trick route closes on ${g}`);
        for (const g of [`${s}_trick_won`, `${s}_trick_done`, `${s}_show_won`]) assert.equal(sc.globalVariables[g], false, `${g} is a declared global`);
    }
});

test('mutation: a talk route that gives a member a second cell makes the guard fail', () => {
    // The found mailboxes grant no cells now (the machine layer routes them), so the mutation adds the cells directly.
    const held = talkReach(new Set([...inkGrantedCells(), 'lodge_oduya_w', 'lodge_oduya_o']));
    assert.ok(guard(held).length > 0, 'the guard reports a member given two cells by talk');
    assert.ok(exclusiveTalkSets(inkGrantedCells()).every((st) => guard(talkReach(st)).length === 0));
    // without the exclusivity (both members of a group by talk) the guard fails for that suspect
    const both = guard(talkReach(inkGrantedCells()));
    for (const group of EXCLUSIVE_GROUPS) assert.ok(both.some((p) => p.includes(group[0])), `both of ${group.join(' and ')} by talk fail the guard`);
});

// A staff trick (Gwen, Kwame, Siobhan) may only add a second route to a cell its suspect already gives by talk, and never to a
// member of an exclusive pair (a staff grant sits outside the one-per-group choice, so the worst case would hold both).
function staffGrantProblems(grantsByFile) {
    const owner = {};
    for (const [sid, cells] of Object.entries(ded.roleSets.cells)) for (const c of Object.values(cells)) owner[c] = sid;
    const problems = [];
    for (const [f, cells] of Object.entries(grantsByFile)) {
        if (!/^ded_l_(steward|barman|secretary)/.test(f)) continue;
        for (const c of cells) {
            const own = owner[c] ? `${owner[c]}.ink` : null;
            if (!own || !(grantsByFile[own] || new Set()).has(c)) problems.push(`${f} grants ${c}, which ${owner[c]} does not give by talk`);
            if (EXCLUSIVE_GROUPS.some((g) => g.includes(c))) problems.push(`${f} grants ${c}, a member of an exclusive pair`);
        }
    }
    return problems;
}
function grantsPerFile(extra = {}) {
    const out = {};
    for (const f of inkFiles) {
        out[f] = new Set();
        for (const m of inkText(f).matchAll(/#\s*grant_fact\s*:\s*(\w+)/g)) if (CELLS.has(m[1])) out[f].add(m[1]);
    }
    for (const [f, cells] of Object.entries(extra)) cells.forEach((c) => out[f].add(c));
    return out;
}
test('a staff trick only adds a second route to a cell its suspect already gives by talk, outside the exclusive pairs', () => {
    const real = grantsPerFile();
    assert.ok(Object.entries(real).some(([f, c]) => /steward/.test(f) && c.has('lodge_oduya_o')), 'Gwen grants Oduya O');
    assert.deepEqual(staffGrantProblems(real), []);
    // mutation: a staff grant of a Hargreaves pair member (or of a cell its suspect has no talk route for) fails
    assert.ok(staffGrantProblems(grantsPerFile({ 'ded_l_steward.ink': ['lodge_hargreaves_o'] })).length > 0, 'a staff grant of lodge_hargreaves_o fails');
    assert.ok(staffGrantProblems(grantsPerFile({ 'ded_l_steward.ink': ['lodge_hargreaves_w'] })).some((p) => /exclusive pair/.test(p)), 'a pair member fails');
});

test('the ask-about knots grant no cell; no tide source, trigger or doom_add exists for asking', () => {
    for (const f of inkFiles.filter((x) => /^ded_l_(quayle|menon|oduya|wrona|hargreaves)\.ink$/.test(x))) {
        const s = f.replace(/^ded_l_|\.ink$/g, '');
        const text = inkText(f);
        const knots = [...text.matchAll(new RegExp(`^=== (${s}_ask\\w*|${s}_says_\\w+) ===\\n([\\s\\S]*?)(?=^===|(?![\\s\\S]))`, 'gm'))];
        for (const [, name, body] of knots) {
            for (const m of body.matchAll(/#\s*grant_fact\s*:\s*(\w+)/g)) {
                assert.ok(!CELLS.has(m[1]), `${name} grants the cell ${m[1]}`);
                assert.match(m[1], /^lodge_lead_/, `${name} grants a lead tip`);
            }
            assert.ok(!/doom_add/.test(body), `${name} emits no doom_add`);
        }
    }
    assert.ok(!JSON.stringify(sc.doom.sources || {}).includes('loose_talk'), 'no loose_talk tide source');
    assert.ok(!(sc.triggers || []).some((t) => /ask_about|loose_talk|lodge_ask/.test(JSON.stringify(t))), 'no ask-about trigger');
});

test('the eleven leads are plain tips: no deduction block, source ask_about, two per suspect (three for the AV technician)', () => {
    const leads = Object.entries(facts).filter(([k]) => k.startsWith('lodge_lead_'));
    assert.equal(leads.length, 11);
    const per = {};
    for (const [k, f] of leads) {
        assert.equal(f.deduction, undefined, k);
        assert.equal(f.source, 'ask_about', k);
        per[f.subject] = (per[f.subject] || 0) + 1;
        assert.equal(sc.globalVariables[`se_intel_${k}`], false, `${k} global declared false`);
    }
    assert.deepEqual(Object.values(per).sort(), [2, 2, 2, 2, 3]);
    assert.equal(new Set(leads.map(([, f]) => f.text)).size, 11, 'eleven distinct texts (addNote dedups on title plus text)');
});
