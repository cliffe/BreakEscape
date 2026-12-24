// ca07: trusting the cloned voicemail (e7_vm_ravinder_cloned) has an in-room consequence.
//  - the triage records the outcome in kit_ca07_vm_caught (true caught, false trusted); a second
//    boolean, kit_ca07_vm_trusted, is set when the triage completes with the voicemail not caught
//    (and cleared if a later round catches it), so a game with no recorded outcome is neither path;
//  - Graham's opening bark: the Trust variant and the plain one are mutually exclusive;
//  - Agnieszka's closing line: one Trust line, one caught line, silent when the call scene was skipped;
//  - the debrief shows "The Leeds deposit" paragraph for exactly one path (none when unrecorded).
// Run with: node --test test/js/ca07-trust-consequence.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateActionCondition } from '../../public/break_escape/js/utils/global-condition.js';

const here = dirname(fileURLToPath(import.meta.url));
const sc = JSON.parse(readFileSync(join(here, '../../scenarios/ca07_voice_ceo/scenario.json.erb'), 'utf8'));
const frag = JSON.parse(readFileSync(join(here, '../../planning_notes/phishing_and_social_engineering/awareness/e7/defend.json'), 'utf8'));
const kit = JSON.parse(readFileSync(join(here, '../../planning_notes/phishing_and_social_engineering/awareness/office_kits/brightwell_foods.json'), 'utf8'));
const twin = JSON.parse(readFileSync(join(here, '../../scenarios/ca07_voice_ceo_defend/scenario.json.erb'), 'utf8'));
const npcs = (s) => Object.values(s.rooms).flatMap((r) => r.npcs || []);
const npc = (s, id) => npcs(s).find((n) => n.id === id);
const holds = (m, g, value = true, data = {}) => (m.condition === undefined) || new Function('value', 'data', 'globalVars', `return (${m.condition});`)(value, data, g);
const fires = (n, pattern, g, value = true) => n.eventMappings.filter((m) => m.eventPattern === pattern && holds(m, g, value));

const TRUST_BARK = /^Ravinder's on the line, from his mobile\. He says the Leeds deposit came through, and now he wants another payment made\.$/;
const PLAIN_BARK = "Ravinder's on the line, from his mobile.";
const TRUST_LINE = /^That was the bank\. They can't get the Leeds deposit back\. Eighteen thousand four hundred, moved on within the hour\.$/;
const CAUGHT_LINE = /He never left that voicemail, so the Leeds deposit didn't go\.$/;
const MISSED_EMAIL_LINE = "IT reached Ravinder on the train. He never left that voicemail. The email asking for the same money got through, though, so the £18,400 went out and the bank is trying to pull it back.";

// the three states: recorded trust, recorded caught, and no recorded outcome (a game past triage)
const STATES = {
    trust: { kit_ca07_vm_caught: false, kit_ca07_vm_trusted: true },
    caught: { kit_ca07_vm_caught: true, kit_ca07_vm_trusted: false, kit_key_caught: true },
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
    const base = { kit_ca07_out: true, kit_quiet: true, kit_ca07_call_choice: '' };
    for (const [name, st] of Object.entries(STATES)) {
        const f = fires(graham, 'global_variable_changed:kit_ca07_out', { ...base, ...st }).filter((m) => m.bark);
        assert.equal(f.length, 1, `${name}: exactly one opening bark`);
        if (name === 'trust') assert.match(f[0].bark, TRUST_BARK);
        else assert.equal(f[0].bark, PLAIN_BARK, name);
    }
    for (const [name, st] of Object.entries(STATES)) {
        assert.equal(fires(graham, 'global_variable_changed:kit_ca07_out', { ...base, ...st, kit_ca07_call_choice: 'pay' }).filter((m) => m.bark).length, 0, `${name}: no opening bark once the call is answered`);
    }
    const both = fires(graham, 'global_variable_changed:kit_ca07_out', { ...base, kit_ca07_vm_caught: true, kit_ca07_vm_trusted: true }).filter((m) => m.bark);
    assert.equal(both.filter((m) => TRUST_BARK.test(m.bark)).length, 0, 'both flags true: no Trust bark');
    // the second ask cue (reminder) goes after them, so no landed index moves
    // (13 Dec: the done-after-X-close silent mapping follows the reminder, so leave it out here)
    const gm = graham.eventMappings.filter((m) => !(m.setGlobal && m.setGlobal.kit_ca07_call_choice === 'silent' && /talked === true/.test(m.condition || '')));
    assert.match(gm.at(-4).bark, TRUST_BARK, 'the Trust bark and its two follow-up copies are appended last (server keys by index)');
    assert.ok(gm.at(-1).askCue && !gm.at(-1).bark, 'the reminder is the last but the done-after-X-close silent');
});

