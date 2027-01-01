// eh_lodge phone calls (ded_l_<x>_phone.ink): the six contacts the player can ring.
// (i) each declares only allowlisted variables, none about guilt, role, deal or reveal; (ii) every path reads the same
// whatever the ink cannot see, and beaten alone reads the same as wronged alone; (iii) yielders give a note, refusers
// give none or a refusal note only; (iv) tags are add_note, set_global (lodge_hargreaves_going_private only),
// exit_conversation and needs*; (v) every path ends on the goodbye and a second dial offers every topic again,
// except a pretext that failed.
// Plain node: node test/js/eh-lodge-phone-calls.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '../..');
const inkDir = join(repo, 'scenarios/eh_lodge/ink');
const inkjs = createRequire(import.meta.url)(join(repo, 'public/break_escape/assets/vendor/ink.js'));

// Outcome is a fixed trait of the person. Refusal notes are the only notes a refuser may give.
const PEOPLE = {
    menon: { knot: 'menon_call', outcome: 'yield' },
    oduya: { knot: 'oduya_call', outcome: 'yield' },
    hargreaves: { knot: 'hargreaves_call', outcome: 'yield' },
    quayle: { knot: 'quayle_call', outcome: 'refuse' },
    wrona: { knot: 'wrona_call', outcome: 'refuse' },
    barman: { knot: 'barman_call', outcome: 'refuse', staff: true }
};
const REFUSAL_NOTE = /^add_note:(Harriet Quayle, on the phone\\?\|Won't confirm anything over the phone\. Wants to see who she's talking to\.|Tomasz Wrona, on the phone\\?\|Keeps his line clear for the harbour\. Talks face to face or not at all\.)$/;
const FORBIDDEN_VAR = /revealed|guilt|guilty|role|deal|seen|handed|helped|cultist|truth|quest|wants|ready|lost/;

function allowed(p, name) {
    const shared = ['se_intel_lodge_oduya_date', 'se_intel_lodge_hargreaves_date', 'lodge_lure_collector_landed',
        'lodge_hargreaves_going_private'];
    if (shared.includes(name)) return true;
    if (p === 'barman') return new RegExp(`^${p}_call_(said_\\w+|noted)$`).test(name);
    return new RegExp(`^(ded_l_${p}_cold|pq_ded_l_${p}_(beaten|wronged|lost)|${p}_call_(said_\\w+|noted))$`).test(name);
}

const source = (p) => readFileSync(join(inkDir, `ded_l_${p}_phone.ink`), 'utf8');
const declared = (p) => [...source(p).matchAll(/^VAR\s+(\w+)/gm)].map((m) => m[1]);
const story = (p) => new inkjs.Story(readFileSync(join(inkDir, `ded_l_${p}_phone.json`), 'utf8').replace(/^\uFEFF/, ''));

// Text and tags up to the next choice set.
function run(s, log) {
    while (s.canContinue) {
        const text = s.Continue().trim();
        log.push({ text, tags: [...(s.currentTags || [])] });
    }
}
const isGreyed = (c) => (c.tags || []).some((t) => /^needs:/.test(t.trim())) || /#needs:/.test(c.text);

// Every choice path of one dial, greyed twins skipped (the engine never runs them). Returns [{log, choices, state}].
function paths(s, knot, start) {
    if (start) s.state.LoadJson(start);
    s.ChoosePathString(knot);
    const out = [];
    const walk = (log, depth) => {
        run(s, log);
        const live = s.currentChoices.filter((c) => !isGreyed(c));
        if (!live.length || depth > 10) { out.push({ log, state: s.state.toJson() }); return; }
        const saved = s.state.toJson();
        for (const c of live) {
            s.state.LoadJson(saved);
            const i = s.currentChoices.indexOf(s.currentChoices.find((x) => x.text === c.text));
            s.ChooseChoiceIndex(i);
            walk([...log, { chose: c.text }], depth + 1);
        }
    };
    walk([], 0);
    return out;
}

function withGlobals(p, values) {
    const s = story(p);
    for (const [k, v] of Object.entries(values)) if (declared(p).includes(k)) s.variablesState[k] = v;
    return s;
}
const flat = (ps) => JSON.stringify(ps.map((x) => x.log));
const tagsOf = (ps) => ps.flatMap((x) => x.log.flatMap((l) => l.tags || []));

// Globals that vary in play; the rest of a deal is invisible to the ink by (i).
const WORLDS = [{}, { se_intel_lodge_oduya_date: true, se_intel_lodge_hargreaves_date: true },
    { lodge_lure_collector_landed: true }, { lodge_hargreaves_going_private: true }];

let failed = 0;
function test(name, fn) {
    try { fn(); console.log(`ok - ${name}`); } catch (e) { failed++; console.log(`not ok - ${name}\n  ${e.message}`); }
}

test('(i) declared variables are on the allowlist, none about guilt, role, deal or reveal', () => {
    for (const p of Object.keys(PEOPLE)) {
        for (const v of declared(p)) {
            assert.ok(allowed(p, v), `ded_l_${p}_phone declares ${v}, which is not on the allowlist`);
            if (!/^pq_ded_l_\w+_(beaten|wronged|lost)$/.test(v)) assert.doesNotMatch(v, FORBIDDEN_VAR, `${p}: ${v}`);
        }
        assert.doesNotMatch(source(p), /EXTERNAL|INCLUDE/, `${p} pulls in code that could read more`);
    }
});

