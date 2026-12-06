// ca07: trusting the cloned voicemail (e7_vm_ravinder_cloned) has an in-room consequence.
//  - the triage records the outcome in kit_ca07_vm_caught (true caught, false trusted); a second
//    boolean, kit_ca07_vm_trusted, is set when the triage completes with the voicemail not caught
//    (and cleared if a later round catches it), so a game with no recorded outcome is neither path;
//  - Graham's opening bark: the Trust variant and the plain one are mutually exclusive;
//  - Agnieszka's closing line: one Trust line, one caught line, silent when the call scene was skipped;
//  - the debrief shows "The Leeds deposit" paragraph for exactly one path (none when unrecorded).
// Run with: node --test test/js/ca07-trust-consequence.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const sc = JSON.parse(readFileSync(join(here, '../../scenarios/ca07_voice_ceo/scenario.json.erb'), 'utf8'));
const twin = JSON.parse(readFileSync(join(here, '../../scenarios/ca07_voice_ceo_defend/scenario.json.erb'), 'utf8'));
const npcs = (s) => Object.values(s.rooms).flatMap((r) => r.npcs || []);
const npc = (s, id) => npcs(s).find((n) => n.id === id);
const holds = (m, g, value = true, data = {}) => (m.condition === undefined) || new Function('value', 'data', 'globalVars', `return (${m.condition});`)(value, data, g);
const fires = (n, pattern, g, value = true) => n.eventMappings.filter((m) => m.eventPattern === pattern && holds(m, g, value));

const TRUST_BARK = /Leeds deposit came through/;
const PLAIN_BARK = "Ravinder's on the line, from his mobile.";
const TRUST_LINE = /bank can't get the Leeds deposit back/;
const CAUGHT_LINE = /He never left that voicemail/;

// the three states: recorded trust, recorded caught, and no recorded outcome (a game past triage)
const STATES = {
    trust: { kit_ca07_vm_caught: false, kit_ca07_vm_trusted: true },
    caught: { kit_ca07_vm_caught: true, kit_ca07_vm_trusted: false },
    unrecorded: { kit_ca07_vm_caught: false, kit_ca07_vm_trusted: false },
};

test('both scenarios declare both booleans, defaulting false', () => {
    for (const s of [sc, twin]) {
        assert.equal(s.globalVariables.kit_ca07_vm_caught, false);
        assert.equal(s.globalVariables.kit_ca07_vm_trusted, false);
    }
});

test('triage outcome writes kit_ca07_vm_caught for the cloned voicemail, and keeps the CEO email global', () => {
    for (const s of [sc, twin]) {
        const set = s.social.triageSets.find((t) => t.id === 'e7_finance_line');
        assert.equal(set.outcome.messageGlobals.e7_vm_ravinder_cloned, 'kit_ca07_vm_caught');
        assert.equal(set.outcome.messageGlobals.e7_ceo_wire, 'kit_key_caught');
        const vm = set.messages.find((m) => m.id === 'e7_vm_ravinder_cloned');
        assert.match(vm.truth.feedback?.ifTrusted ?? JSON.stringify(vm), /£18,400 went to an account the caller controls/);
    }
});

test('the trusted flag: set on completion unless caught, cleared when a later round catches it', () => {
    for (const s of [sc, twin]) {
        const host = npc(s, 'agnieszka_duda');
        const complete = host.eventMappings.filter((m) => /defend_defend_complete$|defend_complete$/.test(m.eventPattern) && m.setGlobal?.kit_ca07_vm_trusted === true);
        assert.equal(complete.length, 1);
        assert.equal(holds(complete[0], { kit_ca07_vm_caught: false }), true, 'trust sets it');
        assert.equal(holds(complete[0], { kit_ca07_vm_caught: true }), false, 'caught does not');
        assert.equal(holds(complete[0], { kit_ca07_vm_caught: false, kit_ca07_out: true }) || s === twin, s === twin, 'the full shell does not set it again once the step-away is under way');
        const clear = host.eventMappings.find((m) => m.eventPattern === 'global_variable_changed:kit_ca07_vm_caught');
        assert.equal(clear.setGlobal.kit_ca07_vm_trusted, false);
        assert.equal(holds(clear, {}, true), true);
        assert.equal(holds(clear, {}, false), false);
    }
});