test('Agnieszka: Trust line, caught line, neither when unrecorded, neither when the call was skipped', () => {
    const host = npc(sc, 'agnieszka_duda');
    const done = (st, choice) => fires(host, 'global_variable_changed:kit_ca07_done', { kit_ca07_out: true, kit_ca07_call_choice: choice, ...st }).filter((m) => m.bark);
    for (const choice of ['pay', 'silent', 'ringback', 'asked']) {
        const t = done(STATES.trust, choice), c = done(STATES.caught, choice), u = done(STATES.unrecorded, choice);
        assert.equal(t.length, 1, `trust/${choice}`); assert.match(t[0].bark, TRUST_LINE);
        assert.equal(c.length, 1, `caught/${choice}`); assert.match(c[0].bark, CAUGHT_LINE);
        // caught the voicemail but trusted (or never recorded) the email: the missed-email line, never the caught line
        for (const key of [false, undefined]) {
            const m = done({ ...STATES.caught, kit_key_caught: key }, choice);
            assert.equal(m.length, 1, `caught voicemail, email ${key}/${choice}`);
            assert.equal(m[0].bark, MISSED_EMAIL_LINE);
        }
        // both flags true: no Trust line
        assert.equal(done({ kit_ca07_vm_caught: true, kit_ca07_vm_trusted: true, kit_key_caught: true }, choice).filter((m) => TRUST_LINE.test(m.bark)).length, 0, `both flags/${choice}`);
        assert.equal(u.length, 0, `unrecorded/${choice}`);
    }
    for (const st of Object.values(STATES)) assert.equal(done(st, '').length, 0, 'skipped scene: silent');
    for (const m of host.eventMappings.filter((x) => x.bark && /Leeds deposit/.test(x.bark))) {
        assert.equal(m.onceOnly, true); assert.equal(m.whenPerceivable, true);
    }
});

test('Agnieszka: voicemail caught but CEO email not caught gets its own line, same event and timing as the caught line', () => {
    const host = npc(sc, 'agnieszka_duda');
    const caught = host.eventMappings.find((m) => m.bark && CAUGHT_LINE.test(m.bark));
    const missed = host.eventMappings.find((m) => m.bark === MISSED_EMAIL_LINE);
    assert.ok(missed, 'the mapping exists');
    for (const k of ['eventPattern', 'onceOnly', 'delayMs', 'whenPerceivable']) assert.equal(missed[k], caught[k], k);
    assert.equal(missed.condition, caught.condition.replace('kit_key_caught === true', 'kit_key_caught !== true'));
    const g = { kit_ca07_out: true, kit_ca07_call_choice: 'pay', kit_ca07_vm_caught: true };
    for (const key of [false, undefined]) assert.equal(holds(missed, { ...g, kit_key_caught: key }), true, `email ${key}`);
    assert.equal(holds(missed, { ...g, kit_key_caught: true }), false, 'email caught: the caught line only');
    assert.equal(holds(missed, { ...g, kit_ca07_vm_caught: false, kit_key_caught: false }), false, 'voicemail trusted: not this line');
    assert.equal(holds(missed, { ...g, kit_ca07_call_choice: '', kit_key_caught: false }), false, 'skipped call scene: silent');
});

test('new mappings are appended after every existing one (the server keys by index)', () => {
    const host = npc(sc, 'agnieszka_duda');
    // the payment-screen mappings (ca07-payment-screen.test.mjs) and the two done-after-X-close ones come after these five
    const tail = host.eventMappings.slice(-9, -4);
    assert.ok(tail[0].setGlobal?.kit_ca07_vm_trusted === true && tail[1].setGlobal?.kit_ca07_vm_trusted === false);
    assert.match(tail[2].bark, TRUST_LINE); assert.match(tail[3].bark, CAUGHT_LINE);
    assert.equal(tail[4].bark, MISSED_EMAIL_LINE, 'the missed-email line is the last bark mapping');
});

