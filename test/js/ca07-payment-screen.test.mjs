// ca07: when the £18,400 goes out, a fictional "Calderpay" payment confirmation appears in the room.
//  - the host's kit mapping sets kit_ca07_wire_sent when the call is decided (kit_ca07_done, the closing bark's trigger), for exactly the cases where the
//    existing closing barks say the money went (trusted voicemail; caught voicemail but email let through), for every call choice including ringback;
//  - it is the LAST host mapping (the server keys the list by index);
//  - the screen is a text_file object revealed by that global, using the existing text-file reader;
//  - the brand is the invented "Calderpay", not "PayMate" (a real Mumbai payments firm) or BrightPay;
//  - the learner-facing copy avoids the words the learner copy rules ban.
// Run with: node --test test/js/ca07-payment-screen.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const sc = JSON.parse(readFileSync(join(here, '../../scenarios/ca07_voice_ceo/scenario.json.erb'), 'utf8'));
const kit = JSON.parse(readFileSync(join(here, '../../planning_notes/phishing_and_social_engineering/awareness/office_kits/brightwell_foods.json'), 'utf8'));
const twin = JSON.parse(readFileSync(join(here, '../../scenarios/ca07_voice_ceo_defend/scenario.json.erb'), 'utf8'));
const npcs = (s) => Object.values(s.rooms).flatMap((r) => r.npcs || []);
const objects = (s) => Object.values(s.rooms).flatMap((r) => r.objects || []);
const host = npcs(sc).find((n) => n.id === 'agnieszka_duda');
const holds = (m, g, value = true) => new Function('value', 'globalVars', `return (${m.condition});`)(value, g);
const wireMappings = host.eventMappings.filter((m) => m.setGlobal?.kit_ca07_wire_sent === true);
const fired = (g, value = true) => wireMappings.some((m) => holds(m, g, value));
const screen = objects(sc).find((o) => o.id === 'kit_ca07_payment_screen');

// [name, globals, money went?]
const CASES = [
    ['trusted voicemail', { kit_ca07_vm_caught: false, kit_ca07_vm_trusted: true }, true],
    ['trusted voicemail, email caught after', { kit_ca07_vm_caught: false, kit_ca07_vm_trusted: true, kit_key_caught: true }, true],
    ['caught voicemail, email let through', { kit_ca07_vm_caught: true, kit_ca07_vm_trusted: false, kit_key_caught: false }, true],
    ['caught voicemail, email never marked', { kit_ca07_vm_caught: true, kit_ca07_vm_trusted: false }, true],
    ['caught both', { kit_ca07_vm_caught: true, kit_ca07_vm_trusted: false, kit_key_caught: true }, false],
    ['no recorded outcome', { kit_ca07_vm_caught: false, kit_ca07_vm_trusted: false }, false],
];

test('the global is declared false in the shell and the kit', () => {
    assert.equal(sc.globalVariables.kit_ca07_wire_sent, false);
    assert.equal(kit.setPieces.ca07_call_on_hold.globals.kit_ca07_wire_sent, false);
});

test('the host mapping is on the call being decided, once, and last in the list', () => {
    assert.equal(wireMappings.length, 2, 'one mapping per case: the safe condition evaluator has no ||');
    for (const m of wireMappings) {
        assert.equal(m.eventPattern, 'global_variable_changed:kit_ca07_done');
        assert.doesNotMatch(m.condition, /call_choice !== ''/, 'the backstop (no call choice) still reveals it');
        assert.equal(m.onceOnly, true);
        assert.doesNotMatch(m.condition, /\|\||\(/, 'only && terms');
    }
    // the two done-after-X-close mappings (ca07-hear-call-task.test.mjs) were appended after these
    const tail = host.eventMappings.slice(-4, -2);
    assert.deepEqual(tail, wireMappings, 'appended after every earlier mapping');
    assert.equal(fired({ ...CASES[0][1], kit_ca07_out: true }, false), false, 'a false done does nothing');
});

test('it fires for exactly the cases where the Leeds money went, whatever the call choice', () => {
    // Ringback saves only the Ashcarr call money; the closing bark and the debrief both still say the Leeds payment went.
    // '' is the backstop (no call choice): the screen shows with no bark, accepted because the debrief agrees.
    for (const [name, g, went] of CASES) {
        for (const choice of ['comply', 'pay', 'silent', 'asked', 'ringback', '']) {
            assert.equal(fired({ ...g, kit_ca07_out: true, kit_ca07_call_choice: choice }), went, `${name} (call choice '${choice}')`);
        }
    }
    assert.equal(fired({ kit_ca07_out: false, kit_ca07_vm_trusted: true, kit_ca07_vm_caught: false }), false, 'not before the step-away');
    for (const [, g] of CASES) assert.ok(wireMappings.filter((m) => holds(m, { ...g, kit_ca07_out: true })).length <= 1, 'cases are exclusive');
});

test('the twin has no step-away and no payment screen', () => {
    assert.equal(objects(twin).some((o) => o.id === 'kit_ca07_payment_screen'), false);
    assert.equal(npcs(twin).some((n) => n.eventMappings?.some((m) => m.setGlobal?.kit_ca07_wire_sent)), false);
});

test('the screen is a hidden text_file with the payment details, using the existing reader', () => {
    assert.equal(screen.type, 'text_file');
    assert.equal(screen.revealOnGlobal, 'kit_ca07_wire_sent');
    assert.equal(screen.name, 'Calderpay: payment confirmation');
    assert.equal(screen.observations, 'A printed payment confirmation from the finance inbox.');
    assert.doesNotMatch(screen.observations, /screen|open on/i, 'a printout, not a screen');
    assert.equal(screen.takeable, false);
    assert.equal(screen.readable, true);
    for (const part of [/Calderpay/i, /Payment sent/, /Leeds site agent/, /£18,400\.00/, /Reference: /, /Sent: \d\d:\d\d/]) {
        assert.match(screen.text, part);
    }
    // sent before the voicemail's five o'clock deadline and after the 15:31 email
    const [, hh, mm] = screen.text.match(/Sent: (\d\d):(\d\d)/);
    const mins = Number(hh) * 60 + Number(mm);
    assert.ok(mins > 15 * 60 + 31 && mins < 17 * 60, 'time sits between the email and five o clock');
});

test('the brand is invented: not PayMate, not BrightPay; and learner copy keeps to the rules', () => {
    const copy = `${screen.name}\n${screen.observations}\n${screen.text}`;
    assert.doesNotMatch(copy, /paymate|brightpay/i);
    assert.doesNotMatch(copy, /break escape|red team|exercise|fictional/i);
});

test('the printout sits clear of the table items (room tile item 1435 spans x 3.56-4.0)', () => {
    assert.ok(screen.position.x - 0.25 >= 4.0 + 0.1, 'clear of item 1435 whichever way the sprite is anchored');
    assert.ok(screen.position.x + 0.5 <= 5.06, 'still on the table (right edge about 5.06)');
    assert.ok(Math.abs(screen.position.x - 2.6875) > 1, 'away from Graham\'s PC');
});

test('the kit and the shell hold the same object', () => {
    const k = kit.setPieces.ca07_call_on_hold.objects.find((o) => o.id === 'kit_ca07_payment_screen');
    assert.deepEqual(screen, k);
});