test('(ii) paths read the same whatever the ink cannot see; beaten alone reads as wronged alone', () => {
    const hidden = { player_role: 'cultist', lodge_deal: 'b' };
    for (const [p, { knot }] of Object.entries(PEOPLE)) {
        for (const v of Object.keys(hidden)) assert.ok(!declared(p).includes(v), `${p} declares ${v}`);
        for (const m of ['hargreaves', 'menon', 'oduya', 'quayle', 'wrona']) {
            assert.ok(!declared(p).includes(`pq_ded_l_${m}_revealed`), `${p} reads ${m}'s reveal`);
        }
        for (const w of WORLDS) {
            assert.equal(flat(paths(withGlobals(p, w), knot)), flat(paths(withGlobals(p, { ...w, ...hidden }), knot)));
        }
        if (PEOPLE[p].staff) continue;
        const beaten = flat(paths(withGlobals(p, { [`pq_ded_l_${p}_beaten`]: true }), knot));
        const wronged = flat(paths(withGlobals(p, { [`pq_ded_l_${p}_wronged`]: true }), knot));
        assert.equal(beaten, wronged, `${p}: beaten and wronged read differently`);
        assert.ok(declared(p).includes(`pq_ded_l_${p}_lost`), `${p} does not read the lost fight`);
        const lost = flat(paths(withGlobals(p, { [`pq_ded_l_${p}_lost`]: true }), knot));
        assert.equal(lost, wronged, `${p}: a lost fight does not get the refusal`);
    }
});

test('(iii) at least two guests yield a note and at least two refuse', () => {
    let yields = 0;
    let refuses = 0;
    for (const [p, { knot, outcome, staff }] of Object.entries(PEOPLE)) {
        const notes = WORLDS.flatMap((w) => tagsOf(paths(withGlobals(p, w), knot))).filter((t) => /^add_note:/.test(t));
        if (outcome === 'yield') {
            assert.ok(notes.some((n) => !REFUSAL_NOTE.test(n)), `${p} should yield a note`);
            if (!staff) yields++;
        } else {
            for (const n of notes) assert.match(n, REFUSAL_NOTE, `${p} refuses but gives: ${n}`);
            if (!staff) refuses++;
        }
    }
    assert.ok(yields >= 2, `only ${yields} guests yield`);
    assert.ok(refuses >= 2, `only ${refuses} guests refuse`);
});

test('(iv) only add_note, set_global (going private), exit_conversation and needs tags', () => {
    for (const p of Object.keys(PEOPLE)) {
        const code = source(p).split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');
        for (const m of code.matchAll(/^\s*~\s*(\w+)\s*=/gm)) {
            assert.match(m[1], /^(\w+_call_(said_\w+|noted)|lodge_hargreaves_going_private)$/, `${p} writes ${m[1]}`);
        }
        for (const m of code.matchAll(/#\s*(\w+)(:[^#\]\n]*)?/g)) {
            assert.ok(['add_note', 'set_global', 'exit_conversation', 'needs', 'needs_reason'].includes(m[1]), `${p}: #${m[1]}`);
            if (m[1] === 'set_global') assert.match(m[2], /^:lodge_hargreaves_going_private:true\s*$/, `${p}: #set_global${m[2]}`);
        }
        assert.doesNotMatch(code, /^\s*\*/m, `${p} has a once-only choice`);
    }
});

// Pretexts that fail stay spent; everything else is offered again.
const SPENT = { wrona: /harbour office/, quayle: /lodge office|speaker's asking/, barman: /committee/ };

test('(v) every path ends on the goodbye, and a second dial offers every topic again but a failed pretext', () => {
    for (const [p, { knot }] of Object.entries(PEOPLE)) {
        for (const w of WORLDS) {
            const first = paths(withGlobals(p, w), knot);
            for (const x of first) {
                const last = x.log[x.log.length - 1];
                assert.ok(last && (last.tags || []).includes('exit_conversation'), `${p}: a path ends without #exit_conversation`);
            }
            // The longest path took every topic it could; dial again from where it left off. The menu must match a
            // first dial in the same world (going private is a lasting effect, so it carries into that world).
            const longest = first.reduce((a, b) => (b.log.length > a.log.length ? b : a));
            const again = withGlobals(p, w);
            again.state.LoadJson(longest.state);
            const after = { ...w };
            if (declared(p).includes('lodge_hargreaves_going_private')) {
                after.lodge_hargreaves_going_private = again.variablesState.lodge_hargreaves_going_private;
            }
            const s = withGlobals(p, after);
            s.ChoosePathString(knot);
            run(s, []);
            const offered = s.currentChoices.map((c) => c.text).filter((t) => !SPENT[p]?.test(t));
            again.ChoosePathString(knot);
            run(again, []);
            assert.deepEqual(again.currentChoices.map((c) => c.text), offered, `${p}: second dial offers a different menu`);
        }
    }
});

test('(v) the call note goes in once, however often the player rings', () => {
    for (const [p, { knot }] of Object.entries(PEOPLE)) {
        let state = null;
        let notes = 0;
        for (let dial = 0; dial < 3; dial++) {
            const all = paths(withGlobals(p, {}), knot, state);
            const longest = all.reduce((a, b) => (b.log.length > a.log.length ? b : a));
            notes += longest.log.flatMap((l) => l.tags || []).filter((t) => /^add_note:/.test(t)).length;
            state = longest.state;
        }
        assert.ok(notes <= 1, `${p}: ${notes} notes over three dials`);
    }
});

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall passed');