test('the step-away beat gives the line time to land (2.5 s delay, 10 s grace; engine clamps grace to 2-20 s)', () => {
    assert.equal(sc.social.awarenessEpisode.stepAways[0].resumeGraceMs, 10000);
    for (const m of npc(sc, 'agnieszka_duda').eventMappings.filter((x) => x.bark && /Leeds deposit/.test(x.bark))) assert.equal(m.delayMs, 2500);
});

const panelsFor = (s, g) => s.social.awarenessEpisode.strings.conceptPanel.filter((p) => !p.condition || new Function('globalVars', `return (${p.condition});`)(g));
test('debrief: one "The Leeds deposit" paragraph per recorded path, none when unrecorded, base always', () => {
    const cases = [
        ['trust, email caught', STATES.trust, true, /on the voicemail alone, then caught the email/],
        ['trust, email trusted', STATES.trust, false, /on a voicemail and an email that agreed/],
        ['caught, email trusted', STATES.caught, false, /You stopped the voicemail, then released/],
        ['caught, email caught', STATES.caught, true, /You didn't release the deposit/],
    ];
    for (const s of [sc, twin]) {
        for (const key of [true, false]) {
            const t = panelsFor(s, { kit_ca07_vm_trusted: true, kit_ca07_vm_caught: true, kit_key_caught: key }).filter((x) => x.heading === 'The Leeds deposit');
            assert.ok(t.every((x) => !/on (the|a) voicemail/.test(x.text) || /You stopped|You didn't/.test(x.text)), 'both flags true: no Trust paragraph');
        }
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

const lines = (s) => s.social.awarenessEpisode.strings.conceptPanel.filter((p) => p.heading === 'The Leeds deposit').map((p) => [p.text, p.condition]);
test('fragment and kit carry the same text and conditions as the scenarios', () => {
    const fragPanels = JSON.stringify(frag).includes('The Leeds deposit');
    assert.ok(fragPanels);
    const fragLines = [];
    (function walk(o) { if (o && typeof o === 'object') { if (o.heading === 'The Leeds deposit') fragLines.push([o.text, o.condition]); Object.values(o).forEach(walk); } })(frag);
    assert.deepEqual(fragLines, lines(twin), 'fragment == twin debrief');
    assert.deepEqual(lines(sc), lines(twin), 'main == twin debrief');
    const cond = (o) => JSON.stringify(o);
    const fragWire = JSON.stringify(frag).match(/£18,400 (went|would go) to an account the sender controls/);
    assert.equal(fragWire[1], 'went');
    const kitGraham = kit.setPieces.ca07_call_on_hold.staff.graham_whitfield.eventMappings.at(-4);   // the done-after-X-close silent is last
    const scGraham = npc(sc, 'kit_graham_whitfield').eventMappings.at(-5);   // the reminder, then the done-after-X-close silent, follow
    assert.equal(kitGraham.bark, scGraham.bark);
    // bark-repeat (13 Dec): the generator appends the X-close talked guard to the shell condition only
    assert.equal(kitGraham.condition, scGraham.condition.replace(/ && globalVars\.kit_ca07_call_talked !== true$/, ''));
    assert.match(scGraham.condition, /&& globalVars\.kit_ca07_call_talked !== true$/);
    assert.match(scGraham.condition, /kit_ca07_vm_caught !== true/);
    for (const key of ['ca07_defend_react', 'ca07_call_on_hold']) {
        const sp = kit.setPieces[key];
        const set = sp.mappings.find((m) => m._kitKey === 'vm_trusted_set');
        assert.ok(set, key + ' has vm_trusted_set');
        assert.match(set.condition, /kit_ca07_vm_caught !== true/);
        assert.equal(/kit_ca07_out/.test(set.condition), key === 'ca07_call_on_hold', key + ': the out guard is in the full shell only');
    }
    assert.match(kit.setPieces.ca07_defend_react._note, /no kit_ca07_out guard on purpose/);
    void cond;
});

test('every Trust-path item is also guarded against a caught voicemail', () => {
    for (const s of [sc, twin]) for (const p of s.social.awarenessEpisode.strings.conceptPanel.filter((x) => /kit_ca07_vm_trusted === true/.test(x.condition || ''))) assert.match(p.condition, /kit_ca07_vm_caught !== true/);
    for (const m of npc(sc, 'agnieszka_duda').eventMappings.filter((x) => TRUST_LINE.test(x.bark || ''))) assert.match(m.condition, /kit_ca07_vm_caught !== true/);
});

test('ifTrusted feedback uses the past tense and the banned terms stay out', () => {
    const all = [];
    (function walk(o) { if (o && typeof o === 'object') { if (typeof o.ifTrusted === 'string') all.push(o.ifTrusted); Object.values(o).forEach(walk); } })([sc, twin, frag]);
    assert.ok(all.length >= 6);
    for (const t of all) assert.doesNotMatch(t, /—|Break Escape|red team|authorised exercise|exercise|fictional firm|would go to/i, t);
    for (const s of [sc, twin]) {
        const set = s.social.triageSets.find((t) => t.id === 'e7_finance_line');
        assert.match(JSON.stringify(set), /£18,400 went to an account the sender controls\. The real Ravinder never asked for it\./);
    }
});

test('both payment messages say something else after a Delete, when no money went', () => {
    for (const s of [sc, twin, frag]) {
        const after = [];
        (function walk(o) { if (o && typeof o === 'object') { if (typeof o.ifTrusted === 'string' && /went to an account/.test(o.ifTrusted)) after.push(o.ifDeleted); Object.values(o).forEach(walk); } })(s);
        assert.equal(after.length, 2);
        for (const t of after) { assert.match(t, /^£18,400, paid into an account the (caller|sender) controls\./); assert.doesNotMatch(t, /went/); }
    }
});

test('learner copy has no banned terms or em dashes', () => {
    const copy = [];
    for (const n of [npc(sc, 'agnieszka_duda'), npc(sc, 'kit_graham_whitfield')]) for (const m of n.eventMappings) if (m.bark) copy.push(m.bark);
    for (const s of [sc, twin]) for (const p of s.social.awarenessEpisode.strings.conceptPanel) copy.push(p.text);
    for (const t of copy) assert.doesNotMatch(t, /—|Break Escape|red team|authorised exercise|exercise|fictional firm/i, t);
});

test('the engine\'s own condition evaluator agrees with the debrief conditions on every flag combination', () => {
    const bool = [true, false, undefined];
    for (const s of [sc, twin]) {
        const panels = s.social.awarenessEpisode.strings.conceptPanel.filter((p) => p.heading === 'The Leeds deposit');
        for (const t of bool) for (const c of bool) for (const k of bool) {
            const g = { kit_ca07_vm_trusted: t, kit_ca07_vm_caught: c, kit_key_caught: k };
            for (const p of panels) {
                const viaEngine = evaluateActionCondition(p.condition, g);
                assert.equal(viaEngine, new Function('globalVars', `return (${p.condition});`)(g), `${p.condition} ${JSON.stringify(g)}`);
            }
            const shown = panels.filter((p) => evaluateActionCondition(p.condition, g));
            assert.ok(shown.length <= 1, `at most one paragraph for ${JSON.stringify(g)}`);
            if (t === true && c === true) assert.ok(shown.every((p) => !/on (the|a) voicemail/.test(p.text) || /You stopped|You didn't/.test(p.text)));
        }
    }
});

// A bark held behind a chat is re-checked at release through its mapping's own condition
// (npc-manager _barkStillValid), so the "on the line" barks must go false once the held call is answered.
test('both "on the line" barks stop once the call is answered (kit_ca07_call_choice set), in the shell and the kit', async () => {
    const src = readFileSync(join(here, '../../public/break_escape/js/systems/npc-manager.js'), 'utf8');
    const start = src.indexOf('function safeEvaluateCondition(');
    const end = src.indexOf('\n}\n', start) + 3;
    const mod = await import(`data:text/javascript;base64,${Buffer.from(`import { parseLiteral } from '${pathToFileURL(join(here, '../../public/break_escape/js/utils/parse-literal.js')).href}';\n${src.slice(start, end)}\nexport { safeEvaluateCondition };`).toString('base64')}`);
    const kitMaps = [];
    (function walk(o) {
        if (Array.isArray(o)) o.forEach(walk);
        else if (o && typeof o === 'object') {
            if (typeof o.bark === 'string' && /^Ravinder's on the line/.test(o.bark)) kitMaps.push(o);
            Object.values(o).forEach(walk);
        }
    })(kit.pieces?.ca07_call_on_hold || kit);
    const shellMaps = npc(sc, 'kit_graham_whitfield').eventMappings.filter((m) => /^Ravinder's on the line/.test(m.bark || ''));
    assert.equal(shellMaps.length, 2);
    assert.ok(kitMaps.length >= 2);
    for (const maps of [shellMaps, kitMaps]) {
        for (const m of maps) {
            const trustBark = TRUST_BARK.test(m.bark);
            const base = { kit_ca07_out: true, kit_quiet: true, kit_ca07_vm_caught: false, kit_ca07_vm_trusted: trustBark };
            window_gs(base);
            assert.equal(mod.safeEvaluateCondition(m.condition, { value: true }), true, `fires before the call is answered: ${m.bark}`);
            for (const choice of ['asked', 'ringback', 'pay']) {
                window_gs({ ...base, kit_ca07_call_choice: choice });
                assert.equal(mod.safeEvaluateCondition(m.condition, { value: true }), false, `silent once answered (${choice}): ${m.bark}`);
            }
            window_gs({ ...base, kit_ca07_call_choice: '' });
            assert.equal(mod.safeEvaluateCondition(m.condition, { value: true }), true);
        }
    }
});
function window_gs(g) { globalThis.window = { gameState: { globalVariables: { kit_ca07_call_choice: '', ...g } } }; }

// The trust-path long bark runs 8.04 s (ffprobe of tts_cache/ca07_voice_ceo/52913670ae18eacb745261f1b446e434.mp3).
// Graham's ask must start after it ends, with a short pause, or it cuts the bark off.
test('the ask follows the long Trust bark: one eligible follow-up per event in each state, trust delay clears the clip', () => {
    const CLIP_MS = 8040;
    const graham = npc(sc, 'kit_graham_whitfield');
    const sidecar = JSON.parse(readFileSync(join(here, '../../tts_cache/ca07_voice_ceo/52913670ae18eacb745261f1b446e434.json'), 'utf8'));
    assert.match(JSON.stringify(sidecar), /wants another payment made/);
    const longBark = graham.eventMappings.find((m) => TRUST_BARK.test(m.bark || ''));
    const thereSet = graham.eventMappings.find((m) => m.setGlobal && m.setGlobal.kit_ca07_there === true);
    const base = { kit_ca07_out: true, kit_quiet: true, kit_ca07_call_choice: '', kit_ca07_done: false, kit_ca07_there: true, kit_ca07_vm_caught: false };
    for (const [trusted, delayCheck] of [[true, true], [false, false]]) {
        const g = { ...base, kit_ca07_vm_trusted: trusted };
        const ev = fires(graham, 'global_variable_changed:kit_ca07_there', g);
        const ask = ev.filter((m) => m.bark), cue = ev.filter((m) => m.setGlobal && m.setGlobal.kit_ca07_asked === true);
        assert.equal(ask.length, 1, `trusted=${trusted}: one ask bark`);
        assert.equal(cue.length, 1, `trusted=${trusted}: one ask cue`);
        assert.equal(ask[0].delayMs, cue[0].delayMs, 'bark and cue wait the same');
        if (delayCheck) {
            const startsAt = thereSet.delayMs + ask[0].delayMs;           // ms after kit_ca07_out
            const longEnds = longBark.delayMs + CLIP_MS;
            assert.ok(startsAt >= longEnds + 700 && startsAt <= longEnds + 1100, `ask at ${startsAt} ms, long bark ends ${longEnds} ms`);
        } else assert.equal(ask[0].delayMs, 5500, 'the short plain bark keeps its timing');
    }
    // reload: the long bark is once-only on kit_ca07_out and has no game_loaded copy, so the reload re-arms stay at 5500 for both states
    for (const trusted of [true, false]) {
        const re = fires(graham, 'game_loaded', { ...base, kit_ca07_vm_trusted: trusted, kit_ca07_asked: false }).filter((m) => m.bark || m.setGlobal);
        assert.equal(re.length, 2, `trusted=${trusted}: one reload ask bark and one reload cue`);
        for (const m of re) assert.equal(m.delayMs, 5500);
    }
});

// Write order on each call outcome: Agnieszka's closing bark fires on kit_ca07_done and needs a choice already
// recorded, so every writer of done must leave the choice set first (the backstop timer used to write done with '').
test('the call choice is written before kit_ca07_done on every outcome, so the closing bark plays once', () => {
    const graham = npc(sc, 'kit_graham_whitfield');
    const host = npc(sc, 'agnieszka_duda');
    const timer = (id) => sc.timers.find((t) => t.id === id);
    const doneWriters = (n) => n.eventMappings.filter((m) => m.setGlobal && 'kit_ca07_done' in m.setGlobal);
    // ringback: the choice change is the trigger, 4 s later done
    const ringback = doneWriters(graham).find((m) => m.eventPattern === 'global_variable_changed:kit_ca07_call_choice');
    assert.equal(holds(ringback, { kit_ca07_out: true, kit_ca07_call_choice: 'ringback' }, 'ringback'), true);
    assert.equal(ringback.delayMs, 4000);
    // pay / silent / any other answer, and closing the chat while 'asked': choice change, then moved (8 s), then done (5 s)
    const moved = graham.eventMappings.find((m) => m.setGlobal?.kit_ca07_moved === true);
    assert.equal(moved.eventPattern, 'global_variable_changed:kit_ca07_call_choice');
    for (const v of ['pay', 'silent']) assert.equal(holds(moved, { kit_ca07_out: true, kit_ca07_call_choice: v }, v), true, v);
    assert.equal(holds(moved, { kit_ca07_out: true, kit_ca07_call_choice: 'asked' }, 'asked'), false, 'asked is not an answer');
    const close = graham.eventMappings.find((m) => m.eventPattern === 'conversation_closed:kit_graham_whitfield');
    // X-is-not-silent (13 Dec): closing the chat while 'asked' used to write 'silent' (and was onceOnly); X is the standard close, so it now empties the choice
    // and the learner can come back. A real [Say nothing] still writes 'silent' from the ink, and t_tail / done lapse it below.
    assert.deepEqual(close.setGlobal, { kit_ca07_call_talked: true, kit_ca07_call_choice: '' });
    assert.equal(close.onceOnly, undefined);
    // never answered: t_tail lapses the choice to silent 40 s before the ask-based done timer
    const tail = timer('kit_ca07_t_tail'), done = timer('kit_ca07_t_done');
    assert.equal(tail.startOnGlobal, done.startOnGlobal);
    assert.ok(tail.delayMs < done.delayMs);
    assert.deepEqual(tail.setGlobal, { kit_ca07_call_choice: 'silent' });
    // an answer still 'asked' when done lands is turned into silent by the done mapping, and the bark accepts 'asked'
    assert.equal(holds(graham.eventMappings.find((m) => m.setGlobal?.kit_ca07_call_choice === 'silent' && m.eventPattern === 'global_variable_changed:kit_ca07_done'), { kit_ca07_out: true, kit_ca07_call_choice: 'asked' }), true);
    // no out-based backstop (noBackstop, 2026-12-09): done is only ever set after the ask, so the choice is always written first
    assert.equal(timer('kit_ca07_t_done_out'), undefined);
    for (const [name, st] of Object.entries({ trust: STATES.trust, caught: STATES.caught, caughtMissedEmail: { ...STATES.caught, kit_key_caught: false } })) {
        for (const outcome of ['silent', 'ringback', 'pay', 'asked']) {
            const g = { kit_ca07_out: true, ...st, kit_ca07_call_choice: outcome };
            const barks = fires(host, 'global_variable_changed:kit_ca07_done', g).filter((m) => m.bark);
            assert.equal(barks.length, 1, `${name}/${outcome}: one closing bark when done lands`);
        }
        const backstop = { kit_ca07_out: true, ...st, kit_ca07_call_choice: '' };
        assert.equal(fires(host, 'global_variable_changed:kit_ca07_done', backstop).filter((m) => m.bark).length, 0, `${name}: backstop done with no choice stays silent`);
    }
});
