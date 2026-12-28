// The balance guard under the topic-clue rules: nothing in the ink or the ungated world hands over a clue. A clue comes
// from asking a member once an opener is earned (the server answers) or from a document the player has to get at.
// Talk set = every cell any lodge ink grants by #grant_fact, plus the highlight grants of the `given` mail accounts, plus
// an allowed list of ungated world grants; onEarn set_global actions then open found mail accounts. The set stays empty.
// Also pins: the ask-about knots grant nothing, no tide source or trigger exists for asking, no ask line emits doom_add.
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

function inkGrantedCells() {
    const out = new Set();
    for (const f of inkFiles) for (const m of inkText(f).matchAll(/#\s*grant_fact\s*:\s*(\w+)/g)) if (CELLS.has(m[1])) out.add(m[1]);
    return out;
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
test('the allowed list of ungated world grants is exactly what the template has', () => {
    const found = ungatedObjectGrants().map(([f, o]) => `${f}@${o}`).sort();
    const allowed = Object.entries(ALLOWED_UNGATED).map(([f, o]) => `${f}@${o}`).sort();
    assert.deepEqual(found, allowed, 'a new ungated cell grant has to be added to ALLOWED_UNGATED by hand, with its reason');
});

test('talk tags and ungated grants alone, followed through onEarn to found mail, give no cell', () => {
    assert.ok(CELLS.size >= 25, 'the scenario declares its cells');
    const held = talkReach(new Set([...inkGrantedCells(), ...Object.keys(ALLOWED_UNGATED)]));
    assert.deepEqual([...held], [], 'cells held without the server answering an ask or a document being found');
});

test('the ask-about knots grant no fact; no tide source, trigger or doom_add exists for asking', () => {
    let seen = 0;
    for (const f of inkFiles.filter((x) => /^ded_l_(quayle|menon|oduya|wrona|hargreaves)\.ink$/.test(x))) {
        const s = f.replace(/^ded_l_|\.ink$/g, '');
        const text = inkText(f);
        const knots = [...text.matchAll(new RegExp(`^=== (${s}_ask\\w*|${s}_says_\\w+) ===\\n([\\s\\S]*?)(?=^===|(?![\\s\\S]))`, 'gm'))];
        for (const [, name, body] of knots) {
            seen += 1;
            assert.ok(!/#\s*grant_fact\s*:/.test(body), `${name} grants a fact`);
            assert.ok(!/doom_add/.test(body), `${name} emits no doom_add`);
        }
    }
    assert.ok(seen >= 5, `the check saw ${seen} ask knots`);
    assert.ok(!JSON.stringify(sc.doom.sources || {}).includes('loose_talk'), 'no loose_talk tide source');
    assert.ok(!(sc.triggers || []).some((t) => /ask_about|loose_talk|lodge_ask/.test(JSON.stringify(t))), 'no ask-about trigger');
});