test('Graham: the Trust bark and the plain bark are mutually exclusive, and unrecorded gets the plain one', () => {
    const graham = npc(sc, 'kit_graham_whitfield');
    const base = { kit_ca07_out: true, kit_quiet: true };
    for (const [name, st] of Object.entries(STATES)) {
        const f = fires(graham, 'global_variable_changed:kit_ca07_out', { ...base, ...st }).filter((m) => m.bark);
        assert.equal(f.length, 1, `${name}: exactly one opening bark`);
        if (name === 'trust') assert.match(f[0].bark, TRUST_BARK);
        else assert.equal(f[0].bark, PLAIN_BARK, name);
    }
    assert.match(graham.eventMappings.at(-1).bark, TRUST_BARK, 'the Trust bark is appended last (server keys by index)');
});

test('Agnieszka: Trust line, caught line, neither when unrecorded, neither when the call was skipped', () => {
    const host = npc(sc, 'agnieszka_duda');
    const done = (st, choice) => fires(host, 'global_variable_changed:kit_ca07_done', { kit_ca07_out: true, kit_ca07_call_choice: choice, ...st }).filter((m) => m.bark);
    for (const choice of ['pay', 'silent', 'ringback', 'asked']) {
        const t = done(STATES.trust, choice), c = done(STATES.caught, choice), u = done(STATES.unrecorded, choice);
        assert.equal(t.length, 1, `trust/${choice}`); assert.match(t[0].bark, TRUST_LINE);
        assert.equal(c.length, 1, `caught/${choice}`); assert.match(c[0].bark, CAUGHT_LINE);
        assert.equal(u.length, 0, `unrecorded/${choice}`);
    }
    for (const st of Object.values(STATES)) assert.equal(done(st, '').length, 0, 'skipped scene: silent');
    for (const m of host.eventMappings.filter((x) => x.bark && /Leeds deposit/.test(x.bark))) {
        assert.equal(m.onceOnly, true); assert.equal(m.whenPerceivable, true);
    }
});

test('new mappings are appended after every existing one (the server keys by index)', () => {
    const host = npc(sc, 'agnieszka_duda');
    const tail = host.eventMappings.slice(-4);
    assert.ok(tail[0].setGlobal?.kit_ca07_vm_trusted === true && tail[1].setGlobal?.kit_ca07_vm_trusted === false);
    assert.match(tail[2].bark, TRUST_LINE); assert.match(tail[3].bark, CAUGHT_LINE);
});

test('the step-away beat gives the line 8 s before the kiosk reopens', () => {
    assert.equal(sc.social.awarenessEpisode.stepAways[0].resumeGraceMs, 8000);
});

const panelsFor = (s, g) => s.social.awarenessEpisode.strings.conceptPanel.filter((p) => !p.condition || new Function('globalVars', `return (${p.condition});`)(g));
test('debrief: one "The Leeds deposit" paragraph per recorded path, none when unrecorded, base always', () => {
    const cases = [
        ['trust, email reported', STATES.trust, true, /on the voicemail alone/],
        ['trust, email trusted', STATES.trust, false, /on a voicemail and an email that agreed/],
        ['caught, email trusted', STATES.caught, false, /You stopped the voicemail, then released/],
        ['caught, email caught', STATES.caught, true, /You didn't release the deposit/],
    ];
    for (const s of [sc, twin]) {
        for (const [name, st, key, re] of cases) {
            const p = panelsFor(s, { ...st, kit_key_caught: key }).filter((x) => x.heading === 'The Leeds deposit');
            assert.equal(p.length, 1, name);
            assert.match(p[0].text, re, name);
        }
        for (const key of [true, false]) {
            const all = panelsFor(s, { ...STATES.unrecorded, kit_key_caught: key });
            assert.equal(all.filter((x) => x.heading === 'The Leeds deposit').length, 0, 'unrecorded: no money paragraph');
            assert.equal(all.filter((x) => x.heading === 'When the voice wins').length, 1, 'base stays');
        }
    }
});

test('learner copy has no banned terms or em dashes', () => {
    const copy = [];
    for (const n of [npc(sc, 'agnieszka_duda'), npc(sc, 'kit_graham_whitfield')]) for (const m of n.eventMappings) if (m.bark) copy.push(m.bark);
    for (const s of [sc, twin]) for (const p of s.social.awarenessEpisode.strings.conceptPanel) copy.push(p.text);
    for (const t of copy) assert.doesNotMatch(t, /—|Break Escape|red team|authorised exercise|exercise|fictional firm/i, t);
});
