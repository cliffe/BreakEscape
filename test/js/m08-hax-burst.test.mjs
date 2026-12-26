// m08: HaX's texts after "Nightshade." on the Director-KO route are folded to two (the audit
// result, then the next step). Renders the real scenario ERB and reads the compiled ink.
// Run with: bin/test-js test/js/m08-hax-burst.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m08_the_mole/scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

const scenario = skip ? null : render();
const npcs = [];
const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') {
        if (o.npcType && Array.isArray(o.eventMappings)) npcs.push(o);
        Object.values(o).forEach(walk);
    }
};
if (scenario) walk(scenario);
const hax = () => npcs.find((n) => n.id === 'agent_0x99');
const inkText = readFileSync(join(root, 'scenarios/m08_the_mole/ink/m08_phone_agent_0x99.json'), 'utf8');

test('the KO-route naming is one bubble: no "You finish the chain", no "when he can stand"; the standing route keeps its cost line', () => {
    assert.ok(inkText.includes("That's Nightshade. I trained with him."));
    assert.ok(!inkText.includes('You finish the chain'));
    assert.ok(!inkText.includes('when he can stand'));
    // Punched-and-standing route only (not netherton_ko): the cost of hitting him stays.
    assert.ok(inkText.includes("He won't take it from you tonight."));
});

test('KO route, flags already in: one next-step text carries the chain, the table and the safe', { skip }, () => {
    const ms = hax().eventMappings.filter((m) => m.sendTimedMessage
        && /Whole chain's in/.test(m.sendTimedMessage.message)
        && /out cold/.test(m.sendTimedMessage.message));
    const withSafe = ms.filter((m) => /suite code's in his safe/.test(m.sendTimedMessage.message));
    // One per event (flags last, name last), and v3's KO-before-the-minute row.
    assert.equal(withSafe.length, 3);
    for (const m of withSafe) {
        assert.ok(/netherton_ko === true/.test(m.condition) || m.eventPattern === 'global_variable_changed:netherton_ko');
        assert.match(m.condition, /suite_code_found !== true/);
    }
    const bare = ms.filter((m) => !/safe/.test(m.sendTimedMessage.message));
    for (const m of bare) assert.match(m.condition, /suite_code_found === true/, 'bare text only once the code is held');
    assert.ok(!hax().eventMappings.some((m) => m.sendTimedMessage && m.sendTimedMessage.message === "Suite code's in the Director's safe."));
});

test('"With the Director down" and the audit-arrived texts are skipped once the mole is named', { skip }, () => {
    const ms = hax().eventMappings.filter((m) => m.sendTimedMessage
        && /^(With the Director down|That's the door audit)/.test(m.sendTimedMessage.message));
    assert.equal(ms.length, 4);
    for (const m of ms) assert.equal(m.sendTimedMessage.skipIfGlobal, 'mole_identified');
});

test('all flags in, nobody named: exactly one next-step text, and it drops "Door audit next" once the audit is read', { skip }, () => {
    const ms = hax().eventMappings.filter((m) => m.eventPattern === 'global_variable_changed:all_flags_submitted' && m.sendTimedMessage);
    const fired = (globalVars) => ms
        .filter((m) => new Function('value', 'globalVars', `return ${m.condition || 'true'};`)(true, { all_flags_submitted: true, mole_identified: false, ...globalVars }))
        .map((m) => m.sendTimedMessage.message);
    const directors = [
        [{ netherton_ko: false, netherton_hostile: false }, 'Give the Director the person.', 'Door audit next. Give the Director the person.'],
        [{ netherton_ko: true, netherton_hostile: false }, 'Give me the person.', 'Door audit next. Read it to me and give me the person.'],
        [{ netherton_ko: false, netherton_hostile: true }, 'Give me the person.', 'Door audit next. Read it to me and give me the person.'],
        [{ netherton_ko: true, netherton_hostile: true }, 'Give me the person.', 'Door audit next. Read it to me and give me the person.'],
    ];
    for (const [vars, read, unread] of directors) {
        assert.deepEqual(fired({ ...vars, found_badge_audit: false }), [unread]);
        assert.deepEqual(fired({ ...vars, found_badge_audit: true }), [read]);
        // Named already: neither set of texts.
        for (const found_badge_audit of [false, true]) {
            assert.ok(!fired({ ...vars, found_badge_audit, mole_identified: true }).some((t) => t === read || t === unread));
        }
    }
});

// m08 fixes v3 (A): a name given to the Director is accepted only once the minute is answered,
// so "Whole chain's in, and it has a name" waits for the reading. Each event is applied in turn
// to HaX's global_variable_changed rows, honouring onceOnly and setGlobal (applied at fire).
function play(steps, start = {}) {
    const rows = hax().eventMappings.filter((m) => m.eventPattern.startsWith('global_variable_changed:'));
    const globals = { ...start };
    const fired = new Set();
    const log = [];
    const set = (key, value) => {
        if (globals[key] === value) return;
        globals[key] = value;
        log.push({ set: key });
        rows.forEach((m, i) => {
            if (m.eventPattern !== `global_variable_changed:${key}`) return;
            if (m.onceOnly && fired.has(i)) return;
            let ok = false;
            try { ok = new Function('value', 'globalVars', 'data', `return ${m.condition || 'true'};`)(value, globals, {}); } catch { ok = false; }
            if (!ok) return;
            fired.add(i);
            for (const [k, v] of Object.entries(m.setGlobal || {})) set(k, v);
            if (m.sendTimedMessage) log.push({ text: m.sendTimedMessage.message });
        });
    };
    const events = {
        flags: () => set('all_flags_submitted', true),
        name: () => { set('named_on_evidence', true); set('mole_identified', true); set('told_name', true); },
        minute: () => set('heard_reading', true),
        selfRead: () => { set('audit_misread', true); set('audit_closed', true); set('named_by_director', true); set('mole_identified', true); set('heard_reading', true); },
        hostile: () => set('netherton_hostile', true),
        ko: () => set('netherton_ko', true),
        nameHax: () => { set('mole_identified', true); set('named_by_hax', true); },
    };
    for (const s of steps) events[s]();
    const chain = log.filter((e) => e.text && /^Whole chain's in/.test(e.text));
    const minuteAt = log.findIndex((e) => e.set === 'heard_reading');
    const firstChainAt = log.findIndex((e) => e.text && /^Whole chain's in/.test(e.text));
    return { chain: chain.map((e) => e.text), minuteAt, firstChainAt };
}
const inRoom = /He's in the interrogation room/;

test('v3: Director naming, minute answered: exactly one chain text, never before the minute', { skip }, () => {
    for (const steps of [['flags', 'name', 'minute'], ['name', 'minute', 'flags'], ['name', 'flags', 'minute']]) {
        const r = play(steps);
        assert.equal(r.chain.length, 1, steps.join(','));
        assert.match(r.chain[0], inRoom);
        assert.ok(r.firstChainAt > r.minuteAt, `${steps.join(',')}: text before the minute`);
    }
});

test('v3: the Director reads it himself after two wrong names (named_on_evidence false): one chain text', { skip }, () => {
    for (const steps of [['flags', 'selfRead'], ['selfRead', 'flags']]) {
        const r = play(steps, { found_access_logs: true });
        assert.equal(r.chain.length, 1, steps.join(','));
        assert.match(r.chain[0], inRoom);
    }
});

test('v3: the Director turns hostile before the minute: one chain text from the fallback', { skip }, () => {
    for (const steps of [['name', 'flags', 'hostile'], ['name', 'hostile', 'flags'], ['flags', 'name', 'hostile']]) {
        const r = play(steps);
        assert.equal(r.chain.length, 1, steps.join(','));
        assert.match(r.chain[0], inRoom);
        assert.equal(r.minuteAt, -1);
    }
});

test('v3: the Director knocked out before the minute: one chain text', { skip }, () => {
    // A punch latches netherton_hostile first, so the hostile fallback is the one that fires.
    let r = play(['name', 'flags', 'hostile', 'ko']);
    assert.equal(r.chain.length, 1);
    assert.match(r.chain[0], inRoom);
    // A KO with no hostile event first: the KO text, with the safe while the code is unread.
    r = play(['name', 'flags', 'ko']);
    assert.deepEqual(r.chain.length, 1);
    assert.match(r.chain[0], /out cold.*suite code's in his safe/);
    r = play(['name', 'flags', 'ko'], { suite_code_found: true });
    assert.equal(r.chain.length, 1);
    assert.ok(/out cold/.test(r.chain[0]) && !/safe/.test(r.chain[0]));
    // Knocked out before the flags: the flags-in KO row (unchanged) carries it.
    r = play(['name', 'hostile', 'ko', 'flags']);
    assert.equal(r.chain.length, 1);
});

test('v3: a name read to HaX (Director hostile or down) keeps the existing rows: one chain text', { skip }, () => {
    let r = play(['hostile', 'nameHax', 'flags']);
    assert.equal(r.chain.length, 1);
    assert.match(r.chain[0], inRoom);
    r = play(['hostile', 'ko', 'flags', 'nameHax']);
    assert.equal(r.chain.length, 1);
    assert.match(r.chain[0], /out cold/);
});
